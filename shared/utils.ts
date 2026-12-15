import type { JobAiUpdate } from './types';

export const MAX_JOB_AI_UPDATES = 5;
export const AUDIT_RETENTION_DAYS = 30;

const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:']);

/**
 * Validates and normalizes external URLs. Blocks javascript:, data:, vbscript:, etc.
 */
export function sanitizeUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (!SAFE_URL_PROTOCOLS.has(parsed.protocol)) {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export function isValidExternalUrl(raw: unknown): boolean {
  return sanitizeUrl(raw).length > 0;
}

/**
 * Strips control chars & HTML angle brackets for safe plain-text storage.
 */
export function sanitizeText(raw: unknown, maxLen = 500): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .trim();
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen).trim() : cleaned;
}

export function sanitizeStringArray(raw: unknown, maxItems = 20, maxItemLen = 300): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    const s = sanitizeText(item, maxItemLen);
    if (s) out.push(s);
    if (out.length >= maxItems) break;
  }
  return out;
}

/**
 * Generates clean, SEO-friendly URL slugs supporting English & Devanagari inputs.
 */
export function generateSlug(title: string, suffix?: string): string {
  const base = (title || 'entry')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);

  const cleanBase = base || 'post';
  if (!suffix) return cleanBase;
  const cleanSuffix = suffix
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 16);
  return cleanSuffix ? `${cleanBase}-${cleanSuffix}` : cleanBase;
}

/**
 * Normalizes strings for deduplication comparisons.
 */
export function normalizeForDedup(value: string): string {
  return (value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Safe Date Parser & Formatter:
 * Handles YYYY-MM-DD, ISO timestamps, "TBD", "Soon", "Notification अनुसार", etc.
 * NEVER returns "Invalid Date".
 */
export function parseSafeDate(raw: string | undefined | null): Date | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const nonDateLabels = /^(tbd|soon|upcoming|notify|notified|available|as per|notification|नोटिफिकेशन|जल्द|शीघ्र|घोषित)/i;
  if (nonDateLabels.test(trimmed)) return null;

  // Prefer strict YYYY-MM-DD to avoid timezone drift
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (ymd) {
    const year = Number(ymd[1]);
    const month = Number(ymd[2]);
    const day = Number(ymd[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const d = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    if (d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day) {
      return d;
    }
    return null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

export function formatSafeDate(
  raw: string | undefined | null,
  lang: 'mix' | 'en' | 'hi' = 'en',
  fallback?: string
): string {
  const isHi = lang === 'hi' || lang === 'mix';
  const defaultFallback = fallback ?? (isHi ? 'नोटिफिकेशन अनुसार' : 'As per Notification');
  if (!raw || typeof raw !== 'string' || !raw.trim()) return defaultFallback;
  const trimmed = raw.trim();
  const parsed = parseSafeDate(trimmed);
  if (!parsed) {
    // Return human-readable non-date text (like "TBD", "Soon", "Notification अनुसार") safely
    return trimmed;
  }
  try {
    return new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    }).format(parsed);
  } catch {
    return trimmed;
  }
}

export interface DeadlineInfo {
  daysLeft: number | null;
  urgency: 'expired' | 'today' | 'soon' | 'active' | 'unknown';
  labelEn: string;
  labelHi: string;
}

export function getDeadlineInfo(lastDate: string | undefined | null, now = new Date()): DeadlineInfo {
  const parsed = parseSafeDate(lastDate);
  if (!parsed) {
    const text = (lastDate || '').trim();
    return {
      daysLeft: null,
      urgency: 'unknown',
      labelEn: text || 'Date Soon',
      labelHi: text || 'तिथि शीघ्र',
    };
  }

  // Compare IST calendar dates
  const istNowStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
  const targetStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(parsed);
  const nowDay = new Date(`${istNowStr}T00:00:00Z`).getTime();
  const targetDay = new Date(`${targetStr}T00:00:00Z`).getTime();
  const daysLeft = Math.round((targetDay - nowDay) / (24 * 60 * 60 * 1000));

  if (daysLeft < 0) {
    return { daysLeft, urgency: 'expired', labelEn: 'Closed', labelHi: 'अंतिम तिथि समाप्त' };
  }
  if (daysLeft === 0) {
    return { daysLeft: 0, urgency: 'today', labelEn: 'Last Day Today', labelHi: 'आज अंतिम तिथि' };
  }
  if (daysLeft <= 3) {
    return {
      daysLeft,
      urgency: 'soon',
      labelEn: `Closing in ${daysLeft}d`,
      labelHi: `${daysLeft} दिन शेष`,
    };
  }
  if (daysLeft <= 7) {
    return {
      daysLeft,
      urgency: 'active',
      labelEn: `${daysLeft} days left`,
      labelHi: `${daysLeft} दिन शेष`,
    };
  }
  return {
    daysLeft,
    urgency: 'active',
    labelEn: formatSafeDate(lastDate, 'en'),
    labelHi: formatSafeDate(lastDate, 'hi'),
  };
}

/**
 * Extracts normalized YouTube / Vimeo video ID and thumbnail.
 */
export function parseVideoUrl(rawUrl: string): {
  provider: 'youtube' | 'vimeo' | 'direct';
  videoId: string;
  thumbnailUrl: string;
  embedUrl: string;
} {
  const safe = sanitizeUrl(rawUrl);
  if (!safe) {
    return { provider: 'direct', videoId: '', thumbnailUrl: '', embedUrl: '' };
  }
  try {
    const u = new URL(safe);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\/+/, '').split('/')[0] || '';
      if (/^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return {
          provider: 'youtube',
          videoId: id,
          thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
          embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`,
        };
      }
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      let id = u.searchParams.get('v') || '';
      if (!id) {
        const match = /\/(?:embed|shorts|live|v)\/([a-zA-Z0-9_-]{6,20})/.exec(u.pathname);
        if (match) id = match[1];
      }
      if (/^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return {
          provider: 'youtube',
          videoId: id,
          thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
          embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`,
        };
      }
    }

    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const match = /\/(?:video\/)?(\d{5,15})/.exec(u.pathname);
      if (match) {
        return {
          provider: 'vimeo',
          videoId: match[1],
          thumbnailUrl: '',
          embedUrl: `https://player.vimeo.com/video/${match[1]}?dnt=1`,
        };
      }
    }

    return {
      provider: 'direct',
      videoId: generateSlug(u.hostname + u.pathname).slice(0, 40),
      thumbnailUrl: '',
      embedUrl: safe,
    };
  } catch {
    return { provider: 'direct', videoId: '', thumbnailUrl: '', embedUrl: '' };
  }
}

/**
 * Caps Job AI Updates strictly to the latest 5 updates (newest first).
 */
export function capJobAiUpdates(updates: JobAiUpdate[]): JobAiUpdate[] {
  const deduped = new Map<string, JobAiUpdate>();
  for (const u of updates) {
    const key = u.id || `${u.date}:${normalizeForDedup(u.titleEn)}`;
    deduped.set(key, u);
  }
  return Array.from(deduped.values())
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, MAX_JOB_AI_UPDATES);
}

/**
 * Gemini / Bare-Google Normalizer (enforced on BOTH server and client):
 * Never displays bare "Google", "Google AI", or "google-mcp/..." as the AI model name.
 * Preserves user-locked custom labels (e.g. "Vibe", "Claude", "ChatGPT", "Grok").
 */
export function normalizeAiModelName(rawModel: string | undefined | null, lockedCustomLabel?: string | null): string {
  if (lockedCustomLabel && lockedCustomLabel.trim()) {
    const cleanLocked = sanitizeText(lockedCustomLabel, 60);
    if (!isBareGoogleLabel(cleanLocked)) {
      return cleanLocked;
    }
  }

  const candidate = sanitizeText(rawModel || '', 80);
  if (!candidate) return 'Connected AI';

  if (isBareGoogleLabel(candidate)) {
    return 'Gemini AI';
  }

  // Upgrade google-mcp / gemini-cli style strings to clean Gemini label
  if (/^google[-_\s]?(mcp|ai|client|agent)/i.test(candidate)) {
    return 'Gemini 2.5 Pro';
  }

  return candidate;
}

export function isBareGoogleLabel(label: string): boolean {
  const normalized = label.trim().toLowerCase();
  return (
    normalized === 'google' ||
    normalized === 'google ai' ||
    normalized === 'google-ai' ||
    normalized === 'google llm' ||
    /^google[-_\s]?mcp(\/.*)?$/.test(normalized)
  );
}

/**
 * Returns IST YYYY-MM-DD string and human countdown to next Firestore PT-midnight reset (1:30 PM IST).
 */
export function getIstDateAndResetCountdown(now = new Date()): {
  dateIst: string;
  countdownText: string;
  nextResetIso: string;
} {
  const dateIst = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
  // Firestore daily quotas reset at 00:00 Pacific Time (~08:00 UTC in winter / 07:00 UTC in DST => 13:30 IST standard)
  // Compute next 08:00 UTC (13:30 IST) boundary deterministically.
  const nextReset = new Date(now.getTime());
  nextReset.setUTCHours(8, 0, 0, 0);
  if (nextReset.getTime() <= now.getTime()) {
    nextReset.setUTCDate(nextReset.getUTCDate() + 1);
  }
  const diffMs = Math.max(0, nextReset.getTime() - now.getTime());
  const hrs = Math.floor(diffMs / (60 * 60 * 1000));
  const mins = Math.floor((diffMs % (60 * 60 * 1000)) / (60 * 1000));
  return {
    dateIst,
    countdownText: `${hrs}h ${mins}m (1:30 PM IST)`,
    nextResetIso: nextReset.toISOString(),
  };
}

/**
 * Monotonic Timestamp + Tombstone Conflict Resolver:
 * Guarantees unpublished or deleted entries NEVER resurrect from stale snapshots.
 */
export interface VersionedRecord {
  id: string;
  status: 'draft' | 'published' | 'archived' | 'deleted';
  updatedAt: string;
  publishedAt?: string;
  unpublishedAt?: string;
  deletedAt?: string;
}

export function resolveMonotonicConflict<T extends VersionedRecord>(local: T, incoming: T): T {
  const localDel = local.deletedAt ? Date.parse(local.deletedAt) : 0;
  const incomingDel = incoming.deletedAt ? Date.parse(incoming.deletedAt) : 0;
  const localPub = local.publishedAt ? Date.parse(local.publishedAt) : 0;
  const incomingPub = incoming.publishedAt ? Date.parse(incoming.publishedAt) : 0;
  const localUnpub = local.unpublishedAt ? Date.parse(local.unpublishedAt) : 0;
  const incomingUnpub = incoming.unpublishedAt ? Date.parse(incoming.unpublishedAt) : 0;

  const maxDel = Math.max(localDel, incomingDel);
  const maxPub = Math.max(localPub, incomingPub);
  const maxUnpub = Math.max(localUnpub, incomingUnpub);

  // Rule 1: A newer delete tombstone ALWAYS wins over older edits/publishes
  if (maxDel > 0 && maxDel >= maxPub && maxDel >= maxUnpub) {
    const winner = localDel >= incomingDel ? local : incoming;
    return { ...winner, status: 'deleted' };
  }

  // Rule 2: A newer unpublish/archive timestamp wins over an older publish timestamp
  if (maxUnpub > 0 && maxUnpub > maxPub) {
    const winner = localUnpub >= incomingUnpub ? local : incoming;
    return {
      ...winner,
      status: winner.status === 'published' ? 'archived' : winner.status,
    };
  }

  // Rule 3: Otherwise latest updatedAt wins
  const localUpd = Date.parse(local.updatedAt) || 0;
  const incomingUpd = Date.parse(incoming.updatedAt) || 0;
  return incomingUpd >= localUpd ? incoming : local;
}
