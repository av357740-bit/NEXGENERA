import assert from 'node:assert/strict';
import test from 'node:test';
import { JOB_SECTORS, isTechnicalJob, matchesSectorView } from './jobCategories';
import { SUBJECT_SUB_NAV_TABS, buildOfflineClassNoteHtml, evaluateCbtSubmission } from './examPrep';
import { CA_SUB_NAV_TABS } from './currentAffairs';
import { APP_VERSION, CHANGELOG_ENTRIES } from './version';
import type { JobPost, PracticeMcq, SubjectStudyItem } from './types';
import {
  MCP_TAB_SCOPE_OPTIONS,
  getToolsForTierAndScope,
  parseMcpTabScope,
} from '../server/mcp/tools';

function makeJob(overrides: Partial<JobPost>): JobPost {
  const now = new Date().toISOString();
  return {
    id: 'job_test',
    slug: 'job-test',
    sector: 'govt',
    type: 'latest_job',
    advtNo: 'ADVT-01/2026',
    titleEn: 'General Clerk Recruitment 2026',
    titleHi: 'सामान्य क्लर्क भर्ती 2026',
    organizationEn: 'SSC',
    organizationHi: 'एसएससी',
    summaryEn: 'Summary',
    summaryHi: 'सारांश',
    category: 'SSC',
    state: 'All India',
    qualification: 'Graduate',
    totalVacancies: '500',
    salaryRange: '₹35,000',
    ageLimit: '18-30',
    applicationFeeSummary: '₹100',
    applicationMode: 'online',
    startDate: '2026-11-01',
    lastDate: '2026-11-30',
    examDate: 'TBD',
    importantDates: [],
    feeDetails: [],
    vacancyBreakdown: [],
    selectionProcess: [],
    officialWebsiteUrl: 'https://ssc.gov.in',
    officialNotificationUrl: 'https://ssc.gov.in/notice',
    applyOnlineUrl: 'https://ssc.gov.in/apply',
    status: 'published',
    sourceVerified: true,
    pinned: false,
    version: 1,
    aiModel: 'Test Runner',
    aiUpdates: [],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

test('APP_VERSION matches top changelog entry and retains v2.2.0 history', () => {
  assert.equal(APP_VERSION, CHANGELOG_ENTRIES[0].version);
  assert.ok(CHANGELOG_ENTRIES.some((c) => c.version === '2.2.0'));
});

test('JOB_SECTORS order is strictly Govt -> Private -> Technical -> Apprenticeship (last)', () => {
  const order = JOB_SECTORS.map((s) => s.sector);
  assert.deepEqual(order, ['govt', 'private', 'technical', 'apprenticeship']);
});

test('Technical Jobs cross-sector mirroring works for Govt Tech, Private Tech, and opt-outs', () => {
  const rrbAlp = makeJob({
    sector: 'govt',
    isTechnical: true,
    technicalTrack: 'govt',
    titleEn: 'RRB ALP & Technician Recruitment 2026',
  });
  const ltGet = makeJob({
    sector: 'private',
    type: 'private_core',
    isTechnical: true,
    technicalTrack: 'private',
    titleEn: 'L&T Graduate Engineer Trainee (GET)',
  });
  const nonTechClerk = makeJob({
    sector: 'govt',
    titleEn: 'SSC Lower Division Clerk (LDC) Recruitment 2026',
  });
  const explicitOptOut = makeJob({
    sector: 'govt',
    isTechnical: false,
    titleEn: 'Engineering Department Clerk (Non-Tech Admin)',
  });

  // Govt technical job appears in BOTH Govt Jobs AND Technical Jobs (not Private/Apprenticeship)
  assert.equal(isTechnicalJob(rrbAlp), true);
  assert.equal(matchesSectorView(rrbAlp, 'govt'), true);
  assert.equal(matchesSectorView(rrbAlp, 'technical'), true);
  assert.equal(matchesSectorView(rrbAlp, 'private'), false);
  assert.equal(matchesSectorView(rrbAlp, 'apprenticeship'), false);

  // Private technical job appears in BOTH Private Jobs AND Technical Jobs (not Govt/Apprenticeship)
  assert.equal(isTechnicalJob(ltGet), true);
  assert.equal(matchesSectorView(ltGet, 'private'), true);
  assert.equal(matchesSectorView(ltGet, 'technical'), true);
  assert.equal(matchesSectorView(ltGet, 'govt'), false);

  // Non-technical Govt job stays ONLY in Govt Jobs
  assert.equal(isTechnicalJob(nonTechClerk), false);
  assert.equal(matchesSectorView(nonTechClerk, 'govt'), true);
  assert.equal(matchesSectorView(nonTechClerk, 'technical'), false);

  // Explicit isTechnical: false opts out even if keyword matches
  assert.equal(isTechnicalJob(explicitOptOut), false);
  assert.equal(matchesSectorView(explicitOptOut, 'technical'), false);
});

test('Exam Prep & Current Affairs sub-nav include Class Notes right after Download', () => {
  const subjIds = SUBJECT_SUB_NAV_TABS.map((t) => t.id);
  const caIds = CA_SUB_NAV_TABS.map((t) => t.id);

  assert.equal(subjIds.indexOf('class_notes'), subjIds.indexOf('download') + 1);
  assert.equal(caIds.indexOf('class_notes'), caIds.indexOf('download') + 1);
});

test('buildOfflineClassNoteHtml generates complete standalone offline HTML with notes, one-liners, quiz & YouTube link', () => {
  const now = new Date().toISOString();
  const item: SubjectStudyItem = {
    id: 'cn_test',
    slug: 'physics-class-1-test',
    subjectSlug: 'physics',
    contentType: 'class_notes',
    classNumber: 1,
    titleEn: 'Electricity & Ohm Law — Class 1',
    titleHi: 'विद्युत एवं ओम का नियम — क्लास 1',
    teacherName: 'Khan Sir Physics',
    classDate: '2026-11-24',
    videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    summaryEn: 'Complete revision of Ohm law and circuits.',
    summaryHi: 'ओम के नियम और परिपथ का संपूर्ण रिवीज़न।',
    bodyEn: 'V = I × R at constant temperature.',
    bodyHi: 'स्थिर ताप पर V = I × R होता है।',
    keyPointsEn: ['SI unit of resistance is Ohm'],
    keyPointsHi: ['प्रतिरोध का SI मात्रक ओम होता है'],
    qaPairs: [
      {
        questionEn: 'What is the SI unit of resistance?',
        questionHi: 'प्रतिरोध का SI मात्रक क्या है?',
        answerEn: 'Ohm (Ω)',
        answerHi: 'ओम (Ω)',
      },
    ],
    mcqs: [
      {
        id: 'q1',
        questionEn: 'Formula for electric power?',
        questionHi: 'विद्युत शक्ति का सूत्र?',
        optionsEn: ['P = VI', 'P = V/I', 'P = I/V', 'P = R/V'],
        optionsHi: ['P = VI', 'P = V/I', 'P = I/V', 'P = R/V'],
        correctIndex: 0,
        explanationEn: 'Electric power equals voltage times current.',
        explanationHi: 'विद्युत शक्ति = विभवांतर × धारा।',
      },
    ],
    examTags: ['RRB ALP', 'SSC CGL'],
    status: 'published',
    aiModel: 'Test Runner',
    createdAt: now,
    updatedAt: now,
    version: 1,
  };

  const html = buildOfflineClassNoteHtml({
    item,
    subjectNameEn: 'Physics',
    subjectNameHi: 'भौतिक विज्ञान',
    langMode: 'hi',
  });
  assert.match(html, /^<!doctype html>/i);
  assert.ok(html.includes('विद्युत एवं ओम का नियम'));
  assert.ok(html.includes('Khan Sir Physics'));
  assert.ok(html.includes('https://www.youtube.com/watch?v=dQw4w9WgXcQ'));
  assert.ok(html.includes('प्रतिरोध का SI मात्रक क्या है?'));
  assert.ok(html.includes('विद्युत शक्ति का सूत्र?'));
});

test('evaluateCbtSubmission accurately computes -0.5 (SSC CGL) and -0.33 (RRB ALP) negative marking', () => {
  const questions: PracticeMcq[] = [
    {
      id: 'q1',
      questionEn: 'Q1',
      questionHi: 'प्र1',
      optionsEn: ['A', 'B', 'C', 'D'],
      optionsHi: ['A', 'B', 'C', 'D'],
      correctIndex: 0,
      explanationEn: 'Exp1',
      explanationHi: 'व्याख्या 1',
    },
    {
      id: 'q2',
      questionEn: 'Q2',
      questionHi: 'प्र2',
      optionsEn: ['A', 'B', 'C', 'D'],
      optionsHi: ['A', 'B', 'C', 'D'],
      correctIndex: 1,
      explanationEn: 'Exp2',
      explanationHi: 'व्याख्या 2',
    },
    {
      id: 'q3',
      questionEn: 'Q3',
      questionHi: 'प्र3',
      optionsEn: ['A', 'B', 'C', 'D'],
      optionsHi: ['A', 'B', 'C', 'D'],
      correctIndex: 2,
      explanationEn: 'Exp3',
      explanationHi: 'व्याख्या 3',
    },
  ];

  // SSC CGL: +2 / -0.5 => 1 correct (+2), 1 wrong (-0.5), 1 skipped (0) => netScore 1.5 / 6
  const sscScore = evaluateCbtSubmission(questions, { q1: 0, q2: 0 }, {}, 2, 0.5);
  assert.equal(sscScore.correct, 1);
  assert.equal(sscScore.wrong, 1);
  assert.equal(sscScore.unattempted, 1);
  assert.equal(sscScore.netScore, 1.5);
  assert.equal(sscScore.maxMarks, 6);

  // RRB ALP: +1 / -0.33 => 2 correct (+2), 1 wrong (-0.33) => netScore 1.67 / 3
  const rrbScore = evaluateCbtSubmission(questions, { q1: 0, q2: 1, q3: 0 }, {}, 1, 0.33);
  assert.equal(rrbScore.correct, 2);
  assert.equal(rrbScore.wrong, 1);
  assert.equal(rrbScore.netScore, 1.67);
});

test('MCP scopes are cleanly unified into 8 scopes (including ai_hub & owner_supervisor) with full Jobs & Exam Prep tool coverage', () => {
  const scopes = MCP_TAB_SCOPE_OPTIONS.map((o) => o.scope);
  assert.deepEqual(scopes, ['all', 'home', 'jobs', 'exam_prep', 'videos', 'modules', 'ai_hub', 'owner_supervisor']);

  // Unified slugs & technical alias resolve cleanly; legacy keys remain backward compatible
  assert.equal(parseMcpTabScope('jobs'), 'jobs');
  assert.equal(parseMcpTabScope('jobs-technical'), 'jobs');
  assert.equal(parseMcpTabScope('exam-prep'), 'exam_prep');
  assert.equal(parseMcpTabScope('jobs-govt'), 'jobs_govt');

  // Unified 'jobs' scope includes new v2.2.0 technical mirroring & sector health tools
  const jobToolNames = new Set(getToolsForTierAndScope('content_ai', 'jobs').map((t) => t.name));
  assert.ok(jobToolNames.has('job_get_sector_rules_and_checklist'));
  assert.ok(jobToolNames.has('job_mark_technical_or_mirror'));
  assert.ok(jobToolNames.has('job_list_by_sector_and_box'));
  assert.ok(jobToolNames.has('job_audit_sector_health'));
  assert.ok(jobToolNames.has('portal_append_playbook_note'));

  // Unified 'exam_prep' scope includes Current Affairs + Subjects + Full-Length PYQ Mock + Class Notes tools
  const examPrepToolNames = new Set(getToolsForTierAndScope('content_ai', 'exam_prep').map((t) => t.name));
  assert.ok(examPrepToolNames.has('ca_get_daily_schedule_context'));
  assert.ok(examPrepToolNames.has('subject_create_or_update'));
  assert.ok(examPrepToolNames.has('exam_get_full_length_pyq_rules'));
  assert.ok(examPrepToolNames.has('exam_create_full_length_mock_test'));
  assert.ok(examPrepToolNames.has('exam_append_mock_test_questions'));
  assert.ok(examPrepToolNames.has('class_notes_publish_card'));
  assert.ok(examPrepToolNames.has('class_notes_append_practice_and_oneliners'));
});

test('Zero-Personal-Data Privacy Shield blocks PII & secrets in AI self-learning memory while saving valid lessons', async () => {
  const { PortalDataStore } = await import('../server/services/dataStore');
  const store = new PortalDataStore();

  // Must block emails, Indian phone numbers, tokens, PINs, Aadhaar, PAN, home addresses
  assert.equal(store.appendAiPlaybookNote({ category: 'mistake_fix', note: 'Contact user@example.com for details', aiModel: 'Test' }).ok, false);
  assert.equal(store.appendAiPlaybookNote({ category: 'mistake_fix', note: 'Call +91 9876543210 before posting', aiModel: 'Test' }).ok, false);
  assert.equal(store.appendAiPlaybookNote({ category: 'mistake_fix', note: 'Use Bearer cp_ai_secret_12345678901234', aiModel: 'Test' }).ok, false);
  assert.equal(store.appendAiPlaybookNote({ category: 'mistake_fix', note: 'Aadhaar 1234 5678 9012 verified', aiModel: 'Test' }).ok, false);
  assert.equal(store.appendAiPlaybookNote({ category: 'mistake_fix', note: 'PAN ABCDE1234F stored', aiModel: 'Test' }).ok, false);
  assert.equal(store.appendAiPlaybookNote({ category: 'mistake_fix', note: 'Owner PIN: 123456', aiModel: 'Test' }).ok, false);

  // Must accept clean operational mistake-fix lesson
  const valid = store.appendAiPlaybookNote({
    category: 'mistake_fix',
    note: 'Always mirror Govt RRB ALP jobs into Technical Jobs by setting isTechnical=true and technicalTrack="govt".',
    aiModel: 'Gemini 2.5 Pro',
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.record?.category, 'mistake_fix');
});
