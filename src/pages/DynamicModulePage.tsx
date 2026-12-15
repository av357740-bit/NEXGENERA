import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Bookmark, CheckCircle2, ExternalLink, Pin, Share2 } from 'lucide-react';
import type { DynamicEntry, DynamicModule } from '../../shared/types';
import { sanitizeUrl } from '../../shared/utils';
import { MicroDateCaption } from '../components/MicroDateCaption';
import { ProFilterBar } from '../components/ProFilterBar';
import { isHindiLike, useApp } from '../context/AppContext';
import { fetchPublicJson } from '../lib/api';
import { recordRecentlyViewed } from '../utils/recentlyViewed';
import { applyRouteSeo } from '../utils/seo';

export const DynamicModulePage: React.FC<{ moduleKey: string; slug?: string }> = ({ moduleKey, slug }) => {
  const { navigate, lang, isBookmarked, toggleBookmark, shareItem, bookmarks, liveDataVersion } = useApp();
  const [mod, setMod] = useState<DynamicModule | null>(null);
  const [items, setItems] = useState<DynamicEntry[]>([]);
  const [entry, setEntry] = useState<DynamicEntry | null>(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('latest');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    if (!mod || mod.key !== moduleKey) setLoading(true);
    if (slug) {
      fetchPublicJson<{ module: DynamicModule; entry: DynamicEntry }>(
        `/api/public/modules/${encodeURIComponent(moduleKey)}/${encodeURIComponent(slug)}`,
        controller.signal
      )
        .then((res) => {
          setMod(res.module);
          setEntry(res.entry);
        })
        .catch(() => {
          // Offline fallback: check saved bookmarks!
          const saved = bookmarks.find(
            (b) => b.type === 'dynamic_entry' && b.slug === slug && b.cachedData
          );
          if (saved?.cachedData) {
            const cachedEntry = saved.cachedData as DynamicEntry;
            setEntry(cachedEntry);
            setMod({
              key: moduleKey,
              titleEn: saved.subtitle || moduleKey,
              titleHi: saved.subtitle || moduleKey,
              descriptionEn: '',
              descriptionHi: '',
              icon: 'layers',
              accentColor: '#2563EB',
              enabled: true,
              order: 1,
              createdAt: saved.savedAt,
              updatedAt: saved.savedAt,
            });
          } else {
            setEntry(null);
          }
        })
        .finally(() => setLoading(false));
    } else {
      const qs = new URLSearchParams({ sort });
      fetchPublicJson<{ module: DynamicModule; items: DynamicEntry[] }>(
        `/api/public/modules/${encodeURIComponent(moduleKey)}?${qs.toString()}`,
        controller.signal
      )
        .then((res) => {
          setMod(res.module);
          setItems(res.items);
          setEntry(null);
        })
        .catch(() => setMod(null))
        .finally(() => setLoading(false));
    }
    return () => controller.abort();
  }, [moduleKey, slug, sort, bookmarks, liveDataVersion]);

  useEffect(() => {
    if (!mod) return;
    if (slug && entry) {
      recordRecentlyViewed({
        id: entry.id,
        type: 'module',
        titleEn: entry.titleEn,
        titleHi: entry.titleHi || entry.titleEn,
        href: `/m/${mod.key}/${entry.slug}`,
        badge: mod.titleEn,
      });
      applyRouteSeo({
        title: `${entry.titleEn} — ${mod.titleEn}`,
        description: entry.summaryEn || entry.titleEn,
        canonicalPath: `/m/${mod.key}/${entry.slug}`,
        keywords: `${entry.titleEn}, ${mod.titleEn}, Official Portal Guide, NextGenEra AI Cyber`,
      });
    } else {
      applyRouteSeo({
        title: `${mod.titleEn} (${mod.titleHi})`,
        description: mod.descriptionEn || `${mod.titleEn} verified updates and guides on NextGenEra AI Cyber.`,
        canonicalPath: `/m/${mod.key}`,
      });
    }
  }, [mod, slug, entry]);

  const filteredItems = useMemo(() => {
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter((item) =>
      `${item.titleEn} ${item.titleHi} ${item.summaryEn} ${item.summaryHi}`.toLowerCase().includes(q)
    );
  }, [items, search]);

  const sortOptions = useMemo(
    () => [
      { value: 'latest', label: isHindiLike(lang) ? 'नवीनतम पहले' : 'Newest First' },
      { value: 'updated', label: isHindiLike(lang) ? 'हाल ही में अपडेट' : 'Recently Updated' },
      { value: 'oldest', label: isHindiLike(lang) ? 'पुराने पहले' : 'Oldest First' },
    ],
    [lang]
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-8">
        <div className="h-32 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
      </div>
    );
  }

  if (!mod) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          {isHindiLike(lang) ? 'मॉड्यूल उपलब्ध नहीं है' : 'Module not found'}
        </h1>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-4 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
        >
          {isHindiLike(lang) ? 'होम पर वापस जाएँ' : 'Back to Home'}
        </button>
      </div>
    );
  }

  if (slug && entry) {
    const safeUrl = sanitizeUrl(entry.officialUrl);
    const highlights = isHindiLike(lang) ? entry.highlightsHi : entry.highlightsEn;
    return (
      <article className="mx-auto max-w-3xl overflow-x-clip px-4 py-6 sm:px-6 md:py-10">
        <button
          type="button"
          onClick={() => navigate(`/m/${mod.key}`)}
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{isHindiLike(lang) ? mod.titleHi : mod.titleEn}</span>
        </button>

        <header className="border-b border-slate-200 pb-6 dark:border-slate-800">
          {entry.sourceVerified && (
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isHindiLike(lang) ? 'सत्यापित आधिकारिक जानकारी' : 'Verified Official Information'}
            </p>
          )}
          <h1 className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
            {isHindiLike(lang) ? entry.titleHi : entry.titleEn}
          </h1>
          <p className="mt-2.5 text-base leading-relaxed text-slate-600 dark:text-slate-300">
            {isHindiLike(lang) ? entry.summaryHi : entry.summaryEn}
          </p>
        </header>

        {Object.keys(entry.metadata || {}).length > 0 && (
          <dl className="mt-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900">
            {Object.entries(entry.metadata).map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-slate-500 dark:text-slate-400">{k}</dt>
                <dd className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">{v}</dd>
              </div>
            ))}
          </dl>
        )}

        {highlights.length > 0 && (
          <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {isHindiLike(lang) ? 'मुख्य विशेषताएँ' : 'Key Highlights'}
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
              {highlights.map((h, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-blue-600">•</span>
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="mt-6 text-base leading-loose text-slate-700 dark:text-slate-300">
          {isHindiLike(lang) ? entry.bodyHi : entry.bodyEn}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {safeUrl && (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <span>{isHindiLike(lang) ? 'आधिकारिक पोर्टल खोलें' : 'Visit Official Portal'}</span>
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
          <button
            type="button"
            onClick={() =>
              toggleBookmark({
                type: 'dynamic_entry',
                id: entry.id,
                slug: entry.slug,
                moduleKey: mod.key,
                titleEn: entry.titleEn,
                titleHi: entry.titleHi,
                subtitle: mod.titleEn,
                cachedData: entry,
              })
            }
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Bookmark className="h-4 w-4" />
            <span>
              {isBookmarked('dynamic_entry', entry.id)
                ? isHindiLike(lang)
                  ? 'सेव्ड'
                  : 'Saved'
                : isHindiLike(lang)
                  ? 'सेव करें'
                  : 'Save'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void shareItem(entry.titleEn, `/m/${mod.key}/${entry.slug}`)}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Share2 className="h-4 w-4" />
            <span>{isHindiLike(lang) ? 'शेयर' : 'Share'}</span>
          </button>
        </div>
      </article>
    );
  }

  return (
    <div className="mx-auto max-w-6xl overflow-x-clip px-4 py-6 sm:px-6 md:py-8">
      <div className="mb-5">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{isHindiLike(lang) ? 'होम' : 'Home'}</span>
        </button>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          {isHindiLike(lang) ? mod.titleHi : mod.titleEn}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {isHindiLike(lang) ? mod.descriptionHi : mod.descriptionEn}
        </p>
      </div>

      <ProFilterBar
        accent="indigo"
        lang={lang}
        search={search}
        searchPlaceholder={isHindiLike(lang) ? 'इस मॉड्यूल में खोजें...' : 'Search inside this module...'}
        onSearchChange={setSearch}
        sortOptions={sortOptions}
        sortValue={sort}
        onSortChange={setSort}
        totalCount={filteredItems.length}
        loading={loading}
        onResetAll={() => {
          setSearch('');
          setSort('latest');
        }}
      />

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {filteredItems.length === 0 ? (
          <div className="col-span-full rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
            {isHindiLike(lang) ? 'इस मॉड्यूल में कोई पोस्ट नहीं मिली।' : 'No entries found in this module.'}
          </div>
        ) : (
          filteredItems.map((item) => (
            <article
              key={item.id}
              className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900"
            >
              {item.pinned && (
                <p className="mb-1 inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                  <Pin className="h-3 w-3" />
                  {isHindiLike(lang) ? 'पिन किया गया' : 'PINNED'}
                </p>
              )}
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                <a
                  href={`/m/${mod.key}/${item.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(`/m/${mod.key}/${item.slug}`);
                  }}
                  className="block text-left hover:text-indigo-700 dark:hover:text-indigo-400"
                >
                  {isHindiLike(lang) ? item.titleHi : item.titleEn}
                </a>
              </h2>
              <p className="mt-2 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">
                {isHindiLike(lang) ? item.summaryHi : item.summaryEn}
              </p>
              <MicroDateCaption date={item.publishedAt || item.createdAt} fallbackDate={item.updatedAt} lang={lang} />
              <a
                href={`/m/${mod.key}/${item.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/m/${mod.key}/${item.slug}`);
                }}
                className="mt-3 inline-block text-xs font-semibold text-indigo-700 hover:underline dark:text-indigo-400"
              >
                {isHindiLike(lang) ? 'पूरा विवरण पढ़ें →' : 'Read Full Details →'}
              </a>
            </article>
          ))
        )}
      </div>
    </div>
  );
};
