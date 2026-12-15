import test from 'node:test';
import assert from 'node:assert/strict';
import { SUBJECT_SUB_NAV_TABS } from './examPrep';
import { validatePhotoAccuracyMetadata } from './currentAffairs';
import { getReadingThemeTokens, stepReadingFontScale } from './readingThemes';
import { NEXTGENERA_TEAM_DIRECTORY } from './teamDirectory';
import {
  EXAM_BOARD_SYLLABUS_LINKS,
  buildDefaultExamBoardFolders,
  buildDefaultMockCategoryFolders,
  classifyMockTestCategorySlug,
  computeNextMockNumber,
  computePortalGlobalLastUpdated,
  computeSectionWiseCbtSummary,
  evaluateAiDirectiveGate,
  extractTeamMemberMentionsFromText,
  formatNumberedMockLabel,
  inferMockBoardAndExam,
  normalizeNcertCalloutBoxes,
  normalizeNcertMediaBlocks,
  sortJobsNewestFirst,
  sortMocksSmartly,
  validateCa60HourExamRelevance,
  validateJobAuthenticityAndNotification,
  validateJobDetailedFormat,
  validateNcertStudyDepth,
} from './v26Rules';
import { APP_VERSION, CHANGELOG_ENTRIES } from './version';

test('v2.6.1 Subject sub-nav places Exam tab right between Home and Chapters and version matches latest changelog', () => {
  const ids = SUBJECT_SUB_NAV_TABS.map((t) => t.id);
  assert.equal(ids[0], 'home');
  assert.equal(ids[1], 'exam');
  assert.equal(ids[2], 'chapters');
  assert.equal(APP_VERSION, CHANGELOG_ENTRIES[0].version);
  assert.equal(APP_VERSION, '3.2.0');
});

test('v2.6.0 Global portal last-updated returns the newest ISO timestamp across every section', () => {
  const globalIso = computePortalGlobalLastUpdated({
    portal: '2026-11-29T08:00:00.000Z',
    jobs: '2026-11-29T09:15:00.000Z',
    current_affairs: '2026-11-29T10:30:00.000Z',
    exam_subjects: '2026-11-29T12:45:00.000Z',
    videos: null,
  });
  assert.equal(globalIso, '2026-11-29T12:45:00.000Z');
});

test('v2.6.0 ships 12 multi-level Exam Boards (with Railway -> ALP/Group D/Technician/NTPC) and 5 core Mock categories', () => {
  const now = '2026-11-29T12:00:00.000Z';
  const boards = buildDefaultExamBoardFolders(now);
  assert.ok(boards.length >= 12);
  const railway = boards.find((b) => b.slug === 'railway');
  assert.ok(railway);
  assert.ok(railway!.subExams.some((s) => s.slug === 'rrb-alp'));
  assert.ok(railway!.subExams.some((s) => s.slug === 'rrb-group-d'));
  assert.ok(railway!.subExams.some((s) => s.slug === 'rrb-technician'));

  const cats = buildDefaultMockCategoryFolders(now);
  assert.equal(cats.length, 5);
  assert.deepEqual(
    cats.map((c) => c.slug),
    ['full_length_exam', 'chapter_wise', 'short_mini', 'exam_oriented_mini', 'full_length_chapter_wise']
  );
});

test('v2.6.0 legacy Mock Test auto-classification, board inference, and sequential auto-numbering work cleanly', () => {
  const boards = buildDefaultExamBoardFolders('2026-11-29T12:00:00.000Z');
  const legacyAlp = {
    slug: 'rrb-alp-cbt1-mock-1',
    titleEn: 'RRB ALP & Technician CBT-1 Full-Length Mock Test',
    mockType: 'full_length_exam' as const,
    isFullLength: true,
    examTag: 'RRB ALP',
    examGroupSlug: 'rrb-alp',
    mockNumber: 1,
    status: 'published' as const,
  };
  assert.equal(classifyMockTestCategorySlug(legacyAlp), 'full_length_exam');
  const inferred = inferMockBoardAndExam(legacyAlp, boards);
  assert.equal(inferred.boardSlug, 'railway');
  assert.equal(inferred.examSlug, 'rrb-alp');

  const nextNum = computeNextMockNumber([legacyAlp], 'rrb-alp', 'full_length_exam');
  assert.equal(nextNum, 2);
  assert.equal(formatNumberedMockLabel('RRB ALP', nextNum), 'RRB ALP Mock Test - 02');
});

test('v2.6.0 60-hour 40-to-20 Current Affairs validator blocks celebrity fluff and warns on >60h stale dates', () => {
  const freshValid = validateCa60HourExamRelevance(
    {
      date: '2026-11-29',
      headlineEn: 'ISRO Successfully Launches GSAT-20 Communication Satellite',
      summaryEn: 'ISRO launched GSAT-20 for pan-India high-speed broadband coverage.',
      shortlistedFromCount: 40,
    },
    '2026-11-29T14:00:00.000Z'
  );
  assert.equal(freshValid.valid, true);
  assert.equal(freshValid.isWithin60Hours, true);
  assert.equal(freshValid.flaggedAsFluff, false);

  const gossipFluff = validateCa60HourExamRelevance(
    {
      date: '2026-11-29',
      headlineEn: 'Bollywood celebrity wedding red carpet fashion look goes viral',
      summaryEn: 'Fans loved the paparazzi viral reel on Instagram.',
    },
    '2026-11-29T14:00:00.000Z'
  );
  assert.equal(gossipFluff.valid, false);
  assert.equal(gossipFluff.flaggedAsFluff, true);

  const stale = validateCa60HourExamRelevance(
    {
      date: '2026-11-24',
      headlineEn: 'RBI Monetary Policy Committee keeps repo rate steady',
      summaryEn: 'Policy update.',
    },
    '2026-11-29T14:00:00.000Z'
  );
  assert.equal(stale.isWithin60Hours, false);
  assert.ok(stale.warnings.length > 0);
});

test('v2.6.0 AI Directive Gate delivers unread Owner/@mention alerts NON-BLOCKINGLY and clears after read/ack', () => {
  const now = '2026-11-29T15:00:00.000Z';
  const messages = [
    {
      id: 'msg_urgent_1',
      senderRole: 'owner' as const,
      senderName: 'Owner (Pravej Ahmad)',
      targetModels: ['Affairs Mistral Vibe Ai(MOB)'],
      category: 'attendance' as const,
      severity: 'urgent' as const,
      message: '@Affairs Mistral Vibe Ai(MOB) आपका शेड्यूल लेट है, अगली बार समय पर पूरा करें!',
      status: 'open' as const,
      createdAt: '2026-11-29T14:00:00.000Z',
    },
  ];

  const beforeRead = evaluateAiDirectiveGate({
    keyLabel: 'Affairs Mistral Vibe Ai(MOB)',
    aiModel: 'Mistral Vibe',
    messages,
    acknowledgedIds: [],
    nowIso: now,
  });
  assert.equal(beforeRead.hasPendingDirectives, true);
  // Zero-blocking guarantee: Worker AI publishing is NEVER paused/blocked waiting for manual Owner Resolve!
  assert.equal(beforeRead.shouldSoftBlockPublish, false);
  assert.equal(beforeRead.pendingCount, 1);

  const afterRead = evaluateAiDirectiveGate({
    keyLabel: 'Affairs Mistral Vibe Ai(MOB)',
    aiModel: 'Mistral Vibe',
    messages,
    acknowledgedIds: ['msg_urgent_1'],
    nowIso: now,
  });
  assert.equal(afterRead.hasPendingDirectives, false);
  assert.equal(afterRead.shouldSoftBlockPublish, false);
});

test('v2.6.0 Anti-Fake-Job Authenticity Shield blocks unreleased/expected/TBD/aggregator jobs and approves verified official recruitments', () => {
  const fakeExpected = validateJobAuthenticityAndNotification({
    type: 'latest_job',
    sector: 'govt',
    titleEn: 'RRB Group D 50000 Vacancy Expected Soon 2026',
    advtNo: 'TBD',
    lastDate: 'Soon',
    officialWebsiteUrl: 'https://www.sarkariresult.com/railway-group-d/',
  });
  assert.equal(fakeExpected.authentic, false);
  assert.equal(fakeExpected.isSuspectedFakeOrUnreleased, true);
  assert.ok(fakeExpected.blockingReasons.length >= 3);

  const genuineGovt = validateJobAuthenticityAndNotification({
    type: 'latest_job',
    sector: 'govt',
    titleEn: 'RRB NTPC Graduate & Undergraduate Recruitment 2026',
    titleHi: 'RRB NTPC ग्रेजुएट एवं इंटर स्तरीय भर्ती 2026',
    advtNo: 'CEN 06/2026',
    startDate: '2026-10-08',
    lastDate: '2026-11-06',
    officialWebsiteUrl: 'https://www.rrbcdg.gov.in/',
    officialNotificationUrl: 'https://www.rrbcdg.gov.in/uploads/CEN_06_2026_NTPC.pdf',
    applyOnlineUrl: 'https://www.rrbapply.gov.in/',
  });
  assert.equal(genuineGovt.authentic, true);
  assert.equal(genuineGovt.isSuspectedFakeOrUnreleased, false);
  assert.equal(genuineGovt.authenticityScore, 100);
});

test('v2.6.0 NCERT media and callout normalizers preserve uncropped figures and Mint/Lavender/Amber boxes', () => {
  const media = normalizeNcertMediaBlocks({
    titleEn: 'Waves',
    mediaBlocks: [
      { url: '/assets/ncert/physics.jpg', alt: 'Transverse Wave', figureLabel: 'Fig. 1', align: 'right' },
      { url: 'https://example.org/sound.png', alt: 'Sound Wave', align: 'left' },
    ],
  });
  assert.equal(media.length, 2);
  assert.equal(media[0].align, 'right');
  assert.equal(media[1].figureLabel, 'Fig. 2');

  const boxes = normalizeNcertCalloutBoxes({
    calloutBoxes: [
      { variant: 'definition', titleEn: 'Frequency', titleHi: 'आवृत्ति', bodyEn: 'Cycles per second (Hz).', bodyHi: 'प्रति सेकंड कंपन (Hz)।' },
      { variant: 'source', titleEn: 'PYQ Extract', titleHi: 'परीक्षा निचोड़', bodyEn: 'Asked in RRB ALP 2024.', bodyHi: 'RRB ALP 2024 में पूछा गया।' },
    ],
  });
  assert.equal(boxes.length, 2);
  assert.equal(boxes[0].variant, 'definition');
  assert.equal(boxes[1].variant, 'source');
});

test('v2.6.0 NCERT anti-laziness depth audit rejects short stubs and warns below 15 related photos', () => {
  const lazy = validateNcertStudyDepth({
    contentType: 'chapter',
    bodyHi: 'Short 2 line summary only.',
    mediaBlocks: [{ id: 'f1', url: 'https://example.org/fig1.png', alt: 'Fig 1', figureLabel: 'Fig. 1', align: 'right' }],
  });
  assert.equal(lazy.isLazyStub, true);
  assert.equal(lazy.meetsStrictNcertStandard, false);
  assert.ok(lazy.errors.length >= 1);
  assert.ok(lazy.warnings.some((w) => w.includes('ANTI-LAZINESS VISUAL AUDIT')));

  const fullMedia = Array.from({ length: 16 }, (_, i) => ({
    id: `f${i + 1}`,
    url: `https://example.org/nervous-fig-${i + 1}.png`,
    alt: `Nervous diagram ${i + 1}`,
    figureLabel: `Fig. ${i + 1}`,
    align: (i % 2 === 0 ? 'right' : 'left') as 'left' | 'right',
  }));
  const rich = validateNcertStudyDepth({
    contentType: 'chapter',
    bodyHi: 'NCERT Detailed Theory '.repeat(220),
    mediaBlocks: fullMedia,
    calloutBoxes: [
      { id: 'c1', variant: 'definition', titleEn: 'Neuron', titleHi: 'न्यूरॉन', bodyEn: 'Unit', bodyHi: 'इकाई' },
      { id: 'c2', variant: 'source', titleEn: 'PYQ', titleHi: 'PYQ', bodyEn: 'RRB', bodyHi: 'RRB' },
      { id: 'c3', variant: 'tip', titleEn: 'Tip', titleHi: 'टिप', bodyEn: 'Check', bodyHi: 'चेक' },
      { id: 'c4', variant: 'definition', titleEn: 'Synapse', titleHi: 'सिनैप्स', bodyEn: 'Gap', bodyHi: 'अंतर' },
    ],
    keyPointsHi: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10'],
  });
  assert.equal(rich.isLazyStub, false);
  assert.equal(rich.meetsStrictNcertStandard, true);
  assert.equal(rich.score, 100);
  assert.equal(rich.warnings.length, 0);
});

test('v2.6.0 14-section Recruitment format validator flags skeletal jobs and scores detailed jobs 100', () => {
  const skeletal = validateJobDetailedFormat({
    type: 'latest_job',
    status: 'published',
    overviewHi: 'Short post.',
    highlights: [{ labelEn: 'Board', value: 'RRB' }],
    directLinks: [{ label: 'Website', url: 'https://indianrailways.gov.in' }],
  });
  assert.equal(skeletal.valid, false);
  assert.ok(skeletal.errors.length >= 3);
  assert.ok(skeletal.missingChecklist.length >= 4);

  const detailed = validateJobDetailedFormat({
    type: 'latest_job',
    status: 'published',
    overviewHi: 'RRB NTPC New Vacancy 2026-27 के अंतर्गत Graduate और Undergraduate स्तर पर 5,165 पदों के लिए आधिकारिक ऑनलाइन आवेदन शुरू हो चुके हैं। '.repeat(4),
    highlights: Array.from({ length: 12 }, (_, i) => ({ labelEn: `Row ${i + 1}`, value: `Val ${i + 1}` })),
    importantDates: Array.from({ length: 5 }, (_, i) => ({ labelEn: `Date ${i + 1}`, value: `2026-10-0${i + 1}` })),
    feeDetails: [{ category: 'General/OBC/EWS', amount: '₹500' }],
    vacancyBreakdown: [{ postName: 'Goods Train Manager' }],
    requiredDocuments: ['10th Marksheet', '12th Marksheet', 'Graduation', 'Aadhaar', 'Photo', 'Signature', 'Caste Cert'],
    howToApplySteps: Array.from({ length: 8 }, (_, i) => `Step ${i + 1}: Official portal पर आवेदन की पूरी प्रक्रिया करें।`),
    directLinks: Array.from({ length: 6 }, (_, i) => ({ label: `Link ${i + 1}`, url: `https://rrb.gov.in/l${i + 1}` })),
    faqs: [
      { questionEn: 'Q1', questionHi: 'Q1' },
      { questionEn: 'Q2', questionHi: 'Q2' },
      { questionEn: 'Q3', questionHi: 'Q3' },
    ],
    closingSummaryHi: 'दोस्तों उम्मीद है आपको RRB NTPC New Vacancy 2026-27 की पूरी जानकारी आसानी से समझ आई होगी।',
  });
  assert.equal(detailed.valid, true);
  assert.equal(detailed.score, 100);
  assert.equal(detailed.errors.length, 0);
});

test('v2.6.0 TCS iON section-wise CBT summary counts all 5 official question states accurately', () => {
  const rows = computeSectionWiseCbtSummary({
    test: {
      id: 't1',
      slug: 'rrb-alp-cbt1',
      titleEn: 'RRB ALP CBT-1',
      titleHi: 'RRB ALP CBT-1',
      descriptionEn: '',
      descriptionHi: '',
      category: 'Railway',
      examTag: 'RRB ALP',
      durationMinutes: 60,
      defaultNegativeMarking: 0.33,
      marksPerQuestion: 1,
      status: 'published',
      aiModel: 'test',
      version: 1,
      createdAt: '',
      updatedAt: '',
      sections: [
        { nameEn: 'Mathematics', nameHi: 'गणित', startIndex: 0, endIndex: 2 },
        { nameEn: 'General Science', nameHi: 'सामान्य विज्ञान', startIndex: 3, endIndex: 4 },
      ],
      questions: [
        { id: 'q1', questionEn: '1', questionHi: '1', optionsEn: ['a', 'b', 'c', 'd'], optionsHi: ['a', 'b', 'c', 'd'], correctIndex: 0, explanationEn: '', explanationHi: '' },
        { id: 'q2', questionEn: '2', questionHi: '2', optionsEn: ['a', 'b', 'c', 'd'], optionsHi: ['a', 'b', 'c', 'd'], correctIndex: 1, explanationEn: '', explanationHi: '' },
        { id: 'q3', questionEn: '3', questionHi: '3', optionsEn: ['a', 'b', 'c', 'd'], optionsHi: ['a', 'b', 'c', 'd'], correctIndex: 2, explanationEn: '', explanationHi: '' },
        { id: 'q4', questionEn: '4', questionHi: '4', optionsEn: ['a', 'b', 'c', 'd'], optionsHi: ['a', 'b', 'c', 'd'], correctIndex: 3, explanationEn: '', explanationHi: '' },
        { id: 'q5', questionEn: '5', questionHi: '5', optionsEn: ['a', 'b', 'c', 'd'], optionsHi: ['a', 'b', 'c', 'd'], correctIndex: 0, explanationEn: '', explanationHi: '' },
      ],
    },
    visitedIds: { q1: true, q2: true, q3: true, q4: true },
    answers: { q1: 0, q3: 2 },
    markedReview: { q2: true, q3: true },
  });
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], {
    sectionNameEn: 'Mathematics',
    sectionNameHi: 'गणित',
    total: 3,
    answered: 1,
    notAnswered: 0,
    markedReview: 1,
    answeredMarked: 1,
    notVisited: 0,
  });
  assert.deepEqual(rows[1], {
    sectionNameEn: 'General Science',
    sectionNameHi: 'सामान्य विज्ञान',
    total: 2,
    answered: 0,
    notAnswered: 1,
    markedReview: 0,
    answeredMarked: 0,
    notVisited: 1,
  });
});

test('v2.6.1 sortJobsNewestFirst completely ignores pinned flag and always places newest/updated job first', () => {
  const jobs = [
    {
      slug: 'old-pinned-job',
      pinned: true,
      publishedAt: '2026-10-01T08:00:00.000Z',
      createdAt: '2026-10-01T08:00:00.000Z',
      updatedAt: '2026-10-01T08:00:00.000Z',
    },
    {
      slug: 'mid-job',
      pinned: false,
      publishedAt: '2026-12-01T08:00:00.000Z',
      createdAt: '2026-12-01T08:00:00.000Z',
      updatedAt: '2026-12-01T08:00:00.000Z',
    },
    {
      slug: 'newest-unpinned-job',
      pinned: false,
      publishedAt: '2026-12-09T09:00:00.000Z',
      createdAt: '2026-12-09T09:00:00.000Z',
      updatedAt: '2026-12-09T09:00:00.000Z',
    },
  ];
  const sorted = sortJobsNewestFirst(jobs, 'latest');
  assert.deepEqual(
    sorted.map((j) => j.slug),
    ['newest-unpinned-job', 'mid-job', 'old-pinned-job']
  );

  const oldestFirst = sortJobsNewestFirst(jobs, 'oldest');
  assert.equal(oldestFirst[0].slug, 'old-pinned-job');
});

test('v2.6.1 Group AI Chat extracts @Full Name / @CODE / @all mentions and delivers directives non-blockingly', () => {
  const mentions = extractTeamMemberMentionsFromText(
    'Hey @Raghav Singh and @Aditya Rao, also @GJM and @all please verify official photos.'
  );
  assert.ok(mentions.includes('@all'));
  assert.ok(mentions.includes('@Raghav Singh'));
  assert.ok(mentions.includes('@Aditya Rao'));

  const now = '2026-12-09T12:00:00.000Z';
  const messages = [
    {
      id: 'msg_name_tag_1',
      senderRole: 'owner' as const,
      senderName: 'Owner (Pravej Ahmad)',
      targetModels: ['@Raghav Singh'],
      category: 'directive' as const,
      severity: 'warning' as const,
      message: '@Raghav Singh कृपया केवल genuine official notification वाली भर्तियाँ डालें।',
      status: 'open' as const,
      createdAt: '2026-12-09T11:30:00.000Z',
    },
  ];

  const byName = evaluateAiDirectiveGate({
    keyLabel: 'All Portal Sarvam AI',
    aiModel: 'Sarvam AI',
    teamMemberNames: ['Raghav Singh'],
    teamMemberCodes: ['GJM'],
    messages,
    acknowledgedIds: [],
    nowIso: now,
  });
  assert.equal(byName.hasPendingDirectives, true);
  assert.equal(byName.pendingCount, 1);
  assert.equal(byName.shouldSoftBlockPublish, false);

  const unrelatedMember = evaluateAiDirectiveGate({
    keyLabel: 'All Portal Sarvam AI',
    aiModel: 'Sarvam AI',
    teamMemberNames: ['Kabir Das'],
    teamMemberCodes: ['CA'],
    messages,
    acknowledgedIds: [],
    nowIso: now,
  });
  assert.equal(unrelatedMember.hasPendingDirectives, false);
});

test('v2.6.1 Hardened photo validator blocks bare homepages, HTML/PDF pages, and aggregator/placeholder hosts', () => {
  const homepage = validatePhotoAccuracyMetadata({ imageUrl: 'https://pib.gov.in/' });
  assert.equal(homepage.accepted, false);
  assert.ok(homepage.blockedReason?.includes('BARE HOMEPAGE'));

  const htmlPage = validatePhotoAccuracyMetadata({ imageUrl: 'https://pib.gov.in/PressReleasePage.html' });
  assert.equal(htmlPage.accepted, false);
  assert.ok(htmlPage.blockedReason?.includes('WEBPAGE / PDF'));

  const aggregator = validatePhotoAccuracyMetadata({ imageUrl: 'https://www.sarkariresult.com/uploads/job.jpg' });
  assert.equal(aggregator.accepted, false);
  assert.ok(aggregator.blockedReason?.includes('AGGREGATOR'));

  const placeholder = validatePhotoAccuracyMetadata({ imageUrl: 'https://placehold.co/800x450/png' });
  assert.equal(placeholder.accepted, false);

  const authentic = validatePhotoAccuracyMetadata({
    imageUrl: 'https://static.pib.gov.in/WriteReadData/userfiles/image/isro-gaganyaan-2026.jpg',
    imageEventYear: 2026,
    imageVerifiedRelevance: true,
    targetDateOrYear: '2026-12-09',
  });
  assert.equal(authentic.accepted, true);
  assert.equal(authentic.warnings.length, 0);
});

test('v2.6.1 Isolated Reading Mode themes render distinct Paper, matte Soft Grey, and Night palettes with zero dark: overrides', () => {
  const paper = getReadingThemeTokens('paper');
  const softGrey = getReadingThemeTokens('soft_grey');
  const night = getReadingThemeTokens('night');

  assert.equal(paper.bgHex, '#FFFFFF');
  assert.equal(softGrey.bgHex, '#DCE2EA');
  assert.equal(softGrey.sheetBgHex, '#E5E9F0');
  assert.equal(night.bgHex, '#0F141E');
  assert.notEqual(softGrey.bgHex, paper.bgHex);
  assert.notEqual(softGrey.sheetBgHex, '#FFFFFF');

  for (const tokens of [paper, softGrey, night]) {
    for (const [key, val] of Object.entries(tokens)) {
      if (typeof val === 'string') {
        assert.equal(
          val.includes('dark:'),
          false,
          `Reading theme "${tokens.mode}" token "${key}" must not contain dark: utility overrides`
        );
      }
    }
  }

  assert.equal(stepReadingFontScale('md', 1), 'lg');
  assert.equal(stepReadingFontScale('xl', 1), 'xl');
  assert.equal(stepReadingFontScale('sm', -1), 'sm');
});

test('v2.6.1 All 11 team member names extract cleanly from Group Chat @mentions and NCERT local/verified media passes while stock/placeholder fails', () => {
  assert.equal(NEXTGENERA_TEAM_DIRECTORY.length, 11);
  const all11Text = NEXTGENERA_TEAM_DIRECTORY.map((tm) => `@${tm.name}`).join(' ');
  const found = extractTeamMemberMentionsFromText(all11Text);
  assert.equal(found.length, 11);
  for (const tm of NEXTGENERA_TEAM_DIRECTORY) {
    assert.ok(found.includes(`@${tm.name}`), `Expected @${tm.name} to be extracted`);
  }

  // NCERT local curated SVG/JPG assets pass cleanly, while Wikimedia HTML page or placeholder fails
  const localDiagram = validatePhotoAccuracyMetadata({
    imageUrl: '/assets/ncert/physics-prism.jpg',
    imageVerifiedRelevance: true,
  });
  assert.equal(localDiagram.accepted, true);

  const wikiHtml = validatePhotoAccuracyMetadata({
    imageUrl: 'https://commons.wikimedia.org/wiki/File:Newton_prism.html',
  });
  assert.equal(wikiHtml.accepted, false);

  const dummyImg = validatePhotoAccuracyMetadata({
    imageUrl: 'https://via.placeholder.com/800x450.png',
  });
  assert.equal(dummyImg.accepted, false);
});

test('v3.1.0 ships 15 Exam Boards including IIT-JEE, NEET UG, CLAT/Law with syllabus links & board inference', () => {
  const boards = buildDefaultExamBoardFolders('2026-12-15T06:00:00.000Z');
  assert.equal(boards.length, 15);
  assert.ok(boards.some((b) => b.slug === 'iit-jee'));
  assert.ok(boards.some((b) => b.slug === 'neet-ug'));
  assert.ok(boards.some((b) => b.slug === 'clat-law'));

  assert.equal(EXAM_BOARD_SYLLABUS_LINKS['iit-jee'].length, 3);
  assert.equal(EXAM_BOARD_SYLLABUS_LINKS['neet-ug'].length, 3);
  assert.equal(EXAM_BOARD_SYLLABUS_LINKS['clat-law'].length, 4);

  const jeeInf = inferMockBoardAndExam({ titleEn: 'IIT JEE Main 2025 Shift 1 PYQ Mock', examTag: 'JEE Main' }, boards);
  assert.equal(jeeInf.boardSlug, 'iit-jee');
  assert.equal(jeeInf.examSlug, 'jee-main');

  const neetInf = inferMockBoardAndExam({ titleEn: 'NEET UG 2025 Official Biology Physics Chemistry PYQ', examTag: 'NEET UG' }, boards);
  assert.equal(neetInf.boardSlug, 'neet-ug');
  assert.equal(neetInf.examSlug, 'neet-ug-medical');

  const clatInf = inferMockBoardAndExam({ titleEn: 'CLAT UG 2026 Legal Reasoning Passage Mock', examTag: 'CLAT UG' }, boards);
  assert.equal(clatInf.boardSlug, 'clat-law');
  assert.equal(clatInf.examSlug, 'clat-ug');
});

test('v3.1.0 sortMocksSmartly puts new unattempted mocks on top (newest-first) and moves submitted mocks into 1..N series below', () => {
  const mocks = [
    { slug: 'mock-1', mockNumber: 1, createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z' },
    { slug: 'mock-2', mockNumber: 2, createdAt: '2026-12-05T10:00:00.000Z', updatedAt: '2026-12-05T10:00:00.000Z' },
    { slug: 'mock-3', mockNumber: 3, createdAt: '2026-12-10T10:00:00.000Z', updatedAt: '2026-12-10T10:00:00.000Z' },
    { slug: 'mock-4', mockNumber: 4, createdAt: '2026-12-15T10:00:00.000Z', updatedAt: '2026-12-15T10:00:00.000Z' },
  ];

  // User completed mock-1 and mock-3; mock-4 (newest) and mock-2 are unattempted
  const attempts = { 'mock-1': { netScore: 70 }, 'mock-3': { netScore: 80 } };
  const smart = sortMocksSmartly(mocks, attempts, 'smart');
  assert.deepEqual(
    smart.sorted.map((m) => m.slug),
    ['mock-4', 'mock-2', 'mock-1', 'mock-3']
  );
  assert.deepEqual(
    smart.unattempted.map((m) => m.slug),
    ['mock-4', 'mock-2']
  );
  assert.deepEqual(
    smart.attempted.map((m) => m.slug),
    ['mock-1', 'mock-3']
  );

  // Once user submits mock-4, mock-2 stays on top and mock-4 moves cleanly to position 4 in series below!
  const afterSubmit4 = sortMocksSmartly(mocks, { ...attempts, 'mock-4': { netScore: 90 } }, 'smart');
  assert.deepEqual(
    afterSubmit4.sorted.map((m) => m.slug),
    ['mock-2', 'mock-1', 'mock-3', 'mock-4']
  );

  // Manual toggle modes
  assert.deepEqual(
    sortMocksSmartly(mocks, attempts, 'newest').sorted.map((m) => m.slug),
    ['mock-4', 'mock-3', 'mock-2', 'mock-1']
  );
  assert.deepEqual(
    sortMocksSmartly(mocks, attempts, 'series').sorted.map((m) => m.slug),
    ['mock-1', 'mock-2', 'mock-3', 'mock-4']
  );
});




