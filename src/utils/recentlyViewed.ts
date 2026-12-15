export interface RecentlyViewedItem {
  id: string;
  type: 'job' | 'current_affair' | 'video' | 'ai_topic' | 'subject' | 'module';
  titleEn: string;
  titleHi: string;
  href: string;
  badge?: string;
  viewedAt: string;
}

const STORAGE_KEY = 'nexgenera_recently_viewed_v1';
const MAX_ITEMS = 8;

export function readRecentlyViewed(): RecentlyViewedItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.href === 'string' && typeof item.titleEn === 'string')
      .slice(0, MAX_ITEMS);
  } catch {
    return [];
  }
}

export function recordRecentlyViewed(item: Omit<RecentlyViewedItem, 'viewedAt'>): void {
  if (typeof window === 'undefined') return;
  try {
    const prev = readRecentlyViewed();
    const next: RecentlyViewedItem[] = [
      { ...item, viewedAt: new Date().toISOString() },
      ...prev.filter((p) => p.href !== item.href),
    ].slice(0, MAX_ITEMS);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues safely
  }
}
