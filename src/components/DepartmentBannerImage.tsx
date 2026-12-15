import React, { useMemo, useState } from 'react';
import { getJobBoxMeta } from '../../shared/jobCategories';
import type { JobPost } from '../../shared/types';
import { sanitizeUrl } from '../../shared/utils';

import { isHindiLike, type Language } from '../context/AppContext';

interface DepartmentBannerImageProps {
  job: Pick<
    JobPost,
    'type' | 'titleEn' | 'titleHi' | 'organizationEn' | 'organizationHi' | 'category' | 'totalVacancies' | 'imageUrl' | 'imageAlt' | 'imageOverlayText' | 'advtNo'
  >;
  lang: Language;
  variant?: 'card' | 'hero';
  className?: string;
}

function getDepartmentAccent(category: string, type: JobPost['type']): {
  badge: string;
  strip: string;
  accentHex: string;
  accentSoft: string;
} {
  const cat = (category || '').toLowerCase();
  if (type === 'upcoming_recruitment') {
    return { badge: 'UPCOMING CALENDAR', strip: '#0284C7', accentHex: '#38BDF8', accentSoft: '#002A4A' };
  }
  if (type === 'latest_blog') {
    return { badge: 'EDITORIAL GUIDE', strip: '#007DA8', accentHex: '#01E8FC', accentSoft: '#00233D' };
  }
  if (type === 'sarkari_yojana') {
    return { badge: 'GOVT. SCHEME', strip: '#0D9488', accentHex: '#2DD4BF', accentSoft: '#042F2E' };
  }
  if (type === 'result') {
    return { badge: 'OFFICIAL RESULT', strip: '#007DA8', accentHex: '#01E8FC', accentSoft: '#001E38' };
  }
  if (type === 'admit_card') {
    return { badge: 'EXAM CALL LETTER', strip: '#0369A1', accentHex: '#38BDF8', accentSoft: '#001B36' };
  }
  if (cat.includes('railway') || cat.includes('rrb')) {
    return { badge: 'INDIAN RAILWAYS', strip: '#007DA8', accentHex: '#01E8FC', accentSoft: '#001A33' };
  }
  if (cat.includes('bank') || cat.includes('ibps') || cat.includes('sbi')) {
    return { badge: 'BANKING SECTOR', strip: '#0284C7', accentHex: '#38BDF8', accentSoft: '#001F3F' };
  }
  if (cat.includes('police') || cat.includes('defence')) {
    return { badge: 'DEFENCE & POLICE', strip: '#0369A1', accentHex: '#38BDF8', accentSoft: '#071B34' };
  }
  return { badge: 'VERIFIED NOTICE', strip: '#007DA8', accentHex: '#01E8FC', accentSoft: '#001633' };
}

export const DepartmentBannerImage: React.FC<DepartmentBannerImageProps> = ({
  job,
  lang,
  variant = 'card',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);
  const safeImage = useMemo(() => sanitizeUrl(job.imageUrl), [job.imageUrl]);
  const boxMeta = getJobBoxMeta(job.type);
  const accent = getDepartmentAccent(job.category, job.type);

  const isHi = isHindiLike(lang);
  const title = lang === 'hi' ? job.titleHi || job.titleEn : job.titleEn;
  const org = isHi ? job.organizationHi || job.organizationEn : job.organizationEn;
  const boxLabel = isHi ? boxMeta.shortHi : boxMeta.shortEn;

  const overlayText = job.imageOverlayText?.trim();

  if (safeImage && !imgError) {
    return (
      <div
        className={`relative overflow-hidden bg-[#00122E] ${
          variant === 'hero' ? 'aspect-[16/9] w-full rounded-xl' : 'aspect-[16/9] w-full rounded-lg'
        } ${className}`}
      >
        <img
          src={safeImage}
          alt={job.imageAlt || title}
          loading={variant === 'hero' ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
        <span className="pointer-events-none absolute left-2.5 top-2.5 rounded bg-[#00122E]/85 px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#01E8FC] backdrop-blur-xs">
          {boxLabel}
        </span>
        {overlayText && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent"
            />
            <div className={`absolute inset-x-0 bottom-0 z-10 text-white ${variant === 'hero' ? 'p-4 sm:p-5' : 'p-2.5 sm:p-3'}`}>
              <p
                className={`font-display font-bold leading-snug text-white drop-shadow-xs line-clamp-2 ${
                  variant === 'hero' ? 'text-sm sm:text-lg' : 'text-[11px] sm:text-xs'
                }`}
              >
                {overlayText}
              </p>
            </div>
          </>
        )}
      </div>
    );
  }

  // Crisp, zero-cost, instant offline-ready Department Editorial Banner fallback
  const isHero = variant === 'hero';

  return (
    <div
      role="img"
      aria-label={job.imageAlt || `${org} — ${title}`}
      className={`relative overflow-hidden bg-[#00122E] text-white select-none ${
        isHero ? 'aspect-[16/9] w-full rounded-xl' : 'aspect-[16/9] w-full rounded-lg'
      } ${className}`}
      style={{
        backgroundImage: `radial-gradient(circle at 86% 18%, ${accent.accentHex}28 0%, transparent 48%), linear-gradient(135deg, #00122E 0%, ${accent.accentSoft} 55%, #013352 100%)`,
      }}
    >
      {/* Subtle geometric grid lines for official editorial texture */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id={`grid-${job.type}-${variant}`} width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#01E8FC" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#grid-${job.type}-${variant})`} />
      </svg>

      {/* Top cyan highlight rule */}
      <div
        className="absolute inset-x-0 top-0 h-1"
        style={{ background: `linear-gradient(90deg, ${accent.strip}, ${accent.accentHex})` }}
      />

      <div
        className={`relative flex h-full flex-col justify-between ${
          isHero ? 'p-5 sm:p-8' : 'p-3.5 sm:p-4'
        }`}
      >
        {/* Top Row: Category Badge + NX Seal */}
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded font-bold uppercase tracking-wider text-white ${
              isHero ? 'px-2.5 py-1 text-[11px]' : 'px-2 py-0.5 text-[9.5px]'
            }`}
            style={{ backgroundColor: accent.strip }}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#01E8FC]" />
            <span>{boxLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded border border-[#01E8FC]/30 bg-[#00122E]/70 px-2 py-0.5 text-[10px] font-bold tracking-tight text-white">
            <img src="/nx-icon.png" alt="" className="h-3.5 w-3.5 rounded-[3px]" loading="lazy" />
            <span className="hidden sm:inline text-[#01E8FC]">NEXGEN ERA</span>
          </span>
        </div>

        {/* Middle: Official Department + Bold Headline */}
        <div className="my-auto py-1">
          <p
            className={`truncate font-semibold uppercase tracking-wide text-[#7DD3FC] ${
              isHero ? 'text-xs sm:text-sm' : 'text-[10px]'
            }`}
          >
            {org}
          </p>
          <p
            className={`mt-1 font-display font-bold leading-snug text-white line-clamp-2 ${
              isHero ? 'text-lg sm:text-2xl md:text-3xl' : 'text-xs sm:text-[13.5px]'
            }`}
          >
            {title}
          </p>
        </div>

        {/* Bottom Meta Strip */}
        <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-[10px] sm:text-xs">
          <span className="truncate font-mono-tabular font-semibold text-[#01E8FC]">
            {job.totalVacancies || accent.badge}
          </span>
          {job.advtNo && (
            <span className="truncate font-mono-tabular text-slate-300">{job.advtNo}</span>
          )}
        </div>
      </div>
    </div>
  );
};
