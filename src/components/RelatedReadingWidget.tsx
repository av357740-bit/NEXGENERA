import React from 'react';
import { ArrowRight, ArrowUpRight, Star } from 'lucide-react';
import { isHindiLike, type Language } from '../context/AppContext';
import { getRelatedLeadLabel, type RelatedReadingItem } from '../lib/relatedReading';

interface RelatedReadingWidgetProps {
  variant: 'inline' | 'list' | 'strip';
  items: RelatedReadingItem[];
  lang: Language;
  onNavigate: (href: string) => void;
  slotIndex?: number;
  headingEn?: string;
  headingHi?: string;
  headingMix?: string;
  className?: string;
}

export const RelatedReadingWidget: React.FC<RelatedReadingWidgetProps> = ({
  variant,
  items,
  lang,
  onNavigate,
  slotIndex = 0,
  headingEn,
  headingHi,
  headingMix,
  className = '',
}) => {
  if (!items || items.length === 0) return null;

  const isHi = isHindiLike(lang);
  const pickTitle = (item: RelatedReadingItem) =>
    lang === 'hi' ? item.titleHi || item.titleEn : item.titleEn;

  // 1) Compact 1-Line Editorial Inline Callout (Zero thick border-l-4; crisp rounded dual-theme pill card)
  if (variant === 'inline') {
    const item = items[0];
    const lead = getRelatedLeadLabel(lang, slotIndex);
    return (
      <div
        data-testid={`related-inline-callout-${slotIndex}`}
        className={`rounded-xl border border-cyan-200/80 bg-cyan-50/55 px-4 py-3 text-sm transition-colors hover:border-[#007DA8]/70 dark:border-cyan-800/60 dark:bg-cyan-950/30 dark:hover:border-[#01E8FC]/50 ${className}`}
      >
        <div className="flex flex-wrap items-baseline gap-1.5 leading-relaxed">
          <span className="shrink-0 font-bold text-[#014F6E] dark:text-[#01E8FC]">
            {lead}:
          </span>
          <a
            href={item.href}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(item.href);
            }}
            className="font-semibold text-slate-900 underline decoration-[#007DA8]/50 underline-offset-4 transition-colors hover:text-[#007DA8] dark:text-slate-100 dark:decoration-[#01E8FC]/50 dark:hover:text-[#01E8FC]"
          >
            {pickTitle(item)}
          </a>
        </div>
      </div>
    );
  }

  // 2) Bottom 8-10 Star-Bulleted Reading List (Inspired by DS Helping Forever's "ये भी पढ़ें" list, dual-theme)
  if (variant === 'list') {
    const heading =
      lang === 'mix'
        ? headingMix || 'ये भी पढ़ें — ताज़ा व ज़रूरी अपडेट्स'
        : lang === 'hi'
          ? headingHi || 'ये भी पढ़ें'
          : headingEn || 'You May Also Like';

    return (
      <section
        aria-label={heading}
        data-testid="related-reading-list"
        className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6 ${className}`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {heading}
          </h2>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {isHi ? 'नॉन-रिपीट स्मार्ट सुझाव' : 'Fresh Smart Picks'}
          </span>
        </div>

        <ul className="mt-3.5 divide-y divide-slate-100 dark:divide-slate-800/80">
          {items.map((item) => (
            <li key={item.slug} className="py-2.5 first:pt-1 last:pb-0">
              <a
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.href);
                }}
                className="group flex items-start gap-2.5 text-sm leading-snug text-slate-800 transition-colors hover:text-[#007DA8] dark:text-slate-200 dark:hover:text-[#01E8FC]"
              >
                <Star className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" />
                <span className="flex-1 font-semibold underline-offset-4 group-hover:underline">
                  {pickTitle(item)}
                </span>
                <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#007DA8] dark:group-hover:text-[#01E8FC]" />
              </a>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  // 3) Compact 3-4 Card Discovery Strip (Current Affairs, Exam Prep Subjects, Videos, Dashboard)
  const stripHeading =
    lang === 'mix'
      ? headingMix || 'ये भी पढ़ें · इसे भी देखें'
      : lang === 'hi'
        ? headingHi || 'ये भी पढ़ें'
        : headingEn || 'Read Also · Explore More';

  return (
    <section
      aria-label={stripHeading}
      data-testid="related-reading-strip"
      className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5 ${className}`}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white sm:text-lg">
          {stripHeading}
        </h2>
        <span className="text-[11px] font-semibold text-[#007DA8] dark:text-[#01E8FC]">
          {isHi ? 'ताज़ा चयन' : 'Fresh Picks'}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item) => (
          <a
            key={item.slug}
            href={item.href}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(item.href);
            }}
            className="group flex flex-col justify-between rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5 transition-all hover:border-[#007DA8]/70 hover:bg-white dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-[#01E8FC]/50 dark:hover:bg-slate-900"
          >
            <div>
              {item.category && (
                <span className="inline-block rounded bg-cyan-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#007DA8] dark:bg-cyan-950/60 dark:text-[#01E8FC]">
                  {item.category}
                </span>
              )}
              <p className="mt-2 line-clamp-2 text-xs font-bold leading-snug text-slate-900 group-hover:text-[#007DA8] dark:text-slate-100 dark:group-hover:text-[#01E8FC] sm:text-[13px]">
                {pickTitle(item)}
              </p>
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span className="font-mono-tabular truncate">{item.dateLabel || (isHi ? 'पढ़ें' : 'Read')}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 text-[#007DA8] dark:text-[#01E8FC]" />
            </div>
          </a>
        ))}
      </div>
    </section>
  );
};
