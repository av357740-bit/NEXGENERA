import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const VOLATILE_KEYS = new Set([
  'updatedAt',
  'lastUsedAt',
  'timestamp',
  'lastCheckedAt',
  'syncedAt',
]);

/**
 * Produces a deterministic canonical JSON string stripping volatile timestamps.
 */
export function canonicalizeForHash(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeForHash(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => !VOLATILE_KEYS.has(k))
    .sort();
  const pairs = keys.map((k) => `${JSON.stringify(k)}:${canonicalizeForHash(obj[k])}`);
  return `{${pairs.join(',')}}`;
}

export function computePayloadSha1(value: unknown): string {
  return crypto.createHash('sha1').update(canonicalizeForHash(value)).digest('hex');
}

/**
 * Disk-Backed SHA-1 Zero-Diff Guard (survives server restarts!).
 * Guarantees 0 redundant writes when canonical payload hasn't changed.
 */
export class ZeroDiffGuard {
  private readonly filePath: string;
  private hashes: Record<string, string> = {};

  constructor(dataDir: string, fileName = 'v1_write_hashes.json') {
    fs.mkdirSync(dataDir, { recursive: true });
    this.filePath = path.join(dataDir, fileName);
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          this.hashes = parsed as Record<string, string>;
        }
      }
    } catch {
      this.hashes = {};
    }
  }

  private persistToDisk(): void {
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.hashes, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  /**
   * Returns { changed, sha1 }. Does not commit hash until commit() is called.
   */
  check(key: string, payload: unknown): { changed: boolean; sha1: string } {
    const sha1 = computePayloadSha1(payload);
    const prev = this.hashes[key];
    return { changed: prev !== sha1, sha1 };
  }

  commit(key: string, sha1: string): void {
    if (this.hashes[key] === sha1) return;
    this.hashes[key] = sha1;
    this.persistToDisk();
  }

  getHash(key: string): string | null {
    return this.hashes[key] ?? null;
  }

  reset(key?: string): void {
    if (key) {
      delete this.hashes[key];
    } else {
      this.hashes = {};
    }
    this.persistToDisk();
  }
}
