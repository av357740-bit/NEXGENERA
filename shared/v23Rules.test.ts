import assert from 'node:assert/strict';
import test from 'node:test';
import { getIstDateKey } from '../server/services/authService';
import {
  auditJobLinksBundle,
  detectFakeDirectPdfLabel,
  normalizeDirectLinksWithSyllabus,
} from '../server/services/linkValidator';
import {
  pickNonRepeatingRelated,
  recordVisitedSlug,
  resetRelatedHistory,
} from '../src/lib/relatedReading';
import { getPanIndiaBoardChecklist } from './indiaBoardsDirectory';
import {
  isTeamMemberOnline,
  NEXTGENERA_TEAM_DIRECTORY,
  TEAM_ONLINE_WINDOW_MS,
} from './teamDirectory';

test('v2.3 IST midnight reset rolls Today Calls date at 00:00 IST (18:30 UTC)', () => {
  const beforeIstMidnight = Date.parse('2026-11-26T18:29:59.000Z'); // 23:59:59 IST on 26 Nov
  const afterIstMidnight = Date.parse('2026-11-26T18:30:01.000Z');  // 00:00:01 IST on 27 Nov
  assert.equal(getIstDateKey(beforeIstMidnight), '2026-11-26');
  assert.equal(getIstDateKey(afterIstMidnight), '2026-11-27');
});

test('v2.3 Team 30-minute Online/Offline presence rule & 11-member roster', () => {
  assert.equal(NEXTGENERA_TEAM_DIRECTORY.length, 11);
  assert.equal(TEAM_ONLINE_WINDOW_MS, 30 * 60 * 1000);

  const now = Date.parse('2026-11-26T12:00:00.000Z');
  const active29mAgo = new Date(now - 29 * 60 * 1000).toISOString();
  const stale31mAgo = new Date(now - 31 * 60 * 1000).toISOString();

  assert.equal(isTeamMemberOnline(active29mAgo, now), true);
  assert.equal(isTeamMemberOnline(stale31mAgo, now), false);
  assert.equal(isTeamMemberOnline(null, now), false);
});

test('v2.3 Anti-Fake-PDF & Anti-Aggregator link audit rejects misleading homepage PDF labels', async () => {
  const fakeNotification = detectFakeDirectPdfLabel('Download Official Notification PDF', 'https://ssc.gov.in/');
  assert.equal(fakeNotification.isFakeDirectPdf, true);

  const fakeSyllabus = detectFakeDirectPdfLabel('Download Syllabus PDF', 'https://bpsc.bihar.gov.in');
  assert.equal(fakeSyllabus.isFakeDirectPdf, true);

  const honestHomepage = detectFakeDirectPdfLabel('Official Website', 'https://ssc.gov.in/');
  assert.equal(honestHomepage.isFakeDirectPdf, false);

  const deepPdf = detectFakeDirectPdfLabel(
    'Download Official Notification PDF',
    'https://ssc.gov.in/api/attachment/uploads/notice_cgl_2026.pdf'
  );
  assert.equal(deepPdf.isFakeDirectPdf, false);

  const report = await auditJobLinksBundle(
    [
      { label: 'Download Official Notification PDF', url: 'https://ssc.gov.in/' },
      { label: 'Apply Online', url: 'https://www.sarkariresult.com/ssc-cgl/' },
      { label: 'Syllabus PDF', url: 'https://dshelpingforever.com/ssc-syllabus/' },
      { label: 'Official Website', url: 'https://upsc.gov.in/' },
    ],
    { performNetworkCheck: false }
  );
  assert.equal(report.allPassed, false);
  assert.equal(report.blockingErrors.length, 3);
});

test('v2.3 Mandatory Official Syllabus row auto-appends to Important Official Direct Links', () => {
  const rows = normalizeDirectLinksWithSyllabus([], {
    applyOnlineUrl: 'https://ssc.gov.in/login',
    officialNotificationUrl: 'https://ssc.gov.in/uploads/notice.pdf',
    officialWebsiteUrl: 'https://ssc.gov.in',
    linkedSyllabusSlug: 'ssc-cgl-2026-syllabus',
  });

  const hasSyllabusRow = rows.some((r) => /syllabus/i.test(r.label) && r.url === '/jobs/ssc-cgl-2026-syllabus');
  assert.equal(hasSyllabusRow, true);
  assert.ok(rows.length >= 4);
});

test('v2.3 Pan-India Official Recruitment Board Checklist covers Central, Bihar, All 28 States + 8 UTs & Private', () => {
  const full = getPanIndiaBoardChecklist({ sector: 'all' });
  assert.ok(full.centralBoards.length >= 10);
  assert.equal(full.stateAndUtBoards.length, 36);
  assert.ok(full.reputedPrivateCompanies.length >= 5);

  const bihar = getPanIndiaBoardChecklist({ region: 'bihar' });
  assert.ok(
    bihar.stateAndUtBoards.some(
      (b) => /BPSC/i.test(b.board) && /BSSC/i.test(b.board) && /Beltron/i.test(b.board)
    )
  );
});

test('v2.3 Smart Anti-Repeat "ये भी पढ़ें" engine never loops A -> B -> C back to A or B', () => {
  resetRelatedHistory();
  const catalog = Array.from({ length: 12 }, (_, i) => ({
    slug: `job-post-${i + 1}`,
    title: `Job Post ${i + 1}`,
  }));

  // Step 1: User reads A (job-post-1)
  recordVisitedSlug('job-post-1');
  const onA = pickNonRepeatingRelated({
    candidates: catalog,
    currentSlug: 'job-post-1',
    count: 2,
    slotKey: 'inline-1',
    markAsShown: true,
  });
  assert.equal(onA.length, 2);
  assert.ok(!onA.some((x) => x.slug === 'job-post-1'));

  // Step 2: User clicks first recommendation B
  const slugB = onA[0].slug;
  recordVisitedSlug(slugB);
  const onB = pickNonRepeatingRelated({
    candidates: catalog,
    currentSlug: slugB,
    count: 2,
    slotKey: 'inline-1',
    markAsShown: true,
  });
  assert.equal(onB.length, 2);
  assert.ok(!onB.some((x) => x.slug === 'job-post-1' || x.slug === slugB));

  // Step 3: User clicks first recommendation C — MUST NOT loop back to A or B!
  const slugC = onB[0].slug;
  recordVisitedSlug(slugC);
  const onC = pickNonRepeatingRelated({
    candidates: catalog,
    currentSlug: slugC,
    count: 2,
    slotKey: 'inline-1',
    markAsShown: true,
  });
  assert.equal(onC.length, 2);
  assert.ok(!onC.some((x) => x.slug === 'job-post-1' || x.slug === slugB || x.slug === slugC));

  resetRelatedHistory();
});
