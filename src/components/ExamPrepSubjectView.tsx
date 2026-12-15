import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Download,
  Edit3,
  FolderOpen,
  HelpCircle,
  Layers,
  ListChecks,
  Play,
  Plus,
  Printer,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { getSubjectDefaultCoverUrl, isNcertCoreSubject } from '../../shared/ncertChapters';
import type {
  CurrentAffairMockTest,
  ExamBoardFolder,
  ExamSubject,
  JobPost,
  SubjectChapter,
  SubjectStudyItem,
} from '../../shared/types';
import { formatSafeDate } from '../../shared/utils';
import { formatCompactIstLastUpdated } from '../../shared/v25Rules';
import { EXAM_BOARD_SYLLABUS_LINKS } from '../../shared/v26Rules';
import { isHindiLike, useApp } from '../context/AppContext';
import { useOwnerLiveEdit } from '../context/OwnerLiveEditContext';
import { fetchPublicJson } from '../lib/api';
import { printExportUrl } from '../lib/printHtml';
import {
  pickNonRepeatingRelated,
  recordVisitedSlug,
  type RelatedReadingItem,
} from '../lib/relatedReading';
import { getSubjectVisualMeta } from '../lib/subjectVisuals';
import { CyberSchematicVisual } from './CyberSchematicVisual';
import { CaMockTestRunner } from './CaMockTestRunner';
import { ClassNotesTabView } from './ClassNotesTabView';
import { DynamicDiscoverySidebar } from './DynamicDiscoverySidebar';
import { MathRichText, QuestionFigureRenderer } from './MathRichText';
import { NcertTextbookReader } from './NcertTextbookReader';
import { MicroDateCaption } from './MicroDateCaption';
import { RelatedReadingWidget } from './RelatedReadingWidget';
import { recordRecentlyViewed } from '../utils/recentlyViewed';
import { applyRouteSeo } from '../utils/seo';

interface EnrichedSubjectChapter extends SubjectChapter {
  itemCount?: number;
  topicCount?: number;
  lastUpdatedAt?: string | null;
}

interface SubjectDetailResponse {
  found: boolean;
  subject: ExamSubject | null;
  chapterCatalog?: EnrichedSubjectChapter[];
  chapters: SubjectStudyItem[];
  oneLiners: SubjectStudyItem[];
  importantItems: SubjectStudyItem[];
  quizItems: SubjectStudyItem[];
  classNotes?: SubjectStudyItem[];
  quizQuestions: Array<{
    id: string;
    questionEn: string;
    questionHi: string;
    optionsEn: string[];
    optionsHi: string[];
    correctIndex: number;
    answerIndex?: number;
    explanationEn: string;
    explanationHi: string;
    figureSvg?: string;
    figureImageUrl?: string;
    figureAlt?: string;
    figureCaptionEn?: string;
    figureCaptionHi?: string;
    figureTable?: { headers: string[]; rows: string[][] };
    solutionStepsEn?: string[];
    solutionStepsHi?: string[];
    shortcutTipEn?: string;
    shortcutTipHi?: string;
    topic?: string;
    pyqExamName?: string;
    pyqDate?: string;
    pyqShift?: string;
    pyqQuestionNumber?: string | number;
    pyqSourceUrl?: string;
    chapterSlug?: string | null;
    chapterNumber?: number | null;
    topicSlug?: string | null;
    sourceTitleEn: string;
    sourceTitleHi: string;
  }>;
  mockTests: Array<CurrentAffairMockTest & { questionCount: number }>;
  allItems: SubjectStudyItem[];
}

/** Subject-aware crisp inline SVG banner for custom AI-created subjects (Mathematics, Computer, GK, etc.) without a cover JPEG */
const ChapterFallbackArtwork: React.FC<{ subjectSlug: string; order: number; subjectName?: string }> = ({
  subjectSlug,
  order,
  subjectName,
}) => {
  const slug = String(subjectSlug || '').toLowerCase();
  const isNcert = isNcertCoreSubject(slug);
  const isMaths = slug.includes('math') || slug.includes('quant') || slug.includes('arith');
  const isReasoning = slug.includes('reason') || slug.includes('logic');
  const isComputer = slug.includes('comp') || slug.includes('it') || slug.includes('tech');

  const [c1, c2, c3, accent] = isMaths
    ? ['#061A2E', '#0F4C5C', '#059669', '#34D399']
    : isReasoning
      ? ['#0F1035', '#312E81', '#4F46E5', '#818CF8']
      : isComputer
        ? ['#0B132B', '#1C2541', '#0284C7', '#38BDF8']
        : ['#00122E', '#004C6D', '#007DA8', '#01E8FC'];

  const badgeLabel = isNcert
    ? `NCERT · ${(subjectName || subjectSlug).toUpperCase()}`
    : `${(subjectName || subjectSlug).toUpperCase()} · EXAM PREP`;

  return (
    <svg
      viewBox="0 0 640 360"
      role="img"
      aria-label={`${subjectName || subjectSlug} chapter ${order} artwork`}
      className="h-full w-full object-cover"
    >
      <defs>
        <linearGradient id={`chapGrad-${slug}-${order}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={c1} />
          <stop offset="55%" stopColor={c2} />
          <stop offset="100%" stopColor={c3} />
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill={`url(#chapGrad-${slug}-${order})`} />
      <circle cx="545" cy="72" r="112" fill={accent} opacity="0.14" />
      <circle cx="90" cy="312" r="92" fill={accent} opacity="0.10" />
      {isMaths ? (
        <>
          <path d="M70 285 Q 230 130 390 245 T 570 115" fill="none" stroke={accent} strokeWidth="5" strokeLinecap="round" />
          <rect x="430" y="195" width="115" height="82" rx="12" fill="#FFFFFF" opacity="0.08" stroke={accent} strokeWidth="2" />
          <text x="455" y="246" fill="#FFFFFF" fontSize="34" fontWeight="800" fontFamily="Georgia, serif" opacity="0.9">
            ∑ π √x
          </text>
        </>
      ) : isReasoning ? (
        <>
          <circle cx="445" cy="215" r="52" fill={accent} opacity="0.18" stroke={accent} strokeWidth="3" />
          <circle cx="510" cy="215" r="52" fill="#38BDF8" opacity="0.18" stroke="#38BDF8" strokeWidth="3" />
          <polygon points="150,265 215,195 280,265" fill="none" stroke={accent} strokeWidth="4" />
        </>
      ) : (
        <>
          <path
            d="M70 270 L180 215 L280 240 L410 140 L550 105"
            fill="none"
            stroke={accent}
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {[
            [180, 215],
            [280, 240],
            [410, 140],
            [550, 105],
          ].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r="7" fill="#FFFFFF" stroke={accent} strokeWidth="3" />
          ))}
        </>
      )}
      <rect x="70" y="295" width="500" height="2" fill="#94A3B8" opacity="0.35" />
      <text
        x="70"
        y="95"
        fill="#E0F2FE"
        fontSize="17"
        fontWeight="700"
        fontFamily="system-ui, sans-serif"
        letterSpacing="1.8"
      >
        {badgeLabel.slice(0, 34)}
      </text>
      <text
        x="70"
        y="144"
        fill="#FFFFFF"
        fontSize="38"
        fontWeight="800"
        fontFamily="system-ui, sans-serif"
      >
        Chapter {String(order).padStart(2, '0')}
      </text>
    </svg>
  );
};

export const ExamPrepSubjectView: React.FC<{
  subjectSlug: string;
  activeSubTab: string;
  onSelectSubTab: (tabId: string) => void;
}> = ({ subjectSlug, activeSubTab, onSelectSubTab }) => {
  const { lang, navigate, showToast, liveDataVersion } = useApp();
  const { liveEditMode, refreshNonce, ownerRequest, requestQuickEdit, requestSafeDelete } = useOwnerLiveEdit();
  const [data, setData] = useState<SubjectDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [hideAnswers, setHideAnswers] = useState(false);
  const [quizSelected, setQuizSelected] = useState<Record<string, number>>({});
  const [latestJobs, setLatestJobs] = useState<JobPost[]>([]);
  const [examBoards, setExamBoards] = useState<ExamBoardFolder[]>([]);
  // Exam Sub-Tab 3-Level Navigation: 12 Boards -> Sub-Exam Folders -> Vertical Numbered Chapters
  const [selectedBoardSlug, setSelectedBoardSlug] = useState<string | null>(null);
  const [selectedSubExamSlug, setSelectedSubExamSlug] = useState<string | null>(null);
  // Chapter -> Topic -> NCERT Textbook Reader Navigation State
  const [selectedChapterSlug, setSelectedChapterSlug] = useState<string | null>(null);
  const [selectedTopicSlug, setSelectedTopicSlug] = useState<string | null>(null);
  const [showAllFlatMode, setShowAllFlatMode] = useState<boolean>(false);
  const [inlineChapterMock, setInlineChapterMock] = useState<CurrentAffairMockTest | null>(null);

  const isHi = isHindiLike(lang);

  useEffect(() => {
    recordVisitedSlug(`subject-${subjectSlug}`);
    setQuizSelected({});
    setSelectedChapterSlug(null);
    setSelectedTopicSlug(null);
    setSelectedBoardSlug(null);
    setSelectedSubExamSlug(null);
    setShowAllFlatMode(false);
    setInlineChapterMock(null);
  }, [subjectSlug]);

  useEffect(() => {
    const subject = data?.subject;
    if (!subject) return;
    recordRecentlyViewed({
      id: subject.id,
      type: 'subject',
      titleEn: `${subject.nameEn} — Exam Prep`,
      titleHi: `${subject.nameHi || subject.nameEn} — एग्ज़ाम प्रेप`,
      href: `/exam-prep?subject=${encodeURIComponent(subject.slug)}`,
      badge: 'Exam Prep',
    });
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    applyRouteSeo({
      title: `${subject.nameEn} (${subject.nameHi}) — Free NCERT Chapters, PYQ Quiz & CBT Mock Tests`,
      description:
        subject.descriptionEn ||
        `Free ${subject.nameEn} NCERT chapter notes, Q-A one-liners, PYQ quiz, and Railway/SSC CBT mock tests in simple Hindi-English mix.`,
      canonicalPath: `/exam-prep?subject=${encodeURIComponent(subject.slug)}`,
      keywords: `${subject.nameEn}, ${subject.nameHi}, NCERT Notes, PYQ Mock Test, SSC, RRB, UPSC, Exam Prep, NextGenEra AI Cyber`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Course',
        name: `${subject.nameEn} Complete Exam Prep Course`,
        description: subject.descriptionEn || `${subject.nameEn} NCERT chapters and PYQ tests.`,
        provider: { '@type': 'Organization', name: 'NextGenEra AI Cyber', url: origin },
        isAccessibleForFree: true,
        inLanguage: ['hi-IN', 'en-IN'],
      },
    });
  }, [data?.subject]);

  useEffect(() => {
    const controller = new AbortController();
    if (!data || data.subject?.slug !== subjectSlug) {
      setLoading(true);
    }
    fetchPublicJson<SubjectDetailResponse>(
      `/api/public/exam-prep/subjects/${encodeURIComponent(subjectSlug)}`,
      controller.signal
    )
      .then((res) => setData(res))
      .catch(() => {
        if (!controller.signal.aborted && (!data || data.subject?.slug !== subjectSlug)) {
          setData(null);
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [subjectSlug, refreshNonce, liveDataVersion]);

  useEffect(() => {
    const controller = new AbortController();
    fetchPublicJson<{ examBoardFolders?: ExamBoardFolder[] }>(
      '/api/public/exam-prep/hierarchy',
      controller.signal
    )
      .then((res) => {
        if (Array.isArray(res?.examBoardFolders)) {
          setExamBoards(res.examBoardFolders);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [refreshNonce, liveDataVersion]);

  // Reset sub-navigation cleanly when switching between sub-tabs
  useEffect(() => {
    setSelectedChapterSlug(null);
    setSelectedTopicSlug(null);
    setSelectedBoardSlug(null);
    setSelectedSubExamSlug(null);
    setShowAllFlatMode(false);
    setInlineChapterMock(null);
  }, [activeSubTab]);

  // Smoothly scroll to top when drilling into a Chapter or Topic
  useEffect(() => {
    if (selectedChapterSlug || selectedTopicSlug) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [selectedChapterSlug, selectedTopicSlug]);

  useEffect(() => {
    const controller = new AbortController();
    fetchPublicJson<{ items?: JobPost[] }>('/api/public/jobs?limit=12&sort=latest', controller.signal)
      .then((res) => setLatestJobs(Array.isArray(res.items) ? res.items : []))
      .catch(() => setLatestJobs([]));
    return () => controller.abort();
  }, [liveDataVersion]);

  const relatedRecommendations = useMemo<RelatedReadingItem[]>(() => {
    const jobItems: RelatedReadingItem[] = latestJobs.map((job) => ({
      slug: job.slug,
      href: `/jobs/${job.slug}`,
      titleEn: job.titleEn,
      titleHi: job.titleHi || job.titleEn,
      category: job.type === 'syllabus' ? 'Syllabus' : job.category || 'Govt Job',
      dateLabel: formatSafeDate(job.lastDate || job.updatedAt, lang),
    }));
    return pickNonRepeatingRelated({
      candidates: jobItems,
      currentSlug: `subject-${subjectSlug}`,
      count: 4,
      slotKey: `subject-${subjectSlug}-${activeSubTab}`,
      markAsShown: false,
    });
  }, [latestJobs, subjectSlug, activeSubTab, lang]);

  const chapterCatalog = useMemo(() => data?.chapterCatalog || [], [data]);

  const activeChapter = useMemo(() => {
    if (!selectedChapterSlug) return null;
    return chapterCatalog.find((c) => c.slug === selectedChapterSlug) || null;
  }, [chapterCatalog, selectedChapterSlug]);

  // Merge NCERT chapter defaultTopics + published SubjectStudyItems matching activeChapter
  const chapterTopics = useMemo(() => {
    if (!activeChapter || !data) return [];
    const matchingItems = (data.allItems || []).filter(
      (it) =>
        it.contentType !== 'class_notes' &&
        (it.chapterSlug === activeChapter.slug ||
          (activeChapter.order && it.chapterNumber === activeChapter.order && !it.chapterSlug))
    );
    const byTopicSlug = new Map<
      string,
      {
        slug: string;
        titleEn: string;
        titleHi: string;
        coverImageUrl?: string;
        summaryEn?: string;
        summaryHi?: string;
        items: SubjectStudyItem[];
        updatedAt?: string;
      }
    >();

    for (const dt of activeChapter.defaultTopics || []) {
      byTopicSlug.set(dt.slug, {
        slug: dt.slug,
        titleEn: dt.titleEn,
        titleHi: dt.titleHi,
        coverImageUrl: activeChapter.coverImageUrl || getSubjectDefaultCoverUrl(activeChapter.subjectSlug),
        items: [],
        updatedAt: activeChapter.updatedAt,
      });
    }

    for (const item of matchingItems) {
      const tSlug = item.topicSlug || item.slug;
      const existing = byTopicSlug.get(tSlug);
      if (existing) {
        existing.items.push(item);
        if (item.coverImageUrl || item.imageUrl) {
          existing.coverImageUrl = item.coverImageUrl || item.imageUrl;
        }
        if (item.summaryEn && !existing.summaryEn) existing.summaryEn = item.summaryEn;
        if (item.summaryHi && !existing.summaryHi) existing.summaryHi = item.summaryHi;
        if (item.updatedAt && (!existing.updatedAt || item.updatedAt > existing.updatedAt)) {
          existing.updatedAt = item.updatedAt;
        }
      } else {
        byTopicSlug.set(tSlug, {
          slug: tSlug,
          titleEn: item.topicTitleEn || item.titleEn,
          titleHi: item.topicTitleHi || item.titleHi || item.titleEn,
          coverImageUrl:
            item.coverImageUrl ||
            item.imageUrl ||
            activeChapter.coverImageUrl ||
            getSubjectDefaultCoverUrl(activeChapter.subjectSlug),
          summaryEn: item.summaryEn,
          summaryHi: item.summaryHi,
          items: [item],
          updatedAt: item.updatedAt,
        });
      }
    }

    return Array.from(byTopicSlug.values());
  }, [activeChapter, data]);

  const activeTopic = useMemo(() => {
    if (!selectedTopicSlug) return null;
    return chapterTopics.find((t) => t.slug === selectedTopicSlug) || null;
  }, [chapterTopics, selectedTopicSlug]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-44 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-44 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  if (!data?.found || !data.subject) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
          {isHi ? 'यह Subject अभी तैयार किया जा रहा है।' : 'This subject is being prepared.'}
        </p>
      </div>
    );
  }

  const sub = data.subject;
  const totalQaCount = data.oneLiners.reduce((sum, item) => sum + (item.qaPairs?.length || 0), 0);
  const subjectHiExportUrl = `/api/public/exam-prep/subjects/${encodeURIComponent(sub.slug)}/export.html?lang=hi`;
  const subjectBiExportUrl = `/api/public/exam-prep/subjects/${encodeURIComponent(sub.slug)}/export.html?lang=bilingual`;

  if (activeSubTab === 'mock_test') {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <h1 className="font-display text-lg font-extrabold text-slate-900 dark:text-white sm:text-xl">
            {isHi ? `${sub.nameEn} (${sub.nameHi}) — CBT Mock Tests` : `${sub.nameEn} — CBT Mock Tests`}
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {isHi
              ? 'असली Railway RRB (TCS iON) पैटर्न फुल-स्क्रीन CBT Test, 5-State Palette और तुरंत Hindi/English भाषा स्विच के साथ।'
              : 'Authentic Railway RRB (TCS iON) full-screen CBT engine with 5-state palette & instant Hindi/English language switcher.'}
          </p>
        </div>
        <CaMockTestRunner subjectSlug={sub.slug} />
      </div>
    );
  }

  if (activeSubTab === 'class_notes') {
    return (
      <div className="space-y-6">
        <ClassNotesTabView
          subjectSlug={sub.slug}
          subjectNameEn={sub.nameEn}
          subjectNameHi={sub.nameHi}
          initialItems={data.classNotes || []}
        />
        {relatedRecommendations.length > 0 && (
          <RelatedReadingWidget
            variant="strip"
            items={relatedRecommendations}
            lang={lang}
            onNavigate={navigate}
            headingMix="ये भी पढ़ें — ताज़ा भर्तियाँ व Official Syllabus"
            headingHi="ये भी पढ़ें — ताज़ा भर्तियाँ व सिलेबस"
            headingEn="Read Also — Latest Jobs & Official Syllabus"
          />
        )}
      </div>
    );
  }

  const subjectVisual = getSubjectVisualMeta(sub.slug);

  return (
    <div className="min-w-0 space-y-6 overflow-x-hidden">
      {/* Modern Editorial Subject Studio Banner (Zero Extra Firebase Reads) */}
      <section
        data-testid={`subject-studio-hero-${sub.slug}`}
        className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid items-stretch lg:grid-cols-12">
          <div className="relative overflow-hidden bg-[#00122E] text-white lg:col-span-7">
            <div className="pointer-events-none absolute inset-0 opacity-70">
              <CyberSchematicVisual variant="subject" subjectSlug={sub.slug} backdropOnly />
            </div>
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#00122E]/95 via-[#00122E]/82 to-[#00122E]/60" />

            <div className="relative flex h-full flex-col justify-between gap-4 p-4 sm:p-6">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#01E8FC] sm:text-[11px] sm:tracking-[0.14em]">
                  Exam Prep · {isHi ? subjectVisual.disciplineHi : subjectVisual.disciplineEn}
                </p>
                <h1 className="mt-1.5 break-words font-display text-xl font-extrabold tracking-tight text-white sm:text-3xl">
                  {isHi ? `${sub.nameEn} (${sub.nameHi})` : sub.nameEn}
                </h1>
                <p className="mt-1.5 break-words text-xs leading-relaxed text-slate-200 sm:mt-2 sm:text-sm">
                  {isHi ? sub.descriptionHi : sub.descriptionEn}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSelectSubTab('mock_test')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#007DA8] px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-[#0297C9] sm:px-4 sm:py-2.5 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 shrink-0" />
                  <span>{isHi ? 'CBT Mock Test शुरू करें' : 'Start CBT Mock Test'}</span>
                </button>
                <a
                  href={subjectHiExportUrl}
                  download
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-xs font-bold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  <span>Hindi A4</span>
                </a>
                <a
                  href={subjectBiExportUrl}
                  download
                  className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/40 bg-cyan-500/20 px-3 py-2 text-xs font-bold text-cyan-100 backdrop-blur-xs transition-colors hover:bg-cyan-500/30"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  <span>Bilingual A4</span>
                </a>
                <button
                  type="button"
                  onClick={() => printExportUrl(isHi ? subjectHiExportUrl : subjectBiExportUrl)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-xs font-bold text-white backdrop-blur-xs transition-colors hover:bg-white/20 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5 shrink-0" />
                  <span>Print</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Subject-Specific Animated Coded Storyline */}
          <div className="relative min-h-[162px] overflow-hidden border-t border-white/10 bg-[#041226] lg:col-span-5 lg:min-h-[210px] lg:border-l lg:border-t-0">
            <CyberSchematicVisual
              variant="subject"
              subjectSlug={sub.slug}
              subjectHighlights={{
                isHi,
                subjectName: isHi && sub.nameHi ? sub.nameHi : sub.nameEn,
                chaptersCount: chapterCatalog.length > 0 ? chapterCatalog.length : data.chapters.length,
                oneLinersCount: totalQaCount,
                importantCount: data.importantItems.length,
                quizCount: data.quizQuestions.length,
                mockCount: data.mockTests.length,
                classNotesCount: (data.classNotes || []).length,
                topChapters: chapterCatalog
                  .slice(0, 3)
                  .map((c) => (isHi && c.titleHi ? c.titleHi : c.titleEn)),
              }}
            />
          </div>
        </div>

        {/* Quick Metric Counters */}
        <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-3 lg:grid-cols-6 sm:p-5">
          {[
            {
              id: 'chapters',
              labelEn: isNcertCoreSubject(sub.slug) ? 'NCERT Chapters' : 'Chapters',
              labelHi: isNcertCoreSubject(sub.slug) ? 'NCERT Chapters' : 'Chapters',
              count: chapterCatalog.length > 0 ? chapterCatalog.length : data.chapters.length,
            },
            { id: 'one_liners', labelEn: 'Q-A One-Liners', labelHi: 'Q-A One-Liners', count: totalQaCount },
            { id: 'important', labelEn: 'Important', labelHi: 'Important', count: data.importantItems.length },
            { id: 'quiz', labelEn: 'Quiz MCQs', labelHi: 'Quiz MCQs', count: data.quizQuestions.length },
            { id: 'mock_test', labelEn: 'CBT Mocks', labelHi: 'CBT Mocks', count: data.mockTests.length },
            { id: 'class_notes', labelEn: 'Class Notes', labelHi: 'Class Notes', count: (data.classNotes || []).length },
          ].map((stat) => (
            <button
              key={stat.id}
              type="button"
              onClick={() => {
                setSelectedChapterSlug(null);
                setSelectedTopicSlug(null);
                onSelectSubTab(stat.id);
              }}
              className={`min-w-0 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                activeSubTab === stat.id
                  ? 'border-[#007DA8] bg-cyan-50/70 dark:border-[#01E8FC] dark:bg-cyan-950/40'
                  : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/40'
              }`}
            >
              <p className="font-mono-tabular text-lg font-extrabold text-slate-900 dark:text-white">{stat.count}</p>
              <p className="truncate text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                {isHi ? stat.labelHi : stat.labelEn}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* ==================== SUB-TAB: EXAM (12 BOARDS -> SUB-EXAMS -> VERTICAL NUMBERED CHAPTERS + SIDEBAR) ==================== */}
      {activeSubTab === 'exam' && (() => {
        const activeBoard = selectedBoardSlug
          ? examBoards.find((b) => b.slug === selectedBoardSlug) || null
          : null;
        const activeSubExam =
          activeBoard && selectedSubExamSlug
            ? activeBoard.subExams.find((se) => se.slug === selectedSubExamSlug) || null
            : null;

        const handleAddBoard = () => {
          requestQuickEdit({
            title: 'Add Exam Board Folder',
            submitLabel: 'Add Board',
            fields: [
              { key: 'titleEn', label: 'Board Title (English)', placeholder: 'e.g. RAILWAY', required: true },
              { key: 'titleHi', label: 'Board Title (Hindi)', placeholder: 'जैसे: रेलवे भर्ती बोर्ड' },
              { key: 'descriptionEn', label: 'Short Description', placeholder: 'RRB ALP, NTPC, Group D exams' },
            ],
            initialValues: { titleEn: '', titleHi: '', descriptionEn: '' },
            onSubmit: async (vals) => {
              await ownerRequest('/api/owner/exam-boards', {
                method: 'POST',
                body: JSON.stringify({
                  titleEn: vals.titleEn.trim(),
                  titleHi: vals.titleHi.trim() || vals.titleEn.trim(),
                  descriptionEn: vals.descriptionEn.trim(),
                }),
              });
              showToast('Exam Board Folder added', 'success');
            },
          });
        };

        const handleAddSubExam = (board: ExamBoardFolder) => {
          requestQuickEdit({
            title: `Add Exam Folder inside ${board.titleEn}`,
            submitLabel: 'Add Exam Folder',
            fields: [
              { key: 'titleEn', label: 'Exam Name (English)', placeholder: 'e.g. RRB ALP CBT-1', required: true },
              { key: 'titleHi', label: 'Exam Name (Hindi)', placeholder: 'जैसे: RRB ALP CBT-1' },
              { key: 'descriptionEn', label: 'Short Description', placeholder: 'Syllabus chapters & practice' },
            ],
            initialValues: { titleEn: '', titleHi: '', descriptionEn: '' },
            onSubmit: async (vals) => {
              await ownerRequest(`/api/owner/exam-boards/${encodeURIComponent(board.slug)}/sub-exams`, {
                method: 'POST',
                body: JSON.stringify({
                  titleEn: vals.titleEn.trim(),
                  titleHi: vals.titleHi.trim() || vals.titleEn.trim(),
                  descriptionEn: vals.descriptionEn.trim(),
                }),
              });
              showToast('Sub-Exam folder added', 'success');
            },
          });
        };

        const taggedChapters = activeBoard
          ? chapterCatalog.filter((ch) => {
              const boardMatch = (ch.examBoardSlugs || []).includes(activeBoard.slug);
              const subMatch = activeSubExam
                ? (ch.subExamSlugs || []).includes(activeSubExam.slug)
                : false;
              return activeSubExam ? subMatch || boardMatch : boardMatch;
            })
          : [];
        const examChapters = taggedChapters.length > 0 ? taggedChapters : chapterCatalog;
        const showingCoreFallback = Boolean(activeSubExam && taggedChapters.length === 0);

        return (
          <section className="space-y-4" data-testid="subject-exam-tab">
            {/* Breadcrumb Address Bar */}
            <nav
              aria-label="Exam Folder Breadcrumb"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300">
                <button
                  type="button"
                  onClick={() => navigate('/exam-prep?view=home')}
                  className="text-slate-500 hover:text-[#007DA8] dark:text-slate-400 cursor-pointer"
                >
                  Exam Prep
                </button>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBoardSlug(null);
                    setSelectedSubExamSlug(null);
                    setSelectedChapterSlug(null);
                    setSelectedTopicSlug(null);
                  }}
                  className="font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer"
                >
                  {sub.nameEn}
                </button>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBoardSlug(null);
                    setSelectedSubExamSlug(null);
                    setSelectedChapterSlug(null);
                    setSelectedTopicSlug(null);
                  }}
                  className={!activeBoard ? 'font-extrabold text-slate-900 dark:text-white' : 'font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer'}
                >
                  Exam
                </button>
                {activeBoard && (
                  <>
                    <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSubExamSlug(null);
                        setSelectedChapterSlug(null);
                        setSelectedTopicSlug(null);
                      }}
                      className={!activeSubExam ? 'font-extrabold text-slate-900 dark:text-white' : 'font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer'}
                    >
                      {activeBoard.titleEn}
                    </button>
                  </>
                )}
                {activeSubExam && (
                  <>
                    <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedChapterSlug(null);
                        setSelectedTopicSlug(null);
                      }}
                      className={!activeChapter ? 'font-extrabold text-slate-900 dark:text-white' : 'font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer'}
                    >
                      {activeSubExam.titleEn}
                    </button>
                  </>
                )}
                {activeChapter && (
                  <>
                    <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                    <span className="truncate font-extrabold text-slate-900 dark:text-white">
                      {isHi ? activeChapter.titleHi : activeChapter.titleEn}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                {liveEditMode && !activeBoard && (
                  <button
                    type="button"
                    onClick={handleAddBoard}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-500/60 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 dark:bg-amber-950/50 dark:text-amber-200 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add Board</span>
                  </button>
                )}
                {liveEditMode && activeBoard && !activeSubExam && (
                  <button
                    type="button"
                    onClick={() => handleAddSubExam(activeBoard)}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-500/60 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 dark:bg-amber-950/50 dark:text-amber-200 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add Exam Folder</span>
                  </button>
                )}
              </div>
            </nav>

            {/* Level 1: 12 Exam Board Folders */}
            {!activeBoard ? (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-8 space-y-3">
                  <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
                    {isHi
                      ? `${sub.nameEn} — Exam Board चुनें (${examBoards.length} Boards)`
                      : `${sub.nameEn} — Select Exam Board (${examBoards.length} Boards)`}
                  </h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="exam-board-folder-grid">
                    {examBoards.map((board) => (
                      <div
                        key={board.slug}
                        className="group relative flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-[#007DA8] hover:shadow-sm dark:border-slate-800 dark:bg-slate-900"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedBoardSlug(board.slug)}
                          className="flex flex-1 flex-col text-left cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-50 text-[#007DA8] dark:bg-cyan-950/60 dark:text-[#01E8FC]">
                              <FolderOpen className="h-4 w-4" />
                            </span>
                            <span className="font-mono-tabular text-[11px] font-bold text-slate-500 dark:text-slate-400">
                              {board.subExams.length} {board.subExams.length === 1 ? 'Exam' : 'Exams'}
                            </span>
                          </div>
                          <h3 className="mt-3 font-display text-lg font-extrabold tracking-tight text-slate-900 group-hover:text-[#007DA8] dark:text-white dark:group-hover:text-[#01E8FC]">
                            {board.titleEn}
                          </h3>
                          {isHi && board.titleHi && board.titleHi !== board.titleEn && (
                            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">{board.titleHi}</p>
                          )}
                          <p className="mt-1.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                            {board.subExams.slice(0, 4).map((se) => se.titleEn).join(' · ')}
                          </p>
                        </button>
                        {liveEditMode && (
                          <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() =>
                                requestSafeDelete({
                                  title: `Delete Board "${board.titleEn}"?`,
                                  description: 'Removes this Exam Board folder from navigation.',
                                  confirmLabel: 'Delete Board',
                                  onConfirm: async () => {
                                    await ownerRequest(`/api/owner/exam-boards/${encodeURIComponent(board.slug)}`, { method: 'DELETE' });
                                    showToast('Exam Board deleted', 'success');
                                  },
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="lg:col-span-4">
                  <DynamicDiscoverySidebar excludeSubject={sub.slug} />
                </div>
              </div>
            ) : !activeSubExam ? (
              /* Level 2: Sub-Exam Folders inside selected Board */
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-8 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
                      {activeBoard.titleEn} — {isHi ? 'परीक्षा फ़ोल्डर चुनें' : 'Select Sub-Exam Folder'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSelectedBoardSlug(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>All Boards</span>
                    </button>
                  </div>
                  {EXAM_BOARD_SYLLABUS_LINKS[activeBoard.slug] && (
                    <div
                      data-testid={`board-syllabus-links-${activeBoard.slug}`}
                      className="rounded-xl border border-[#007DA8]/25 bg-cyan-50/50 p-3.5 dark:border-cyan-900/50 dark:bg-cyan-950/20"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-extrabold text-[#007DA8] dark:text-[#01E8FC]">
                          {isHi
                            ? `${activeBoard.shortCode || activeBoard.titleEn} — सिलेबस लिंक किए गए विषय व वेटेज`
                            : `${activeBoard.shortCode || activeBoard.titleEn} — Linked Syllabus Subjects & Weightage`}
                        </p>
                        <button
                          type="button"
                          onClick={() => navigate('/exam-prep?view=mock_test')}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#007DA8] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#006285] cursor-pointer"
                        >
                          <Play className="h-3 w-3" />
                          <span>{isHi ? 'PYQ Mock Tests खोलें' : 'Open PYQ Mock Tests'}</span>
                        </button>
                      </div>
                      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {EXAM_BOARD_SYLLABUS_LINKS[activeBoard.slug].map((link) => (
                          <button
                            key={link.subjectSlug}
                            type="button"
                            onClick={() => navigate(`/exam-prep?subject=${encodeURIComponent(link.subjectSlug)}`)}
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left transition-colors hover:border-[#007DA8] dark:border-slate-800 dark:bg-slate-900 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                                {isHi ? link.labelHi : link.labelEn}
                              </p>
                              <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                                {link.weightageEn}
                              </p>
                            </div>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#007DA8] dark:text-[#01E8FC]" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="exam-subfolder-grid">
                    {activeBoard.subExams.map((se) => (
                      <div
                        key={se.slug}
                        className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-[#007DA8] hover:shadow-sm dark:border-slate-800 dark:bg-slate-900"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedSubExamSlug(se.slug)}
                          className="flex flex-1 flex-col text-left cursor-pointer"
                        >
                          <h3 className="font-display text-base font-extrabold text-slate-900 group-hover:text-[#007DA8] dark:text-white dark:group-hover:text-[#01E8FC]">
                            {se.titleEn}
                          </h3>
                          {isHi && se.titleHi && se.titleHi !== se.titleEn && (
                            <p className="mt-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300">{se.titleHi}</p>
                          )}
                          {(se.descriptionHi || se.descriptionEn) && (
                            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                              {isHi ? se.descriptionHi || se.descriptionEn : se.descriptionEn || se.descriptionHi}
                            </p>
                          )}
                          <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#007DA8] dark:text-[#01E8FC]">
                            <span>{isHi ? `${sub.nameEn} Chapters खोलें` : `Open ${sub.nameEn} Chapters`}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </span>
                        </button>
                        {liveEditMode && (
                          <div className="mt-2 flex justify-end border-t border-slate-100 pt-2 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() =>
                                requestSafeDelete({
                                  title: `Delete "${se.titleEn}"?`,
                                  description: `Removes ${se.titleEn} from ${activeBoard.titleEn}.`,
                                  confirmLabel: 'Delete Exam',
                                  onConfirm: async () => {
                                    await ownerRequest(
                                      `/api/owner/exam-boards/${encodeURIComponent(activeBoard.slug)}/sub-exams/${encodeURIComponent(se.slug)}`,
                                      { method: 'DELETE' }
                                    );
                                    showToast('Sub-Exam folder deleted', 'success');
                                  },
                                })
                              }
                              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="lg:col-span-4">
                  <DynamicDiscoverySidebar excludeSubject={sub.slug} />
                </div>
              </div>
            ) : !activeChapter ? (
              /* Level 3: Vertical Numbered Chapter List (~70%) + DynamicDiscoverySidebar (~30%) */
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-8 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
                        {activeSubExam.titleEn} · {sub.nameEn} Chapters
                      </h2>
                      {showingCoreFallback && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {isHi
                            ? 'Core NCERT Syllabus Chapters — परीक्षा के लिए पूर्ण अध्याय सूची'
                            : 'Core NCERT Syllabus Chapters mapped for this exam'}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedSubExamSlug(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>{activeBoard.titleEn}</span>
                    </button>
                  </div>

                  <div className="space-y-2" data-testid="exam-numbered-chapter-list">
                    {examChapters.map((ch, idx) => {
                      const topicCount = Math.max(ch.defaultTopics?.length || 0, ch.topicCount || 0);
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => {
                            setSelectedChapterSlug(ch.slug);
                            setSelectedTopicSlug(null);
                          }}
                          className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left transition-all hover:border-[#007DA8] hover:bg-slate-50/70 dark:border-slate-800 dark:bg-[#0F172A] dark:hover:border-[#01E8FC] dark:hover:bg-slate-900 cursor-pointer"
                        >
                          <div className="min-w-0 flex items-baseline gap-2.5">
                            <span className="font-mono-tabular shrink-0 text-sm font-extrabold text-[#007DA8] dark:text-[#01E8FC]">
                              {idx + 1}.
                            </span>
                            <div className="min-w-0">
                              <p className="break-words text-sm font-bold text-slate-900 group-hover:text-[#007DA8] dark:text-slate-100 dark:group-hover:text-[#01E8FC] sm:text-[15px]">
                                {isHi && ch.titleHi && ch.titleHi !== ch.titleEn
                                  ? `${ch.titleHi} (${ch.titleEn})`
                                  : ch.titleEn}
                              </p>
                              <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                {topicCount} {topicCount === 1 ? 'Topic' : 'Topics'}
                                {ch.lastUpdatedAt ? ` · Updated ${formatCompactIstLastUpdated(ch.lastUpdatedAt)}` : ''}
                              </p>
                              <MicroDateCaption date={ch.lastUpdatedAt || ch.updatedAt} fallbackDate={ch.createdAt} lang={lang} />
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#007DA8] dark:group-hover:text-[#01E8FC]" />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="lg:col-span-4">
                  <DynamicDiscoverySidebar excludeSubject={sub.slug} />
                </div>
              </div>
            ) : !activeTopic ? (
              /* Level 4 inside Exam Tab: Numbered Topics inside selected Chapter */
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-8 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                      {isHi ? activeChapter.titleHi : activeChapter.titleEn} — Topics
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSelectedChapterSlug(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Chapters</span>
                    </button>
                  </div>
                  <div className="space-y-2">
                    {chapterTopics.map((topic, idx) => (
                      <button
                        key={topic.slug}
                        type="button"
                        onClick={() => setSelectedTopicSlug(topic.slug)}
                        className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left transition-all hover:border-[#007DA8] dark:border-slate-800 dark:bg-[#0F172A] dark:hover:border-[#01E8FC] cursor-pointer"
                      >
                        <div className="min-w-0 flex items-baseline gap-2.5">
                          <span className="font-mono-tabular shrink-0 text-sm font-extrabold text-[#007DA8] dark:text-[#01E8FC]">
                            {idx + 1}.
                          </span>
                          <div className="min-w-0">
                            <p className="break-words text-sm font-bold text-slate-900 group-hover:text-[#007DA8] dark:text-slate-100 dark:group-hover:text-[#01E8FC]">
                              {isHi ? topic.titleHi : topic.titleEn}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {topic.items.length > 0 ? 'NCERT Notes Ready' : 'Study Capsule'}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="lg:col-span-4">
                  <DynamicDiscoverySidebar excludeSubject={sub.slug} />
                </div>
              </div>
            ) : (
              /* Level 5 inside Exam Tab: Authentic NCERT Textbook Reader */
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedTopicSlug(null)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>All Topics</span>
                  </button>
                </div>
                {activeTopic.items.length > 0 ? (
                  <div className="space-y-6">
                    {activeTopic.items.map((item) => (
                      <NcertTextbookReader
                        key={item.id}
                        item={item}
                        subjectLabel={`${sub.nameEn} · ${activeSubExam.titleEn}`}
                        exportHtmlUrl={`${isHi ? subjectHiExportUrl : subjectBiExportUrl}&chapterSlug=${encodeURIComponent(activeChapter.slug)}`}
                        chapterTopics={chapterTopics.map((ct) => ({
                          slug: ct.slug,
                          titleEn: ct.titleEn,
                          titleHi: ct.titleHi,
                        }))}
                        activeTopicSlug={activeTopic.slug}
                        onSelectChapterTopic={(nextSlug) => setSelectedTopicSlug(nextSlug)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center dark:border-slate-700 dark:bg-slate-900">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {isHi ? `${activeTopic.titleHi} — NCERT Notes जल्द अपडेट होंगे` : `${activeTopic.titleEn} — Full NCERT Notes Coming Soon`}
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })()}

      {/* ==================== SUB-TAB: HOME or CHAPTERS (VERTICAL NUMBERED LIST + DISCOVERY SIDEBAR + NCERT READER) ==================== */}
      {(activeSubTab === 'home' || activeSubTab === 'chapters') && (
        <section className="space-y-4">
          {/* LEVEL 3: AUTHENTIC NCERT TEXTBOOK READER */}
          {activeChapter && activeTopic ? (
            <div data-testid="ncert-topic-detail" className="space-y-4">
              {/* Breadcrumb Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTopicSlug(null);
                      setSelectedChapterSlug(null);
                    }}
                    className="font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer"
                  >
                    {sub.nameEn}
                  </button>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <button
                    type="button"
                    onClick={() => setSelectedTopicSlug(null)}
                    className="truncate font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer"
                  >
                    {isHi ? activeChapter.titleHi : activeChapter.titleEn}
                  </button>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span className="truncate font-extrabold text-slate-900 dark:text-white">
                    {isHi ? activeTopic.titleHi : activeTopic.titleEn}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="ncert-back-to-topics"
                  onClick={() => setSelectedTopicSlug(null)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>All Topics</span>
                </button>
              </div>

              {activeTopic.items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
                  <BookOpen className="mx-auto h-8 w-8 text-[#007DA8] dark:text-[#01E8FC]" />
                  <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                    {isHi
                      ? `${activeTopic.titleHi} — ${isNcertCoreSubject(sub.slug) ? 'NCERT Book Notes' : 'Chapter Notes'} जल्द अपडेट होंगे`
                      : `${activeTopic.titleEn} — Full ${isNcertCoreSubject(sub.slug) ? 'NCERT Book Notes' : 'Chapter Notes'} Coming Soon`}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    {isHi
                      ? activeChapter.descriptionHi || activeChapter.descriptionEn
                      : activeChapter.descriptionEn || activeChapter.descriptionHi}
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectSubTab('one_liners')}
                      className="rounded-lg bg-[#007DA8] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      {isHi ? 'Q-A One-Liners पढ़ें' : 'Read Q-A One-Liners'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectSubTab('mock_test')}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      {isHi ? 'CBT Mock Test दें' : 'Take CBT Mock Test'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {activeTopic.items.map((item) => (
                    <NcertTextbookReader
                      key={item.id}
                      item={item}
                      subjectLabel={`${sub.nameEn} · Ch. ${activeChapter.order}`}
                      exportHtmlUrl={`${isHi ? subjectHiExportUrl : subjectBiExportUrl}&chapterSlug=${encodeURIComponent(activeChapter.slug)}`}
                      chapterTopics={chapterTopics.map((ct) => ({
                        slug: ct.slug,
                        titleEn: ct.titleEn,
                        titleHi: ct.titleHi,
                      }))}
                      activeTopicSlug={activeTopic.slug}
                      onSelectChapterTopic={(nextSlug) => setSelectedTopicSlug(nextSlug)}
                      ownerActions={
                        liveEditMode ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                requestQuickEdit({
                                  title: `Edit Note: ${item.titleEn}`,
                                  submitLabel: 'Save Note',
                                  fields: [
                                    { key: 'titleEn', label: 'Title (English)', required: true },
                                    { key: 'titleHi', label: 'Title (Hindi)' },
                                    { key: 'summaryEn', label: 'Summary (English)', multiline: true },
                                  ],
                                  initialValues: {
                                    titleEn: item.titleEn || '',
                                    titleHi: item.titleHi || '',
                                    summaryEn: item.summaryEn || '',
                                  },
                                  onSubmit: async (vals) => {
                                    await ownerRequest(
                                      `/api/owner/subjects/${encodeURIComponent(sub.slug)}/items/${encodeURIComponent(item.id)}`,
                                      {
                                        method: 'PATCH',
                                        body: JSON.stringify({
                                          titleEn: vals.titleEn.trim(),
                                          titleHi: vals.titleHi.trim() || vals.titleEn.trim(),
                                          summaryEn: vals.summaryEn.trim(),
                                        }),
                                      }
                                    );
                                    showToast('Study note updated', 'success');
                                  },
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-amber-400/60 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-900 dark:bg-amber-950/50 dark:text-amber-200 cursor-pointer"
                            >
                              <Edit3 className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                requestSafeDelete({
                                  title: `Delete "${item.titleEn}"?`,
                                  description: 'This permanently deletes this chapter note from the subject.',
                                  confirmLabel: 'Delete Note',
                                  onConfirm: async () => {
                                    await ownerRequest(
                                      `/api/owner/subjects/${encodeURIComponent(sub.slug)}/items/${encodeURIComponent(item.id)}`,
                                      { method: 'DELETE' }
                                    );
                                    showToast('Study note deleted', 'success');
                                  },
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-rose-400/60 bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700 dark:bg-rose-950/50 dark:text-rose-200 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </div>
                        ) : undefined
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          ) : activeChapter ? (
            /* LEVEL 2: VERTICAL NUMBERED TOPICS LIST + RIGHT DISCOVERY SIDEBAR */
            <div data-testid="ncert-topic-grid" className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-8 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="ncert-back-to-chapters"
                      onClick={() => {
                        setSelectedChapterSlug(null);
                        setSelectedTopicSlug(null);
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>All Chapters</span>
                    </button>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#007DA8] dark:text-[#01E8FC]">
                        {sub.nameEn} · Chapter {activeChapter.order}
                      </p>
                      <h2 className="truncate font-display text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
                        {isHi ? activeChapter.titleHi : activeChapter.titleEn}
                      </h2>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={`${subjectHiExportUrl}&chapterSlug=${encodeURIComponent(activeChapter.slug)}`}
                      download
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Hindi A4</span>
                    </a>
                    <a
                      href={`${subjectBiExportUrl}&chapterSlug=${encodeURIComponent(activeChapter.slug)}`}
                      download
                      className="inline-flex items-center gap-1 rounded-lg border border-cyan-200 bg-cyan-50/70 px-2.5 py-1.5 text-[11px] font-bold text-[#007DA8] dark:border-cyan-900/60 dark:bg-cyan-950/40 dark:text-[#01E8FC]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Bilingual A4</span>
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        printExportUrl(
                          `${isHi ? subjectHiExportUrl : subjectBiExportUrl}&chapterSlug=${encodeURIComponent(activeChapter.slug)}`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Print</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {chapterTopics.map((topic, idx) => (
                    <button
                      key={topic.slug}
                      type="button"
                      data-testid={`ncert-topic-card-${topic.slug}`}
                      onClick={() => setSelectedTopicSlug(topic.slug)}
                      className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left transition-all hover:border-[#007DA8] hover:bg-slate-50/70 dark:border-slate-800 dark:bg-[#0F172A] dark:hover:border-[#01E8FC] dark:hover:bg-slate-900 cursor-pointer"
                    >
                      <div className="min-w-0 flex items-baseline gap-2.5">
                        <span className="font-mono-tabular shrink-0 text-sm font-extrabold text-[#007DA8] dark:text-[#01E8FC]">
                          {idx + 1}.
                        </span>
                        <div className="min-w-0">
                          <h3 className="break-words text-sm font-bold text-slate-900 group-hover:text-[#007DA8] dark:text-slate-100 dark:group-hover:text-[#01E8FC] sm:text-[15px]">
                            {isHi && topic.titleHi && topic.titleHi !== topic.titleEn
                              ? `${topic.titleHi} (${topic.titleEn})`
                              : topic.titleEn}
                          </h3>
                          <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {topic.items.length > 0 ? 'NCERT Textbook Notes Ready' : 'Overview Ready'}
                            {topic.updatedAt ? ` · Updated ${formatCompactIstLastUpdated(topic.updatedAt)}` : ''}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#007DA8] dark:group-hover:text-[#01E8FC]" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-4">
                <DynamicDiscoverySidebar excludeSubject={sub.slug} />
              </div>
            </div>
          ) : (
            /* LEVEL 1: VERTICAL NUMBERED CHAPTER LIST (~70%) + RIGHT DISCOVERY SIDEBAR (~30%) */
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-8 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 font-display text-sm font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    <Layers className="h-4 w-4 text-[#007DA8] dark:text-[#01E8FC]" />
                    <span>
                      {isNcertCoreSubject(sub.slug)
                        ? `${sub.nameEn} · NCERT Chapters`
                        : `${sub.nameEn} · Chapters`}
                    </span>
                  </h2>
                  {liveEditMode && (
                    <button
                      type="button"
                      onClick={() =>
                        requestQuickEdit({
                          title: `Add Chapter to ${sub.nameEn}`,
                          submitLabel: 'Add Chapter',
                          fields: [
                            { key: 'titleEn', label: 'Chapter Title (English)', placeholder: 'e.g. Force and Laws of Motion', required: true },
                            { key: 'titleHi', label: 'Chapter Title (Hindi)', placeholder: 'जैसे: बल तथा गति के नियम' },
                            { key: 'descriptionEn', label: 'Short Description', placeholder: 'Key syllabus topics' },
                          ],
                          initialValues: { titleEn: '', titleHi: '', descriptionEn: '' },
                          onSubmit: async (vals) => {
                            await ownerRequest(`/api/owner/subjects/${encodeURIComponent(sub.slug)}/chapters`, {
                              method: 'POST',
                              body: JSON.stringify({
                                titleEn: vals.titleEn.trim(),
                                titleHi: vals.titleHi.trim() || vals.titleEn.trim(),
                                descriptionEn: vals.descriptionEn.trim(),
                                order: chapterCatalog.length + 1,
                              }),
                            });
                            showToast('Chapter added', 'success');
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-500/60 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 dark:bg-amber-950/50 dark:text-amber-200 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Chapter</span>
                    </button>
                  )}
                </div>

                {chapterCatalog.length > 0 ? (
                  <div className="space-y-2" data-testid="ncert-chapter-grid">
                    {chapterCatalog.map((ch, idx) => {
                      const lastUpdated = formatCompactIstLastUpdated(ch.lastUpdatedAt || ch.updatedAt);
                      const topicCount = Math.max(ch.defaultTopics?.length || 0, ch.topicCount || 0);
                      return (
                        <div
                          key={ch.id}
                          className="group flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3.5 transition-all hover:border-[#007DA8] hover:bg-slate-50/70 dark:border-slate-800 dark:bg-[#0F172A] dark:hover:border-[#01E8FC] dark:hover:bg-slate-900"
                        >
                          <button
                            type="button"
                            data-testid={`ncert-chapter-card-${ch.slug}`}
                            onClick={() => {
                              setSelectedChapterSlug(ch.slug);
                              setSelectedTopicSlug(null);
                            }}
                            className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left cursor-pointer"
                          >
                            <div className="min-w-0 flex items-baseline gap-2.5">
                              <span className="font-mono-tabular shrink-0 text-sm font-extrabold text-[#007DA8] dark:text-[#01E8FC]">
                                {ch.order || idx + 1}.
                              </span>
                              <div className="min-w-0">
                                <h3 className="break-words text-sm font-bold text-slate-900 group-hover:text-[#007DA8] dark:text-slate-100 dark:group-hover:text-[#01E8FC] sm:text-[15px]">
                                  {isHi && ch.titleHi && ch.titleHi !== ch.titleEn
                                    ? `${ch.titleHi} (${ch.titleEn})`
                                    : ch.titleEn}
                                </h3>
                                <p
                                  data-testid={`chapter-last-updated-${ch.slug}`}
                                  className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400"
                                >
                                  {topicCount} {topicCount === 1 ? 'Topic' : 'Topics'}
                                  {lastUpdated ? ` · Updated ${lastUpdated}` : ''}
                                </p>
                              </div>
                            </div>
                            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#007DA8] dark:group-hover:text-[#01E8FC]" />
                          </button>

                          {liveEditMode && (
                            <div className="flex shrink-0 items-center gap-1 border-l border-slate-200 pl-2 dark:border-slate-800">
                              <button
                                type="button"
                                title="Edit Chapter"
                                onClick={() =>
                                  requestQuickEdit({
                                    title: `Edit Chapter ${ch.order}`,
                                    submitLabel: 'Save',
                                    fields: [
                                      { key: 'titleEn', label: 'Title (English)', required: true },
                                      { key: 'titleHi', label: 'Title (Hindi)' },
                                      { key: 'descriptionEn', label: 'Description' },
                                    ],
                                    initialValues: {
                                      titleEn: ch.titleEn || '',
                                      titleHi: ch.titleHi || '',
                                      descriptionEn: ch.descriptionEn || '',
                                    },
                                    onSubmit: async (vals) => {
                                      await ownerRequest(`/api/owner/subjects/${encodeURIComponent(sub.slug)}/chapters`, {
                                        method: 'POST',
                                        body: JSON.stringify({
                                          slug: ch.slug,
                                          order: ch.order,
                                          titleEn: vals.titleEn.trim(),
                                          titleHi: vals.titleHi.trim() || vals.titleEn.trim(),
                                          descriptionEn: vals.descriptionEn.trim(),
                                        }),
                                      });
                                      showToast('Chapter updated', 'success');
                                    },
                                  })
                                }
                                className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#007DA8] dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Delete Chapter"
                                onClick={() =>
                                  requestSafeDelete({
                                    title: `Delete Chapter "${ch.titleEn}"?`,
                                    description: 'Removes this chapter from the subject chapter list.',
                                    confirmLabel: 'Delete Chapter',
                                    onConfirm: async () => {
                                      await ownerRequest(
                                        `/api/owner/subjects/${encodeURIComponent(sub.slug)}/chapters/${encodeURIComponent(ch.slug)}`,
                                        { method: 'DELETE' }
                                      );
                                      showToast('Chapter deleted', 'success');
                                    },
                                  })
                                }
                                className="rounded p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div
                    data-testid="ncert-chapter-empty-state"
                    className="overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center dark:border-slate-700 dark:bg-slate-900"
                  >
                    <p className="font-display text-sm font-bold text-slate-800 dark:text-slate-100">
                      {isHi
                        ? `${sub.nameEn} के Chapters जल्द जुड़ेंगे`
                        : `${sub.nameEn} Chapters Coming Soon`}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {isHi
                        ? 'जैसे ही कोई Chapter या Topic पब्लिश होगा, वह इसी Vertical Numbered List में स्वतः दिखेगा।'
                        : 'As soon as chapters or topics are published, they appear automatically in this Vertical Numbered List.'}
                    </p>
                  </div>
                )}

                {/* Legacy Flat Fallback */}
                {data.chapters.filter((ch) => !ch.chapterSlug).length > 0 && (
                  <div className="space-y-4 pt-2">
                    <h3 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
                      <BookOpen className="h-4 w-4 text-[#007DA8] dark:text-[#01E8FC]" />
                      <span>Quick Revision Study Capsules</span>
                    </h3>
                    {data.chapters
                      .filter((ch) => !ch.chapterSlug)
                      .map((ch) => (
                        <NcertTextbookReader key={ch.id} item={ch} subjectLabel={sub.nameEn} />
                      ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-4">
                <DynamicDiscoverySidebar excludeSubject={sub.slug} />
              </div>
            </div>
          )}
        </section>
      )}

      {/* Sub-Tab: HOME (preview when no chapter open) */}
      {activeSubTab === 'home' && !activeChapter && data.oneLiners.length > 0 && (
        <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white sm:text-lg">
              <ListChecks className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>RRB / SSC Exam Q-A One-Liners</span>
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setHideAnswers((v) => !v)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              >
                {hideAnswers ? (isHi ? 'उत्तर दिखाएँ' : 'Show Answers') : isHi ? 'उत्तर छिपाएँ (Drill)' : 'Hide Answers (Drill)'}
              </button>
              <button
                type="button"
                onClick={() => onSelectSubTab('one_liners')}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 cursor-pointer"
              >
                <span>{isHi ? 'Chapter-Wise खोलें' : 'Chapter-Wise'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="space-y-5">
            {data.oneLiners.slice(0, 2).map((setItem) => (
              <div key={setItem.id} className="min-w-0">
                <h3 className="break-words text-sm font-bold text-[#007DA8] dark:text-[#01E8FC]">
                  {isHi ? setItem.titleHi : setItem.titleEn}
                </h3>
                <ol className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                  {(setItem.qaPairs || []).slice(0, 5).map((qa, idx) => (
                    <li key={idx} className="break-words py-2.5 text-sm leading-relaxed">
                      <span className="font-mono-tabular mr-2 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        #{idx + 1}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        <MathRichText text={isHi ? qa.questionHi : qa.questionEn} />
                      </span>
                      <span className="mx-1.5 font-bold text-slate-400">—</span>
                      <span
                        className={`font-bold ${
                          hideAnswers
                            ? 'select-none rounded bg-slate-200 px-2 text-transparent dark:bg-slate-700'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        <MathRichText text={isHi ? qa.answerHi : qa.answerEn} />
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Sub-Tab: ONE-LINERS (3-Level NCERT Chapter Photo Cards -> Topic Photo Cards -> Q-A One-Liners) */}
      {activeSubTab === 'one_liners' && (() => {
        const matchChapter = (it: SubjectStudyItem, ch: EnrichedSubjectChapter) =>
          it.chapterSlug === ch.slug || (Boolean(ch.order) && it.chapterNumber === ch.order && !it.chapterSlug);

        const chapterOneLinerItems = activeChapter
          ? data.oneLiners.filter((it) => matchChapter(it, activeChapter))
          : [];
        const topicFilteredOneLiners = activeTopic
          ? activeTopic.items.filter((it) => (it.qaPairs && it.qaPairs.length > 0) || it.contentType === 'one_liner')
          : chapterOneLinerItems;

        const displayOneLiners =
          showAllFlatMode || chapterCatalog.length === 0
            ? data.oneLiners
            : activeTopic
              ? topicFilteredOneLiners
              : activeChapter
                ? chapterOneLinerItems
                : [];

        return (
          <section className="min-w-0 space-y-4" data-testid="subject-oneliners-hierarchy">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {activeChapter && !showAllFlatMode && (
                  <button
                    type="button"
                    onClick={() => {
                      if (activeTopic) setSelectedTopicSlug(null);
                      else setSelectedChapterSlug(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{activeTopic ? (isHi ? 'Topics' : 'Topics') : isHi ? 'सभी Chapters' : 'All Chapters'}</span>
                  </button>
                )}
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                  <ListChecks className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    {activeTopic && !showAllFlatMode
                      ? `${isHi ? activeTopic.titleHi : activeTopic.titleEn} — One-Liners`
                      : activeChapter && !showAllFlatMode
                        ? `Chapter ${activeChapter.order}: ${isHi ? activeChapter.titleHi : activeChapter.titleEn}`
                        : `${sub.nameEn} — Chapter-Wise One-Liners`}
                  </span>
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {chapterCatalog.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowAllFlatMode((v) => !v);
                      setSelectedChapterSlug(null);
                      setSelectedTopicSlug(null);
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    {showAllFlatMode ? (isHi ? 'Chapter सूची' : 'Chapter List') : isHi ? 'सभी One-Liners एक साथ' : 'View All One-Liners'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setHideAnswers((v) => !v)}
                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 cursor-pointer"
                >
                  {hideAnswers ? (isHi ? 'उत्तर दिखाएँ' : 'Show Answers') : isHi ? 'उत्तर छिपाएँ (Drill)' : 'Hide Answers'}
                </button>
              </div>
            </div>

            {/* Level 1: Vertical Numbered Chapter List + Right Discovery Sidebar for One-Liners */}
            {!showAllFlatMode && !activeChapter && chapterCatalog.length > 0 && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-8 space-y-2" data-testid="oneliners-chapter-grid">
                  {chapterCatalog.map((ch, idx) => {
                    const chItems = data.oneLiners.filter((it) => matchChapter(it, ch));
                    const qaCount = chItems.reduce((acc, it) => acc + (it.qaPairs?.length || 0), 0);
                    return (
                      <button
                        key={ch.slug}
                        type="button"
                        data-testid={`oneliners-chapter-card-${ch.slug}`}
                        onClick={() => {
                          setSelectedChapterSlug(ch.slug);
                          setSelectedTopicSlug(null);
                        }}
                        className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left transition-all hover:border-emerald-500 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-[#0F172A] dark:hover:border-emerald-400 dark:hover:bg-slate-900 cursor-pointer"
                      >
                        <div className="min-w-0 flex items-baseline gap-2.5">
                          <span className="font-mono-tabular shrink-0 text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                            {ch.order || idx + 1}.
                          </span>
                          <div className="min-w-0">
                            <p className="break-words text-sm font-bold text-slate-900 group-hover:text-emerald-700 dark:text-slate-100 dark:group-hover:text-emerald-400 sm:text-[15px]">
                              {isHi && ch.titleHi && ch.titleHi !== ch.titleEn
                                ? `${ch.titleHi} (${ch.titleEn})`
                                : ch.titleEn}
                            </p>
                            <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              {qaCount > 0 ? `${qaCount} Q-A One-Liners` : `${ch.topicCount ?? ch.defaultTopics?.length ?? 2} Topics`}
                              {ch.lastUpdatedAt ? ` · Updated ${formatCompactIstLastUpdated(ch.lastUpdatedAt)}` : ''}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-600" />
                      </button>
                    );
                  })}
                </div>
                <div className="lg:col-span-4">
                  <DynamicDiscoverySidebar excludeSubject={sub.slug} />
                </div>
              </div>
            )}

            {/* Level 2: Topic Photo Cards inside selected Chapter */}
            {!showAllFlatMode && activeChapter && !activeTopic && (
              <div className="space-y-4" data-testid="oneliners-topic-grid">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/40 px-4 py-2.5 dark:border-emerald-900/40 dark:bg-emerald-950/20">
                  <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    {isHi ? 'किसी Topic कार्ड पर क्लिक करें या इस Chapter के सभी One-Liners डाउनलोड करें' : 'Pick a Topic card or download this chapter'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <a
                      href={`/api/public/exam-prep/subjects/${encodeURIComponent(sub.slug)}/export.html?lang=hi&section=one_liner&chapterSlug=${encodeURIComponent(activeChapter.slug)}`}
                      download
                      className="inline-flex items-center gap-1 rounded-lg bg-[#007DA8] px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      <Download className="h-3 w-3" />
                      Hindi A4
                    </a>
                    <a
                      href={`/api/public/exam-prep/subjects/${encodeURIComponent(sub.slug)}/export.html?lang=bilingual&section=one_liner&chapterSlug=${encodeURIComponent(activeChapter.slug)}`}
                      download
                      className="inline-flex items-center gap-1 rounded-lg border border-cyan-300 bg-white px-2.5 py-1 text-[11px] font-bold text-[#007DA8] dark:border-cyan-800 dark:bg-slate-900 dark:text-[#01E8FC]"
                    >
                      <Download className="h-3 w-3" />
                      Bilingual A4
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        printExportUrl(
                          `/api/public/exam-prep/subjects/${encodeURIComponent(sub.slug)}/export.html?lang=${isHi ? 'hi' : 'bilingual'}&section=one_liner&chapterSlug=${encodeURIComponent(activeChapter.slug)}`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                    >
                      <Printer className="h-3 w-3" />
                      Print A4
                    </button>
                  </div>
                </div>

                {chapterTopics.length > 0 && (
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="lg:col-span-8 space-y-2">
                      {chapterTopics.map((topic, idx) => {
                        const topicQaCount = topic.items.reduce((acc, it) => acc + (it.qaPairs?.length || 0), 0);
                        return (
                          <button
                            key={topic.slug}
                            type="button"
                            onClick={() => setSelectedTopicSlug(topic.slug)}
                            className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left transition-all hover:border-emerald-500 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-[#0F172A] dark:hover:border-emerald-400 dark:hover:bg-slate-900 cursor-pointer"
                          >
                            <div className="min-w-0 flex items-baseline gap-2.5">
                              <span className="font-mono-tabular shrink-0 text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                                {idx + 1}.
                              </span>
                              <div className="min-w-0">
                                <p className="break-words text-sm font-bold text-slate-900 group-hover:text-emerald-700 dark:text-slate-100 dark:group-hover:text-emerald-400 sm:text-[15px]">
                                  {isHi && topic.titleHi && topic.titleHi !== topic.titleEn
                                    ? `${topic.titleHi} (${topic.titleEn})`
                                    : topic.titleEn}
                                </p>
                                <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                  {topicQaCount > 0 ? `${topicQaCount} Q-A One-Liners` : isHi ? 'One-Liners पढ़ें' : 'Read One-Liners'}
                                </p>
                              </div>
                            </div>
                            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-600" />
                          </button>
                        );
                      })}
                    </div>
                    <div className="lg:col-span-4">
                      <DynamicDiscoverySidebar excludeSubject={sub.slug} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Level 3 (or Chapter/All Q-A List) */}
            {(showAllFlatMode || activeTopic || (activeChapter && chapterOneLinerItems.length > 0) || chapterCatalog.length === 0) && (
              <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
                {displayOneLiners.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                    {isHi
                      ? 'इस Topic के One-Liners जल्द अपडेट होंगे। ऊपर "सभी One-Liners एक साथ" बटन से पूरा संग्रह पढ़ सकते हैं।'
                      : 'One-liners for this topic will be added shortly. Use "View All One-Liners" above to read all published Q-A.'}
                  </p>
                ) : (
                  <div className="space-y-5">
                    {displayOneLiners.map((setItem) => (
                      <div key={setItem.id} className="min-w-0">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <h3 className="break-words text-sm font-bold text-[#007DA8] dark:text-[#01E8FC]">
                            {isHi ? setItem.titleHi : setItem.titleEn}
                          </h3>
                          {setItem.imageUrl && (
                            <img
                              src={setItem.imageUrl}
                              alt={setItem.imageAlt || setItem.titleEn}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="h-24 w-auto max-w-[200px] shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-contain p-0.5 dark:border-slate-700 dark:bg-slate-950"
                            />
                          )}
                        </div>
                        <ol className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                          {(setItem.qaPairs || []).map((qa, idx) => (
                            <li key={idx} className="break-words py-3 text-sm leading-relaxed">
                              <span className="font-mono-tabular mr-2 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                #{idx + 1}
                              </span>
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                <MathRichText text={isHi ? qa.questionHi : qa.questionEn} />
                              </span>
                              <span className="mx-1.5 font-bold text-slate-400">—</span>
                              <span
                                className={`font-bold ${
                                  hideAnswers
                                    ? 'select-none rounded bg-slate-200 px-2 text-transparent dark:bg-slate-700'
                                    : 'text-emerald-700 dark:text-emerald-400'
                                }`}
                              >
                                <MathRichText text={isHi ? qa.answerHi : qa.answerEn} />
                              </span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })()}

      {/* Sub-Tab: IMPORTANT (3-Level NCERT Chapter Photo Cards -> Topic Photo Cards -> High-Yield Important Notes) */}
      {activeSubTab === 'important' && (() => {
        const matchChapter = (it: SubjectStudyItem, ch: EnrichedSubjectChapter) =>
          it.chapterSlug === ch.slug || (Boolean(ch.order) && it.chapterNumber === ch.order && !it.chapterSlug);

        const chapterImportantItems = activeChapter
          ? data.importantItems.filter((it) => matchChapter(it, activeChapter))
          : [];
        const topicImportantItems = activeTopic
          ? activeTopic.items.filter((it) => it.contentType === 'important' || it.pinned || (it.keyPointsHi?.length || 0) > 0)
          : chapterImportantItems;

        const displayImportant =
          showAllFlatMode || chapterCatalog.length === 0
            ? data.importantItems
            : activeTopic
              ? topicImportantItems
              : activeChapter
                ? chapterImportantItems
                : [];

        return (
          <section className="min-w-0 space-y-4" data-testid="subject-important-hierarchy">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {activeChapter && !showAllFlatMode && (
                  <button
                    type="button"
                    onClick={() => {
                      if (activeTopic) setSelectedTopicSlug(null);
                      else setSelectedChapterSlug(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{activeTopic ? 'Topics' : isHi ? 'सभी Chapters' : 'All Chapters'}</span>
                  </button>
                )}
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                  <Star className="h-5 w-5 shrink-0 text-amber-500" />
                  <span>
                    {activeTopic && !showAllFlatMode
                      ? `${isHi ? activeTopic.titleHi : activeTopic.titleEn} — Important`
                      : activeChapter && !showAllFlatMode
                        ? `Chapter ${activeChapter.order}: ${isHi ? activeChapter.titleHi : activeChapter.titleEn}`
                        : `${sub.nameEn} — High-Yield Important Notes`}
                  </span>
                </h2>
              </div>
              {chapterCatalog.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setShowAllFlatMode((v) => !v);
                    setSelectedChapterSlug(null);
                    setSelectedTopicSlug(null);
                  }}
                  className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300 cursor-pointer"
                >
                  {showAllFlatMode ? (isHi ? 'Chapter सूची' : 'Chapter List') : isHi ? 'सभी Important एक साथ' : 'View All Important'}
                </button>
              )}
            </div>

            {/* Level 1: Vertical Numbered Chapter List + Right Discovery Sidebar for Important */}
            {!showAllFlatMode && !activeChapter && chapterCatalog.length > 0 && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-8 space-y-2" data-testid="important-chapter-grid">
                  {chapterCatalog.map((ch, idx) => {
                    const count = data.importantItems.filter((it) => matchChapter(it, ch)).length;
                    return (
                      <button
                        key={ch.slug}
                        type="button"
                        data-testid={`important-chapter-card-${ch.slug}`}
                        onClick={() => {
                          setSelectedChapterSlug(ch.slug);
                          setSelectedTopicSlug(null);
                        }}
                        className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left transition-all hover:border-amber-500 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-[#0F172A] dark:hover:border-amber-400 dark:hover:bg-slate-900 cursor-pointer"
                      >
                        <div className="min-w-0 flex items-baseline gap-2.5">
                          <span className="font-mono-tabular shrink-0 text-sm font-extrabold text-amber-600 dark:text-amber-400">
                            {ch.order || idx + 1}.
                          </span>
                          <div className="min-w-0">
                            <p className="break-words text-sm font-bold text-slate-900 group-hover:text-amber-700 dark:text-slate-100 dark:group-hover:text-amber-400 sm:text-[15px]">
                              {isHi && ch.titleHi && ch.titleHi !== ch.titleEn
                                ? `${ch.titleHi} (${ch.titleEn})`
                                : ch.titleEn}
                            </p>
                            <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              {count > 0 ? `${count} Important Notes` : `${ch.topicCount ?? ch.defaultTopics?.length ?? 2} Topics`}
                              {ch.lastUpdatedAt ? ` · Updated ${formatCompactIstLastUpdated(ch.lastUpdatedAt)}` : ''}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-600" />
                      </button>
                    );
                  })}
                </div>
                <div className="lg:col-span-4">
                  <DynamicDiscoverySidebar excludeSubject={sub.slug} />
                </div>
              </div>
            )}

            {/* Level 2: Vertical Numbered Topics List + Right Discovery Sidebar */}
            {!showAllFlatMode && activeChapter && !activeTopic && chapterTopics.length > 0 && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12" data-testid="important-topic-grid">
                <div className="lg:col-span-8 space-y-2">
                  {chapterTopics.map((topic, idx) => (
                    <button
                      key={topic.slug}
                      type="button"
                      onClick={() => setSelectedTopicSlug(topic.slug)}
                      className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left transition-all hover:border-amber-500 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-[#0F172A] dark:hover:border-amber-400 dark:hover:bg-slate-900 cursor-pointer"
                    >
                      <div className="min-w-0 flex items-baseline gap-2.5">
                        <span className="font-mono-tabular shrink-0 text-sm font-extrabold text-amber-600 dark:text-amber-400">
                          {idx + 1}.
                        </span>
                        <div className="min-w-0">
                          <p className="break-words text-sm font-bold text-slate-900 group-hover:text-amber-700 dark:text-slate-100 dark:group-hover:text-amber-400 sm:text-[15px]">
                            {isHi && topic.titleHi && topic.titleHi !== topic.titleEn
                              ? `${topic.titleHi} (${topic.titleEn})`
                              : topic.titleEn}
                          </p>
                          <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {isHi ? 'Important Notes पढ़ें' : 'Read Important Notes'}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-600" />
                    </button>
                  ))}
                </div>
                <div className="lg:col-span-4">
                  <DynamicDiscoverySidebar excludeSubject={sub.slug} />
                </div>
              </div>
            )}

            {/* Level 3: Important Notes Cards */}
            {(showAllFlatMode || activeTopic || (activeChapter && chapterImportantItems.length > 0) || chapterCatalog.length === 0) && (
              displayImportant.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700">
                  {isHi
                    ? 'इस Topic के Important Notes जल्द जुड़ेंगे। ऊपर "सभी Important एक साथ" से पूरा Revision देख सकते हैं।'
                    : 'Important notes for this topic coming soon. Use "View All Important" above to browse all notes.'}
                </div>
              ) : (
                displayImportant.map((item) => (
                  <div
                    key={item.id}
                    className="min-w-0 overflow-hidden rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 dark:border-amber-900/40 dark:bg-amber-950/15 sm:p-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <h3 className="break-words font-display text-base font-extrabold text-slate-900 dark:text-white">
                          {isHi ? item.titleHi : item.titleEn}
                        </h3>
                        <p className="mt-1 break-words text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          <MathRichText text={isHi ? item.summaryHi : item.summaryEn} />
                        </p>
                      </div>
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.imageAlt || item.titleEn}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-28 w-auto max-w-[220px] shrink-0 rounded-xl border border-amber-200 bg-white object-contain p-1 dark:border-amber-900/50 dark:bg-slate-950"
                        />
                      )}
                    </div>
                    {((isHi ? item.keyPointsHi : item.keyPointsEn) || []).length > 0 && (
                      <ul className="mt-3 space-y-1.5 text-sm text-slate-800 dark:text-slate-200">
                        {((isHi ? item.keyPointsHi : item.keyPointsEn) || []).map((pt, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <Sparkles className="mt-1 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                            <span className="min-w-0 break-words">
                              <MathRichText text={pt} />
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))
              )
            )}
          </section>
        );
      })()}

      {/* Sub-Tab: QUIZ (Chapter-Wise Photo Cards -> Chapter Quiz + 1-Click Chapter CBT Mock) */}
      {activeSubTab === 'quiz' && (() => {
        if (inlineChapterMock) {
          return (
            <div data-testid="chapter-inline-cbt">
              <CaMockTestRunner
                subjectSlug={sub.slug}
                inlineMockTest={inlineChapterMock}
                onCloseInline={() => setInlineChapterMock(null)}
              />
            </div>
          );
        }

        const getChapterQuizQuestions = (ch: EnrichedSubjectChapter) =>
          data.quizQuestions.filter(
            (q) => q.chapterSlug === ch.slug || (Boolean(ch.order) && q.chapterNumber === ch.order && !q.chapterSlug)
          );

        const activeQuizQuestions =
          showAllFlatMode || chapterCatalog.length === 0
            ? data.quizQuestions
            : activeChapter
              ? getChapterQuizQuestions(activeChapter)
              : [];

        const launchChapterCbt = (titleEn: string, titleHi: string, qs: typeof data.quizQuestions, chSlug?: string) => {
          if (!qs.length) return;
          setInlineChapterMock({
            id: `ch_mock_${sub.slug}_${chSlug || 'all'}`,
            slug: `chapter-quiz-${sub.slug}-${chSlug || 'all'}`,
            subjectSlug: sub.slug,
            mockType: 'subject',
            mockCategory: 'chapter_wise',
            chapterSlug: chSlug,
            titleEn: `${titleEn} — CBT Mock Test`,
            titleHi: `${titleHi} — CBT Mock Test`,
            descriptionEn: `${sub.nameEn} Chapter-Wise Practice CBT Mock (${qs.length} Questions)`,
            descriptionHi: `${sub.nameEn} Chapter-Wise प्रैक्टिस CBT Mock (${qs.length} प्रश्न)`,
            category: sub.nameEn,
            examTag: 'RRB / SSC / NCERT Chapter-Wise',
            durationMinutes: Math.max(5, Math.ceil(qs.length * 1)),
            defaultNegativeMarking: 0.33,
            marksPerQuestion: 1,
            questions: qs.map((q) => ({
              id: q.id,
              questionEn: q.questionEn,
              questionHi: q.questionHi || q.questionEn,
              optionsEn: q.optionsEn,
              optionsHi: q.optionsHi && q.optionsHi.length === q.optionsEn.length ? q.optionsHi : q.optionsEn,
              correctIndex: q.correctIndex ?? q.answerIndex ?? 0,
              explanationEn: q.explanationEn || '',
              explanationHi: q.explanationHi || q.explanationEn || '',
              figureSvg: q.figureSvg,
              figureImageUrl: q.figureImageUrl,
              figureAlt: q.figureAlt,
              figureCaptionEn: q.figureCaptionEn,
              figureCaptionHi: q.figureCaptionHi,
              figureTable: q.figureTable,
              solutionStepsEn: q.solutionStepsEn,
              solutionStepsHi: q.solutionStepsHi,
              shortcutTipEn: q.shortcutTipEn,
              shortcutTipHi: q.shortcutTipHi,
              topic: q.topic || titleEn,
              pyqExamName: q.pyqExamName || `${sub.nameEn} Chapter CBT`,
              pyqDate: q.pyqDate || 'NCERT Core Concept',
              pyqShift: q.pyqShift || (chSlug ? `Ch. ${chSlug}` : 'Chapter Drill'),
              pyqQuestionNumber: q.pyqQuestionNumber || 'PYQ',
              pyqSourceUrl: q.pyqSourceUrl || `https://ncert.nic.in/textbook.php?${encodeURIComponent(sub.slug)}`,
            })),
            status: 'published',
            aiModel: 'Portal',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            version: 1,
          });
        };

        return (
          <section className="min-w-0 space-y-4" data-testid="subject-quiz-hierarchy">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {(activeChapter || showAllFlatMode) && chapterCatalog.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedChapterSlug(null);
                      setShowAllFlatMode(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{isHi ? 'सभी Chapter Quizzes' : 'All Chapter Quizzes'}</span>
                  </button>
                )}
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                  <HelpCircle className="h-5 w-5 shrink-0 text-[#007DA8] dark:text-[#01E8FC]" />
                  <span className="break-words">
                    {activeChapter && !showAllFlatMode
                      ? `Chapter ${activeChapter.order}: ${isHi ? activeChapter.titleHi : activeChapter.titleEn} — Quiz`
                      : `${sub.nameEn} Chapter-Wise Practice Quiz`}
                  </span>
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {activeQuizQuestions.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        launchChapterCbt(
                          activeChapter ? activeChapter.titleEn : `${sub.nameEn} Complete Quiz`,
                          activeChapter ? activeChapter.titleHi : `${sub.nameEn} Complete Quiz`,
                          activeQuizQuestions,
                          activeChapter?.slug
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#007DA8] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#006285] cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>{isHi ? 'CBT Mock Test चलाएँ' : 'Launch CBT Mock'}</span>
                    </button>
                    <span className="font-mono-tabular shrink-0 rounded-lg bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {activeQuizQuestions.filter((q) => quizSelected[q.id] !== undefined).length} / {activeQuizQuestions.length} Answered
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Level 1: Chapter-Wise Quiz Photo Cards + All Subject MCQs Banner */}
            {!showAllFlatMode && !activeChapter && chapterCatalog.length > 0 && (
              <div className="space-y-4">
                {data.quizQuestions.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-200 bg-cyan-50/60 p-4 dark:border-cyan-900/50 dark:bg-cyan-950/25">
                    <div>
                      <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {isHi
                          ? `${sub.nameEn} Complete Mixed Quiz (${data.quizQuestions.length} प्रश्न)`
                          : `${sub.nameEn} Complete Mixed Quiz (${data.quizQuestions.length} Questions)`}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {isHi
                          ? 'सभी Chapters के MCQs एक साथ अभ्यास करें या नीचे किसी Chapter कार्ड पर क्लिक करें।'
                          : 'Practice all subject MCQs together or pick any NCERT Chapter card below.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAllFlatMode(true)}
                        className="rounded-xl border border-[#007DA8] bg-white px-3.5 py-2 text-xs font-bold text-[#007DA8] hover:bg-cyan-50 dark:bg-slate-900 dark:text-[#01E8FC] cursor-pointer"
                      >
                        {isHi ? 'सभी MCQs अभ्यास करें' : 'Practice All MCQs'}
                      </button>
                      <button
                        type="button"
                        onClick={() => launchChapterCbt(`${sub.nameEn} Complete Quiz`, `${sub.nameEn} Complete Quiz`, data.quizQuestions)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#007DA8] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#006285] cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>CBT Mock Test</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="lg:col-span-8 space-y-2" data-testid="quiz-chapter-grid">
                    {chapterCatalog.map((ch, idx) => {
                      const chQs = getChapterQuizQuestions(ch);
                      return (
                        <button
                          key={ch.slug}
                          type="button"
                          data-testid={`quiz-chapter-card-${ch.slug}`}
                          onClick={() => setSelectedChapterSlug(ch.slug)}
                          className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left transition-all hover:border-[#007DA8] hover:bg-slate-50/70 dark:border-slate-800 dark:bg-[#0F172A] dark:hover:border-[#01E8FC] dark:hover:bg-slate-900 cursor-pointer"
                        >
                          <div className="min-w-0 flex items-baseline gap-2.5">
                            <span className="font-mono-tabular shrink-0 text-sm font-extrabold text-[#007DA8] dark:text-[#01E8FC]">
                              {ch.order || idx + 1}.
                            </span>
                            <div className="min-w-0">
                              <p className="break-words text-sm font-bold text-slate-900 group-hover:text-[#007DA8] dark:text-slate-100 dark:group-hover:text-[#01E8FC] sm:text-[15px]">
                                {isHi && ch.titleHi && ch.titleHi !== ch.titleEn
                                  ? `${ch.titleHi} (${ch.titleEn})`
                                  : ch.titleEn}
                              </p>
                              <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                {chQs.length} MCQs
                                {ch.lastUpdatedAt ? ` · Updated ${formatCompactIstLastUpdated(ch.lastUpdatedAt)}` : ''}
                              </p>
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#007DA8] dark:group-hover:text-[#01E8FC]" />
                        </button>
                      );
                    })}
                  </div>
                  <div className="lg:col-span-4">
                    <DynamicDiscoverySidebar excludeSubject={sub.slug} />
                  </div>
                </div>
              </div>
            )}

            {/* Level 2: Active Chapter Quiz (or All Subject MCQs) */}
            {(showAllFlatMode || activeChapter || chapterCatalog.length === 0) && (
              activeQuizQuestions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700">
                  <p>
                    {isHi
                      ? 'इस Chapter के Practice MCQs जल्द जुड़ेंगे। आप सभी Subject MCQs या CBT Mock Test टैब में अभ्यास कर सकते हैं।'
                      : 'Practice MCQs for this chapter will be published shortly. Try All Subject MCQs or the CBT Mock Test tab.'}
                  </p>
                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    {data.quizQuestions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedChapterSlug(null);
                          setShowAllFlatMode(true);
                        }}
                        className="rounded-lg border border-[#007DA8] bg-white px-4 py-2 text-xs font-bold text-[#007DA8] dark:bg-slate-900 dark:text-[#01E8FC] cursor-pointer"
                      >
                        {isHi ? 'सभी Subject MCQs खोलें' : 'Open All Subject MCQs'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectSubTab('mock_test')}
                      className="rounded-lg bg-[#007DA8] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      {isHi ? 'CBT Mock Test खोलें' : 'Open CBT Mock Test'}
                    </button>
                  </div>
                </div>
              ) : (
                activeQuizQuestions.map((q, idx) => {
                  const picked = quizSelected[q.id];
                  const opts = isHi ? q.optionsHi : q.optionsEn;
                  return (
                    <div
                      key={q.id}
                      className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5"
                    >
                      <div className="break-words text-sm font-bold leading-relaxed text-slate-900 dark:text-white">
                        <span className="font-mono-tabular mr-2 text-[#007DA8] dark:text-[#01E8FC]">Q{idx + 1}.</span>
                        <MathRichText text={isHi ? q.questionHi || q.questionEn : q.questionEn || q.questionHi} />
                      </div>
                      <QuestionFigureRenderer question={q} isHi={isHi} />
                      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {opts.map((opt, oIdx) => {
                          const isPicked = picked === oIdx;
                          const isCorrect = oIdx === (q.correctIndex ?? q.answerIndex ?? 0);
                          const cls =
                            picked !== undefined
                              ? isCorrect
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : isPicked
                                  ? 'border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                  : 'border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-950'
                              : 'border-slate-200 bg-white text-slate-800 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              onClick={() => setQuizSelected((prev) => ({ ...prev, [q.id]: oIdx }))}
                              className={`min-w-0 break-words rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold leading-snug transition-colors cursor-pointer ${cls}`}
                            >
                              <span className="mr-1 font-extrabold">{String.fromCharCode(65 + oIdx)}.</span>
                              <MathRichText text={opt} />
                            </button>
                          );
                        })}
                      </div>
                      {picked !== undefined &&
                      ((isHi ? q.solutionStepsHi : q.solutionStepsEn) || q.solutionStepsEn || q.solutionStepsHi)
                        ?.length ? (
                        <div className="mt-3 overflow-x-auto rounded-xl border border-cyan-100 bg-cyan-50/40 p-3 text-xs leading-relaxed text-slate-800 dark:border-cyan-900/50 dark:bg-cyan-950/20 dark:text-slate-200">
                          <p className="mb-1 text-[11px] font-extrabold uppercase tracking-wider text-[#007DA8] dark:text-[#01E8FC]">
                            Step-by-Step Solution
                          </p>
                          <ol className="list-decimal space-y-1 pl-4">
                            {(
                              (isHi ? q.solutionStepsHi : q.solutionStepsEn) ||
                              q.solutionStepsEn ||
                              q.solutionStepsHi ||
                              []
                            ).map((step, sIdx) => (
                              <li key={sIdx} className="break-words">
                                <MathRichText text={step} />
                              </li>
                            ))}
                          </ol>
                        </div>
                      ) : null}
                      {picked !== undefined && (q.explanationHi || q.explanationEn) && (
                        <div className="mt-3 break-words rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                          <span className="font-bold text-emerald-700 dark:text-emerald-400">
                            {isHi ? 'व्याख्या: ' : 'Explanation: '}
                          </span>
                          <MathRichText text={isHi ? q.explanationHi || q.explanationEn : q.explanationEn || q.explanationHi} />
                        </div>
                      )}
                      {picked !== undefined && (q.shortcutTipHi || q.shortcutTipEn) && (
                        <div className="mt-2 break-words rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 text-xs text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/35 dark:text-amber-200">
                          <strong className="mr-1">Shortcut Tip:</strong>
                          <MathRichText
                            text={isHi ? q.shortcutTipHi || q.shortcutTipEn || '' : q.shortcutTipEn || q.shortcutTipHi || ''}
                          />
                        </div>
                      )}
                    </div>
                  );
                })
              )
            )}
          </section>
        );
      })()}

      {/* Sub-Tab: DOWNLOAD (Book-Grade Compact A4: Hindi Only + Bilingual + 1-Click Print) */}
      {activeSubTab === 'download' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-white">
            <Download className="h-5 w-5 text-[#007DA8] dark:text-[#01E8FC]" />
            <span>
              {isHi
                ? `${sub.nameEn} — Compact A4 Offline Study Pack`
                : `${sub.nameEn} — Compact A4 Offline Study Pack`}
            </span>
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
            {isHi
              ? 'कम पेज में Book-Grade A4 प्रिंट लेआउट (10pt Font, 10mm Margin) — Hindi Only या Bilingual दोनों विकल्प उपलब्ध हैं और 1-Click Print भी कर सकते हैं।'
              : 'Book-grade compact A4 print layout (10pt font, 10mm margins) — choose Hindi Only or Bilingual offline .HTML, or print directly in 1 click.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <a
              href={subjectHiExportUrl}
              download
              data-testid="subject-download-hi"
              className="inline-flex items-center gap-2 rounded-xl bg-[#007DA8] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#006285] sm:text-sm"
            >
              <Download className="h-4 w-4" />
              <span>Hindi Only A4 (.HTML)</span>
            </a>
            <a
              href={subjectBiExportUrl}
              download
              data-testid="subject-download-bilingual"
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-300 bg-cyan-50 px-4 py-2.5 text-xs font-bold text-[#007DA8] hover:bg-cyan-100 dark:border-cyan-800 dark:bg-cyan-950/40 dark:text-[#01E8FC] sm:text-sm"
            >
              <Download className="h-4 w-4" />
              <span>Bilingual (Hindi + English) A4</span>
            </a>
            <button
              type="button"
              onClick={() => printExportUrl(isHi ? subjectHiExportUrl : subjectBiExportUrl)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white sm:text-sm cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>1-Click Print A4</span>
            </button>
          </div>
        </section>
      )}

      {/* Smart Anti-Repeat "ये भी पढ़ें" Discovery Strip */}
      {relatedRecommendations.length > 0 && (
        <RelatedReadingWidget
          variant="strip"
          items={relatedRecommendations}
          lang={lang}
          onNavigate={navigate}
          headingMix="ये भी पढ़ें — ताज़ा भर्तियाँ व Official Syllabus"
          headingHi="ये भी पढ़ें — ताज़ा भर्तियाँ व सिलेबस"
          headingEn="Read Also — Latest Jobs & Official Syllabus"
        />
      )}
    </div>
  );
};
