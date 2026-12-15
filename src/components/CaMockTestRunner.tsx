import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Flag,
  FolderOpen,
  Globe,
  Grid3X3,
  Info,
  Layers,
  Lightbulb,
  LogOut,
  Maximize2,
  Minimize2,
  PauseCircle,
  Play,
  Printer,
  RotateCcw,
  Send,
  ShieldCheck,
  User,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import type { CurrentAffairMockTest } from '../../shared/types';
import { buildStandaloneMockTestHtml } from '../../shared/currentAffairs';
import {
  computeCbtPaletteSummary,
  evaluateCbtSubmission,
  getCbtQuestionState,
  type CbtPaletteState,
} from '../../shared/examPrep';
import {
  computeSectionWiseCbtSummary,
  sortMocksSmartly,
  type MockSortMode,
} from '../../shared/v26Rules';
import { formatCompactIstLastUpdated } from '../../shared/v25Rules';
import {
  INACTIVITY_PAUSE_MS,
  extractAndStripInlinePyqTag,
  formatPyqDisplayTag,
  shouldAutoPauseForInactivity,
} from '../../shared/pyqRules';
import { isHindiLike, useApp } from '../context/AppContext';
import { fetchPublicJson } from '../lib/api';
import { downloadHtmlString, printExportUrl, printHtmlString } from '../lib/printHtml';
import { MathRichText, QuestionFigureRenderer } from './MathRichText';

export type MockTestSummaryItem = CurrentAffairMockTest & { questionCount: number };

const ATTEMPT_HISTORY_STORAGE_KEY = 'nexgenera_mock_attempts_v1';

export interface MockAttemptRecord {
  slug: string;
  mode: 'mock' | 'quiz';
  netScore: number;
  maxMarks: number;
  correct: number;
  wrong: number;
  unattempted: number;
  accuracyPct: number;
  negativeMarking: 0 | 0.25 | 0.33 | 0.5 | 1;
  answers: Record<string, number>;
  attemptedAt: string;
}

export function loadMockAttempts(): Record<string, MockAttemptRecord> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(ATTEMPT_HISTORY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, MockAttemptRecord>) : {};
  } catch {
    return {};
  }
}

function saveMockAttempt(record: MockAttemptRecord): Record<string, MockAttemptRecord> {
  const existing = loadMockAttempts();
  const next = { ...existing, [record.slug]: record };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ATTEMPT_HISTORY_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent('nexgen:mock-attempted', { detail: { slug: record.slug } }));
    }
  } catch {
    // Ignore quota/private-mode storage errors safely
  }
  return next;
}

interface MockTestsListResponse {
  subject?: string;
  total: number;
  items: MockTestSummaryItem[];
}

interface MockTestSingleResponse {
  mockTest: CurrentAffairMockTest;
}

interface DynamicPracticeResponse {
  titleEn: string;
  titleHi: string;
  total?: number;
  questions: Array<{
    questionNumber?: number;
    questionEn: string;
    questionHi: string;
    optionsEn: string[];
    optionsHi: string[];
    correctIndex?: number;
    answerIndex?: number;
    explanationEn: string;
    explanationHi: string;
    category: string;
    topic?: string;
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
    pyqExamName?: string;
    pyqDate?: string;
    pyqShift?: string;
    pyqQuestionNumber?: string | number;
    pyqSourceUrl?: string;
  }>;
}

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getPaletteChipClass(state: CbtPaletteState, isCurrent: boolean): string {
  const ring = isCurrent ? 'ring-2 ring-[#007DA8] ring-offset-1 dark:ring-[#01E8FC] dark:ring-offset-slate-900' : '';
  switch (state) {
    case 'answered':
      return `bg-emerald-600 text-white border-emerald-700 ${ring}`;
    case 'not_answered':
      return `bg-rose-600 text-white border-rose-700 ${ring}`;
    case 'marked_review':
      return `bg-purple-600 text-white border-purple-700 rounded-full ${ring}`;
    case 'answered_marked':
      return `bg-purple-600 text-white border-purple-700 rounded-full relative ${ring}`;
    default:
      return `bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 ${ring}`;
  }
}

export const CaMockTestRunner: React.FC<{
  initialSummaries?: MockTestSummaryItem[];
  initialDate?: string | null;
  initialCategory?: string | null;
  initialPeriod?: string | null;
  initialSlug?: string | null;
  initialStart?: string | null;
  initialEnd?: string | null;
  subjectSlug?: string;
  inlineMockTest?: CurrentAffairMockTest | null;
  onCloseInline?: () => void;
  defaultFilter?: 'all' | 'full_length_exam' | 'subject' | 'full_length' | 'short_mock' | 'chapter_wise';
  initialRunMode?: 'mock' | 'quiz';
}> = ({
  initialSummaries,
  initialDate,
  initialCategory,
  initialPeriod,
  initialSlug,
  initialStart,
  initialEnd,
  subjectSlug = 'current-affairs',
  inlineMockTest = null,
  onCloseInline,
  defaultFilter = 'all',
  initialRunMode = 'mock',
}) => {
  const { lang, searchParams } = useApp();
  const [tests, setTests] = useState<MockTestSummaryItem[]>(initialSummaries || []);
  const [loadingList, setLoadingList] = useState(!inlineMockTest && !initialSummaries?.length);
  const [activeTest, setActiveTest] = useState<CurrentAffairMockTest | null>(inlineMockTest);
  const [loadingTest, setLoadingTest] = useState(false);

  const normalizedInitialTab: 'all' | 'full_length' | 'short_mock' | 'chapter_wise' =
    subjectSlug === 'full-length-exam' || defaultFilter === 'full_length_exam' || defaultFilter === 'full_length'
      ? 'full_length'
      : defaultFilter === 'subject' || defaultFilter === 'short_mock'
        ? 'short_mock'
        : defaultFilter === 'chapter_wise'
          ? 'chapter_wise'
          : subjectSlug === 'all'
            ? 'full_length'
            : 'all';

  const [mockFilter, setMockFilter] = useState<'all' | 'full_length' | 'short_mock' | 'chapter_wise'>(
    normalizedInitialTab
  );
  const [selectedExamGroup, setSelectedExamGroup] = useState<string | null>(null);

  // Authentic Railway RRB / SSC CBT (TCS iON) + Instant Quiz Mode State
  const [stage, setStage] = useState<'list' | 'setup' | 'running' | 'result'>(
    inlineMockTest ? 'setup' : 'list'
  );
  const [runMode, setRunMode] = useState<'mock' | 'quiz'>(initialRunMode);
  const [analysisFilter, setAnalysisFilter] = useState<'all' | 'correct' | 'wrong' | 'unattempted'>('all');
  const [attemptHistory, setAttemptHistory] = useState<Record<string, MockAttemptRecord>>(() => loadMockAttempts());
  const [sortMode, setSortMode] = useState<MockSortMode>('smart');
  const [negativeMarking, setNegativeMarking] = useState<0 | 0.25 | 0.33 | 0.5 | 1>(
    inlineMockTest?.defaultNegativeMarking ?? 0.33
  );
  const [cbtLang, setCbtLang] = useState<'en' | 'hi'>(lang === 'en' ? 'en' : 'hi');
  const [instructionsAccepted, setInstructionsAccepted] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [markedIds, setMarkedIds] = useState<Set<string>>(new Set());
  const [visitedIds, setVisitedIds] = useState<Set<string>>(new Set());
  const [remainingSec, setRemainingSec] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [lastQuestionSavedMsg, setLastQuestionSavedMsg] = useState<string | null>(null);
  const [highlightSubmitCta, setHighlightSubmitCta] = useState(false);
  // Authentic Railway RRB TCS iON Exam View states
  const [showQuestionPaperModal, setShowQuestionPaperModal] = useState(false);
  const [showInstructionsModal, setShowInstructionsModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [isPausedByInactivity, setIsPausedByInactivity] = useState(false);
  const [fontScale, setFontScale] = useState<'sm' | 'md' | 'lg'>('md');
  const [questionSpentSeconds, setQuestionSpentSeconds] = useState<Record<string, number>>({});
  const cbtShellRef = useRef<HTMLDivElement | null>(null);
  const questionScrollRef = useRef<HTMLDivElement | null>(null);
  const edgeHoldTimerRef = useRef<number | null>(null);
  const lastActivityAtRef = useRef<number>(Date.now());
  const historyGuardActiveRef = useRef<boolean>(false);

  const resetAttemptSessionState = () => {
    setAnswers({});
    setMarkedIds(new Set());
    setVisitedIds(new Set());
    setCurrentIdx(0);
    setRemainingSec(0);
    setQuestionSpentSeconds({});
    setIsPausedByInactivity(false);
    setLastQuestionSavedMsg(null);
    setHighlightSubmitCta(false);
    setMobilePaletteOpen(false);
    setShowSubmitConfirm(false);
    setShowExitConfirm(false);
    setShowQuestionPaperModal(false);
    setShowInstructionsModal(false);
    setShowProfileModal(false);
    setInstructionsAccepted(false);
    lastActivityAtRef.current = Date.now();
  };

  const clearEdgeHoldTimer = () => {
    if (edgeHoldTimerRef.current !== null) {
      window.clearTimeout(edgeHoldTimerRef.current);
      edgeHoldTimerRef.current = null;
    }
  };

  const startEdgeHoldTimer = () => {
    clearEdgeHoldTimer();
    edgeHoldTimerRef.current = window.setTimeout(() => {
      setMobilePaletteOpen(true);
      edgeHoldTimerRef.current = null;
    }, 280);
  };

  useEffect(() => {
    return () => clearEdgeHoldTimer();
  }, []);

  useEffect(() => {
    setCbtLang(lang === 'en' ? 'en' : 'hi');
  }, [lang]);

  // Sync inlineMockTest prop when launched directly from Class Notes or Mock/Quiz Folder Hub
  useEffect(() => {
    if (inlineMockTest) {
      setActiveTest(inlineMockTest);
      setLoadingList(false);
      if (initialRunMode === 'quiz' && inlineMockTest.questions.length > 0) {
        setRunMode('quiz');
        setNegativeMarking(0);
        setAnswers({});
        setMarkedIds(new Set());
        setVisitedIds(new Set([inlineMockTest.questions[0].id]));
        setCurrentIdx(0);
        setRemainingSec(0);
        setMobilePaletteOpen(false);
        setShowSubmitConfirm(false);
        setShowExitConfirm(false);
        setAnalysisFilter('all');
        setStage('running');
      } else {
        resetAttemptSessionState();
        setRunMode('mock');
        setNegativeMarking(inlineMockTest.defaultNegativeMarking ?? 0.25);
        setStage('setup');
      }
    }
  }, [inlineMockTest, initialRunMode]);

  // Keep fullscreen state synced with browser API
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Track real user activity + 5-Minute Inactivity Auto-Pause during live timed Mock Test
  useEffect(() => {
    if (stage !== 'running' || runMode !== 'mock') return;
    lastActivityAtRef.current = Date.now();

    const recordActivity = () => {
      if (!isPausedByInactivity) {
        lastActivityAtRef.current = Date.now();
      }
    };

    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'touchstart', 'wheel'];
    events.forEach((ev) => window.addEventListener(ev, recordActivity, { passive: true }));

    const idleCheck = window.setInterval(() => {
      if (isPausedByInactivity || showSubmitConfirm || showExitConfirm) return;
      if (shouldAutoPauseForInactivity(lastActivityAtRef.current, Date.now(), INACTIVITY_PAUSE_MS)) {
        setIsPausedByInactivity(true);
      }
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, recordActivity));
      window.clearInterval(idleCheck);
    };
  }, [stage, runMode, isPausedByInactivity, showSubmitConfirm, showExitConfirm]);

  // Accidental Browser/Hardware Back Button & Tab-Close Guard while running a live Mock Test
  useEffect(() => {
    if (stage !== 'running') {
      historyGuardActiveRef.current = false;
      return;
    }
    if (!historyGuardActiveRef.current) {
      try {
        window.history.pushState({ nxCbtGuard: true }, '', window.location.href);
        historyGuardActiveRef.current = true;
      } catch {
        // Ignore restricted iframe history API errors gracefully
      }
    }

    const onPopState = () => {
      try {
        window.history.pushState({ nxCbtGuard: true }, '', window.location.href);
      } catch {
        // ignore
      }
      setShowExitConfirm(true);
    };

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [stage]);

  // Authentic TCS iON Per-Question Time Spent Tracker (freezes while paused or in confirm modal)
  useEffect(() => {
    if (stage !== 'running' || !activeTest || isPausedByInactivity || showExitConfirm || showSubmitConfirm) return;
    const currentQ = activeTest.questions[currentIdx];
    if (!currentQ) return;
    const qId = currentQ.id;
    const timer = window.setInterval(() => {
      setQuestionSpentSeconds((prev) => ({ ...prev, [qId]: (prev[qId] || 0) + 1 }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage, activeTest, currentIdx, isPausedByInactivity, showExitConfirm, showSubmitConfirm]);

  const toggleBrowserFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        const target = cbtShellRef.current || document.documentElement;
        if (typeof target.requestFullscreen === 'function') {
          await target.requestFullscreen();
        }
      } else if (typeof document.exitFullscreen === 'function') {
        await document.exitFullscreen();
      }
    } catch {
      // Safe fallback: fixed inset-0 still gives edge-to-edge 100vw x 100vh!
    }
  };

  // Load mock tests list for this subjectSlug
  useEffect(() => {
    if (inlineMockTest) return;
    const controller = new AbortController();
    setLoadingList(true);
    setStage('list');
    setActiveTest(null);
    fetchPublicJson<MockTestsListResponse>(
      `/api/public/current-affairs/mock-tests?subject=${encodeURIComponent(subjectSlug)}`,
      controller.signal
    )
      .then((res) => setTests(res.items || []))
      .catch(() => setTests([]))
      .finally(() => setLoadingList(false));
    return () => controller.abort();
  }, [subjectSlug, inlineMockTest]);

  // Support deep-linked mock test or dynamic period/date practice test
  useEffect(() => {
    const slugParam = searchParams.get('mock') || '';
    const dateParam = initialDate || searchParams.get('date') || '';
    const categoryParam = initialCategory || searchParams.get('category') || '';
    const periodParam = initialPeriod || searchParams.get('period') || '';
    const compSlugParam = initialSlug || searchParams.get('slug') || '';
    const startParam = initialStart || searchParams.get('start') || '';
    const endParam = initialEnd || searchParams.get('end') || '';

    if (slugParam) {
      openMockTest(slugParam);
    } else if (subjectSlug === 'current-affairs' && (dateParam || periodParam || categoryParam)) {
      const qs = new URLSearchParams();
      if (dateParam) qs.set('date', dateParam);
      if (categoryParam) qs.set('category', categoryParam);
      if (periodParam) qs.set('period', periodParam);
      if (compSlugParam) qs.set('slug', compSlugParam);
      if (startParam) qs.set('start', startParam);
      if (endParam) qs.set('end', endParam);
      setLoadingTest(true);
      fetchPublicJson<DynamicPracticeResponse>(`/api/public/current-affairs/practice?${qs.toString()}`)
        .then((res) => {
          if (!res.questions || res.questions.length === 0) return;
          const generated: CurrentAffairMockTest = {
            id: `dyn_${Date.now()}`,
            slug: `dynamic-${dateParam || periodParam || categoryParam}`,
            subjectSlug: 'current-affairs',
            titleEn: res.titleEn,
            titleHi: res.titleHi,
            descriptionEn: `Auto-generated Railway RRB CBT Practice Mock Test (${res.questions.length} Questions)`,
            descriptionHi: `ऑटो-जनरेटेड रेलवे RRB CBT प्रैक्टिस मॉक टेस्ट (${res.questions.length} प्रश्न)`,
            category: 'Current Affairs',
            examTag: 'RRB NTPC / SSC / UPSC',
            durationMinutes: Math.max(5, Math.ceil(res.questions.length * 0.9)),
            defaultNegativeMarking: 0.33,
            marksPerQuestion: 1,
            questions: res.questions.map((q, i) => ({
              id: `dq_${i + 1}`,
              questionEn: q.questionEn,
              questionHi: q.questionHi,
              optionsEn: q.optionsEn,
              optionsHi: q.optionsHi,
              correctIndex: q.correctIndex ?? q.answerIndex ?? 0,
              explanationEn: q.explanationEn,
              explanationHi: q.explanationHi,
              topic: q.topic || q.category,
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
              pyqExamName: q.pyqExamName,
              pyqDate: q.pyqDate,
              pyqShift: q.pyqShift,
              pyqQuestionNumber: q.pyqQuestionNumber,
              pyqSourceUrl: q.pyqSourceUrl,
            })),
            status: 'published',
            aiModel: 'Auto',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            version: 1,
          };
          setActiveTest(generated);
          setNegativeMarking(generated.defaultNegativeMarking);
          setInstructionsAccepted(false);
          setStage('setup');
        })
        .catch(() => undefined)
        .finally(() => setLoadingTest(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDate, initialCategory, initialPeriod, initialSlug, initialStart, initialEnd, subjectSlug, searchParams]);

  // Countdown Timer during running stage (ONLY in Mock Test mode; freezes when paused by inactivity)
  useEffect(() => {
    if (stage !== 'running' || runMode === 'quiz' || isPausedByInactivity) return;
    if (remainingSec <= 0) {
      handleFinalSubmit();
      return;
    }
    const timer = window.setInterval(() => {
      setRemainingSec((s) => {
        if (s <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, runMode, isPausedByInactivity, remainingSec <= 0]);

  const launchInstantQuiz = (test: CurrentAffairMockTest) => {
    if (!test || test.questions.length === 0) return;
    setActiveTest(test);
    setRunMode('quiz');
    setNegativeMarking(0);
    setAnswers({});
    setMarkedIds(new Set());
    setVisitedIds(new Set([test.questions[0].id]));
    setCurrentIdx(0);
    setRemainingSec(0);
    setMobilePaletteOpen(false);
    setShowSubmitConfirm(false);
    setShowExitConfirm(false);
    setAnalysisFilter('all');
    setStage('running');
  };

  const openMockTest = async (slug: string, launchMode: 'mock' | 'quiz' | 'analysis' = 'mock') => {
    setLoadingTest(true);
    try {
      const res = await fetchPublicJson<MockTestSingleResponse>(
        `/api/public/current-affairs/mock-tests/${encodeURIComponent(slug)}`
      );
      if (res?.mockTest) {
        const test = res.mockTest;
        setActiveTest(test);
        if (launchMode === 'quiz') {
          launchInstantQuiz(test);
        } else if (launchMode === 'analysis') {
          const saved = attemptHistory[test.slug];
          setRunMode(saved?.mode || 'mock');
          setNegativeMarking(saved?.negativeMarking ?? test.defaultNegativeMarking ?? 0.33);
          setAnswers(saved?.answers || {});
          setMarkedIds(new Set());
          setVisitedIds(new Set(test.questions.map((item) => item.id)));
          setAnalysisFilter('all');
          setStage('result');
        } else {
          resetAttemptSessionState();
          setRunMode('mock');
          setNegativeMarking(test.defaultNegativeMarking ?? 0.33);
          setStage('setup');
        }
      }
    } catch {
      // ignore
    } finally {
      setLoadingTest(false);
    }
  };

  const beginCbtExam = () => {
    if (!activeTest || activeTest.questions.length === 0) return;
    setRunMode('mock');
    setAnswers({});
    setMarkedIds(new Set());
    setVisitedIds(new Set([activeTest.questions[0].id]));
    setCurrentIdx(0);
    setRemainingSec(activeTest.durationMinutes * 60);
    setIsPausedByInactivity(false);
    lastActivityAtRef.current = Date.now();
    setMobilePaletteOpen(false);
    setShowSubmitConfirm(false);
    setShowExitConfirm(false);
    setShowQuestionPaperModal(false);
    setShowInstructionsModal(false);
    setShowProfileModal(false);
    setQuestionSpentSeconds({});
    setAnalysisFilter('all');
    setStage('running');
    // Request browser fullscreen on wide desktop screens for true TCS iON CBT immersion
    if (window.innerWidth >= 1024) {
      window.setTimeout(() => {
        try {
          if (!document.fullscreenElement && typeof document.documentElement.requestFullscreen === 'function') {
            document.documentElement.requestFullscreen().catch(() => undefined);
          }
        } catch {
          // ignore
        }
      }, 60);
    }
  };

  const handleExitToList = () => {
    resetAttemptSessionState();
    historyGuardActiveRef.current = false;
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      document.exitFullscreen().catch(() => undefined);
    }
    if (onCloseInline) {
      onCloseInline();
    } else {
      setActiveTest(null);
      setStage('list');
    }
  };

  const jumpToQuestion = (nextIdx: number) => {
    if (!activeTest) return;
    const bounded = Math.max(0, Math.min(activeTest.questions.length - 1, nextIdx));
    const qId = activeTest.questions[bounded].id;
    setCurrentIdx(bounded);
    setLastQuestionSavedMsg(null);
    setHighlightSubmitCta(false);
    setVisitedIds((prev) => {
      if (prev.has(qId)) return prev;
      const next = new Set(prev);
      next.add(qId);
      return next;
    });
    setMobilePaletteOpen(false);
  };

  const handleSelectOption = (questionId: string, optionIndex: number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
    setLastQuestionSavedMsg(null);
    setVisitedIds((prev) => {
      if (prev.has(questionId)) return prev;
      const next = new Set(prev);
      next.add(questionId);
      return next;
    });
  };

  const handleClearResponse = (questionId: string) => {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
    setLastQuestionSavedMsg(null);
  };

  const handleMarkAndNext = (questionId: string) => {
    setMarkedIds((prev) => {
      const next = new Set(prev);
      next.add(questionId);
      return next;
    });
    if (activeTest && currentIdx < activeTest.questions.length - 1) {
      jumpToQuestion(currentIdx + 1);
    } else if (activeTest && currentIdx === activeTest.questions.length - 1) {
      setHighlightSubmitCta(true);
      setLastQuestionSavedMsg(
        cbtLang === 'hi'
          ? 'अंतिम प्रश्न Review के लिए सेव हो गया! अब Submit Test पर क्लिक करें।'
          : 'Last question marked for review! Click Submit Test when ready.'
      );
    }
  };

  const handleSaveAndNext = () => {
    if (!activeTest) return;
    const curQ = activeTest.questions[currentIdx];
    // Saving removes review flag if user explicitly clicked Save & Next
    if (curQ && markedIds.has(curQ.id)) {
      setMarkedIds((prev) => {
        const next = new Set(prev);
        next.delete(curQ.id);
        return next;
      });
    }
    if (curQ) {
      setVisitedIds((prev) => {
        if (prev.has(curQ.id)) return prev;
        const next = new Set(prev);
        next.add(curQ.id);
        return next;
      });
    }
    if (currentIdx < activeTest.questions.length - 1) {
      jumpToQuestion(currentIdx + 1);
    } else if (curQ) {
      const hasAnswer = answers[curQ.id] !== undefined;
      setHighlightSubmitCta(true);
      setLastQuestionSavedMsg(
        hasAnswer
          ? cbtLang === 'hi'
            ? 'अंतिम प्रश्न सेव हो गया! अब Submit Test पर क्लिक करके अपना स्कोरकार्ड देखें।'
            : 'Last question saved! Click Submit Test to view your scorecard.'
          : cbtLang === 'hi'
            ? 'आप अंतिम प्रश्न पर हैं — कृपया विकल्प चुनें या Submit Test पर क्लिक करें।'
            : 'You are on the last question — pick an option or click Submit Test.'
      );
    }
  };

  const handleFinalSubmit = () => {
    setShowSubmitConfirm(false);
    setMobilePaletteOpen(false);
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      document.exitFullscreen().catch(() => undefined);
    }
    if (activeTest) {
      const evaluated = evaluateCbtSubmission(
        activeTest.questions,
        answers,
        markedRecord,
        activeTest.marksPerQuestion || 1,
        runMode === 'quiz' ? 0 : negativeMarking
      );
      const updatedHistory = saveMockAttempt({
        slug: activeTest.slug,
        mode: runMode,
        netScore: evaluated.netScore,
        maxMarks: evaluated.maxMarks,
        correct: evaluated.correct,
        wrong: evaluated.wrong,
        unattempted: evaluated.unattempted,
        accuracyPct: evaluated.accuracyPct,
        negativeMarking: runMode === 'quiz' ? 0 : negativeMarking,
        answers: { ...answers },
        attemptedAt: new Date().toISOString(),
      });
      setAttemptHistory(updatedHistory);
    }
    setAnalysisFilter('all');
    setStage('result');
  };

  const visitedRecord = useMemo(() => {
    const rec: Record<string, boolean> = {};
    visitedIds.forEach((id) => {
      rec[id] = true;
    });
    return rec;
  }, [visitedIds]);

  const markedRecord = useMemo(() => {
    const rec: Record<string, boolean> = {};
    markedIds.forEach((id) => {
      rec[id] = true;
    });
    return rec;
  }, [markedIds]);

  const paletteSummary = useMemo(() => {
    if (!activeTest) {
      return { total: 0, notVisited: 0, notAnswered: 0, answered: 0, markedReview: 0, answeredMarked: 0, evaluatedCount: 0 };
    }
    return computeCbtPaletteSummary({
      questionIds: activeTest.questions.map((q) => q.id),
      visitedIds: visitedRecord,
      answers,
      markedReview: markedRecord,
    });
  }, [activeTest, visitedRecord, answers, markedRecord]);

  const scoreReport = useMemo(() => {
    if (!activeTest) return null;
    return evaluateCbtSubmission(
      activeTest.questions,
      answers,
      markedRecord,
      activeTest.marksPerQuestion || 1,
      negativeMarking
    );
  }, [activeTest, answers, markedRecord, negativeMarking]);

  // ==================== STAGE 1: 3-TAB MOCK TEST HUB & EXAM FOLDER DIRECTORY ====================
  if (stage === 'list') {
    if (loadingList || loadingTest) {
      return (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      );
    }

    const isHiUi = isHindiLike(lang);
    const classifyMock = (t: MockTestSummaryItem): 'full_length' | 'short_mock' | 'chapter_wise' => {
      if (t.mockCategory === 'full_length' || t.mockType === 'full_length_exam' || t.isFullLength) {
        return 'full_length';
      }
      if (t.mockCategory === 'chapter_wise' || Boolean(t.chapterSlug)) {
        return 'chapter_wise';
      }
      return 'short_mock';
    };

    const fullLengthTests = tests.filter((t) => classifyMock(t) === 'full_length');
    const shortMockTests = tests.filter((t) => classifyMock(t) === 'short_mock');
    const chapterWiseTests = tests.filter((t) => classifyMock(t) === 'chapter_wise');

    const showThreeTabs =
      subjectSlug === 'all' ||
      subjectSlug === 'full-length-exam' ||
      chapterWiseTests.length > 0 ||
      (fullLengthTests.length > 0 && shortMockTests.length > 0);
    const effectiveTab = showThreeTabs
      ? mockFilter === 'all'
        ? fullLengthTests.length > 0
          ? 'full_length'
          : shortMockTests.length > 0
            ? 'short_mock'
            : 'chapter_wise'
        : mockFilter
      : 'all';

    // Group Full-Length Exam Mocks into clickable Exam Folder Cards (e.g., RRB ALP -> Mock 1, 2, 3...)
    const examFolderMap = new Map<
      string,
      {
        groupSlug: string;
        titleEn: string;
        titleHi: string;
        examTag: string;
        pyqSourceYears?: string;
        latestUpdatedAt: string;
        mocks: MockTestSummaryItem[];
      }
    >();
    for (const t of fullLengthTests) {
      const groupSlug = (
        t.examGroupSlug ||
        (t.examCode ? t.examCode.toLowerCase().replace(/_/g, '-') : '') ||
        t.examTag.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') ||
        'mixed-pyq-exam'
      );
      const existing = examFolderMap.get(groupSlug);
      if (existing) {
        existing.mocks.push(t);
        if (t.updatedAt > existing.latestUpdatedAt) existing.latestUpdatedAt = t.updatedAt;
      } else {
        examFolderMap.set(groupSlug, {
          groupSlug,
          titleEn: t.examGroupTitleEn || t.examTag || t.category || 'Full-Length Exam Series',
          titleHi: t.examGroupTitleHi || t.examGroupTitleEn || t.examTag || 'Full-Length Exam Series',
          examTag: t.examTag,
          pyqSourceYears: t.pyqSourceYears,
          latestUpdatedAt: t.updatedAt || t.createdAt,
          mocks: [t],
        });
      }
    }
    const examFolders = Array.from(examFolderMap.values())
      .map((folder) => ({
        ...folder,
        mocks: sortMocksSmartly(folder.mocks, attemptHistory, sortMode).sorted,
      }))
      .sort((a, b) => Date.parse(b.latestUpdatedAt || '') - Date.parse(a.latestUpdatedAt || ''));
    const activeExamFolder = selectedExamGroup
      ? examFolders.find((f) => f.groupSlug === selectedExamGroup) || null
      : null;

    const rawVisibleTests =
      effectiveTab === 'full_length'
        ? activeExamFolder
          ? activeExamFolder.mocks
          : fullLengthTests
        : effectiveTab === 'short_mock'
          ? shortMockTests
          : effectiveTab === 'chapter_wise'
            ? chapterWiseTests
            : tests;
    const { sorted: visibleTests } = sortMocksSmartly(rawVisibleTests, attemptHistory, sortMode);

    if (tests.length === 0) {
      return (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <Award className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-2 text-sm font-bold text-slate-800 dark:text-white">
            {isHiUi ? 'इस विषय के लिए Mock Tests जल्द जुड़ेंगे' : 'Mock tests for this subject are being added soon'}
          </p>
        </div>
      );
    }

    const renderMockCard = (t: MockTestSummaryItem) => {
      const isFull = classifyMock(t) === 'full_length';
      const prevAttempt = attemptHistory[t.slug];
      const hiExportUrl = `/api/public/current-affairs/mock-test/export.html?slug=${encodeURIComponent(t.slug)}&lang=hi`;
      const biExportUrl = `/api/public/current-affairs/mock-test/export.html?slug=${encodeURIComponent(t.slug)}&lang=bilingual`;
      return (
        <div
          key={t.id}
          data-testid={`mock-card-${t.slug}`}
          className={`flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border bg-white p-4 shadow-xs transition-all hover:border-[#007DA8]/60 dark:bg-slate-900 sm:p-5 ${
            prevAttempt
              ? 'border-emerald-300/80 dark:border-emerald-800/70'
              : 'border-slate-200 dark:border-slate-800'
          }`}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {typeof t.mockNumber === 'number' && (
                <span className="font-mono-tabular rounded-md bg-[#00122E] px-2 py-0.5 text-[10.5px] font-extrabold text-white dark:bg-[#01E8FC] dark:text-[#00122E]">
                  Mock #{t.mockNumber}
                </span>
              )}
              {prevAttempt && (
                <span
                  data-testid={`attempted-badge-${t.slug}`}
                  className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[10.5px] font-extrabold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                >
                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                  <span>
                    {isHiUi
                      ? `Attempted · ${prevAttempt.netScore}/${prevAttempt.maxMarks} (${prevAttempt.accuracyPct}%)`
                      : `Attempted · ${prevAttempt.netScore}/${prevAttempt.maxMarks} (${prevAttempt.accuracyPct}%)`}
                  </span>
                </span>
              )}
              {isFull && (
                <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wide text-white">
                  Full-Length PYQ
                </span>
              )}
              {t.mockType === 'class_notes' && (
                <span className="rounded-md bg-violet-100 px-2 py-0.5 text-[10.5px] font-extrabold text-violet-800 dark:bg-violet-950/60 dark:text-violet-300">
                  Class Notes Mock
                </span>
              )}
              {t.pyqVerified && (
                <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10.5px] font-extrabold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                  {t.pyqSourceYears || 'Authentic PYQ'}
                </span>
              )}
              <span className="rounded-md bg-[#007DA8]/10 px-2 py-0.5 text-[11px] font-bold text-[#007DA8] dark:bg-cyan-950/60 dark:text-[#01E8FC]">
                {t.examTag}
              </span>
              <span className="font-mono-tabular rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {t.questionCount} Qs · {t.durationMinutes} min
              </span>
              <span className="font-mono-tabular rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                +{t.marksPerQuestion || 1} / −{t.defaultNegativeMarking}
              </span>
              {t.paperMode && (
                <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10.5px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {t.paperMode === 'section_wise' ? 'Section-Wise CBT' : 'Mixed Paper'}
                </span>
              )}
            </div>
            <h3 className="mt-2.5 break-words font-display text-base font-extrabold text-slate-900 dark:text-white">
              {isHiUi ? t.titleHi : t.titleEn}
            </h3>
            <p className="mt-1.5 break-words text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {isHiUi ? t.descriptionHi : t.descriptionEn}
            </p>
            {t.sections && t.sections.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {t.sections.map((sec, idx) => (
                  <span
                    key={`${sec.nameEn}-${sec.startIndex}-${idx}`}
                    className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {isHiUi ? sec.nameHi : sec.nameEn}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid={`start-quiz-${t.slug}`}
                onClick={() => openMockTest(t.slug, 'quiz')}
                className="inline-flex min-w-[110px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-600/30 bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70 cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5 shrink-0" />
                <span>{isHiUi ? 'Quiz Mode' : 'Quiz Mode'}</span>
              </button>
              <button
                type="button"
                data-testid={`start-mock-${t.slug}`}
                onClick={() => openMockTest(t.slug, 'mock')}
                className="inline-flex min-w-[125px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#007DA8] px-3 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-[#006285] cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {prevAttempt
                    ? isHiUi
                      ? 'Re-Attempt'
                      : 'Re-Attempt'
                    : isHiUi
                      ? 'CBT Mock Test'
                      : 'CBT Mock Test'}
                </span>
              </button>
              {prevAttempt && (
                <button
                  type="button"
                  data-testid={`view-analysis-${t.slug}`}
                  onClick={() => openMockTest(t.slug, 'analysis')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-extrabold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300 cursor-pointer"
                >
                  <BarChart3 className="h-3.5 w-3.5 shrink-0" />
                  <span>{isHiUi ? 'Analysis' : 'Analysis'}</span>
                </button>
              )}
            </div>

            {/* Compact Book-Grade A4 Downloads (Hindi Only + Bilingual) + 1-Click Print */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 text-[11px]">
              <span className="font-mono-tabular text-[10.5px] text-slate-500 dark:text-slate-400">
                {t.updatedAt ? `Updated · ${formatCompactIstLastUpdated(t.updatedAt)}` : ''}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <a
                  href={hiExportUrl}
                  download
                  data-testid={`mock-download-hi-${t.slug}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-bold text-slate-700 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Download className="h-3 w-3 shrink-0" />
                  <span>Hindi A4</span>
                </a>
                <a
                  href={biExportUrl}
                  download
                  data-testid={`mock-download-bilingual-${t.slug}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-200 bg-cyan-50/60 px-2 py-1 font-bold text-[#007DA8] hover:bg-cyan-100/70 dark:border-cyan-900/60 dark:bg-cyan-950/40 dark:text-[#01E8FC]"
                >
                  <Download className="h-3 w-3 shrink-0" />
                  <span>Bilingual A4</span>
                </a>
                <button
                  type="button"
                  onClick={() => printExportUrl(isHiUi ? hiExportUrl : biExportUrl)}
                  title={isHiUi ? 'A4 Print करें' : 'Print A4 Paper'}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 font-bold text-slate-700 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <Printer className="h-3 w-3 shrink-0" />
                  <span>Print</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    };

    return (
      <div className="space-y-4">
        {/* 3 CLEAR TABS: Full-Length Exam Cards | Short Mocks | Chapter-Wise */}
        {showThreeTabs && (
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Mock test categories">
            {[
              {
                id: 'full_length' as const,
                labelEn: `Full-Length Exam Cards (${examFolders.length})`,
                labelHi: `Full-Length Exam Cards (${examFolders.length})`,
              },
              {
                id: 'short_mock' as const,
                labelEn: `Short Mocks (${shortMockTests.length})`,
                labelHi: `Short Mocks (${shortMockTests.length})`,
              },
              {
                id: 'chapter_wise' as const,
                labelEn: `Chapter-Wise (${chapterWiseTests.length})`,
                labelHi: `Chapter-Wise (${chapterWiseTests.length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={effectiveTab === tab.id}
                data-testid={`mock-tab-${tab.id}`}
                onClick={() => {
                  setMockFilter(tab.id);
                  setSelectedExamGroup(null);
                }}
                className={`rounded-lg px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                  effectiveTab === tab.id
                    ? 'bg-[#007DA8] text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                {isHiUi ? tab.labelHi : tab.labelEn}
              </button>
            ))}
          </div>
        )}

        {/* Smart Ordering Toggle: New Unattempted Top -> Attempted Series 1->N */}
        {visibleTests.length > 1 && (effectiveTab !== 'full_length' || Boolean(activeExamFolder)) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              {isHiUi ? 'क्रम (Sort Order):' : 'Sort Order:'}
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'smart', label: isHiUi ? 'Smart: New Top' : 'Smart: New Top' },
                  { id: 'newest', label: isHiUi ? 'Newest First' : 'Newest First' },
                  { id: 'series', label: isHiUi ? 'Series 1→N' : 'Series 1→N' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortMode(opt.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    sortMode === opt.id
                      ? 'bg-[#007DA8] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* TAB 1: FULL-LENGTH EXAM FOLDER CARDS -> DRILL DOWN TO MOCK 1, 2, 3... */}
        {effectiveTab === 'full_length' && !activeExamFolder ? (
          examFolders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-900">
              {isHiUi ? 'Full-Length Exam Cards जल्द जुड़ेंगे।' : 'Full-Length Exam Cards coming soon.'}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="exam-folder-grid">
              {examFolders.map((folder) => (
                <button
                  key={folder.groupSlug}
                  type="button"
                  data-testid={`exam-folder-${folder.groupSlug}`}
                  onClick={() => setSelectedExamGroup(folder.groupSlug)}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border-[1.5px] border-[#007DA8]/45 bg-white text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#007DA8] hover:shadow-md dark:border-[#02AFCD]/35 dark:bg-slate-900 cursor-pointer"
                >
                  <div className="flex w-full items-center justify-between gap-2 bg-[#007DA8] px-4 py-2.5 text-white dark:bg-[#014F6E]">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-wide">
                      <FolderOpen className="h-4 w-4 shrink-0" />
                      <span className="truncate">{folder.examTag}</span>
                    </span>
                    <span className="font-mono-tabular shrink-0 rounded bg-white/20 px-2 py-0.5 text-[11px] font-extrabold">
                      {folder.mocks.length} {folder.mocks.length === 1 ? 'Mock' : 'Mocks'}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <h3 className="font-display text-base font-extrabold text-slate-900 group-hover:text-[#007DA8] dark:text-white dark:group-hover:text-[#01E8FC]">
                        {isHiUi ? folder.titleHi : folder.titleEn}
                      </h3>
                      {folder.pyqSourceYears && (
                        <p className="mt-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                          {folder.pyqSourceYears}
                        </p>
                      )}
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {folder.mocks.slice(0, 4).map((m, idx) => (
                          <span
                            key={m.id}
                            className="font-mono-tabular rounded bg-slate-100 px-2 py-0.5 text-[10.5px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          >
                            Mock {m.mockNumber || idx + 1}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] dark:border-slate-800">
                      <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                        {folder.latestUpdatedAt
                          ? `Updated · ${formatCompactIstLastUpdated(folder.latestUpdatedAt)}`
                          : ''}
                      </span>
                      <span className="font-extrabold text-[#007DA8] dark:text-[#01E8FC]">
                        {isHiUi ? 'Folder खोलें →' : 'Open Folder →'}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )
        ) : (
          <div className="space-y-3">
            {activeExamFolder && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#007DA8]/30 bg-cyan-50/40 px-4 py-2.5 dark:border-cyan-900/50 dark:bg-cyan-950/20">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="back-to-exam-folders"
                    onClick={() => setSelectedExamGroup(null)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>{isHiUi ? 'All Exam Folders' : 'All Exam Folders'}</span>
                  </button>
                  <span className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                    {isHiUi ? activeExamFolder.titleHi : activeExamFolder.titleEn}
                  </span>
                </div>
                <span className="font-mono-tabular text-xs font-bold text-[#007DA8] dark:text-[#01E8FC]">
                  {activeExamFolder.mocks.length} {activeExamFolder.mocks.length === 1 ? 'Mock' : 'Mocks'}
                </span>
              </div>
            )}

            {visibleTests.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {effectiveTab === 'chapter_wise'
                    ? isHiUi
                      ? 'Chapter-Wise Mock Tests जल्द जुड़ रहे हैं — तब तक आप Short Mocks या Full-Length Exam Cards का अभ्यास कर सकते हैं।'
                      : 'Chapter-Wise Mock Tests are being added — try Short Mocks or Full-Length Exam Cards meanwhile.'
                    : isHiUi
                      ? 'इस टैब में अभी कोई Mock Test उपलब्ध नहीं है।'
                      : 'No mock tests available in this tab yet.'}
                </p>
                {showThreeTabs && (
                  <button
                    type="button"
                    onClick={() => setMockFilter('short_mock')}
                    className="mt-3 rounded-lg bg-[#007DA8] px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    {isHiUi ? 'Short Mocks देखें' : 'Browse Short Mocks'}
                  </button>
                )}
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {visibleTests.map((t) => renderMockCard(t))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ==================== STAGE 2: AUTHENTIC RAILWAY RRB CBT PRE-EXAM GENERAL INSTRUCTIONS ====================
  if (stage === 'setup' && activeTest) {
    const isHi = cbtLang === 'hi';
    return (
      <div
        data-testid="cbt-instructions-screen"
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md dark:border-slate-800 dark:bg-slate-900"
      >
        {/* TCS iON Header Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#00122E] px-5 py-4 text-white">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#01E8FC]">
              {isHi ? 'कंप्यूटर आधारित परीक्षा (CBT) · सामान्य निर्देश' : 'Computer Based Test (CBT) · General Instructions'}
            </p>
            <h2 className="mt-0.5 font-display text-lg font-extrabold sm:text-xl">
              {isHi ? activeTest.titleHi : activeTest.titleEn}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleExitToList}
            className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            {isHi ? '← वापस सूची में' : '← Back to List'}
          </button>
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          {/* Exam Meta Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <p className="text-[11px] font-semibold text-slate-500">{isHi ? 'कुल अवधि' : 'Duration'}</p>
              <p className="font-mono-tabular mt-0.5 text-base font-extrabold text-slate-900 dark:text-white">
                {activeTest.durationMinutes} {isHi ? 'मिनट' : 'Mins'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <p className="text-[11px] font-semibold text-slate-500">{isHi ? 'कुल प्रश्न' : 'Total Questions'}</p>
              <p className="font-mono-tabular mt-0.5 text-base font-extrabold text-slate-900 dark:text-white">
                {activeTest.questions.length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <p className="text-[11px] font-semibold text-slate-500">{isHi ? 'सही उत्तर अंक' : 'Marks / Question'}</p>
              <p className="font-mono-tabular mt-0.5 text-base font-extrabold text-emerald-700 dark:text-emerald-400">
                +{activeTest.marksPerQuestion || 1}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <p className="text-[11px] font-semibold text-slate-500">{isHi ? 'नेगेटिव मार्किंग' : 'Negative Marking'}</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {([0, 0.25, 0.33, 0.5, 1] as const).map((neg) => (
                  <button
                    key={neg}
                    type="button"
                    onClick={() => setNegativeMarking(neg)}
                    className={`font-mono-tabular rounded px-2 py-0.5 text-xs font-bold transition-colors cursor-pointer ${
                      negativeMarking === neg
                        ? 'bg-rose-600 text-white'
                        : 'bg-white text-slate-700 border border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {neg === 0 ? '0' : `−${neg}`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Official Sections Preview for Full-Length Mixed Exam Tests */}
          {activeTest.sections && activeTest.sections.length > 0 && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  <Layers className="h-4 w-4" />
                  <span>{isHi ? 'परीक्षा खंड (Official Exam Sections)' : 'Official Exam Sections'}</span>
                </p>
                {activeTest.pyqSourceYears && (
                  <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    {activeTest.pyqSourceYears}
                  </span>
                )}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {activeTest.sections.map((sec, idx) => (
                  <span
                    key={`${sec.nameEn}-${sec.startIndex}-${idx}`}
                    className="rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 dark:border-emerald-900/60 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {isHi ? sec.nameHi : sec.nameEn} · Q{sec.startIndex + 1}–Q{sec.endIndex + 1}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Authentic 5-State TCS iON Question Palette Legend */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">
              {isHi
                ? '1. प्रश्न पैलेट (Question Palette) के 5 रंग संकेत:'
                : '1. Question Palette Symbols (Authentic 5-State CBT Legend):'}
            </h3>
            <div className="mt-3 grid gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <div className="flex items-center gap-2.5">
                <span className="font-mono-tabular inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-slate-300 bg-slate-200 font-bold text-slate-700">
                  1
                </span>
                <span className="text-slate-700 dark:text-slate-300">
                  {isHi ? 'आपने अभी प्रश्न नहीं देखा है (Not Visited)' : 'You have not visited the question yet.'}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="font-mono-tabular inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-rose-700 bg-rose-600 font-bold text-white">
                  2
                </span>
                <span className="text-slate-700 dark:text-slate-300">
                  {isHi ? 'आपने प्रश्न का उत्तर नहीं दिया है (Not Answered)' : 'You have not answered the question.'}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="font-mono-tabular inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-emerald-700 bg-emerald-600 font-bold text-white">
                  3
                </span>
                <span className="text-slate-700 dark:text-slate-300">
                  {isHi ? 'आपने प्रश्न का उत्तर दे दिया है (Answered)' : 'You have answered the question.'}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="font-mono-tabular inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-purple-700 bg-purple-600 font-bold text-white">
                  4
                </span>
                <span className="text-slate-700 dark:text-slate-300">
                  {isHi ? 'उत्तर नहीं दिया, समीक्षा हेतु चिह्नित (Marked for Review)' : 'Not answered, marked for review.'}
                </span>
              </div>
              <div className="flex items-center gap-2.5 sm:col-span-2">
                <span className="font-mono-tabular relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-purple-700 bg-purple-600 font-bold text-white">
                  5
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-white bg-emerald-400" />
                </span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {isHi
                    ? 'उत्तर दिया व समीक्षा हेतु चिह्नित — इसका मूल्यांकन (Evaluated) किया जाएगा!'
                    : 'Answered & Marked for Review — WILL be considered for final evaluation!'}
                </span>
              </div>
            </div>
          </div>

          {/* General Rules Bullet List */}
          <div className="space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <p className="font-bold text-slate-900 dark:text-white">
              {isHi ? '2. महत्वपूर्ण परीक्षा निर्देश:' : '2. Important CBT Guidelines:'}
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                {isHi
                  ? 'ऊपरी दाएँ कोने में टाइमर उलटी गिनती दिखाएगा। समय समाप्त होने पर परीक्षा स्वतः सबमिट हो जाएगी।'
                  : 'The countdown timer at the top displays remaining time. The exam submits automatically when the timer reaches zero.'}
              </li>
              <li>
                {isHi
                  ? 'परीक्षा के दौरान आप किसी भी प्रश्न पर ऊपरी ड्रॉपडाउन से तुरंत Hindi / English भाषा बदल सकते हैं।'
                  : 'You can switch any question instantly between English & Hindi during the exam using the top language dropdown.'}
              </li>
              <li>
                {isHi
                  ? 'उत्तर सेव करने के लिए "Save & Next" अथवा समीक्षा के लिए "Mark for Review & Next" पर क्लिक करें।'
                  : 'Click "Save & Next" to save your response and move ahead, or "Mark for Review & Next" to revisit later.'}
              </li>
            </ul>
          </div>

          {/* Default Language Selector & Agreement Checkbox */}
          <div className="space-y-4 rounded-xl border border-cyan-200 bg-cyan-50/40 p-4 dark:border-cyan-900/50 dark:bg-cyan-950/20">
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="cbt-default-lang" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                <Globe className="h-4 w-4 text-[#007DA8] dark:text-[#01E8FC]" />
                <span>{isHi ? 'डिफ़ॉल्ट परीक्षा भाषा चुनें:' : 'Choose your default language:'}</span>
              </label>
              <select
                id="cbt-default-lang"
                value={cbtLang}
                onChange={(e) => setCbtLang(e.target.value === 'hi' ? 'hi' : 'en')}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="hi">हिंदी (Hindi)</option>
                <option value="en">English</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs font-medium text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                data-testid="cbt-accept-checkbox"
                checked={instructionsAccepted}
                onChange={(e) => setInstructionsAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-400 text-[#007DA8] focus:ring-[#007DA8]"
              />
              <span>
                {isHi
                  ? 'मैंने सभी सामान्य निर्देश पढ़ और समझ लिए हैं। मैं वास्तविक कंप्यूटर आधारित परीक्षा (CBT) प्रारंभ करने के लिए तैयार हूँ।'
                  : 'I have read and understood all the instructions carefully and agree to follow the CBT examination rules.'}
              </span>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="h-4 w-4" />
                {isHi ? '100% फ्री · फुल-स्क्रीन TCS iON CBT मोड' : '100% Free · Edge-to-Edge Full-Screen CBT Mode'}
              </span>
              <button
                type="button"
                data-testid="cbt-ready-begin-btn"
                disabled={!instructionsAccepted}
                onClick={beginCbtExam}
                className="inline-flex items-center gap-2 rounded-xl bg-[#007DA8] px-6 py-2.5 text-sm font-extrabold text-white shadow-sm transition-all hover:bg-[#006285] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                <Play className="h-4 w-4" />
                <span>{isHi ? 'मैं शुरू करने के लिए तैयार हूँ (I am ready to begin)' : 'I am ready to begin'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== STAGE 3: TRUE EDGE-TO-EDGE 100vw x 100vh RAILWAY RRB CBT INTERFACE ====================
  if (stage === 'running' && activeTest) {
    const q = activeTest.questions[currentIdx];
    const isHi = cbtLang === 'hi';
    const options = isHi ? q.optionsHi : q.optionsEn;
    const selectedOpt = answers[q.id];
    const isUrgentTime = remainingSec <= 120;

    return (
      <div
        ref={cbtShellRef}
        data-testid="cbt-fullscreen-shell"
        className="fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#F8FAFC] text-slate-900 dark:bg-[#0B1120] dark:text-slate-100"
      >
        {/* FIXED TOP CBT HEADER BAR (Zero Horizontal Cutoff, Compact <= 56px on Mobile) */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#0E3A5C] bg-[#00122E] px-3 text-white sm:px-5">
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-xs font-extrabold sm:text-sm">
              {isHi ? activeTest.titleHi : activeTest.titleEn}
            </p>
            <p className="hidden text-[10px] font-semibold text-cyan-300 sm:block">
              {activeTest.examTag} · {activeTest.category}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Live Monospace Countdown Timer OR Untimed Quiz Mode Indicator */}
            {runMode === 'quiz' ? (
              <div
                data-testid="cbt-quiz-mode-badge"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-extrabold text-white"
              >
                <Zap className="h-3.5 w-3.5" />
                <span>{isHi ? 'क्विज़ मोड · नो टाइमर' : 'Quiz Mode · Untimed'}</span>
              </div>
            ) : (
              <div
                data-testid="cbt-timer"
                className={`font-mono-tabular inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-extrabold sm:text-sm ${
                  isUrgentTime ? 'animate-pulse bg-rose-600 text-white' : 'bg-[#007DA8] text-white'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                <span>{formatTimer(remainingSec)}</span>
              </div>
            )}

            {/* Authentic TCS iON Header Buttons: Question Paper, Instructions & Candidate Profile */}
            <button
              type="button"
              data-testid="tcs-question-paper-btn"
              onClick={() => setShowQuestionPaperModal(true)}
              className="hidden items-center gap-1 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-white/20 md:inline-flex cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5 text-cyan-300" />
              <span>{isHi ? 'प्रश्न पत्र' : 'Question Paper'}</span>
            </button>

            <button
              type="button"
              data-testid="tcs-instructions-btn"
              onClick={() => setShowInstructionsModal(true)}
              className="hidden items-center gap-1 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-white/20 md:inline-flex cursor-pointer"
            >
              <Info className="h-3.5 w-3.5 text-cyan-300" />
              <span>{isHi ? 'निर्देश' : 'Instructions'}</span>
            </button>

            {/* Instant In-Test Bilingual Language Switcher Dropdown */}
            <select
              aria-label="Switch question language"
              data-testid="cbt-lang-switcher"
              value={cbtLang}
              onChange={(e) => setCbtLang(e.target.value === 'hi' ? 'hi' : 'en')}
              className="rounded-lg border border-white/25 bg-[#0A1D3D] px-2 py-1.5 text-xs font-bold text-white focus:border-[#01E8FC] focus:outline-none"
            >
              <option value="hi">हिंदी</option>
              <option value="en">English</option>
            </select>

            {/* Mobile Palette Drawer Trigger */}
            <button
              type="button"
              data-testid="cbt-mobile-palette-btn"
              onClick={() => setMobilePaletteOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white lg:hidden"
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              <span className="font-mono-tabular">
                {paletteSummary.evaluatedCount}/{activeTest.questions.length}
              </span>
            </button>

            {/* Desktop Fullscreen Toggle */}
            <button
              type="button"
              onClick={toggleBrowserFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className="hidden h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20 lg:inline-flex cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>

            {/* Exit Test Button (In-App Confirmation Modal) */}
            <button
              type="button"
              data-testid="cbt-exit-btn"
              onClick={() => setShowExitConfirm(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-400/50 bg-rose-600/20 px-2.5 py-1.5 text-xs font-bold text-rose-100 hover:bg-rose-600 hover:text-white cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isHi ? 'बाहर निकलें' : 'Exit Test'}</span>
            </button>
          </div>
        </header>

        {/* CENTER SPLIT WORKSPACE: Left Flex-1 Question Pane (with Bottom Action Bar) + Collapsible Right 310px TCS iON Palette */}
        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          {/* LEFT COLUMN: Section Tabs + Scrollable Question Workspace + Bottom Action Row (Mark, Clear, Previous, Save & Next) */}
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            {/* Clickable Official Exam Section Tabs (Rendered for section_wise exams like RRB NTPC / Group D / SSC / IIT-JEE / NEET / CLAT; omitted on mixed exams like RRB ALP / BPSC / UPSC) */}
            {activeTest.paperMode !== 'mixed' && activeTest.sections && activeTest.sections.length > 0 && (
              <div
                data-testid="cbt-section-tabs"
                className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-slate-200 bg-slate-100/90 px-4 py-2 dark:border-slate-800 dark:bg-slate-900/90 sm:px-8"
              >
                {activeTest.sections.map((sec, idx) => {
                  const isActiveSec = currentIdx >= sec.startIndex && currentIdx <= sec.endIndex;
                  return (
                    <button
                      key={`${sec.nameEn}-${sec.startIndex}-${idx}`}
                      type="button"
                      onClick={() => jumpToQuestion(sec.startIndex)}
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        isActiveSec
                          ? 'bg-[#007DA8] text-white shadow-2xs'
                          : 'border border-slate-300 bg-white text-slate-700 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {isHi ? sec.nameHi : sec.nameEn}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Scrollable Question Body */}
            {(() => {
              const pyqTag = formatPyqDisplayTag(q, {
                examTag: activeTest.examTag,
                pyqSourceYears: activeTest.pyqSourceYears,
              });
              const cleanedStemText = extractAndStripInlinePyqTag(
                isHi ? q.questionHi || q.questionEn : q.questionEn || q.questionHi
              ).cleanedText;
              return (
            <div ref={questionScrollRef} className="relative flex-1 overflow-y-auto px-4 py-4 sm:px-8 sm:py-6">
              {/* Authentic TCS iON Question Header Strip: Left = Q No + Timer + Topic | Right = PYQ Source Tag (top-right slot) stacked directly above A- A A+ ↓ ↑ +1 -0.33 */}
              <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular rounded-lg bg-[#007DA8] px-2.5 py-1 text-xs font-extrabold text-white">
                    {isHi ? `प्रश्न क्र. ${currentIdx + 1}` : `Question No. ${currentIdx + 1}`}
                  </span>
                  <span className="font-mono-tabular text-xs font-semibold text-slate-500 dark:text-slate-400">
                    / {activeTest.questions.length}
                  </span>
                  {/* Per-Question Time Spent */}
                  <span
                    data-testid="tcs-question-timer"
                    className="font-mono-tabular inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    title={isHi ? 'इस प्रश्न पर बिताया गया समय' : 'Time spent on this question'}
                  >
                    <Clock className="h-3 w-3 text-[#007DA8] dark:text-[#01E8FC]" />
                    <span>{formatTimer(questionSpentSeconds[q.id] || 0)}</span>
                  </span>
                  {q.topic && (
                    <span className="hidden rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300 sm:inline-block">
                      {q.topic}
                    </span>
                  )}
                </div>

                {/* Right-Aligned Control Column: PYQ Source Provenance Tag directly above A- A A+ ↓ ↑ +1 -0.33 (Neutral CBT theme — NOT green!) */}
                <div className="flex max-w-full flex-col items-start gap-1.5 sm:items-end">
                  {pyqTag.hasTag && (
                    pyqTag.sourceUrl ? (
                      <a
                        href={pyqTag.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="cbt-pyq-source-tag"
                        title={
                          isHi
                            ? `असली PYQ स्रोत खोलें (${pyqTag.sourceHost || 'Verified Source'}): ${pyqTag.displayText}`
                            : `Verify authentic PYQ source (${pyqTag.sourceHost || 'Verified Source'}): ${pyqTag.displayText}`
                        }
                        className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-slate-300/90 bg-slate-100/90 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-200 dark:hover:border-[#01E8FC] dark:hover:text-[#01E8FC]"
                      >
                        <span className="font-mono-tabular shrink-0 text-[10px] font-extrabold uppercase tracking-wider text-[#007DA8] dark:text-[#01E8FC]">
                          PYQ
                        </span>
                        <span className="truncate">{pyqTag.displayText}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 opacity-80" />
                      </a>
                    ) : (
                      <span
                        data-testid="cbt-pyq-source-tag"
                        className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-slate-300/80 bg-slate-100/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300"
                      >
                        <span className="font-mono-tabular shrink-0 text-[10px] font-extrabold uppercase tracking-wider text-[#007DA8] dark:text-[#01E8FC]">
                          PYQ
                        </span>
                        <span className="truncate">{pyqTag.displayText}</span>
                      </span>
                    )
                  )}

                  <div className="flex flex-wrap items-center justify-start gap-2 text-xs font-bold sm:justify-end">
                    {/* Authentic TCS iON Font Size Zoom (A- / A / A+) */}
                    <div
                      role="group"
                      aria-label="Question text zoom"
                      data-testid="tcs-font-zoom"
                      className="inline-flex items-center overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800"
                    >
                      {(['sm', 'md', 'lg'] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setFontScale(sz)}
                          aria-label={sz === 'sm' ? 'Decrease font size' : sz === 'md' ? 'Default font size' : 'Increase font size'}
                          className={`px-2 py-0.5 text-[11px] font-extrabold transition-colors cursor-pointer ${
                            fontScale === sz
                              ? 'bg-[#007DA8] text-white'
                              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
                          }`}
                        >
                          {sz === 'sm' ? 'A-' : sz === 'md' ? 'A' : 'A+'}
                        </button>
                      ))}
                    </div>

                    {/* Quick Scroll Down / Up Buttons (TCS iON Signature Blue Scroll Controls) */}
                    <button
                      type="button"
                      aria-label="Scroll question down"
                      onClick={() => questionScrollRef.current?.scrollTo({ top: questionScrollRef.current.scrollHeight, behavior: 'smooth' })}
                      className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white text-[#007DA8] hover:bg-cyan-50 dark:border-slate-700 dark:bg-slate-800 dark:text-[#01E8FC] cursor-pointer"
                      title={isHi ? 'नीचे स्क्रॉल करें' : 'Scroll to bottom of question'}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Scroll question up"
                      onClick={() => questionScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                      className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white text-[#007DA8] hover:bg-cyan-50 dark:border-slate-700 dark:bg-slate-800 dark:text-[#01E8FC] cursor-pointer"
                      title={isHi ? 'ऊपर स्क्रॉल करें' : 'Scroll to top of question'}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>

                    <span className="font-mono-tabular rounded bg-emerald-50 px-2 py-0.5 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
                      +{activeTest.marksPerQuestion || 1}
                    </span>
                    <span className="font-mono-tabular rounded bg-rose-50 px-2 py-0.5 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400">
                      {negativeMarking > 0 ? `−${negativeMarking}` : '0'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Question Stem + Offline KaTeX + Figure/Diagram/DI Table */}
              <div className="mt-5">
                <div
                  data-testid="cbt-question-text"
                  className={`font-bold leading-relaxed text-slate-900 dark:text-white ${
                    fontScale === 'lg'
                      ? 'text-lg sm:text-xl'
                      : fontScale === 'sm'
                        ? 'text-sm sm:text-base'
                        : 'text-base sm:text-lg'
                  }`}
                >
                  <MathRichText text={cleanedStemText} />
                </div>

                {/* Reasoning SVG / Diagram / Data Interpretation Table */}
                <QuestionFigureRenderer question={q} isHi={isHi} />

                {/* Touch-Friendly Radio Options (Instant Green/Red in Quiz Mode, Clean Selection in Mock Mode) */}
                <div className="mt-5 space-y-3">
                  {options.map((opt, idx) => {
                    const chosen = selectedOpt === idx;
                    const isQuizRevealed = runMode === 'quiz' && selectedOpt !== undefined;
                    const isCorrectOpt = idx === q.correctIndex;
                    const isWrongPick = isQuizRevealed && chosen && !isCorrectOpt;

                    const optionClass = isQuizRevealed
                      ? isCorrectOpt
                        ? 'border-emerald-500 bg-emerald-50/90 text-emerald-950 shadow-xs dark:border-emerald-500 dark:bg-emerald-950/45 dark:text-emerald-100'
                        : isWrongPick
                          ? 'border-rose-500 bg-rose-50/90 text-rose-950 shadow-xs dark:border-rose-500 dark:bg-rose-950/45 dark:text-rose-100'
                          : 'border-slate-200 bg-slate-50/60 text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400'
                      : chosen
                        ? 'border-[#007DA8] bg-cyan-50/80 text-slate-950 shadow-xs dark:border-[#01E8FC] dark:bg-cyan-950/40 dark:text-white'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700';

                    const badgeClass = isQuizRevealed
                      ? isCorrectOpt
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : isWrongPick
                          ? 'border-rose-600 bg-rose-600 text-white'
                          : 'border-slate-300 text-slate-500 dark:border-slate-700 dark:text-slate-400'
                      : chosen
                        ? 'border-[#007DA8] bg-[#007DA8] text-white dark:border-[#01E8FC] dark:bg-[#01E8FC] dark:text-slate-950'
                        : 'border-slate-400 text-slate-600 dark:border-slate-600 dark:text-slate-300';

                    return (
                      <button
                        key={idx}
                        type="button"
                        data-testid={`cbt-option-${idx}`}
                        onClick={() => handleSelectOption(q.id, idx)}
                        className={`flex w-full items-start gap-3 rounded-xl border-2 px-4 py-3.5 text-left text-sm font-semibold transition-all cursor-pointer ${optionClass}`}
                      >
                        <span
                          className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-extrabold ${badgeClass}`}
                        >
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="flex-1 leading-snug">
                          <MathRichText text={opt} />
                        </span>
                        {isQuizRevealed && isCorrectOpt && (
                          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        )}
                        {isWrongPick && (
                          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* QUIZ MODE: Instant Step-by-Step LaTeX Solution + Shortcut Tip */}
                {runMode === 'quiz' && selectedOpt !== undefined && (
                  <div
                    data-testid="quiz-instant-solution"
                    className={`mt-5 rounded-2xl border-2 p-4 space-y-3 ${
                      selectedOpt === q.correctIndex
                        ? 'border-emerald-300 bg-emerald-50/60 dark:border-emerald-800/80 dark:bg-emerald-950/25'
                        : 'border-rose-300 bg-rose-50/50 dark:border-rose-800/80 dark:bg-rose-950/25'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${
                          selectedOpt === q.correctIndex
                            ? 'text-emerald-800 dark:text-emerald-300'
                            : 'text-rose-800 dark:text-rose-300'
                        }`}
                      >
                        {selectedOpt === q.correctIndex ? (
                          <>
                            <CheckCircle2 className="h-4 w-4" />
                            <span>{isHi ? 'सही उत्तर! बहुत बढ़िया' : 'Correct Answer! Well Done'}</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="h-4 w-4" />
                            <span>
                              {isHi
                                ? `गलत उत्तर · सही विकल्प: (${String.fromCharCode(65 + q.correctIndex)})`
                                : `Incorrect · Correct Option: (${String.fromCharCode(65 + q.correctIndex)})`}
                            </span>
                          </>
                        )}
                      </span>
                    </div>

                    {((isHi ? q.solutionStepsHi : q.solutionStepsEn) || q.solutionStepsEn || q.solutionStepsHi)?.length ? (
                      <div className="rounded-xl border border-slate-200/80 bg-white/90 p-3 dark:border-slate-800 dark:bg-slate-900/90">
                        <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#007DA8] dark:text-[#01E8FC]">
                          {isHi ? 'स्टेप-बाय-स्टेप हल (Step-by-Step Solution)' : 'Step-by-Step Solution'}
                        </p>
                        <ol className="space-y-1.5 text-xs leading-relaxed text-slate-800 dark:text-slate-200 list-decimal pl-4">
                          {((isHi ? q.solutionStepsHi : q.solutionStepsEn) || q.solutionStepsEn || q.solutionStepsHi || []).map(
                            (step, sIdx) => (
                              <li key={sIdx}>
                                <MathRichText text={step} />
                              </li>
                            )
                          )}
                        </ol>
                      </div>
                    ) : null}

                    {(q.explanationHi || q.explanationEn) && (
                      <div className="rounded-xl bg-white/80 p-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-900/80 dark:text-slate-300">
                        <strong className="text-slate-900 dark:text-white">
                          {isHi ? 'व्याख्या: ' : 'Explanation: '}
                        </strong>
                        <MathRichText
                          text={isHi ? q.explanationHi || q.explanationEn : q.explanationEn || q.explanationHi}
                        />
                      </div>
                    )}

                    {(q.shortcutTipHi || q.shortcutTipEn) && (
                      <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/90 p-2.5 text-xs text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        <div>
                          <strong className="mr-1">{isHi ? 'एग्जाम शॉर्टकट ट्रिक:' : 'Exam Shortcut Tip:'}</strong>
                          <MathRichText
                            text={isHi ? q.shortcutTipHi || q.shortcutTipEn || '' : q.shortcutTipEn || q.shortcutTipHi || ''}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
              );
            })()}

            {/* LAST QUESTION SAVE CONFIRMATION BANNER */}
            {lastQuestionSavedMsg && (
              <div
                role="status"
                data-testid="last-question-saved-toast"
                className="flex shrink-0 items-center justify-between gap-2 border-t border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-200"
              >
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{lastQuestionSavedMsg}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowSubmitConfirm(true)}
                  className="shrink-0 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  {isHi ? 'Submit Test →' : 'Submit Test →'}
                </button>
              </div>
            )}

            {/* LEFT PANE BOTTOM ACTION BAR — Previous, Save & Next / Save Response on Last Question */}
            <footer
              data-testid="cbt-left-action-bar"
              className="flex min-h-[60px] shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900 sm:px-6"
            >
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="cbt-mark-review-btn"
                  onClick={() => handleMarkAndNext(q.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-purple-300 bg-purple-50 px-3 py-2 text-xs font-bold text-purple-800 hover:bg-purple-100 dark:border-purple-800 dark:bg-purple-950/50 dark:text-purple-200 cursor-pointer"
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span>{isHi ? 'Mark for Review & Next' : 'Mark for Review & Next'}</span>
                </button>
                <button
                  type="button"
                  data-testid="cbt-clear-btn"
                  onClick={() => handleClearResponse(q.id)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  {isHi ? 'Clear Response' : 'Clear Response'}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="cbt-prev-btn"
                  disabled={currentIdx === 0}
                  onClick={() => jumpToQuestion(currentIdx - 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{isHi ? 'पिछला' : 'Previous'}</span>
                </button>
                <button
                  type="button"
                  data-testid="cbt-save-next-btn"
                  onClick={handleSaveAndNext}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#007DA8] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#006285] cursor-pointer"
                >
                  <span>
                    {currentIdx === activeTest.questions.length - 1
                      ? isHi
                        ? 'उत्तर सेव करें'
                        : 'Save Response'
                      : 'Save & Next'}
                  </span>
                  {currentIdx < activeTest.questions.length - 1 ? (
                    <ChevronRight className="h-3.5 w-3.5" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  data-testid="cbt-mobile-submit-btn"
                  onClick={() => setShowSubmitConfirm(true)}
                  className={`inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-emerald-700 lg:hidden cursor-pointer ${
                    highlightSubmitCta ? 'ring-2 ring-emerald-300 ring-offset-1 animate-pulse' : ''
                  }`}
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{isHi ? 'Submit' : 'Submit'}</span>
                </button>
              </div>
            </footer>
          </div>

          {/* RIGHT COLUMN: Permanently Visible Desktop 310px TCS iON Candidate Profile + 5-State Question Palette + Bottom Submit Test Bar (Collapse arrow intentionally omitted on PC; preserved on Mobile drawer!) */}
          <aside
            data-testid="cbt-desktop-palette"
            className="hidden w-[310px] shrink-0 flex-col border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex"
          >
            {/* Authentic Railway RRB TCS iON Candidate Profile Strip */}
            <div
              data-testid="tcs-candidate-profile-strip"
              className="flex items-center justify-between gap-2.5 border-b border-slate-200 bg-slate-50/90 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/70"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-[#00122E] text-[#01E8FC] dark:border-slate-700">
                  <User className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                    {isHi ? 'RRB / SSC अभ्यर्थी' : 'Exam Candidate'}
                  </p>
                  <p className="font-mono-tabular truncate text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                    Roll: CBT-2026 · Sys: C001
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="tcs-profile-info-btn"
                onClick={() => setShowProfileModal(true)}
                className="shrink-0 rounded-md border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-bold text-[#007DA8] hover:bg-cyan-50 dark:border-slate-700 dark:bg-slate-900 dark:text-[#01E8FC] cursor-pointer"
              >
                Profile
              </button>
            </div>

            {/* 5-State Live Summary Counters */}
            <div className="border-b border-slate-200 p-4 dark:border-slate-800">
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                {isHi ? 'प्रश्न स्थिति पैलेट (5-स्टेट)' : 'Question Status Palette'}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] font-semibold">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-tabular inline-flex h-6 w-6 items-center justify-center rounded bg-emerald-600 font-bold text-white">
                    {paletteSummary.answered}
                  </span>
                  <span className="truncate">{isHi ? 'उत्तरित' : 'Answered'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-tabular inline-flex h-6 w-6 items-center justify-center rounded bg-rose-600 font-bold text-white">
                    {paletteSummary.notAnswered}
                  </span>
                  <span className="truncate">{isHi ? 'अनुत्तरित' : 'Not Answered'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-tabular inline-flex h-6 w-6 items-center justify-center rounded bg-slate-200 font-bold text-slate-800 dark:bg-slate-700 dark:text-slate-100">
                    {paletteSummary.notVisited}
                  </span>
                  <span className="truncate">{isHi ? 'नहीं देखा' : 'Not Visited'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-tabular inline-flex h-6 w-6 items-center justify-center rounded-full bg-purple-600 font-bold text-white">
                    {paletteSummary.markedReview}
                  </span>
                  <span className="truncate">{isHi ? 'समीक्षा' : 'Marked'}</span>
                </div>
                <div className="col-span-2 flex items-center gap-1.5 pt-0.5">
                  <span className="font-mono-tabular relative inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-purple-600 font-bold text-white">
                    {paletteSummary.answeredMarked}
                    <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-white bg-emerald-400" />
                  </span>
                  <span className="truncate text-[10.5px]">
                    {isHi ? 'उत्तरित व समीक्षा (मूल्यांकित)' : 'Answered & Marked (Evaluated)'}
                  </span>
                </div>
              </div>
            </div>

            {/* Scrollable Numbered Question Grid */}
            <div className="flex-1 overflow-y-auto p-4">
              <p className="mb-2.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                {isHi ? 'प्रश्न चुनें:' : 'Choose a Question:'}
              </p>
              <div className="grid grid-cols-5 gap-2">
                {activeTest.questions.map((item, i) => {
                  const st = getCbtQuestionState({
                    questionId: item.id,
                    visitedIds: visitedRecord,
                    answers,
                    markedReview: markedRecord,
                  });
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => jumpToQuestion(i)}
                      className={`font-mono-tabular flex h-9 w-full items-center justify-center rounded-md border text-xs font-extrabold transition-transform hover:scale-105 cursor-pointer ${getPaletteChipClass(st, i === currentIdx)}`}
                    >
                      {i + 1}
                      {st === 'answered_marked' && (
                        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-white bg-emerald-400" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* BOTTOM-RIGHT SUBMIT TEST FOOTER SLOT — Screenshot 2 Yellow Box: aligned flush with Left Action Bar */}
            <div
              data-testid="cbt-right-submit-bar"
              className="flex min-h-[60px] shrink-0 items-center border-t border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900"
            >
              <button
                type="button"
                data-testid="cbt-submit-btn"
                onClick={() => setShowSubmitConfirm(true)}
                className={`flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-extrabold text-white shadow-xs hover:bg-emerald-700 cursor-pointer ${
                  highlightSubmitCta ? 'ring-2 ring-emerald-300 ring-offset-2 animate-pulse' : ''
                }`}
              >
                <Send className="h-4 w-4" />
                <span>{isHi ? 'परीक्षा सबमिट करें (Submit Test)' : 'Submit Test'}</span>
              </button>
            </div>
          </aside>
        </div>

        {/* MOBILE RIGHT-EDGE TOUCH-AND-HOLD STRIP + SUBTLE FADED ARROW HANDLE (<1024px) */}
        {!mobilePaletteOpen && (
          <>
            <div
              aria-hidden="true"
              data-testid="mobile-palette-edge-strip"
              onTouchStart={startEdgeHoldTimer}
              onTouchEnd={clearEdgeHoldTimer}
              onTouchCancel={clearEdgeHoldTimer}
              onPointerDown={(e) => {
                if (e.pointerType === 'touch' || e.pointerType === 'mouse') startEdgeHoldTimer();
              }}
              onPointerUp={clearEdgeHoldTimer}
              onPointerCancel={clearEdgeHoldTimer}
              onPointerLeave={clearEdgeHoldTimer}
              className="fixed bottom-20 right-0 top-16 z-30 w-5 select-none lg:hidden"
            />
            <button
              type="button"
              data-testid="mobile-palette-edge-handle"
              aria-label={isHi ? 'प्रश्न नंबर पैलेट खोलें' : 'Open Question Number Palette'}
              title={isHi ? 'सवाल नंबर पैलेट खोलने के लिए टैप करें या दाएँ किनारे पर होल्ड करें' : 'Tap or hold right edge to open Question Palette'}
              onClick={() => setMobilePaletteOpen(true)}
              onTouchStart={startEdgeHoldTimer}
              onTouchEnd={clearEdgeHoldTimer}
              onTouchCancel={clearEdgeHoldTimer}
              className="fixed right-0 top-1/2 z-40 flex h-14 w-6 -translate-y-1/2 items-center justify-center rounded-l-xl border border-r-0 border-slate-300/70 bg-slate-900/35 text-white/90 opacity-60 shadow-sm backdrop-blur-xs transition-all hover:w-7 hover:bg-[#007DA8]/90 hover:opacity-100 active:opacity-100 dark:border-slate-600/70 dark:bg-slate-100/20 lg:hidden cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4 stroke-[2.6]" />
            </button>
          </>
        )}

        {/* MOBILE SLIDE-OVER 5-STATE PALETTE DRAWER (<1024px) */}
        {mobilePaletteOpen && (
          <div
            role="dialog"
            aria-modal="true"
            data-testid="mobile-palette-drawer"
            className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs lg:hidden"
            onClick={() => setMobilePaletteOpen(false)}
          >
            <div
              className="flex h-full w-[84vw] max-w-xs flex-col bg-white p-4 shadow-2xl dark:bg-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {isHi ? 'Question Number Palette' : 'Question Number Palette'}
                  </h3>
                  <p className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                    {isHi ? 'किसी भी नंबर पर क्लिक कर सीधे उस सवाल पर जाएँ' : 'Tap any number to jump straight to that question'}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close palette"
                  onClick={() => setMobilePaletteOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
                  {isHi ? 'Answered' : 'Answered'}: {paletteSummary.answered}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-rose-600" />
                  {isHi ? 'Not Ans' : 'Not Ans'}: {paletteSummary.notAnswered}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-slate-300 dark:bg-slate-700" />
                  {isHi ? 'Unvisited' : 'Unvisited'}: {paletteSummary.notVisited}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-purple-600" />
                  {isHi ? 'Marked' : 'Marked'}: {paletteSummary.markedReview}
                </span>
              </div>
              <div className="mt-4 flex-1 overflow-y-auto">
                <div className="grid grid-cols-5 gap-2">
                  {activeTest.questions.map((item, i) => {
                    const st = getCbtQuestionState({
                      questionId: item.id,
                      visitedIds: visitedRecord,
                      answers,
                      markedReview: markedRecord,
                    });
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`mobile-palette-q-${i + 1}`}
                        onClick={() => jumpToQuestion(i)}
                        className={`font-mono-tabular flex h-9 items-center justify-center rounded-md border text-xs font-extrabold cursor-pointer ${getPaletteChipClass(st, i === currentIdx)}`}
                      >
                        {i + 1}
                        {st === 'answered_marked' && (
                          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-white bg-emerald-400" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobilePaletteOpen(false);
                    setShowQuestionPaperModal(true);
                  }}
                  className="flex-1 rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-[11px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  {isHi ? 'प्रश्न पत्र' : 'Question Paper'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobilePaletteOpen(false);
                    setShowInstructionsModal(true);
                  }}
                  className="flex-1 rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-[11px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  {isHi ? 'निर्देश' : 'Instructions'}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobilePaletteOpen(false);
                  setShowSubmitConfirm(true);
                }}
                className="mt-2.5 w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-extrabold text-white cursor-pointer"
              >
                {isHi ? 'Submit Test' : 'Submit Test'}
              </button>
            </div>
          </div>
        )}

        {/* AUTHENTIC TCS iON QUESTION PAPER MODAL */}
        {showQuestionPaperModal && (
          <div
            role="dialog"
            aria-modal="true"
            data-testid="tcs-question-paper-modal"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
            onClick={() => setShowQuestionPaperModal(false)}
          >
            <div
              className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-200 bg-[#00122E] px-5 py-3.5 text-white dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#01E8FC]" />
                  <h3 className="font-display text-sm font-extrabold">
                    {isHi ? 'संपूर्ण प्रश्न पत्र (Question Paper View)' : 'Complete Question Paper View'}
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Close Question Paper"
                  onClick={() => setShowQuestionPaperModal(false)}
                  className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto p-5">
                {activeTest.questions.map((item, idx) => {
                  const st = getCbtQuestionState({
                    questionId: item.id,
                    visitedIds: visitedRecord,
                    answers,
                    markedReview: markedRecord,
                  });
                    const itemPyq = formatPyqDisplayTag(item, { examTag: activeTest.examTag });
                    const cleanItemStem = extractAndStripInlinePyqTag(
                      isHi ? item.questionHi || item.questionEn : item.questionEn || item.questionHi
                    ).cleanedText;
                    return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-tabular text-xs font-extrabold text-[#007DA8] dark:text-[#01E8FC]">
                          Q.{idx + 1} {item.topic ? `· ${item.topic}` : ''}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          {itemPyq.hasTag && (
                            itemPyq.sourceUrl ? (
                              <a
                                href={itemPyq.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[10.5px] font-semibold text-slate-700 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                              >
                                <span>{itemPyq.compactText}</span>
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            ) : (
                              <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10.5px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                                {itemPyq.compactText}
                              </span>
                            )
                          )}
                          <span className="text-[11px] font-bold uppercase text-slate-500">
                            {st.replace(/_/g, ' ')}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              jumpToQuestion(idx);
                              setShowQuestionPaperModal(false);
                            }}
                            className="rounded-md bg-[#007DA8] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#006285] cursor-pointer"
                          >
                            {isHi ? 'इस प्रश्न पर जाएँ' : 'Jump to Q'}
                          </button>
                        </div>
                      </div>
                      <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                        <MathRichText text={cleanItemStem} />
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* AUTHENTIC TCS iON IN-EXAM INSTRUCTIONS MODAL */}
        {showInstructionsModal && (
          <div
            role="dialog"
            aria-modal="true"
            data-testid="tcs-instructions-modal"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
            onClick={() => setShowInstructionsModal(false)}
          >
            <div
              className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-200 bg-[#00122E] px-5 py-3.5 text-white dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-[#01E8FC]" />
                  <h3 className="font-display text-sm font-extrabold">
                    {isHi ? 'Railway RRB TCS iON परीक्षा निर्देश' : 'Railway RRB TCS iON Exam Instructions'}
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Close Instructions"
                  onClick={() => setShowInstructionsModal(false)}
                  className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                  <div>
                    <span className="text-slate-500">{isHi ? 'कुल प्रश्न' : 'Total Qs'}</span>
                    <p className="font-mono-tabular text-sm font-extrabold text-slate-900 dark:text-white">{activeTest.questions.length}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">{isHi ? 'सही उत्तर' : 'Correct'}</span>
                    <p className="font-mono-tabular text-sm font-extrabold text-emerald-600">+{activeTest.marksPerQuestion || 1}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">{isHi ? 'नकारात्मक अंक' : 'Negative'}</span>
                    <p className="font-mono-tabular text-sm font-extrabold text-rose-600">{negativeMarking > 0 ? `-${negativeMarking}` : '0'}</p>
                  </div>
                </div>
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>{isHi ? 'प्रत्येक सही उत्तर के लिए निर्धारित धनात्मक अंक मिलेंगे और गलत उत्तर पर नेगेटिव मार्किंग लागू होगी।' : 'Correct answers award full marks; wrong responses incur the active negative marking penalty.'}</li>
                  <li>{isHi ? '"Save & Next" से उत्तर सेव होता है। "Mark for Review & Next" के साथ चयनित उत्तर अंतिम मूल्यांकन में शामिल होता है।' : '"Save & Next" saves your choice. Responses marked as "Answered & Marked for Review" ARE evaluated in the final score.'}</li>
                  <li>{isHi ? 'ऊपरी बार से किसी भी समय Question Paper, भाषा (Hindi/English), और फॉन्ट साइज (A-/A/A+) बदला जा सकता है।' : 'You may view the full Question Paper, switch language (Hindi/English), or zoom text (A-/A/A+) anytime without losing answers.'}</li>
                  <li>{isHi ? 'टाइमर 00:00 होने पर परीक्षा स्वतः सबमिट हो जाएगी।' : 'The test automatically submits when the countdown timer reaches 00:00.'}</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* AUTHENTIC TCS iON CANDIDATE PROFILE MODAL */}
        {showProfileModal && (
          <div
            role="dialog"
            aria-modal="true"
            data-testid="tcs-profile-modal"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
            onClick={() => setShowProfileModal(false)}
          >
            <div
              className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between bg-[#00122E] px-4 py-3 text-white">
                <span className="text-xs font-extrabold">{isHi ? 'अभ्यर्थी विवरण (Candidate Profile)' : 'Candidate Profile'}</span>
                <button type="button" onClick={() => setShowProfileModal(false)} className="rounded p-1 hover:bg-white/10 cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-2.5 p-4 text-xs">
                <div className="flex justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                  <span className="text-slate-500">Candidate Name</span>
                  <strong className="text-slate-900 dark:text-white">NextGenEra Aspirant</strong>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                  <span className="text-slate-500">Roll / System ID</span>
                  <strong className="font-mono-tabular text-slate-900 dark:text-white">CBT-2026 / C001</strong>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                  <span className="text-slate-500">Exam / Paper</span>
                  <strong className="text-right text-slate-900 dark:text-white">{activeTest.examTag}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Language</span>
                  <strong className="text-slate-900 dark:text-white">{isHi ? 'हिंदी (Hindi)' : 'English'}</strong>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* AUTHENTIC TCS iON SECTION-WISE EXAM SUMMARY & SUBMIT CONFIRMATION MODAL */}
        {showSubmitConfirm && (() => {
          const sectionRows = computeSectionWiseCbtSummary({
            test: activeTest,
            visitedIds: visitedRecord,
            answers,
            markedReview: markedRecord,
          });
          return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
            <div
              data-testid="tcs-submit-summary-modal"
              className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-amber-600">
                  <AlertTriangle className="h-5 w-5" />
                  <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                    {isHi ? 'परीक्षा सारांश व अंतिम सबमिशन (Exam Summary)' : 'TCS iON Exam Summary — Confirm Submission'}
                  </h3>
                </div>
                <span className="font-mono-tabular text-xs font-bold text-[#007DA8] dark:text-[#01E8FC]">
                  {isHi ? 'शेष समय: ' : 'Time Left: '}{formatTimer(remainingSec)}
                </span>
              </div>

              {/* Authentic Section-Wise Summary Table */}
              <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    <tr>
                      <th className="px-3 py-2">{isHi ? 'सेक्शन (Section)' : 'Section Name'}</th>
                      <th className="px-2 py-2 text-center">Qs</th>
                      <th className="px-2 py-2 text-center text-emerald-700 dark:text-emerald-400">{isHi ? 'उत्तरित' : 'Ans'}</th>
                      <th className="px-2 py-2 text-center text-rose-700 dark:text-rose-400">{isHi ? 'अनुत्तरित' : 'Not Ans'}</th>
                      <th className="px-2 py-2 text-center text-purple-700 dark:text-purple-400">{isHi ? 'समीक्षा' : 'Marked'}</th>
                      <th className="px-2 py-2 text-center text-purple-700 dark:text-purple-300">{isHi ? 'उत्तर+समीक्षा' : 'Ans+Mark'}</th>
                      <th className="px-2 py-2 text-center text-slate-500">{isHi ? 'नहीं देखा' : 'Not Visited'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {sectionRows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 font-semibold text-slate-900 dark:text-white">
                          {isHi ? row.sectionNameHi : row.sectionNameEn}
                        </td>
                        <td className="font-mono-tabular px-2 py-2 text-center font-bold">{row.total}</td>
                        <td className="font-mono-tabular px-2 py-2 text-center font-bold text-emerald-600">{row.answered}</td>
                        <td className="font-mono-tabular px-2 py-2 text-center font-bold text-rose-600">{row.notAnswered}</td>
                        <td className="font-mono-tabular px-2 py-2 text-center font-bold text-purple-600">{row.markedReview}</td>
                        <td className="font-mono-tabular px-2 py-2 text-center font-bold text-purple-500">{row.answeredMarked}</td>
                        <td className="font-mono-tabular px-2 py-2 text-center font-semibold text-slate-500">{row.notVisited}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSubmitConfirm(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {isHi ? 'नहीं, परीक्षा जारी रखें' : 'No, Resume Exam'}
                </button>
                <button
                  type="button"
                  data-testid="cbt-confirm-submit-btn"
                  onClick={handleFinalSubmit}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  {isHi ? 'हाँ, फाइनल सबमिट करें' : 'Yes, Final Submit'}
                </button>
              </div>
            </div>
          </div>
          );
        })()}
        {/* EXIT / ACCIDENTAL BACK CONFIRMATION MODAL (3 Clear Choices: Resume / Submit Test / Exit & Reset) */}
        {showExitConfirm && (
          <div
            role="dialog"
            aria-modal="true"
            data-testid="cbt-exit-modal"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          >
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                <LogOut className="h-5 w-5" />
                <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                  {isHi ? 'क्या आप मॉक टेस्ट से बाहर निकलना चाहते हैं?' : 'Leave Active Mock Test?'}
                </h3>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {isHi
                  ? 'अभी बाहर निकलने पर आपका यह प्रयास रीसेट हो जाएगा और अगली बार टेस्ट प्रश्न 1 से नया शुरू होगा। स्कोरकार्ड देखने के लिए "Submit Test" चुनें।'
                  : 'Exiting now resets this attempt completely so the next open starts fresh from Question 1. Choose "Submit Test" to save your scorecard instead.'}
              </p>
              <div className="mt-4 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  data-testid="cbt-resume-from-exit-btn"
                  onClick={() => {
                    lastActivityAtRef.current = Date.now();
                    setShowExitConfirm(false);
                  }}
                  className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {isHi ? 'परीक्षा जारी रखें' : 'Resume Test'}
                </button>
                <button
                  type="button"
                  data-testid="cbt-submit-from-exit-btn"
                  onClick={() => {
                    setShowExitConfirm(false);
                    setShowSubmitConfirm(true);
                  }}
                  className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  {isHi ? 'Submit Test करें' : 'Submit Test'}
                </button>
                <button
                  type="button"
                  data-testid="cbt-confirm-exit-btn"
                  onClick={handleExitToList}
                  className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-rose-700 cursor-pointer"
                >
                  {isHi ? 'हाँ, बाहर निकलें' : 'Yes, Exit Test'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 5-MINUTE INACTIVITY AUTO-PAUSE MODAL (Freezes Timer Automatically Until Resumed) */}
        {isPausedByInactivity && (
          <div
            role="dialog"
            aria-modal="true"
            data-testid="cbt-inactivity-pause-modal"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          >
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2.5 text-[#007DA8] dark:text-[#01E8FC]">
                <PauseCircle className="h-6 w-6 shrink-0" />
                <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                  {isHi ? '5 मिनट की निष्क्रियता के कारण टेस्ट रुका हुआ है' : 'Test Paused Due to 5 Minutes of Inactivity'}
                </h3>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {isHi
                  ? `आपका समय सुरक्षित है — टाइमर ${formatTimer(remainingSec)} पर रोक दिया गया है। आगे जारी रखने के लिए "Resume Test" दबाएँ।`
                  : `Your exam clock has been automatically paused at ${formatTimer(remainingSec)} so you don't lose time. Click "Resume Test" whenever you are ready.`}
              </p>
              <div className="mt-4 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsPausedByInactivity(false);
                    setShowExitConfirm(true);
                  }}
                  className="rounded-xl border border-rose-300 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  {isHi ? 'बाहर निकलें' : 'Exit Test'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPausedByInactivity(false);
                    setShowSubmitConfirm(true);
                  }}
                  className="rounded-xl border border-emerald-500/40 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer"
                >
                  {isHi ? 'Submit Test' : 'Submit Test'}
                </button>
                <button
                  type="button"
                  data-testid="cbt-resume-inactivity-btn"
                  onClick={() => {
                    lastActivityAtRef.current = Date.now();
                    setIsPausedByInactivity(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#007DA8] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#006285] cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{isHi ? 'टेस्ट जारी रखें' : 'Resume Test'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== STAGE 4: SCORECARD & BILINGUAL SOLUTION REVIEW ====================
  if (stage === 'result' && activeTest && scoreReport) {
    const isHi = cbtLang === 'hi';
    const marksPerQ = activeTest.marksPerQuestion || 1;
    const effectiveNeg = runMode === 'quiz' ? 0 : negativeMarking;

    const sectionStats = (activeTest.sections || []).map((sec) => {
      const slice = activeTest.questions.slice(sec.startIndex, sec.endIndex + 1);
      let secCorrect = 0;
      let secWrong = 0;
      let secUnattempted = 0;
      for (const item of slice) {
        const picked = answers[item.id];
        if (picked === undefined) secUnattempted += 1;
        else if (picked === item.correctIndex) secCorrect += 1;
        else secWrong += 1;
      }
      const secScore = Number((secCorrect * marksPerQ - secWrong * effectiveNeg).toFixed(2));
      const secMax = Number((slice.length * marksPerQ).toFixed(2));
      const secAcc = secCorrect + secWrong > 0 ? Math.round((secCorrect / (secCorrect + secWrong)) * 100) : 0;
      return {
        ...sec,
        total: slice.length,
        correct: secCorrect,
        wrong: secWrong,
        unattempted: secUnattempted,
        score: secScore,
        max: secMax,
        accuracyPct: secAcc,
      };
    });

    const filteredReview = activeTest.questions
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => {
        const picked = answers[item.id];
        if (analysisFilter === 'correct') return picked !== undefined && picked === item.correctIndex;
        if (analysisFilter === 'wrong') return picked !== undefined && picked !== item.correctIndex;
        if (analysisFilter === 'unattempted') return picked === undefined;
        return true;
      });

    const isInlineOrDynamicTest =
      Boolean(inlineMockTest) ||
      activeTest.slug.startsWith('class-note-') ||
      activeTest.slug.startsWith('chapter-quiz-') ||
      activeTest.slug.startsWith('practice-');

    const handleScorecardExport = (targetLang: 'hi' | 'bilingual', mode: 'download' | 'print') => {
      if (!isInlineOrDynamicTest) {
        const url = `/api/public/current-affairs/mock-test/export.html?slug=${encodeURIComponent(activeTest.slug)}&lang=${targetLang}`;
        if (mode === 'print') {
          void printExportUrl(url);
        } else {
          const a = document.createElement('a');
          a.href = url;
          a.download = `mock-test-${activeTest.slug}-${targetLang}.html`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }
        return;
      }
      const html = buildStandaloneMockTestHtml({
        title: targetLang === 'hi' ? activeTest.titleHi || activeTest.titleEn : activeTest.titleEn || activeTest.titleHi,
        dateLabel: new Date().toISOString().slice(0, 10),
        langMode: targetLang,
        questions: activeTest.questions,
        subtitleNote: `${activeTest.category || 'Exam Prep'} · Score: ${scoreReport.netScore}/${scoreReport.maxMarks} (${scoreReport.accuracyPct}% Accuracy)`,
      });
      if (mode === 'print') {
        printHtmlString(html);
      } else {
        downloadHtmlString(html, `mock-test-${activeTest.slug}-${targetLang}.html`);
      }
    };

    return (
      <div data-testid="cbt-result-screen" className="space-y-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="rounded-md bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                {runMode === 'quiz'
                  ? isHi
                    ? 'Quiz Mode सारांश व Step-by-Step विश्लेषण'
                    : 'Quiz Mode Summary & Step-by-Step Analysis'
                  : isHi
                    ? 'CBT Scorecard एवं संपूर्ण विश्लेषण'
                    : 'CBT Scorecard & Detailed Analysis'}
              </span>
              <h2 className="mt-1.5 font-display text-xl font-extrabold text-slate-900 dark:text-white">
                {isHi ? activeTest.titleHi : activeTest.titleEn}
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="scorecard-download-hi-a4"
                onClick={() => handleScorecardExport('hi', 'download')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-300 bg-cyan-50 px-3 py-2 text-xs font-bold text-[#007DA8] hover:bg-cyan-100 dark:border-cyan-800 dark:bg-cyan-950/40 dark:text-[#01E8FC] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Hindi Only A4</span>
              </button>
              <button
                type="button"
                data-testid="scorecard-download-bilingual-a4"
                onClick={() => handleScorecardExport('bilingual', 'download')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Bilingual A4</span>
              </button>
              <button
                type="button"
                data-testid="scorecard-print-a4"
                onClick={() => handleScorecardExport(isHi ? 'hi' : 'bilingual', 'print')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print A4</span>
              </button>
              <button
                type="button"
                onClick={() => launchInstantQuiz(activeTest)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600/30 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5" />
                <span>{isHi ? 'Quiz Mode अभ्यास' : 'Practice in Quiz Mode'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunMode('mock');
                  setStage('setup');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#007DA8] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#006285] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{isHi ? 'पुनः Mock Test दें' : 'Retake Mock Test'}</span>
              </button>
              <button
                type="button"
                onClick={handleExitToList}
                className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {onCloseInline
                  ? isHi
                    ? 'वापस जाएँ'
                    : 'Go Back'
                  : isHi
                    ? 'सभी Mock Tests'
                    : 'All Mock Tests'}
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl border border-cyan-200 bg-cyan-50/70 p-3 dark:border-cyan-900 dark:bg-cyan-950/40">
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">{isHi ? 'कुल स्कोर' : 'Total Score'}</p>
              <p className="font-mono-tabular mt-0.5 text-xl font-extrabold text-[#007DA8] dark:text-[#01E8FC]">
                {scoreReport.netScore} / {scoreReport.maxMarks}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">{isHi ? 'सही' : 'Correct'}</p>
              <p className="font-mono-tabular mt-0.5 text-xl font-extrabold text-emerald-700 dark:text-emerald-400">
                {scoreReport.correct}
              </p>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 dark:border-rose-900 dark:bg-rose-950/30">
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">{isHi ? 'गलत' : 'Wrong'}</p>
              <p className="font-mono-tabular mt-0.5 text-xl font-extrabold text-rose-700 dark:text-rose-400">
                {scoreReport.wrong}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">{isHi ? 'छोड़े गए' : 'Unattempted'}</p>
              <p className="font-mono-tabular mt-0.5 text-xl font-extrabold text-slate-700 dark:text-slate-200">
                {scoreReport.unattempted}
              </p>
            </div>
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-900 dark:bg-indigo-950/30">
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">{isHi ? 'सटीकता' : 'Accuracy'}</p>
              <p className="font-mono-tabular mt-0.5 text-xl font-extrabold text-indigo-700 dark:text-indigo-400">
                {scoreReport.accuracyPct}%
              </p>
            </div>
          </div>

          {/* Section-Wise Breakdown Table (When Sections Exist) */}
          {sectionStats.length > 0 && (
            <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full border-collapse text-left text-[11px] sm:text-xs">
                <thead className="bg-slate-50 text-slate-600 dark:bg-slate-950 dark:text-slate-300">
                  <tr>
                    <th className="px-2 py-2 font-bold sm:px-3">{isHi ? 'Section' : 'Section'}</th>
                    <th className="px-1.5 py-2 font-bold sm:px-3">{isHi ? 'सही' : 'Correct'}</th>
                    <th className="px-1.5 py-2 font-bold sm:px-3">{isHi ? 'गलत' : 'Wrong'}</th>
                    <th className="px-1.5 py-2 font-bold sm:px-3">{isHi ? 'छोड़े' : 'Skip'}</th>
                    <th className="px-1.5 py-2 font-bold sm:px-3">{isHi ? 'Score' : 'Score'}</th>
                    <th className="px-1.5 py-2 font-bold sm:px-3">{isHi ? 'Acc.' : 'Accuracy'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sectionStats.map((sec, idx) => (
                    <tr key={`${sec.nameEn}-${idx}`} className="bg-white dark:bg-slate-900">
                      <td className="px-2 py-2 font-bold text-slate-900 dark:text-white sm:px-3">
                        {isHi ? sec.nameHi : sec.nameEn}
                      </td>
                      <td className="font-mono-tabular whitespace-nowrap px-1.5 py-2 font-bold text-emerald-700 dark:text-emerald-400 sm:px-3">
                        {sec.correct}
                      </td>
                      <td className="font-mono-tabular whitespace-nowrap px-1.5 py-2 font-bold text-rose-700 dark:text-rose-400 sm:px-3">
                        {sec.wrong}
                      </td>
                      <td className="font-mono-tabular whitespace-nowrap px-1.5 py-2 text-slate-600 dark:text-slate-400 sm:px-3">
                        {sec.unattempted}
                      </td>
                      <td className="font-mono-tabular whitespace-nowrap px-1.5 py-2 font-extrabold text-[#007DA8] dark:text-[#01E8FC] sm:px-3">
                        {sec.score}/{sec.max}
                      </td>
                      <td className="font-mono-tabular whitespace-nowrap px-1.5 py-2 font-bold text-indigo-700 dark:text-indigo-400 sm:px-3">
                        {sec.accuracyPct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Analysis Filter Bar: All / Correct / Wrong / Unattempted */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all' as const, labelHi: `सभी (${activeTest.questions.length})`, labelEn: `All (${activeTest.questions.length})` },
                  { id: 'correct' as const, labelHi: `सही (${scoreReport.correct})`, labelEn: `Correct (${scoreReport.correct})` },
                  { id: 'wrong' as const, labelHi: `गलत (${scoreReport.wrong})`, labelEn: `Wrong (${scoreReport.wrong})` },
                  { id: 'unattempted' as const, labelHi: `छोड़े गए (${scoreReport.unattempted})`, labelEn: `Unattempted (${scoreReport.unattempted})` },
                ]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`analysis-filter-${tab.id}`}
                  onClick={() => setAnalysisFilter(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    analysisFilter === tab.id
                      ? 'bg-[#007DA8] text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {isHi ? tab.labelHi : tab.labelEn}
                </button>
              ))}
            </div>
            <select
              aria-label="Analysis language"
              value={cbtLang}
              onChange={(e) => setCbtLang(e.target.value === 'hi' ? 'hi' : 'en')}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="hi">हिंदी</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>

        {/* Detailed Question-by-Question Review with LaTeX, Figures, Step-by-Step Solutions & Shortcut Tips */}
        <div className="space-y-3">
          {filteredReview.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-900">
              {isHi ? 'इस फ़िल्टर में कोई प्रश्न नहीं है।' : 'No questions match this filter.'}
            </div>
          ) : (
            filteredReview.map(({ item, idx }) => {
              const picked = answers[item.id];
              const isCorrect = picked === item.correctIndex;
              const opts = isHi ? item.optionsHi : item.optionsEn;
              const steps = (isHi ? item.solutionStepsHi : item.solutionStepsEn) || item.solutionStepsEn || item.solutionStepsHi || [];
              const shortcut = isHi ? item.shortcutTipHi || item.shortcutTipEn : item.shortcutTipEn || item.shortcutTipHi;
              const reviewPyqTag = formatPyqDisplayTag(item, { examTag: activeTest.examTag });
              const cleanReviewStem = extractAndStripInlinePyqTag(
                isHi ? item.questionHi || item.questionEn : item.questionEn || item.questionHi
              ).cleanedText;

              return (
                <div
                  key={item.id}
                  data-testid={`analysis-question-${idx + 1}`}
                  className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      {reviewPyqTag.hasTag && (
                        <div>
                          {reviewPyqTag.sourceUrl ? (
                            <a
                              href={reviewPyqTag.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex max-w-full items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            >
                              <span className="font-mono-tabular font-extrabold text-[#007DA8] dark:text-[#01E8FC]">PYQ</span>
                              <span className="truncate">{reviewPyqTag.displayText}</span>
                              <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                            </a>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              <span className="font-mono-tabular font-extrabold text-[#007DA8] dark:text-[#01E8FC]">PYQ</span>
                              <span>{reviewPyqTag.displayText}</span>
                            </span>
                          )}
                        </div>
                      )}
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        <span className="font-mono-tabular mr-2 text-[#007DA8] dark:text-[#01E8FC]">Q{idx + 1}.</span>
                        <MathRichText text={cleanReviewStem} />
                      </div>
                    </div>
                    {picked === undefined ? (
                      <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {isHi ? 'छोड़ा' : 'Skipped'}
                      </span>
                    ) : isCorrect ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                    ) : (
                      <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
                    )}
                  </div>

                  <QuestionFigureRenderer question={item} isHi={isHi} />

                  <div className="mt-2.5 grid gap-1.5 text-xs sm:grid-cols-2">
                    {opts.map((opt, oIdx) => {
                      const correctOpt = oIdx === item.correctIndex;
                      const wrongPick = picked === oIdx && !correctOpt;
                      return (
                        <div
                          key={oIdx}
                          className={`rounded-lg border px-3 py-2 font-semibold ${
                            correctOpt
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : wrongPick
                                ? 'border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                : 'border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-400'
                          }`}
                        >
                          <span className="mr-1 font-extrabold">{String.fromCharCode(65 + oIdx)}.</span>
                          <MathRichText text={opt} />
                        </div>
                      );
                    })}
                  </div>

                  {steps.length > 0 && (
                    <div className="mt-3 rounded-xl border border-cyan-100 bg-cyan-50/40 p-3 dark:border-cyan-900/50 dark:bg-cyan-950/20">
                      <p className="mb-1 text-[11px] font-extrabold uppercase tracking-wider text-[#007DA8] dark:text-[#01E8FC]">
                        {isHi ? 'स्टेप-बाय-स्टेप हल (Solution Steps)' : 'Step-by-Step Solution'}
                      </p>
                      <ol className="space-y-1 text-xs leading-relaxed text-slate-800 dark:text-slate-200 list-decimal pl-4">
                        {steps.map((step, sIdx) => (
                          <li key={sIdx}>
                            <MathRichText text={step} />
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {(item.explanationHi || item.explanationEn) && (
                    <div className="mt-2.5 rounded-lg bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                      <strong>{isHi ? 'व्याख्या: ' : 'Explanation: '}</strong>
                      <MathRichText
                        text={isHi ? item.explanationHi || item.explanationEn : item.explanationEn || item.explanationHi}
                      />
                    </div>
                  )}

                  {shortcut && (
                    <div className="mt-2 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 p-2.5 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200">
                      <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                      <div>
                        <strong className="mr-1">{isHi ? 'शॉर्टकट ट्रिक:' : 'Shortcut Tip:'}</strong>
                        <MathRichText text={shortcut} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  return null;
};
