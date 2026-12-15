import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { JobPost } from '../../shared/types';
import { isHindiLike, useApp } from '../context/AppContext';

interface RecentPostsWidgetProps {
  posts: JobPost[];
  titleEn?: string;
  titleHi?: string;
  currentSlug?: string;
}

export const RecentPostsWidget: React.FC<RecentPostsWidgetProps> = ({
  posts,
  titleEn = 'Recent Posts',
  titleHi = 'ताज़ा पोस्ट्स',
  currentSlug,
}) => {
  const { navigate, lang } = useApp();
  const isHi = isHindiLike(lang);
  const visible = posts.filter((p) => p.slug !== currentSlug).slice(0, 5);

  if (visible.length === 0) return null;

  return (
    <section
      aria-label={isHi ? titleHi : titleEn}
      className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="bg-[#007DA8] px-4 py-2.5 dark:bg-[#014F6E]">
        <h2 className="font-display text-base font-bold tracking-tight text-white">
          {isHi ? titleHi : titleEn}
        </h2>
      </div>
      <ul className="divide-y divide-slate-200/90 px-4 dark:divide-slate-800">
        {visible.map((post) => (
          <li key={post.id} className="py-2.5">
            <a
              href={`/jobs/${post.slug}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(`/jobs/${post.slug}`);
              }}
              className="group block text-[13.5px] font-medium leading-snug text-slate-800 transition-colors hover:text-[#007DA8] dark:text-slate-200 dark:hover:text-[#01E8FC]"
            >
              <span className="line-clamp-2">{lang === 'hi' ? post.titleHi || post.titleEn : post.titleEn}</span>
            </a>
          </li>
        ))}
      </ul>
      <div className="border-t border-slate-100 bg-slate-50/80 px-4 py-2 text-right dark:border-slate-800 dark:bg-slate-950/40">
        <button
          type="button"
          onClick={() => navigate('/jobs')}
          className="inline-flex items-center gap-1 text-xs font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer"
        >
          <span>{isHi ? 'सभी अपडेट्स देखें' : 'All Updates'}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </section>
  );
};
