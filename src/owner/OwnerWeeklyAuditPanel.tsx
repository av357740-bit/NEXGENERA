import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  CheckCircle2,
  ClipboardCopy,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import type { ScheduleDiagnosticItem, WeeklyAuditPromptEntry } from '../../shared/types';
import { fetchOwnerJson } from '../lib/api';

interface OwnerWeeklyAuditPanelProps {
  token: string;
  initialPrompts?: WeeklyAuditPromptEntry[];
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

interface WeeklyAuditApiResponse {
  active: WeeklyAuditPromptEntry[];
  resolved: WeeklyAuditPromptEntry[];
  totalActive: number;
  totalResolved: number;
}

interface ScheduleDiagnosticsResponse {
  checkedAt: string;
  totalSchedules: number;
  healthyCount: number;
  warningCount: number;
  unmappedCount: number;
  diagnostics: ScheduleDiagnosticItem[];
  jb2BindingGuide: string[];
}

export const OwnerWeeklyAuditPanel: React.FC<OwnerWeeklyAuditPanelProps> = ({
  token,
  initialPrompts,
  onToast,
}) => {
  const [activePrompts, setActivePrompts] = useState<WeeklyAuditPromptEntry[]>(
    () => (initialPrompts || []).filter((p) => p.status !== 'resolved').slice(0, 5)
  );
  const [resolvedPrompts, setResolvedPrompts] = useState<WeeklyAuditPromptEntry[]>(
    () => (initialPrompts || []).filter((p) => p.status === 'resolved')
  );
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'active' | 'resolved'>('active');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Manual quick-add form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<WeeklyAuditPromptEntry['category']>('portal_upgrade');
  const [newPriority, setNewPriority] = useState<WeeklyAuditPromptEntry['priority']>('high');
  const [newAgentName, setNewAgentName] = useState('');
  const [newAgentMistake, setNewAgentMistake] = useState('');
  const [newPromptText, setNewPromptText] = useState('');
  const [submittingNew, setSubmittingNew] = useState(false);

  // 1-Click Schedule & MCP Binding Diagnostic
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagData, setDiagData] = useState<ScheduleDiagnosticsResponse | null>(null);

  const loadPrompts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchOwnerJson<WeeklyAuditApiResponse>(
        '/api/owner/weekly-audit-prompts?includeResolved=true&limit=5',
        token
      );
      setActivePrompts(Array.isArray(res.active) ? res.active : []);
      setResolvedPrompts(Array.isArray(res.resolved) ? res.resolved : []);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load weekly audit prompts.', 'error');
    } finally {
      setLoading(false);
    }
  }, [token, onToast]);

  const runScheduleDiagnostics = useCallback(async () => {
    setDiagLoading(true);
    try {
      const res = await fetchOwnerJson<ScheduleDiagnosticsResponse>(
        '/api/owner/schedule-diagnostics',
        token
      );
      setDiagData(res);
      onToast(
        `Schedule Diagnostics complete: ${res.healthyCount} healthy, ${res.warningCount + res.unmappedCount} need attention.`,
        res.warningCount + res.unmappedCount > 0 ? 'error' : 'success'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Diagnostics failed.', 'error');
    } finally {
      setDiagLoading(false);
    }
  }, [token, onToast]);

  useEffect(() => {
    void loadPrompts();
  }, [loadPrompts]);

  const handleCopyPrompt = async (entry: WeeklyAuditPromptEntry) => {
    try {
      await navigator.clipboard.writeText(entry.readyPromptText);
      setCopiedId(entry.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === entry.id ? null : prev)), 2500);
      if (entry.status === 'open') {
        await fetchOwnerJson(`/api/owner/weekly-audit-prompts/${encodeURIComponent(entry.id)}/status`, token, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'copied' }),
        });
        setActivePrompts((prev) =>
          prev.map((p) => (p.id === entry.id ? { ...p, status: 'copied', copiedAt: new Date().toISOString() } : p))
        );
      }
      onToast('Master Prompt copied! Paste directly into Developer AI.', 'success');
    } catch {
      onToast('Clipboard copy failed — select and copy text manually.', 'error');
    }
  };

  const handleSetStatus = async (entry: WeeklyAuditPromptEntry, status: 'resolved' | 'open') => {
    setBusyId(entry.id);
    try {
      await fetchOwnerJson(`/api/owner/weekly-audit-prompts/${encodeURIComponent(entry.id)}/status`, token, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          resolvedNote: status === 'resolved' ? 'Resolved by Owner via Control Center' : undefined,
        }),
      });
      await loadPrompts();
      onToast(
        status === 'resolved'
          ? 'Marked Resolved & archived — Supervisor AI will no longer repeat this prompt.'
          : 'Moved back to Active Top-5 queue.',
        'success'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Status update failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await fetchOwnerJson(`/api/owner/weekly-audit-prompts/${encodeURIComponent(id)}`, token, {
        method: 'DELETE',
      });
      await loadPrompts();
      onToast('Weekly audit block deleted.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleManualCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || (!newPromptText.trim() && !newAgentMistake.trim())) return;
    setSubmittingNew(true);
    try {
      const agentMistakes = newAgentMistake.trim()
        ? [
            {
              agentName: newAgentName.trim() || 'AI Agent',
              mistakeSummary: newAgentMistake.trim(),
              repeatCount: 1,
              affectedArea: newCategory,
            },
          ]
        : undefined;
      await fetchOwnerJson('/api/owner/weekly-audit-prompts', token, {
        method: 'POST',
        body: JSON.stringify({
          titleEn: newTitle.trim(),
          titleHi: newTitle.trim(),
          category: newCategory,
          priority: newPriority,
          submittedByAgent: 'Owner Manual Note',
          agentMistakes,
          readyPromptText: newPromptText.trim() || undefined,
        }),
      });
      setNewTitle('');
      setNewAgentName('');
      setNewAgentMistake('');
      setNewPromptText('');
      setShowAddForm(false);
      await loadPrompts();
      onToast('Weekly audit prompt saved to Active Top-5.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save prompt.', 'error');
    } finally {
      setSubmittingNew(false);
    }
  };

  const listToRender = viewMode === 'active' ? activePrompts : resolvedPrompts;

  return (
    <div className="space-y-6" data-testid="owner-weekly-audit-panel">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-cyan-950/80 px-2.5 py-0.5 text-[11px] font-bold text-[#01E8FC] ring-1 ring-cyan-500/30">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Weekly AI Audit &amp; 1-Click Copyable Prompt Console</span>
            </div>
            <h2 className="mt-2 font-display text-lg font-extrabold text-white sm:text-xl">
              Latest 5 Weekly AI Audit &amp; Upgrade Prompts
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              AI Supervisor साप्ताहिक ऑडिट करके पोर्टल की कमियाँ, बग्स और अपग्रेड सुझाव सीधे यहाँ Copyable Prompt के रूप में भेजते हैं।
              1-Click Copy करें और समाधान होने पर &ldquo;Mark Resolved&rdquo; दबाएँ।
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Prompt</span>
            </button>
            <button
              type="button"
              onClick={() => void loadPrompts()}
              disabled={loading}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#007DA8] px-3 text-xs font-bold text-white hover:bg-[#006284] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Active vs Resolved Tabs */}
        <div className="mt-4 flex items-center gap-2 border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={() => setViewMode('active')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold cursor-pointer ${
              viewMode === 'active'
                ? 'bg-[#01E8FC] text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <span>Active Top-5 ({activePrompts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('resolved')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold cursor-pointer ${
              viewMode === 'resolved'
                ? 'bg-emerald-400 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>Resolved History ({resolvedPrompts.length})</span>
          </button>
        </div>

        {showAddForm && (
          <form onSubmit={handleManualCreate} className="mt-4 space-y-3 rounded-xl border border-slate-700 bg-slate-950/70 p-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Audit Block Title..."
                required
                className="h-9 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white sm:col-span-1"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as WeeklyAuditPromptEntry['category'])}
                className="h-9 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white"
              >
                <option value="portal_upgrade">Portal Upgrade</option>
                <option value="bug_fix">Bug Fix</option>
                <option value="performance">Performance</option>
                <option value="seo_growth">SEO &amp; Growth</option>
                <option value="content_gap">Content Gap</option>
              </select>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as WeeklyAuditPromptEntry['priority'])}
                className="h-9 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white"
              >
                <option value="critical">Priority: Critical</option>
                <option value="high">Priority: High</option>
                <option value="medium">Priority: Medium</option>
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={newAgentName}
                onChange={(e) => setNewAgentName(e.target.value)}
                placeholder="Optional: AI Agent Name (e.g. Aditya Rao / Meera Rajput)"
                className="h-9 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white"
              />
              <input
                type="text"
                value={newAgentMistake}
                onChange={(e) => setNewAgentMistake(e.target.value)}
                placeholder="Optional: AI Agent Mistake Caught..."
                className="h-9 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white"
              />
            </div>
            <textarea
              value={newPromptText}
              onChange={(e) => setNewPromptText(e.target.value)}
              rows={4}
              placeholder="Paste or write ready-to-copy developer prompt (auto-generated if left empty with an Agent Mistake above)..."
              className="w-full rounded-lg border border-slate-700 bg-slate-900 p-3 text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="h-8 rounded-lg border border-slate-700 px-3 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingNew}
                className="h-8 rounded-lg bg-emerald-500 px-4 text-xs font-bold text-slate-950 disabled:opacity-50"
              >
                {submittingNew ? 'Saving...' : 'Save Weekly Block'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Prompt Cards List */}
      {listToRender.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 p-8 text-center text-xs text-slate-400">
          {viewMode === 'active'
            ? 'No active weekly AI audit prompts right now. When Supervisor AI calls portal_submit_weekly_audit_prompt, the latest 5 blocks appear here automatically.'
            : 'No resolved audit prompts yet.'}
        </div>
      ) : (
        <div className="space-y-4">
          {listToRender.map((entry) => (
            <article
              key={entry.id}
              data-testid={`weekly-audit-card-${entry.id}`}
              className="rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                        entry.priority === 'high'
                          ? 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40'
                          : entry.priority === 'medium'
                            ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
                            : 'bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-500/40'
                      }`}
                    >
                      {entry.priority}
                    </span>
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                      {entry.category.replace('_', ' ')}
                    </span>
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                      {entry.weekLabel}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                        entry.status === 'resolved'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : entry.status === 'copied'
                            ? 'bg-indigo-500/20 text-indigo-300'
                            : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {entry.status.toUpperCase()}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-base font-extrabold text-white">
                    {entry.titleHi || entry.titleEn}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Submitted by <span className="font-semibold text-slate-200">{entry.submittedByAgent}</span> ({entry.aiModel})
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyPrompt(entry)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#01E8FC] px-3 text-xs font-extrabold text-slate-950 hover:bg-cyan-300 cursor-pointer"
                  >
                    {copiedId === entry.id ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
                    <span>{copiedId === entry.id ? 'Copied!' : '1-Click Copy Prompt'}</span>
                  </button>

                  {entry.status !== 'resolved' ? (
                    <button
                      type="button"
                      disabled={busyId === entry.id}
                      onClick={() => void handleSetStatus(entry, 'resolved')}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-500/30 disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Mark Resolved</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === entry.id}
                      onClick={() => void handleSetStatus(entry, 'open')}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-800 px-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reopen</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busyId === entry.id}
                    onClick={() => void handleDelete(entry.id)}
                    aria-label="Delete prompt block"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 text-slate-400 hover:border-rose-500/60 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {entry.summaryHi && (
                <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{entry.summaryHi}</p>
              )}

              {entry.relevanceSummary && (
                <p className="mt-1.5 text-[11px] font-semibold text-cyan-300">
                  Portal Impact: {entry.relevanceSummary}
                </p>
              )}

              {entry.agentMistakes && entry.agentMistakes.length > 0 && (
                <div
                  data-testid={`weekly-audit-agent-mistakes-${entry.id}`}
                  className="mt-3 rounded-xl border border-amber-500/30 bg-amber-950/25 p-3"
                >
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>AI Agent Mistakes Caught ({entry.agentMistakes.length})</span>
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {entry.agentMistakes.map((m, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/20 bg-slate-950/60 px-2.5 py-1.5 text-[11px]"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="font-bold text-amber-200">{m.agentName}</span>
                          <span className="mx-1.5 text-slate-500">·</span>
                          <span className="text-cyan-300">{m.affectedArea}</span>
                          <p className="mt-0.5 text-slate-200">{m.mistakeSummary}</p>
                        </div>
                        <span className="font-mono-tabular shrink-0 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-rose-300 ring-1 ring-rose-500/40">
                          ×{m.repeatCount}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(entry.issuesFound.length > 0 || entry.suggestions.length > 0) && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {entry.issuesFound.length > 0 && (
                    <div className="rounded-xl border border-rose-500/20 bg-rose-950/20 p-3">
                      <p className="text-[11px] font-bold text-rose-300">Issues Found ({entry.issuesFound.length})</p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-slate-300">
                        {entry.issuesFound.map((iss, idx) => (
                          <li key={idx}>{iss}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {entry.suggestions.length > 0 && (
                    <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/20 p-3">
                      <p className="text-[11px] font-bold text-emerald-300">Portal-Relevant Upgrades ({entry.suggestions.length})</p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-slate-300">
                        {entry.suggestions.map((sug, idx) => (
                          <li key={idx}>{sug}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Copyable Master Prompt Box */}
              <div className="mt-3 rounded-xl border border-cyan-500/30 bg-slate-950 p-3">
                <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-bold text-cyan-400">
                  <span>Ready-to-Paste Developer Prompt</span>
                  <span>{entry.readyPromptText.length} chars</span>
                </div>
                <pre className="max-h-52 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-slate-200">
                  {entry.readyPromptText}
                </pre>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* ==================== 1-CLICK SCHEDULE & MCP BINDING DIAGNOSTIC (JB-2 FIXER) ==================== */}
      <div className="rounded-2xl border border-amber-500/30 bg-slate-900 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
              <Wrench className="h-4 w-4" />
              <span>1-Click Schedule &amp; MCP Connector Binding Diagnostic (JB-2 Fixer)</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              चेक करें कि कौन सा AI Schedule (जैसे JB-2) NextGenEra MCP Connector से जुड़ा नहीं है या केवल Web Search पर अटका हुआ है।
            </p>
          </div>
          <button
            type="button"
            onClick={() => void runScheduleDiagnostics()}
            disabled={diagLoading}
            data-testid="run-schedule-diagnostics-btn"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
          >
            <ShieldAlert className="h-4 w-4" />
            <span>{diagLoading ? 'Scanning...' : 'Run 1-Click MCP Diagnostic'}</span>
          </button>
        </div>

        {diagData && (
          <div className="mt-4 space-y-3 border-t border-slate-800 pt-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-emerald-950/40 p-2.5 ring-1 ring-emerald-500/30">
                <p className="font-mono-tabular text-base font-extrabold text-emerald-300">{diagData.healthyCount}</p>
                <p className="text-[10.5px] text-slate-300">Healthy MCP</p>
              </div>
              <div className="rounded-xl bg-amber-950/40 p-2.5 ring-1 ring-amber-500/30">
                <p className="font-mono-tabular text-base font-extrabold text-amber-300">{diagData.warningCount}</p>
                <p className="text-[10.5px] text-slate-300">Idle / Check Binding</p>
              </div>
              <div className="rounded-xl bg-rose-950/40 p-2.5 ring-1 ring-rose-500/30">
                <p className="font-mono-tabular text-base font-extrabold text-rose-300">{diagData.unmappedCount}</p>
                <p className="text-[10.5px] text-slate-300">Unbound / Missing</p>
              </div>
            </div>

            <div className="rounded-xl border border-amber-500/25 bg-amber-950/20 p-3 text-xs text-amber-100">
              <p className="font-bold text-amber-300">JB-2 / Unbound Schedule Fix Checklist:</p>
              <ul className="mt-1.5 space-y-1 text-[11.5px]">
                {diagData.jb2BindingGuide.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ul>
            </div>

            {diagData.diagnostics.length > 0 && (
              <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {diagData.diagnostics.map((d) => (
                  <div
                    key={d.keyId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono-tabular font-bold text-white">{d.keyLabel}</span>
                      <span className="mx-1.5 text-slate-500">·</span>
                      <span className="text-cyan-300">{d.tabScope}</span>
                      <span className="mx-1.5 text-slate-500">·</span>
                      <span className="text-slate-400">{d.dailyCalls} calls today</span>
                      <p className="mt-0.5 text-[11px] text-slate-300">{d.diagnosisHi}</p>
                      <p className="mt-0.5 text-[10.5px] text-slate-400">{d.fixHintHi}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                        d.status === 'healthy'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : d.status === 'stale_24h'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {d.status === 'healthy'
                        ? 'Connected'
                        : d.status === 'stale_24h'
                          ? 'Idle 24h+'
                          : d.status === 'revoked'
                            ? 'Revoked'
                            : 'Not Bound'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
