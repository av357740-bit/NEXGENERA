import fs from 'node:fs';
import path from 'node:path';
import type { QuotaSnapshot } from '../../shared/types';
import { getIstDateAndResetCountdown } from '../../shared/utils';

export const FIRESTORE_DAILY_READS_LIMIT = 50000;
export const FIRESTORE_DAILY_WRITES_LIMIT = 20000;
export const TELEMETRY_FLUSH_MIN_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
export const TELEMETRY_FLUSH_OP_THRESHOLD = 40;

interface PersistedQuotaState {
  dateIst: string;
  readsUsed: number;
  writesUsed: number;
  localServerWritesToday: number;
  redundantWritesSaved: number;
  dailyMcpRequestsCount: number;
  publicCacheHits: number;
  publicCacheMisses: number;
  writeBreakdown: Record<string, number>;
  quotaExhausted: boolean;
  cooldownUntilIso: string | null;
  lastBackupDateIst: string | null;
  lastTelemetryFlushAt: number;
  opsSinceLastFlush: number;
  walQueue: Array<{ id: string; category: string; queuedAt: string; summary: string }>;
}

/**
 * Tracks Firestore Free-Tier Quota, HTTP 429 Cooldown until 1:30 PM IST reset,
 * Local WAL Queue, Once-Per-IST-Day Backup Guard, and Public RAM Cache Hit-Rate.
 */
export class QuotaService {
  private readonly filePath: string;
  private state: PersistedQuotaState;
  private writeTimer: ReturnType<typeof setTimeout> | null = null;
  private writeInFlight: Promise<void> = Promise.resolve();
  private writePending = false;
  private writeSeq = 0;

  constructor(dataDir: string) {
    fs.mkdirSync(dataDir, { recursive: true });
    this.filePath = path.join(dataDir, 'v1_quota_state.json');
    this.state = this.loadOrInit();
  }

  private createFreshState(dateIst: string, lastBackupDateIst: string | null = null): PersistedQuotaState {
    return {
      dateIst,
      readsUsed: 0,
      writesUsed: 0,
      localServerWritesToday: 0,
      redundantWritesSaved: 0,
      dailyMcpRequestsCount: 0,
      publicCacheHits: 0,
      publicCacheMisses: 0,
      writeBreakdown: {},
      quotaExhausted: false,
      cooldownUntilIso: null,
      lastBackupDateIst,
      lastTelemetryFlushAt: 0,
      opsSinceLastFlush: 0,
      walQueue: [],
    };
  }

  private loadOrInit(): PersistedQuotaState {
    const { dateIst } = getIstDateAndResetCountdown();
    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as PersistedQuotaState;
        if (parsed && parsed.dateIst === dateIst) {
          return parsed;
        }
        return this.createFreshState(dateIst, parsed?.lastBackupDateIst ?? null);
      }
    } catch {
      // Ignore corrupt file and re-initialize
    }
    return this.createFreshState(dateIst);
  }

  private ensureCurrentDay(now = new Date()): void {
    const { dateIst } = getIstDateAndResetCountdown(now);
    if (this.state.dateIst !== dateIst) {
      const prevBackup = this.state.lastBackupDateIst;
      this.state = this.createFreshState(dateIst, prevBackup);
      this.persist();
    }
    // Clear expired 429 cooldown automatically
    if (this.state.cooldownUntilIso && Date.parse(this.state.cooldownUntilIso) <= now.getTime()) {
      this.state.quotaExhausted = false;
      this.state.cooldownUntilIso = null;
      this.persist();
    }
  }

  /**
   * v3.0.0 Coalesced Async Atomic Persist:
   * Prevents event-loop blocking and .tmp rename races when 15–30+ AI agents call MCP concurrently.
   */
  private persist(): void {
    this.writePending = true;
    if (this.writeTimer) return;
    this.writeTimer = setTimeout(() => {
      this.writeTimer = null;
      this.flushAsync();
    }, 450);
    if (typeof this.writeTimer.unref === 'function') {
      this.writeTimer.unref();
    }
  }

  public flushAsync(): Promise<void> {
    if (!this.writePending) return this.writeInFlight;
    this.writePending = false;
    const serialized = JSON.stringify(this.state);
    const tmp = `${this.filePath}.${process.pid}.${++this.writeSeq}.tmp`;
    this.writeInFlight = this.writeInFlight
      .then(async () => {
        await fs.promises.writeFile(tmp, serialized, 'utf8');
        await fs.promises.rename(tmp, this.filePath);
      })
      .catch(() => {
        // Best-effort cleanup of orphaned temp file
        fs.promises.unlink(tmp).catch(() => {});
      });
    return this.writeInFlight;
  }

  public flushSync(): void {
    if (this.writeTimer) {
      clearTimeout(this.writeTimer);
      this.writeTimer = null;
    }
    if (!this.writePending) return;
    this.writePending = false;
    const tmp = `${this.filePath}.${process.pid}.${++this.writeSeq}.tmp`;
    try {
      fs.writeFileSync(tmp, JSON.stringify(this.state), 'utf8');
      fs.renameSync(tmp, this.filePath);
    } catch {
      try {
        fs.unlinkSync(tmp);
      } catch {
        // ignore
      }
    }
  }

  recordPublicCacheHit(): void {
    this.ensureCurrentDay();
    this.state.publicCacheHits += 1;
  }

  recordPublicCacheMiss(): void {
    this.ensureCurrentDay();
    this.state.publicCacheMisses += 1;
  }

  recordLocalServerWrite(category: string): void {
    this.ensureCurrentDay();
    this.state.localServerWritesToday += 1;
    this.state.writeBreakdown[category] = (this.state.writeBreakdown[category] || 0) + 1;
    this.state.opsSinceLastFlush += 1;
    this.persist();
  }

  recordCloudRead(count = 1): void {
    this.ensureCurrentDay();
    this.state.readsUsed += count;
    this.persist();
  }

  recordCloudWrite(category: string, count = 1): void {
    this.ensureCurrentDay();
    this.state.writesUsed += count;
    this.state.writeBreakdown[`cloud:${category}`] =
      (this.state.writeBreakdown[`cloud:${category}`] || 0) + count;
    this.persist();
  }

  recordRedundantWriteSaved(): void {
    this.ensureCurrentDay();
    this.state.redundantWritesSaved += 1;
    this.persist();
  }

  recordMcpRequest(): void {
    this.ensureCurrentDay();
    this.state.dailyMcpRequestsCount += 1;
    this.state.opsSinceLastFlush += 1;
    this.persist();
  }

  /**
   * Strict HTTP 429 Cooldown: halts routine/backup/telemetry cloud writes until next 1:30 PM IST reset.
   */
  trigger429Cooldown(reason = 'Firestore 429 Resource Exhausted', now = new Date()): void {
    this.ensureCurrentDay(now);
    const { nextResetIso } = getIstDateAndResetCountdown(now);
    this.state.quotaExhausted = true;
    this.state.cooldownUntilIso = nextResetIso;
    this.queueWalEntry('cooldown', reason);
    this.persist();
  }

  isInCooldown(now = new Date()): boolean {
    this.ensureCurrentDay(now);
    return this.state.quotaExhausted;
  }

  queueWalEntry(category: string, summary: string): void {
    this.ensureCurrentDay();
    this.state.walQueue.push({
      id: `wal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      category,
      queuedAt: new Date().toISOString(),
      summary,
    });
    if (this.state.walQueue.length > 200) {
      this.state.walQueue = this.state.walQueue.slice(-200);
    }
    this.persist();
  }

  drainWalQueue(): number {
    this.ensureCurrentDay();
    const count = this.state.walQueue.length;
    this.state.walQueue = [];
    this.persist();
    return count;
  }

  /**
   * Once-Per-IST-Day Backup Guard: prevents repeated cloud backups on server restart.
   */
  canRunDailyBackup(now = new Date()): boolean {
    this.ensureCurrentDay(now);
    if (this.state.quotaExhausted) return false;
    const { dateIst } = getIstDateAndResetCountdown(now);
    return this.state.lastBackupDateIst !== dateIst;
  }

  markDailyBackupCompleted(now = new Date()): void {
    this.ensureCurrentDay(now);
    const { dateIst } = getIstDateAndResetCountdown(now);
    this.state.lastBackupDateIst = dateIst;
    this.persist();
  }

  /**
   * Throttled telemetry flush guard: max 1 flush per 5 mins or 40 ops, and 0 during 429.
   */
  shouldFlushTelemetry(nowMs = Date.now()): boolean {
    this.ensureCurrentDay(new Date(nowMs));
    if (this.state.quotaExhausted) return false;
    const elapsed = nowMs - this.state.lastTelemetryFlushAt;
    return elapsed >= TELEMETRY_FLUSH_MIN_INTERVAL_MS || this.state.opsSinceLastFlush >= TELEMETRY_FLUSH_OP_THRESHOLD;
  }

  markTelemetryFlushed(nowMs = Date.now()): void {
    this.state.lastTelemetryFlushAt = nowMs;
    this.state.opsSinceLastFlush = 0;
    this.persist();
  }

  getSnapshot(now = new Date()): QuotaSnapshot {
    this.ensureCurrentDay(now);
    const { dateIst, countdownText } = getIstDateAndResetCountdown(now);
    const totalCache = this.state.publicCacheHits + this.state.publicCacheMisses;
    const hitRate = totalCache === 0 ? 100 : Math.round((this.state.publicCacheHits / totalCache) * 1000) / 10;
    return {
      dateIst,
      readsUsed: this.state.readsUsed,
      readsLimit: FIRESTORE_DAILY_READS_LIMIT,
      writesUsed: this.state.writesUsed,
      writesLimit: FIRESTORE_DAILY_WRITES_LIMIT,
      localServerWritesToday: this.state.localServerWritesToday,
      redundantWritesSaved: this.state.redundantWritesSaved,
      dailyMcpRequestsCount: this.state.dailyMcpRequestsCount,
      publicCacheHits: this.state.publicCacheHits,
      publicCacheMisses: this.state.publicCacheMisses,
      publicCacheHitRate: hitRate,
      writeBreakdown: { ...this.state.writeBreakdown },
      quotaExhausted: this.state.quotaExhausted,
      cooldownUntilIso: this.state.cooldownUntilIso,
      countdownText,
      lastBackupDateIst: this.state.lastBackupDateIst,
      pendingWalCount: this.state.walQueue.length,
    };
  }
}
