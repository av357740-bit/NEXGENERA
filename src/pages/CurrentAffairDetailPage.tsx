import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  Download,
  Edit3,
  ExternalLink,
  Maximize2,
  Share2,
  Trash2,
  User,
  XCircle,
} from 'lucide-react';
import { formatReadableDigestDate } from '../../shared/currentAffairs';
import type { CurrentAffairPost } from '../../shared/types';
import { CaArticlePhoto } from '../components/CaTemplateBanner';
import { CaRightSidebar, type SidebarJobItem } from '../components/CaRightSidebar';
import { CurrentAffairsReadingMode } from '../components/CurrentAffairsReadingMode';
import { RelatedReadingWidget } from '../components/RelatedReadingWidget';
import { isHindiLike, useApp } from '../context/AppContext';
import { useOwnerLiveEdit } from '../context/OwnerLiveEditContext';
import { fetchPublicJson } from '../lib/api';
import {
  pickNonRepeatingRelated,
  recordVisitedSlug,
  type RelatedReadingItem,
} from '../lib/relatedReading';
import { recordRecentlyViewed } from '../utils/recentlyViewed';
import { applyRouteSeo } from '../utils/seo';

interface DetailResponse {
  post: CurrentAffairPost;
  relatedPosts?: CurrentAffairPost[];
  recentPosts?: CurrentAffairPost[];
  latestJobs?: SidebarJobItem[];
}

export const CurrentAffairDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { lang, navigate, isBookmarked, toggleBookmark, shareItem, showToast, liveDataVersion } = useApp();
  const { liveEditMode, refreshNonce, ownerRequest, requestQuickEdit, requestSafeDelete } = useOwnerLiveEdit();
  const [detail, setDetail] = useState<DetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [readMode, setReadMode] = useState<'auto' | 'both'>('auto');
  const [fullscreenReading, setFullscreenReading] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const isHi = isHindiLike(lang);

  useEffect(() => {
    recordVisitedSlug(slug);
    setAnswers({});
    setOpenFaq(0);
    setFullscreenReading(false);
  }, [slug]);

  useEffect(() => {
    const post = detail?.post;
    if (!post) return;
    recordRecentlyViewed({
      id: post.id,
      type: 'current_affair',
      titleEn: post.headlineEn,
      titleHi: post.headlineHi || post.headlineEn,
      href: `/current-affairs/${post.slug}`,
      badge: post.category || 'Current Affairs',
    });
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    applyRouteSeo({
      title: `${post.headlineEn} — Daily Current Affairs`,
      description: post.summaryEn || post.headlineEn,
      canonicalPath: `/current-affairs/${post.slug}`,
      keywords: `${post.headlineEn}, ${post.category}, Daily Current Affairs, UPSC, SSC, RRB, BPSC, Static GK, NextGenEra AI Cyber`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'NewsArticle',
            headline: post.headlineEn,
            description: post.summaryEn || post.headlineEn,
            datePublished: post.publishedAt || post.date,
            dateModified: post.updatedAt || post.publishedAt || post.date,
            inLanguage: ['hi-IN', 'en-IN'],
            mainEntityOfPage: `${origin}/current-affairs/${post.slug}`,
            publisher: { '@type': 'Organization', name: 'NextGenEra AI Cyber' },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
              { '@type': 'ListItem', position: 2, name: 'Current Affairs', item: `${origin}/current-affairs` },
              { '@type': 'ListItem', position: 3, name: post.headlineEn, item: `${origin}/current-affairs/${post.slug}` },
            ],
          },
        ],
      },
    });
  }, [detail?.post]);

  useEffect(() => {
    const controller = new AbortController();
    if (!detail || detail.post.slug !== slug) {
      setLoading(true);
    }
    fetchPublicJson<DetailResponse>(`/api/public/current-affairs/${encodeURIComponent(slug)}`, controller.signal)
      .then((res) => setDetail(res))
      .catch(() => {
        if (!controller.signal.aborted && (!detail || detail.post.slug !== slug)) {
          setDetail(null);
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [slug, refreshNonce, liveDataVersion]);

  const nonRepeatingRelated = useMemo<RelatedReadingItem[]>(() => {
    if (!detail?.post) return [];
    const caItems: RelatedReadingItem[] = [
      ...(detail.relatedPosts || []),
      ...(detail.recentPosts || []),
    ].map((rel) => ({
      slug: rel.slug,
      href: `/current-affairs/${rel.slug}`,
      titleEn: rel.headlineEn,
      titleHi: rel.headlineHi || rel.headlineEn,
      category: rel.category || 'Current Affairs',
      dateLabel: rel.date,
    }));

    const jobItems: RelatedReadingItem[] = (detail.latestJobs || []).map((job) => ({
      slug: job.slug,
      href: `/jobs/${job.slug}`,
      titleEn: job.titleEn,
      titleHi: job.titleHi || job.titleEn,
      category: 'Latest Job',
      dateLabel: job.lastDate || '',
    }));

    return pickNonRepeatingRelated({
      candidates: [...caItems, ...jobItems],
      currentSlug: detail.post.slug,
      count: 4,
      slotKey: 'ca-detail-strip',
      markAsShown: true,
    });
  }, [detail]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="grid gap-7 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="h-8 w-3/4 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            <div className="aspect-video animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-48 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
          </div>
          <div className="h-96 animate-pulse rounded-xl bg-slate-200 lg:col-span-4 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  if (!detail?.post) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          {isHi ? 'समसामयिकी लेख नहीं मिला' : 'Current Affair Brief Not Found'}
        </h1>
        <button
          type="button"
          onClick={() => navigate('/current-affairs')}
          className="mt-4 rounded-lg bg-[#007DA8] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          {isHi ? 'करंट अफेयर्स पर वापस जाएँ' : 'Back to Current Affairs'}
        </button>
      </div>
    );
  }

  const { post, recentPosts = [], latestJobs = [] } = detail;
  const saved = isBookmarked('current_affair', post.id);
  const readableDate = formatReadableDigestDate(post.date, lang === 'en' ? 'en' : 'hi');
  const showEnglish = readMode === 'both' || lang === 'en';
  const showHindi = readMode === 'both' || isHi;
  const exportLang = readMode === 'both' ? 'bilingual' : lang === 'en' ? 'en' : 'hi';
  const htmlExportUrl = `/api/public/current-affairs/export.html?period=article&slug=${encodeURIComponent(post.slug)}&lang=${exportLang}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6" data-testid="ca-detail-page">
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
          {isHi ? 'होम' : 'Home'}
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
          {isHi ? 'करंट अफेयर्स' : 'Current Affairs'}
        </a>
        <ChevronRight className="h-3.5 w-3.5" />
        <a
          href={`/current-affairs/date/${post.date}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(`/current-affairs/date/${post.date}`);
          }}
          className="hover:text-[#007DA8] dark:hover:text-[#01E8FC]"
        >
          {readableDate}
        </a>
      </nav>

      {/* 2-Column Editorial Detail Layout */}
      <div className="grid gap-7 lg:grid-cols-12">
        <article className="space-y-6 lg:col-span-8">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-7 dark:border-slate-800 dark:bg-slate-900">
            {/* Clean Unboxed Metadata Line */}
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span className="font-bold text-[#007DA8] dark:text-[#01E8FC]">{post.category}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 font-mono-tabular">
                <Calendar className="h-3.5 w-3.5" />
                {readableDate}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <User className="h-3.5 w-3.5" />
                {isHi ? post.authorNameHi || 'प्रवेज अहमद' : post.authorName || 'Pravej Ahmad'}
              </span>
              {post.examTags.length > 0 && (
                <>
                  <span>·</span>
                  <span>{post.examTags.join(', ')}</span>
                </>
              )}
            </p>

            {/* Primary Headline */}
            <h1 className="mt-2.5 font-display text-2xl font-extrabold leading-tight text-[#00122E] sm:text-[28px] dark:text-white">
              {showEnglish ? post.headlineEn : post.headlineHi || post.headlineEn}
            </h1>
            {readMode === 'both' && post.headlineHi && post.headlineHi !== post.headlineEn && (
              <p className="mt-1.5 font-display text-lg font-bold text-slate-700 dark:text-slate-200">
                {post.headlineHi}
              </p>
            )}

            {/* Action Bar: Read Mode, Save, Share, Offline HTML Download */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-y border-slate-100 py-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="ca-reading-mode-btn"
                  onClick={() => setFullscreenReading(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#007DA8] px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#006285] cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>{isHi ? 'Reading Mode' : 'Reading Mode'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReadMode((m) => (m === 'auto' ? 'both' : 'auto'))}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    readMode === 'both'
                      ? 'border-[#007DA8] bg-cyan-50 text-[#007DA8] dark:border-[#01E8FC] dark:bg-cyan-950/50 dark:text-[#01E8FC]'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
                  }`}
                >
                  {readMode === 'both'
                    ? isHi
                      ? 'द्विभाषी मोड: चालू'
                      : 'Bilingual Mode: ON'
                    : isHi
                      ? 'अंग्रेज़ी + हिंदी दोनों पढ़ें'
                      : 'Read English + Hindi'}
                </button>
                <a
                  href={htmlExportUrl}
                  download
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{isHi ? '.HTML नोट्स डाउनलोड' : 'Download .HTML'}</span>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {liveEditMode && (
                  <>
                    <button
                      type="button"
                      data-testid="ca-detail-live-edit-btn"
                      onClick={() =>
                        requestQuickEdit({
                          title: `Edit Current Affair`,
                          subtitle: post.slug,
                          submitLabel: 'Save Article',
                          fields: [
                            { key: 'headlineEn', label: 'Headline (English)', required: true },
                            { key: 'headlineHi', label: 'Headline (Hindi / Mix)' },
                            { key: 'summaryEn', label: 'Summary (English)', multiline: true },
                            { key: 'summaryHi', label: 'Summary (Hindi / Mix)', multiline: true },
                          ],
                          initialValues: {
                            headlineEn: post.headlineEn || '',
                            headlineHi: post.headlineHi || '',
                            summaryEn: post.summaryEn || '',
                            summaryHi: post.summaryHi || '',
                          },
                          onSubmit: async (vals) => {
                            await ownerRequest('/api/owner/entry', {
                              method: 'PATCH',
                              body: JSON.stringify({
                                entityType: 'current_affair',
                                identifier: post.id,
                                patch: {
                                  headlineEn: vals.headlineEn.trim(),
                                  headlineHi: vals.headlineHi.trim() || vals.headlineEn.trim(),
                                  summaryEn: vals.summaryEn.trim(),
                                  summaryHi: vals.summaryHi.trim(),
                                },
                              }),
                            });
                            showToast('Current Affair updated live', 'success');
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-400/70 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-200 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      data-testid="ca-detail-live-delete-btn"
                      onClick={() =>
                        requestSafeDelete({
                          title: `Delete Current Affair "${post.headlineEn}"?`,
                          description: 'Moves this article to Owner Trash where it can be restored.',
                          confirmLabel: 'Move to Trash',
                          onConfirm: async () => {
                            await ownerRequest('/api/owner/moderate', {
                              method: 'POST',
                              body: JSON.stringify({
                                entityType: 'current_affair',
                                identifier: post.id,
                                action: 'delete',
                              }),
                            });
                            showToast('Current Affair moved to Trash', 'success');
                            navigate('/exam-prep?subject=current-affairs');
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-400/70 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-200 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  data-shortcut-save="true"
                  onClick={() =>
                    toggleBookmark({
                      id: post.id,
                      type: 'current_affair',
                      slug: post.slug,
                      titleEn: post.headlineEn,
                      titleHi: post.headlineHi || post.headlineEn,
                      subtitle: `${post.date} · ${post.category}`,
                      cachedData: post,
                    })
                  }
                  className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    saved
                      ? 'border-[#007DA8] bg-cyan-50 text-[#007DA8] dark:border-[#01E8FC] dark:bg-cyan-950/50 dark:text-[#01E8FC]'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
                  }`}
                >
                  {saved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                  <span>{saved ? (isHi ? 'सेव्ड' : 'Saved') : (isHi ? 'सेव करें' : 'Save')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void shareItem(post.headlineEn, `/current-affairs/${post.slug}`)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>{isHi ? 'शेयर' : 'Share'}</span>
                </button>
              </div>
            </div>

            {/* Featured Verified 16:9 Photo + Caption (mobile/tablet) */}
            <figure className="mt-5 lg:hidden">
              <CaArticlePhoto
                imageUrl={post.imageUrl}
                imageAlt={post.imageAlt || post.headlineEn}
                imageOverlayText={post.imageOverlayText}
                category={post.category}
                headline={isHi ? post.headlineHi || post.headlineEn : post.headlineEn}
                date={post.date}
              />
              {post.imageCaption && (
                <figcaption className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {post.imageCaption}
                  {post.imageEventYear ? ` (${post.imageEventYear})` : ''}
                </figcaption>
              )}
            </figure>

            {/* Lead Summary */}
            <div className="mt-6 space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-200 sm:text-[15px]">
              {showEnglish && <p className="font-medium text-slate-800 dark:text-slate-100">{post.summaryEn}</p>}
              {showHindi && (post.summaryHi || !showEnglish) && (
                <p className="font-medium text-slate-800 dark:text-slate-100">{post.summaryHi || post.summaryEn}</p>
              )}
            </div>

            {/* In-Depth Analysis */}
            {(post.analysisEn || post.analysisHi) && (
              <section className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#00122E] dark:text-white">
                  <BookOpen className="h-4 w-4 text-[#007DA8] dark:text-[#01E8FC]" />
                  <span>{isHi ? 'विस्तृत परीक्षा विश्लेषण' : 'Detailed News Analysis'}</span>
                </h2>
                <div className="mt-3 space-y-3 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {showEnglish && post.analysisEn && <p>{post.analysisEn}</p>}
                  {showHindi && (post.analysisHi || !showEnglish) && <p>{post.analysisHi || post.analysisEn}</p>}
                </div>
              </section>
            )}

            {/* Key Exam Takeaways */}
            {post.keyTakeawaysEn.length > 0 && (
              <section className="mt-6 rounded-xl border border-cyan-200/80 bg-cyan-50/50 p-5 dark:border-cyan-900/60 dark:bg-cyan-950/25">
                <h2 className="font-display text-base font-bold text-[#00122E] dark:text-white">
                  {isHi ? 'प्रमुख परीक्षा बिंदु (Key Takeaways)' : 'Key Exam Takeaways'}
                </h2>
                <ul className="mt-3 space-y-2 text-sm text-slate-800 dark:text-slate-200">
                  {(showHindi && !showEnglish && post.keyTakeawaysHi?.length
                    ? post.keyTakeawaysHi
                    : post.keyTakeawaysEn
                  ).map((point, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#007DA8] dark:bg-[#01E8FC]" />
                      <span>
                        {point}
                        {readMode === 'both' && post.keyTakeawaysHi?.[idx] && post.keyTakeawaysHi[idx] !== point && (
                          <span className="mt-0.5 block text-xs text-slate-600 dark:text-slate-400">
                            {post.keyTakeawaysHi[idx]}
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Static GK Box */}
            {((post.staticGkEn && post.staticGkEn.length > 0) || (post.staticGkHi && post.staticGkHi.length > 0)) && (
              <section className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/55 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                <h2 className="font-display text-base font-bold text-emerald-950 dark:text-emerald-200">
                  {isHi ? 'स्टैटिक जीके व महत्वपूर्ण तथ्य (Static GK)' : 'Static GK & Background Facts'}
                </h2>
                <ul className="mt-3 space-y-2 text-sm text-slate-800 dark:text-slate-200">
                  {(showHindi && !showEnglish && post.staticGkHi?.length
                    ? post.staticGkHi
                    : post.staticGkEn || post.staticGkHi || []
                  ).map((fact, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                      <span>{fact}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Prelims / Mains Exam Angle */}
            {(post.examAngleEn || post.examAngleHi) && (
              <section className="mt-6 rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-5 dark:border-indigo-900/60 dark:bg-indigo-950/25">
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-indigo-950 dark:text-indigo-200">
                  <Compass className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <span>{isHi ? 'प्रिलिम्स एवं मेन्स परीक्षा दृष्टिकोण' : 'Prelims & Mains Exam Angle'}</span>
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                  {showHindi && !showEnglish ? post.examAngleHi || post.examAngleEn : post.examAngleEn}
                </p>
                {readMode === 'both' && post.examAngleHi && post.examAngleHi !== post.examAngleEn && (
                  <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {post.examAngleHi}
                  </p>
                )}
              </section>
            )}

            {/* Verified Source Box */}
            {post.sourceUrl && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-950/60">
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  {isHi ? 'सत्यापित स्रोत:' : 'Verified Source:'}{' '}
                  <strong className="text-slate-900 dark:text-white">{post.sourceName}</strong>
                </span>
                <a
                  href={post.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC]"
                >
                  <span>{isHi ? 'आधिकारिक पृष्ठ खोलें' : 'Open Official Reference'}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>

          {/* Interactive Practice MCQs */}
          {post.mcqs.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-7 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-lg font-bold text-[#00122E] dark:text-white">
                {isHi
                  ? `अभ्यास प्रश्न (Practice MCQs — ${post.mcqs.length})`
                  : `Practice MCQs (${post.mcqs.length} Questions)`}
              </h2>
              <div className="mt-4 space-y-5">
                {post.mcqs.map((mcq, qIdx) => {
                  const picked = answers[mcq.id];
                  const answered = typeof picked === 'number';
                  const opts = isHi && mcq.optionsHi?.length ? mcq.optionsHi : mcq.optionsEn;
                  return (
                    <div
                      key={mcq.id}
                      className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                    >
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        Q{qIdx + 1}. {isHi ? mcq.questionHi || mcq.questionEn : mcq.questionEn}
                      </p>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {opts.map((opt, idx) => {
                          const isCorrect = idx === mcq.correctIndex;
                          const isChosen = picked === idx;
                          let cls =
                            'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
                          if (answered) {
                            if (isCorrect) {
                              cls =
                                'border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-200';
                            } else if (isChosen) {
                              cls =
                                'border-red-400 bg-red-50 text-red-800 dark:border-red-700 dark:bg-red-950/50 dark:text-red-200';
                            }
                          }
                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled={answered}
                              onClick={() => setAnswers((prev) => ({ ...prev, [mcq.id]: idx }))}
                              className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                            >
                              <span>
                                <strong className="mr-1.5 font-mono-tabular">
                                  ({String.fromCharCode(65 + idx)})
                                </strong>
                                {opt}
                              </span>
                              {answered && isCorrect && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
                              {answered && isChosen && !isCorrect && <XCircle className="h-4 w-4 shrink-0 text-red-600" />}
                            </button>
                          );
                        })}
                      </div>
                      {answered && (
                        <p className="mt-3 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
                          <strong>{isHi ? 'व्याख्या:' : 'Explanation:'}</strong>{' '}
                          {isHi ? mcq.explanationHi || mcq.explanationEn : mcq.explanationEn}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* FAQs Accordion */}
          {post.faqs && post.faqs.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-7 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-lg font-bold text-[#00122E] dark:text-white">
                {isHi ? 'अक्सर पूछे जाने वाले प्रश्न (FAQs)' : 'Frequently Asked Questions'}
              </h2>
              <div className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
                {post.faqs.map((faq, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={idx} className="py-3">
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between gap-3 text-left text-sm font-bold text-slate-900 dark:text-white cursor-pointer"
                      >
                        <span>{isHi ? faq.questionHi || faq.questionEn : faq.questionEn}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                        />
                      </button>
                      {isOpen && (
                        <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {isHi ? faq.answerHi || faq.answerEn : faq.answerEn}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Smart Anti-Repeat "ये भी पढ़ें" Strip (Never loops back to visited articles) */}
          {nonRepeatingRelated.length > 0 && (
            <RelatedReadingWidget
              variant="strip"
              items={nonRepeatingRelated}
              lang={lang}
              onNavigate={navigate}
              headingMix="ये भी पढ़ें — ताज़ा Current Affairs व भर्तियाँ"
              headingHi="ये भी पढ़ें — संबंधित करंट अफेयर्स व अपडेट्स"
              headingEn="Read Also — Fresh Current Affairs & Jobs"
            />
          )}

          <div>
            <button
              type="button"
              onClick={() => navigate(`/current-affairs/date/${post.date}`)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>
                {isHi
                  ? `${readableDate} के सभी करंट अफेयर्स देखें`
                  : `View All Current Affairs for ${readableDate}`}
              </span>
            </button>
          </div>
        </article>

        {/* Sticky 4-Column Right Sidebar */}
        <div className="lg:col-span-4">
          <div className="mb-5 hidden lg:block">
            <div className="sticky top-24">
              <figure>
                <CaArticlePhoto
                  imageUrl={post.imageUrl}
                  imageAlt={post.imageAlt || post.headlineEn}
                  imageOverlayText={post.imageOverlayText}
                  category={post.category}
                  headline={isHi ? post.headlineHi || post.headlineEn : post.headlineEn}
                  date={post.date}
                />
                {post.imageCaption && (
                  <figcaption className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {post.imageCaption}
                    {post.imageEventYear ? ` (${post.imageEventYear})` : ''}
                  </figcaption>
                )}
              </figure>
            </div>
          </div>
          <CaRightSidebar
            latestDate={post.date}
            recentPosts={recentPosts}
            latestJobs={latestJobs}
          />
        </div>
      </div>

      <CurrentAffairsReadingMode
        open={fullscreenReading}
        onClose={() => setFullscreenReading(false)}
        articles={[post]}
        initialReadBoth={readMode === 'both'}
      />
    </div>
  );
};
