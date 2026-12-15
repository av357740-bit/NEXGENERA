import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Download,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type { AuditLogEntry, QuotaSnapshot } from '../../shared/types';
import { formatSafeDate, normalizeAiModelName } from '../../shared/utils';
import { fetchOwnerJson } from '../lib/api';
import {
  auth,
  restoreSnapshotFromFirestore,
  signInOwnerWithGoogle,
  signOutOwnerGoogle,
  syncSnapshotToFirestore,
} from '../lib/firebase';

interface HealthProbe {
  id: string;
  name: string;
  status: 'PASS' | 'WARN' | 'FAIL';
  latencyMs: number;
  detail: string;
}

interface HealthScanResult {
  scannedAt: string;
  totalDurationMs: number;
  overall: 'PASS' | 'WARN';
  probes: HealthProbe[];
}

interface OwnerQuotaAndHealthPanelProps {
  token: string;
  quota: QuotaSnapshot;
  auditLogs: AuditLogEntry[];
  pinManagedByEnv: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

function getQuotaColor(percent: number, exhausted: boolean): { bar: string; text: string; badge: string } {
  if (exhausted || percent >= 90) {
    return {
      bar: 'bg-red-600',
      text: 'text-red-700 dark:text-red-400',
      badge: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300',
    };
  }
  if (percent >= 70) {
    return {
      bar: 'bg-amber-500',
      text: 'text-amber-700 dark:text-amber-400',
      badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    };
  }
  return {
    bar: 'bg-emerald-600',
    text: 'text-emerald-700 dark:text-emerald-400',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  };
}

export function OwnerQuotaAndHealthPanel({
  token,
  quota,
  auditLogs,
  pinManagedByEnv,
  onRefresh,
  onToast,
}: OwnerQuotaAndHealthPanelProps) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(auth.currentUser);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [restoringCloud, setRestoringCloud] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<HealthScanResult | null>(null);
  const [copiedDiag, setCopiedDiag] = useState(false);

  // Audit Log filters
  const [logSearch, setLogSearch] = useState('');
  const [logStatusFilter, setLogStatusFilter] = useState<'all' | 'ok' | 'error' | 'blocked'>('all');

  // Backup Import state
  const [importText, setImportText] = useState('');
  const [importing, setImporting] = useState(false);

  // Change PIN state
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [changingPin, setChangingPin] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setFirebaseUser(u));
    return () => unsub();
  }, []);

  const readsPct = Math.min(100, Math.round((quota.readsUsed / Math.max(1, quota.readsLimit)) * 100));
  const writesPct = Math.min(100, Math.round((quota.writesUsed / Math.max(1, quota.writesLimit)) * 100));
  const readsTone = getQuotaColor(readsPct, quota.quotaExhausted);
  const writesTone = getQuotaColor(writesPct, quota.quotaExhausted);

  const handleGoogleSignIn = async () => {
    try {
      await signInOwnerWithGoogle();
      onToast('Owner Google account connected for Cloud Firestore backup.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Google Sign-In cancelled or failed.', 'error');
    }
  };

  const handleCloudSync = async () => {
    setSyncingCloud(true);
    try {
      const snap = await fetchOwnerJson<{
        snapshotDateIst: string;
        payloadSha1: string;
        counts: Record<string, number>;
        payload: Record<string, unknown>;
      }>('/api/owner/backup/export', token);

      const res = await syncSnapshotToFirestore({
        snapshotDateIst: snap.snapshotDateIst,
        payloadSha1: snap.payloadSha1,
        counts: snap.counts,
        payload: snap.payload,
      });

      if (res.status === 'written') {
        await fetchOwnerJson('/api/owner/quota/cloud-sync', token, {
          method: 'POST',
          body: JSON.stringify({ event: 'backup_written' }),
        });
        onToast('Cloud Firestore backup synced cleanly (1 write).');
      } else if (res.status === 'skipped_zero_diff') {
        await fetchOwnerJson('/api/owner/quota/cloud-sync', token, {
          method: 'POST',
          body: JSON.stringify({ event: 'backup_skipped_zero_diff' }),
        });
        onToast('Zero-Diff Guard: Cloud backup is already up to date (0 writes consumed).');
      } else if (res.status === 'quota_429') {
        await fetchOwnerJson('/api/owner/quota/cloud-sync', token, {
          method: 'POST',
          body: JSON.stringify({ event: 'quota_429', reason: 'Firestore 429 during sync' }),
        });
        onToast('Cloud quota limit reached — local data is 100% safe until 1:30 PM IST reset.', 'error');
      }
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Cloud sync failed.', 'error');
    } finally {
      setSyncingCloud(false);
    }
  };

  const handleCloudRestore = async () => {
    setRestoringCloud(true);
    try {
      const payload = await restoreSnapshotFromFirestore();
      await fetchOwnerJson('/api/owner/quota/cloud-sync', token, {
        method: 'POST',
        body: JSON.stringify({ event: 'cloud_read', count: 1 }),
      });
      if (!payload) {
        onToast('No Cloud Firestore backup snapshot found yet.', 'error');
        return;
      }
      const res = await fetchOwnerJson<{ merged: Record<string, number> }>('/api/owner/backup/import', token, {
        method: 'POST',
        body: JSON.stringify({ payload }),
      });
      await onRefresh();
      onToast(
        `Restored safely (Jobs: ${res.merged.jobs || 0}, CA: ${res.merged.currentAffairs || 0}, Videos: ${res.merged.videos || 0}).`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Cloud restore failed.', 'error');
    } finally {
      setRestoringCloud(false);
    }
  };

  const handleHealthScan = async () => {
    setScanning(true);
    try {
      const res = await fetchOwnerJson<HealthScanResult>('/api/owner/health-scan', token, {
        method: 'POST',
      });
      setScanResult(res);
      onToast(`System Health Scan complete: ${res.overall}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Health scan failed.', 'error');
    } finally {
      setScanning(false);
    }
  };

  const handleCopyDiagnostics = async () => {
    const safeReport = {
      generatedAt: new Date().toISOString(),
      quota: {
        dateIst: quota.dateIst,
        readsUsed: quota.readsUsed,
        readsLimit: quota.readsLimit,
        writesUsed: quota.writesUsed,
        writesLimit: quota.writesLimit,
        localServerWritesToday: quota.localServerWritesToday,
        redundantWritesSaved: quota.redundantWritesSaved,
        publicCacheHitRate: quota.publicCacheHitRate,
        dailyMcpRequestsCount: quota.dailyMcpRequestsCount,
        quotaExhausted: quota.quotaExhausted,
        countdownText: quota.countdownText,
      },
      healthScan: scanResult,
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(safeReport, null, 2));
      setCopiedDiag(true);
      setTimeout(() => setCopiedDiag(false), 1800);
      onToast('Safe Diagnostics Report copied (no secrets included).');
    } catch {
      onToast('Could not copy diagnostics to clipboard.', 'error');
    }
  };

  const handleExportJson = async () => {
    try {
      const data = await fetchOwnerJson<Record<string, unknown>>('/api/owner/backup/export', token);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nexgen-era-backup-${quota.dateIst}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onToast('JSON Backup exported successfully.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Export failed.', 'error');
    }
  };

  const handleSafeMergeImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importText.trim()) return;
    setImporting(true);
    try {
      const parsed = JSON.parse(importText);
      const res = await fetchOwnerJson<{ merged: Record<string, number> }>('/api/owner/backup/import', token, {
        method: 'POST',
        body: JSON.stringify(parsed),
      });
      setImportText('');
      await onRefresh();
      onToast(
        `Safe Merge Import complete (Jobs: ${res.merged.jobs || 0}, CA: ${res.merged.currentAffairs || 0}, Videos: ${res.merged.videos || 0}).`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Invalid JSON backup payload.', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImportText(reader.result);
    };
    reader.readAsText(file);
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.trim().length < 6) {
      onToast('New PIN must be at least 6 characters.', 'error');
      return;
    }
    setChangingPin(true);
    try {
      await fetchOwnerJson('/api/owner/change-pin', token, {
        method: 'POST',
        body: JSON.stringify({ currentPin, newPin }),
      });
      setCurrentPin('');
      setNewPin('');
      onToast('Owner PIN updated successfully.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not change PIN.', 'error');
    } finally {
      setChangingPin(false);
    }
  };

  const filteredLogs = auditLogs.filter((entry) => {
    if (logStatusFilter !== 'all' && entry.status !== logStatusFilter) return false;
    if (!logSearch.trim()) return true;
    const q = logSearch.toLowerCase();
    return (
      normalizeAiModelName(entry.aiModel).toLowerCase().includes(q) ||
      entry.tool.toLowerCase().includes(q) ||
      (entry.targetTitle || '').toLowerCase().includes(q) ||
      (entry.detail || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* 429 Cooldown Hindi Safety Notice */}
      {quota.quotaExhausted && (
        <div className="rounded-xl border-2 border-red-400 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
          <div className="text-sm text-red-900 dark:text-red-200 space-y-1">
            <p className="font-bold">
              आज का फ़्री क्लाउड कोटा पूरा हो गया है — आपका डेटा स्थानीय रूप से सुरक्षित है और कल दोपहर 1:30 बजे अपने आप फिर सिंक हो जाएगा।
            </p>
            <p className="text-xs opacity-90">
              Reset Countdown: {quota.countdownText} · Queued Local WAL Entries: {quota.pendingWalCount}
            </p>
          </div>
        </div>
      )}

      {/* Transparent Color-Coded Firestore Daily Quota Card */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
              <Activity className="w-5 h-5 text-emerald-600" />
              Transparent Firestore Free-Tier Quota & Cache Shield
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              IST Day: {quota.dateIst} · Resets daily at 1:30 PM IST (Next reset in {quota.countdownText})
            </p>
          </div>
          <span className={`text-xs font-bold px-2.5 py-1 rounded ${writesTone.badge}`}>
            {quota.quotaExhausted ? '429 COOLDOWN ACTIVE' : '₹0 FREE TIER SAFE'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
            <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-600 dark:text-slate-400">Cloud Reads Today</span>
              <span className={`font-mono ${readsTone.text}`}>
                {quota.readsUsed.toLocaleString()} / {quota.readsLimit.toLocaleString()} ({readsPct}%)
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className={`h-full ${readsTone.bar} transition-all`} style={{ width: `${Math.max(2, readsPct)}%` }} />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
              Public visitors consume 0 Firestore reads (served from RAM + Disk Cache).
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
            <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-600 dark:text-slate-400">Cloud Writes Today</span>
              <span className={`font-mono ${writesTone.text}`}>
                {quota.writesUsed.toLocaleString()} / {quota.writesLimit.toLocaleString()} ({writesPct}%)
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className={`h-full ${writesTone.bar} transition-all`} style={{ width: `${Math.max(2, writesPct)}%` }} />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
              SHA-1 Zero-Diff Guard skips identical payloads automatically.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">Public Cache Hit-Rate</div>
            <div className="font-mono text-xl font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
              {quota.publicCacheHitRate}%
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">Zero-Diff Saved</div>
            <div className="font-mono text-xl font-bold text-blue-700 dark:text-blue-400 mt-0.5">
              {quota.redundantWritesSaved}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">Local Writes Today</div>
            <div className="font-mono text-xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {quota.localServerWritesToday}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">MCP Requests Today</div>
            <div className="font-mono text-xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {quota.dailyMcpRequestsCount}
            </div>
          </div>
        </div>

        {/* Live Write Breakdown */}
        {Object.keys(quota.writeBreakdown || {}).length > 0 && (
          <div className="mt-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Live Write Breakdown (Local + Cloud Operations Today)
            </div>
            <div className="flex flex-wrap gap-2">
              {Object.entries(quota.writeBreakdown).map(([source, count]) => (
                <div
                  key={source}
                  className="inline-flex items-center gap-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs"
                >
                  <span className="font-mono text-slate-600 dark:text-slate-300">{source}</span>
                  <span className="font-mono font-bold text-blue-700 dark:text-blue-400">{count}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Owner Cloud Firestore Backup Sync & 1-Click System Health Scan */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
              <Cloud className="w-4 h-4 text-blue-600" />
              Cloud Firestore Sync (Owner-Only)
            </h3>
            {quota.lastBackupDateIst && (
              <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                Last Sync: {quota.lastBackupDateIst}
              </span>
            )}
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Sign in with your authorized Owner Google account to sync encrypted canonical snapshots to Firebase Cloud Firestore (protected by hardened Firestore rules & SHA-1 Zero-Diff Guard).
          </p>

          {firebaseUser ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs">
                <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                  Signed in: {firebaseUser.email}
                </span>
                <button
                  type="button"
                  onClick={() => signOutOwnerGoogle()}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-red-600 cursor-pointer shrink-0 ml-2"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleCloudSync}
                  disabled={syncingCloud}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  <CloudUpload className="w-4 h-4" />
                  {syncingCloud ? 'Syncing...' : 'Sync Snapshot to Cloud'}
                </button>
                <button
                  type="button"
                  onClick={handleCloudRestore}
                  disabled={restoringCloud}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                >
                  <CloudDownload className="w-4 h-4" />
                  {restoringCloud ? 'Restoring...' : 'Restore from Cloud'}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              Sign in with Owner Google Account
            </button>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              1-Click System Health Scan
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleHealthScan}
                disabled={scanning}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
                {scanning ? 'Scanning...' : 'Run Health Scan'}
              </button>
              <button
                type="button"
                onClick={handleCopyDiagnostics}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {copiedDiag ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                Copy Safe Report
              </button>
            </div>
          </div>

          {scanResult ? (
            <div className="space-y-2">
              {scanResult.probes.map((probe) => (
                <div
                  key={probe.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 flex items-start justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{probe.name}</div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">{probe.detail}</div>
                  </div>
                  <span
                    className={`shrink-0 font-mono font-bold px-2 py-0.5 rounded text-[10px] ${
                      probe.status === 'PASS'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : probe.status === 'WARN'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                    }`}
                  >
                    {probe.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Run a live 8-probe scan across Canonical Store, SHA-1 Zero-Diff Guard, Public Cache Hit-Rate, 12-Tool MCP Parity, Quota Shield, Security Isolation, Dynamic SEO Sitemap, and Offline PWA Manifest/SW Sync.
            </p>
          )}
        </section>
      </div>

      {/* Local JSON Backup Export / Safe Merge Import + Change Owner PIN */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-50">
              JSON Backup & Safe Merge Import
            </h3>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
          </div>
          <form onSubmit={handleSafeMergeImport} className="space-y-2.5">
            <div className="flex items-center gap-2">
              <label
                htmlFor="owner-backup-file"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Load JSON File
              </label>
              <input
                id="owner-backup-file"
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                className="hidden"
              />
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Uses Monotonic Timestamp + Tombstone merge (never resurrects deleted items).
              </span>
            </div>
            <textarea
              id="owner-backup-json"
              rows={3}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='Paste exported backup JSON here to safe-merge...'
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-2.5 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={importing || !importText.trim()}
              className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              {importing ? 'Merging...' : 'Run Safe Merge Import'}
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-slate-600 dark:text-slate-400" />
            Owner Security PIN
          </h3>
          {pinManagedByEnv ? (
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Your Owner PIN is securely managed by the <code className="font-mono">OWNER_PIN</code> environment secret. To rotate it, update the secret in your hosting Settings panel.
            </p>
          ) : (
            <form onSubmit={handleChangePin} className="space-y-3">
              <div>
                <label
                  htmlFor="owner-current-pin"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
                >
                  Current PIN
                </label>
                <input
                  id="owner-current-pin"
                  type="password"
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="owner-new-pin"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
                >
                  New PIN (6+ chars)
                </label>
                <input
                  id="owner-new-pin"
                  type="password"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={changingPin}
                className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
              >
                {changingPin ? 'Updating...' : 'Update Owner PIN'}
              </button>
            </form>
          )}
        </section>
      </div>

      {/* 30-Day AI Audit Logs Viewer */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-50">
              30-Day AI Activity & Audit Log ({filteredLogs.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Auto-pruned after 30 days. Every MCP tool call and Owner moderation action is recorded.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="owner-audit-search"
              type="text"
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              placeholder="Filter by AI, tool, title..."
              className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
            <select
              id="owner-audit-status"
              value={logStatusFilter}
              onChange={(e) => setLogStatusFilter(e.target.value as 'all' | 'ok' | 'error' | 'blocked')}
              className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            >
              <option value="all">All Status</option>
              <option value="ok">OK</option>
              <option value="blocked">Blocked</option>
              <option value="error">Error</option>
            </select>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
            No matching audit log entries.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-semibold">Time</th>
                  <th className="py-2 pr-3 font-semibold">AI / Actor</th>
                  <th className="py-2 pr-3 font-semibold">Tool</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 font-semibold">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filteredLogs.slice(0, 40).map((log) => (
                  <tr key={log.id} className="align-top">
                    <td className="py-2 pr-3 font-mono whitespace-nowrap text-slate-500 dark:text-slate-400">
                      {formatSafeDate(log.timestamp, 'en')}
                    </td>
                    <td className="py-2 pr-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {normalizeAiModelName(log.aiModel)}
                    </td>
                    <td className="py-2 pr-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {log.tool}
                    </td>
                    <td className="py-2 pr-3">
                      <span
                        className={`px-1.5 py-0.5 rounded font-mono text-[10px] uppercase font-bold ${
                          log.status === 'ok'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : log.status === 'blocked'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="py-2 text-slate-600 dark:text-slate-300 max-w-md truncate">
                      {log.targetTitle ? `${log.targetTitle} — ` : ''}
                      {log.detail || log.action} ({log.latencyMs}ms)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
