import React from 'react';
import {
  Briefcase,
  ChevronRight,
  Download,
  FileText,
  FolderKanban,
  HelpCircle,
  Timer,
} from 'lucide-react';
import { CA_TOPIC_CATEGORIES } from '../../shared/currentAffairs';
import type { CurrentAffairPost } from '../../shared/types';
import { isHindiLike, useApp } from '../context/AppContext';

export interface SidebarJobItem {
  id: string;
  slug: string;
  type: string;
  titleEn: string;
  titleHi: string;
  lastDate?: string;
  badgeTag?: string;
}

interface CaRightSidebarProps {
  latestDate?: string | null;
  topicCounts?: Array<{ key: string; labelEn: string; labelHi: string; count: number }>;
  recentPosts?: CurrentAffairPost[];
  latestJobs?: SidebarJobItem[];
  activeCategory?: string;
  onSelectCategory?: (category: string) => void;
}

/**
 * Sticky 5-Module Editorial Right Sidebar for Current Affairs Hub, Single-Date, and Detail pages:
 * 1. Quick HTML Downloads (Daily EN/HI, Weekly, Monthly .html)
 * 2. Practice Quiz & Instant Timed Mock Tests
 * 3. Topic Categories (12 exam subjects)
 * 4. Recent Current Affairs Posts
 * 5. Latest Jobs / Exam Updates
 */
export const CaRightSidebar: React.FC<CaRightSidebarProps> = ({
  latestDate,
  topicCounts,
  recentPosts = [],
  latestJobs = [],
  activeCategory,
  onSelectCategory,
}) => {
  const { lang, navigate } = useApp();
  const isHi = isHindiLike(lang);
  const topics = topicCounts && topicCounts.length > 0
    ? topicCounts
    : CA_TOPIC_CATEGORIES.map((t) => ({ ...t, count: 0 }));

  const dateParam = latestDate ? `&date=${encodeURIComponent(latestDate)}` : '';

  const downloadLinks = [
    {
      labelEn: 'Daily Current Affairs 2026 (English .HTML)',
      labelHi: 'डेली करंट अफेयर्स 2026 (English .HTML)',
      href: `/api/public/current-affairs/export.html?period=daily${dateParam}&lang=en`,
    },
    {
      labelEn: 'Daily Current Affairs 2026 (Hindi .HTML)',
      labelHi: 'डेली करंट अफेयर्स 2026 (हिंदी .HTML)',
      href: `/api/public/current-affairs/export.html?period=daily${dateParam}&lang=hi`,
    },
    {
      labelEn: 'Weekly Current Affairs Digest (.HTML)',
      labelHi: 'साप्ताहिक करंट अफेयर्स डाइजेस्ट (.HTML)',
      href: '/api/public/current-affairs/export.html?period=weekly&lang=bilingual',
    },
    {
      labelEn: 'Monthly Magazine Compilation (.HTML)',
      labelHi: 'मासिक मैगज़ीन संकलन (.HTML)',
      href: '/api/public/current-affairs/export.html?period=monthly&lang=bilingual',
    },
  ];

  return (
    <aside
      aria-label={isHi ? 'करंट अफेयर्स साइडबार' : 'Current Affairs Sidebar'}
      className="space-y-5 lg:sticky lg:top-[124px]"
    >
      {/* Widget 1: Quick Offline HTML Downloads */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between bg-[#007DA8] px-4 py-2.5 text-white dark:bg-[#014F6E]">
          <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide">
            <Download className="h-3.5 w-3.5" />
            <span>{isHi ? 'ऑफ़लाइन HTML डाउनलोड' : 'Offline HTML Downloads'}</span>
          </h2>
          <button
            type="button"
            onClick={() => navigate('/current-affairs?tab=download')}
            className="text-[11px] font-semibold text-cyan-100 hover:text-white underline-offset-2 hover:underline cursor-pointer"
          >
            {isHi ? 'सभी' : 'All'}
          </button>
        </div>
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {downloadLinks.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                download
                className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-cyan-50/70 hover:text-[#007DA8] dark:text-slate-200 dark:hover:bg-slate-800/80 dark:hover:text-[#01E8FC]"
              >
                <span className="flex items-start gap-2 min-w-0">
                  <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#007DA8] dark:text-[#01E8FC]" />
                  <span className="leading-snug">{isHi ? item.labelHi : item.labelEn}</span>
                </span>
                <Download className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </a>
            </li>
          ))}
        </ul>
      </section>

      {/* Widget 2: Practice Quiz & Instant Timed Mock Test */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="bg-[#00122E] px-4 py-2.5 text-white dark:bg-slate-800">
          <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide">
            <Timer className="h-3.5 w-3.5 text-[#01E8FC]" />
            <span>{isHi ? 'क्विज़ और लाइव मॉक टेस्ट' : 'Quiz & Timed Mock Tests'}</span>
          </h2>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <button
            type="button"
            onClick={() => navigate('/current-affairs?tab=mock_test')}
            className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer"
          >
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                {isHi ? 'इंस्टेंट टाइमड मॉक टेस्ट (बिना लॉगिन)' : 'Instant Timed Mock Test (No Login)'}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {isHi ? 'नेगेटिव मार्किंग टॉगल · स्कोरकार्ड व समीक्षा' : 'Negative marking toggle · Live timer & scorecard'}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#007DA8] dark:text-[#01E8FC]" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/current-affairs?tab=quiz')}
            className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer"
          >
            <div>
              <p className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                <HelpCircle className="h-3.5 w-3.5 text-[#007DA8] dark:text-[#01E8FC]" />
                <span>{isHi ? 'दैनिक MCQ अभ्यास क्विज़' : 'Daily Practice MCQ Quiz'}</span>
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {isHi ? 'तुरंत सही उत्तर और व्याख्या देखें' : 'Instant answer check with bilingual explanations'}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#007DA8] dark:text-[#01E8FC]" />
          </button>
        </div>
      </section>

      {/* Widget 3: Topic Categories */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="bg-[#007DA8] px-4 py-2.5 text-white dark:bg-[#014F6E]">
          <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide">
            <FolderKanban className="h-3.5 w-3.5" />
            <span>{isHi ? 'विषयवार करंट अफेयर्स' : 'Topic Categories'}</span>
          </h2>
        </div>
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {topics.map((topic) => {
            const isActive = activeCategory && activeCategory.toLowerCase() === topic.key.toLowerCase();
            return (
              <li key={topic.key}>
                <button
                  type="button"
                  onClick={() => {
                    if (onSelectCategory) {
                      onSelectCategory(topic.key);
                    } else {
                      navigate(`/current-affairs?tab=important&category=${encodeURIComponent(topic.key)}`);
                    }
                  }}
                  className={`flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-cyan-50 font-bold text-[#007DA8] dark:bg-cyan-950/50 dark:text-[#01E8FC]'
                      : 'font-medium text-slate-700 hover:bg-slate-50 hover:text-[#007DA8] dark:text-slate-200 dark:hover:bg-slate-800/70 dark:hover:text-[#01E8FC]'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <ChevronRight className="h-3 w-3 shrink-0 text-slate-400" />
                    <span className="truncate">{isHi ? topic.labelHi : topic.labelEn}</span>
                  </span>
                  {topic.count > 0 && (
                    <span className="font-mono-tabular shrink-0 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {topic.count}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Widget 4: Recent Current Affairs Posts */}
      {recentPosts.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="bg-slate-900 px-4 py-2.5 text-white dark:bg-slate-800">
            <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide">
              <FileText className="h-3.5 w-3.5 text-[#01E8FC]" />
              <span>{isHi ? 'हालिया करंट अफेयर्स' : 'Recent Current Affairs'}</span>
            </h2>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentPosts.slice(0, 6).map((post) => (
              <li key={post.id}>
                <a
                  href={`/current-affairs/${post.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(`/current-affairs/${post.slug}`);
                  }}
                  className="block px-4 py-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70"
                >
                  <p className="line-clamp-2 text-xs font-semibold leading-snug text-slate-800 hover:text-[#007DA8] dark:text-slate-100 dark:hover:text-[#01E8FC]">
                    {isHi ? post.headlineHi || post.headlineEn : post.headlineEn}
                  </p>
                  <p className="mt-1 font-mono-tabular text-[10.5px] text-slate-500 dark:text-slate-400">
                    {post.date} · {post.category}
                  </p>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Widget 5: Latest Jobs / Exam Updates */}
      {latestJobs.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between bg-[#007DA8] px-4 py-2.5 text-white dark:bg-[#014F6E]">
            <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide">
              <Briefcase className="h-3.5 w-3.5" />
              <span>{isHi ? 'लेटेस्ट जॉब्स व परीक्षा' : 'Latest Jobs & Exams'}</span>
            </h2>
            <button
              type="button"
              onClick={() => navigate('/jobs')}
              className="text-[11px] font-semibold text-cyan-100 hover:text-white underline-offset-2 hover:underline cursor-pointer"
            >
              {isHi ? 'सभी जॉब्स' : 'All Jobs'}
            </button>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {latestJobs.slice(0, 6).map((job) => (
              <li key={job.id}>
                <a
                  href={`/jobs/${job.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(`/jobs/${job.slug}`);
                  }}
                  className="block px-4 py-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70"
                >
                  <p className="line-clamp-2 text-xs font-semibold leading-snug text-slate-800 hover:text-[#007DA8] dark:text-slate-100 dark:hover:text-[#01E8FC]">
                    {isHi ? job.titleHi || job.titleEn : job.titleEn}
                  </p>
                  {job.lastDate && job.lastDate !== 'TBD' && (
                    <p className="mt-1 font-mono-tabular text-[10.5px] text-slate-500 dark:text-slate-400">
                      {isHi ? 'अंतिम तिथि:' : 'Last Date:'} {job.lastDate}
                    </p>
                  )}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
};
