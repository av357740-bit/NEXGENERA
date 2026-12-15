import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Database,
  Edit3,
  EyeOff,
  History,
  KeyRound,
  Layers,
  Lock,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AiActivitySummaryRecord,
  AiGroupChatMessage,
  AiScheduleAttendanceRecord,
  ApiKeyRecord,
  AuditLogEntry,
  AuthPersistenceHealth,
  CurrentAffairPost,
  DynamicEntry,
  DynamicModule,
  ExplainerVideo,
  JobPost,
  LiveAiActivityEvent,
  McpTabScope,
  PortalSettings,
  QuotaSnapshot,
  RevisionSnapshot,
  TrashItemRecord,
  WeeklyAuditPromptEntry,
} from '../../shared/types';
import { formatSafeDate, normalizeAiModelName } from '../../shared/utils';
import { BRAND_NAME, APP_VERSION } from '../../shared/version';
import { fetchOwnerJson } from '../lib/api';
import { useApp } from '../context/AppContext';
import { useOwnerLiveEdit } from '../context/OwnerLiveEditContext';
import { DeveloperLiveBanner } from '../components/LiveFloatingBanner';
import { OwnerBannerStudioPanel } from './OwnerBannerStudioPanel';
import { OwnerConnectorsPanel } from './OwnerConnectorsPanel';
import { OwnerGroupAiPanel, type ScheduleTimelinessSummary } from './OwnerGroupAiPanel';
import { OwnerQuickContentManager } from './OwnerQuickContentManager';
import { OwnerQuotaAndHealthPanel } from './OwnerQuotaAndHealthPanel';
import { OwnerWeeklyAuditPanel } from './OwnerWeeklyAuditPanel';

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

interface OwnerPortalProps {
  onExit?: () => void;
}

interface OwnerDashboardPayload {
  version: string;
  buildId: string;
  currentOrigin?: string;
  mcpToolCount?: number;
  mcpTabScopeOptions?: Array<{
    scope: McpTabScope;
    pathSlug: string;
    labelEn: string;
    shortEn: string;
    descriptionEn: string;
  }>;
  mcpToolCountsByScope?: {
    content_ai: Record<McpTabScope, number>;
    master_dev: Record<McpTabScope, number>;
  };
  settings: PortalSettings;
  stats: {
    published: { jobs: number; currentAffairs: number; videos: number; dynamicEntries: number };
    drafts: { jobs: number; currentAffairs: number; videos: number; dynamicEntries: number; total: number };
    activeModules: number;
  };
  quota: QuotaSnapshot;
  jobs: JobPost[];
  currentAffairs: CurrentAffairPost[];
  videos: ExplainerVideo[];
  modules: DynamicModule[];
  dynamicEntries: DynamicEntry[];
  revisions: RevisionSnapshot[];
  auditLogs: AuditLogEntry[];
  trashItems?: TrashItemRecord[];
  aiActivitySummaries?: AiActivitySummaryRecord[];
  aiGroupChatMessages?: AiGroupChatMessage[];
  aiScheduleAttendance?: AiScheduleAttendanceRecord[];
  scheduleTimeliness?: ScheduleTimelinessSummary;
  weeklyAuditPrompts?: {
    active: WeeklyAuditPromptEntry[];
    resolved: WeeklyAuditPromptEntry[];
    totalActive: number;
    totalResolved: number;
  };
  apiKeys: Array<Omit<ApiKeyRecord, 'keyHash' | 'oauthClientSecretHash' | 'encryptedBearerToken'>>;
  authPersistence?: AuthPersistenceHealth;
  cloudHealth?: {
    configured: boolean;
    antiResetGuardActive: boolean;
    trashPendingCount: number;
    nextAutoPurgeDays: number | null;
    verbatimHtmlCount: number;
    playbookNotesCount: number;
    aiSummaryCount: number;
  };
}

type OwnerTab = 'quick_manager' | 'moderation' | 'weekly_audit' | 'group_ai' | 'trash' | 'connectors' | 'banner' | 'modules' | 'quota';

interface UnifiedModerationItem {
  entityType: 'job' | 'current_affair' | 'video' | 'dynamic_entry';
  id: string;
  slug: string;
  titleEn: string;
  titleHi: string;
  subtitle: string;
  status: string;
  aiModel: string;
  updatedAt: string;
  version: number;
}

export default function OwnerPortal({ onExit }: OwnerPortalProps) {
  const { navigate } = useApp();
  const { ownerToken, setOwnerToken, liveEditMode, setLiveEditMode } = useOwnerLiveEdit();
  // Security rule: Owner Bearer session token lives ONLY in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(() => ownerToken);
  const [statusLoading, setStatusLoading] = useState(true);
  const [pinConfigured, setPinConfigured] = useState<boolean>(false);
  const [pinManagedByEnv, setPinManagedByEnv] = useState<boolean>(false);

  const [pinInput, setPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [dashboard, setDashboard] = useState<OwnerDashboardPayload | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [activeTab, setActiveTab] = useState<OwnerTab>('moderation');
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'published' | 'archived'>('draft');
  const [typeFilter, setTypeFilter] = useState<'all' | 'job' | 'current_affair' | 'video' | 'dynamic_entry'>('all');
  const [showRevisionsFor, setShowRevisionsFor] = useState<string | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Owner-Only Live Floating Animated "Working..." Banner state (SSE)
  const [liveActivities, setLiveActivities] = useState<LiveAiActivityEvent[]>([]);

  // 1-Click Cloud SQL Health Verification state
  const [verifyingCloud, setVerifyingCloud] = useState(false);
  const [cloudPingResult, setCloudPingResult] = useState<{
    configured: boolean;
    connected: boolean;
    latencyMs: number;
    error?: string;
    checkedAt?: string;
  } | null>(null);

  // New / Edit Dynamic Module form
  const [modKey, setModKey] = useState('');
  const [modTitleEn, setModTitleEn] = useState('');
  const [modTitleHi, setModTitleHi] = useState('');
  const [modDescEn, setModDescEn] = useState('');
  const [editingModKey, setEditingModKey] = useState<string | null>(null);
  const [savingModule, setSavingModule] = useState(false);

  // Inline Entry Edit Modal state
  const [editingEntry, setEditingEntry] = useState<{
    entityType: UnifiedModerationItem['entityType'];
    id: string;
    titleEn: string;
    titleHi: string;
    summaryEn: string;
    summaryHi: string;
    lastDate?: string;
    totalVacancies?: string;
    applicationFeeSummary?: string;
    applyOnlineUrl?: string;
    officialNotificationUrl?: string;
  } | null>(null);
  const [savingEntry, setSavingEntry] = useState(false);

  const showToast = useCallback((msg: string, tone: 'success' | 'error' = 'success') => {
    setToast({ msg, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  // Check bootstrap status on mount
  useEffect(() => {
    let active = true;
    fetch('/api/owner/status', { headers: { Accept: 'application/json' } })
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setPinConfigured(Boolean(data.pinConfigured));
        setPinManagedByEnv(Boolean(data.pinManagedByEnv));
      })
      .catch(() => {
        if (active) setAuthError('Could not reach Owner status endpoint.');
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadDashboard = useCallback(async (activeToken: string) => {
    setLoadingDash(true);
    try {
      const data = await fetchOwnerJson<OwnerDashboardPayload>('/api/owner/dashboard', activeToken);
      setDashboard(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load Owner dashboard.', 'error');
    } finally {
      setLoadingDash(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (token) {
      loadDashboard(token);
    }
  }, [token, loadDashboard]);

  // Owner-only SSE connection for Live Floating Animated "Working..." Banner
  useEffect(() => {
    if (!token) return;
    const es = new EventSource(`/api/owner/events?token=${encodeURIComponent(token)}`);

    es.addEventListener('ai_activity', (ev) => {
      try {
        const parsed = JSON.parse((ev as MessageEvent).data) as LiveAiActivityEvent;
        const now = Date.now();
        const cleanEvent: LiveAiActivityEvent = {
          ...parsed,
          aiModel: normalizeAiModelName(parsed.aiModel),
          startedAt: now,
          expiresAt: now + 7000,
        };
        setLiveActivities((prev) => {
          const filtered = prev.filter((item) => item.aiModel !== cleanEvent.aiModel);
          return [cleanEvent, ...filtered].slice(0, 3);
        });
      } catch {
        // Ignore malformed SSE event
      }
    });

    es.addEventListener('ai_revoked', (ev) => {
      try {
        const parsed = JSON.parse((ev as MessageEvent).data) as { keyId?: string };
        if (parsed.keyId) {
          setLiveActivities((prev) => prev.filter((item) => item.keyId !== parsed.keyId));
        } else {
          setLiveActivities([]);
        }
      } catch {
        setLiveActivities([]);
      }
      loadDashboard(token);
    });

    es.addEventListener('audit', () => {
      loadDashboard(token);
    });

    return () => {
      es.close();
    };
  }, [token, loadDashboard]);

  // Auto-hide Floating Banner items cleanly after 7 seconds of inactivity
  useEffect(() => {
    if (liveActivities.length === 0) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setLiveActivities((prev) =>
        prev.filter((a) => now < (a.expiresAt || a.startedAt + 7000))
      );
    }, 500);
    return () => window.clearInterval(timer);
  }, [liveActivities.length]);

  const handleClaimPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (pinInput.trim().length < 6) {
      setAuthError('PIN must be at least 6 characters.');
      return;
    }
    if (pinInput !== confirmPinInput) {
      setAuthError('PIN and Confirm PIN do not match.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await fetchOwnerJson<{ ok: boolean; token: string }>('/api/owner/claim-pin', null, {
        method: 'POST',
        body: JSON.stringify({ pin: pinInput.trim() }),
      });
      setPinConfigured(true);
      setToken(res.token);
      setOwnerToken(res.token);
      setPinInput('');
      setConfirmPinInput('');
      showToast('Owner PIN claimed and Control Center unlocked.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to claim Owner PIN.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await fetchOwnerJson<{ ok: boolean; token: string }>('/api/owner/unlock', null, {
        method: 'POST',
        body: JSON.stringify({ pin: pinInput.trim() }),
      });
      setToken(res.token);
      setOwnerToken(res.token);
      setPinInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid Owner PIN.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      await fetchOwnerJson('/api/owner/logout', token, { method: 'POST' }).catch(() => {});
    }
    setToken(null);
    setOwnerToken(null);
    setLiveEditMode(false);
    setDashboard(null);
    setLiveActivities([]);
  };

  const handleTogglePublishingMode = async () => {
    if (!token || !dashboard) return;
    const nextMode = dashboard.settings.publishingMode === 'draft_review' ? 'auto_publish' : 'draft_review';
    try {
      await fetchOwnerJson('/api/owner/settings', token, {
        method: 'PATCH',
        body: JSON.stringify({ publishingMode: nextMode }),
      });
      await loadDashboard(token);
      showToast(
        nextMode === 'auto_publish'
          ? 'Auto-Publish Live Mode enabled (AI entries go live immediately).'
          : 'Draft Review Mode enabled (AI entries wait in Draft Queue first).'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update publishing mode.', 'error');
    }
  };

  const handleToggleOfficialUrl = async () => {
    if (!token || !dashboard) return;
    try {
      await fetchOwnerJson('/api/owner/settings', token, {
        method: 'PATCH',
        body: JSON.stringify({ requireOfficialUrl: !dashboard.settings.requireOfficialUrl }),
      });
      await loadDashboard(token);
      showToast('Official Source URL enforcement updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update setting.', 'error');
    }
  };

  const handleVerifyCloudHealth = async () => {
    if (!token) return;
    setVerifyingCloud(true);
    try {
      const res = await fetchOwnerJson<{
        ok: boolean;
        cloudSql: { configured: boolean; connected: boolean; latencyMs: number; error?: string };
        checkedAt: string;
      }>('/api/owner/cloud-health', token);
      setCloudPingResult({ ...res.cloudSql, checkedAt: res.checkedAt });
      await loadDashboard(token);
      showToast(
        res.cloudSql.connected
          ? `Cloud SQL PostgreSQL verified live (${res.cloudSql.latencyMs}ms).`
          : 'Cloud SQL unreachable — resilient local persistence fallback is active.',
        res.cloudSql.connected ? 'success' : 'error'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cloud health check failed.', 'error');
    } finally {
      setVerifyingCloud(false);
    }
  };

  const [bulkApproving, setBulkApproving] = useState(false);

  const handleModerate = async (
    entityType: UnifiedModerationItem['entityType'],
    identifier: string,
    action: 'approve' | 'unpublish' | 'archive' | 'delete' | 'rollback',
    revisionId?: string
  ) => {
    if (!token) return;
    try {
      const res = await fetchOwnerJson<{ ok: boolean; message: string }>('/api/owner/moderate', token, {
        method: 'POST',
        body: JSON.stringify({ entityType, identifier, action, revisionId }),
      });
      await loadDashboard(token);
      showToast(res.message || 'Moderation action applied.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Moderation failed.', 'error');
    }
  };

  const handleApproveAllDrafts = async () => {
    if (!token || bulkApproving) return;
    setBulkApproving(true);
    try {
      const entityTypes =
        typeFilter === 'all'
          ? ['job', 'current_affair', 'video', 'dynamic_entry']
          : [typeFilter];
      const res = await fetchOwnerJson<{ ok: boolean; approved: number; message: string }>(
        '/api/owner/bulk-approve',
        token,
        {
          method: 'POST',
          body: JSON.stringify({ entityTypes, includeUnverified: true }),
        }
      );
      await loadDashboard(token);
      showToast(res.message || `Approved ${res.approved} items live.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Bulk approve failed.', 'error');
    } finally {
      setBulkApproving(false);
    }
  };

  const handleRestoreTrash = async (trashId: string) => {
    if (!token) return;
    try {
      const res = await fetchOwnerJson<{ ok: boolean; message: string }>(
        `/api/owner/trash/${encodeURIComponent(trashId)}/restore`,
        token,
        { method: 'POST' }
      );
      await loadDashboard(token);
      showToast(res.message || 'Item restored to its exact original location.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Restore failed.', 'error');
    }
  };

  const handlePermanentDeleteTrash = async (trashId: string) => {
    if (!token) return;
    try {
      const res = await fetchOwnerJson<{ ok: boolean; message: string }>(
        `/api/owner/trash/${encodeURIComponent(trashId)}`,
        token,
        { method: 'DELETE' }
      );
      await loadDashboard(token);
      showToast(res.message || 'Item permanently deleted from Trash.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Permanent delete failed.', 'error');
    }
  };

  const handleToggleModule = async (mod: DynamicModule) => {
    if (!token) return;
    try {
      await fetchOwnerJson('/api/owner/modules', token, {
        method: 'POST',
        body: JSON.stringify({
          ...mod,
          enabled: !mod.enabled,
        }),
      });
      await loadDashboard(token);
      showToast(`Module "${mod.titleEn}" ${mod.enabled ? 'hidden' : 'enabled'} on public portal.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to toggle module.', 'error');
    }
  };

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !modKey.trim() || !modTitleEn.trim()) {
      showToast('Module key and English title are required.', 'error');
      return;
    }
    setSavingModule(true);
    try {
      await fetchOwnerJson('/api/owner/modules', token, {
        method: 'POST',
        body: JSON.stringify({
          key: modKey.trim(),
          titleEn: modTitleEn.trim(),
          titleHi: modTitleHi.trim() || modTitleEn.trim(),
          descriptionEn: modDescEn.trim(),
          descriptionHi: modDescEn.trim(),
          enabled: true,
        }),
      });
      setModKey('');
      setModTitleEn('');
      setModTitleHi('');
      setModDescEn('');
      setEditingModKey(null);
      await loadDashboard(token);
      showToast(editingModKey ? 'Dynamic module updated!' : 'Dynamic module created and live in navigation!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save module.', 'error');
    } finally {
      setSavingModule(false);
    }
  };

  const handleReorderModule = async (index: number, direction: -1 | 1) => {
    if (!token || !dashboard) return;
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= dashboard.modules.length) return;
    const ordered = [...dashboard.modules];
    const [moved] = ordered.splice(index, 1);
    ordered.splice(nextIdx, 0, moved);
    try {
      await fetchOwnerJson('/api/owner/modules/reorder', token, {
        method: 'POST',
        body: JSON.stringify({ orderedKeys: ordered.map((m) => m.key) }),
      });
      await loadDashboard(token);
      showToast('Module display order updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not reorder modules.', 'error');
    }
  };

  const openInlineEdit = (item: UnifiedModerationItem) => {
    if (!dashboard) return;
    if (item.entityType === 'job') {
      const job = dashboard.jobs.find((j) => j.id === item.id);
      if (!job) return;
      setEditingEntry({
        entityType: 'job',
        id: job.id,
        titleEn: job.titleEn,
        titleHi: job.titleHi,
        summaryEn: job.summaryEn,
        summaryHi: job.summaryHi,
        lastDate: job.lastDate,
        totalVacancies: job.totalVacancies,
        applicationFeeSummary: job.applicationFeeSummary,
        applyOnlineUrl: job.applyOnlineUrl,
        officialNotificationUrl: job.officialNotificationUrl,
      });
    } else if (item.entityType === 'current_affair') {
      const ca = dashboard.currentAffairs.find((c) => c.id === item.id);
      if (!ca) return;
      setEditingEntry({
        entityType: 'current_affair',
        id: ca.id,
        titleEn: ca.headlineEn,
        titleHi: ca.headlineHi,
        summaryEn: ca.summaryEn,
        summaryHi: ca.summaryHi,
      });
    } else if (item.entityType === 'video') {
      const v = dashboard.videos.find((x) => x.id === item.id);
      if (!v) return;
      setEditingEntry({
        entityType: 'video',
        id: v.id,
        titleEn: v.titleEn,
        titleHi: v.titleHi,
        summaryEn: v.summaryEn,
        summaryHi: v.summaryHi,
      });
    } else {
      const d = dashboard.dynamicEntries.find((x) => x.id === item.id);
      if (!d) return;
      setEditingEntry({
        entityType: 'dynamic_entry',
        id: d.id,
        titleEn: d.titleEn,
        titleHi: d.titleHi,
        summaryEn: d.summaryEn,
        summaryHi: d.summaryHi,
      });
    }
  };

  const handleSaveInlineEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !editingEntry) return;
    setSavingEntry(true);
    try {
      const patch: Record<string, unknown> =
        editingEntry.entityType === 'current_affair'
          ? {
              headlineEn: editingEntry.titleEn,
              headlineHi: editingEntry.titleHi,
              summaryEn: editingEntry.summaryEn,
              summaryHi: editingEntry.summaryHi,
            }
          : {
              titleEn: editingEntry.titleEn,
              titleHi: editingEntry.titleHi,
              summaryEn: editingEntry.summaryEn,
              summaryHi: editingEntry.summaryHi,
              ...(editingEntry.entityType === 'job'
                ? {
                    lastDate: editingEntry.lastDate,
                    totalVacancies: editingEntry.totalVacancies,
                    applicationFeeSummary: editingEntry.applicationFeeSummary,
                    applyOnlineUrl: editingEntry.applyOnlineUrl,
                    officialNotificationUrl: editingEntry.officialNotificationUrl,
                  }
                : {}),
            };
      await fetchOwnerJson('/api/owner/entry', token, {
        method: 'PATCH',
        body: JSON.stringify({
          entityType: editingEntry.entityType,
          identifier: editingEntry.id,
          patch,
        }),
      });
      setEditingEntry(null);
      await loadDashboard(token);
      showToast('Entry updated safely (previous revision saved for 1-click rollback).');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save entry edits.', 'error');
    } finally {
      setSavingEntry(false);
    }
  };

  const unifiedItems = useMemo<UnifiedModerationItem[]>(() => {
    if (!dashboard) return [];
    const list: UnifiedModerationItem[] = [
      ...dashboard.jobs.map((j) => ({
        entityType: 'job' as const,
        id: j.id,
        slug: j.slug,
        titleEn: j.titleEn,
        titleHi: j.titleHi,
        subtitle: `${j.organizationEn} · ${j.type.replace('_', ' ')}`,
        status: j.status,
        aiModel: normalizeAiModelName(j.aiModel),
        updatedAt: j.updatedAt,
        version: j.version,
      })),
      ...dashboard.currentAffairs.map((c) => ({
        entityType: 'current_affair' as const,
        id: c.id,
        slug: c.slug,
        titleEn: c.headlineEn,
        titleHi: c.headlineHi,
        subtitle: `${c.category} · ${c.date}`,
        status: c.status,
        aiModel: normalizeAiModelName(c.aiModel),
        updatedAt: c.updatedAt,
        version: c.version,
      })),
      ...dashboard.videos.map((v) => ({
        entityType: 'video' as const,
        id: v.id,
        slug: v.slug,
        titleEn: v.titleEn,
        titleHi: v.titleHi,
        subtitle: `${v.topic} · ${v.duration}`,
        status: v.status,
        aiModel: normalizeAiModelName(v.aiModel),
        updatedAt: v.updatedAt,
        version: v.version,
      })),
      ...dashboard.dynamicEntries.map((d) => ({
        entityType: 'dynamic_entry' as const,
        id: d.id,
        slug: d.slug,
        titleEn: d.titleEn,
        titleHi: d.titleHi,
        subtitle: `Module /m/${d.moduleKey}`,
        status: d.status,
        aiModel: normalizeAiModelName(d.aiModel),
        updatedAt: d.updatedAt,
        version: d.version,
      })),
    ];

    return list
      .filter((item) => item.status !== 'deleted')
      .filter((item) => (statusFilter === 'all' ? true : item.status === statusFilter))
      .filter((item) => (typeFilter === 'all' ? true : item.entityType === typeFilter))
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  }, [dashboard, statusFilter, typeFilter]);

  // ==================== LOCKED / FIRST-RUN PIN GATE ====================
  if (!token) {
    return (
      <div className="min-h-screen bg-[#F7F6F2] dark:bg-[#0B0F17] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-xl p-6 sm:p-8">
          <div className="flex items-center justify-between mb-6">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Public Site
            </button>
            <span className="text-[11px] font-mono text-slate-400">v{APP_VERSION}</span>
          </div>

          <div className="flex items-center gap-3 mb-5">
            <div className="w-11 h-11 rounded-xl bg-slate-900 dark:bg-blue-600 text-white flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-serif text-xl font-bold text-slate-900 dark:text-slate-50">
                Owner Control Center
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {BRAND_NAME} · Private Administration
              </p>
            </div>
          </div>

          {statusLoading ? (
            <div className="py-8 text-center text-sm text-slate-500">Checking security status...</div>
          ) : !pinConfigured ? (
            <form onSubmit={handleClaimPin} className="space-y-4">
              <div className="rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 p-3 text-xs text-blue-900 dark:text-blue-200 leading-relaxed">
                <strong>First-Time Setup:</strong> Claim your private Owner PIN (6+ characters). Once set, this panel locks permanently behind your PIN.
              </div>
              <div>
                <label htmlFor="owner-claim-pin" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Create Owner PIN
                </label>
                <input
                  id="owner-claim-pin"
                  type="password"
                  required
                  minLength={6}
                  autoFocus
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label htmlFor="owner-claim-pin-confirm" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Confirm Owner PIN
                </label>
                <input
                  id="owner-claim-pin-confirm"
                  type="password"
                  required
                  minLength={6}
                  value={confirmPinInput}
                  onChange={(e) => setConfirmPinInput(e.target.value)}
                  placeholder="Re-enter PIN"
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              {authError && <p className="text-xs font-medium text-red-600 dark:text-red-400">{authError}</p>}
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full h-11 rounded-lg bg-slate-900 dark:bg-blue-600 hover:opacity-95 text-white text-sm font-semibold transition-opacity cursor-pointer"
              >
                {authSubmitting ? 'Securing...' : 'Claim Owner PIN & Unlock'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleUnlock} className="space-y-4">
              <div>
                <label htmlFor="owner-unlock-pin" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Enter Owner PIN
                </label>
                <input
                  id="owner-unlock-pin"
                  type="password"
                  required
                  autoFocus
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Enter your secret Owner PIN"
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              {authError && <p className="text-xs font-medium text-red-600 dark:text-red-400">{authError}</p>}
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full h-11 rounded-lg bg-slate-900 dark:bg-blue-600 hover:opacity-95 text-white text-sm font-semibold transition-opacity cursor-pointer"
              >
                {authSubmitting ? 'Verifying...' : 'Unlock Control Center'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // ==================== AUTHENTICATED OWNER CONTROL CENTER ====================
  return (
    <div className="min-h-screen bg-[#F7F6F2] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 pb-16">
      {/* Slim 70%-Width Floating Animated Developer Live Overlay (7s Auto-Hide) */}
      <DeveloperLiveBanner activities={liveActivities} />

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-lg border ${
            toast.tone === 'error'
              ? 'bg-red-600 text-white border-red-700'
              : 'bg-slate-900 dark:bg-emerald-700 text-white border-slate-800 dark:border-emerald-600'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Top Owner Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0F1624]/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Public Site
            </button>
            <div className="min-w-0">
              <div className="font-serif text-base sm:text-lg font-bold truncate">
                {BRAND_NAME} · Owner Control Center
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Private Session · Never visible to public visitors
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="owner-live-edit-toggle"
              onClick={() => {
                const next = !liveEditMode;
                setLiveEditMode(next);
                showToast(
                  next
                    ? 'Live Edit Mode ON — Public pages now show Owner Edit/Delete/+Add controls.'
                    : 'Live Edit Mode turned OFF.'
                );
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                liveEditMode
                  ? 'bg-amber-500 text-slate-950 border-amber-600'
                  : 'border-amber-400/70 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-200'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Live Edit Mode: {liveEditMode ? 'ON' : 'OFF'}</span>
            </button>
            {liveEditMode && (
              <button
                type="button"
                onClick={() => navigate('/exam-prep?view=home')}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#007DA8] text-white text-xs font-bold hover:bg-[#006285] cursor-pointer"
              >
                Edit Public Pages →
              </button>
            )}
            <button
              type="button"
              onClick={() => loadDashboard(token)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Refresh dashboard"
            >
              <RefreshCw className={`w-4 h-4 ${loadingDash ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              Lock
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Global Control Strip: 1-Toggle Publishing Mode + Quick KPIs */}
        {dashboard && (
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleTogglePublishingMode}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  dashboard.settings.publishingMode === 'auto_publish'
                    ? 'bg-emerald-600 text-white border-emerald-700'
                    : 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                Mode:{' '}
                {dashboard.settings.publishingMode === 'auto_publish'
                  ? 'Auto-Publish Live (Switch to Draft)'
                  : 'Draft Review First (Switch to Auto-Publish)'}
              </button>

              <button
                type="button"
                onClick={handleToggleOfficialUrl}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                  dashboard.settings.requireOfficialUrl
                    ? 'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300'
                    : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                Require Official URL: {dashboard.settings.requireOfficialUrl ? 'ON' : 'OFF'}
              </button>

              {dashboard.stats.drafts.total > 0 && (
                <button
                  type="button"
                  disabled={bulkApproving}
                  onClick={() => void handleApproveAllDrafts()}
                  data-testid="owner-top-approve-all-btn"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {bulkApproving
                      ? 'Approving...'
                      : `Approve All (${dashboard.stats.drafts.total})`}
                  </span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400">Drafts Pending: </span>
                <strong className="font-mono text-amber-700 dark:text-amber-400">
                  {dashboard.stats.drafts.total}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Live Jobs: </span>
                <strong className="font-mono">{dashboard.stats.published.jobs}</strong>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Live CA: </span>
                <strong className="font-mono">{dashboard.stats.published.currentAffairs}</strong>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Videos: </span>
                <strong className="font-mono">{dashboard.stats.published.videos}</strong>
              </div>
            </div>
          </section>
        )}

        {/* Owner-Only 1-Click Cloud SQL Persistence & Safety Verification Card */}
        {dashboard && (
          <section
            data-testid="owner-cloud-health-card"
            className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-white dark:bg-[#111827] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="font-serif text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Cloud Persistence &amp; Safety Guard
                </h2>
                <span
                  className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                    cloudPingResult
                      ? cloudPingResult.connected
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                      : dashboard.cloudHealth?.configured
                        ? 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/70 dark:text-cyan-300'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {cloudPingResult
                    ? cloudPingResult.connected
                      ? `PostgreSQL Live · ${cloudPingResult.latencyMs}ms`
                      : 'Local Fallback Active'
                    : dashboard.cloudHealth?.configured
                      ? 'Cloud SQL Configured'
                      : 'Local Persistence Mode'}
                </span>
                <span className="rounded bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-700 dark:text-blue-300">
                  Anti-Reset Guard: {dashboard.cloudHealth?.antiResetGuardActive === false ? 'OFF' : 'ON'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                <span>
                  Trash Queue:{' '}
                  <strong className="font-mono">{dashboard.cloudHealth?.trashPendingCount ?? dashboard.trashItems?.length ?? 0}</strong>
                  {dashboard.cloudHealth?.nextAutoPurgeDays !== null && dashboard.cloudHealth?.nextAutoPurgeDays !== undefined
                    ? ` (next auto-purge in ${dashboard.cloudHealth.nextAutoPurgeDays}d)`
                    : ' (15-day auto-recovery)'}
                </span>
                <span>
                  Verbatim HTML:{' '}
                  <strong className="font-mono">{dashboard.cloudHealth?.verbatimHtmlCount ?? 0}</strong>
                </span>
                <span>
                  AI Playbook Notes:{' '}
                  <strong className="font-mono">{dashboard.cloudHealth?.playbookNotesCount ?? 0}</strong>
                </span>
                {cloudPingResult?.checkedAt && (
                  <span className="font-mono text-[11px] text-slate-400">
                    Verified {formatSafeDate(cloudPingResult.checkedAt, 'en')}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              data-testid="verify-cloud-health-btn"
              disabled={verifyingCloud}
              onClick={handleVerifyCloudHealth}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${verifyingCloud ? 'animate-spin' : ''}`} />
              <span>{verifyingCloud ? 'Verifying Cloud SQL...' : 'Verify Cloud Health'}</span>
            </button>
          </section>
        )}

        {/* Owner-Only Private Last AI Activity Summary Box (Latest 14 Updates with Exact IST Date + Time; strictly non-public) */}
        {dashboard && (
          <section
            data-testid="owner-ai-summary-panel"
            className="rounded-xl border border-cyan-200/80 dark:border-cyan-900/60 bg-white dark:bg-[#111827] px-4 py-3 sm:px-5 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-[#007DA8] dark:text-[#01E8FC]" />
                <h2 className="font-serif text-sm font-bold text-slate-900 dark:text-white">
                  Last AI Activity Summary (Private — Owner Only · Latest 14)
                </h2>
              </div>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {(dashboard.aiActivitySummaries?.length || 0) > 0
                  ? `Showing latest ${Math.min(dashboard.aiActivitySummaries?.length || 0, 14)} of ${dashboard.aiActivitySummaries?.length || 0} updates (IST)`
                  : 'Waiting for next AI update'}
              </span>
            </div>
            {(dashboard.aiActivitySummaries?.length || 0) === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-3 py-2 text-xs text-slate-600 dark:text-slate-400">
                No AI activity logged yet. Every MCP publish or update automatically logs a compact Hindi/English summary with exact IST date &amp; time here privately.
              </p>
            ) : (
              <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50">
                {(dashboard.aiActivitySummaries || []).slice(0, 14).map((sum) => (
                  <div
                    key={sum.id}
                    className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-3 px-3 py-2 text-xs"
                  >
                    <p className="min-w-0 flex-1 line-clamp-2 leading-snug text-slate-700 dark:text-slate-200">
                      <span className="mr-1.5 inline-flex items-center rounded bg-cyan-100/80 dark:bg-cyan-950/70 px-1.5 py-0.5 text-[10px] font-bold text-[#007DA8] dark:text-[#01E8FC]">
                        {normalizeAiModelName(sum.aiModel)}
                      </span>
                      <span className="mr-1.5 font-mono text-[10px] uppercase text-slate-400 dark:text-slate-500">
                        [{sum.section}]
                      </span>
                      <span>{sum.summaryText.replace(/\s+/g, ' ').trim()}</span>
                    </p>
                    <span className="shrink-0 rounded bg-emerald-100/90 px-2 py-0.5 font-mono text-[10.5px] font-bold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 tabular-nums">
                      {formatIstDateTime(sum.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Navigation Tabs */}
        <nav className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          {[
            {
              id: 'quick_manager' as const,
              label: 'Quick Content Manager (5%)',
              icon: Edit3,
            },
            {
              id: 'moderation' as const,
              label: `Draft Queue & Moderation${dashboard ? ` (${dashboard.stats.drafts.total})` : ''}`,
              icon: CheckCircle2,
            },
            {
              id: 'weekly_audit' as const,
              label: `Weekly AI Audit & Prompts${
                dashboard?.weeklyAuditPrompts?.totalActive
                  ? ` (${dashboard.weeklyAuditPrompts.totalActive})`
                  : ''
              }`,
              icon: Sparkles,
            },
            {
              id: 'group_ai' as const,
              label: `Group AI & Attendance${
                dashboard?.aiGroupChatMessages?.filter((m) => m.status !== 'resolved').length
                  ? ` (${dashboard.aiGroupChatMessages.filter((m) => m.status !== 'resolved').length} Open)`
                  : ''
              }`,
              icon: MessageSquare,
            },
            {
              id: 'trash' as const,
              label: `Trash (15 Days)${dashboard?.trashItems?.length ? ` (${dashboard.trashItems.length})` : ''}`,
              icon: Trash2,
            },
            { id: 'connectors' as const, label: 'AI Connectors & Prompts', icon: KeyRound },
            { id: 'banner' as const, label: 'Public Banner & Domain', icon: Sparkles },
            { id: 'modules' as const, label: 'Dynamic Modules', icon: Layers },
            { id: 'quota' as const, label: 'Quota, Health & Logs', icon: Sliders },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : 'bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {!dashboard ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading Owner Control Center...</div>
        ) : (
          <>
            {/* TAB 0: QUICK CONTENT MANAGER (5% MANUAL OWNER CONTROL) */}
            {activeTab === 'quick_manager' && (
              <OwnerQuickContentManager
                token={token}
                onChanged={() => loadDashboard(token)}
                onToast={showToast}
              />
            )}

            {/* TAB 1: DRAFT QUEUE & MODERATION */}
            {activeTab === 'moderation' && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {(['draft', 'all', 'published', 'archived'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                          statusFilter === st
                            ? 'bg-blue-600 text-white'
                            : 'bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {st === 'draft' ? 'Draft Queue' : st}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {dashboard.stats.drafts.total > 0 && (
                      <button
                        type="button"
                        disabled={bulkApproving}
                        onClick={() => void handleApproveAllDrafts()}
                        data-testid="owner-approve-all-btn"
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>
                          {bulkApproving
                            ? 'Approving All...'
                            : `Approve All (${dashboard.stats.drafts.total})`}
                        </span>
                      </button>
                    )}

                    <select
                      id="owner-moderation-type"
                      value={typeFilter}
                      onChange={(e) =>
                        setTypeFilter(
                          e.target.value as 'all' | 'job' | 'current_affair' | 'video' | 'dynamic_entry'
                        )
                      }
                      className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs font-medium"
                    >
                      <option value="all">All Content Types</option>
                      <option value="job">Jobs & Alerts</option>
                      <option value="current_affair">Current Affairs</option>
                      <option value="video">Explainer Videos</option>
                      <option value="dynamic_entry">Dynamic Module Entries</option>
                    </select>
                  </div>
                </div>

                {unifiedItems.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    {statusFilter === 'draft'
                      ? 'Draft Queue is empty! Switch to "All" or "Published" to manage live content, or send an AI command via MCP.'
                      : 'No matching entries found.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {unifiedItems.map((item) => {
                      const itemRevs = dashboard.revisions.filter(
                        (r) => r.entityType === item.entityType && r.entityId === item.id
                      );
                      const isRevOpen = showRevisionsFor === `${item.entityType}:${item.id}`;
                      return (
                        <article
                          key={`${item.entityType}:${item.id}`}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3"
                        >
                          <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                    item.status === 'published'
                                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                      : item.status === 'draft'
                                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                      : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                  }`}
                                >
                                  {item.status}
                                </span>
                                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 uppercase">
                                  {item.entityType.replace('_', ' ')} · v{item.version}
                                </span>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                  By {item.aiModel} · {formatSafeDate(item.updatedAt, 'en')}
                                </span>
                              </div>
                              <h3 className="font-semibold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                                {item.titleEn}
                              </h3>
                              {item.titleHi && item.titleHi !== item.titleEn && (
                                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                                  {item.titleHi}
                                </p>
                              )}
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                {item.subtitle} · <code className="font-mono">/{item.slug}</code>
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => openInlineEdit(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                Edit
                              </button>
                              {item.status !== 'published' && (
                                <button
                                  type="button"
                                  onClick={() => handleModerate(item.entityType, item.id, 'approve')}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Approve & Go Live
                                </button>
                              )}
                              {item.status === 'published' && (
                                <button
                                  type="button"
                                  onClick={() => handleModerate(item.entityType, item.id, 'unpublish')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-xs font-semibold cursor-pointer"
                                >
                                  <EyeOff className="w-3.5 h-3.5" />
                                  Unpublish
                                </button>
                              )}
                              {item.status !== 'archived' && (
                                <button
                                  type="button"
                                  onClick={() => handleModerate(item.entityType, item.id, 'archive')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                                >
                                  <Archive className="w-3.5 h-3.5" />
                                  Archive
                                </button>
                              )}
                              {itemRevs.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setShowRevisionsFor(
                                      isRevOpen ? null : `${item.entityType}:${item.id}`
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 text-xs font-semibold cursor-pointer"
                                >
                                  <History className="w-3.5 h-3.5" />
                                  Revisions ({itemRevs.length})
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleModerate(item.entityType, item.id, 'delete')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {isRevOpen && itemRevs.length > 0 && (
                            <div className="rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                Version History (1-Click Rollback)
                              </div>
                              {itemRevs.map((rev) => (
                                <div
                                  key={rev.id}
                                  className="flex items-center justify-between gap-2 text-xs py-1 border-t border-slate-200/70 dark:border-slate-800 first:border-t-0"
                                >
                                  <div>
                                    <span className="font-mono font-bold">v{rev.version}</span> ·{' '}
                                    <span>{rev.reason}</span> ·{' '}
                                    <span className="text-slate-500">
                                      {normalizeAiModelName(rev.aiModel)} ({formatSafeDate(rev.savedAt, 'en')})
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleModerate(item.entityType, item.id, 'rollback', rev.id)
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold cursor-pointer"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    Restore v{rev.version}
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* TAB 1b: 15-DAY DEVELOPER TRASH / RECYCLE BIN */}
            {activeTab === 'trash' && (
              <section className="space-y-4" data-testid="owner-trash-tab">
                <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-4 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <strong className="font-bold">15-Day Safe Recycle Bin:</strong> Deleted items stay hidden from public users for 15 days and can be restored to their exact original section &amp; status with 1 click. After 15 days, expired items auto-purge cleanly.
                  </div>
                  <span className="font-mono font-bold shrink-0">
                    {dashboard.trashItems?.length || 0} item(s) in Trash
                  </span>
                </div>

                {!dashboard.trashItems || dashboard.trashItems.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    Trash is empty. Any deleted Job, Subject/CA, Video, or Module entry will rest safely here for 15 days.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {dashboard.trashItems.map((tr) => {
                      const msLeft = Math.max(0, Date.parse(tr.expiresAt) - Date.now());
                      const daysLeft = Math.max(1, Math.ceil(msLeft / (1000 * 60 * 60 * 24)));
                      return (
                        <article
                          key={tr.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono uppercase font-bold text-slate-700 dark:text-slate-300">
                                {tr.entityType.replace('_', ' ')}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 font-mono font-bold text-amber-800 dark:text-amber-300">
                                {daysLeft} day{daysLeft === 1 ? '' : 's'} left
                              </span>
                              <span className="text-slate-500 dark:text-slate-400">
                                Original: {tr.originalSection} ({tr.originalStatus}) · Deleted by {tr.deletedBy}
                              </span>
                            </div>
                            <h3 className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                              {tr.titleEn}
                            </h3>
                            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                              /{tr.slug} · Deleted {formatSafeDate(tr.deletedAt, 'en')}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleRestoreTrash(tr.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              1-Click Restore
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePermanentDeleteTrash(tr.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete Forever
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* TAB 2: AI CONNECTORS */}
            {activeTab === 'connectors' && (
              <OwnerConnectorsPanel
                token={token}
                apiKeys={dashboard.apiKeys}
                authPersistence={dashboard.authPersistence}
                canonicalDomain={dashboard.settings.canonicalDomain}
                currentOrigin={dashboard.currentOrigin}
                mcpToolCount={dashboard.mcpToolCount}
                mcpTabScopeOptions={dashboard.mcpTabScopeOptions}
                mcpToolCountsByScope={dashboard.mcpToolCountsByScope}
                onRefresh={() => loadDashboard(token)}
                onToast={showToast}
              />
            )}

            {/* TAB 1a: WEEKLY AI AUDIT & COPYABLE PROMPT CONSOLE + SCHEDULE DIAGNOSTICS */}
            {activeTab === 'weekly_audit' && (
              <OwnerWeeklyAuditPanel
                token={token}
                initialPrompts={[
                  ...(dashboard.weeklyAuditPrompts?.active || []),
                  ...(dashboard.weeklyAuditPrompts?.resolved || []),
                ]}
                onToast={showToast}
              />
            )}

            {/* TAB 1b: GROUP AI MODELS COMMAND ROOM & DAILY SCHEDULE ATTENDANCE BOARD */}
            {activeTab === 'group_ai' && (
              <OwnerGroupAiPanel
                token={token}
                messages={dashboard.aiGroupChatMessages || []}
                attendance={dashboard.aiScheduleAttendance || []}
                scheduleTimeliness={dashboard.scheduleTimeliness || null}
                apiKeys={dashboard.apiKeys}
                onRefresh={() => loadDashboard(token)}
                onToast={showToast}
              />
            )}

            {/* TAB 2b: PUBLIC BANNER & DOMAIN STUDIO */}
            {activeTab === 'banner' && (
              <OwnerBannerStudioPanel
                token={token}
                settings={dashboard.settings}
                currentOrigin={dashboard.currentOrigin}
                onRefresh={() => loadDashboard(token)}
                onToast={showToast}
              />
            )}

            {/* TAB 3: DYNAMIC MODULES */}
            {activeTab === 'modules' && (
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-3">
                  <h2 className="font-serif text-lg font-bold">
                    Registered Dynamic Modules ({dashboard.modules.length})
                  </h2>
                  {dashboard.modules.map((mod, idx) => (
                    <div
                      key={mod.key}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm">{mod.titleEn}</span>
                          <span className="text-xs text-slate-500">({mod.titleHi})</span>
                          <code className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                            /m/{mod.key}
                          </code>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {mod.descriptionEn}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleReorderModule(idx, -1)}
                          title="Move up"
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === dashboard.modules.length - 1}
                          onClick={() => handleReorderModule(idx, 1)}
                          title="Move down"
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingModKey(mod.key);
                            setModKey(mod.key);
                            setModTitleEn(mod.titleEn);
                            setModTitleHi(mod.titleHi);
                            setModDescEn(mod.descriptionEn);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleModule(mod)}
                          className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            mod.enabled
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {mod.enabled ? 'Enabled' : 'Hidden'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="lg:col-span-5">
                  <form
                    onSubmit={handleCreateModule}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-serif text-lg font-bold flex items-center gap-2">
                        <Plus className="w-4 h-4 text-blue-600" />
                        {editingModKey ? `Edit Module /m/${editingModKey}` : 'Launch New Dynamic Section'}
                      </h3>
                      {editingModKey && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingModKey(null);
                            setModKey('');
                            setModTitleEn('');
                            setModTitleHi('');
                            setModDescEn('');
                          }}
                          className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Instantly adds or updates a public route <code className="font-mono">/m/&lt;key&gt;</code> without any code deployment.
                    </p>
                    <div>
                      <label htmlFor="owner-mod-key" className="block text-xs font-semibold mb-1">
                        URL Key (slug)
                      </label>
                      <input
                        id="owner-mod-key"
                        type="text"
                        required
                        readOnly={Boolean(editingModKey)}
                        value={modKey}
                        onChange={(e) => setModKey(e.target.value)}
                        placeholder="e.g. scholarships or mock-tests"
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono read-only:opacity-70"
                      />
                    </div>
                    <div>
                      <label htmlFor="owner-mod-title-en" className="block text-xs font-semibold mb-1">
                        English Title
                      </label>
                      <input
                        id="owner-mod-title-en"
                        type="text"
                        required
                        value={modTitleEn}
                        onChange={(e) => setModTitleEn(e.target.value)}
                        placeholder="e.g. Scholarships"
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="owner-mod-title-hi" className="block text-xs font-semibold mb-1">
                        Hindi Title
                      </label>
                      <input
                        id="owner-mod-title-hi"
                        type="text"
                        value={modTitleHi}
                        onChange={(e) => setModTitleHi(e.target.value)}
                        placeholder="e.g. छात्रवृत्ति"
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="owner-mod-desc" className="block text-xs font-semibold mb-1">
                        Short Description
                      </label>
                      <textarea
                        id="owner-mod-desc"
                        rows={2}
                        value={modDescEn}
                        onChange={(e) => setModDescEn(e.target.value)}
                        placeholder="Verified national & state scholarship portals."
                        className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingModule}
                      className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                    >
                      {savingModule ? 'Saving...' : editingModKey ? 'Save Module Changes' : 'Create & Enable Module'}
                    </button>
                  </form>
                </div>
              </section>
            )}

            {/* TAB 4: QUOTA, HEALTH & AUDIT LOGS */}
            {activeTab === 'quota' && (
              <OwnerQuotaAndHealthPanel
                token={token}
                quota={dashboard.quota}
                auditLogs={dashboard.auditLogs}
                pinManagedByEnv={pinManagedByEnv}
                onRefresh={() => loadDashboard(token)}
                onToast={showToast}
              />
            )}
          </>
        )}
      </main>

      {/* Owner Inline Entry Edit Modal */}
      {editingEntry && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit Entry"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setEditingEntry(null)}
        >
          <form
            onSubmit={handleSaveInlineEdit}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-white">
                  Inline Edit Entry ({editingEntry.entityType.replace('_', ' ')})
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Saving automatically snapshots the previous version for 1-click Rollback.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="edit-title-en" className="block text-xs font-semibold mb-1">
                  Title / Headline (English)
                </label>
                <input
                  id="edit-title-en"
                  type="text"
                  required
                  value={editingEntry.titleEn}
                  onChange={(e) => setEditingEntry({ ...editingEntry, titleEn: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>
              <div>
                <label htmlFor="edit-title-hi" className="block text-xs font-semibold mb-1">
                  Title / Headline (Hindi)
                </label>
                <input
                  id="edit-title-hi"
                  type="text"
                  value={editingEntry.titleHi}
                  onChange={(e) => setEditingEntry({ ...editingEntry, titleHi: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>
              <div>
                <label htmlFor="edit-sum-en" className="block text-xs font-semibold mb-1">
                  Summary (English)
                </label>
                <textarea
                  id="edit-sum-en"
                  rows={2}
                  value={editingEntry.summaryEn}
                  onChange={(e) => setEditingEntry({ ...editingEntry, summaryEn: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>
              <div>
                <label htmlFor="edit-sum-hi" className="block text-xs font-semibold mb-1">
                  Summary (Hindi)
                </label>
                <textarea
                  id="edit-sum-hi"
                  rows={2}
                  value={editingEntry.summaryHi}
                  onChange={(e) => setEditingEntry({ ...editingEntry, summaryHi: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              {editingEntry.entityType === 'job' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <label htmlFor="edit-last-date" className="block text-xs font-semibold mb-1">
                      Last Date
                    </label>
                    <input
                      id="edit-last-date"
                      type="text"
                      value={editingEntry.lastDate || ''}
                      onChange={(e) => setEditingEntry({ ...editingEntry, lastDate: e.target.value })}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-vacancies" className="block text-xs font-semibold mb-1">
                      Total Vacancies
                    </label>
                    <input
                      id="edit-vacancies"
                      type="text"
                      value={editingEntry.totalVacancies || ''}
                      onChange={(e) => setEditingEntry({ ...editingEntry, totalVacancies: e.target.value })}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-fee" className="block text-xs font-semibold mb-1">
                      Fee Summary
                    </label>
                    <input
                      id="edit-fee"
                      type="text"
                      value={editingEntry.applicationFeeSummary || ''}
                      onChange={(e) =>
                        setEditingEntry({ ...editingEntry, applicationFeeSummary: e.target.value })
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor="edit-apply-url" className="block text-xs font-semibold mb-1">
                      Official Apply URL
                    </label>
                    <input
                      id="edit-apply-url"
                      type="url"
                      value={editingEntry.applyOnlineUrl || ''}
                      onChange={(e) => setEditingEntry({ ...editingEntry, applyOnlineUrl: e.target.value })}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 dark:border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="h-9 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEntry}
                className="h-9 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
              >
                {savingEntry ? 'Saving...' : 'Save & Record Revision'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
