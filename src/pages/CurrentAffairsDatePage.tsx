import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  ChevronRight,
  Download,
  ExternalLink,
  HelpCircle,
  Layers,
  Maximize2,
  Printer,
  Timer,
} from 'lucide-react';
import type { CaTemplateTheme, CurrentAffairPost } from '../../shared/types';
import { CaArticlePhoto, CaTemplateBanner } from '../components/CaTemplateBanner';
import { CaRightSidebar, type SidebarJobItem } from '../components/CaRightSidebar';
import { CurrentAffairsReadingMode } from '../components/CurrentAffairsReadingMode';
import { RelatedReadingWidget } from '../components/RelatedReadingWidget';
import { isHindiLike, useApp } from '../context/AppContext';
import { fetchPublicJson } from '../lib/api';
import { printExportUrl } from '../lib/printHtml';
import { pickNonRepeatingRelated, type RelatedReadingItem } from '../lib/relatedReading';

interface DateArchiveResponse {
  date: string;
  readableDateEn: string;
  readableDateHi: string;
  digest: {
    date: string;
    titleEn: string;
    titleHi: string;
    highlightEn: string;
    highlightHi: string;
    badgeLabel?: string;
    theme: CaTemplateTheme;
    imageUrl?: string;
    imageAlt?: string;
    imageOverlayText?: string;
    coverImageUrl?: string;
  };
  totalArticles: number;
  totalMcqs: number;
  categories: string[];
  items: CurrentAffairPost[];
  prevDate: string | null;
  nextDate: string | null;
  recentPosts: CurrentAffairPost[];
  latestJobs: SidebarJobItem[];
}

export const CurrentAffairsDatePage: React.FC<{ date: string }> = ({ date }) => {
  const { lang, navigate, liveDataVersion } = useApp();
  const [data, setData] = useState<DateArchiveResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [fullReadingMode, setFullReadingMode] = useState<boolean>(false);
  const [fullscreenBookOpen, setFullscreenBookOpen] = useState<boolean>(false);

  useEffect(() => {
    setSelectedCategory('all');
    setFullReadingMode(false);
    setFullscreenBookOpen(false);
  }, [date]);

  useEffect(() => {
    const controller = new AbortController();
    if (!data || data.date !== date) {
      setLoading(true);
    }
    fetchPublicJson<DateArchiveResponse>(
      `/api/public/current-affairs/date/${encodeURIComponent(date)}`,
      controller.signal
    )
      .then((res) => setData(res))
      .catch(() => {
        if (!controller.signal.aborted && (!data || data.date !== date)) {
          setData(null);
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [date, liveDataVersion]);

  const filteredItems = useMemo(() => {
    if (!data) return [];
    if (selectedCategory === 'all') return data.items;
    return data.items.filter((item) => item.category.toLowerCase() === selectedCategory.toLowerCase());
  }, [data, selectedCategory]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="h-8 w-72 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="aspect-video animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-36 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
            ))}
          </div>
          <div className="h-96 animate-pulse rounded-xl bg-slate-200 lg:col-span-4 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          {isHindiLike(lang) ? 'इस तिथि के लिए करंट अफेयर्स नहीं मिले' : 'No Current Affairs Found for This Date'}
        </h1>
        <button
          type="button"
          onClick={() => navigate('/current-affairs?tab=daily')}
          className="mt-4 rounded-lg bg-[#007DA8] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          {isHindiLike(lang) ? 'डेली करंट अफेयर्स पर वापस जाएँ' : 'Back to Daily Current Affairs'}
        </button>
      </div>
    );
  }

  const readableDate = isHindiLike(lang) ? data.readableDateHi : data.readableDateEn;
  const htmlExportEn = `/api/public/current-affairs/export.html?period=daily&date=${encodeURIComponent(data.date)}&lang=en`;
  const htmlExportHi = `/api/public/current-affairs/export.html?period=daily&date=${encodeURIComponent(data.date)}&lang=hi`;
  const htmlExportBi = `/api/public/current-affairs/export.html?period=daily&date=${encodeURIComponent(data.date)}&lang=bilingual`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6" data-testid="ca-date-archive-page">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigate('/');
          }}
          className="hover:text-[#007DA8] dark:hover:text-[#01E8FC]"
        >
          {isHindiLike(lang) ? 'होम' : 'Home'}
        </a>
        <ChevronRight className="h-3.5 w-3.5" />
        <a
          href="/current-affairs"
          onClick={(e) => {
            e.preventDefault();
            navigate('/current-affairs');
          }}
          className="hover:text-[#007DA8] dark:hover:text-[#01E8FC]"
        >
          {isHindiLike(lang) ? 'करंट अफेयर्स' : 'Current Affairs'}
        </a>
        <ChevronRight className="h-3.5 w-3.5" />
        <a
          href="/current-affairs?tab=daily"
          onClick={(e) => {
            e.preventDefault();
            navigate('/current-affairs?tab=daily');
          }}
          className="hover:text-[#007DA8] dark:hover:text-[#01E8FC]"
        >
          {isHindiLike(lang) ? 'डेली' : 'Daily'}
        </a>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-semibold text-slate-800 dark:text-slate-200">{readableDate}</span>
      </nav>

      {/* 2-Column Editorial Grid */}
      <div className="grid gap-7 lg:grid-cols-12">
        {/* Main 8-Column Single-Date Articles Feed */}
        <div className="space-y-6 lg:col-span-8">
          {/* Date Header & Actions */}
          <header className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="grid gap-5 md:grid-cols-12 md:items-center">
              <div className="md:col-span-5">
                <CaTemplateBanner
                  theme={data.digest.theme}
                  dateSeed={data.date}
                  kicker={readableDate}
                  title={isHindiLike(lang) ? data.digest.titleHi : data.digest.titleEn}
                  badge={data.digest.badgeLabel}
                  footerMeta={`${data.totalArticles} Articles · ${data.totalMcqs} MCQs`}
                  imageUrl={data.digest.coverImageUrl || data.digest.imageUrl}
                  imageAlt={data.digest.imageAlt || (isHindiLike(lang) ? data.digest.titleHi : data.digest.titleEn)}
                  imageOverlayText={data.digest.imageOverlayText}
                  compact
                />
              </div>
              <div className="md:col-span-7">
                <p className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-bold uppercase tracking-wide text-[#007DA8] dark:text-[#01E8FC]">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>{readableDate}</span>
                </p>
                <h1 className="mt-1 font-display text-2xl font-extrabold leading-tight text-[#00122E] dark:text-white">
                  {isHindiLike(lang) ? data.digest.titleHi : data.digest.titleEn}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {isHindiLike(lang) ? data.digest.highlightHi : data.digest.highlightEn}
                </p>
                <p className="mt-2.5 font-mono-tabular text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {data.totalArticles} {isHindiLike(lang) ? 'महत्वपूर्ण करंट अफेयर्स' : 'Verified News Briefs'} ·{' '}
                  {data.totalMcqs} {isHindiLike(lang) ? 'अभ्यास MCQs' : 'Practice MCQs'}
                </p>

                {/* Direct 1-Click Offline HTML Downloads + Quiz */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <a
                    href={htmlExportBi}
                    download
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#007DA8] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#006285]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{isHindiLike(lang) ? 'HTML डाउनलोड (द्विभाषी)' : 'Download .HTML (Bilingual)'}</span>
                  </a>
                  <a
                    href={htmlExportEn}
                    download
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    EN .HTML
                  </a>
                  <a
                    href={htmlExportHi}
                    download
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    हिंदी .HTML
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      void printExportUrl(
                        `/api/public/current-affairs/export.html?period=daily&date=${encodeURIComponent(data.date)}&lang=${isHindiLike(lang) ? 'hi' : 'bilingual'}`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                    <span>{isHindiLike(lang) ? 'प्रिंट A4' : 'Print A4'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/current-affairs?tab=quiz&date=${encodeURIComponent(data.date)}`)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    <span>{isHindiLike(lang) ? 'इस दिन की क्विज़ दें' : 'Date Practice Quiz'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/current-affairs?tab=mock_test&date=${encodeURIComponent(data.date)}`)}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-2 text-xs font-bold text-[#007DA8] hover:bg-cyan-100 dark:border-cyan-900 dark:bg-cyan-950/40 dark:text-[#01E8FC] cursor-pointer"
                  >
                    <Timer className="h-3.5 w-3.5" />
                    <span>{isHindiLike(lang) ? 'टाइमड मॉक टेस्ट' : 'Timed Mock Test'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="ca-date-reading-mode-btn"
                    disabled={filteredItems.length === 0}
                    onClick={() => setFullscreenBookOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#00122E] px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-slate-800 dark:bg-[#01E8FC] dark:text-[#00122E] dark:hover:bg-cyan-300 disabled:opacity-50 cursor-pointer"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>{isHindiLike(lang) ? 'Reading Mode (Book View)' : 'Reading Mode'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="ca-date-full-details-toggle"
                    aria-pressed={fullReadingMode}
                    onClick={() => setFullReadingMode((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      fullReadingMode
                        ? 'border-[#00122E] bg-[#00122E] text-white dark:border-[#01E8FC] dark:bg-[#01E8FC] dark:text-slate-950'
                        : 'border-slate-300 bg-white text-slate-800 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>
                      {fullReadingMode
                        ? isHindiLike(lang)
                          ? 'संक्षिप्त दृश्य पर लौटें'
                          : 'Compact Card View'
                        : isHindiLike(lang)
                          ? 'सभी लेख यहीं विस्तार से पढ़ें'
                          : 'Read Full Notes Here'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </header>

          {/* Subject Filter Strip (only shown when >1 category on this day) */}
          {data.categories.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-[#007DA8] text-white'
                    : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                {isHindiLike(lang) ? `सभी (${data.items.length})` : `All (${data.items.length})`}
              </button>
              {data.categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#007DA8] text-white'
                      : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {/* ALL Articles for This Date (Supports 20–25+ articles cleanly in horizontal editorial cards) */}
          <section aria-label="Date Articles" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#007DA8] px-4 py-2.5 text-white dark:bg-[#014F6E]">
              <h2 className="text-xs font-extrabold uppercase tracking-wide">
                {isHindiLike(lang)
                  ? `${readableDate} — सभी महत्वपूर्ण करंट अफेयर्स (${filteredItems.length})`
                  : `${readableDate} — All Verified Current Affairs (${filteredItems.length})`}
              </h2>
              <button
                type="button"
                onClick={() => setFullReadingMode((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/25 cursor-pointer"
              >
                <Layers className="h-3 w-3" />
                <span>
                  {fullReadingMode
                    ? isHindiLike(lang)
                      ? 'कार्ड व्यू'
                      : 'Compact View'
                    : isHindiLike(lang)
                      ? 'पूर्ण विवरण मोड'
                      : 'Full Notes Mode'}
                </span>
              </button>
            </div>

            {filteredItems.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                {isHindiLike(lang)
                  ? 'इस तिथि या विषय के लिए अभी कोई पोस्ट उपलब्ध नहीं है।'
                  : 'No articles published yet for this date or subject filter.'}
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredItems.map((post, idx) => (
                  <article
                    key={post.id}
                    className="group grid gap-4 p-4 transition-colors hover:bg-slate-50/80 sm:grid-cols-12 sm:p-5 dark:hover:bg-slate-800/40"
                  >
                    <a
                      href={`/current-affairs/${post.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/current-affairs/${post.slug}`);
                      }}
                      className="sm:col-span-4"
                    >
                      <CaArticlePhoto
                        imageUrl={post.imageUrl}
                        imageAlt={post.imageAlt || post.headlineEn}
                        imageOverlayText={post.imageOverlayText}
                        category={post.category}
                        headline={isHindiLike(lang) ? post.headlineHi || post.headlineEn : post.headlineEn}
                        date={post.date}
                        compact
                      />
                    </a>
                    <div className="flex flex-col justify-between sm:col-span-8">
                      <div>
                        <p className="font-mono-tabular text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <span className="font-bold text-[#007DA8] dark:text-[#01E8FC]">#{idx + 1}</span>
                          {' · '}
                          <span className="text-slate-700 dark:text-slate-200">{post.category}</span>
                          {' · '}
                          <span>{readableDate}</span>
                          {post.mcqs.length > 0 && (
                            <>
                              {' · '}
                              <span className="text-emerald-700 dark:text-emerald-400">
                                {post.mcqs.length} MCQs
                              </span>
                            </>
                          )}
                        </p>
                        <h3 className="mt-1 font-display text-base font-bold leading-snug text-[#00122E] group-hover:text-[#007DA8] dark:text-white dark:group-hover:text-[#01E8FC]">
                          <a
                            href={`/current-affairs/${post.slug}`}
                            onClick={(e) => {
                              e.preventDefault();
                              navigate(`/current-affairs/${post.slug}`);
                            }}
                          >
                            {isHindiLike(lang) ? post.headlineHi || post.headlineEn : post.headlineEn}
                          </a>
                        </h3>
                        <p
                          className={`mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 ${
                            fullReadingMode ? '' : 'line-clamp-2'
                          }`}
                        >
                          {isHindiLike(lang) ? post.summaryHi || post.summaryEn : post.summaryEn}
                        </p>

                        {fullReadingMode && (
                          <div className="mt-3 space-y-3 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/50">
                            {(isHindiLike(lang) ? post.analysisHi || post.analysisEn : post.analysisEn) && (
                              <div className="whitespace-pre-line leading-relaxed text-slate-700 dark:text-slate-300">
                                <strong className="block text-[11px] uppercase tracking-wide text-[#007DA8] dark:text-[#01E8FC] mb-1">
                                  {isHindiLike(lang) ? 'विस्तृत विश्लेषण' : 'Detailed Analysis'}
                                </strong>
                                {isHindiLike(lang) ? post.analysisHi || post.analysisEn : post.analysisEn}
                              </div>
                            )}

                            {((isHindiLike(lang) && post.keyTakeawaysHi?.length ? post.keyTakeawaysHi : post.keyTakeawaysEn) || []).length > 0 && (
                              <div>
                                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                                  {isHindiLike(lang) ? 'मुख्य परीक्षा बिंदु' : 'Key Exam Takeaways'}
                                </p>
                                <ul className="mt-1.5 space-y-1 text-slate-700 dark:text-slate-300">
                                  {(isHindiLike(lang) && post.keyTakeawaysHi?.length ? post.keyTakeawaysHi : post.keyTakeawaysEn).map((pt, pIdx) => (
                                    <li key={pIdx} className="flex items-start gap-2">
                                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#007DA8] dark:bg-[#01E8FC]" />
                                      <span>{pt}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {((isHindiLike(lang) && post.staticGkHi?.length ? post.staticGkHi : post.staticGkEn) || []).length > 0 && (
                              <div className="rounded-md border border-emerald-200/80 bg-emerald-50/70 p-2.5 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                                <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                                  {isHindiLike(lang) ? 'स्टैटिक जीके (Static GK)' : 'Static GK'}
                                </p>
                                <ul className="mt-1 space-y-1 text-slate-700 dark:text-slate-200">
                                  {(isHindiLike(lang) && post.staticGkHi?.length ? post.staticGkHi : post.staticGkEn || []).map((gk, gIdx) => (
                                    <li key={gIdx}>• {gk}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {(isHindiLike(lang) ? post.examAngleHi || post.examAngleEn : post.examAngleEn) && (
                              <p className="text-[11.5px] font-medium text-slate-700 dark:text-slate-300">
                                <strong className="text-[#007DA8] dark:text-[#01E8FC]">
                                  {isHindiLike(lang) ? 'परीक्षा दृष्टिकोण:' : 'Exam Angle:'}
                                </strong>{' '}
                                {isHindiLike(lang) ? post.examAngleHi || post.examAngleEn : post.examAngleEn}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {post.examTags.slice(0, 3).join(' · ')}
                        </span>
                        <a
                          href={`/current-affairs/${post.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/current-affairs/${post.slug}`);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC]"
                        >
                          <span>{isHindiLike(lang) ? 'विस्तृत विश्लेषण व प्रश्न खोलें' : 'Open Full Brief & MCQs'}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Prev / Next Date Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {data.prevDate ? (
              <a
                href={`/current-affairs/date/${data.prevDate}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/current-affairs/date/${data.prevDate}`);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{isHindiLike(lang) ? `पिछला दिन (${data.prevDate})` : `Previous Day (${data.prevDate})`}</span>
              </a>
            ) : (
              <span />
            )}

            {data.nextDate && (
              <a
                href={`/current-affairs/date/${data.nextDate}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/current-affairs/date/${data.nextDate}`);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              >
                <span>{isHindiLike(lang) ? `अगला दिन (${data.nextDate})` : `Next Day (${data.nextDate})`}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {/* Portal-Wide Smart Anti-Repeat "ये भी पढ़ें" Strip */}
          <RelatedReadingWidget
            variant="strip"
            items={pickNonRepeatingRelated({
              candidates: [
                ...(data.recentPosts || []).map<RelatedReadingItem>((p) => ({
                  slug: `ca-${p.slug}`,
                  href: `/current-affairs/${p.slug}`,
                  titleEn: p.headlineEn,
                  titleHi: p.headlineHi,
                  category: p.category,
                  dateLabel: p.date,
                })),
                ...(data.latestJobs || []).map<RelatedReadingItem>((j) => ({
                  slug: `job-${j.slug}`,
                  href: `/jobs/${j.slug}`,
                  titleEn: j.titleEn,
                  titleHi: j.titleHi,
                  category: j.badgeTag || 'Govt Job',
                  dateLabel: j.lastDate,
                })),
              ],
              currentSlug: `ca-date-${data.date}`,
              count: 4,
              slotKey: 'ca-date-strip',
            })}
            lang={lang}
            onNavigate={navigate}
            headingMix="ये भी पढ़ें · ताज़ा करंट अफेयर्स व भर्तियाँ"
            headingHi="ये भी पढ़ें — ताज़ा समसामयिकी व भर्तियाँ"
            headingEn="Read Also · Fresh Current Affairs & Jobs"
          />
        </div>

        {/* Sticky 4-Column Right Sidebar */}
        <div className="lg:col-span-4">
          <CaRightSidebar
            latestDate={data.date}
            recentPosts={data.recentPosts}
            latestJobs={data.latestJobs}
          />
        </div>
      </div>

      <CurrentAffairsReadingMode
        open={fullscreenBookOpen}
        onClose={() => setFullscreenBookOpen(false)}
        articles={filteredItems}
        headingTitle={isHindiLike(lang) ? data.digest.titleHi : data.digest.titleEn}
      />
    </div>
  );
};
