import type { Language } from '../context/AppContext';

const HISTORY_STORAGE_KEY = 'nexgen_related_history_v1';
const VISIT_SEED_STORAGE_KEY = 'nexgen_visit_seed_v1';
const MAX_VISITED_HISTORY = 25;
const MAX_SHOWN_HISTORY = 20;

export interface RelatedReadingItem {
  slug: string;
  href: string;
  titleEn: string;
  titleHi?: string;
  category?: string;
  dateLabel?: string;
}

interface RelatedHistoryState {
  visitedSlugs: string[];
  shownInlineSlugs: string[];
}

// In-memory fallback so pure Node unit tests & restricted storage contexts work reliably
let memoryHistory: RelatedHistoryState = {
  visitedSlugs: [],
  shownInlineSlugs: [],
};
let memoryVisitSeed: number | null = null;

function hasSessionStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined';
  } catch {
    return false;
  }
}

function readHistory(): RelatedHistoryState {
  if (!hasSessionStorage()) {
    return {
      visitedSlugs: [...memoryHistory.visitedSlugs],
      shownInlineSlugs: [...memoryHistory.shownInlineSlugs],
    };
  }
  try {
    const raw = window.sessionStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return { visitedSlugs: [], shownInlineSlugs: [] };
    const parsed = JSON.parse(raw) as Partial<RelatedHistoryState>;
    return {
      visitedSlugs: Array.isArray(parsed.visitedSlugs)
        ? parsed.visitedSlugs.filter((s): s is string => typeof s === 'string').slice(-MAX_VISITED_HISTORY)
        : [],
      shownInlineSlugs: Array.isArray(parsed.shownInlineSlugs)
        ? parsed.shownInlineSlugs.filter((s): s is string => typeof s === 'string').slice(-MAX_SHOWN_HISTORY)
        : [],
    };
  } catch {
    return { visitedSlugs: [], shownInlineSlugs: [] };
  }
}

function writeHistory(state: RelatedHistoryState): void {
  const normalized: RelatedHistoryState = {
    visitedSlugs: state.visitedSlugs.slice(-MAX_VISITED_HISTORY),
    shownInlineSlugs: state.shownInlineSlugs.slice(-MAX_SHOWN_HISTORY),
  };
  memoryHistory = normalized;
  if (!hasSessionStorage()) return;
  try {
    window.sessionStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore quota errors
  }
}

/** Clears session history (used primarily in unit tests). */
export function resetRelatedHistory(): void {
  memoryHistory = { visitedSlugs: [], shownInlineSlugs: [] };
  if (hasSessionStorage()) {
    try {
      window.sessionStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

/** Returns a session-incremented seed so Dashboard & related slots rotate naturally across visits. */
export function getSessionVisitSeed(): number {
  if (memoryVisitSeed !== null) return memoryVisitSeed;
  if (!hasSessionStorage()) {
    memoryVisitSeed = 1;
    return memoryVisitSeed;
  }
  try {
    const current = Number(window.sessionStorage.getItem(VISIT_SEED_STORAGE_KEY) || '0');
    const next = Number.isFinite(current) && current >= 0 ? current + 1 : 1;
    window.sessionStorage.setItem(VISIT_SEED_STORAGE_KEY, String(next));
    memoryVisitSeed = next;
    return next;
  } catch {
    memoryVisitSeed = 1;
    return 1;
  }
}

/** Deterministic string hash for slot rotation offsets. */
function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Rotate an array deterministically by an offset without mutating the input. */
export function rotateList<T>(items: T[], offset: number): T[] {
  if (items.length <= 1) return [...items];
  const shift = ((offset % items.length) + items.length) % items.length;
  if (shift === 0) return [...items];
  return [...items.slice(shift), ...items.slice(0, shift)];
}

/** Records that the user opened a specific slug so subsequent "ये भी पढ़ें" widgets never loop back to it. */
export function recordVisitedSlug(slug: string): void {
  const clean = slug.trim();
  if (!clean) return;
  const hist = readHistory();
  const nextVisited = [...hist.visitedSlugs.filter((s) => s !== clean), clean].slice(-MAX_VISITED_HISTORY);
  writeHistory({
    visitedSlugs: nextVisited,
    shownInlineSlugs: hist.shownInlineSlugs,
  });
}

/**
 * Smart Anti-Repeat "ये भी पढ़ें" selector.
 * Strictly excludes `currentSlug`, recently visited slugs (last 25), and previously shown inline slugs
 * so navigating A -> B -> C -> D always surfaces fresh, distinct content instead of looping 2-3 items.
 */
export function pickNonRepeatingRelated<T extends { slug: string }>(params: {
  candidates: T[];
  currentSlug: string;
  count: number;
  slotKey: string;
  markAsShown?: boolean;
  extraExcludeSlugs?: string[];
}): T[] {
  const {
    candidates,
    currentSlug,
    count,
    slotKey,
    markAsShown = false,
    extraExcludeSlugs = [],
  } = params;

  if (count <= 0 || candidates.length === 0) return [];

  // Deduplicate candidates by slug and strictly exclude currentSlug & explicit exclusions
  const hardExclude = new Set<string>([
    currentSlug.trim(),
    ...extraExcludeSlugs.map((s) => s.trim()).filter(Boolean),
  ]);

  const unique: T[] = [];
  const seenCandidate = new Set<string>();
  for (const item of candidates) {
    const slug = item.slug?.trim();
    if (!slug || hardExclude.has(slug) || seenCandidate.has(slug)) continue;
    seenCandidate.add(slug);
    unique.push(item);
  }
  if (unique.length === 0) return [];

  const hist = readHistory();
  const visitedSet = new Set(hist.visitedSlugs);
  const shownSet = new Set(hist.shownInlineSlugs);

  const seed = getSessionVisitSeed();
  const offset = hashString(`${currentSlug}:${slotKey}:${seed}`);

  // Tier 1: Brand new to the user in this session (never visited AND never shown inline)
  const tier1 = rotateList(
    unique.filter((item) => !visitedSet.has(item.slug) && !shownSet.has(item.slug)),
    offset
  );

  // Tier 2: Never visited yet, ordered oldest-shown first
  const tier2 = unique
    .filter((item) => !visitedSet.has(item.slug) && shownSet.has(item.slug))
    .sort((a, b) => hist.shownInlineSlugs.indexOf(a.slug) - hist.shownInlineSlugs.indexOf(b.slug));

  // Tier 3 (last resort only if entire catalog is tiny): oldest-visited first
  const tier3 = unique
    .filter((item) => visitedSet.has(item.slug))
    .sort((a, b) => hist.visitedSlugs.indexOf(a.slug) - hist.visitedSlugs.indexOf(b.slug));

  const picked = [...tier1, ...tier2, ...tier3].slice(0, count);

  if (markAsShown && picked.length > 0) {
    const pickedSlugs = picked.map((p) => p.slug);
    const nextShown = [
      ...hist.shownInlineSlugs.filter((s) => !pickedSlugs.includes(s)),
      ...pickedSlugs,
    ].slice(-MAX_SHOWN_HISTORY);
    writeHistory({
      visitedSlugs: hist.visitedSlugs,
      shownInlineSlugs: nextShown,
    });
  }

  return picked;
}

const LEAD_LABELS_HI = [
  'ये भी पढ़ें',
  'इसे भी देखें',
  'ज़रूरी अपडेट',
  'तैयारी के लिए इसे भी पढ़ें',
  'अभ्यर्थियों की पसंद',
];

const LEAD_LABELS_EN = [
  'Read Also',
  'Also Check',
  'Important Update',
  'Recommended for Prep',
  'Trending Now',
];

export function getRelatedLeadLabel(lang: Language, slotIndex = 0): string {
  const list = lang === 'en' ? LEAD_LABELS_EN : LEAD_LABELS_HI;
  return list[Math.abs(slotIndex) % list.length];
}
