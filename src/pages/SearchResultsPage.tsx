import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Search, Sparkles } from 'lucide-react';
import { formatSafeDate } from '../../shared/utils';
import { MicroDateCaption } from '../components/MicroDateCaption';
import { isHindiLike, useApp } from '../context/AppContext';
import { fetchPublicJson } from '../lib/api';
import { applyRouteSeo } from '../utils/seo';

interface UnifiedSearchResultItem {
  id: string;
  category: 'job' | 'syllabus' | 'current_affair' | 'exam_prep' | 'mock_test' | 'module';
  titleEn: string;
  titleHi: string;
  snippetEn: string;
  snippetHi: string;
  href?: string;
  url?: string;
  breadcrumb: string;
  date?: string;
  dateIso?: string;
  badgeLabel?: string;
  badge?: string;
}

interface SearchRecentPost {
  id: string;
  titleEn: string;
  titleHi?: string;
  href: string;
  breadcrumb?: string;
  date?: string;
  category?: string;
}

interface SearchPageResponse {
  query: string;
  tokens: string[];
  category: string;
  page: number;
  limit: number;
  totalCount: number;
  filteredTotal: number;
  totalPages: number;
  categoryCounts: Record<string, number>;
  results: UnifiedSearchResultItem[];
  recentPosts?: SearchRecentPost[];
}

const QUICK_POPULAR = ['SSC CGL', 'RRB NTPC', 'BPSC', 'Bihar Police', 'Syllabus', 'Admit Card', 'Physics', 'Polity'];

/** Safe React JSX keyword highlighter — ZERO dangerouslySetInnerHTML */
function HighlightedText({ text, tokens }: { text: string; tokens: string[] }) {
  if (!text || !tokens.length) return <>{text}</>;
  const escaped = tokens
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!escaped.length) return <>{text}</>;
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <mark
            key={idx}
            className="rounded bg-amber-100 px-0.5 font-bold text-slate-900 dark:bg-cyan-900/60 dark:text-[#01E8FC]"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

const CATEGORY_TABS: Array<{ id: string; labelEn: string; labelHi: string }> = [
  { id: 'all', labelEn: 'All', labelHi: 'सभी' },
  { id: 'job', labelEn: 'Jobs', labelHi: 'जॉब्स' },
  { id: 'syllabus', labelEn: 'Syllabus', labelHi: 'सिलेबस' },
  { id: 'current_affair', labelEn: 'Current Affairs', labelHi: 'करंट अफेयर्स' },
  { id: 'exam_prep', labelEn: 'Exam Prep', labelHi: 'एग्ज़ाम प्रेप' },
  { id: 'mock_test', labelEn: 'Mock Tests', labelHi: 'मॉक टेस्ट' },
  { id: 'module', labelEn: 'More', labelHi: 'अन्य' },
];

export const SearchResultsPage: React.FC = () => {
  const { searchParams, navigate, lang, liveDataVersion } = useApp();
  const isHi = isHindiLike(lang);

  const urlQuery = (searchParams.get('q') || '').trim();
  const urlCategory = (searchParams.get('category') || 'all').trim();
  const urlPage = Math.max(1, Number(searchParams.get('page') || '1') || 1);

  const [inputValue, setInputValue] = useState(urlQuery);
  const [data, setData] = useState<SearchPageResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setInputValue(urlQuery);
    applyRouteSeo({
      title: urlQuery ? `Search: ${urlQuery}` : 'Search Jobs, Syllabus, Current Affairs & Free AI Hub',
      description: urlQuery
        ? `Verified NextGenEra AI Cyber search results for "${urlQuery}" across Govt/Private Jobs, Syllabus, Daily Current Affairs, PYQ Mock Tests & Free AI Hub.`
        : 'Search across verified Sarkari Jobs, Private Tech Openings, Official Syllabus, Daily Current Affairs, PYQ Mock Tests & 42+ Free AI Models.',
      canonicalPath: urlQuery ? `/search?q=${encodeURIComponent(urlQuery)}` : '/search',
    });
  }, [urlQuery]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const qs = new URLSearchParams({
      q: urlQuery,
      category: urlCategory,
      page: String(urlPage),
      limit: '10',
    });
    fetchPublicJson<SearchPageResponse>(`/api/public/search?${qs.toString()}`, controller.signal)
      .then((res) => setData(res))
      .catch(() => undefined)
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [urlQuery, urlCategory, urlPage, liveDataVersion]);

  const pushSearchUrl = (nextQ: string, nextCat = 'all', nextPage = 1) => {
    const qs = new URLSearchParams();
    if (nextQ.trim()) qs.set('q', nextQ.trim());
    if (nextCat && nextCat !== 'all') qs.set('category', nextCat);
    if (nextPage > 1) qs.set('page', String(nextPage));
    const str = qs.toString();
    navigate(str ? `/search?${str}` : '/search');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    pushSearchUrl(inputValue, 'all', 1);
  };

  const tokens = useMemo(
    () => data?.tokens || urlQuery.split(/\s+/).filter(Boolean),
    [data, urlQuery]
  );

  const pageNumbers = useMemo(() => {
    const total = data?.totalPages || 1;
    const pages: number[] = [];
    const start = Math.max(1, urlPage - 3);
    const end = Math.min(total, start + 6);
    for (let i = start; i <= end; i += 1) pages.push(i);
    return pages;
  }, [data?.totalPages, urlPage]);

  const recentPosts = data?.recentPosts || [];

  return (
    <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6 md:py-8" data-testid="search-results-page">
      {/* Top Search Box */}
      <form onSubmit={handleSubmit} className="mb-6">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#007DA8] dark:text-[#01E8FC]" />
            <input
              type="search"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={
                isHi
                  ? 'SSC, RRB, BPSC, सिलेबस, करंट अफेयर्स या मॉक टेस्ट खोजें...'
                  : 'Search SSC, RRB, BPSC, syllabus, current affairs, mock tests...'
              }
              aria-label={isHi ? 'पोर्टल में खोजें' : 'Search inside NextGenEra Portal'}
              className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-11 pr-4 text-sm font-medium text-slate-900 shadow-2xs outline-none transition-colors focus:border-[#007DA8] focus:ring-2 focus:ring-[#007DA8]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-[#01E8FC]"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#007DA8] px-6 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#006285] cursor-pointer"
          >
            <Search className="h-4 w-4" />
            <span>{isHi ? 'खोजें' : 'Search'}</span>
          </button>
        </div>
      </form>

      {/* Main 2-Column Google-Style Layout (8-Col Results + 4-Col Recent Posts Sidebar) */}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          {/* Heading + Count */}
          <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              {urlQuery
                ? isHi
                  ? `“${urlQuery}” के सर्च परिणाम`
                  : `Search Results for ${urlQuery}`
                : isHi
                  ? 'NextGenEra पोर्टल सर्च'
                  : 'NextGenEra Portal Search'}
            </h1>
            {urlQuery && data && (
              <p className="mt-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                {isHi ? (
                  <>
                    पोर्टल के अंदर कुल <strong className="font-mono-tabular text-slate-900 dark:text-white">{data.filteredTotal}</strong> सत्यापित परिणाम मिले
                  </>
                ) : (
                  <>
                    Showing <strong className="font-mono-tabular text-slate-900 dark:text-white">{data.filteredTotal}</strong> verified internal portal results
                  </>
                )}
              </p>
            )}

            {/* Category Filter Tabs */}
            {urlQuery && (
              <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {CATEGORY_TABS.map((tab) => {
                  const active = urlCategory === tab.id;
                  const count = data?.categoryCounts?.[tab.id] ?? 0;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => pushSearchUrl(urlQuery, tab.id, 1)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#007DA8] text-white dark:bg-[#01E8FC] dark:text-slate-950'
                          : 'border border-slate-200 bg-white text-slate-700 hover:border-[#007DA8]/60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      <span>{isHi ? tab.labelHi : tab.labelEn}</span>
                      {data && (
                        <span className="font-mono-tabular text-[10.5px] opacity-80">{count}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Empty Prompt State (No query yet) */}
          {!urlQuery && (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#007DA8] dark:text-[#01E8FC]">
                <Sparkles className="h-4 w-4" />
                <span>{isHi ? 'लोकप्रिय सर्च (Popular Searches)' : 'Popular Portal Searches'}</span>
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {QUICK_POPULAR.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => pushSearchUrl(term, 'all', 1)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-[#01E8FC] cursor-pointer"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Loading Skeleton */}
          {urlQuery && loading && (
            <div className="mt-5 space-y-5">
              {[1, 2, 3, 4, 5].map((n) => (
                <div
                  key={n}
                  className="h-24 animate-pulse rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900"
                />
              ))}
            </div>
          )}

          {/* Zero Results State */}
          {urlQuery && !loading && data && data.results.length === 0 && (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {isHi ? `“${urlQuery}” से जुड़ा कोई परिणाम नहीं मिला` : `No matching results for "${urlQuery}"`}
              </p>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                {isHi
                  ? 'कृपया छोटा कीवर्ड ट्राई करें (जैसे SSC, RRB, BPSC, Syllabus, Admit Card) या ऊपर से "सभी" टैब चुनें।'
                  : 'Try a shorter keyword like SSC, RRB, BPSC, Syllabus, or switch back to the All tab.'}
              </p>
              {urlCategory !== 'all' && (
                <button
                  type="button"
                  onClick={() => pushSearchUrl(urlQuery, 'all', 1)}
                  className="mt-4 rounded-lg bg-[#007DA8] px-4 py-2 text-xs font-bold text-white hover:bg-[#006285] cursor-pointer"
                >
                  {isHi ? 'सभी श्रेणियों में खोजें' : 'Search All Categories'}
                </button>
              )}
            </div>
          )}

          {/* Google-Style Clean Vertical Result Feed (10 per page) */}
          {urlQuery && !loading && data && data.results.length > 0 && (
            <div className="mt-5 divide-y divide-slate-200/80 rounded-2xl border border-slate-200 bg-white px-5 py-2 shadow-2xs dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
              {data.results.map((item) => {
                const targetHref = item.href || item.url || '/';
                const title = lang === 'hi' ? item.titleHi || item.titleEn : item.titleEn;
                const snippet = isHi ? item.snippetHi || item.snippetEn : item.snippetEn;
                const rawDate = item.date || item.dateIso;
                const dateDisplay = rawDate ? formatSafeDate(rawDate, lang) : '';
                const badgeText = item.badgeLabel || item.badge;

                return (
                  <article key={`${item.category}-${item.id}`} className="py-4 first:pt-3 last:pb-3">
                    {/* Clickable Google-Style Blue/Cyan Title */}
                    <h2 className="font-display text-base font-bold leading-snug sm:text-lg">
                      <a
                        href={targetHref}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(targetHref);
                        }}
                        className="text-[#1a0dab] hover:underline dark:text-[#38BDF8]"
                      >
                        <HighlightedText text={title} tokens={tokens} />
                      </a>
                    </h2>

                    {/* Breadcrumb URL Line */}
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400">
                      <span className="font-medium">{item.breadcrumb}</span>
                      {badgeText && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {badgeText}
                        </span>
                      )}
                    </div>

                    {/* Publish Date + Keyword-Highlighted Excerpt */}
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-[13.5px]">
                      {dateDisplay && (
                        <span className="font-mono-tabular font-semibold text-slate-500 dark:text-slate-400">
                          {dateDisplay} —{' '}
                        </span>
                      )}
                      <HighlightedText text={snippet} tokens={tokens} />
                    </p>
                    {rawDate && <MicroDateCaption date={rawDate} lang={lang} />}
                  </article>
                );
              })}
            </div>
          )}

          {/* Numbered Pagination (1 2 3 ...) */}
          {urlQuery && data && data.totalPages > 1 && (
            <nav
              aria-label="Search pagination"
              className="mt-6 flex flex-wrap items-center justify-center gap-1.5"
            >
              <button
                type="button"
                disabled={urlPage <= 1}
                onClick={() => pushSearchUrl(urlQuery, urlCategory, urlPage - 1)}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-[#007DA8] disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>{isHi ? 'पिछला' : 'Prev'}</span>
              </button>

              {pageNumbers.map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => pushSearchUrl(urlQuery, urlCategory, num)}
                  className={`font-mono-tabular h-9 min-w-[36px] rounded-lg border px-2.5 text-xs font-bold transition-colors cursor-pointer ${
                    num === urlPage
                      ? 'border-[#007DA8] bg-[#007DA8] text-white dark:border-[#01E8FC] dark:bg-[#01E8FC] dark:text-slate-950'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-[#007DA8] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  {num}
                </button>
              ))}

              <button
                type="button"
                disabled={urlPage >= data.totalPages}
                onClick={() => pushSearchUrl(urlQuery, urlCategory, urlPage + 1)}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-[#007DA8] disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
              >
                <span>{isHi ? 'अगला' : 'Next'}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </nav>
          )}
        </div>

        {/* Right Sticky Sidebar: Recent Posts + Quick Portal Sections */}
        <aside className="min-w-0 lg:col-span-4">
          <div className="space-y-5 lg:sticky lg:top-24">
            {recentPosts.length > 0 && (
              <section
                aria-label={isHi ? 'ताज़ा पोस्ट्स (Recent Posts)' : 'Recent Posts'}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="bg-[#007DA8] px-4 py-2.5 dark:bg-[#014F6E]">
                  <h2 className="font-display text-base font-bold tracking-tight text-white">
                    {isHi ? 'ताज़ा पोस्ट्स (Recent Posts)' : 'Recent Posts'}
                  </h2>
                </div>
                <ul className="divide-y divide-slate-200/80 px-4 dark:divide-slate-800">
                  {recentPosts.map((post) => (
                    <li key={post.id} className="py-2.5">
                      <a
                        href={post.href}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(post.href);
                        }}
                        className="group block text-[13px] font-semibold leading-snug text-slate-800 transition-colors hover:text-[#007DA8] dark:text-slate-200 dark:hover:text-[#01E8FC]"
                      >
                        <span className="line-clamp-2">
                          {lang === 'hi' ? post.titleHi || post.titleEn : post.titleEn}
                        </span>
                      </a>
                      {post.date && (
                        <p className="mt-0.5 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                          {formatSafeDate(post.date, lang)}
                        </p>
                      )}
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
            )}

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-bold uppercase tracking-wide text-[#007DA8] dark:text-[#01E8FC]">
                {isHi ? 'सीधे सेक्शन पर जाएँ' : 'Quick Portal Sections'}
              </p>
              <div className="mt-3 space-y-2">
                {[
                  { href: '/jobs?sector=govt', label: isHi ? 'सरकारी नौकरी हब (Govt Jobs)' : 'Govt Jobs Hub' },
                  { href: '/jobs?sector=govt&type=syllabus', label: isHi ? 'ऑफिशियल सिलेबस (Syllabus)' : 'Official Syllabus Archive' },
                  { href: '/current-affairs', label: isHi ? 'एग्ज़ाम प्रेप व करंट अफेयर्स' : 'Exam Prep & Current Affairs' },
                  { href: '/team', label: isHi ? 'हमारी टीम से मिलें (Meet Our Team)' : 'Meet Our Team' },
                ].map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(link.href);
                    }}
                    className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#007DA8]/60 hover:text-[#007DA8] dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-200 dark:hover:text-[#01E8FC]"
                  >
                    <span>{link.label}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
