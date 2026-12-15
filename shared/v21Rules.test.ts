import test from 'node:test';
import assert from 'node:assert/strict';
import { isOfflineJob, isLastDateSoonJob, getSectorHubBoxes, parseJobSector } from './jobCategories';
import { buildRrbQaOneLiner, evaluateCbtSubmission, getCbtQuestionState, computeCbtPaletteSummary } from './examPrep';
import type { CurrentAffairPost, PracticeMcq } from './types';
import { APP_VERSION, CHANGELOG_ENTRIES } from './version';

test('isOfflineJob strictly accepts ONLY pure offline jobs and excludes hybrid both/online jobs', () => {
  assert.equal(isOfflineJob({ applicationMode: 'offline', type: 'offline_jobs' }), true);
  assert.equal(isOfflineJob({ applicationMode: 'offline', type: 'latest_job' }), true);
  assert.equal(isOfflineJob({ applicationMode: 'offline', type: 'upcoming_recruitment' }), true);

  // Hybrid online+offline ('both') MUST NEVER appear in Offline Jobs
  assert.equal(isOfflineJob({ applicationMode: 'both', type: 'latest_job' }), false);
  assert.equal(isOfflineJob({ applicationMode: 'both', type: 'offline_jobs' }), false);
  assert.equal(isOfflineJob({ applicationMode: 'both', type: 'private_walkin' }), false);

  // Pure online jobs MUST NEVER appear in Offline Jobs
  assert.equal(isOfflineJob({ applicationMode: 'online', type: 'latest_job' }), false);
  assert.equal(isOfflineJob({ applicationMode: 'online', type: 'offline_jobs' }), false);
});

test('isLastDateSoonJob strictly matches 0..10 days remaining and excludes expired or >10d', () => {
  const now = new Date('2026-11-25T08:00:00+05:30');
  assert.equal(isLastDateSoonJob({ lastDate: '2026-11-25', type: 'latest_job' }, now).matches, true);
  assert.equal(isLastDateSoonJob({ lastDate: '2026-11-28', type: 'latest_job' }, now).matches, true);
  assert.equal(isLastDateSoonJob({ lastDate: '2026-12-05', type: 'latest_job' }, now).matches, true);
  assert.equal(isLastDateSoonJob({ lastDate: '2026-12-06', type: 'latest_job' }, now).matches, false);
  assert.equal(isLastDateSoonJob({ lastDate: '2026-11-24', type: 'latest_job' }, now).matches, false);
  assert.equal(isLastDateSoonJob({ lastDate: '2026-11-27', type: 'latest_blog' }, now).matches, false);
});

test('3-Sector Jobs Hub boxes cover Govt (13), Private (10), and Apprenticeship (7)', () => {
  assert.equal(parseJobSector('govt'), 'govt');
  assert.equal(parseJobSector('private'), 'private');
  assert.equal(parseJobSector('apprenticeship'), 'apprenticeship');
  assert.equal(getSectorHubBoxes('govt').length, 13);
  assert.equal(getSectorHubBoxes('private').length, 10);
  assert.equal(getSectorHubBoxes('apprenticeship').length, 7);
});

test('buildRrbQaOneLiner produces direct Railway RRB Q-A format without repetitive Haal Hi Mein spam', () => {
  const mockPost: CurrentAffairPost = {
    id: 'ca_test_1',
    slug: 'isro-gaganyaan-2026',
    date: '2026-11-25',
    category: 'Science & Tech',
    headlineEn: 'ISRO successfully tests Gaganyaan Crew Escape System in Sriharikota',
    headlineHi: 'हाल ही में ISRO ने श्रीहरिकोटा में गगनयान क्रू एस्केप सिस्टम का सफल परीक्षण किया',
    summaryEn: 'ISRO completed the pad abort validation.',
    summaryHi: 'ISRO ने पैड एबॉर्ट परीक्षण पूरा किया।',
    analysisEn: 'Detailed test analysis.',
    analysisHi: 'विस्तृत विश्लेषण।',
    keyTakeawaysEn: ['ISRO validated crew escape at Sriharikota'],
    keyTakeawaysHi: ['ISRO ने श्रीहरिकोटा में क्रू एस्केप का सफल परीक्षण किया'],
    examTags: ['RRB NTPC'],
    mcqs: [],
    sourceName: 'ISRO',
    sourceUrl: 'https://www.isro.gov.in',
    sourceVerified: true,
    status: 'published',
    aiModel: 'Editorial Desk',
    createdAt: '2026-11-25T00:00:00Z',
    updatedAt: '2026-11-25T00:00:00Z',
    publishedAt: '2026-11-25T00:00:00Z',
    version: 1,
  };
  const brief = buildRrbQaOneLiner(mockPost, 1);
  assert.equal(brief.sequenceNumber, 1);
  assert.ok(brief.questionHi.length > 10);
  assert.ok(brief.answerHi.length > 2);
  assert.equal(brief.questionHi.includes('हाल ही में'), false);
});

test('TCS iON CBT 5-state palette and negative-marking scoring compute accurately', () => {
  assert.equal(
    getCbtQuestionState({ questionId: 'q1', visitedIds: {}, answers: {}, markedReview: {} }),
    'not_visited'
  );
  assert.equal(
    getCbtQuestionState({ questionId: 'q1', visitedIds: { q1: true }, answers: {}, markedReview: {} }),
    'not_answered'
  );
  assert.equal(
    getCbtQuestionState({ questionId: 'q1', visitedIds: { q1: true }, answers: { q1: 1 }, markedReview: {} }),
    'answered'
  );
  assert.equal(
    getCbtQuestionState({ questionId: 'q1', visitedIds: { q1: true }, answers: {}, markedReview: { q1: true } }),
    'marked_review'
  );
  assert.equal(
    getCbtQuestionState({ questionId: 'q1', visitedIds: { q1: true }, answers: { q1: 1 }, markedReview: { q1: true } }),
    'answered_marked'
  );

  const summary = computeCbtPaletteSummary({
    questionIds: ['q1', 'q2', 'q3'],
    visitedIds: { q1: true, q2: true },
    answers: { q1: 1, q2: 2 },
    markedReview: { q2: true },
  });
  assert.equal(summary.answered, 1);
  assert.equal(summary.answeredMarked, 1);
  assert.equal(summary.notVisited, 1);
  assert.equal(summary.evaluatedCount, 2);

  const questions: PracticeMcq[] = [
    {
      id: 'q1',
      questionEn: 'Q1',
      questionHi: 'Q1',
      optionsEn: ['A', 'B', 'C', 'D'],
      optionsHi: ['A', 'B', 'C', 'D'],
      correctIndex: 1,
      explanationEn: 'Exp1',
      explanationHi: 'Exp1',
    },
    {
      id: 'q2',
      questionEn: 'Q2',
      questionHi: 'Q2',
      optionsEn: ['A', 'B', 'C', 'D'],
      optionsHi: ['A', 'B', 'C', 'D'],
      correctIndex: 0,
      explanationEn: 'Exp2',
      explanationHi: 'Exp2',
    },
    {
      id: 'q3',
      questionEn: 'Q3',
      questionHi: 'Q3',
      optionsEn: ['A', 'B', 'C', 'D'],
      optionsHi: ['A', 'B', 'C', 'D'],
      correctIndex: 2,
      explanationEn: 'Exp3',
      explanationHi: 'Exp3',
    },
  ];
  const stats = evaluateCbtSubmission(questions, { q1: 1, q2: 2 }, { q2: true }, 1, 0.33);
  assert.equal(stats.correct, 1);
  assert.equal(stats.wrong, 1);
  assert.equal(stats.unattempted, 1);
  assert.equal(stats.evaluatedMarkedCount, 1);
  assert.equal(stats.netScore, 0.67);
});

test('Portal version matches top changelog entry and retains v2.1.0 history', () => {
  assert.equal(CHANGELOG_ENTRIES[0].version, APP_VERSION);
  assert.ok(CHANGELOG_ENTRIES.some((entry) => entry.version === '2.1.0'));
});
