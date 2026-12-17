import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { PublicLiveStatusPayload, SavedBookmark } from '../../shared/types';
import { testFirestoreConnection } from '../lib/firebase';

export type Language = 'mix' | 'hi' | 'en';
export type ThemeMode = 'light' | 'dark' | 'system';
export type LegalModalType = 'privacy' | 'terms' | null;

/** Returns true for Hindi-dominant reading modes ('mix' friendly Hinglish-Devanagari or pure 'hi'). */
export function isHindiLike(lang: Language): boolean {
  return lang === 'hi' || lang === 'mix';
}

export interface ShareTarget {
  title: string;
  url: string;
}

interface ToastItem {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'error';
}

interface AppContextValue {
  pathname: string;
  searchParams: URLSearchParams;
  navigate: (to: string) => void;
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  cycleTheme: () => void;
  bookmarks: SavedBookmark[];
  isBookmarked: (type: SavedBookmark['type'], id: string) => boolean;
  toggleBookmark: (item: Omit<SavedBookmark, 'savedAt'>) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  changelogOpen: boolean;
  setChangelogOpen: (open: boolean) => void;
  savedDrawerOpen: boolean;
  setSavedDrawerOpen: (open: boolean) => void;
  legalModal: LegalModalType;
  setLegalModal: (type: LegalModalType) => void;
  shareTarget: ShareTarget | null;
  closeShareMenu: () => void;
  swUpdateAvailable: boolean;
  applySwUpdate: () => void;
  showToast: (message: string, tone?: ToastItem['tone']) => void;
  shareItem: (title: string, url: string) => Promise<void>;
  publicLiveStatus: PublicLiveStatusPayload | null;
  liveDataVersion: number;
  pendingLiveUpdatesCount: number;
  applyPendingLiveUpdates: () => void;
  dismissPendingLiveUpdates: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const BOOKMARKS_KEY = 'nexgen_saved_bookmarks_v1';
const LANG_KEY = 'nexgen_lang_v2';
const THEME_KEY = 'nexgen_theme';

function loadInitialBookmarks(): SavedBookmark[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [locationState, setLocationState] = useState(() => ({
    pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
    search: typeof window !== 'undefined' ? window.location.search : '',
  }));

  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'mix' || saved === 'hi' || saved === 'en') return saved;
      return 'mix';
    } catch {
      return 'mix';
    }
  });

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
    } catch {
      return 'system';
    }
  });

  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>(loadInitialBookmarks);
  const [searchOpen, setSearchOpen] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<LegalModalType>(null);
  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);
  const [swUpdateAvailable, setSwUpdateAvailable] = useState(false);
  const waitingWorkerRef = useRef<ServiceWorker | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [publicLiveStatus, setPublicLiveStatus] = useState<PublicLiveStatusPayload | null>(null);
  const [liveDataVersion, setLiveDataVersion] = useState(0);
  const [pendingLiveUpdatesCount, setPendingLiveUpdatesCount] = useState(0);
  const liveEsRef = useRef<EventSource | null>(null);
  const lastContentRevisionRef = useRef<number | null>(null);
  const lastUpdatedSigRef = useRef<string | null>(null);

  // Single shared Public Live Status + SSE stream (v3.0 Silent Background Sync: NEVER wipes user screen or resets scroll!)
  useEffect(() => {
    let active = true;

    const applyLiveStatus = (incoming: PublicLiveStatusPayload | null) => {
      if (!active || !incoming) return;
      setPublicLiveStatus(incoming);
      const rev = typeof incoming.contentRevision === 'number' ? incoming.contentRevision : null;
      const sig = incoming.portalLastUpdatedAt || null;
      const prevRev = lastContentRevisionRef.current;
      const prevSig = lastUpdatedSigRef.current;

      const revisionChanged = prevRev !== null && rev !== null && rev > prevRev;
      const sigChanged = prevSig !== null && sig !== null && sig !== prevSig;

      if (rev !== null) lastContentRevisionRef.current = rev;
      if (sig !== null) lastUpdatedSigRef.current = sig;

      if (revisionChanged || sigChanged) {
        // Silent background notification: increment pending badge instead of force-refreshing & blanking active reading screen
        const delta = revisionChanged && prevRev !== null && rev !== null ? Math.max(1, rev - prevRev) : 1;
        setPendingLiveUpdatesCount((count) => Math.min(99, count + delta));
      }
    };

    const loadInitial = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      fetch('/api/public/live-status', { cache: 'no-cache', headers: { Accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: PublicLiveStatusPayload | null) => {
          applyLiveStatus(data);
        })
        .catch(() => undefined);
    };

    const connectSse = () => {
      if (document.hidden || !active || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
      if (liveEsRef.current) {
        liveEsRef.current.close();
        liveEsRef.current = null;
      }
      try {
        const es = new EventSource('/api/public/live-events');
        liveEsRef.current = es;
        es.addEventListener('live_status', (ev) => {
          try {
            const parsed = JSON.parse((ev as MessageEvent).data) as PublicLiveStatusPayload;
            applyLiveStatus(parsed);
          } catch {
            // ignore malformed event
          }
        });
      } catch {
        // EventSource optional
      }
    };

    loadInitial();
    connectSse();

    const onVisibility = () => {
      if (document.hidden) {
        liveEsRef.current?.close();
        liveEsRef.current = null;
      } else {
        loadInitial();
        connectSse();
      }
    };
    const onOnline = () => {
      loadInitial();
      connectSse();
    };
    const onOffline = () => {
      liveEsRef.current?.close();
      liveEsRef.current = null;
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      liveEsRef.current?.close();
      liveEsRef.current = null;
    };
  }, []);

  const showToast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  // Apply theme to <html> reliably with system media query sync + Android APK bridge + meta theme-color sync
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const isDark = theme === 'dark' || (theme === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', isDark);

      // Dynamically update <meta name="theme-color"> for mobile browsers & PWA
      const targetColor = isDark ? '#0B1120' : '#FFFFFF';
      const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
      metas.forEach((m) => {
        if (!m.getAttribute('media')) {
          m.setAttribute('content', targetColor);
        }
      });

      // Synchronize native Android status bar, navigation bar, and icon colors via AndroidBridge
      if (
        typeof window !== 'undefined' &&
        (window as unknown as { AndroidBridge?: { onThemeChanged?: (d: boolean) => void } }).AndroidBridge &&
        typeof (window as unknown as { AndroidBridge?: { onThemeChanged?: (d: boolean) => void } }).AndroidBridge?.onThemeChanged === 'function'
      ) {
        try {
          (window as unknown as { AndroidBridge: { onThemeChanged: (d: boolean) => void } }).AndroidBridge.onThemeChanged(isDark);
        } catch {
          // ignore bridge error
        }
      }
    };
    apply();
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);

  // Register Service Worker with update detection & verify Firestore client connectivity once on boot
  useEffect(() => {
    void testFirestoreConnection();
    if (!('serviceWorker' in navigator)) return;

    let reloading = false;
    const onControllerChange = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    let active = true;
    let swReg: ServiceWorkerRegistration | null = null;
    let lastSwCheckAt = 0;

    const triggerSafeAutoActivate = (worker: ServiceWorker | null) => {
      if (!worker) return;
      waitingWorkerRef.current = worker;
      // v3.0: Never surprise-reload while user is reading; show the non-blocking update chip instead
      setSwUpdateAvailable(true);
    };

    const checkSwUpdate = () => {
      if (!swReg || document.hidden || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
      const now = Date.now();
      if (now - lastSwCheckAt < 60_000) return;
      lastSwCheckAt = now;
      swReg.update().catch(() => undefined);
    };

    const onVisibilityForSw = () => {
      if (!document.hidden) checkSwUpdate();
    };
    document.addEventListener('visibilitychange', onVisibilityForSw);

    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        if (!active) return;
        swReg = reg;
        lastSwCheckAt = Date.now();
        reg.update().catch(() => undefined);

        if (reg.waiting) {
          triggerSafeAutoActivate(reg.waiting);
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              triggerSafeAutoActivate(installing);
            }
          });
        });
      })
      .catch(() => {
        // SW optional in restricted preview contexts
      });

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibilityForSw);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  // Offline -> Online automatic silent background sync notification
  useEffect(() => {
    let wasOffline = typeof navigator !== 'undefined' ? !navigator.onLine : false;
    const onOffline = () => {
      wasOffline = true;
    };
    const onOnline = () => {
      if (wasOffline) {
        wasOffline = false;
        showToast(
          lang === 'hi'
            ? 'इंटरनेट वापस आ गया — ताज़ा सामग्री बैकग्राउंड में सिंक हो गई'
            : 'Back online — latest portal feed synced',
          'success'
        );
      }
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [lang, showToast]);

  const applySwUpdate = useCallback(() => {
    const worker = waitingWorkerRef.current;
    if (worker) {
      worker.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  }, []);

  const applyPendingLiveUpdates = useCallback(() => {
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_API_CACHE' });
    }
    setPendingLiveUpdatesCount(0);
    setLiveDataVersion((v) => v + 1);
    showToast(
      lang === 'en' ? 'Latest updates loaded smoothly' : 'ताज़ा अपडेट बिना स्क्रॉल खोए लोड हो गए',
      'success'
    );
  }, [lang, showToast]);

  const dismissPendingLiveUpdates = useCallback(() => {
    setPendingLiveUpdatesCount(0);
  }, []);

  // Handle browser & Android hardware back button cleanly
  useEffect(() => {
    const onPopState = () => {
      setLocationState({
        pathname: window.location.pathname,
        search: window.location.search,
      });
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Global Cmd+K / Ctrl+K shortcut for instant search + Escape to close modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((open) => !open);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setChangelogOpen(false);
        setSavedDrawerOpen(false);
        setLegalModal(null);
        setShareTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navigate = useCallback((to: string) => {
    const url = new URL(to, window.location.origin);
    if (url.pathname === window.location.pathname && url.search === window.location.search) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.history.pushState({}, '', `${url.pathname}${url.search}`);
    setLocationState({ pathname: url.pathname, search: url.search });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const toggleLang = useCallback(() => {
    const order: Language[] = ['mix', 'hi', 'en'];
    const next = order[(order.indexOf(lang) + 1) % order.length];
    setLang(next);
  }, [lang, setLang]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
  }, []);

  const cycleTheme = useCallback(() => {
    const order: ThemeMode[] = ['light', 'dark', 'system'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setThemeState(next);
  }, [theme]);

  const isBookmarked = useCallback(
    (type: SavedBookmark['type'], id: string) => bookmarks.some((b) => b.type === type && b.id === id),
    [bookmarks]
  );

  const toggleBookmark = useCallback(
    (item: Omit<SavedBookmark, 'savedAt'>) => {
      setBookmarks((prev) => {
        const exists = prev.some((b) => b.type === item.type && b.id === item.id);
        const next = exists
          ? prev.filter((b) => !(b.type === item.type && b.id === item.id))
          : [{ ...item, savedAt: new Date().toISOString() }, ...prev].slice(0, 100);
        try {
          localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        showToast(
          exists
            ? lang === 'hi'
              ? 'सेव्ड सूची से हटाया गया'
              : 'Removed from Saved'
            : lang === 'hi'
              ? 'ऑफ़लाइन पढ़ने के लिए सेव किया गया'
              : 'Saved for Offline Reading',
          'success'
        );
        return next;
      });
    },
    [lang, showToast]
  );

  const shareItem = useCallback(async (title: string, pathOrUrl: string) => {
    const fullUrl = pathOrUrl.startsWith('http')
      ? pathOrUrl
      : `${window.location.origin}${pathOrUrl}`;
    setShareTarget({ title, url: fullUrl });
  }, []);

  const closeShareMenu = useCallback(() => {
    setShareTarget(null);
  }, []);

  const searchParams = useMemo(() => new URLSearchParams(locationState.search), [locationState.search]);

  const value = useMemo<AppContextValue>(
    () => ({
      pathname: locationState.pathname,
      searchParams,
      navigate,
      lang,
      setLang,
      toggleLang,
      theme,
      setTheme,
      cycleTheme,
      bookmarks,
      isBookmarked,
      toggleBookmark,
      searchOpen,
      setSearchOpen,
      changelogOpen,
      setChangelogOpen,
      savedDrawerOpen,
      setSavedDrawerOpen,
      legalModal,
      setLegalModal,
      shareTarget,
      closeShareMenu,
      swUpdateAvailable,
      applySwUpdate,
      showToast,
      shareItem,
      publicLiveStatus,
      liveDataVersion,
      pendingLiveUpdatesCount,
      applyPendingLiveUpdates,
      dismissPendingLiveUpdates,
    }),
    [
      locationState.pathname,
      searchParams,
      navigate,
      lang,
      setLang,
      toggleLang,
      theme,
      setTheme,
      cycleTheme,
      bookmarks,
      isBookmarked,
      toggleBookmark,
      searchOpen,
      changelogOpen,
      savedDrawerOpen,
      legalModal,
      shareTarget,
      closeShareMenu,
      swUpdateAvailable,
      applySwUpdate,
      showToast,
      shareItem,
      publicLiveStatus,
      liveDataVersion,
      pendingLiveUpdatesCount,
      applyPendingLiveUpdates,
      dismissPendingLiveUpdates,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {/* Accessible Toast Stack */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 right-4 z-50 flex flex-col gap-2 md:bottom-6"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-lg px-4 py-2.5 text-xs font-medium shadow-lg transition-all ${
              t.tone === 'error'
                ? 'bg-red-600 text-white'
                : t.tone === 'success'
                  ? 'bg-slate-900 text-white dark:bg-blue-600'
                  : 'bg-slate-800 text-white'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
