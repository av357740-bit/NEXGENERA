import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Briefcase, Clock, FileText, Layers, PlayCircle, Search, Sparkles, X } from 'lucide-react';
import type {
  CurrentAffairPost,
  DynamicEntry,
  ExplainerVideo,
  JobPost,
  SearchSuggestionItem,
} from '../../shared/types';
import { isHindiLike, useApp } from '../context/AppContext';
import { fetchPublicJson } from '../lib/api';

interface SearchResponse {
  query: string;
  tokens?: string[];
  totalCount?: number;
  suggestions?: SearchSuggestionItem[];
  jobs: JobPost[];
  currentAffairs: CurrentAffairPost[];
  videos: ExplainerVideo[];
  dynamicEntries: DynamicEntry[];
}

const RECENT_SEARCHES_KEY = 'nexgen_recent_searches_v1';
const TRENDING_CHIPS = ['SSC CGL', 'RRB NTPC', 'Bihar Police', 'Admit Card', 'ISRO', 'Scholarship'];

function loadRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string').slice(0, 6) : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(term: string): string[] {
  const clean = term.trim();
  if (clean.length < 2) return loadRecentSearches();
  const prev = loadRecentSearches().filter((x) => x.toLowerCase() !== clean.toLowerCase());
  const next = [clean, ...prev].slice(0, 6);
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

function renderHighlightedText(text: string, tokens: string[]): React.ReactNode {
  if (!text || !tokens.length) return text;
  const escaped = tokens
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!escaped.length) return text;
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark
        key={idx}
        className="rounded bg-cyan-100/90 px-0.5 font-bold text-[#005B7A] dark:bg-cyan-900/60 dark:text-[#01E8FC]"
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export const GlobalSearchModal: React.FC = () => {
  const { searchOpen, setSearchOpen, navigate, lang } = useApp();
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'jobs' | 'ca' | 'videos' | 'modules'>('all');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>(loadRecentSearches);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) {
      setRecentSearches(loadRecentSearches());
      setHighlightIdx(-1);
      window.setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
      setResults(null);
      setHighlightIdx(-1);
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(null);
      setHighlightIdx(-1);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const data = await fetchPublicJson<SearchResponse>(
          `/api/public/search?q=${encodeURIComponent(trimmed)}`,
          controller.signal
        );
        setResults(data);
        setHighlightIdx(-1);
      } catch {
        // Ignore abort
      } finally {
        setLoading(false);
      }
    }, 120);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, searchOpen]);

  const suggestions = useMemo(() => (results?.suggestions || []).slice(0, 5), [results]);
  const tokens = useMemo(() => results?.tokens || query.trim().split(/\s+/).filter(Boolean), [results, query]);

  // Unified keyboard-navigable list (suggestions first, then visible results)
  const navItems = useMemo<Array<{ id: string; url: string; text: string }>>(() => {
    if (!results) return [];
    const list: Array<{ id: string; url: string; text: string }> = [];
    for (const s of suggestions) {
      list.push({ id: s.id, url: s.url, text: s.text });
    }
    if (list.length === 0) {
      if (activeTab === 'all' || activeTab === 'jobs') {
        for (const j of results.jobs.slice(0, 6)) {
          list.push({ id: j.id, url: `/jobs/${j.slug}`, text: j.titleEn });
        }
      }
      if (activeTab === 'all' || activeTab === 'ca') {
        for (const c of results.currentAffairs.slice(0, 6)) {
          list.push({ id: c.id, url: `/current-affairs/${c.slug}`, text: c.headlineEn });
        }
      }
    }
    return list;
  }, [results, suggestions, activeTab]);

  if (!searchOpen) return null;

  const isHi = isHindiLike(lang);

  const go = (path: string, recordTerm?: string) => {
    if (recordTerm || query.trim()) {
      setRecentSearches(saveRecentSearch(recordTerm || query.trim()));
    }
    setSearchOpen(false);
    navigate(path);
  };

  const openFullSearchPage = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    go(`/search?q=${encodeURIComponent(trimmed)}`, trimmed);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      if (navItems.length > 0) {
        e.preventDefault();
        setHighlightIdx((prev) => (prev + 1) % navItems.length);
      }
    } else if (e.key === 'ArrowUp') {
      if (navItems.length > 0) {
        e.preventDefault();
        setHighlightIdx((prev) => (prev <= 0 ? navItems.length - 1 : prev - 1));
      }
    } else if (e.key === 'Tab' && suggestions.length > 0) {
      const target = highlightIdx >= 0 && suggestions[highlightIdx] ? suggestions[highlightIdx] : suggestions[0];
      if (target) {
        e.preventDefault();
        setQuery(target.text);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightIdx >= 0 && navItems[highlightIdx]) {
        const chosen = navItems[highlightIdx];
        go(chosen.url, query.trim() || chosen.text);
      } else if (query.trim()) {
        openFullSearchPage();
      }
    }
  };

  const totalCount =
    (results?.jobs.length || 0) +
    (results?.currentAffairs.length || 0) +
    (results?.videos.length || 0) +
    (results?.dynamicEntries.length || 0);

  const categoryBadge = (cat: SearchSuggestionItem['category']) => {
    if (cat === 'job') return { label: 'Jobs', cls: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' };
    if (cat === 'current_affair') return { label: 'Subjects', cls: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300' };
    if (cat === 'video') return { label: 'Videos', cls: 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300' };
    return { label: 'Modules', cls: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' };
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isHi ? 'पोर्टल खोज' : 'Portal Search'}
      data-testid="global-search-modal"
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-10 backdrop-blur-sm sm:pt-16"
      onClick={() => setSearchOpen(false)}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Google-Style Search Bar */}
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
          <Search className="h-5 w-5 shrink-0 text-[#007DA8] dark:text-[#01E8FC]" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder={
              isHi
                ? 'नौकरी, बिहार पुलिस, सिलेबस, एडमिट कार्ड, करंट अफेयर खोजें...'
                : 'Search jobs, Bihar Police, syllabus, admit cards, subjects...'
            }
            aria-label={isHi ? 'खोज बॉक्स' : 'Search input'}
            className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            aria-label="Close search"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category Filter Tabs (Always English for consistency) */}
        <div className="flex items-center justify-between gap-2 overflow-x-auto border-b border-slate-100 px-4 py-2 no-scrollbar dark:border-slate-800/80">
          <div className="flex items-center gap-1">
            {[
              { id: 'all', label: 'All', count: totalCount },
              { id: 'jobs', label: 'Jobs', count: results?.jobs.length || 0 },
              { id: 'ca', label: 'Subjects', count: results?.currentAffairs.length || 0 },
              { id: 'videos', label: 'Videos', count: results?.videos.length || 0 },
              { id: 'modules', label: 'Modules', count: results?.dynamicEntries.length || 0 },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#007DA8] text-white dark:bg-[#01E8FC] dark:text-slate-950 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
                {results && tab.count > 0 && (
                  <span className="ml-1.5 font-mono-tabular text-[10px] opacity-80">{tab.count}</span>
                )}
              </button>
            ))}
          </div>
          <span className="hidden sm:inline-flex items-center gap-1 text-[10px] text-slate-400 shrink-0">
            <kbd className="rounded border border-slate-200 px-1 py-0.5 font-mono-tabular dark:border-slate-700">↑↓</kbd>
            <kbd className="rounded border border-slate-200 px-1 py-0.5 font-mono-tabular dark:border-slate-700">Enter</kbd>
          </span>
        </div>

        <div className="max-h-[64vh] overflow-y-auto p-4">
          {/* Empty State: Recent + Trending Quick Chips */}
          {!query.trim() && (
            <div className="space-y-4 py-2">
              {recentSearches.length > 0 && (
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{isHi ? 'हाल की खोजें' : 'Recent Searches'}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setQuery(term)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <Sparkles className="h-3.5 w-3.5 text-[#007DA8] dark:text-[#01E8FC]" />
                  <span>{isHi ? 'लोकप्रिय खोजें' : 'Popular Searches'}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {TRENDING_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setQuery(chip)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#007DA8] hover:bg-cyan-50/50 hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-[#01E8FC] cursor-pointer"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {loading && (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {isHi ? 'खोजा जा रहा है...' : 'Searching...'}
            </div>
          )}

          {!loading && results && totalCount === 0 && suggestions.length === 0 && (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {isHi
                ? 'कोई मेल खाता परिणाम नहीं मिला। कृपया शब्द छोटा करके या अंग्रेज़ी/हिंदी में खोजें।'
                : 'No matching records found. Try fewer keywords or a related exam/department name.'}
            </div>
          )}

          {/* Google-Style Live Autocomplete Suggestions (2–5 rows) */}
          {!loading && suggestions.length > 0 && (
            <div className="mb-5" data-testid="search-suggestions">
              <p className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                <span>{isHi ? 'शीर्ष सुझाव (Live Suggestions)' : 'Top Live Suggestions'}</span>
                <span className="font-mono-tabular">{suggestions.length} matches</span>
              </p>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-slate-50/60 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/50">
                {suggestions.map((sug, idx) => {
                  const badge = categoryBadge(sug.category);
                  const active = idx === highlightIdx;
                  return (
                    <button
                      key={sug.id}
                      type="button"
                      onClick={() => go(sug.url, sug.text)}
                      onMouseEnter={() => setHighlightIdx(idx)}
                      className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors first:rounded-t-xl last:rounded-b-xl cursor-pointer ${
                        active
                          ? 'bg-cyan-50 dark:bg-cyan-950/50'
                          : 'hover:bg-white dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        <Search className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                            {renderHighlightedText(sug.text, tokens)}
                          </p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {sug.subtext}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${badge.cls}`}>
                          {badge.label}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Categorized Full Ranked Results */}
          {!loading && results && totalCount > 0 && (
            <div className="space-y-5">
              {(activeTab === 'all' || activeTab === 'jobs') && results.jobs.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {isHi ? 'भर्तियाँ व परीक्षाएँ' : 'Jobs & Recruitments'}
                  </p>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {results.jobs.map((j) => (
                      <button
                        key={j.id}
                        type="button"
                        onClick={() => go(`/jobs/${j.slug}`)}
                        className="flex w-full items-start gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                      >
                        <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {renderHighlightedText(isHi ? j.titleHi : j.titleEn, tokens)}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {isHi ? j.organizationHi : j.organizationEn} · {j.totalVacancies}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(activeTab === 'all' || activeTab === 'ca') && results.currentAffairs.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {isHi ? 'सब्जेक्ट्स / समसामयिकी' : 'Subjects / Current Affairs'}
                  </p>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {results.currentAffairs.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => go(`/current-affairs/${c.slug}`)}
                        className="flex w-full items-start gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                      >
                        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {renderHighlightedText(isHi ? c.headlineHi : c.headlineEn, tokens)}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {c.category} · {c.date}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(activeTab === 'all' || activeTab === 'videos') && results.videos.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {isHi ? 'एक्सप्लेनर वीडियो' : 'Explainer Videos'}
                  </p>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {results.videos.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => go(`/videos/${v.slug}`)}
                        className="flex w-full items-start gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                      >
                        <PlayCircle className="mt-0.5 h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {renderHighlightedText(isHi ? v.titleHi : v.titleEn, tokens)}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {v.topic} · {v.duration}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(activeTab === 'all' || activeTab === 'modules') && results.dynamicEntries.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {isHi ? 'अन्य डिजिटल सेवाएँ' : 'Additional Services'}
                  </p>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {results.dynamicEntries.map((e) => (
                      <button
                        key={e.id}
                        type="button"
                        onClick={() => go(`/m/${e.moduleKey}/${e.slug}`)}
                        className="flex w-full items-start gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                      >
                        <Layers className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {renderHighlightedText(isHi ? e.titleHi : e.titleEn, tokens)}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{e.moduleKey}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {/* Footer CTA to Open Full Google-Style Search Results Page */}
          {query.trim() && (
            <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
              <button
                type="button"
                onClick={openFullSearchPage}
                className="flex w-full items-center justify-between rounded-xl bg-cyan-50/80 px-4 py-2.5 text-xs font-bold text-[#014F6E] transition-colors hover:bg-cyan-100/80 dark:bg-cyan-950/50 dark:text-[#01E8FC] dark:hover:bg-cyan-950 cursor-pointer"
              >
                <span>
                  {isHi
                    ? `“${query.trim()}” के सभी परिणाम फुल सर्च पेज पर देखें`
                    : `View all results for "${query.trim()}" on full Search page`}
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
