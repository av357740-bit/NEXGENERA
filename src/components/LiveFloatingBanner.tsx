import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Sparkles, X } from 'lucide-react';
import type {
  LiveAiActivityEvent,
  PortalSectionKey,
  PublicBannerTheme,
} from '../../shared/types';
import { normalizeAiModelName } from '../../shared/utils';
import { isHindiLike, useApp, type Language } from '../context/AppContext';

export const PUBLIC_BANNER_THEMES: Record<
  PublicBannerTheme,
  {
    labelEn: string;
    labelHi: string;
    gradient: string;
    shimmerLight: string;
    shimmerDark: string;
    dotColor: string;
    glow: string;
  }
> = {
  aurora: {
    labelEn: 'Aurora Multi-Color',
    labelHi: 'ऑरोरा मल्टी-कलर',
    gradient: 'linear-gradient(115deg, #2563EB, #7C3AED, #EC4899, #06B6D4, #2563EB)',
    shimmerLight: 'linear-gradient(90deg, #0F172A 0%, #2563EB 35%, #7C3AED 55%, #0F172A 100%)',
    shimmerDark: 'linear-gradient(90deg, #F8FAFC 0%, #60A5FA 35%, #C084FC 55%, #F8FAFC 100%)',
    dotColor: '#3B82F6',
    glow: '0 8px 26px -8px rgba(99, 102, 241, 0.45)',
  },
  emerald: {
    labelEn: 'Emerald Pulse',
    labelHi: 'एमराल्ड पल्स',
    gradient: 'linear-gradient(115deg, #059669, #10B981, #06B6D4, #34D399, #059669)',
    shimmerLight: 'linear-gradient(90deg, #064E3B 0%, #059669 40%, #0891B2 60%, #064E3B 100%)',
    shimmerDark: 'linear-gradient(90deg, #ECFDF5 0%, #34D399 40%, #22D3EE 60%, #ECFDF5 100%)',
    dotColor: '#10B981',
    glow: '0 8px 26px -8px rgba(16, 185, 129, 0.45)',
  },
  violet: {
    labelEn: 'Royal Violet',
    labelHi: 'रॉयल वायलेट',
    gradient: 'linear-gradient(115deg, #6D28D9, #A855F7, #EC4899, #6366F1, #6D28D9)',
    shimmerLight: 'linear-gradient(90deg, #3B0764 0%, #7C3AED 40%, #DB2777 60%, #3B0764 100%)',
    shimmerDark: 'linear-gradient(90deg, #FAF5FF 0%, #C084FC 40%, #F472B6 60%, #FAF5FF 100%)',
    dotColor: '#A855F7',
    glow: '0 8px 26px -8px rgba(168, 85, 247, 0.45)',
  },
  sunset: {
    labelEn: 'Sunset Coral',
    labelHi: 'सनसेट कोरल',
    gradient: 'linear-gradient(115deg, #EA580C, #F59E0B, #EC4899, #F97316, #EA580C)',
    shimmerLight: 'linear-gradient(90deg, #7C2D12 0%, #EA580C 40%, #DB2777 60%, #7C2D12 100%)',
    shimmerDark: 'linear-gradient(90deg, #FFF7ED 0%, #FBBF24 40%, #FB7185 60%, #FFF7ED 100%)',
    dotColor: '#F97316',
    glow: '0 8px 26px -8px rgba(249, 115, 22, 0.42)',
  },
  ocean: {
    labelEn: 'Ocean Cyan',
    labelHi: 'ओशन सियान',
    gradient: 'linear-gradient(115deg, #0284C7, #06B6D4, #2563EB, #14B8A6, #0284C7)',
    shimmerLight: 'linear-gradient(90deg, #0C4A6E 0%, #0284C7 40%, #0D9488 60%, #0C4A6E 100%)',
    shimmerDark: 'linear-gradient(90deg, #F0F9FF 0%, #38BDF8 40%, #2DD4BF 60%, #F0F9FF 100%)',
    dotColor: '#0EA5E9',
    glow: '0 8px 26px -8px rgba(14, 165, 233, 0.45)',
  },
};

const AnimatedDots: React.FC = () => (
  <span className="ml-0.5 inline-flex items-center" aria-hidden="true">
    <span className="banner-dot">.</span>
    <span className="banner-dot">.</span>
    <span className="banner-dot">.</span>
  </span>
);

function getModelGradient(aiModel: string, fallbackColor?: string): string {
  const lower = aiModel.toLowerCase();
  if (lower.includes('chatgpt') || lower.includes('openai')) {
    return 'linear-gradient(115deg, #059669, #10B981, #06B6D4, #34D399, #059669)';
  }
  if (lower.includes('claude') || lower.includes('anthropic')) {
    return 'linear-gradient(115deg, #D97706, #F59E0B, #EA580C, #FB923C, #D97706)';
  }
  if (lower.includes('gemini') || lower.includes('google')) {
    return 'linear-gradient(115deg, #2563EB, #7C3AED, #06B6D4, #3B82F6, #2563EB)';
  }
  if (lower.includes('mistral') || lower.includes('vibe')) {
    return 'linear-gradient(115deg, #EA580C, #EC4899, #7C3AED, #F97316, #EA580C)';
  }
  if (lower.includes('grok')) {
    return 'linear-gradient(115deg, #334155, #6366F1, #06B6D4, #475569, #334155)';
  }
  const c = fallbackColor || '#2563EB';
  return `linear-gradient(115deg, ${c}, #7C3AED, #06B6D4, ${c})`;
}

/**
 * Slim, ~30%-narrower floating animated overlay for the Developer/Owner Control Center.
 * Floats cleanly above page content across ALL tabs and auto-hides 7 seconds after inactivity.
 */
export const DeveloperLiveBanner: React.FC<{
  activities: LiveAiActivityEvent[];
}> = ({ activities }) => {
  if (activities.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 top-[4.35rem] z-[60] flex w-[70vw] max-w-[440px] -translate-x-1/2 flex-col items-center gap-2 sm:max-w-[460px] md:top-[4.75rem]"
    >
      {activities.slice(0, 3).map((act) => {
        const modelName = normalizeAiModelName(act.aiModel);
        const isWorking = act.phase === 'working';
        const gradient = getModelGradient(modelName, act.color);
        return (
          <div
            key={act.id}
            className="banner-enter banner-aura-border pointer-events-auto w-full rounded-full p-[1.5px] shadow-lg"
            style={{
              backgroundImage: gradient,
              boxShadow: '0 8px 24px -8px rgba(37, 99, 235, 0.42)',
            }}
          >
            <div className="flex items-center justify-between gap-2.5 rounded-full bg-white/94 px-3.5 py-1.5 backdrop-blur-md dark:bg-[#0B1120]/94">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2 w-2 shrink-0 rounded-full animate-pulse"
                  style={{ backgroundColor: act.color || '#2563EB' }}
                />
                <span className="truncate text-xs font-bold tracking-tight text-slate-900 dark:text-white">
                  {modelName}
                </span>
                <span className="shrink-0 text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                  · {isWorking ? 'Working' : 'Connected'}
                  {isWorking && <AnimatedDots />}
                </span>
              </div>
              {act.message && (
                <span className="hidden max-w-[165px] truncate text-[11px] font-medium text-slate-500 dark:text-slate-400 sm:inline">
                  {act.message}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

function mapPathnameToSection(pathname: string): PortalSectionKey {
  if (pathname.startsWith('/jobs')) return 'jobs';
  if (pathname.startsWith('/current-affairs')) return 'current_affairs';
  if (pathname.startsWith('/exam-prep') || pathname.startsWith('/subjects')) return 'exam_subjects';
  if (pathname.startsWith('/videos')) return 'videos';
  if (pathname.startsWith('/m/')) return 'modules';
  return 'portal';
}

export function formatRelativeFreshness(iso: string | null, lang: Language, nowMs: number): string | null {
  if (!iso) return null;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return null;
  const isHi = isHindiLike(lang);
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 90) {
    return isHi ? 'अभी अपडेट हुआ' : 'Updated just now';
  }
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) {
    return isHi ? `${mins} मिनट पहले अपडेट हुआ` : `Updated ${mins} min ago`;
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    return isHi
      ? `${hours} घंटे पहले अपडेट हुआ`
      : `Updated ${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  }
  const days = Math.floor(hours / 24);
  return isHi
    ? `${days} दिन पहले अपडेट हुआ`
    : `Updated ${days} ${days === 1 ? 'day' : 'days'} ago`;
}

/**
 * Ultra-slim (~30% reduced) colorful animated floating overlay for Public pages.
 * STRICT ZERO-AI-LEAK: Renders ONLY Owner-customized public messages & relative freshness.
 * Auto-hides active banner smoothly after 7 seconds!
 */
export const PublicLiveBanner: React.FC = () => {
  const { pathname, lang, theme, publicLiveStatus: payload } = useApp();
  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof document !== 'undefined' &&
      document.documentElement.classList.contains('dark'));
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [dismissedFreshnessFor, setDismissedFreshnessFor] = useState<string | null>(null);

  const currentSection = useMemo(() => mapPathnameToSection(pathname), [pathname]);

  useEffect(() => {
    if (payload) setNowMs(Date.now());
  }, [payload]);

  // Tick every 500ms while an active banner is counting down its 7s window, or every 60s for freshness text
  const isActiveLive = Boolean(
    payload?.enabled &&
      payload.state !== 'idle' &&
      payload.activeUntil &&
      payload.activeUntil > nowMs
  );

  useEffect(() => {
    const intervalMs = isActiveLive ? 500 : 60_000;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isActiveLive]);

  if (!payload) return null;

  const themeStyle = PUBLIC_BANNER_THEMES[payload.theme] || PUBLIC_BANNER_THEMES.aurora;
  const hasSubNav =
    pathname.startsWith('/jobs') ||
    pathname.startsWith('/current-affairs') ||
    pathname.startsWith('/exam-prep') ||
    pathname.startsWith('/subjects');

  // 1) Active Live Animated Overlay Banner (real-time exact item + public Team Member name — ZERO AI brand leak!)
  const isHi = isHindiLike(lang);
  if (isActiveLive) {
    const rawMsg = (isHi ? payload.messageHi : payload.messageEn) || (isHi ? 'अपडेट हो रहा है' : 'Updating');
    const cleanMsg = rawMsg.replace(/\.{2,}$/, '').trim();
    const itemTitle = isHi
      ? payload.activeItemTitleHi || payload.activeItemTitleEn || ''
      : payload.activeItemTitleEn || payload.activeItemTitleHi || '';
    const memberPrefix = payload.teamMemberName ? `${payload.teamMemberName} · ` : '';
    const displayLine = itemTitle
      ? `${memberPrefix}${cleanMsg}: ${itemTitle}`
      : `${memberPrefix}${cleanMsg}`;
    const showDots = payload.state === 'updating';

    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="public-live-overlay-banner"
        className={`pointer-events-none fixed left-1/2 z-[60] flex max-w-[270px] -translate-x-1/2 justify-center sm:max-w-[295px] ${
          hasSubNav ? 'top-[6.6rem] md:top-[7.35rem]' : 'top-[3.55rem] md:top-[4.35rem]'
        }`}
      >
        <div
          className="banner-enter banner-aura-border pointer-events-auto max-w-full rounded-full p-[1px]"
          style={{
            backgroundImage: themeStyle.gradient,
            boxShadow: themeStyle.glow,
          }}
        >
          <div className="flex items-center justify-center gap-1 rounded-full bg-white/95 px-2 py-0.5 backdrop-blur-md dark:bg-[#0B1120]/95">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full animate-pulse"
              style={{ backgroundColor: themeStyle.dotColor }}
            />
            <Sparkles className="h-2.5 w-2.5 shrink-0 text-blue-600 dark:text-blue-400" />
            <span
              className="banner-text-shimmer truncate text-[9.5px] font-bold tracking-tight text-transparent sm:text-[10px]"
              style={{
                backgroundImage: isDark ? themeStyle.shimmerDark : themeStyle.shimmerLight,
              }}
              title={displayLine}
            >
              {displayLine}
              {showDots && <AnimatedDots />}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // 2) Subtle Dismissible Global Portal-Wide Freshness Indicator (unified across EVERY tab!)
  if (payload.showFreshnessBadge && dismissedFreshnessFor !== currentSection) {
    const sectionMap = payload.lastUpdatedBySection as Partial<Record<PortalSectionKey, string | null>> | undefined;
    const globalIso =
      payload.portalLastUpdatedAt ||
      sectionMap?.portal ||
      sectionMap?.[currentSection] ||
      null;
    const freshnessLabel = formatRelativeFreshness(globalIso, lang, nowMs);
    if (!freshnessLabel) return null;

    return (
      <div
        data-testid="public-freshness-badge"
        className="pointer-events-none fixed bottom-[4.85rem] left-2 z-20 flex max-w-[58vw] justify-start md:bottom-4 md:left-auto md:right-4 md:max-w-none md:justify-end"
      >
        <div className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-slate-200/85 bg-white/88 px-2 py-0.5 text-[9.5px] font-medium text-slate-600 shadow-xs backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/88 dark:text-slate-300 md:px-2.5 md:text-[10px]">
          <Clock className="h-2.5 w-2.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span className="truncate">{freshnessLabel}</span>
          <button
            type="button"
            onClick={() => setDismissedFreshnessFor(currentSection)}
            aria-label={isHi ? 'बंद करें' : 'Dismiss update indicator'}
            className="ml-0.5 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-2.5 w-2.5" />
          </button>
        </div>
      </div>
    );
  }

  return null;
};
