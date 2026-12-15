import React, { useMemo, useState } from 'react';
import {
  AlarmClock,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import type {
  AiGroupChatMessage,
  AiScheduleAttendanceRecord,
  ApiKeyRecord,
  ScheduleTimelinessItem,
} from '../../shared/types';
import { NEXTGENERA_TEAM_DIRECTORY } from '../../shared/teamDirectory';
import { formatSafeDate, normalizeAiModelName } from '../../shared/utils';
import { fetchOwnerJson } from '../lib/api';

type SafeApiKey = Omit<ApiKeyRecord, 'keyHash' | 'oauthClientSecretHash' | 'encryptedBearerToken'>;

const MENTION_HIGHLIGHT_REGEX = (() => {
  const escapedTokens = [
    '@all',
    ...NEXTGENERA_TEAM_DIRECTORY.flatMap((tm) => [`@${tm.name}`, `@${tm.code}`]),
  ]
    .sort((a, b) => b.length - a.length)
    .map((tok) => tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`(${escapedTokens.join('|')})`, 'gi');
})();

function HighlightedGroupMessage({ text }: { text: string }) {
  if (!text) return null;
  const parts = text.split(MENTION_HIGHLIGHT_REGEX);
  return (
    <>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <span
            key={idx}
            className="rounded bg-cyan-100/80 px-1 py-0.5 font-bold text-[#007DA8] dark:bg-cyan-950/70 dark:text-[#01E8FC]"
          >
            {part}
          </span>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

export interface ScheduleTimelinessSummary {
  checkedAt: string;
  totalSchedules: number;
  onTimeCount: number;
  lateCount: number;
  missedCount: number;
  upcomingCount: number;
  items: ScheduleTimelinessItem[];
  alertsPosted?: AiGroupChatMessage[];
}

interface OwnerGroupAiPanelProps {
  token: string;
  messages: AiGroupChatMessage[];
  attendance: AiScheduleAttendanceRecord[];
  scheduleTimeliness?: ScheduleTimelinessSummary | null;
  apiKeys: SafeApiKey[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

interface SupervisorAuditResponse {
  dateIst: string;
  summaryCounts: {
    totalPublishedJobs: number;
    totalPublishedCurrentAffairs: number;
    totalPublishedMocks: number;
    jobsMissingCoverImage: number;
    jobsMissingSyllabusLink: number;
    caMissingCoverImage: number;
    duplicateJobTitles: number;
    duplicateCaHeadlines: number;
    openGroupChatIssues: number;
    todayAttendanceCompleted: number;
  };
  dailyCaQuotaStatus: {
    date: string;
    existingCount: number;
    target: number;
    hardCap: number;
    status: string;
  };
}

function formatIstDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return formatSafeDate(iso, 'en');
  try {
    const formatted = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
    return `${formatted} IST`;
  } catch {
    return formatSafeDate(iso, 'en');
  }
}

function getTodayIstKey(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value || '2026';
    const m = parts.find((p) => p.type === 'month')?.value || '01';
    const d = parts.find((p) => p.type === 'day')?.value || '01';
    return `${y}-${m}-${d}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export const OwnerGroupAiPanel: React.FC<OwnerGroupAiPanelProps> = ({
  token,
  messages,
  attendance,
  scheduleTimeliness,
  apiKeys,
  onRefresh,
  onToast,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'open' | 'alerts' | 'resolved'>('all');
  const [memberFilter, setMemberFilter] = useState<string>('all');
  const [attendanceFilter, setAttendanceFilter] = useState<'today' | 'all'>('today');
  const [selectedTargets, setSelectedTargets] = useState<string[]>(['@all']);
  const [category, setCategory] = useState<AiGroupChatMessage['category']>('directive');
  const [severity, setSeverity] = useState<AiGroupChatMessage['severity']>('info');
  const [draftBody, setDraftBody] = useState('');
  const [sending, setSending] = useState(false);
  const [busyMsgId, setBusyMsgId] = useState<string | null>(null);
  const [runningAudit, setRunningAudit] = useState(false);
  const [auditResult, setAuditResult] = useState<SupervisorAuditResponse | null>(null);
  const [runningTimeliness, setRunningTimeliness] = useState(false);
  const [liveTimeliness, setLiveTimeliness] = useState<ScheduleTimelinessSummary | null>(null);
  const activeTimeliness = liveTimeliness || scheduleTimeliness || null;

  const todayIst = useMemo(() => getTodayIstKey(), []);

  const teamMemberTagOptions = useMemo(
    () => [
      { value: '@all', label: '@all (सभी Team Members)', code: 'ALL', name: 'All' },
      ...NEXTGENERA_TEAM_DIRECTORY.map((tm) => ({
        value: `@${tm.name}`,
        label: `@${tm.name} · ${tm.code}`,
        code: tm.code,
        name: tm.name,
      })),
    ],
    []
  );

  const apiKeyTagOptions = useMemo(() => {
    const opts: Array<{ value: string; label: string }> = [
      { value: '@owner-supervisor', label: '@owner-supervisor' },
    ];
    const seen = new Set<string>(['@owner-supervisor']);
    for (const k of apiKeys) {
      if (k.revokedAt) continue;
      const clean = normalizeAiModelName(k.label);
      const handle = `@${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      if (!seen.has(handle)) {
        seen.add(handle);
        opts.push({ value: handle, label: `${handle} (${clean})` });
      }
    }
    return opts;
  }, [apiKeys]);

  const filteredAttendance = useMemo(() => {
    if (attendanceFilter === 'today') {
      return attendance.filter((rec) => rec.dateIst === todayIst);
    }
    return attendance.slice(0, 40);
  }, [attendance, attendanceFilter, todayIst]);

  const todayCompletedCount = useMemo(
    () => attendance.filter((rec) => rec.dateIst === todayIst && rec.status === 'completed').length,
    [attendance, todayIst]
  );

  const openAlertsCount = useMemo(
    () => messages.filter((m) => m.status !== 'resolved').length,
    [messages]
  );

  const filteredMessages = useMemo(() => {
    return messages.filter((m) => {
      if (filterMode === 'open' && m.status === 'resolved') return false;
      if (
        filterMode === 'alerts' &&
        !(m.category === 'bug_alert' || m.category === 'audit_report' || m.severity !== 'info')
      ) {
        return false;
      }
      if (filterMode === 'resolved' && m.status !== 'resolved') return false;

      if (memberFilter !== 'all') {
        const tm = NEXTGENERA_TEAM_DIRECTORY.find((t) => t.name === memberFilter);
        const hayTargets = (m.targetModels || []).map((t) => t.toLowerCase());
        const hayMsg = (m.message || '').toLowerCase();
        const nameLower = memberFilter.toLowerCase();
        const codeLower = tm ? tm.code.toLowerCase() : '';
        const matchesMember =
          hayTargets.some(
            (t) =>
              t === '@all' ||
              t === `@${nameLower}` ||
              t === nameLower ||
              (codeLower && (t === `@${codeLower}` || t === codeLower))
          ) ||
          hayMsg.includes(`@${nameLower}`) ||
          (codeLower ? hayMsg.includes(`@${codeLower}`) : false);
        if (!matchesMember) return false;
      }
      return true;
    });
  }, [messages, filterMode, memberFilter]);

  const toggleTarget = (val: string, insertIntoDraft = false) => {
    const willActivate = val === '@all' ? true : !selectedTargets.includes(val);
    setSelectedTargets((prev) => {
      if (val === '@all') return ['@all'];
      const withoutAll = prev.filter((item) => item !== '@all');
      if (withoutAll.includes(val)) {
        const next = withoutAll.filter((item) => item !== val);
        return next.length > 0 ? next : ['@all'];
      }
      return [...withoutAll, val];
    });
    if (insertIntoDraft && willActivate && val !== '@all') {
      setDraftBody((prev) => {
        if (prev.toLowerCase().includes(val.toLowerCase())) return prev;
        return prev.trim() ? `${val} ${prev}` : `${val} `;
      });
    }
  };

  const handleSendDirective = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = draftBody.trim();
    if (!body) {
      onToast('कृपया Group AI Models के लिए संदेश लिखें।', 'error');
      return;
    }
    setSending(true);
    try {
      await fetchOwnerJson('/api/owner/group-chat', token, {
        method: 'POST',
        body: JSON.stringify({
          targetModels: selectedTargets,
          category,
          severity,
          message: body,
        }),
      });
      setDraftBody('');
      await onRefresh();
      onToast('निर्देश Group AI Models रूम में भेज दिया गया! सभी कनेक्टेड AI इसे अगली कॉल में पढ़ेंगे।');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to post directive', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleResolveMessage = async (id: string) => {
    setBusyMsgId(id);
    try {
      await fetchOwnerJson(`/api/owner/group-chat/${encodeURIComponent(id)}/resolve`, token, {
        method: 'POST',
      });
      await onRefresh();
      onToast('संदेश को Resolved चिह्नित कर दिया गया।');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to resolve message', 'error');
    } finally {
      setBusyMsgId(null);
    }
  };

  const handleDeleteMessage = async (id: string) => {
    setBusyMsgId(id);
    try {
      await fetchOwnerJson(`/api/owner/group-chat/${encodeURIComponent(id)}`, token, {
        method: 'DELETE',
      });
      await onRefresh();
      onToast('संदेश हटा दिया गया।');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to delete message', 'error');
    } finally {
      setBusyMsgId(null);
    }
  };

  const handleRunSupervisorAudit = async () => {
    setRunningAudit(true);
    try {
      const res = await fetchOwnerJson<SupervisorAuditResponse>('/api/owner/supervisor-audit', token);
      if (res && res.summaryCounts) {
        setAuditResult(res);
        onToast('Owner Supervisor 1-Click Quality Audit पूरा हुआ!');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Audit failed', 'error');
    } finally {
      setRunningAudit(false);
    }
  };

  const handleRunTimelinessAudit = async () => {
    setRunningTimeliness(true);
    try {
      const res = await fetchOwnerJson<ScheduleTimelinessSummary & { ok: boolean }>(
        '/api/owner/supervisor-timeliness-audit',
        token,
        {
          method: 'POST',
          body: JSON.stringify({ autoPostMentions: true }),
        }
      );
      setLiveTimeliness(res);
      await onRefresh();
      const alertsCount = res.alertsPosted?.length || 0;
      onToast(
        alertsCount > 0
          ? `Manager Timeliness Audit complete: ${alertsCount} @mention alert${alertsCount === 1 ? '' : 's'} posted for Late/Missed schedules!`
          : `Manager Timeliness Audit complete (${res.onTimeCount} On-Time · ${res.lateCount} Late · ${res.missedCount} Missed).`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Timeliness audit failed', 'error');
    } finally {
      setRunningTimeliness(false);
    }
  };

  return (
    <div data-testid="owner-group-ai-panel" className="space-y-6">
      {/* SECTION 1: DAILY SCHEDULE ATTENDANCE BOARD (STRICTLY LAST 24H · <= 1 LINE SUMMARY) */}
      <section className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>Daily Schedule Attendance Board</span>
              <span className="rounded bg-emerald-100 dark:bg-emerald-950/70 px-2 py-0.5 font-mono text-[10.5px] font-bold text-emerald-800 dark:text-emerald-300">
                Last 24h · ≤1 Line
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              पिछले <strong>24 घंटे</strong> की ताज़ा उपस्थिति (अधिकतम 1 लाइन सारांश) — <code className="font-mono">portal_mark_schedule_attendance</code> कॉल होते ही Green Tick व सटीक IST समय दर्ज होता है।
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 text-xs font-extrabold text-emerald-800 dark:text-emerald-300 tabular-nums">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Today ({todayIst}): {todayCompletedCount} Completed</span>
            </span>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setAttendanceFilter('today')}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${
                  attendanceFilter === 'today'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Today (IST)
              </button>
              <button
                type="button"
                onClick={() => setAttendanceFilter('all')}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${
                  attendanceFilter === 'all'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                All ({attendance.length})
              </button>
            </div>
          </div>
        </div>

        {filteredAttendance.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-5 text-center text-xs text-slate-500 dark:text-slate-400">
            {attendanceFilter === 'today'
              ? `आज (${todayIst}) अभी कोई शेड्यूल उपस्थिति दर्ज नहीं हुई है। शेड्यूल चलते ही यहाँ Green Tick के साथ सटीक IST समय दिख जाएगा।`
              : 'अभी कोई शेड्यूल उपस्थिति लॉग उपलब्ध नहीं है।'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredAttendance.map((rec) => {
              const isCompleted = rec.status === 'completed';
              const isPartial = rec.status === 'partial';
              return (
                <article
                  key={rec.id}
                  data-testid={`attendance-card-${rec.scheduleCode}`}
                  className={`rounded-xl border p-3.5 space-y-2 ${
                    isCompleted
                      ? 'border-emerald-200 bg-emerald-50/45 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                      : isPartial
                        ? 'border-amber-200 bg-amber-50/45 dark:border-amber-900/60 dark:bg-amber-950/20'
                        : 'border-rose-200 bg-rose-50/45 dark:border-rose-900/60 dark:bg-rose-950/20'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {isCompleted ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : isPartial ? (
                        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                      ) : (
                        <XCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                      )}
                      <h3 className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                        {rec.scheduleTitle}
                      </h3>
                    </div>
                    <span className="shrink-0 rounded bg-white/90 dark:bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 tabular-nums">
                      {rec.itemsPublished} items
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded bg-cyan-100/90 dark:bg-cyan-950/70 px-1.5 py-0.5 font-bold text-[#007DA8] dark:text-[#01E8FC]">
                      {normalizeAiModelName(rec.aiModel)}
                    </span>
                    {rec.teamMemberName && (
                      <span className="inline-flex items-center gap-1 rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-semibold text-slate-700 dark:text-slate-300">
                        <Users className="w-3 h-3" />
                        {rec.teamMemberName}
                      </span>
                    )}
                  </div>

                  {rec.summaryHi && (
                    <p
                      title={rec.summaryHi}
                      className="text-xs leading-snug text-slate-700 dark:text-slate-300 truncate"
                    >
                      {rec.summaryHi}
                    </p>
                  )}

                  <div className="flex items-center justify-between pt-1 border-t border-slate-200/70 dark:border-slate-800 text-[10.5px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatIstDateTime(rec.completedAt)}
                    </span>
                    <span className="uppercase font-bold text-emerald-700 dark:text-emerald-400">
                      {rec.status}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 2: 1-CLICK OWNER SUPERVISOR QUALITY AUDIT SNAPSHOT */}
      <section className="rounded-xl border border-indigo-200/80 dark:border-indigo-900/60 bg-white dark:bg-[#111827] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <span>Owner Supervisor Instant Quality Audit (7th Scope Companion)</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              पूरे पोर्टल पर Missing Syllabus, Missing Cover Photos, Duplicate Titles और आज की CA 20–22 सीमा की 1-क्लिक लाइव जाँच।
            </p>
          </div>
          <button
            type="button"
            data-testid="run-supervisor-audit-btn"
            disabled={runningAudit}
            onClick={handleRunSupervisorAudit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${runningAudit ? 'animate-spin' : ''}`} />
            <span>{runningAudit ? 'Auditing Portal...' : 'Run 1-Click Quality Audit'}</span>
          </button>
        </div>

        {auditResult && (
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
                <div className="text-[11px] text-slate-500">Today CA (Cap 20–22)</div>
                <div className="font-mono text-base font-extrabold text-[#007DA8] dark:text-[#01E8FC] tabular-nums">
                  {auditResult.dailyCaQuotaStatus.existingCount} / {auditResult.dailyCaQuotaStatus.hardCap}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
                <div className="text-[11px] text-slate-500">Missing Syllabus Jobs</div>
                <div className="font-mono text-base font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                  {auditResult.summaryCounts.jobsMissingSyllabusLink}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
                <div className="text-[11px] text-slate-500">Missing Cover Photos</div>
                <div className="font-mono text-base font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                  {auditResult.summaryCounts.jobsMissingCoverImage + auditResult.summaryCounts.caMissingCoverImage}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
                <div className="text-[11px] text-slate-500">Duplicate Titles</div>
                <div className="font-mono text-base font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                  {auditResult.summaryCounts.duplicateJobTitles + auditResult.summaryCounts.duplicateCaHeadlines}
                </div>
              </div>
            </div>
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Audit Date (IST): {auditResult.dateIst} · Published: {auditResult.summaryCounts.totalPublishedJobs} Jobs · {auditResult.summaryCounts.totalPublishedCurrentAffairs} CA · {auditResult.summaryCounts.totalPublishedMocks} Mock Tests
            </p>
          </div>
        )}
      </section>

      {/* SECTION 2a: CONNECTED AI DIRECTIVE AUTO-READ MONITOR (ZERO-BLOCKING GOVERNANCE) */}
      {apiKeys.length > 0 && (
        <section
          data-testid="ai-directive-ack-board"
          className="rounded-xl border border-cyan-200/80 dark:border-cyan-900/60 bg-white dark:bg-[#111827] p-5 space-y-3"
        >
          <div>
            <h2 className="font-serif text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>AI Auto-Read &amp; Name-Based @Tag Governance Monitor</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              <strong>Zero-Blocking Policy:</strong> कोई भी AI मॉडल कभी ब्लॉक नहीं होता। किसी भी Team Member के नाम (जैसे <code className="font-mono">@Raghav Singh</code>, <code className="font-mono">@Aditya Rao</code>) पर टैग किया गया संदेश कनेक्ट होते ही पहले पढ़ा जाता है और नियमित प्रकाशन जारी रहता है।
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {apiKeys
              .filter((k) => !k.revokedAt)
              .map((k) => {
                const ackCount = k.acknowledgedDirectiveIds?.length || 0;
                const readAt = k.lastDirectivesReadAt;
                const unreadTagged = messages.filter(
                  (m) =>
                    m.status !== 'resolved' &&
                    (m.severity === 'urgent' || m.senderRole === 'owner' || m.category === 'attendance') &&
                    !(k.acknowledgedDirectiveIds || []).includes(m.id)
                ).length;
                return (
                  <div
                    key={k.id}
                    className={`rounded-lg border p-3 text-xs ${
                      unreadTagged > 0
                        ? 'border-cyan-300 bg-cyan-50/40 dark:border-cyan-800 dark:bg-cyan-950/20'
                        : 'border-emerald-200 bg-emerald-50/35 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-bold text-slate-900 dark:text-white">
                        {normalizeAiModelName(k.label)}
                      </span>
                      <span
                        className={`shrink-0 font-mono text-[10px] font-extrabold uppercase ${
                          unreadTagged > 0
                            ? 'text-[#007DA8] dark:text-[#01E8FC]'
                            : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {unreadTagged > 0 ? `${unreadTagged} New Tag Notice` : 'Up to Date'}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                      Read: {ackCount} · Last Sync: {readAt ? formatIstDateTime(readAt) : 'Waiting'}
                    </p>
                  </div>
                );
              })}
          </div>
        </section>
      )}

      {/* SECTION 2b: COMPANY-MANAGER SCHEDULE TIMELINESS SURVEILLANCE */}
      <section
        data-testid="timeliness-surveillance-panel"
        className="rounded-xl border border-amber-200/80 dark:border-amber-900/60 bg-white dark:bg-[#111827] p-5 space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <AlarmClock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <span>Company-Manager Schedule Timeliness Surveillance</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              सभी 1-Schedule-1-Member बाइंडिंग की लाइव निगरानी (On-Time / Late / Missed / Upcoming) — देरी या Missed होने पर Group AI Room में स्वतः <code className="font-mono">@mention</code> अलर्ट भेजें।
            </p>
          </div>
          <button
            type="button"
            data-testid="run-timeliness-audit-btn"
            disabled={runningTimeliness}
            onClick={handleRunTimelinessAudit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-60 cursor-pointer"
          >
            <BellRing className={`w-3.5 h-3.5 ${runningTimeliness ? 'animate-pulse' : ''}`} />
            <span>{runningTimeliness ? 'Checking Schedules...' : 'Audit & @Mention Late/Missed'}</span>
          </button>
        </div>

        {activeTimeliness && activeTimeliness.totalSchedules > 0 ? (
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-2.5">
                <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">On-Time</div>
                <div className="font-mono text-base font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {activeTimeliness.onTimeCount}
                </div>
              </div>
              <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-2.5">
                <div className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">Late</div>
                <div className="font-mono text-base font-extrabold text-amber-700 dark:text-amber-300 tabular-nums">
                  {activeTimeliness.lateCount}
                </div>
              </div>
              <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 p-2.5">
                <div className="text-[11px] text-rose-700 dark:text-rose-300 font-semibold">Missed</div>
                <div className="font-mono text-base font-extrabold text-rose-700 dark:text-rose-300 tabular-nums">
                  {activeTimeliness.missedCount}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-2.5">
                <div className="text-[11px] text-slate-600 dark:text-slate-400 font-semibold">Upcoming</div>
                <div className="font-mono text-base font-extrabold text-slate-800 dark:text-slate-200 tabular-nums">
                  {activeTimeliness.upcomingCount}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {activeTimeliness.items.map((item) => (
                <div
                  key={`${item.scheduleCode}-${item.keyLabel}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 dark:text-white truncate">
                      <span className="font-mono text-[#007DA8] dark:text-[#01E8FC] mr-1.5">
                        {item.scheduleCode}
                      </span>
                      {item.scheduleTitle}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      IST {item.expectedTimeIst} · {item.teamMemberName || item.teamMemberId} · {item.aiModel || item.keyLabel}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase ${
                      item.status === 'on_time'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                        : item.status === 'late'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                          : item.status === 'missed'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {item.status === 'late' || item.status === 'missed'
                      ? `${item.status} (+${item.lateByMinutes}m)`
                      : item.status.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 px-3.5 py-2.5">
            AI Connectors टैब में किसी भी AI Key पर <strong>1-Schedule-1-Member</strong> बाइंडिंग जोड़ें — फिर यहाँ हर Schedule का On-Time / Late / Missed स्टेटस लाइव दिखेगा।
          </p>
        )}
      </section>

      {/* SECTION 3: GROUP AI MODELS COMMAND ROOM (STRICTLY LAST 48 HOURS ACTIVE WINDOW) */}
      <section className="rounded-xl border border-cyan-200/80 dark:border-cyan-900/60 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
              <MessageSquare className="w-5 h-5 text-[#007DA8] dark:text-[#01E8FC]" />
              <span>Group AI Models Command Room</span>
              <span className="rounded bg-cyan-100 dark:bg-cyan-950/70 px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#007DA8] dark:text-[#01E8FC]">
                Last 48h Window
              </span>
              <span
                data-testid="group-ai-nonblocking-badge"
                className="rounded bg-emerald-100 dark:bg-emerald-950/70 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800 dark:text-emerald-300"
              >
                Non-Blocking Auto-Read · AI काम कभी नहीं रुकेगा
              </span>
              {openAlertsCount > 0 && (
                <span className="rounded-md bg-amber-100 dark:bg-amber-950/70 px-2 py-0.5 font-mono text-[11px] font-extrabold text-amber-800 dark:text-amber-300">
                  {openAlertsCount} Open
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              पिछले <strong>48 घंटे</strong> के सक्रिय संदेश — टैग किया गया AI कनेक्ट होते ही पहले संदेश पढ़कर सुधार करता है और बिना रुके नियमित काम जारी रखता है। समस्या ठीक होने पर <strong>Supervisor AI</strong> स्वतः Auto-Resolve कर देता है।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all' as const, label: `All (${messages.length})` },
                { id: 'open' as const, label: `Open (${openAlertsCount})` },
                { id: 'alerts' as const, label: 'Alerts & Audits' },
                { id: 'resolved' as const, label: 'Resolved' },
              ]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  filterMode === f.id
                    ? 'bg-[#007DA8] text-white'
                    : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Filter Feed by Team Member Name */}
        <div
          data-testid="group-chat-member-filter"
          className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-900/50"
        >
          <span className="inline-flex items-center gap-1 px-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <Users className="h-3.5 w-3.5" />
            <span>Member Filter:</span>
          </span>
          <button
            type="button"
            onClick={() => setMemberFilter('all')}
            className={`rounded-md px-2 py-1 text-[11px] font-bold cursor-pointer ${
              memberFilter === 'all'
                ? 'bg-[#007DA8] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
            }`}
          >
            All Members
          </button>
          {NEXTGENERA_TEAM_DIRECTORY.map((tm) => (
            <button
              key={tm.id}
              type="button"
              onClick={() => setMemberFilter((prev) => (prev === tm.name ? 'all' : tm.name))}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                memberFilter === tm.name
                  ? 'bg-[#007DA8] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
              }`}
            >
              @{tm.name}
            </button>
          ))}
        </div>

        {/* Message Feed */}
        <div
          data-testid="group-ai-message-feed"
          className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1"
        >
          {filteredMessages.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              इस फ़िल्टर में अभी कोई संदेश नहीं है। नीचे से सभी AI मॉडल्स के लिए निर्देश या संदेश भेजें!
            </div>
          ) : (
            filteredMessages.map((msg) => {
              const isOwner = msg.senderRole === 'owner';
              const isSupervisor = msg.senderRole === 'owner_supervisor';
              const isUrgent = msg.severity === 'urgent';
              const isWarn = msg.severity === 'warning';
              const isResolved = msg.status === 'resolved';
              return (
                <article
                  key={msg.id}
                  data-testid={`group-chat-msg-${msg.id}`}
                  className={`rounded-xl border p-3.5 space-y-2 transition-opacity ${
                    isResolved
                      ? 'border-slate-200 bg-slate-50/60 opacity-75 dark:border-slate-800 dark:bg-slate-950/40'
                      : isUrgent
                        ? 'border-rose-300 bg-rose-50/50 dark:border-rose-900/70 dark:bg-rose-950/25'
                        : isWarn
                          ? 'border-amber-300 bg-amber-50/45 dark:border-amber-900/70 dark:bg-amber-950/20'
                          : isOwner
                            ? 'border-cyan-200 bg-cyan-50/40 dark:border-cyan-900/60 dark:bg-cyan-950/20'
                            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-extrabold ${
                          isOwner
                            ? 'bg-slate-900 text-white dark:bg-[#01E8FC] dark:text-[#00122E]'
                            : isSupervisor
                              ? 'bg-indigo-600 text-white'
                              : 'bg-cyan-100 text-[#007DA8] dark:bg-cyan-950 dark:text-[#01E8FC]'
                        }`}
                      >
                        {isOwner ? (
                          <Sparkles className="w-3 h-3" />
                        ) : isSupervisor ? (
                          <ShieldCheck className="w-3 h-3" />
                        ) : (
                          <BellRing className="w-3 h-3" />
                        )}
                        <span>{msg.senderName}</span>
                      </span>

                      <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] uppercase font-bold text-slate-600 dark:text-slate-300">
                        {msg.category.replace('_', ' ')}
                      </span>

                      {isUrgent && (
                        <span className="inline-flex items-center gap-1 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                          <ShieldAlert className="w-3 h-3" />
                          URGENT
                        </span>
                      )}
                      {isWarn && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                          <AlertTriangle className="w-3 h-3" />
                          WARNING
                        </span>
                      )}

                      {(msg.targetModels || []).map((target) => (
                        <span
                          key={target}
                          className="rounded bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-700 dark:text-blue-300"
                        >
                          {target}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatIstDateTime(msg.createdAt)}
                      </span>
                      {!isResolved ? (
                        <button
                          type="button"
                          disabled={busyMsgId === msg.id}
                          onClick={() => handleResolveMessage(msg.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Resolve
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" />
                          Resolved
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={busyMsgId === msg.id}
                        onClick={() => handleDeleteMessage(msg.id)}
                        title="Delete message"
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-line text-slate-800 dark:text-slate-200">
                    <HighlightedGroupMessage text={msg.message} />
                  </p>

                  {isResolved && msg.resolvedBy && (
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 rounded px-2.5 py-1">
                      <strong>Resolved by {msg.resolvedBy}</strong>
                      {msg.resolvedAt ? ` · ${formatIstDateTime(msg.resolvedAt)}` : ''}
                    </p>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Owner Directive Composer */}
        <form
          onSubmit={handleSendDirective}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Send Directive / Alert to Group AI Models
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Message category"
                value={category}
                onChange={(e) => setCategory(e.target.value as AiGroupChatMessage['category'])}
                className="h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                <option value="directive">Directive (आदेश)</option>
                <option value="bug_alert">Bug / Mistake Alert</option>
                <option value="audit_report">Audit Report</option>
                <option value="attendance">Attendance Note</option>
                <option value="general">General Note</option>
              </select>
              <select
                aria-label="Message severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as AiGroupChatMessage['severity'])}
                className="h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                <option value="info">Info</option>
                <option value="warning">Warning</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          {/* Team Member Name-Based @Tagging (ALL 11 Team Members Visible — Zero Truncation) */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
              Tag Team Member by Name (नाम पर क्लिक करें — @Full Name ऑटो टैग व मैसेज में जुड़ जाएगा):
            </p>
            <div data-testid="group-chat-team-tag-chips" className="flex flex-wrap gap-1.5">
              {teamMemberTagOptions.map((opt) => {
                const active = selectedTargets.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    data-testid={`tag-member-${opt.code.toLowerCase()}`}
                    onClick={() => toggleTarget(opt.value, true)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#007DA8] text-white'
                        : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-[#007DA8]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {apiKeyTagOptions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                  Connected AI Keys:
                </span>
                {apiKeyTagOptions.map((opt) => {
                  const active = selectedTargets.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => toggleTarget(opt.value, false)}
                      className={`rounded-md px-2 py-0.5 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-indigo-600 text-white'
                          : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 hover:border-indigo-500'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <textarea
              data-testid="group-ai-composer-input"
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
              rows={2}
              maxLength={1500}
              placeholder="उदाहरण: @Raghav Singh आज की Govt Jobs पोस्ट में Official Syllabus लिंक ज़रूर चेक करें, या @Aditya Rao आज के Current Affairs में हर लेख के साथ सही न्यूज़ फ़ोटो जोड़ें..."
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#007DA8]"
            />
            <button
              type="submit"
              data-testid="group-ai-send-btn"
              disabled={sending}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#007DA8] hover:bg-[#006285] px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-60 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sending ? 'Sending...' : 'Send to Group'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
