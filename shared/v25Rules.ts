// shared/v25Rules.ts
// Pure, unit-testable v2.5.0 business rules:
// 1. Ultra-Strict Mandatory Pre-Work AI Checklist Protocol
// 2. Mix Language English-Word Rule (Portal UI + AI Content)
// 3. Verbatim PDF Solution Rule (Maths & Reasoning Class Notes/Mocks)
// 4. Mandatory <= 1-Line 24h Attendance & 48h Group Chat Rolling Windows
// 5. 1-Schedule-1-Team-Member Exact Resolver & Manager Timeliness Surveillance

import type {
  AiScheduleAttendanceRecord,
  PortalSectionKey,
  ScheduleMemberBinding,
  ScheduleTimelinessItem,
} from './types';
import { resolveActiveTeamMemberId } from './v24Rules';

export const ATTENDANCE_WINDOW_HOURS = 24;
export const GROUP_CHAT_WINDOW_HOURS = 48;

export const MANDATORY_PRE_WORK_CHECKLIST_RULE_TEXT =
  'ULTRA-STRICT MANDATORY PRE-WORK CHECKLIST RULE: Before performing ANY task on NextGenEra AI Cyber — even a tiny 1-item update — you MUST first build an explicit step-by-step Checklist covering: (1) Read unread Group AI Chat @mentions & Owner Custom Instructions; (2) Verify existing items to avoid duplicates; (3) Follow exact formatting (LaTeX + Figures + Verbatim PDF Solutions + Mix Language English-Word Rule + Unique Photos); (4) Verify published output & links; (5) Mark your concise <= 1-line Attendance via portal_mark_schedule_attendance. NEVER skip or improvise without completing every checklist step!';

export const MIX_LANGUAGE_ENGLISH_WORD_RULE_TEXT =
  'STRICT MIX-LANGUAGE ENGLISH-WORD RULE: In default Hindi-English Mix content (Jobs, Current Affairs, Chapters, Notes, Quizzes, Mock Tests), write natural simple Hindi Devanagari sentences BUT ALWAYS keep English technical terms, acronyms, proper nouns, institutional names, and standard portal labels in ENGLISH SCRIPT — NEVER transliterate them awkwardly into Devanagari! Correct examples: "IIT Delhi", "CNS", "Perovskite Nanocrystal", "White LED", "ISRO", "RBI", "Latest Updates", "Upcoming Recruitment", "Offline Jobs", "Sarkari Result", "Admit Card", "Mock Test". Wrong examples to AVOID: "आईआईटी दिल्ली", "सीएनएस", "पेरोस्काइट नैनोक्रिस्टल", "व्हाइट एलईडी".';

export const VERBATIM_PDF_SOLUTION_RULE_TEXT =
  'VERBATIM MATHS & REASONING PDF SOLUTION RULE: Whenever the user uploads or provides a Maths or Reasoning PDF (for Class Notes, Quiz, or Mock Test) that ALREADY contains worked solutions, you MUST preserve and format those EXACT solutions verbatim (using clean LaTeX `$...$` / `$$...$$` for equations) — NEVER rewrite, shorten away steps, or replace the teacher/PDF solution with a different method! Set `verbatimPdfSolution: true` on the card.';

export const MANDATORY_ONE_LINE_ATTENDANCE_RULE_TEXT =
  'MANDATORY <= 1-LINE ATTENDANCE RULE (24h BOARD): Every scheduled AI run MUST call `portal_mark_schedule_attendance` before finishing, with a super-short summary (STRICTLY <= 1 line, under 110 characters, in simple Hindi-Mix, e.g. "20 Daily CA + 1 Mock Test (100% फोटो) पब्लिश।"). Unmarked or late schedules are flagged by the Manager Timeliness Audit.';

/**
 * Resolves the EXACT single active Team Member ID using:
 * 1) Explicit scheduleCode matching a 1-Schedule-1-Team-Member binding on the key
 * 2) Explicit activeTeamMemberId / teamCode hint
 * 3) Single matching section binding on scheduleMemberBindings[]
 * 4) Fallback to v2.4 multi-team auto-detector (NEVER returns > 1 member!)
 */
export function resolveScheduleBoundTeamMemberId(
  bindings: ScheduleMemberBinding[] | undefined,
  assignedMemberIds: string[] | undefined,
  ctx: {
    scheduleCode?: string;
    explicitTeamMemberId?: string;
    explicitTeamCode?: string;
    toolName?: string;
    section?: PortalSectionKey;
    jobSector?: string;
    subjectSlug?: string;
  }
): { memberId: string | null; matchedBinding: ScheduleMemberBinding | null } {
  const safeBindings = Array.isArray(bindings) ? bindings.filter((b) => b && b.teamMemberId) : [];

  // 1) Exact scheduleCode match on 1-Schedule-1-Team-Member binding
  if (ctx.scheduleCode) {
    const normCode = ctx.scheduleCode.trim().toLowerCase();
    const byCode = safeBindings.find(
      (b) =>
        b.scheduleCode.trim().toLowerCase() === normCode ||
        b.scheduleTitle.trim().toLowerCase() === normCode
    );
    if (byCode) {
      return { memberId: byCode.teamMemberId, matchedBinding: byCode };
    }
  }

  // 2) Explicit member hint match
  if (ctx.explicitTeamMemberId) {
    const byExplicit = safeBindings.find((b) => b.teamMemberId === ctx.explicitTeamMemberId);
    if (byExplicit) {
      return { memberId: byExplicit.teamMemberId, matchedBinding: byExplicit };
    }
  }

  // 3) Section-matched 1-to-1 binding (when a key has multiple schedules for different sections)
  if (ctx.section && safeBindings.length > 0) {
    const sectionMatches = safeBindings.filter((b) => b.sectionHint === ctx.section);
    if (sectionMatches.length === 1) {
      return { memberId: sectionMatches[0].teamMemberId, matchedBinding: sectionMatches[0] };
    }
  }

  // 4) If only 1 binding exists on this key, lock strictly to it (even on `initialize`!)
  if (safeBindings.length === 1) {
    return { memberId: safeBindings[0].teamMemberId, matchedBinding: safeBindings[0] };
  }

  // 5) Fallback to v2.4 resolver across union of bound + assigned IDs (returns at most 1 ID)
  const combinedIds = Array.from(
    new Set([
      ...(assignedMemberIds || []),
      ...safeBindings.map((b) => b.teamMemberId),
    ])
  );
  const fallbackId = resolveActiveTeamMemberId(combinedIds, {
    explicitTeamMemberId: ctx.explicitTeamMemberId,
    explicitTeamCode: ctx.explicitTeamCode,
    toolName: ctx.toolName,
    section: ctx.section,
    jobSector: ctx.jobSector,
    subjectSlug: ctx.subjectSlug,
  });
  const matchedBinding = fallbackId
    ? safeBindings.find((b) => b.teamMemberId === fallbackId) || null
    : null;
  return { memberId: fallbackId, matchedBinding };
}

/**
 * Filters records strictly to the last N rolling hours (24h for Attendance Board, 48h for Group AI Chat).
 */
export function filterWithinHours<T>(
  records: T[],
  getIsoTimestamp: (item: T) => string | undefined | null,
  hours: number,
  nowMs: number = Date.now()
): T[] {
  const cutoffMs = nowMs - Math.max(1, hours) * 60 * 60 * 1000;
  return records.filter((rec) => {
    const raw = getIsoTimestamp(rec);
    if (!raw) return false;
    const ms = Date.parse(raw);
    return Number.isFinite(ms) && ms >= cutoffMs;
  });
}

function parseIstClockMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function getIstDateAndMinutes(nowMs: number): { dateIst: string; minutesOfDay: number } {
  const istDate = new Date(nowMs + 5.5 * 60 * 60 * 1000);
  const dateIst = istDate.toISOString().slice(0, 10);
  const minutesOfDay = istDate.getUTCHours() * 60 + istDate.getUTCMinutes();
  return { dateIst, minutesOfDay };
}

/**
 * Company-Manager Timeliness Audit:
 * Compares every configured ScheduleMemberBinding (with expectedTimeIst e.g. "08:00")
 * against today's IST Attendance records and flags:
 * - 'on_time': ran within expectedTimeIst + graceMinutes
 * - 'late': ran after expectedTimeIst + graceMinutes (reports exact lateByMinutes!)
 * - 'missed': expectedTimeIst + graceMinutes has already passed today IST and NO completed attendance exists
 * - 'upcoming': expectedTimeIst is still later today
 */
export function computeScheduleTimelinessReport(
  bindings: Array<ScheduleMemberBinding & { keyLabel: string; aiModelHint?: string; teamMemberName?: string }>,
  attendanceRecords: AiScheduleAttendanceRecord[],
  nowMs: number = Date.now()
): ScheduleTimelinessItem[] {
  const { dateIst: todayIst, minutesOfDay: nowIstMin } = getIstDateAndMinutes(nowMs);
  const todayRecords = attendanceRecords.filter((r) => r.dateIst === todayIst);

  return bindings.map((b) => {
    const expectedMin = parseIstClockMinutes(b.expectedTimeIst || '09:00') ?? 9 * 60;
    const grace = typeof b.graceMinutes === 'number' && b.graceMinutes >= 0 ? b.graceMinutes : 20;
    const normCode = b.scheduleCode.trim().toLowerCase();

    const matchedRun = todayRecords.find(
      (r) =>
        r.scheduleCode.trim().toLowerCase() === normCode ||
        (b.teamMemberId && r.teamMemberId === b.teamMemberId && r.keyLabel === b.keyLabel)
    );

    if (matchedRun) {
      const runMs = Date.parse(matchedRun.completedAt);
      const runIstMin = Number.isFinite(runMs) ? getIstDateAndMinutes(runMs).minutesOfDay : expectedMin;
      const diffMin = runIstMin - expectedMin;
      const isLate = diffMin > grace;
      return {
        scheduleCode: b.scheduleCode,
        scheduleTitle: b.scheduleTitle,
        expectedTimeIst: b.expectedTimeIst || '09:00',
        graceMinutes: grace,
        keyLabel: b.keyLabel,
        aiModel: matchedRun.aiModel || b.aiModelHint || b.keyLabel,
        teamMemberId: b.teamMemberId,
        teamMemberName: b.teamMemberName || matchedRun.teamMemberName,
        status: isLate ? 'late' : 'on_time',
        lateByMinutes: isLate ? diffMin : 0,
        completedAt: matchedRun.completedAt,
        summaryHi: matchedRun.summaryHi,
      };
    }

    if (nowIstMin > expectedMin + grace) {
      return {
        scheduleCode: b.scheduleCode,
        scheduleTitle: b.scheduleTitle,
        expectedTimeIst: b.expectedTimeIst || '09:00',
        graceMinutes: grace,
        keyLabel: b.keyLabel,
        aiModel: b.aiModelHint || b.keyLabel,
        teamMemberId: b.teamMemberId,
        teamMemberName: b.teamMemberName,
        status: 'missed',
        lateByMinutes: nowIstMin - expectedMin,
      };
    }

    return {
      scheduleCode: b.scheduleCode,
      scheduleTitle: b.scheduleTitle,
      expectedTimeIst: b.expectedTimeIst || '09:00',
      graceMinutes: grace,
      keyLabel: b.keyLabel,
      aiModel: b.aiModelHint || b.keyLabel,
      teamMemberId: b.teamMemberId,
      teamMemberName: b.teamMemberName,
      status: 'upcoming',
      lateByMinutes: 0,
    };
  });
}

/**
 * Formats an ISO timestamp into a compact card-footer Last Updated string (IST):
 * e.g., "28 Nov · 09:42 AM"
 */
export function formatCompactIstLastUpdated(iso?: string | null): string {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const ist = new Date(ms + 5.5 * 60 * 60 * 1000);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = ist.getUTCDate();
  const mon = months[ist.getUTCMonth()] || '';
  let hours = ist.getUTCHours();
  const mins = String(ist.getUTCMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${day} ${mon} · ${String(hours).padStart(2, '0')}:${mins} ${ampm}`;
}
