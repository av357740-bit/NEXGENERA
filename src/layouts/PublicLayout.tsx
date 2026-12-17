import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Briefcase,
  ChevronDown,
  Cpu,
  FileText,
  Home,
  Layers,
  Menu,
  Monitor,
  Moon,
  PlayCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { CA_SUB_NAV_TABS } from '../../shared/currentAffairs';
import { DEFAULT_EXAM_SUBJECTS, SUBJECT_SUB_NAV_TABS } from '../../shared/examPrep';
import { getSectorSubNavBoxes, JOB_SECTORS, parseJobSector } from '../../shared/jobCategories';
import type { DynamicModule, ExamSubject, SocialLinksConfig } from '../../shared/types';
import {
  APP_VERSION,
  BRAND_NAME,
  BRAND_SHORT_NAME,
  BRAND_TAGLINE_EN,
  BRAND_TAGLINE_HI,
} from '../../shared/version';
import { ChangelogModal } from '../components/ChangelogModal';
import { GlobalSearchModal } from '../components/GlobalSearchModal';
import { KeyboardShortcutsGuide } from '../components/KeyboardShortcutsGuide';
import { JobsHubBottomDirectory } from '../components/JobsHubBottomDirectory';
import { LegalModal } from '../components/LegalModal';
import { PublicLiveBanner } from '../components/LiveFloatingBanner';
import {
  OfflineIndicator,
  PWAFloatingBanner,
  PWAInstallButton,
  SWUpdateBanner,
} from '../components/PWAControls';
import { SavedDrawer } from '../components/SavedDrawer';
import { ShareModal } from '../components/ShareModal';
import { isHindiLike, useApp } from '../context/AppContext';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { fetchPublicJson } from '../lib/api';

interface ModulesListResponse {
  modules: Array<DynamicModule & { entryCount: number }>;
  socialLinks?: SocialLinksConfig;
}

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    pathname,
    searchParams,
    navigate,
    lang,
    setLang,
    toggleLang,
    theme,
    cycleTheme,
    bookmarks,
    setSearchOpen,
    setChangelogOpen,
    setSavedDrawerOpen,
    setLegalModal,
    liveDataVersion,
    pendingLiveUpdatesCount,
    applyPendingLiveUpdates,
    dismissPendingLiveUpdates,
  } = useApp();

  const isOnline = useOnlineStatus();
  const isHi = isHindiLike(lang);
  const [modules, setModules] = useState<Array<DynamicModule & { entryCount: number }>>([]);
  const [examSubjects, setExamSubjects] = useState<Array<Pick<ExamSubject, 'slug' | 'nameEn' | 'nameHi' | 'isCurrentAffairs'>>>(
    DEFAULT_EXAM_SUBJECTS.map((s) => ({
      slug: s.slug,
      nameEn: s.nameEn,
      nameHi: s.nameHi,
      isCurrentAffairs: s.slug === 'current-affairs',
    }))
  );
  const [socialLinks, setSocialLinks] = useState<SocialLinksConfig | undefined>(undefined);
  const [modulesMenuOpen, setModulesMenuOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const modulesMenuRef = useRef<HTMLDivElement | null>(null);
  const subNavRailRef = useRef<HTMLDivElement | null>(null);
  const caSubNavRailRef = useRef<HTMLDivElement | null>(null);
  const subjectRailRef = useRef<HTMLDivElement | null>(null);
  const [shortcutsGuideOpen, setShortcutsGuideOpen] = useState(false);

  // Plan Phase 6: 20+ desktop keyboard shortcuts (auto-disabled while typing)
  useKeyboardShortcuts({
    navigate,
    toggleLang,
    cycleTheme,
    openSearch: () => setSearchOpen(true),
    openShortcutsGuide: () => setShortcutsGuideOpen(true),
    closeTopLayer: () => {
      setShortcutsGuideOpen(false);
      setModulesMenuOpen(false);
      setMobileMoreOpen(false);
      setSearchOpen(false);
    },
    saveCurrentPage: () => {
      const saveBtn = document.querySelector<HTMLButtonElement>('[data-shortcut-save="true"]');
      if (saveBtn) saveBtn.click();
    },
  });

  // Fetch active dynamic modules & configurable socialLinks for Desktop dropdown, Mobile drawer & Unified Footer
  useEffect(() => {
    const controller = new AbortController();
    fetchPublicJson<ModulesListResponse>('/api/public/modules', controller.signal)
      .then((res) => {
        if (Array.isArray(res?.modules)) setModules(res.modules);
        if (res?.socialLinks) setSocialLinks(res.socialLinks);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [pathname, liveDataVersion]);

  // Fetch dynamic Exam Prep subjects so AI-added subjects appear immediately in Tier 1 header
  useEffect(() => {
    const controller = new AbortController();
    fetchPublicJson<{ subjects: ExamSubject[] }>('/api/public/exam-prep/subjects', controller.signal)
      .then((res) => {
        if (Array.isArray(res?.subjects) && res.subjects.length > 0) {
          setExamSubjects(res.subjects);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [pathname, liveDataVersion]);

  // Close Desktop Modules dropdown on outside click
  useEffect(() => {
    if (!modulesMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (modulesMenuRef.current && !modulesMenuRef.current.contains(e.target as Node)) {
        setModulesMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [modulesMenuOpen]);

  // Secret 8-tap trigger on subtle footer version text (zero admin UI visible to public!)
  const tapState = useRef<{ count: number; lastTap: number }>({ count: 0, lastTap: 0 });
  const handleVersionTap = () => {
    const now = Date.now();
    if (now - tapState.current.lastTap > 4500) {
      tapState.current = { count: 1, lastTap: now };
      return;
    }
    tapState.current.count += 1;
    tapState.current.lastTap = now;
    if (tapState.current.count >= 8) {
      tapState.current = { count: 0, lastTap: 0 };
      navigate('/owner');
    }
  };

  const isJobsRoute = pathname.startsWith('/jobs');
  const currentJobSector = parseJobSector(searchParams.get('sector'));
  const currentJobType = searchParams.get('type') || '';
  const subNavBoxes = getSectorSubNavBoxes(currentJobSector);

  const isExamPrepRoute =
    pathname.startsWith('/exam-prep') ||
    pathname.startsWith('/current-affairs') ||
    pathname.startsWith('/subjects');
  const rawExamView = (searchParams.get('view') || '').trim().toLowerCase();
  const hasExplicitSubject = Boolean(searchParams.get('subject'));
  const hasExplicitTab = Boolean(searchParams.get('tab'));
  const isExamPrepGlobalView =
    pathname === '/exam-prep' &&
    (rawExamView === 'home' ||
      rawExamView === 'class_notes' ||
      rawExamView === 'quiz' ||
      rawExamView === 'mock_test' ||
      rawExamView === 'download' ||
      (!hasExplicitSubject && !hasExplicitTab && !rawExamView));
  const activeGlobalExamView: 'home' | 'class_notes' | 'quiz' | 'mock_test' | 'download' | null = isExamPrepGlobalView
    ? rawExamView === 'class_notes' ||
      rawExamView === 'quiz' ||
      rawExamView === 'mock_test' ||
      rawExamView === 'download'
      ? rawExamView
      : 'home'
    : null;
  const currentSubjectSlug = activeGlobalExamView
    ? ''
    : (searchParams.get('subject') || 'current-affairs').trim().toLowerCase();
  const isCurrentAffairsSubject = !activeGlobalExamView && currentSubjectSlug === 'current-affairs';
  const currentCaTab =
    searchParams.get('tab') ||
    (pathname.includes('/date/')
      ? 'daily'
      : pathname.includes('/compilation/')
        ? 'weekly'
        : 'home');

  // Auto-center active Jobs sub-nav tab on mobile/tablet horizontal rail
  useEffect(() => {
    if (!isJobsRoute || !subNavRailRef.current) return;
    const activeEl = subNavRailRef.current.querySelector<HTMLElement>('[aria-current="page"]');
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [isJobsRoute, pathname, currentJobSector, currentJobType]);

  // Auto-center active Exam Prep sub-nav tab on mobile/tablet horizontal rail
  useEffect(() => {
    if (!isExamPrepRoute || !caSubNavRailRef.current) return;
    const activeEl = caSubNavRailRef.current.querySelector<HTMLElement>('[aria-current="page"]');
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [isExamPrepRoute, pathname, currentSubjectSlug, currentCaTab]);

  // Clean Primary Top Navbar: Dashboard, Jobs, Exam Prep, AI Hub, Videos (+ Modules dropdown)
  // NOTE: Every main tab label stays English in Hindi mode too.
  const desktopNavItems = [
    {
      to: '/',
      labelEn: 'Dashboard',
      labelHi: 'डैशबोर्ड',
      match: () => pathname === '/',
    },
    {
      to: '/jobs',
      labelEn: 'Jobs',
      labelHi: 'नौकरियाँ',
      match: () => pathname.startsWith('/jobs'),
    },
    {
      to: '/exam-prep',
      labelEn: 'Exam Prep',
      labelHi: 'एग्ज़ाम प्रेप',
      match: () =>
        pathname.startsWith('/exam-prep') ||
        pathname.startsWith('/current-affairs') ||
        pathname.startsWith('/subjects'),
    },
    {
      to: '/ai-hub',
      labelEn: 'AI Hub',
      labelHi: 'AI हब',
      match: () => pathname.startsWith('/ai-hub'),
    },
    {
      to: '/videos',
      labelEn: 'Videos',
      labelHi: 'वीडियो',
      match: () => pathname.startsWith('/videos'),
    },
  ];

  // Mobile Bottom Nav (5 slots: Dashboard, Jobs, Exam Prep, AI Hub, More — Videos cleanly accessible in More & Dashboard)
  const mobileTabs = [
    { to: '/', labelEn: 'Dashboard', labelHi: 'डैशबोर्ड', icon: Home, match: (p: string) => p === '/' },
    { to: '/jobs', labelEn: 'Jobs', labelHi: 'नौकरियाँ', icon: Briefcase, match: (p: string) => p.startsWith('/jobs') },
    {
      to: '/exam-prep',
      labelEn: 'Exam Prep',
      labelHi: 'एग्ज़ाम प्रेप',
      icon: FileText,
      match: (p: string) =>
        p.startsWith('/exam-prep') || p.startsWith('/current-affairs') || p.startsWith('/subjects'),
    },
    { to: '/ai-hub', labelEn: 'AI Hub', labelHi: 'AI हब', icon: Cpu, match: (p: string) => p.startsWith('/ai-hub') },
  ];

  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      {/* ==================== DESKTOP / PC TOP BAR (>=768px — covers 980px Desktop Mode & 1440px PC) ==================== */}
      <header className="sticky top-0 z-30 hidden border-b border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-[#0B1120]/95 md:block">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-3 px-4 lg:gap-5 lg:px-6">
          {/* Zone 1: Full Brand Lockup (NX Icon + NextGenEra AI Cyber + Luminous Divider + Tagline) */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            aria-label={`${BRAND_NAME} — ${BRAND_TAGLINE_EN}`}
            className="group inline-flex items-center gap-2.5 shrink-0"
          >
            <img
              src="/nx-icon.png"
              alt=""
              className="h-10 w-10 rounded-xl border border-[#007DA8]/35 object-cover shadow-xs transition-transform group-hover:scale-[1.03] dark:border-[#01E8FC]/45"
            />
            <span className="flex flex-col leading-none">
              <span className="font-display text-[16px] font-extrabold tracking-tight text-[#00122E] dark:text-white xl:text-[19px] whitespace-nowrap">
                NextGenEra{' '}
                <span className="bg-gradient-to-r from-[#00C6FF] via-[#02AFCD] to-[#0059D6] bg-clip-text text-transparent dark:from-[#01E8FC] dark:via-[#22D3EE] dark:to-[#3B82F6]">
                  AI
                </span>{' '}
                Cyber
              </span>
              <span className="brand-divider-glow my-1 h-[2px] w-full rounded-full" aria-hidden="true" />
              <span className="max-w-[180px] truncate text-[9.5px] font-semibold tracking-tight text-slate-600 dark:text-slate-300 xl:max-w-none xl:text-[10.5px] whitespace-nowrap">
                {BRAND_TAGLINE_EN}
              </span>
            </span>
          </a>

          {/* Zone 2: Single-line Authoritative Navigation + Dynamic Modules Dropdown */}
          <nav aria-label="Primary Navigation" className="flex items-center gap-2.5 lg:gap-3.5 xl:gap-5">
            {desktopNavItems.map((item) => {
              const active = item.match();
              return (
                <a
                  key={item.to}
                  href={item.to}
                  aria-current={active ? 'page' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(item.to);
                  }}
                  className={`relative py-5 text-xs font-semibold transition-colors lg:text-[13px] whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-[#007DA8] dark:text-[#01E8FC]'
                      : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {/* Main navigation tabs are ALWAYS English, even in Hindi mode */}
                  <span>{item.labelEn}</span>
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#007DA8] dark:bg-[#01E8FC]" />
                  )}
                </a>
              );
            })}

            {modules.length > 0 && (
              <div ref={modulesMenuRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setModulesMenuOpen((open) => !open)}
                  aria-expanded={modulesMenuOpen}
                  aria-haspopup="menu"
                  className={`inline-flex items-center gap-1 py-5 text-xs font-semibold transition-colors lg:text-[13px] whitespace-nowrap shrink-0 ${
                    pathname.startsWith('/m/')
                      ? 'text-[#007DA8] dark:text-[#01E8FC]'
                      : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  <span>Modules</span>
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${modulesMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {modulesMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-1 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
                  >
                    {modules.map((mod) => (
                      <a
                        key={mod.key}
                        role="menuitem"
                        href={`/m/${mod.key}`}
                        onClick={(e) => {
                          e.preventDefault();
                          setModulesMenuOpen(false);
                          navigate(`/m/${mod.key}`);
                        }}
                        className="flex items-start justify-between gap-2 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                            {isHi ? mod.titleHi : mod.titleEn}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {isHi ? mod.descriptionHi : mod.descriptionEn}
                          </p>
                        </div>
                        <span className="font-mono-tabular shrink-0 text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                          {mod.entryCount}
                        </span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </nav>

          {/* Zone 3: Search, Saved Drawer, Language & Theme Controls */}
          <div className="flex items-center gap-1.5 xl:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={isHi ? 'पोर्टल खोजें' : 'Search portal'}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-900 xl:px-3 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700 whitespace-nowrap shrink-0"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{isHi ? 'खोजें' : 'Search'}</span>
              <kbd className="hidden xl:inline font-mono-tabular text-[10px] text-slate-400">⌘K</kbd>
            </button>

            <button
              type="button"
              onClick={() => setSavedDrawerOpen(true)}
              aria-label={isHi ? 'सेव्ड बुकमार्क्स खोलें' : 'Open Saved Bookmarks'}
              title={isHi ? 'सेव्ड बुकमार्क्स' : 'Saved Bookmarks'}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                pathname.startsWith('/saved')
                  ? 'border-[#007DA8] bg-cyan-50 text-[#007DA8] dark:border-[#01E8FC] dark:bg-cyan-950/50 dark:text-[#01E8FC]'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{isHi ? 'सेव्ड' : 'Saved'}</span>
              {bookmarks.length > 0 && (
                <span className="font-mono-tabular text-[11px] text-[#007DA8] dark:text-[#01E8FC]">
                  {bookmarks.length}
                </span>
              )}
            </button>

            <div
              role="group"
              aria-label="Language Mode (Mix, Hindi, English)"
              className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold dark:border-slate-800 dark:bg-slate-900 shrink-0"
            >
              {(
                [
                  { id: 'mix', label: 'Mix' },
                  { id: 'hi', label: 'हिंदी' },
                  { id: 'en', label: 'EN' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLang(opt.id)}
                  aria-pressed={lang === opt.id}
                  className={`h-7 rounded-md px-2 transition-colors whitespace-nowrap cursor-pointer ${
                    lang === opt.id
                      ? 'bg-[#007DA8] text-white shadow-2xs dark:bg-[#01E8FC] dark:text-slate-950'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={cycleTheme}
              aria-label={`Switch theme (current: ${theme})`}
              title={`Theme: ${theme}`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800 shrink-0"
            >
              <ThemeIcon className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setShortcutsGuideOpen(true)}
              aria-label={isHi ? 'कीबोर्ड शॉर्टकट्स (?)' : 'Keyboard Shortcuts (?)'}
              title={isHi ? 'कीबोर्ड शॉर्टकट्स (?)' : 'Keyboard Shortcuts (?)'}
              className="hidden xl:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 font-mono-tabular text-xs font-bold text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#007DA8] dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-[#01E8FC] shrink-0 cursor-pointer"
            >
              ?
            </button>
          </div>
        </div>
      </header>

      {/* ==================== MOBILE COMPACT TOP BAR (<768px, Full Crisp Brand Lockup) ==================== */}
      <header className="sticky top-0 z-30 flex min-h-[58px] items-center justify-between gap-2 border-b border-slate-200/90 bg-white/95 px-3 py-1.5 backdrop-blur-md pt-safe dark:border-slate-800 dark:bg-[#0B1120]/95 md:hidden">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigate('/');
          }}
          aria-label={`${BRAND_NAME} — ${BRAND_TAGLINE_EN}`}
          className="inline-flex min-w-0 flex-1 items-center gap-2"
        >
          <img
            src="/nx-icon.png"
            alt=""
            className="h-9 w-9 shrink-0 rounded-lg border border-[#007DA8]/35 object-cover shadow-2xs dark:border-[#01E8FC]/45"
          />
          <span className="flex min-w-0 flex-col leading-none">
            <span className="truncate font-display text-[14.5px] font-extrabold tracking-tight text-[#00122E] dark:text-white sm:text-base">
              NextGenEra{' '}
              <span className="bg-gradient-to-r from-[#00C6FF] via-[#02AFCD] to-[#0059D6] bg-clip-text text-transparent dark:from-[#01E8FC] dark:via-[#22D3EE] dark:to-[#3B82F6]">
                AI
              </span>{' '}
              Cyber
            </span>
            <span className="brand-divider-glow my-0.5 h-[1.5px] w-full rounded-full" aria-hidden="true" />
            <span className="truncate text-[9px] font-semibold tracking-normal text-slate-600 dark:text-slate-300 sm:text-[9.5px]">
              {BRAND_TAGLINE_EN}
            </span>
          </span>
        </a>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label={isHi ? 'खोजें' : 'Search'}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Search className="h-[18px] w-[18px]" />
          </button>

          <button
            type="button"
            onClick={toggleLang}
            aria-label="Switch language (Mix, Hindi, English)"
            className="flex h-10 min-w-[42px] items-center justify-center rounded-lg px-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            {lang === 'mix' ? 'Mix' : lang === 'hi' ? 'हिंदी' : 'EN'}
          </button>

          <button
            type="button"
            onClick={cycleTheme}
            aria-label={`Switch theme (${theme})`}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ThemeIcon className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* ==================== 2-TIER 3-SECTOR JOBS SUB-HEADER (PC & MOBILE, OPENS ON /jobs*) ==================== */}
      {isJobsRoute && (
        <div
          data-testid="jobs-subnav-2tier"
          className="jobs-subnav-enter border-b border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-[#0F172A]"
        >
          {/* Tier 1: Primary Job Sector Switcher (Govt Jobs | Private Jobs | Apprenticeship) */}
          <div className="border-b border-[#0E3A5C]/40 bg-[#00122E] text-white dark:border-slate-800">
            <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-2 px-2 py-1.5 sm:px-4 lg:px-6">
              <div
                role="tablist"
                aria-label="Job Sector Switcher"
                className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar pr-6 md:pr-0"
              >
                {JOB_SECTORS.map((sec) => {
                  const active = currentJobSector === sec.sector;
                  const targetUrl = sec.sector === 'govt' ? '/jobs' : `/jobs?sector=${sec.sector}`;
                  return (
                    <a
                      key={sec.sector}
                      role="tab"
                      aria-selected={active}
                      data-testid={`job-sector-tab-${sec.sector}`}
                      href={targetUrl}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(targetUrl);
                      }}
                      className={`inline-flex h-8 shrink-0 items-center rounded-lg px-3.5 text-xs font-extrabold tracking-tight transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#007DA8] text-white shadow-xs ring-1 ring-[#01E8FC]/50'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {sec.labelEn}
                    </a>
                  );
                })}
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[#00122E] to-transparent md:hidden"
              />
              <span className="hidden text-[11px] font-semibold text-cyan-300/90 lg:inline-block">
                {JOB_SECTORS.find((s) => s.sector === currentJobSector)?.descriptionEn}
              </span>
            </div>
          </div>

          {/* Tier 2: Dynamic Sector Category Rail */}
          <nav
            aria-label={isHi ? 'जॉब्स श्रेणी नेविगेशन' : 'Jobs Category Sub-Navigation'}
            className="relative bg-[#007DA8] text-white dark:bg-[#014F6E] md:bg-white md:text-slate-900 md:dark:bg-[#0F172A] md:dark:text-slate-100"
          >
            <div className="relative mx-auto flex max-w-7xl items-center px-1.5 sm:px-4 lg:px-6">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label={isHi ? 'जॉब्स खोजें' : 'Search Jobs Hub'}
                className="mr-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white hover:bg-white/15 md:text-slate-700 md:hover:bg-slate-100 md:hover:text-[#007DA8] md:dark:text-slate-200 md:dark:hover:bg-slate-800 md:dark:hover:text-[#01E8FC] cursor-pointer"
              >
                <Search className="h-4 w-4 stroke-[2.25]" />
              </button>

              <div
                ref={subNavRailRef}
                className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto no-scrollbar scroll-smooth pr-6 md:gap-1 md:pr-0"
              >
                <a
                  href={currentJobSector === 'govt' ? '/jobs' : `/jobs?sector=${currentJobSector}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(currentJobSector === 'govt' ? '/jobs' : `/jobs?sector=${currentJobSector}`);
                  }}
                  aria-current={pathname === '/jobs' && !currentJobType ? 'page' : undefined}
                  className={`relative inline-flex min-h-[42px] items-center px-3 text-[13px] whitespace-nowrap shrink-0 transition-colors ${
                    pathname === '/jobs' && !currentJobType
                      ? 'font-bold text-white md:text-[#007DA8] md:dark:text-[#01E8FC]'
                      : 'font-semibold text-white hover:bg-white/10 md:text-slate-800 md:hover:bg-transparent md:hover:text-[#007DA8] md:dark:text-slate-100 md:dark:hover:text-[#01E8FC]'
                  }`}
                >
                  <span>Home</span>
                  {pathname === '/jobs' && !currentJobType && (
                    <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-[#01E8FC] md:bg-[#007DA8] md:dark:bg-[#01E8FC]" />
                  )}
                </a>

                {subNavBoxes.map((box) => {
                  const active = pathname === '/jobs' && currentJobType === box.type;
                  const targetUrl =
                    currentJobSector === 'govt'
                      ? `/jobs?type=${box.type}`
                      : `/jobs?sector=${currentJobSector}&type=${box.type}`;
                  return (
                    <a
                      key={box.type}
                      href={targetUrl}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(targetUrl);
                      }}
                      aria-current={active ? 'page' : undefined}
                      className={`relative inline-flex min-h-[42px] items-center px-3 text-[13px] whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'font-bold text-white md:text-[#007DA8] md:dark:text-[#01E8FC]'
                          : 'font-semibold text-white hover:bg-white/10 md:text-slate-800 md:hover:bg-transparent md:hover:text-[#007DA8] md:dark:text-slate-100 md:dark:hover:text-[#01E8FC]'
                      }`}
                    >
                      <span>{box.shortEn}</span>
                      {active && (
                        <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-[#01E8FC] md:bg-[#007DA8] md:dark:bg-[#01E8FC]" />
                      )}
                    </a>
                  );
                })}
              </div>

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[#007DA8] to-transparent dark:from-[#014F6E] md:hidden"
              />
            </div>
          </nav>
        </div>
      )}

      {/* ==================== 2-TIER DYNAMIC EXAM PREP SUB-HEADER (OPENS ON /exam-prep*, /current-affairs*, /subjects*) ==================== */}
      {isExamPrepRoute && (
        <div
          data-testid="examprep-subnav-2tier"
          className="jobs-subnav-enter border-b border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-[#0F172A]"
        >
          {/* Tier 1: [Home] [Current Affairs] [Physics] ... [+ AI Subjects] [Quiz] [Mock Test] [Download] */}
          <div className="border-b border-[#0E3A5C]/40 bg-[#00122E] text-white dark:border-slate-800">
            <div className="relative mx-auto flex max-w-7xl items-center px-2 py-1.5 sm:px-4 lg:px-6">
              <div
                ref={subjectRailRef}
                role="tablist"
                aria-label="Exam Prep Subjects"
                className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar pr-6 md:pr-0"
              >
                <a
                  role="tab"
                  aria-selected={activeGlobalExamView === 'home'}
                  data-testid="examprep-tier1-home"
                  href="/exam-prep"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/exam-prep');
                  }}
                  className={`inline-flex h-8 shrink-0 items-center rounded-lg px-3 text-xs font-extrabold tracking-tight transition-colors whitespace-nowrap ${
                    activeGlobalExamView === 'home'
                      ? 'bg-[#007DA8] text-white shadow-xs ring-1 ring-[#01E8FC]/50'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Home
                </a>

                {examSubjects.map((sub, idx) => {
                  const active = !activeGlobalExamView && currentSubjectSlug === sub.slug;
                  const targetUrl = `/exam-prep?subject=${encodeURIComponent(sub.slug)}`;
                  const isCa = sub.slug === 'current-affairs' || idx === 0;
                  return (
                    <React.Fragment key={sub.slug}>
                      <a
                        role="tab"
                        aria-selected={active}
                        data-testid={`subject-tab-${sub.slug}`}
                        href={targetUrl}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(targetUrl);
                        }}
                        className={`inline-flex h-8 shrink-0 items-center rounded-lg px-3 text-xs font-extrabold tracking-tight transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#007DA8] text-white shadow-xs ring-1 ring-[#01E8FC]/50'
                            : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {sub.nameEn}
                      </a>
                      {isCa && (
                        <a
                          role="tab"
                          aria-selected={activeGlobalExamView === 'class_notes'}
                          data-testid="examprep-tier1-class-notes"
                          href="/exam-prep?view=class_notes"
                          onClick={(e) => {
                            e.preventDefault();
                            navigate('/exam-prep?view=class_notes');
                          }}
                          className={`inline-flex h-8 shrink-0 items-center rounded-lg px-3 text-xs font-extrabold tracking-tight transition-colors whitespace-nowrap ${
                            activeGlobalExamView === 'class_notes'
                              ? 'bg-[#007DA8] text-white shadow-xs ring-1 ring-[#01E8FC]/50'
                              : 'text-emerald-200 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          Class Notes
                        </a>
                      )}
                    </React.Fragment>
                  );
                })}

                <span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-white/15" />

                {(
                  [
                    { view: 'quiz', label: 'Quiz' },
                    { view: 'mock_test', label: 'Mock Test' },
                    { view: 'download', label: 'Download' },
                  ] as const
                ).map((item) => {
                  const active = activeGlobalExamView === item.view;
                  const targetUrl = `/exam-prep?view=${item.view}`;
                  return (
                    <a
                      key={item.view}
                      role="tab"
                      aria-selected={active}
                      data-testid={`examprep-tier1-${item.view}`}
                      href={targetUrl}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(targetUrl);
                      }}
                      className={`inline-flex h-8 shrink-0 items-center rounded-lg px-3 text-xs font-extrabold tracking-tight transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#007DA8] text-white shadow-xs ring-1 ring-[#01E8FC]/50'
                          : 'text-cyan-200/90 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </a>
                  );
                })}
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[#00122E] to-transparent md:hidden"
              />
            </div>
          </div>

          {/* Tier 2: Context-Aware Sub-Tabs (13 Current Affairs tabs OR 7 Subject Study tabs; hidden on global directory views) */}
          {!activeGlobalExamView && (
          <nav
            aria-label={isHi ? 'एग्ज़ाम प्रेप नेविगेशन' : 'Exam Prep Sub-Navigation'}
            data-testid="ca-subnav"
            className="relative bg-[#007DA8] text-white dark:bg-[#014F6E] md:bg-white md:text-slate-900 md:dark:bg-[#0F172A] md:dark:text-slate-100"
          >
            <div className="relative mx-auto flex max-w-7xl items-center px-1.5 sm:px-4 lg:px-6">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label={isHi ? 'एग्ज़ाम प्रेप खोजें' : 'Search Exam Prep'}
                className="mr-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white hover:bg-white/15 md:text-slate-700 md:hover:bg-slate-100 md:hover:text-[#007DA8] md:dark:text-slate-200 md:dark:hover:bg-slate-800 md:dark:hover:text-[#01E8FC] cursor-pointer"
              >
                <Search className="h-4 w-4 stroke-[2.25]" />
              </button>

              <div
                ref={caSubNavRailRef}
                className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto no-scrollbar scroll-smooth pr-6 md:gap-1 md:pr-0"
              >
                {isCurrentAffairsSubject
                  ? CA_SUB_NAV_TABS.map((tab) => {
                      const active =
                        ((pathname === '/exam-prep' || pathname === '/current-affairs' || pathname === '/subjects') &&
                          currentCaTab === tab.id) ||
                        (pathname.includes('/date/') && tab.id === 'daily');
                      const targetPath =
                        tab.id === 'home'
                          ? '/exam-prep?subject=current-affairs'
                          : `/exam-prep?subject=current-affairs&tab=${tab.id}`;
                      return (
                        <a
                          key={tab.id}
                          href={targetPath}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(targetPath);
                          }}
                          aria-current={active ? 'page' : undefined}
                          className={`relative inline-flex min-h-[42px] items-center px-3 text-[13px] whitespace-nowrap shrink-0 transition-colors ${
                            active
                              ? 'font-bold text-white md:text-[#007DA8] md:dark:text-[#01E8FC]'
                              : 'font-semibold text-white hover:bg-white/10 md:text-slate-800 md:hover:bg-transparent md:hover:text-[#007DA8] md:dark:text-slate-100 md:dark:hover:text-[#01E8FC]'
                          }`}
                        >
                          <span>{tab.labelEn}</span>
                          {active && (
                            <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-[#01E8FC] md:bg-[#007DA8] md:dark:bg-[#01E8FC]" />
                          )}
                        </a>
                      );
                    })
                  : SUBJECT_SUB_NAV_TABS.map((tab) => {
                      const active = currentCaTab === tab.id || (tab.id === 'home' && !searchParams.get('tab'));
                      const targetPath =
                        tab.id === 'home'
                          ? `/exam-prep?subject=${encodeURIComponent(currentSubjectSlug)}`
                          : `/exam-prep?subject=${encodeURIComponent(currentSubjectSlug)}&tab=${tab.id}`;
                      return (
                        <a
                          key={tab.id}
                          href={targetPath}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(targetPath);
                          }}
                          aria-current={active ? 'page' : undefined}
                          className={`relative inline-flex min-h-[42px] items-center px-3 text-[13px] whitespace-nowrap shrink-0 transition-colors ${
                            active
                              ? 'font-bold text-white md:text-[#007DA8] md:dark:text-[#01E8FC]'
                              : 'font-semibold text-white hover:bg-white/10 md:text-slate-800 md:hover:bg-transparent md:hover:text-[#007DA8] md:dark:text-slate-100 md:dark:hover:text-[#01E8FC]'
                          }`}
                        >
                          <span>{tab.labelEn}</span>
                          {active && (
                            <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-[#01E8FC] md:bg-[#007DA8] md:dark:bg-[#01E8FC]" />
                          )}
                        </a>
                      );
                    })}
              </div>

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[#007DA8] to-transparent dark:from-[#014F6E] md:hidden"
              />
            </div>
          </nav>
          )}
        </div>
      )}

      {/* ==================== MAIN CONTENT ==================== */}
      <main className={isJobsRoute ? 'flex-1 pb-24 md:pb-8' : 'flex-1 pb-24 md:pb-12'}>{children}</main>

      {/* ==================== SINGLE UNIFIED SEAMLESS FOOTER ==================== */}
      {isJobsRoute ? (
        <JobsHubBottomDirectory socialLinks={socialLinks} onVersionTap={handleVersionTap} />
      ) : (
      <footer className="border-t border-slate-200 bg-white pb-24 pt-10 dark:border-slate-800 dark:bg-[#0F172A]/60 md:pb-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-8 md:grid-cols-12">
            <div className="md:col-span-5">
              <p className="font-display text-lg font-bold text-slate-900 dark:text-white">{BRAND_NAME}</p>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {isHi ? BRAND_TAGLINE_HI : BRAND_TAGLINE_EN}
              </p>
              <div className="mt-4">
                <PWAInstallButton compact />
              </div>
            </div>

            <div className="md:col-span-3">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-200">
                {isHi ? 'मुख्य सेक्शन' : 'Sections'}
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
                <li>
                  <button type="button" onClick={() => navigate('/jobs')} className="hover:text-blue-700 dark:hover:text-blue-400">
                    {isHi ? 'Daily Govt Jobs' : 'Daily Jobs & Notifications'}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/jobs?type=admit_card')} className="hover:text-blue-700 dark:hover:text-blue-400">
                    {isHi ? 'Admit Card व Result' : 'Admit Cards & Results'}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/current-affairs')} className="hover:text-blue-700 dark:hover:text-blue-400">
                    {isHi ? 'Daily Current Affairs (Bilingual)' : 'Daily Current Affairs'}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/ai-hub')} className="hover:text-blue-700 dark:hover:text-blue-400">
                    {isHi ? 'Free AI Hub (42+ Models & 520+ Topics)' : 'Free AI Hub (42+ Models & 520+ Topics)'}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/videos')} className="hover:text-blue-700 dark:hover:text-blue-400">
                    {isHi ? 'Explainer Videos Library' : 'Explainer Videos'}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/team')} className="hover:text-blue-700 dark:hover:text-blue-400">
                    {isHi ? 'हमारी Team से मिलें (Meet Our Team)' : 'Meet Our Team'}
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-200">
                {isHi ? 'अस्वीकरण (Disclaimer)' : 'Editorial Disclaimer'}
              </h3>
              <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {isHi
                  ? 'यह एक स्वतंत्र सूचना व डिजिटल सेवा पोर्टल है। किसी भी भर्ती, परीक्षा या योजना के लिए आवेदन करने से पहले कृपया संबंधित आधिकारिक सरकारी वेबसाइट से विवरण का मिलान अवश्य करें।'
                  : 'This is an independent public information and digital service portal. Always verify dates, fees, and eligibility directly on the linked official website before applying.'}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => setChangelogOpen(true)}
                  className="underline decoration-slate-300 underline-offset-4 hover:text-slate-900 dark:hover:text-white"
                >
                  {isHi ? 'अपडेट्स लॉग' : 'Updates Log'}
                </button>
                <button
                  type="button"
                  onClick={() => setLegalModal('privacy')}
                  className="underline decoration-slate-300 underline-offset-4 hover:text-slate-900 dark:hover:text-white"
                >
                  {isHi ? 'गोपनीयता नीति' : 'Privacy Policy'}
                </button>
                <button
                  type="button"
                  onClick={() => setLegalModal('terms')}
                  className="underline decoration-slate-300 underline-offset-4 hover:text-slate-900 dark:hover:text-white"
                >
                  {isHi ? 'उपयोग की शर्तें' : 'Terms of Use'}
                </button>
                <a
                  href="/feed.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-slate-300 underline-offset-4 hover:text-slate-900 dark:hover:text-white"
                >
                  RSS Feed
                </a>
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-slate-300 underline-offset-4 hover:text-slate-900 dark:hover:text-white"
                >
                  Sitemap
                </a>
                <button
                  type="button"
                  data-testid="footer-shortcuts-btn"
                  onClick={() => setShortcutsGuideOpen(true)}
                  className="hidden md:inline-flex items-center gap-1 underline decoration-slate-300 underline-offset-4 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <span>Shortcuts (?)</span>
                </button>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-6 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <p>© {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.</p>
            {/* Subtle version number with secret 8-tap Owner unlock */}
            <button
              type="button"
              onClick={handleVersionTap}
              className="select-none font-mono-tabular text-xs text-slate-400 hover:text-slate-600 dark:text-slate-500"
            >
              v{APP_VERSION}
            </button>
          </div>
        </div>
      </footer>
      )}

      {/* ==================== MOBILE NATIVE 5-TAB BOTTOM NAV (<768px ONLY) ==================== */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur-md pb-safe dark:border-slate-800 dark:bg-[#0B1120]/95 md:hidden"
      >
        <div className="grid h-[60px] grid-cols-5 items-center">
          {mobileTabs.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname);
            return (
              <button
                key={item.to}
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  navigate(item.to);
                }}
                className={`flex h-full flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  active
                    ? 'text-[#007DA8] dark:text-[#01E8FC]'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.25 : 1.8} />
                <span className="max-w-full truncate text-[10px] font-medium">
                  {item.labelEn}
                </span>
              </button>
            );
          })}

          {/* 5th Tab: More Bottom Sheet Drawer */}
          <button
            type="button"
            onClick={() => setMobileMoreOpen(true)}
            aria-expanded={mobileMoreOpen}
            className={`relative flex h-full flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
              mobileMoreOpen || pathname.startsWith('/videos') || pathname.startsWith('/saved') || pathname.startsWith('/m/')
                ? 'text-[#007DA8] dark:text-[#01E8FC]'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Menu className="h-5 w-5" strokeWidth={mobileMoreOpen ? 2.25 : 1.8} />
            <span className="max-w-full truncate text-[10px] font-medium">
              More
            </span>
          </button>
        </div>
      </nav>

      {/* ==================== MOBILE "MORE" BOTTOM SHEET DRAWER ==================== */}
      {mobileMoreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isHi ? 'अतिरिक्त मेनू' : 'More Navigation Menu'}
          className="fixed inset-0 z-50 flex items-end bg-slate-950/60 backdrop-blur-xs md:hidden"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            className="max-h-[82vh] w-full overflow-y-auto rounded-t-3xl border-t border-slate-200 bg-white p-5 pb-8 pb-safe shadow-2xl dark:border-slate-800 dark:bg-[#0F172A]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {BRAND_SHORT_NAME}
                </h2>
                <p className="mt-0.5 inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {isOnline ? (
                    <>
                      <Wifi className="h-3 w-3 text-emerald-600" />
                      <span>{isHi ? 'ऑनलाइन · लाइव सिंक सक्रिय' : 'Online · Live Sync Ready'}</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-3 w-3 text-amber-600" />
                      <span>{isHi ? 'ऑफ़लाइन मोड · कैश सक्रिय' : 'Offline Mode · Cached Ready'}</span>
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Close menu"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  navigate('/videos');
                }}
                className="flex h-12 w-full items-center justify-between rounded-xl border border-[#007DA8]/25 bg-cyan-50/60 px-4 text-sm font-bold text-[#00122E] dark:border-[#01E8FC]/30 dark:bg-cyan-950/30 dark:text-white"
              >
                <span className="inline-flex items-center gap-2.5">
                  <PlayCircle className="h-4 w-4 text-[#007DA8] dark:text-[#01E8FC]" />
                  <span>{isHi ? 'Explainer Videos लाइब्रेरी' : 'Explainer Videos Library'}</span>
                </span>
                <span className="text-xs font-bold text-[#007DA8] dark:text-[#01E8FC]">→</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  navigate('/saved');
                }}
                className="flex h-12 w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-semibold text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Bookmark className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <span>{isHi ? 'सेव्ड बुकमार्क्स (ऑफ़लाइन)' : 'Saved Bookmarks (Offline)'}</span>
                </span>
                <span className="font-mono-tabular text-xs font-bold text-blue-700 dark:text-blue-400">
                  {bookmarks.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  navigate('/team');
                }}
                className="flex h-11 w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              >
                <span>{isHi ? 'हमारी टीम से मिलें (Meet Our Team)' : 'Meet Our Team (Live Status)'}</span>
                <span className="text-[#007DA8] dark:text-[#01E8FC]">→</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    navigate('/jobs?type=admit_card');
                  }}
                  className="flex h-11 items-center justify-center rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:text-slate-200"
                >
                  {isHi ? 'एडमिट कार्ड' : 'Admit Cards'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    navigate('/jobs?type=result');
                  }}
                  className="flex h-11 items-center justify-center rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:text-slate-200"
                >
                  {isHi ? 'परीक्षा परिणाम' : 'Exam Results'}
                </button>
              </div>
            </div>

            {modules.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400">
                  <Layers className="h-3.5 w-3.5" />
                  <span>{isHi ? 'डिजिटल सेवाएँ व मॉड्यूल्स' : 'Digital Services & Modules'}</span>
                </p>
                <div className="space-y-2">
                  {modules.map((mod) => (
                    <button
                      key={mod.key}
                      type="button"
                      onClick={() => {
                        setMobileMoreOpen(false);
                        navigate(`/m/${mod.key}`);
                      }}
                      className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-left dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {isHi ? mod.titleHi : mod.titleEn}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                          {isHi ? mod.descriptionHi : mod.descriptionEn}
                        </p>
                      </div>
                      <span className="font-mono-tabular ml-3 shrink-0 text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                        {mod.entryCount}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  setChangelogOpen(true);
                }}
                className="flex h-11 w-full items-center gap-2.5 rounded-xl px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>{isHi ? `अपडेट्स लॉग (v${APP_VERSION})` : `Portal Updates Log (v${APP_VERSION})`}</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    setLegalModal('privacy');
                  }}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 dark:border-slate-800 dark:text-slate-300"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{isHi ? 'गोपनीयता' : 'Privacy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    setLegalModal('terms');
                  }}
                  className="flex h-10 items-center justify-center rounded-xl border border-slate-200 text-xs font-medium text-slate-600 dark:border-slate-800 dark:text-slate-300"
                >
                  {isHi ? 'उपयोग की शर्तें' : 'Terms of Use'}
                </button>
              </div>
              <div className="pt-2">
                <PWAInstallButton />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* v3.0 Non-Blocking Silent Sync Refresh Chip (appears ONLY when AI publishes new updates while reading) */}
      {pendingLiveUpdatesCount > 0 && (
        <div
          role="status"
          data-testid="silent-sync-refresh-chip"
          className="fixed right-3 top-[66px] z-40 flex items-center gap-1.5 rounded-full border border-[#007DA8]/35 bg-white/95 py-1 pl-3 pr-1.5 text-[11px] font-bold text-slate-900 shadow-lg backdrop-blur-md dark:border-[#01E8FC]/40 dark:bg-slate-900/95 dark:text-white md:right-6 md:top-[76px]"
        >
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>
            {isHi ? 'नए अपडेट उपलब्ध हैं' : 'New updates available'}
          </span>
          <button
            type="button"
            onClick={applyPendingLiveUpdates}
            className="inline-flex h-6 items-center gap-1 rounded-full bg-[#007DA8] px-2.5 text-[10.5px] font-extrabold text-white transition-colors hover:bg-[#006284] dark:bg-[#01E8FC] dark:text-slate-950 cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={dismissPendingLiveUpdates}
            aria-label="Dismiss update chip"
            className="flex h-6 w-6 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      <PublicLiveBanner />
      <GlobalSearchModal />
      <KeyboardShortcutsGuide
        open={shortcutsGuideOpen}
        onClose={() => setShortcutsGuideOpen(false)}
        lang={lang}
      />
      <ChangelogModal />
      <SavedDrawer />
      <LegalModal />
      <ShareModal />
      <PWAFloatingBanner />
      <SWUpdateBanner />
      <OfflineIndicator />
    </div>
  );
};
