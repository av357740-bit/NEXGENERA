import React, { useEffect, useState } from 'react';
import { CA_TEMPLATE_PALETTES, pickThemeForDate } from '../../shared/currentAffairs';
import type { CaTemplateTheme } from '../../shared/types';
import { BRAND_NAME } from '../../shared/version';

interface CaTemplateBannerProps {
  theme?: CaTemplateTheme;
  dateSeed?: string;
  kicker: string;
  title: string;
  subtitle?: string;
  badge?: string;
  footerMeta?: string;
  imageUrl?: string;
  imageAlt?: string;
  imageOverlayText?: string;
  compact?: boolean;
  className?: string;
}

/**
 * 16:9 Cover Banner for Level-1 Daily Date Digests & Period Compilations (Weekly through 2 Year).
 * Renders the real latest related photo (`imageUrl`) with a crisp dark editorial scrim so both
 * the photo and date/title/badge stay razor-sharp, falling back cleanly to the NX graphic banner
 * only if no photo exists yet or an external image fails to load.
 */
export const CaTemplateBanner: React.FC<CaTemplateBannerProps> = ({
  theme,
  dateSeed = '2026-11-22',
  kicker,
  title,
  subtitle,
  badge,
  footerMeta,
  imageUrl,
  imageAlt,
  imageOverlayText,
  compact = false,
  className = '',
}) => {
  const palette = CA_TEMPLATE_PALETTES[theme || pickThemeForDate(dateSeed)] || CA_TEMPLATE_PALETTES.cyan;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  const showPhoto = Boolean(imageUrl && imageUrl.trim() && !imgFailed);

  if (showPhoto) {
    return (
      <div
        className={`relative aspect-video w-full overflow-hidden rounded-lg border border-slate-200/80 bg-slate-900 select-none dark:border-slate-700/80 ${className}`}
      >
        <img
          src={imageUrl}
          alt={imageAlt || title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {/* Clean editorial scrim for readable top badge & bottom date/title without hiding the photo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-slate-950/35"
        />
        <div
          className={`absolute inset-0 z-10 flex flex-col justify-between text-white ${
            compact ? 'p-2.5 sm:p-3' : 'p-3.5 sm:p-4'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1 rounded-sm bg-slate-950/75 px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-white backdrop-blur-xs"
              style={{ borderLeft: `2px solid ${palette.accent}` }}
            >
              {kicker}
            </span>
            {badge && (
              <span
                className="shrink-0 rounded-sm px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-white shadow-xs"
                style={{ backgroundColor: palette.badgeBg, border: `1px solid ${palette.accent}` }}
              >
                {badge}
              </span>
            )}
          </div>

          <div className="mt-auto">
            <h3
              className={`font-display font-extrabold leading-tight tracking-tight text-white drop-shadow-xs line-clamp-2 ${
                compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
              }`}
            >
              {imageOverlayText?.trim() ? imageOverlayText.trim() : title}
            </h3>
            <div className="mt-1 flex items-center justify-between gap-2 text-[10px] font-semibold text-slate-200/95">
              <span className="truncate">{footerMeta || BRAND_NAME}</span>
              <span
                className="h-1 w-6 shrink-0 rounded-full"
                style={{ backgroundColor: palette.accent }}
                aria-hidden="true"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative aspect-video w-full overflow-hidden rounded-lg border border-slate-200/70 select-none dark:border-slate-700/70 ${className}`}
      style={{
        background: `linear-gradient(135deg, ${palette.from} 0%, ${palette.via} 55%, ${palette.to} 100%)`,
      }}
    >
      {/* Subtle geometric grid lines for sharp editorial print texture */}
      <svg
        aria-hidden="true"
        viewBox="0 0 640 360"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14]"
      >
        <defs>
          <pattern id={`grid-${dateSeed}-${palette.accent.slice(1)}`} width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="0.8" />
          </pattern>
        </defs>
        <rect width="640" height="360" fill={`url(#grid-${dateSeed}-${palette.accent.slice(1)})`} />
        <circle cx="560" cy="60" r="140" fill={palette.accent} opacity="0.22" />
        <circle cx="90" cy="330" r="110" fill="#FFFFFF" opacity="0.08" />
      </svg>

      {/* Content overlay */}
      <div
        className={`relative z-10 flex h-full flex-col justify-between text-white ${
          compact ? 'p-3 sm:p-3.5' : 'p-4 sm:p-5'
        }`}
      >
        {/* Top Row: Brand Mark + Optional Badge */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-black tracking-tight text-slate-950"
              style={{ backgroundColor: palette.accent }}
            >
              NX
            </span>
            <span className="truncate text-[10px] font-bold uppercase tracking-wider text-white/90">
              {BRAND_NAME}
            </span>
          </div>
          {badge && (
            <span
              className="shrink-0 rounded-sm px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-white"
              style={{ backgroundColor: palette.badgeBg, border: `1px solid ${palette.accent}` }}
            >
              {badge}
            </span>
          )}
        </div>

        {/* Center Main Headline */}
        <div className="my-auto py-1">
          <p
            className={`font-mono-tabular font-bold uppercase tracking-wider ${
              compact ? 'text-[10px]' : 'text-[11px]'
            }`}
            style={{ color: palette.accent }}
          >
            {kicker}
          </p>
          <h3
            className={`mt-1 font-display font-extrabold leading-tight tracking-tight text-white line-clamp-2 ${
              compact ? 'text-sm sm:text-[15px]' : 'text-base sm:text-lg'
            }`}
          >
            {title}
          </h3>
          {subtitle && !compact && (
            <p className="mt-1.5 line-clamp-1 text-xs font-medium text-slate-200/90">
              {subtitle}
            </p>
          )}
        </div>

        {/* Bottom Accent Rule & Footer Meta */}
        <div className="flex items-center justify-between gap-2 border-t border-white/15 pt-2 text-[10.5px] font-semibold text-white/90">
          <span className="truncate">{footerMeta || 'Verified Analysis · Static GK · MCQs'}</span>
          <span
            className="h-1.5 w-8 shrink-0 rounded-full"
            style={{ backgroundColor: palette.accent }}
            aria-hidden="true"
          />
        </div>
      </div>
    </div>
  );
};

interface CaArticlePhotoProps {
  imageUrl?: string;
  imageAlt?: string;
  imageOverlayText?: string;
  category: string;
  headline: string;
  date: string;
  compact?: boolean;
  className?: string;
}

/**
 * Level 2 & Level 3 Article Photo with graceful fallback to a clean 16:9 editorial banner
 * only if no photo URL is provided or if an external image fails to load.
 */
export const CaArticlePhoto: React.FC<CaArticlePhotoProps> = ({
  imageUrl,
  imageAlt,
  imageOverlayText,
  category,
  headline,
  date,
  compact = false,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  if (imageUrl && !failed) {
    const overlay = imageOverlayText?.trim();
    return (
      <div
        className={`relative aspect-video w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800 ${className}`}
      >
        <img
          src={imageUrl}
          alt={imageAlt || headline}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {overlay && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent"
            />
            <div className={`absolute inset-x-0 bottom-0 z-10 text-white ${compact ? 'p-2.5' : 'p-3.5 sm:p-4'}`}>
              <p
                className={`font-display font-bold leading-snug text-white drop-shadow-xs line-clamp-2 ${
                  compact ? 'text-[11px] sm:text-xs' : 'text-sm sm:text-base'
                }`}
              >
                {overlay}
              </p>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <CaTemplateBanner
      dateSeed={`${date}-${category}`}
      kicker={category}
      title={headline}
      imageOverlayText={imageOverlayText}
      footerMeta={date}
      compact={compact}
      className={className}
    />
  );
};
