import React from 'react';
import { formatMicroDateCaption } from '../../shared/v30Rules';

interface MicroDateCaptionProps {
  date?: string | null;
  fallbackDate?: string | null;
  lang?: 'mix' | 'hi' | 'en';
  className?: string;
}

/**
 * Universal ultra-clean, unboxed micro-date footer rendered quietly at the bottom of every post card.
 */
export const MicroDateCaption: React.FC<MicroDateCaptionProps> = ({
  date,
  fallbackDate,
  lang = 'mix',
  className = '',
}) => {
  const formatted = formatMicroDateCaption(date || fallbackDate, lang);
  if (!formatted) return null;
  return (
    <div
      data-testid="micro-date-caption"
      className={`mt-1.5 flex items-center justify-between text-[10px] leading-tight font-normal tracking-tight text-slate-400 dark:text-slate-500 select-none ${className}`}
    >
      <span>{formatted}</span>
    </div>
  );
};
