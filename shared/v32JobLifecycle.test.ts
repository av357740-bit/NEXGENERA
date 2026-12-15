import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateJobBoxState,
  getLiveStatusTag,
  isLastDateSoonJob,
  isNewRecruitmentBoxJob,
  sortJobsForBox,
} from './jobCategories';
import { validatePhotoAccuracyMetadata } from './currentAffairs';
import { createSeedV32EntranceBoardPyqMocks } from '../server/services/seedExamPrepAndSectors';
import type { JobPost } from './types';

function makeJob(overrides: Partial<JobPost> = {}): JobPost {
  return {
    id: overrides.id || 'job-test-1',
    slug: overrides.slug || 'ssc-cgl-2026-test',
    type: overrides.type || 'latest_job',
    sector: overrides.sector || 'govt',
    titleEn: overrides.titleEn || 'SSC CGL 2026 Combined Graduate Level Recruitment',
    titleHi: overrides.titleHi || 'SSC CGL 2026 भर्ती',
    organizationEn: overrides.organizationEn || 'Staff Selection Commission',
    organizationHi: overrides.organizationHi || 'कर्मचारी चयन आयोग',
    category: overrides.category || 'SSC',
    state: overrides.state || 'All India',
    qualification: overrides.qualification || 'Graduate',
    applicationMode: overrides.applicationMode || 'online',
    totalVacancies: overrides.totalVacancies || '14582',
    startDate: overrides.startDate || '2026-12-01',
    lastDate: overrides.lastDate || '2026-12-20',
    examDate: overrides.examDate || '2027-02-15',
    summaryEn: 'Official recruitment summary.',
    summaryHi: 'आधिकारिक भर्ती सारांश।',
    officialWebsiteUrl: 'https://ssc.gov.in',
    applyOnlineUrl: 'https://ssc.gov.in/apply',
    officialNotificationUrl: 'https://ssc.gov.in/notice.pdf',
    status: 'published',
    publishedAt: overrides.publishedAt || '2026-12-15T06:00:00.000Z',
    createdAt: overrides.createdAt || '2026-12-15T06:00:00.000Z',
    updatedAt: overrides.updatedAt || '2026-12-15T06:00:00.000Z',
    ...overrides,
  } as JobPost;
}

const FIXED_NOW = new Date('2026-12-15T10:00:00.000Z');

test('isNewRecruitmentBoxJob populates all 4 job sectors and excludes upcoming/utility boxes', () => {
  assert.equal(isNewRecruitmentBoxJob(makeJob({ type: 'latest_job', sector: 'govt' })), true);
  assert.equal(isNewRecruitmentBoxJob(makeJob({ type: 'new_recruitment', sector: 'govt' })), true);
  assert.equal(isNewRecruitmentBoxJob(makeJob({ type: 'private_it', sector: 'private' })), true);
  assert.equal(isNewRecruitmentBoxJob(makeJob({ type: 'tech_diploma', sector: 'technical' })), true);
  assert.equal(isNewRecruitmentBoxJob(makeJob({ type: 'govt_apprenticeship', sector: 'apprenticeship' })), true);

  assert.equal(isNewRecruitmentBoxJob(makeJob({ type: 'upcoming_recruitment' })), false);
  assert.equal(isNewRecruitmentBoxJob(makeJob({ type: 'syllabus' })), false);
  assert.equal(isNewRecruitmentBoxJob(makeJob({ type: 'sarkari_yojana' })), false);
  assert.equal(isNewRecruitmentBoxJob(makeJob({ type: 'scholarship' })), false);
});

test('isLastDateSoonJob enforces strict 3-day window (0..3 days active, 4+ false, expired false)', () => {
  const today = makeJob({ lastDate: '2026-12-15' });
  const in2Days = makeJob({ lastDate: '2026-12-17' });
  const in3Days = makeJob({ lastDate: '2026-12-18' });
  const in4Days = makeJob({ lastDate: '2026-12-19' });
  const expired = makeJob({ lastDate: '2026-12-14' });
  const completedToday = makeJob({ lastDate: '2026-12-15', processCompleted: true });

  assert.equal(isLastDateSoonJob(today, FIXED_NOW).matches, true);
  assert.equal(isLastDateSoonJob(today, FIXED_NOW).daysLeft, 0);
  assert.equal(isLastDateSoonJob(in2Days, FIXED_NOW).matches, true);
  assert.equal(isLastDateSoonJob(in3Days, FIXED_NOW).matches, true);
  assert.equal(isLastDateSoonJob(in4Days, FIXED_NOW).matches, false);
  assert.equal(isLastDateSoonJob(expired, FIXED_NOW).matches, false);
  assert.equal(isLastDateSoonJob(expired, FIXED_NOW).isExpired, true);
  assert.equal(isLastDateSoonJob(completedToday, FIXED_NOW).matches, false);
});

test('evaluateJobBoxState + sortJobsForBox keep 0-3d active on top and demote expired without active tags', () => {
  const activeSoon = makeJob({ id: 'soon-1', lastDate: '2026-12-16' });
  const expiredForm = makeJob({ id: 'exp-1', lastDate: '2026-12-10', badgeTag: 'अंतिम दिन' });

  const activeState = evaluateJobBoxState(activeSoon, 'last_date_soon', FIXED_NOW);
  const expiredState = evaluateJobBoxState(expiredForm, 'last_date_soon', FIXED_NOW);

  assert.equal(activeState.included, true);
  assert.equal(activeState.demoted, false);
  assert.equal(activeState.showActiveTag, true);

  assert.equal(expiredState.included, true);
  assert.equal(expiredState.demoted, true);
  assert.equal(expiredState.showActiveTag, false);
  assert.ok(expiredState.historicalNoteHi && expiredState.historicalNoteHi.length > 0);

  const sorted = sortJobsForBox([expiredForm, activeSoon], 'last_date_soon', FIXED_NOW);
  assert.equal(sorted[0].id, 'soon-1');
  assert.equal(sorted[1].id, 'exp-1');
});

test('non-destructive lifecycle: Answer Key demotes Admit Card, Result Out highlights New Recruitment & demotes Answer Key, Completed archives cleanly', () => {
  const activeAdmit = makeJob({
    id: 'admit-active',
    type: 'admit_card',
    admitCardReleasedAt: '2026-12-14T08:00:00.000Z',
    lifecycleStage: 'admit_card',
  });
  const pastAdmitNowAnswerKey = makeJob({
    id: 'admit-past',
    type: 'answer_key',
    admitCardReleasedAt: '2026-12-01T08:00:00.000Z',
    answerKeyReleasedAt: '2026-12-14T08:00:00.000Z',
    lifecycleStage: 'answer_key',
  });
  const resultDeclaredJob = makeJob({
    id: 'result-active',
    type: 'result',
    recruitmentOrigin: true,
    answerKeyReleasedAt: '2026-12-05T08:00:00.000Z',
    resultDeclaredAt: '2026-12-15T06:00:00.000Z',
    lifecycleStage: 'result',
  });
  const completedJob = makeJob({
    id: 'completed-1',
    type: 'result',
    recruitmentOrigin: true,
    resultDeclaredAt: '2026-11-20T06:00:00.000Z',
    processCompleted: true,
    lifecycleStage: 'completed',
    completedAt: '2026-12-01T06:00:00.000Z',
  });

  // Admit Card box: active admit card on top, superseded admit card demoted below (NOT deleted)
  const admitActiveState = evaluateJobBoxState(activeAdmit, 'admit_card', FIXED_NOW);
  const admitPastState = evaluateJobBoxState(pastAdmitNowAnswerKey, 'admit_card', FIXED_NOW);
  assert.equal(admitActiveState.included, true);
  assert.equal(admitActiveState.demoted, false);
  assert.equal(admitPastState.included, true);
  assert.equal(admitPastState.demoted, true);
  assert.equal(admitPastState.showActiveTag, false);

  // Answer Key box: resultDeclaredJob still included historically, demoted quietly below active answer key
  const akActiveState = evaluateJobBoxState(pastAdmitNowAnswerKey, 'answer_key', FIXED_NOW);
  const akPastState = evaluateJobBoxState(resultDeclaredJob, 'answer_key', FIXED_NOW);
  assert.equal(akActiveState.included, true);
  assert.equal(akActiveState.demoted, false);
  assert.equal(akPastState.included, true);
  assert.equal(akPastState.demoted, true);

  // New Recruitment box: resultDeclaredJob highlighted with "Result Out", completedJob demoted with zero active tags
  const nrResultState = evaluateJobBoxState(resultDeclaredJob, 'new_recruitment', FIXED_NOW);
  const nrCompletedState = evaluateJobBoxState(completedJob, 'new_recruitment', FIXED_NOW);
  assert.equal(nrResultState.included, true);
  assert.equal(nrResultState.demoted, false);
  assert.equal(nrResultState.stageTagLabel, 'Result Out');
  assert.equal(nrCompletedState.included, true);
  assert.equal(nrCompletedState.demoted, true);
  assert.equal(nrCompletedState.showActiveTag, false);
});

test('getLiveStatusTag strips stale urgent / अंतिम दिन tags on expired or completed jobs', () => {
  const expiredWithStaleBadge = makeJob({
    lastDate: '2026-12-01',
    badgeTag: 'अंतिम दिन',
  });
  const completedWithBadge = makeJob({
    lastDate: '2026-12-25',
    badgeTag: 'Last Day Today',
    processCompleted: true,
    lifecycleStage: 'completed',
  });

  const expiredTag = getLiveStatusTag(expiredWithStaleBadge, FIXED_NOW);
  assert.equal(expiredTag.label, '');

  const completedTag = getLiveStatusTag(completedWithBadge, FIXED_NOW);
  assert.equal(completedTag.label, '');
});

test('validatePhotoAccuracyMetadata hard-blocks missing imageUrl when requirePhoto is true', () => {
  const missingBlocked = validatePhotoAccuracyMetadata({
    imageUrl: '',
    requirePhoto: true,
  });
  assert.equal(missingBlocked.accepted, false);
  assert.match(String(missingBlocked.blockedReason || ''), /MANDATORY PHOTO/i);

  const validPhoto = validatePhotoAccuracyMetadata({
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/5/55/Emblem_of_India.svg',
    requirePhoto: true,
  });
  assert.equal(validPhoto.accepted, true);
});

test('createSeedV32EntranceBoardPyqMocks creates 3 verified section-wise PYQ mocks for IIT-JEE, NEET UG & CLAT UG', () => {
  const mocks = createSeedV32EntranceBoardPyqMocks();
  assert.equal(mocks.length, 3);
  const folders = mocks.map((m) => m.examGroupSlug).sort();
  assert.deepEqual(folders, ['clat-law', 'iit-jee', 'neet-ug']);

  for (const mock of mocks) {
    assert.equal(mock.paperMode, 'section_wise');
    assert.equal(mock.pyqVerified, true);
    const distinctTopics = new Set(mock.questions.map((q) => q.topic).filter(Boolean));
    assert.ok(distinctTopics.size >= 3, `Expected >= 3 section topics for ${mock.slug}`);
    assert.ok(Array.isArray(mock.questions) && mock.questions.length >= 6);
    for (const q of mock.questions) {
      assert.ok(q.questionHi.trim().length > 5);
      assert.ok(q.questionEn.trim().length > 5);
      assert.equal(q.optionsEn.length, 4);
      assert.equal(q.optionsHi.length, 4);
    }
  }
});
