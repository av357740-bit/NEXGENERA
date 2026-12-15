import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ATTENDANCE_WINDOW_HOURS,
  GROUP_CHAT_WINDOW_HOURS,
  MANDATORY_PRE_WORK_CHECKLIST_RULE_TEXT,
  MIX_LANGUAGE_ENGLISH_WORD_RULE_TEXT,
  VERBATIM_PDF_SOLUTION_RULE_TEXT,
  resolveScheduleBoundTeamMemberId,
  filterWithinHours,
  computeScheduleTimelinessReport,
  formatCompactIstLastUpdated,
} from './v25Rules';
import { DEFAULT_EXAM_SUBJECTS } from './examPrep';
import {
  NCERT_CORE_CHAPTER_SEEDS,
  buildDefaultSubjectChapters,
  isNcertCoreSubject,
  synthesizeSubjectChapterCatalog,
} from './ncertChapters';
import type { AiScheduleAttendanceRecord, ScheduleMemberBinding, SubjectStudyItem } from './types';

test('1-Schedule-1-Team-Member binding resolves exact member by scheduleCode and section', () => {
  const bindings: ScheduleMemberBinding[] = [
    {
      id: 'b1',
      scheduleCode: 'daily_ca_morning',
      scheduleTitle: 'Daily Current Affairs 08:00 AM',
      teamMemberId: 'aditya-rao',
      expectedTimeIst: '08:00',
      graceMinutes: 15,
      sectionHint: 'current_affairs',
    },
    {
      id: 'b2',
      scheduleCode: 'jobs_evening',
      scheduleTitle: 'Govt Jobs 07:00 PM',
      teamMemberId: 'raghav-singh',
      expectedTimeIst: '19:00',
      graceMinutes: 20,
      sectionHint: 'jobs',
    },
  ];

  const byCode = resolveScheduleBoundTeamMemberId(bindings, ['aditya-rao', 'raghav-singh'], {
    scheduleCode: 'jobs_evening',
  });
  assert.equal(byCode.memberId, 'raghav-singh');
  assert.equal(byCode.matchedBinding?.scheduleCode, 'jobs_evening');

  const bySection = resolveScheduleBoundTeamMemberId(bindings, ['aditya-rao', 'raghav-singh'], {
    section: 'current_affairs',
  });
  assert.equal(bySection.memberId, 'aditya-rao');

  // Single binding locks strictly even on initialize with no section
  const singleRes = resolveScheduleBoundTeamMemberId([bindings[0]], [], {});
  assert.equal(singleRes.memberId, 'aditya-rao');
});

test('filterWithinHours enforces rolling 24h Attendance and 48h Group Chat windows', () => {
  assert.equal(ATTENDANCE_WINDOW_HOURS, 24);
  assert.equal(GROUP_CHAT_WINDOW_HOURS, 48);

  const nowMs = Date.parse('2026-11-28T12:00:00.000Z');
  const items = [
    { id: 'recent-2h', ts: '2026-11-28T10:00:00.000Z' },
    { id: 'mid-30h', ts: '2026-11-27T06:00:00.000Z' },
    { id: 'old-60h', ts: '2026-11-26T00:00:00.000Z' },
  ];

  const within24 = filterWithinHours(items, (i) => i.ts, 24, nowMs);
  assert.deepEqual(within24.map((i) => i.id), ['recent-2h']);

  const within48 = filterWithinHours(items, (i) => i.ts, 48, nowMs);
  assert.deepEqual(within48.map((i) => i.id), ['recent-2h', 'mid-30h']);
});

test('computeScheduleTimelinessReport flags on_time, late, missed, and upcoming accurately in IST', () => {
  // 2026-11-28 11:30 IST = 2026-11-28T06:00:00.000Z
  const nowMs = Date.parse('2026-11-28T06:00:00.000Z');
  const bindings = [
    {
      id: 'b1',
      scheduleCode: 'ca_8am',
      scheduleTitle: 'Daily CA',
      teamMemberId: 'aditya-rao',
      teamMemberName: 'Aditya Rao',
      expectedTimeIst: '08:00',
      graceMinutes: 15,
      keyLabel: 'ChatGPT Plus',
    },
    {
      id: 'b2',
      scheduleCode: 'jobs_9am',
      scheduleTitle: 'Jobs Morning',
      teamMemberId: 'raghav-singh',
      teamMemberName: 'Raghav Singh',
      expectedTimeIst: '09:00',
      graceMinutes: 15,
      keyLabel: 'Mistral Vibe',
    },
    {
      id: 'b3',
      scheduleCode: 'notes_10am',
      scheduleTitle: 'Notes Sync',
      teamMemberId: 'simran-kaur',
      teamMemberName: 'Simran Kaur',
      expectedTimeIst: '10:00',
      graceMinutes: 20,
      keyLabel: 'Claude',
    },
    {
      id: 'b4',
      scheduleCode: 'mock_8pm',
      scheduleTitle: 'Evening Mock',
      teamMemberId: 'ananya-bose',
      teamMemberName: 'Ananya Bose',
      expectedTimeIst: '20:00',
      graceMinutes: 20,
      keyLabel: 'Gemini',
    },
  ];

  const attendance: AiScheduleAttendanceRecord[] = [
    {
      id: 'a1',
      dateIst: '2026-11-28',
      scheduleCode: 'ca_8am',
      scheduleTitle: 'Daily CA',
      aiModel: 'ChatGPT',
      keyLabel: 'ChatGPT Plus',
      teamMemberId: 'aditya-rao',
      teamMemberName: 'Aditya Rao',
      itemsPublished: 20,
      // 08:10 IST = 02:40 UTC -> on_time (within 15m grace)
      completedAt: '2026-11-28T02:40:00.000Z',
      summaryHi: '20 CA पब्लिश।',
      status: 'completed',
    },
    {
      id: 'a2',
      dateIst: '2026-11-28',
      scheduleCode: 'jobs_9am',
      scheduleTitle: 'Jobs Morning',
      aiModel: 'Mistral Vibe',
      keyLabel: 'Mistral Vibe',
      teamMemberId: 'raghav-singh',
      teamMemberName: 'Raghav Singh',
      itemsPublished: 3,
      // 09:45 IST = 04:15 UTC -> late by 45 min (> 15m grace)
      completedAt: '2026-11-28T04:15:00.000Z',
      summaryHi: '3 Jobs अपडेट।',
      status: 'completed',
    },
  ];

  const report = computeScheduleTimelinessReport(bindings, attendance, nowMs);
  assert.equal(report.length, 4);
  assert.equal(report[0].status, 'on_time');
  assert.equal(report[1].status, 'late');
  assert.equal(report[1].lateByMinutes, 45);
  assert.equal(report[2].status, 'missed');
  assert.equal(report[3].status, 'upcoming');
});

test('formatCompactIstLastUpdated produces crisp IST date+time label', () => {
  // 2026-11-28T04:12:00.000Z => 28 Nov · 09:42 AM IST
  const formatted = formatCompactIstLastUpdated('2026-11-28T04:12:00.000Z');
  assert.equal(formatted, '28 Nov · 09:42 AM');
  assert.equal(formatCompactIstLastUpdated(''), '');
});

test('NCERT chapter seeds cover all 7 core subjects and strict v2.5 rules are present', () => {
  const subjects = new Set(NCERT_CORE_CHAPTER_SEEDS.map((c) => c.subjectSlug));
  for (const required of ['physics', 'chemistry', 'biology', 'geography', 'polity', 'history', 'economy']) {
    assert.ok(subjects.has(required), `Missing NCERT chapters for ${required}`);
  }
  const built = buildDefaultSubjectChapters('2026-11-28T00:00:00.000Z');
  assert.ok(built.length >= 25);
  const nervous = built.find((c) => c.subjectSlug === 'biology' && c.slug === 'nervous-system-and-control');
  assert.ok(nervous && nervous.defaultTopics && nervous.defaultTopics.length >= 3);
  assert.match(MANDATORY_PRE_WORK_CHECKLIST_RULE_TEXT, /Checklist/i);
  assert.match(MIX_LANGUAGE_ENGLISH_WORD_RULE_TEXT, /IIT Delhi/);
  assert.match(VERBATIM_PDF_SOLUTION_RULE_TEXT, /verbatim/i);
});

test('v2.5.1 Reasoning is a built-in default subject with 6 chapters while Mathematics stays unseeded for live AI creation', () => {
  const defaultSlugs = DEFAULT_EXAM_SUBJECTS.map((s) => s.slug);
  assert.ok(defaultSlugs.includes('reasoning'), 'Reasoning must be included in DEFAULT_EXAM_SUBJECTS');
  assert.ok(!defaultSlugs.includes('mathematics'), 'Mathematics must NOT be pre-seeded by default');

  const built = buildDefaultSubjectChapters('2026-11-28T00:00:00.000Z');
  const reasoningChapters = built.filter((c) => c.subjectSlug === 'reasoning');
  assert.equal(reasoningChapters.length, 6);
  assert.equal(reasoningChapters[0].coverImageUrl, '/assets/ncert/reasoning.jpg');

  const economyChapters = built.filter((c) => c.subjectSlug === 'economy');
  assert.ok(economyChapters.length >= 4);
  assert.equal(economyChapters[0].coverImageUrl, '/assets/ncert/economy.jpg');

  assert.equal(isNcertCoreSubject('biology'), true);
  assert.equal(isNcertCoreSubject('reasoning'), false);
  assert.equal(isNcertCoreSubject('mathematics'), false);
});

test('synthesizeSubjectChapterCatalog guarantees 3-level Chapter Photo Cards for AI-created subjects even without explicit subject_upsert_chapter calls', () => {
  const aiItems: SubjectStudyItem[] = [
    {
      id: 'item_math_1',
      slug: 'mathematics-number-system',
      subjectSlug: 'mathematics',
      contentType: 'chapter',
      titleEn: 'Number System & Divisibility Rules',
      titleHi: 'Number System और विभाज्यता के नियम',
      summaryEn: 'Complete divisibility, unit digit & remainder theorem notes.',
      summaryHi: 'विभाज्यता, इकाई अंक और शेषफल प्रमेय के संपूर्ण नोट्स।',
      bodyEn: 'Unit digit cycles repeat every 4 powers.',
      bodyHi: 'इकाई अंक का चक्र हर 4 घात के बाद दोहराता है।',
      keyPointsEn: ['Divisibility by 9: sum of digits divisible by 9'],
      keyPointsHi: ['9 से विभाज्यता: अंकों का योग 9 से विभाज्य'],
      qaPairs: [
        {
          questionEn: 'What is the unit digit of 7^4?',
          questionHi: '7^4 का इकाई अंक क्या है?',
          answerEn: '1',
          answerHi: '1',
        },
      ],
      mcqs: [],
      examTags: ['RRB NTPC', 'SSC CGL'],
      status: 'published',
      aiModel: 'External AI',
      createdAt: '2026-11-28T08:00:00.000Z',
      updatedAt: '2026-11-28T09:15:00.000Z',
      publishedAt: '2026-11-28T09:15:00.000Z',
      version: 1,
    },
    {
      id: 'item_math_2',
      slug: 'mathematics-percentage-shortcuts',
      subjectSlug: 'mathematics',
      contentType: 'one_liner',
      chapterNumber: 2,
      titleEn: 'Percentage & Fraction Conversion Tricks',
      titleHi: 'Percentage और भिन्न रूपांतरण ट्रिक्स',
      summaryEn: 'Fast fraction to percentage table for RRB/SSC.',
      summaryHi: 'RRB/SSC के लिए तेज़ भिन्न-प्रतिशत तालिका।',
      bodyEn: '1/8 = 12.5%, 1/6 = 16.66%.',
      bodyHi: '1/8 = 12.5%, 1/6 = 16.66%।',
      keyPointsEn: [],
      keyPointsHi: [],
      qaPairs: [
        {
          questionEn: 'What is 1/8 in percentage?',
          questionHi: '1/8 को प्रतिशत में क्या लिखते हैं?',
          answerEn: '12.5%',
          answerHi: '12.5%',
        },
      ],
      mcqs: [],
      examTags: ['RRB ALP'],
      status: 'published',
      aiModel: 'External AI',
      createdAt: '2026-11-28T08:30:00.000Z',
      updatedAt: '2026-11-28T10:00:00.000Z',
      publishedAt: '2026-11-28T10:00:00.000Z',
      version: 1,
    },
  ];

  const { chapterCatalog, normalizedItems } = synthesizeSubjectChapterCatalog('mathematics', [], aiItems);
  assert.equal(chapterCatalog.length, 2, 'Both AI-published items must synthesize Level-1 Chapter Photo Cards');
  assert.equal(chapterCatalog[0].order, 1);
  assert.equal(chapterCatalog[0].slug, 'mathematics-number-system');
  assert.equal(chapterCatalog[0].topicCount, 1);
  assert.equal(chapterCatalog[0].lastUpdatedAt, '2026-11-28T09:15:00.000Z');
  assert.equal(chapterCatalog[1].order, 2);
  assert.equal(chapterCatalog[1].slug, 'mathematics-percentage-shortcuts');
  assert.equal(normalizedItems[0].chapterSlug, 'mathematics-number-system');
  assert.equal(normalizedItems[1].chapterSlug, 'mathematics-percentage-shortcuts');
});
