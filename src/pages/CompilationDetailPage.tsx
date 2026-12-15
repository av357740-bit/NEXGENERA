import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  HelpCircle,
  ListChecks,
  Maximize2,
  Sparkles,
} from 'lucide-react';
import type { CaPeriodType, CurrentAffairPost } from '../../shared/types';
import { CA_PERIOD_META } from '../../shared/currentAffairs';
import type { RrbQaOneLiner } from '../../shared/examPrep';
import { sanitizeUrl } from '../../shared/utils';
import { CurrentAffairsReadingMode } from '../components/CurrentAffairsReadingMode';
import { isHindiLike, useApp } from '../context/AppContext';
import { fetchPublicJson } from '../lib/api';

interface CompilationDetailPayload {
  found: boolean;
  compilation: {
    id: string;
    slug: string;
    periodType: CaPeriodType;
    titleEn: string;
    titleHi: string;
    dateRangeLabel: string;
    startDate: string;
    endDate: string;
    summaryEn: string;
    summaryHi: string;
    highlightsEn?: string[];
    highlightsHi?: string[];
    imageUrl?: string;
    imageAlt?: string;
    resolvedArticleCount: number;
    isLiveOngoing?: boolean;
    periodStatusLabelEn?: string;
    periodStatusLabelHi?: string;
    rrbBriefs?: RrbQaOneLiner[];
    articles: Array<CurrentAffairPost & { sequenceNumber?: number }>;
  } | null;
  recentPosts?: CurrentAffairPost[];
  latestJobs?: Array<{ id: string; slug: string; titleEn: string; titleHi: string; lastDate: string }>;
}

export const CompilationDetailPage: React.FC<{ period: string; slug: string }> = ({ period, slug }) => {
  const { lang, navigate, liveDataVersion } = useApp();
  const [data, setData] = useState<CompilationDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'articles' | 'one_liners'>('articles');
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [hideQaAnswers, setHideQaAnswers] = useState(false);
  const [readingModeOpen, setReadingModeOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    if (!data || data.compilation?.slug !== slug) {
      setLoading(true);
    }
    fetchPublicJson<CompilationDetailPayload>(
      `/api/public/current-affairs/compilations/${encodeURIComponent(period)}/${encodeURIComponent(slug)}`,
      controller.signal
    )
      .then((res) => setData(res))
      .catch(() => {
        if (!controller.signal.aborted && !data) {
          setData({ found: false, compilation: null });
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [period, slug, liveDataVersion]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="h-52 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="mt-6 space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-36 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      </div>
    );
  }

  const comp = data?.compilation;
  if (!comp) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <FileText className="mx-auto h-10 w-10 text-slate-400" />
        <h1 className="mt-3 font-display text-xl font-bold text-slate-900 dark:text-white">
          {isHindiLike(lang) ? 'संकलन उपलब्ध नहीं है' : 'Compilation Not Found'}
        </h1>
        <button
          type="button"
          onClick={() => navigate('/exam-prep?subject=current-affairs&tab=weekly')}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#007DA8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#006285]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{isHindiLike(lang) ? 'करंट अफेयर्स पर वापस जाएँ' : 'Back to Current Affairs'}</span>
        </button>
      </div>
    );
  }

  const periodMeta = CA_PERIOD_META[comp.periodType] || CA_PERIOD_META.weekly;
  const briefs = comp.rrbBriefs || [];
  const exportUrl = `/api/public/current-affairs/export.html?period=${encodeURIComponent(comp.periodType)}&slug=${encodeURIComponent(comp.slug)}&lang=${lang}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
      {/* Top Breadcrumb */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate(`/exam-prep?subject=current-affairs&tab=${comp.periodType}`)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>
            {isHindiLike(lang)
              ? `${periodMeta.labelHi} संकलन पर वापस`
              : `Back to ${periodMeta.labelEn} Compilations`}
          </span>
        </button>
        <div className="flex flex-wrap items-center gap-2">
          {comp.articles.length > 0 && (
            <button
              type="button"
              data-testid="ca-compilation-reading-mode-btn"
              onClick={() => setReadingModeOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#007DA8]/40 bg-cyan-50 px-3.5 py-2 text-xs font-bold text-[#007DA8] transition-colors hover:bg-cyan-100 dark:border-[#01E8FC]/40 dark:bg-cyan-950/50 dark:text-[#01E8FC] dark:hover:bg-cyan-950 cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>{isHindiLike(lang) ? 'रीडिंग मोड (Reading Mode)' : 'Reading Mode'}</span>
            </button>
          )}
          <a
            href={exportUrl}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#007DA8] px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#006285]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isHindiLike(lang) ? 'ऑफ़लाइन .HTML डाउनलोड' : 'Offline .HTML Download'}</span>
          </a>
        </div>
      </div>

      {/* Hero Banner */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {comp.imageUrl && (
          <div className="relative h-48 w-full overflow-hidden bg-slate-900 sm:h-64">
            <img
              src={comp.imageUrl}
              alt={comp.imageAlt || comp.titleEn}
              className="h-full w-full object-cover opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#00122E] via-[#00122E]/45 to-transparent" />
            <div className="absolute bottom-4 left-4 right-4 sm:bottom-6 sm:left-6 sm:right-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-[#007DA8] px-2.5 py-0.5 text-[11px] font-bold text-white">
                  {isHindiLike(lang) ? periodMeta.labelHi : periodMeta.labelEn}
                </span>
                {comp.isLiveOngoing ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/90 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    <Clock className="h-3 w-3" />
                    {isHindiLike(lang) ? comp.periodStatusLabelHi || 'लाइव जारी (ऑटो-अपडेट)' : comp.periodStatusLabelEn || 'Live Ongoing'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-800/90 px-2.5 py-0.5 text-[11px] font-semibold text-slate-200">
                    <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                    {isHindiLike(lang) ? comp.periodStatusLabelHi || 'पूर्ण अवधि संकलन' : comp.periodStatusLabelEn || 'Completed Period'}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-xs">
                  <Calendar className="h-3 w-3" />
                  {comp.dateRangeLabel}
                </span>
              </div>
              <h1 className="mt-2 font-display text-xl font-extrabold leading-tight text-white sm:text-3xl">
                {isHindiLike(lang) ? comp.titleHi : comp.titleEn}
              </h1>
            </div>
          </div>
        )}

        <div className="p-4 sm:p-6">
          {!comp.imageUrl && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-[#007DA8] px-2.5 py-0.5 text-[11px] font-bold text-white">
                  {isHindiLike(lang) ? periodMeta.labelHi : periodMeta.labelEn}
                </span>
                <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {comp.dateRangeLabel}
                </span>
              </div>
              <h1 className="mt-2 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                {isHindiLike(lang) ? comp.titleHi : comp.titleEn}
              </h1>
            </>
          )}
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {isHindiLike(lang) ? comp.summaryHi : comp.summaryEn}
          </p>

          {/* View Mode Switcher */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => setViewMode('articles')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                  viewMode === 'articles'
                    ? 'bg-[#007DA8] text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950 dark:text-slate-300'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>
                  {isHindiLike(lang)
                    ? `पूर्ण विस्तृत लेख (${comp.articles.length})`
                    : `Full Detailed Articles (${comp.articles.length})`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('one_liners')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                  viewMode === 'one_liners'
                    ? 'bg-[#007DA8] text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950 dark:text-slate-300'
                }`}
              >
                <ListChecks className="h-3.5 w-3.5" />
                <span>
                  {isHindiLike(lang)
                    ? `रेलवे RRB Q-A वन-लाइनर्स (${briefs.length})`
                    : `Railway RRB Q-A One-Liners (${briefs.length})`}
                </span>
              </button>
            </div>

            {viewMode === 'one_liners' && (
              <button
                type="button"
                onClick={() => setHideQaAnswers((v) => !v)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {hideQaAnswers
                  ? isHindiLike(lang)
                    ? 'उत्तर दिखाएँ (Show Answers)'
                    : 'Show Answers'
                  : isHindiLike(lang)
                    ? 'रिवीज़न मोड (उत्तर छिपाएँ)'
                    : 'Revision Mode (Hide Answers)'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content + Sidebar */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          {viewMode === 'one_liners' ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
              <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <Sparkles className="h-4 w-4 text-[#007DA8] dark:text-[#01E8FC]" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {isHindiLike(lang)
                    ? 'Railway RRB NTPC / Group D परीक्षा पैटर्न Q-A वन-लाइनर्स'
                    : 'Railway RRB NTPC / Group D Pattern Q-A One-Liners'}
                </h2>
              </div>
              <ol className="divide-y divide-slate-100 dark:divide-slate-800">
                {briefs.map((b) => (
                  <li key={`${b.articleSlug}-${b.sequenceNumber}`} className="py-3.5 text-sm leading-relaxed">
                    <div className="flex items-start gap-2.5">
                      <span className="font-mono-tabular mt-0.5 inline-flex h-6 min-w-[28px] shrink-0 items-center justify-center rounded-md bg-cyan-50 px-1.5 text-xs font-bold text-[#007DA8] dark:bg-cyan-950/60 dark:text-[#01E8FC]">
                        #{b.sequenceNumber}
                      </span>
                      <div className="min-w-0 flex-1">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {isHindiLike(lang) ? b.questionHi : b.questionEn}
                        </span>
                        <span className="mx-1.5 font-bold text-slate-400">—</span>
                        <span
                          className={`font-bold ${
                            hideQaAnswers
                              ? 'select-none rounded bg-slate-200 px-2 text-transparent dark:bg-slate-700'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {isHindiLike(lang) ? b.answerHi : b.answerEn}
                        </span>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>{b.category}</span>
                          <span>·</span>
                          <span className="font-mono-tabular">{b.date}</span>
                          <button
                            type="button"
                            onClick={() => navigate(`/current-affairs/${b.articleSlug}`)}
                            className="font-semibold text-[#007DA8] hover:underline dark:text-[#01E8FC]"
                          >
                            {isHindiLike(lang) ? 'विस्तार पढ़ें →' : 'Read Full →'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ) : (
            comp.articles.map((post, idx) => (
              <article
                key={post.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                {post.imageUrl && (
                  <div className="relative h-48 w-full overflow-hidden bg-slate-100 dark:bg-slate-950 sm:h-56">
                    <img
                      src={post.imageUrl}
                      alt={post.imageAlt || post.headlineEn}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <div className="p-4 sm:p-6">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono-tabular rounded-md bg-[#007DA8] px-2 py-0.5 font-bold text-white">
                      #{post.sequenceNumber || idx + 1}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {post.category}
                    </span>
                    <span className="font-mono-tabular text-slate-500 dark:text-slate-400">{post.date}</span>
                  </div>

                  <h2 className="mt-2.5 font-display text-lg font-extrabold leading-snug text-slate-900 dark:text-white sm:text-xl">
                    <a
                      href={`/current-affairs/${post.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/current-affairs/${post.slug}`);
                      }}
                      className="hover:text-[#007DA8] dark:hover:text-[#01E8FC]"
                    >
                      {isHindiLike(lang) ? post.headlineHi : post.headlineEn}
                    </a>
                  </h2>

                  <p className="mt-2.5 text-sm font-medium leading-relaxed text-slate-700 dark:text-slate-300">
                    {isHindiLike(lang) ? post.summaryHi : post.summaryEn}
                  </p>

                  {(post.analysisHi || post.analysisEn) && (
                    <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
                      {isHindiLike(lang) ? post.analysisHi || post.analysisEn : post.analysisEn || post.analysisHi}
                    </div>
                  )}

                  {((isHindiLike(lang) ? post.keyTakeawaysHi : post.keyTakeawaysEn) || []).length > 0 && (
                    <ul className="mt-3.5 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {((isHindiLike(lang) ? post.keyTakeawaysHi : post.keyTakeawaysEn) || []).map((pt, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {Array.isArray(post.mcqs) && post.mcqs.length > 0 && (
                    <div className="mt-4 rounded-xl border border-cyan-100 bg-cyan-50/40 p-3.5 dark:border-cyan-900/40 dark:bg-cyan-950/20">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-[#007DA8] dark:text-[#01E8FC]">
                        <HelpCircle className="h-3.5 w-3.5" />
                        <span>{isHindiLike(lang) ? 'अभ्यास प्रश्न (Practice MCQ)' : 'Practice MCQ'}</span>
                      </p>
                      {post.mcqs.slice(0, 2).map((mcq, mIdx) => {
                        const qKey = `${post.id}_${mIdx}`;
                        const picked = selectedAnswers[qKey];
                        const opts = isHindiLike(lang) ? mcq.optionsHi : mcq.optionsEn;
                        return (
                          <div key={qKey} className="mt-2.5 space-y-2">
                            <p className="text-xs font-semibold text-slate-900 dark:text-white">
                              {isHindiLike(lang) ? mcq.questionHi : mcq.questionEn}
                            </p>
                            <div className="grid gap-1.5 sm:grid-cols-2">
                              {opts.map((opt, oIdx) => {
                                const isPicked = picked === oIdx;
                                const isCorrect = oIdx === mcq.correctIndex;
                                const stateCls =
                                  picked !== undefined
                                    ? isCorrect
                                      ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                      : isPicked
                                        ? 'border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                        : 'border-slate-200 bg-white/70 text-slate-500 dark:border-slate-800 dark:bg-slate-900'
                                    : 'border-slate-200 bg-white text-slate-800 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
                                return (
                                  <button
                                    key={oIdx}
                                    type="button"
                                    onClick={() => setSelectedAnswers((prev) => ({ ...prev, [qKey]: oIdx }))}
                                    className={`rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors ${stateCls}`}
                                  >
                                    {String.fromCharCode(65 + oIdx)}. {opt}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {post.sourceUrl && sanitizeUrl(post.sourceUrl) && (
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800">
                      <span>{post.sourceName || 'Verified Official Source'}</span>
                      <a
                        href={sanitizeUrl(post.sourceUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#007DA8] hover:underline dark:text-[#01E8FC]"
                      >
                        <span>{isHindiLike(lang) ? 'स्रोत देखें' : 'Official Source'}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                </div>
              </article>
            ))
          )}
        </div>

        {/* Right Sidebar */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {isHindiLike(lang) ? 'संकलन त्वरित सारांश' : 'Compilation Snapshot'}
            </h3>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">{isHindiLike(lang) ? 'अवधि' : 'Period'}</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">{comp.dateRangeLabel}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">{isHindiLike(lang) ? 'कुल लेख' : 'Total Articles'}</dt>
                <dd className="font-mono-tabular font-bold text-[#007DA8] dark:text-[#01E8FC]">
                  {comp.articles.length}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">{isHindiLike(lang) ? 'RRB Q-A वन-लाइनर्स' : 'RRB Q-A Briefs'}</dt>
                <dd className="font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400">
                  {briefs.length}
                </dd>
              </div>
            </dl>
          </div>

          {data?.latestJobs && data.latestJobs.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {isHindiLike(lang) ? 'ताज़ा सरकारी नौकरियाँ' : 'Latest Job Notifications'}
              </h3>
              <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {data.latestJobs.map((j) => (
                  <li key={j.id} className="py-2">
                    <a
                      href={`/jobs/${j.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/jobs/${j.slug}`);
                      }}
                      className="block text-xs font-semibold text-slate-800 hover:text-[#007DA8] dark:text-slate-200 dark:hover:text-[#01E8FC]"
                    >
                      {isHindiLike(lang) ? j.titleHi : j.titleEn}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
      <CurrentAffairsReadingMode
        open={readingModeOpen}
        onClose={() => setReadingModeOpen(false)}
        articles={comp.articles}
        headingTitle={isHindiLike(lang) ? comp.titleHi : comp.titleEn}
      />
    </div>
  );
};
