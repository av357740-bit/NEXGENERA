const PUBLIC_CACHE_PREFIX = 'nx_pub_snap_v3:';
const PUBLIC_CACHE_INDEX_KEY = 'nx_pub_snap_index_v3';
const MAX_PUBLIC_CACHE_ENTRIES = 55;

const inFlightPublicRequests = new Map<string, Promise<unknown>>();

function readCacheIndex(): string[] {
  try {
    const raw = localStorage.getItem(PUBLIC_CACHE_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === 'string') : [];
  } catch {
    return [];
  }
}

function savePublicSnapshot(path: string, data: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    const payload = JSON.stringify({ ts: Date.now(), data });
    // Skip oversized payloads (> 450 KB) to keep localStorage snappy on mobile
    if (payload.length > 450_000) return;
    const storageKey = `${PUBLIC_CACHE_PREFIX}${path}`;
    localStorage.setItem(storageKey, payload);
    const index = readCacheIndex().filter((k) => k !== path);
    index.push(path);
    while (index.length > MAX_PUBLIC_CACHE_ENTRIES) {
      const oldest = index.shift();
      if (oldest) {
        try {
          localStorage.removeItem(`${PUBLIC_CACHE_PREFIX}${oldest}`);
        } catch {
          // ignore
        }
      }
    }
    localStorage.setItem(PUBLIC_CACHE_INDEX_KEY, JSON.stringify(index));
  } catch {
    // Quota exceeded or restricted storage — fail silently without affecting UX
  }
}

export function getCachedPublicJson<T>(path: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${PUBLIC_CACHE_PREFIX}${path}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts?: number; data?: T };
    return parsed && parsed.data !== undefined ? parsed.data : null;
  } catch {
    return null;
  }
}

export function clearPublicApiSnapshotCache(): void {
  if (typeof window === 'undefined') return;
  try {
    const index = readCacheIndex();
    for (const p of index) {
      localStorage.removeItem(`${PUBLIC_CACHE_PREFIX}${p}`);
    }
    localStorage.removeItem(PUBLIC_CACHE_INDEX_KEY);
  } catch {
    // ignore
  }
}

/**
 * Resilient public API fetcher with:
 * 1. In-flight request deduplication (prevents thundering herd across sibling components)
 * 2. LocalStorage snapshot persistence for instant offline/PWA resilience
 * 3. Stale-while-revalidate fallback on transient 5xx/network hiccups (ZERO blank screens!)
 */
export async function fetchPublicJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  if (!signal && inFlightPublicRequests.has(path)) {
    return inFlightPublicRequests.get(path) as Promise<T>;
  }

  const run = (async (): Promise<T> => {
    try {
      const res = await fetch(path, {
        cache: 'no-cache',
        headers: { Accept: 'application/json' },
        signal,
      });
      if (!res.ok) {
        throw new Error(`Request failed (${res.status})`);
      }
      const json = (await res.json()) as T;
      savePublicSnapshot(path, json);
      return json;
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        throw err;
      }
      const fallback = getCachedPublicJson<T>(path);
      if (fallback !== null) {
        return fallback;
      }
      throw err;
    }
  })();

  if (!signal) {
    inFlightPublicRequests.set(path, run);
    run.finally(() => {
      if (inFlightPublicRequests.get(path) === run) {
        inFlightPublicRequests.delete(path);
      }
    });
  }

  return run;
}

export async function fetchOwnerJson<T>(
  path: string,
  token: string | null,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}
