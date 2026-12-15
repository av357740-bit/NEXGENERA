import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Award,
  Bookmark,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  FileCheck2,
  FileText,
  GraduationCap,
  History,
  Layers,
  Pause,
  Play,
  PlayCircle,
  Search,
  Share2,
  Sparkles,
  Wrench,
  Youtube,
} from 'lucide-react';
import type { AiHubModel, CurrentAffairPost, DynamicModule, ExplainerVideo, JobPost } from '../../shared/types';
import { formatSafeDate, getDeadlineInfo } from '../../shared/utils';
import { BRAND_NAME, BRAND_TAGLINE_EN, BRAND_TAGLINE_HI } from '../../shared/version';
import {
  EXPANDED_DEPARTMENT_CATALOG,
  isJobNewWithin48Hours,
} from '../../shared/v30Rules';
import { MicroDateCaption } from '../components/MicroDateCaption';
import { RelatedReadingWidget } from '../components/RelatedReadingWidget';
import { TeamSectionStrip } from '../components/TeamSectionStrip';
import { isHindiLike, useApp, type Language } from '../context/AppContext';
import { fetchPublicJson } from '../lib/api';
import {
  getSessionVisitSeed,
  pickNonRepeatingRelated,
  rotateList,
  type RelatedReadingItem,
} from '../lib/relatedReading';
import { CyberSchematicVisual } from '../components/CyberSchematicVisual';
import { readRecentlyViewed } from '../utils/recentlyViewed';
import { applyRouteSeo } from '../utils/seo';

const EXAM_TRACK_LAUNCHERS = [
  { labelEn: 'SSC Exams', labelHi: 'SSC परीक्षाएँ', href: '/jobs?department=ssc' },
  { labelEn: 'Railway RRB', labelHi: 'रेलवे RRB', href: '/jobs?department=railway' },
  { labelEn: 'Banking', labelHi: 'बैंकिंग', href: '/jobs?department=banking' },
  { labelEn: 'UPSC / PCS', labelHi: 'UPSC / State PCS', href: '/jobs?department=upsc' },
  { labelEn: 'Police & Defence', labelHi: 'पुलिस व डिफेंस', href: '/jobs?department=police' },
  { labelEn: 'Teaching', labelHi: 'शिक्षक भर्ती', href: '/jobs?department=teaching' },
  { labelEn: 'Technical / ITI', labelHi: 'टेक्निकल / ITI', href: '/jobs?sector=technical' },
  { labelEn: 'Free AI Hub', labelHi: 'फ्री AI हब', href: '/ai-hub' },
];

const POPULAR_SEARCH_TAGS = [
  { label: 'RRB NTPC', href: '/search?q=RRB+NTPC' },
  { label: 'SSC CGL', href: '/search?q=SSC+CGL' },
  { label: 'Bihar Police', href: '/search?q=Bihar+Police' },
  { label: 'Admit Card', href: '/jobs?type=admit_card' },
  { label: 'Sarkari Result', href: '/jobs?type=result' },
  { label: 'Free AI Models', href: '/ai-hub?tab=models' },
  { label: 'Daily CA', href: '/current-affairs' },
  { label: 'Apprenticeship', href: '/jobs?sector=apprenticeship' },
];

const PORTAL_HOME_FAQS = [
  {
    qEn: 'Is NextGenEra AI Cyber completely free and offline-ready?',
    qHi: 'क्या NextGenEra AI Cyber पोर्टल 100% फ्री है और ऑफ़लाइन भी चलता है?',
    aEn: 'Yes! Every Govt/Private/Technical job alert, Admit Card, Result, Daily Current Affairs digest, NCERT Exam Prep chapter, CBT Mock Test, and Free AI Hub guide is 100% free with zero login required. Install the PWA to read saved pages offline.',
    aHi: 'हाँ! यहाँ हर सरकारी/प्राइवेट/टेक्निकल भर्ती, एडमिट कार्ड, रिज़ल्ट, डेली करंट अफेयर्स, NCERT नोट्स, CBT मॉक टेस्ट और Free AI Hub पूरी तरह 100% निःशुल्क है। इसे PWA ऐप की तरह इंस्टॉल करके ऑफ़लाइन भी पढ़ सकते हैं।',
  },
  {
    qEn: 'How are Government Jobs, Admit Cards & Official Links verified?',
    qHi: 'सरकारी नौकरी, एडमिट कार्ड और आधिकारिक लिंक कैसे सत्यापित किए जाते हैं?',
    aEn: 'Every job post is checked against official government portals (.gov.in / .nic.in / board notices) and displays transparent Important Dates, Fee Summary, Eligibility, and direct official links clearly.',
    aHi: 'हर भर्ती को सीधे आधिकारिक सरकारी वेबसाइट (.gov.in / .nic.in / भर्ती बोर्ड नोटिस) से सत्यापित किया जाता है और Important Dates, शुल्क, योग्यता व डायरेक्ट ऑफिशियल लिंक साफ रूप में दिखाए जाते हैं।',
  },
  {
    qEn: 'What can I learn inside the new Free AI Hub?',
    qHi: 'नए Free AI Hub में मैं क्या-क्या फ्री में सीख सकता हूँ?',
    aEn: 'You get 42+ verified Indian & Global free AI models (Sarvam AI, Krutrim, BharatGen, Gemini, Claude, ChatGPT, DeepSeek), a 10-subject 520+ topic roadmap, and step-by-step zero-cost Playbooks for websites, apps, MCP connectors, and exam prep.',
    aHi: 'इसमें 42+ भारतीय व ग्लोबल फ्री AI मॉडल्स (Sarvam AI, Krutrim, BharatGen, Gemini, Claude, ChatGPT), 10 विषयों के 520+ प्रैक्टिकल टॉपिक्स और वेबसाइट/ऐप/MCP/एग्ज़ाम प्रेप के लिए फ्री प्लेबुक्स मिलते हैं।',
  },
  {
    qEn: 'Does my screen jump when new updates are published in the background?',
    qHi: 'क्या बैकग्राउंड में नया अपडेट आने पर मेरी स्क्रीन ऊपर स्क्रॉल हो जाएगी?',
    aEn: 'No. NextGenEra uses Silent Background Sync so your reading scroll position stays completely stable; a subtle optional Refresh chip appears only when fresh updates are ready.',
    aHi: 'नहीं। NextGenEra साइलेंट बैकग्राउंड सिंक का उपयोग करता है, जिससे पढ़ते समय आपकी स्क्रीन या स्क्रॉल कभी नहीं हिलता — नया अपडेट आने पर केवल एक छोटा Refresh चिप दिखता है।',
  },
];

interface HomeExamSubject {
  slug: string;
  nameEn: string;
  nameHi: string;
  descriptionEn?: string;
  descriptionHi?: string;
  accentColor?: string;
}

interface HomeFullLengthMock {
  id: string;
  slug: string;
  titleEn: string;
  titleHi: string;
  targetExamName: string;
  questionCount: number;
  durationMinutes: number;
  negativeMarking: number;
  updatedAt?: string;
}

interface HomeClassNote {
  id: string;
  slug: string;
  subjectSlug: string;
  titleEn: string;
  titleHi: string;
  teacherName?: string;
  classNumber?: string;
  classDate?: string;
  updatedAt?: string;
}

interface HomePayload {
  brand: { name: string; taglineEn: string; taglineHi: string; version: string };
  counts: {
    jobs: number;
    latestJobs: number;
    admitCards: number;
    results: number;
    answerKeys: number;
    syllabus?: number;
    privateJobs?: number;
    technicalJobs?: number;
    apprenticeships?: number;
    currentAffairs: number;
    examSubjects?: number;
    fullLengthMocks?: number;
    classNotes?: number;
    videos: number;
    modules: number;
  };
  urgentJobs: JobPost[];
  latestJobs: JobPost[];
  newRecruitments?: JobPost[];
  upcomingRecruitments?: JobPost[];
  admitCards: JobPost[];
  results: JobPost[];
  privateJobs?: JobPost[];
  technicalJobs?: JobPost[];
  apprenticeships?: JobPost[];
  featuredJobs: JobPost[];
  todayCurrentAffairs: CurrentAffairPost[];
  examSubjects?: HomeExamSubject[];
  fullLengthMocks?: HomeFullLengthMock[];
  classNotes?: HomeClassNote[];
  latestVideos: ExplainerVideo[];
  modules: Array<DynamicModule & { entryCount: number }>;
  aiHubStats?: {
    totalModels: number;
    indianModels: number;
    globalModels: number;
    totalSubjects: number;
    totalTopics: number;
    readyTopics: number;
  };
  aiModelOfDay?: AiHubModel | null;
  /** Server-provided ISO timestamp of the freshest item per dashboard category */
  lastUpdatedByCategory?: {
    latestJobs?: string | null;
    admitCards?: string | null;
    results?: string | null;
    currentAffairs?: string | null;
    videos?: string | null;
    modules?: string | null;
  } | null;
}

const DAILY_PYQ_WARMUP_POOL = [
  {
    qHi: 'भारतीय संविधान के किस अनुच्छेद में "अस्पृश्यता का अंत" (Abolition of Untouchability) वर्णित है?',
    qEn: 'Which Article of the Indian Constitution abolishes Untouchability?',
    options: ['Article 15', 'Article 17', 'Article 19', 'Article 21'],
    correctIndex: 1,
    source: 'SSC CGL · Shift 1 (Official PYQ)',
    expHi: 'अनुच्छेद 17 (Article 17) के तहत अस्पृश्यता का पूर्ण रूप से अंत किया गया है।',
    expEn: 'Article 17 abolishes untouchability and forbids its practice in any form.',
  },
  {
    qHi: 'SI प्रणाली में विद्युत धारा (Electric Current) का मात्रक क्या है?',
    qEn: 'What is the SI unit of Electric Current?',
    options: ['Volt', 'Ohm', 'Ampere', 'Watt'],
    correctIndex: 2,
    source: 'RRB NTPC CBT-1 (Official PYQ)',
    expHi: 'विद्युत धारा का SI मात्रक एम्पियर (Ampere) है, जिसे A से दर्शाया जाता है।',
    expEn: 'Ampere (A) is the base SI unit of electric current.',
  },
  {
    qHi: 'भारत में "योजना आयोग" के स्थान पर नीति आयोग (NITI Aayog) की स्थापना कब हुई?',
    qEn: 'When was NITI Aayog established to replace the Planning Commission of India?',
    options: ['1 जनवरी 2014', '1 जनवरी 2015', '15 अगस्त 2015', '26 जनवरी 2016'],
    correctIndex: 1,
    source: 'Bihar Police / SSC CHSL (Official PYQ)',
    expHi: 'नीति आयोग की स्थापना 1 जनवरी 2015 को हुई थी, इसके अध्यक्ष भारत के प्रधानमंत्री होते हैं।',
    expEn: 'NITI Aayog was formed on 1 January 2015 with the Prime Minister as its Chairperson.',
  },
];

function computeDailyStudyStreak(): number {
  if (typeof window === 'undefined') return 1;
  try {
    const today = new Date().toISOString().slice(0, 10);
    const raw = localStorage.getItem('nx_study_streak_v3');
    const parsed = raw ? (JSON.parse(raw) as { lastDate?: string; days?: number }) : {};
    if (parsed.lastDate === today) return Math.max(1, parsed.days || 1);
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    const nextDays = parsed.lastDate === yesterday ? (parsed.days || 1) + 1 : 1;
    localStorage.setItem('nx_study_streak_v3', JSON.stringify({ lastDate: today, days: nextDays }));
    return nextDays;
  } catch {
    return 1;
  }
}

type SectorTabId = 'govt' | 'private' | 'technical' | 'apprenticeship' | 'admit_result';

function formatLastUpdated(iso: string | null | undefined, lang: Language): string {
  const isHi = isHindiLike(lang);
  if (!iso) return isHi ? 'अभी अपडेट करें' : 'Not updated yet';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return isHi ? 'अभी अपडेट करें' : 'Not updated yet';
  const diffMin = Math.floor((Date.now() - ms) / 60000);
  if (diffMin < 1) return isHi ? 'अभी अपडेट' : 'Updated just now';
  if (diffMin < 60) return isHi ? `${diffMin} मिनट पहले` : `Updated ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return isHi ? `${diffHr} घंटे पहले` : `Updated ${diffHr}h ago`;
  const d = new Date(ms);
  const day = d.getDate();
  const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthsHi = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
  return isHi ? `${day} ${monthsHi[d.getMonth()]}` : `${day} ${monthsEn[d.getMonth()]}`;
}

export const HomePage: React.FC = () => {
  const { navigate, lang, setSearchOpen, bookmarks, isBookmarked, toggleBookmark, shareItem, liveDataVersion } = useApp();
  const [data, setData] = useState<HomePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tickerPaused, setTickerPaused] = useState(false);
  const [tickerHold, setTickerHold] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [sectorTab, setSectorTab] = useState<SectorTabId>('govt');
  const [pyqChoice, setPyqChoice] = useState<number | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const recentlyViewed = useMemo(() => readRecentlyViewed().slice(0, 4), []);
  const studyStreakDays = useMemo(() => computeDailyStudyStreak(), []);
  const dailyPyq = useMemo(() => {
    const dayIdx = Math.floor(Date.now() / 86_400_000) % DAILY_PYQ_WARMUP_POOL.length;
    return DAILY_PYQ_WARMUP_POOL[dayIdx];
  }, []);

  const isHi = isHindiLike(lang);
  const visitSeed = useMemo(() => getSessionVisitSeed(), []);

  useEffect(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    applyRouteSeo({
      title: 'NextGenEra AI Cyber — Verified Jobs, PYQ Mock Tests & Free AI Hub',
      description:
        'India’s 100% Free & Offline-Ready Portal for Govt/Private/Technical Jobs, Daily Current Affairs, Verified PYQ Mock Tests, and Free AI Hub (42+ AI Models & 520+ Topics).',
      canonicalPath: '/',
      keywords:
        'NextGenEra AI Cyber, Sarkari Naukri, Latest Govt Jobs India, Admit Card, Sarkari Result, Daily Current Affairs Hindi English, Free CBT Mock Test, Free AI Hub, Sarvam AI, Krutrim',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebSite',
            name: 'NextGenEra AI Cyber',
            url: `${origin}/`,
            potentialAction: {
              '@type': 'SearchAction',
              target: `${origin}/search?q={search_term_string}`,
              'query-input': 'required name=search_term_string',
            },
          },
          {
            '@type': 'FAQPage',
            mainEntity: PORTAL_HOME_FAQS.map((f) => ({
              '@type': 'Question',
              name: f.qEn,
              acceptedAnswer: { '@type': 'Answer', text: f.aEn },
            })),
          },
        ],
      },
    });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchPublicJson<HomePayload>('/api/public/home', controller.signal)
      .then((res) => {
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (err?.name !== 'AbortError' && !data) {
          setError(err instanceof Error ? err.message : 'Unable to load portal feed');
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [liveDataVersion]);

  const rotatedFeatured = useMemo(
    () => (data?.featuredJobs ? rotateList(data.featuredJobs, visitSeed) : []),
    [data?.featuredJobs, visitSeed]
  );

  const rotatedBriefs = useMemo(
    () => (data?.todayCurrentAffairs ? rotateList(data.todayCurrentAffairs, visitSeed) : []),
    [data?.todayCurrentAffairs, visitSeed]
  );

  const relatedStripItems = useMemo<RelatedReadingItem[]>(() => {
    if (!data) return [];
    const jobPool = [
      ...(data.latestJobs || []),
      ...(data.privateJobs || []),
      ...(data.technicalJobs || []),
      ...(data.apprenticeships || []),
      ...(data.admitCards || []),
      ...(data.results || []),
    ].map<RelatedReadingItem>((j) => ({
      slug: j.slug,
      href: `/jobs/${j.slug}`,
      titleEn: j.titleEn,
      titleHi: j.titleHi,
      category: j.sector === 'private' ? 'Private' : j.sector === 'technical' ? 'Technical' : j.sector === 'apprenticeship' ? 'Apprentice' : j.category || 'Govt Job',
      dateLabel: formatSafeDate(j.lastDate || j.updatedAt, lang),
    }));

    const caPool = (data.todayCurrentAffairs || []).map<RelatedReadingItem>((ca) => ({
      slug: ca.slug,
      href: `/current-affairs/${ca.slug}`,
      titleEn: ca.headlineEn,
      titleHi: ca.headlineHi,
      category: ca.category || 'Current Affairs',
      dateLabel: formatSafeDate(ca.date, lang),
    }));

    // Interleave Jobs & Current Affairs so the Dashboard discovery strip shows true portal-wide variety
    const mixed: RelatedReadingItem[] = [];
    const maxLen = Math.max(jobPool.length, caPool.length);
    for (let i = 0; i < maxLen; i += 1) {
      if (jobPool[i]) mixed.push(jobPool[i]);
      if (caPool[i]) mixed.push(caPool[i]);
    }

    return pickNonRepeatingRelated({
      candidates: mixed,
      currentSlug: `home-dashboard-${visitSeed}`,
      count: 4,
      slotKey: 'home-strip',
      markAsShown: false,
      extraExcludeSlugs: rotatedFeatured.slice(0, 2).map((j) => j.slug),
    });
  }, [data, lang, rotatedFeatured, visitSeed]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
        <div className="h-32 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
        <div className="grid gap-6 md:grid-cols-12">
          <div className="h-80 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70 md:col-span-7" />
          <div className="h-80 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70 md:col-span-5" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          {isHi ? 'डेटा लोड नहीं हो सका' : 'Unable to load latest feed'}
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-5 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
        >
          {isHi ? 'पुनः प्रयास करें' : 'Retry'}
        </button>
      </div>
    );
  }

  const leadJob = rotatedFeatured[0];
  const secondaryJobs = rotatedFeatured.slice(1, 5);
  const topVideo = data.latestVideos[0];
  const tickerItems = data.urgentJobs.length > 0 ? [...data.urgentJobs, ...data.urgentJobs] : [];

  const sectorTabs: Array<{
    id: SectorTabId;
    labelEn: string;
    labelHi: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    items: JobPost[];
  }> = [
    {
      id: 'govt',
      labelEn: 'Govt Latest',
      labelHi: 'Govt Latest',
      href: '/jobs?sector=govt',
      icon: Briefcase,
      items: rotateList(data.latestJobs || [], visitSeed).slice(0, 4),
    },
    {
      id: 'private',
      labelEn: 'Private Jobs',
      labelHi: 'Private Jobs',
      href: '/jobs?sector=private',
      icon: Building2,
      items: rotateList(data.privateJobs || [], visitSeed).slice(0, 4),
    },
    {
      id: 'technical',
      labelEn: 'Technical Jobs',
      labelHi: 'Technical Jobs',
      href: '/jobs?sector=technical',
      icon: Cpu,
      items: rotateList(data.technicalJobs || [], visitSeed).slice(0, 4),
    },
    {
      id: 'apprenticeship',
      labelEn: 'Apprenticeship',
      labelHi: 'Apprenticeship',
      href: '/jobs?sector=apprenticeship',
      icon: Wrench,
      items: rotateList(data.apprenticeships || [], visitSeed).slice(0, 4),
    },
    {
      id: 'admit_result',
      labelEn: 'Admit & Results',
      labelHi: 'Admit Card व Result',
      href: '/jobs?sector=govt',
      icon: FileCheck2,
      items: rotateList([...(data.admitCards || []), ...(data.results || [])], visitSeed).slice(0, 4),
    },
  ];

  const activeSectorConfig = sectorTabs.find((t) => t.id === sectorTab) || sectorTabs[0];
  const examSubjects = data.examSubjects || [];
  const fullLengthMocks = rotateList(data.fullLengthMocks || [], visitSeed).slice(0, 3);
  const classNotes = rotateList(data.classNotes || [], visitSeed).slice(0, 3);

  return (
    <div className="overflow-x-clip">
      {/* ==================== URGENT DEADLINES SMOOTH MARQUEE TICKER ==================== */}
      {data.urgentJobs.length > 0 && (
        <div className="border-b border-amber-200/80 bg-amber-50/90 dark:border-amber-900/50 dark:bg-amber-950/30">
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 sm:px-6">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 whitespace-nowrap shrink-0">
              <Clock className="h-3.5 w-3.5" />
              {isHi ? 'अंतिम तिथि निकट:' : 'Closing Soon:'}
            </span>

            <div
              className="marquee-container relative min-w-0 flex-1 overflow-hidden select-none"
              onTouchStart={() => setTickerHold(true)}
              onTouchEnd={() => setTickerHold(false)}
              onTouchCancel={() => setTickerHold(false)}
              onPointerDown={() => setTickerHold(true)}
              onPointerUp={() => setTickerHold(false)}
              onPointerCancel={() => setTickerHold(false)}
              onPointerLeave={() => setTickerHold(false)}
            >
              <div className={`marquee-track items-center gap-6 ${tickerPaused || tickerHold ? 'marquee-paused' : ''}`}>
                {tickerItems.map((job, idx) => {
                  const deadline = getDeadlineInfo(job.lastDate);
                  return (
                    <a
                      key={`${job.id}-${idx}`}
                      href={`/jobs/${job.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/jobs/${job.slug}`);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs text-slate-800 hover:text-blue-700 dark:text-slate-200 dark:hover:text-blue-300 whitespace-nowrap shrink-0"
                    >
                      <span className="font-semibold">
                        {lang === 'hi' ? job.titleHi : job.titleEn}
                      </span>
                      <span className="font-mono-tabular font-semibold text-red-700 dark:text-red-400">
                        ({isHi ? deadline.labelHi : deadline.labelEn})
                      </span>
                      <span aria-hidden="true" className="ml-3 text-amber-400 dark:text-amber-700">
                        •
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setTickerPaused((p) => !p)}
              aria-label={tickerPaused ? 'Resume urgent deadlines ticker' : 'Pause urgent deadlines ticker'}
              title={tickerPaused ? (isHi ? 'चलाएँ' : 'Resume') : isHi ? 'रोकें (या छूकर रोकें)' : 'Pause (or touch & hold)'}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-amber-300/80 bg-white/70 text-amber-900 hover:bg-white dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200 cursor-pointer"
            >
              {tickerPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-7xl px-3 py-3.5 sm:px-6 md:py-9">
        {/* ==================== EDITORIAL MASTHEAD HERO ==================== */}
        <section
          data-testid="dashboard-editorial-hero"
          className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="grid items-stretch lg:grid-cols-12">
            <div className="flex flex-col justify-between p-3.5 sm:p-7 lg:col-span-7">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#007DA8] sm:text-[11px] sm:tracking-[0.14em] dark:text-[#01E8FC]">
                  {lang === 'mix'
                    ? '100% Authentic Verified Portal · आसान Hindi-English भाषा · Offline Ready'
                    : lang === 'hi'
                      ? 'सत्यापित पब्लिक पोर्टल · 100% निःशुल्क · ऑफ़लाइन रेडी'
                      : 'Verified Public Information Hub · Bilingual Hindi & English · Offline Ready'}
                </p>
                <h1 className="brand-hero-flow mt-1.5 font-display text-xl font-extrabold tracking-tight sm:mt-2.5 sm:text-3xl md:text-4xl lg:text-[2.65rem] lg:leading-[1.08]">
                  {BRAND_NAME}
                </h1>
                <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:mt-3 sm:text-base">
                  {isHi ? BRAND_TAGLINE_HI : BRAND_TAGLINE_EN}
                </p>
              </div>

              <div className="mt-3.5 flex flex-wrap items-center gap-2 sm:mt-6 sm:gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate('/jobs')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#007DA8] px-3.5 text-xs font-bold text-white shadow-xs transition-transform hover:-translate-y-0.5 hover:bg-[#006285] sm:h-11 sm:gap-2 sm:px-5 sm:text-sm dark:bg-[#007DA8] dark:hover:bg-[#0297C9] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{isHi ? 'ताज़ा भर्तियाँ देखें' : 'Browse Latest Jobs'}</span>
                  <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/exam-prep?view=mock_test')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-800 transition-colors hover:border-[#007DA8] hover:text-[#007DA8] sm:h-11 sm:gap-2 sm:px-4 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#007DA8] sm:h-4 sm:w-4 dark:text-[#01E8FC]" />
                  <span>{isHi ? 'PYQ Mock Tests' : 'PYQ Mock Tests'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:h-11 sm:gap-2 sm:px-4 sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span>{isHi ? 'त्वरित खोज' : 'Instant Search'}</span>
                </button>
              </div>
            </div>

            <div className="relative min-h-[168px] overflow-hidden bg-[#020B1D] sm:min-h-[200px] lg:col-span-5 lg:min-h-[240px]">
              <CyberSchematicVisual
                variant="dashboard"
                dashboardHighlights={{
                  isHi,
                  liveJobsCount:
                    (data.latestJobs?.length || 0) +
                    (data.privateJobs?.length || 0) +
                    (data.technicalJobs?.length || 0),
                  latestJobTitle: leadJob ? (lang === 'hi' ? leadJob.titleHi : leadJob.titleEn) : undefined,
                  admitResultCount: (data.admitCards?.length || 0) + (data.results?.length || 0),
                  latestNoticeTitle:
                    data.admitCards?.[0]?.titleEn || data.results?.[0]?.titleEn || undefined,
                  yojanaTitle: data.modules?.[0]
                    ? isHi
                      ? data.modules[0].titleHi
                      : data.modules[0].titleEn
                    : undefined,
                  todayCaCount: data.todayCurrentAffairs?.length || 0,
                  latestCaTitle: rotatedBriefs[0]
                    ? lang === 'hi'
                      ? rotatedBriefs[0].headlineHi
                      : rotatedBriefs[0].headlineEn
                    : undefined,
                  subjectsCount: examSubjects.length || data.counts.examSubjects || 9,
                  mocksCount: data.counts.fullLengthMocks || fullLengthMocks.length || 0,
                }}
              />
            </div>
          </div>
        </section>

        {/* ==================== QUICK ACCESS DIRECTORY STRIP ==================== */}
        <section className="mt-4 grid grid-cols-2 gap-2 sm:mt-6 sm:gap-3 sm:grid-cols-3 md:grid-cols-6">
          {[
            {
              to: '/jobs?type=latest_job',
              icon: Briefcase,
              titleEn: 'Latest Jobs',
              titleHi: lang === 'mix' ? 'Latest Jobs' : 'ताज़ा नौकरियाँ',
              updatedAt: formatLastUpdated(data.lastUpdatedByCategory?.latestJobs, lang),
              accent: 'text-blue-700 dark:text-blue-400',
            },
            {
              to: '/jobs?type=admit_card',
              icon: FileCheck2,
              titleEn: 'Admit Cards',
              titleHi: 'Admit Cards',
              updatedAt: formatLastUpdated(data.lastUpdatedByCategory?.admitCards, lang),
              accent: 'text-emerald-700 dark:text-emerald-400',
            },
            {
              to: '/jobs?type=result',
              icon: CheckCircle2,
              titleEn: 'Results',
              titleHi: lang === 'mix' ? 'Results' : 'परीक्षा परिणाम',
              updatedAt: formatLastUpdated(data.lastUpdatedByCategory?.results, lang),
              accent: 'text-amber-700 dark:text-amber-400',
            },
            {
              to: '/current-affairs',
              icon: BookOpen,
              titleEn: 'Exam Prep Hub',
              titleHi: 'Exam Prep & CA',
              updatedAt: formatLastUpdated(data.lastUpdatedByCategory?.currentAffairs, lang),
              accent: 'text-teal-700 dark:text-teal-400',
            },
            {
              to: '/videos',
              icon: PlayCircle,
              titleEn: 'Explainers',
              titleHi: 'Explainer Videos',
              updatedAt: formatLastUpdated(data.lastUpdatedByCategory?.videos, lang),
              accent: 'text-violet-700 dark:text-violet-400',
            },
            ...(data.modules[0]
              ? [
                  {
                    to: `/m/${data.modules[0].key}`,
                    icon: Layers,
                    titleEn: data.modules[0].titleEn.split('&')[0].trim(),
                    titleHi: data.modules[0].titleHi.split('व')[0].trim(),
                    updatedAt: formatLastUpdated(data.lastUpdatedByCategory?.modules, lang),
                    accent: 'text-indigo-700 dark:text-indigo-400',
                  },
                ]
              : []),
          ].map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.to}
                href={item.to}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(item.to);
                }}
                className="group flex flex-col items-start rounded-xl border border-slate-200/90 bg-white p-2.5 text-left transition-colors hover:border-blue-300 sm:p-3.5 md:p-4 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
              >
                <div className="flex w-full items-center justify-between gap-1.5">
                  <Icon className={`h-4 w-4 shrink-0 sm:h-5 sm:w-5 ${item.accent}`} />
                  <span
                    data-testid="card-last-updated"
                    className="truncate font-mono-tabular text-[9.5px] font-semibold text-slate-500 sm:text-[10px] dark:text-slate-400"
                  >
                    {item.updatedAt}
                  </span>
                </div>
                <span className="mt-1.5 text-[11.5px] font-semibold text-slate-900 group-hover:text-blue-700 sm:mt-2.5 sm:text-xs md:text-sm dark:text-slate-100 dark:group-hover:text-blue-400">
                  {isHi ? item.titleHi : item.titleEn}
                </span>
              </a>
            );
          })}
        </section>

        {/* ==================== v3.0 ANIMATED FREE AI HUB SPOTLIGHT BANNER (PURE SVG/CSS — ZERO CODE BOXES!) ==================== */}
        <section
          data-testid="home-ai-hub-banner"
          className="relative mt-4 overflow-hidden rounded-2xl border border-[#007DA8]/30 bg-gradient-to-r from-[#00122E] via-[#042A4F] to-[#004A68] p-3.5 text-white shadow-md sm:mt-6 sm:p-5"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 320 140"
            className="pointer-events-none absolute -right-8 top-0 h-full w-64 opacity-35 sm:right-2 sm:opacity-50"
          >
            <circle
              cx="230"
              cy="70"
              r="52"
              fill="none"
              stroke="#01E8FC"
              strokeWidth="1.2"
              strokeDasharray="6 5"
              className="origin-[230px_70px] animate-[spin_22s_linear_infinite]"
            />
            <circle
              cx="230"
              cy="70"
              r="32"
              fill="none"
              stroke="#34D399"
              strokeWidth="1.3"
              strokeDasharray="8 4"
              className="origin-[230px_70px] animate-[spin_14s_linear_infinite_reverse]"
            />
            <circle cx="230" cy="70" r="10" fill="#01E8FC" opacity="0.9" />
            <circle cx="178" cy="70" r="4" fill="#FB923C" className="animate-pulse" />
            <circle cx="282" cy="70" r="4" fill="#A78BFA" className="animate-pulse" />
          </svg>

          <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-[#01E8FC] ring-1 ring-white/15">
                <Sparkles className="h-3 w-3" />
                <span>{isHi ? 'NEW · सब कुछ फ्री में AI से सीखें' : 'NEW · 100% FREE AI LEARNING HUB'}</span>
              </div>
              <h2 className="mt-1.5 font-display text-base font-extrabold leading-snug sm:text-xl">
                {isHi
                  ? `Free AI Hub — ${data.aiHubStats?.totalModels || 42}+ भारतीय व ग्लोबल AI मॉडल्स + ${data.aiHubStats?.totalTopics || 520}+ टॉपिक्स`
                  : `Free AI Hub — ${data.aiHubStats?.totalModels || 42}+ Indian & Global AI Models + ${data.aiHubStats?.totalTopics || 520}+ Free Topics`}
              </h2>
              <p className="mt-1 text-[11.5px] leading-relaxed text-slate-200 sm:text-xs">
                {data.aiModelOfDay
                  ? isHi
                    ? `आज का Featured AI: ${data.aiModelOfDay.name} (${data.aiModelOfDay.maker}) — ${data.aiModelOfDay.taglineHi}`
                    : `Featured AI of the Day: ${data.aiModelOfDay.name} (${data.aiModelOfDay.maker}) — ${data.aiModelOfDay.taglineEn}`
                  : isHi
                    ? 'Sarvam AI, Krutrim, BharatGen, Gemini, Claude व ChatGPT से फ्री में पढ़ाई, कोडिंग, MCP और रोज़गार स्किल्स सीखें।'
                    : 'Master Sarvam AI, Krutrim, BharatGen, Gemini, Claude & ChatGPT with 520+ free step-by-step topics.'}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/ai-hub')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#01E8FC] px-3.5 text-xs font-extrabold text-slate-950 transition-transform hover:-translate-y-0.5 sm:h-10 cursor-pointer"
              >
                <Cpu className="h-3.5 w-3.5" />
                <span>{isHi ? 'Free AI Hub खोलें' : 'Open Free AI Hub'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/ai-hub?tab=models')}
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-bold text-white hover:bg-white/20 sm:h-10 cursor-pointer"
              >
                <span>{`${data.aiHubStats?.totalModels || 50}+ Models`}</span>
              </button>
            </div>
          </div>
        </section>

        {/* ==================== v3.0 STUDENT UTILITY STRIP: DEPARTMENTS + DAILY PYQ + STREAK/OFFLINE ==================== */}
        <section className="mt-4 grid gap-3 sm:mt-6 lg:grid-cols-12">
          {/* Popular Pan-India Department Quick-Filters + 4-Sector Live Counts */}
          <div className="rounded-xl border border-slate-200/90 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:p-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xs font-extrabold uppercase tracking-wide text-slate-800 dark:text-slate-100 sm:text-sm">
                {isHi ? 'प्रमुख विभाग (Department) एक-क्लिक फ़िल्टर' : 'Quick Department & Sector Jump'}
              </h2>
              <div className="flex items-center gap-1.5 text-[10.5px] font-bold">
                <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  🔥 {studyStreakDays}d {isHi ? 'स्टडी स्ट्रीक' : 'Streak'}
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/saved')}
                  className="rounded-md bg-cyan-50 px-2 py-0.5 text-[#007DA8] hover:underline dark:bg-cyan-950/60 dark:text-[#01E8FC] cursor-pointer"
                >
                  🔖 {bookmarks.length} {isHi ? 'सेव्ड (Offline)' : 'Saved'}
                </button>
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {EXPANDED_DEPARTMENT_CATALOG.slice(0, 10).map((dept) => (
                <button
                  key={dept.key}
                  type="button"
                  onClick={() => navigate(`/jobs?department=${encodeURIComponent(dept.key)}`)}
                  className="h-7 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#007DA8] hover:bg-white hover:text-[#007DA8] dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:border-[#01E8FC] dark:hover:text-[#01E8FC] cursor-pointer"
                >
                  {isHi ? dept.labelHi : dept.labelEn}
                </button>
              ))}
            </div>

            {/* 4-Sector Live Counts + New/Upcoming Quick Buttons */}
            <div className="mt-3 grid grid-cols-2 gap-1.5 border-t border-slate-100 pt-2.5 text-[11px] dark:border-slate-800 sm:grid-cols-4">
              <button
                type="button"
                onClick={() => navigate('/jobs?type=new_recruitment')}
                className="flex items-center justify-between rounded-lg bg-emerald-50/70 px-2.5 py-1.5 font-bold text-emerald-900 hover:bg-emerald-100/70 dark:bg-emerald-950/30 dark:text-emerald-200 cursor-pointer"
              >
                <span className="truncate">{isHi ? 'New भर्तियाँ' : 'New Jobs'}</span>
                <span className="font-mono-tabular">{data.newRecruitments?.length ?? data.counts.latestJobs}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/jobs?type=upcoming_recruitment')}
                className="flex items-center justify-between rounded-lg bg-sky-50/70 px-2.5 py-1.5 font-bold text-sky-900 hover:bg-sky-100/70 dark:bg-sky-950/30 dark:text-sky-200 cursor-pointer"
              >
                <span className="truncate">{isHi ? 'Upcoming' : 'Upcoming'}</span>
                <span className="font-mono-tabular">{data.upcomingRecruitments?.length ?? 0}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/jobs?sector=private')}
                className="flex items-center justify-between rounded-lg bg-violet-50/70 px-2.5 py-1.5 font-bold text-violet-900 hover:bg-violet-100/70 dark:bg-violet-950/30 dark:text-violet-200 cursor-pointer"
              >
                <span className="truncate">Private</span>
                <span className="font-mono-tabular">{data.counts.privateJobs || 0}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/jobs?sector=technical')}
                className="flex items-center justify-between rounded-lg bg-amber-50/70 px-2.5 py-1.5 font-bold text-amber-900 hover:bg-amber-100/70 dark:bg-amber-950/30 dark:text-amber-200 cursor-pointer"
              >
                <span className="truncate">Technical</span>
                <span className="font-mono-tabular">{data.counts.technicalJobs || 0}</span>
              </button>
            </div>
          </div>

          {/* Interactive 1-Question Daily PYQ Quick Warmup */}
          <div className="rounded-xl border border-slate-200/90 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:p-4 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#007DA8] dark:text-[#01E8FC]">
                ⚡ {isHi ? 'आज का 1-मिनट PYQ वार्मअप' : 'Daily 1-Min PYQ Warmup'}
              </span>
              <span className="truncate text-[10px] font-semibold text-slate-400">{dailyPyq.source}</span>
            </div>
            <p className="mt-1.5 text-xs font-bold leading-snug text-slate-900 dark:text-white">
              {isHi ? dailyPyq.qHi : dailyPyq.qEn}
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {dailyPyq.options.map((opt, idx) => {
                const picked = pyqChoice === idx;
                const isCorrect = idx === dailyPyq.correctIndex;
                const stateCls =
                  pyqChoice === null
                    ? 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#007DA8] dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
                    : isCorrect
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                      : picked
                        ? 'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200'
                        : 'border-slate-200/60 text-slate-400 dark:border-slate-800';
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setPyqChoice(idx)}
                    className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-semibold transition-colors cursor-pointer ${stateCls}`}
                  >
                    {String.fromCharCode(65 + idx)}. {opt}
                  </button>
                );
              })}
            </div>
            {pyqChoice !== null && (
              <p className="mt-2 text-[11px] leading-snug text-emerald-700 dark:text-emerald-300">
                {isHi ? dailyPyq.expHi : dailyPyq.expEn}
              </p>
            )}
          </div>
        </section>

        {/* ==================== EXAM TRACK LAUNCHERS + POPULAR HINDI-ENGLISH SEARCH TAGS ==================== */}
        <section
          data-testid="home-tracks-and-tags"
          className="mt-3.5 rounded-xl border border-slate-200/90 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:mt-4 sm:p-3.5"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10.5px] font-extrabold uppercase tracking-wide text-[#007DA8] dark:text-[#01E8FC]">
              {isHi ? '🎯 Exam Tracks:' : '🎯 Exam Tracks:'}
            </span>
            {EXAM_TRACK_LAUNCHERS.map((track) => (
              <button
                key={track.href}
                type="button"
                onClick={() => navigate(track.href)}
                className="h-7 rounded-lg bg-slate-100 px-2.5 text-[11px] font-bold text-slate-800 transition-colors hover:bg-[#007DA8] hover:text-white dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-[#01E8FC] dark:hover:text-slate-950 cursor-pointer"
              >
                {isHi ? track.labelHi : track.labelEn}
              </button>
            ))}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
            <span className="mr-1 text-[10.5px] font-bold text-slate-500 dark:text-slate-400">
              {isHi ? 'ट्रेंडिंग खोज:' : 'Popular:'}
            </span>
            {POPULAR_SEARCH_TAGS.map((tag) => (
              <button
                key={tag.label}
                type="button"
                onClick={() => navigate(tag.href)}
                className="rounded-md border border-slate-200/90 bg-slate-50 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600 transition-colors hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:text-[#01E8FC] cursor-pointer"
              >
                #{tag.label}
              </button>
            ))}
          </div>
        </section>

        {/* ==================== RECENTLY VIEWED + OFFLINE BOOKMARKS + UPCOMING DATES MINI-STRIP ==================== */}
        {(() => {
          const upcomingDates = [...(data.urgentJobs || []), ...(data.latestJobs || []), ...(data.admitCards || [])]
            .filter((j, idx, arr) => arr.findIndex((x) => x.id === j.id) === idx && (j.lastDate || j.examDate))
            .slice(0, 4);
          if (recentlyViewed.length === 0 && bookmarks.length === 0 && upcomingDates.length === 0) return null;
          return (
            <section
              data-testid="home-resume-and-calendar"
              className="mt-3.5 grid gap-3 sm:mt-4 md:grid-cols-2"
            >
              {/* Upcoming Exam Calendar / Important Dates Mini-Strip */}
              {upcomingDates.length > 0 && (
                <div className="rounded-xl border border-slate-200/90 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-800 dark:text-slate-100">
                      <Calendar className="h-3.5 w-3.5 text-[#007DA8] dark:text-[#01E8FC]" />
                      <span>{isHi ? 'आगामी महत्वपूर्ण तिथियाँ (Exam Calendar)' : 'Upcoming Important Dates'}</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => navigate('/jobs?type=last_date_soon')}
                      className="text-[10.5px] font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer"
                    >
                      {isHi ? 'सभी →' : 'All →'}
                    </button>
                  </div>
                  <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                    {upcomingDates.map((j) => (
                      <a
                        key={j.id}
                        href={`/jobs/${j.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/jobs/${j.slug}`);
                        }}
                        className="flex items-center justify-between gap-2 py-1.5 text-xs hover:text-[#007DA8] dark:hover:text-[#01E8FC]"
                      >
                        <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                          {lang === 'hi' ? j.titleHi : j.titleEn}
                        </span>
                        <span className="shrink-0 font-mono-tabular text-[10.5px] font-bold text-rose-700 dark:text-rose-400">
                          {formatSafeDate(j.lastDate || j.examDate, lang)}
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Recently Viewed / Offline Saved Quick Resume Shelf */}
              {(recentlyViewed.length > 0 || bookmarks.length > 0) && (
                <div className="rounded-xl border border-slate-200/90 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-800 dark:text-slate-100">
                      <History className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>
                        {recentlyViewed.length > 0
                          ? isHi
                            ? 'हाल ही में देखा गया (Continue Reading)'
                            : 'Recently Viewed — Continue Reading'
                          : isHi
                            ? 'आपके सेव्ड बुकमार्क्स (Offline)'
                            : 'Saved Bookmarks (Offline Ready)'}
                      </span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => navigate('/saved')}
                      className="text-[10.5px] font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer"
                    >
                      {isHi ? `सेव्ड (${bookmarks.length}) →` : `Saved (${bookmarks.length}) →`}
                    </button>
                  </div>
                  <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                    {recentlyViewed.length > 0
                      ? recentlyViewed.map((rv) => (
                          <a
                            key={`${rv.type}:${rv.id}`}
                            href={rv.href}
                            onClick={(e) => {
                              e.preventDefault();
                              navigate(rv.href);
                            }}
                            className="flex items-center justify-between gap-2 py-1.5 text-xs hover:text-[#007DA8] dark:hover:text-[#01E8FC]"
                          >
                            <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                              {isHi ? rv.titleHi : rv.titleEn}
                            </span>
                            {rv.badge && (
                              <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                {rv.badge}
                              </span>
                            )}
                          </a>
                        ))
                      : bookmarks.slice(0, 4).map((bm) => (
                          <button
                            key={`${bm.type}:${bm.id}`}
                            type="button"
                            onClick={() => navigate('/saved')}
                            className="flex w-full items-center justify-between gap-2 py-1.5 text-left text-xs hover:text-[#007DA8] dark:hover:text-[#01E8FC] cursor-pointer"
                          >
                            <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                              {isHi ? bm.titleHi : bm.titleEn}
                            </span>
                            <span className="shrink-0 text-[10px] font-bold text-emerald-600">Offline</span>
                          </button>
                        ))}
                  </div>
                </div>
              )}
            </section>
          );
        })()}

        {/* ==================== EDITORIAL BENTO SPLIT (PC >=768px 12-COL / MOBILE FEED) ==================== */}
        <section className="mt-6 grid gap-5 sm:mt-9 sm:gap-7 md:grid-cols-12 md:items-start">
          {/* LEFT COLUMN (7 cols on PC): Dynamic Rotating Top Recruitment + Verified Jobs Feed */}
          <div className="min-w-0 space-y-4 sm:space-y-6 md:col-span-7">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5 sm:pb-3 dark:border-slate-800">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white sm:text-xl md:text-2xl">
                {lang === 'mix'
                  ? 'Trending भर्तियाँ व ताज़ा Updates'
                  : lang === 'hi'
                    ? 'प्रमुख भर्तियाँ व परीक्षा अपडेट्स'
                    : 'Trending Recruitments & Notices'}
              </h2>
              <a
                href="/jobs"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/jobs');
                }}
                className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400 whitespace-nowrap"
              >
                {isHi ? 'सभी देखें →' : 'View All →'}
              </a>
            </div>

            {leadJob && (
              <article className="rounded-xl border border-slate-200 bg-white p-3.5 transition-colors hover:border-slate-300 sm:p-5 md:p-6 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700">
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-500 sm:gap-2 sm:text-xs dark:text-slate-400">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="font-semibold text-blue-700 dark:text-blue-400">
                      {lang === 'hi' ? leadJob.organizationHi : leadJob.organizationEn}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{leadJob.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{leadJob.totalVacancies}</span>
                  </div>
                  {leadJob.sourceVerified && (
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {isHi ? 'आधिकारिक स्रोत' : 'Verified Source'}
                    </span>
                  )}
                </div>

                <h3 className="mt-2 font-display text-base font-bold leading-snug text-slate-900 dark:text-white sm:mt-3 sm:text-xl md:text-2xl">
                  <a
                    href={`/jobs/${leadJob.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/jobs/${leadJob.slug}`);
                    }}
                    className="block text-left hover:text-blue-700 dark:hover:text-blue-400"
                  >
                    {lang === 'hi' ? leadJob.titleHi : leadJob.titleEn}
                  </a>
                </h3>

                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:mt-2.5 sm:text-sm">
                  {isHi ? leadJob.summaryHi || leadJob.summaryEn : leadJob.summaryEn}
                </p>

                <dl className="mt-3.5 grid grid-cols-2 gap-3 border-y border-slate-100 py-3 text-[11px] sm:mt-5 sm:gap-4 sm:py-4 sm:text-xs sm:grid-cols-3 dark:border-slate-800">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      {isHi ? 'अंतिम तिथि' : 'Last Date'}
                    </dt>
                    <dd className="mt-1 font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                      {formatSafeDate(leadJob.lastDate, lang)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      {isHi ? 'योग्यता' : 'Qualification'}
                    </dt>
                    <dd className="mt-1 font-semibold text-slate-900 dark:text-slate-100">
                      {leadJob.qualification}
                    </dd>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <dt className="text-slate-500 dark:text-slate-400">
                      {isHi ? 'आवेदन शुल्क' : 'Application Fee'}
                    </dt>
                    <dd className="mt-1 truncate font-semibold text-slate-900 dark:text-slate-100">
                      {leadJob.applicationFeeSummary || (isHi ? 'नोटिफिकेशन अनुसार' : 'As per Notification')}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <a
                    href={`/jobs/${leadJob.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/jobs/${leadJob.slug}`);
                    }}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#007DA8] px-4 text-xs font-semibold text-white hover:bg-[#006285] whitespace-nowrap"
                  >
                    <span>{isHi ? 'पूरा विवरण व आधिकारिक लिंक' : 'View Full Details & Official Links'}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        toggleBookmark({
                          type: 'job',
                          id: leadJob.id,
                          slug: leadJob.slug,
                          titleEn: leadJob.titleEn,
                          titleHi: leadJob.titleHi,
                          subtitle: leadJob.organizationEn,
                          cachedData: leadJob,
                        })
                      }
                      aria-label={`Save ${leadJob.titleEn}`}
                      className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                        isBookmarked('job', leadJob.id)
                          ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400'
                      }`}
                    >
                      <Bookmark className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void shareItem(leadJob.titleEn, `/jobs/${leadJob.slug}`)}
                      aria-label={`Share ${leadJob.titleEn}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 cursor-pointer"
                    >
                      <Share2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <MicroDateCaption date={leadJob.publishedAt || leadJob.createdAt} fallbackDate={leadJob.updatedAt} lang={lang} />
              </article>
            )}

            {/* Secondary Recruitments */}
            <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 no-scrollbar md:mx-0 md:block md:divide-y md:divide-slate-200 md:overflow-visible md:rounded-xl md:border md:border-slate-200 md:bg-white md:p-0 dark:md:divide-slate-800 dark:md:border-slate-800 dark:md:bg-slate-900">
              {secondaryJobs.map((job) => {
                const deadline = getDeadlineInfo(job.lastDate);
                return (
                  <div
                    key={job.id}
                    className="card-perf flex w-[80vw] max-w-[300px] shrink-0 snap-start flex-col justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-3 transition-colors hover:bg-slate-50/80 md:w-auto md:max-w-none md:flex-row md:items-center md:rounded-none md:border-0 md:bg-transparent md:p-4 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/40 dark:md:bg-transparent"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {lang === 'hi' ? job.organizationHi : job.organizationEn}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{job.type.replace('_', ' ')}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">{job.totalVacancies}</span>
                        {isJobNewWithin48Hours(job) && (
                          <span className="rounded bg-emerald-500/15 px-1 py-0.5 text-[9.5px] font-extrabold uppercase text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                            NEW
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900 md:text-base dark:text-slate-100">
                        <a
                          href={`/jobs/${job.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/jobs/${job.slug}`);
                          }}
                          className="block text-left hover:text-blue-700 dark:hover:text-blue-400"
                        >
                          {lang === 'hi' ? job.titleHi : job.titleEn}
                        </a>
                      </h3>
                      <MicroDateCaption date={job.publishedAt || job.createdAt} fallbackDate={job.updatedAt} lang={lang} />
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-4 md:flex-col md:items-end">
                      <span
                        className={`font-mono-tabular text-xs font-semibold ${
                          deadline.urgency === 'today' || deadline.urgency === 'soon'
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {isHi ? deadline.labelHi : deadline.labelEn}
                      </span>
                      <a
                        href={`/jobs/${job.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/jobs/${job.slug}`);
                        }}
                        className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400 whitespace-nowrap"
                      >
                        {isHi ? 'विवरण →' : 'Details →'}
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT COLUMN (5 cols on PC): Daily Current Affairs Briefing + Latest Explainer Video */}
          <div className="min-w-0 space-y-7 md:col-span-5">
            {/* Daily Current Affairs Briefing */}
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5 sm:pb-3 dark:border-slate-800">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white sm:text-xl md:text-2xl">
                  {lang === 'mix' ? 'Daily Current Affairs' : isHi ? 'दैनिक समसामयिकी' : 'Daily Current Affairs'}
                </h2>
                <a
                  href="/current-affairs"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/current-affairs');
                  }}
                  className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400 whitespace-nowrap"
                >
                  {isHi ? 'सभी पढ़ें →' : 'All Briefs →'}
                </a>
              </div>

              <div className="-mx-4 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 no-scrollbar md:mx-0 md:block md:divide-y md:divide-slate-200 md:overflow-visible md:rounded-xl md:border md:border-slate-200 md:bg-white md:p-0 dark:md:divide-slate-800 dark:md:border-slate-800 dark:md:bg-slate-900">
                {rotatedBriefs.slice(0, 5).map((ca) => (
                  <article
                    key={ca.id}
                    className="w-[80vw] max-w-[300px] shrink-0 snap-start rounded-xl border border-slate-200 bg-white p-3 transition-colors hover:bg-slate-50/70 md:w-auto md:max-w-none md:rounded-none md:border-0 md:bg-transparent md:p-4 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/40 dark:md:bg-transparent"
                  >
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-teal-700 dark:text-teal-400">{ca.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{formatSafeDate(ca.date, lang)}</span>
                      {ca.mcqs.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{ca.mcqs.length} MCQs</span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold leading-snug text-slate-900 dark:text-slate-100">
                      <a
                        href={`/current-affairs/${ca.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/current-affairs/${ca.slug}`);
                        }}
                        className="block text-left hover:text-teal-700 dark:hover:text-teal-400"
                      >
                        {lang === 'hi' ? ca.headlineHi : ca.headlineEn}
                      </a>
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {isHi ? ca.summaryHi || ca.summaryEn : ca.summaryEn}
                    </p>
                    <MicroDateCaption date={ca.publishedAt || ca.date} fallbackDate={ca.updatedAt} lang={lang} />
                  </article>
                ))}
              </div>
            </div>

            {/* Latest Explainer Video Spotlight (shown only when real videos exist) */}
            {topVideo && (
              <div>
                <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white md:text-2xl">
                    {isHi ? 'Latest Explainer Videos' : 'Featured Explainer'}
                  </h2>
                  <a
                    href="/videos"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/videos');
                    }}
                    className="text-xs font-semibold text-violet-700 hover:underline dark:text-violet-400 whitespace-nowrap"
                  >
                    {isHi ? 'लाइब्रेरी →' : 'All Videos →'}
                  </a>
                </div>

                <article className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                  <a
                    href={`/videos/${topVideo.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/videos/${topVideo.slug}`);
                    }}
                    className="group relative block aspect-video w-full overflow-hidden bg-slate-900 text-left"
                  >
                    {topVideo.thumbnailUrl && !thumbFailed ? (
                      <img
                        src={topVideo.thumbnailUrl}
                        alt={lang === 'hi' ? topVideo.titleHi : topVideo.titleEn}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() => setThumbFailed(true)}
                        className="h-full w-full object-cover opacity-85 transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#312E81]" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/25 to-transparent" />
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center">
                      <span className="flex h-13 w-13 items-center justify-center rounded-full bg-white/95 text-[#0F172A] shadow-lg transition-transform group-hover:scale-105">
                        <Play className="ml-0.5 h-5 w-5 fill-current" />
                      </span>
                      <span className="mt-2.5 rounded-md bg-slate-950/70 px-2.5 py-1 text-xs font-semibold tracking-wide text-blue-100">
                        {topVideo.topic} · {topVideo.duration}
                      </span>
                    </div>
                  </a>

                  <div className="p-4">
                    <h3 className="text-base font-bold leading-snug text-slate-900 dark:text-white">
                      <a
                        href={`/videos/${topVideo.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/videos/${topVideo.slug}`);
                        }}
                        className="block text-left hover:text-violet-700 dark:hover:text-violet-400"
                      >
                        {lang === 'hi' ? topVideo.titleHi : topVideo.titleEn}
                      </a>
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {isHi ? topVideo.summaryHi || topVideo.summaryEn : topVideo.summaryEn}
                    </p>
                    <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                      {topVideo.chapters.length} {isHi ? 'चैप्टर्स · लिखित नोट्स सहित' : 'Chapters · With Written Notes'}
                    </p>
                    <MicroDateCaption date={topVideo.publishedAt || topVideo.createdAt} fallbackDate={topVideo.updatedAt} lang={lang} />
                  </div>
                </article>
              </div>
            )}
          </div>
        </section>

        {/* ==================== ALL-SECTOR JOBS SPOTLIGHT (GOVT / PRIVATE / TECHNICAL / APPRENTICE) ==================== */}
        <section
          aria-label={isHi ? 'सभी सेक्टर जॉब्स स्पॉटलाइट' : 'All-Sector Jobs Spotlight'}
          data-testid="home-sector-spotlight"
          className="mt-7 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:mt-10 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800 sm:items-center sm:gap-2.5 sm:pb-4">
            <div className="min-w-0 flex-1">
              <h2 className="break-words font-display text-base font-bold leading-snug text-slate-900 dark:text-white sm:text-xl md:text-2xl">
                {lang === 'mix'
                  ? 'All-Sector Jobs Spotlight — Govt, Private, Technical & Apprentice'
                  : lang === 'hi'
                    ? 'सभी सेक्टर भर्तियाँ — सरकारी, प्राइवेट, टेक्निकल व अप्रेंटिसशिप'
                    : 'All-Sector Jobs Spotlight — Govt, Private, Technical & Apprentice'}
              </h2>
              <p className="mt-0.5 break-words text-xs text-slate-500 dark:text-slate-400">
                {isHi
                  ? 'हर विज़िट पर ताज़ा और ट्रेंडिंग अवसर — सभी सेक्टर एक क्लिक में'
                  : 'Fresh & rotating opportunities across every career track on the portal'}
              </p>
            </div>
            <a
              href={activeSectorConfig.href}
              onClick={(e) => {
                e.preventDefault();
                navigate(activeSectorConfig.href);
              }}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap pt-0.5 text-xs font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC]"
            >
              <span>{isHi ? 'सभी देखें' : 'View All'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="mt-3.5 flex flex-wrap gap-2 pb-1 sm:mt-4">
            {sectorTabs.map((tab) => {
              const Icon = tab.icon;
              const active = tab.id === sectorTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSectorTab(tab.id)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer sm:px-3.5 sm:py-2 ${
                    active
                      ? 'border-[#007DA8] bg-[#007DA8] text-white dark:border-[#01E8FC] dark:bg-[#007DA8]'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="whitespace-nowrap">{isHi ? tab.labelHi : tab.labelEn}</span>
                </button>
              );
            })}
          </div>

          {activeSectorConfig.items.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              {isHi
                ? 'इस सेक्टर में नई सत्यापित भर्तियाँ जल्द प्रकाशित होंगी।'
                : 'New verified opportunities in this sector will be published shortly.'}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-3.5 lg:grid-cols-4">
              {activeSectorConfig.items.map((job) => {
                const deadline = getDeadlineInfo(job.lastDate);
                return (
                  <a
                    key={job.id}
                    href={`/jobs/${job.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/jobs/${job.slug}`);
                    }}
                    className="group flex min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5 transition-all hover:border-[#007DA8]/70 hover:bg-white dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-[#01E8FC]/60 dark:hover:bg-slate-900 sm:p-4"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                        <span className="min-w-0 break-words font-bold text-[#007DA8] dark:text-[#01E8FC]">
                          {lang === 'hi' ? job.organizationHi : job.organizationEn}
                        </span>
                        {job.totalVacancies && (
                          <span className="font-mono-tabular max-w-full break-words font-semibold text-slate-700 dark:text-slate-300">
                            {job.totalVacancies}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 line-clamp-2 break-words text-sm font-bold leading-snug text-slate-900 group-hover:text-[#007DA8] dark:text-slate-100 dark:group-hover:text-[#01E8FC]">
                        {lang === 'hi' ? job.titleHi : job.titleEn}
                      </h3>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-slate-200/70 pt-2.5 text-[11px] dark:border-slate-800">
                      <span
                        className={`font-mono-tabular min-w-0 break-words font-semibold ${
                          deadline.urgency === 'today' || deadline.urgency === 'soon'
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {isHi ? deadline.labelHi : deadline.labelEn}
                      </span>
                      <span className="shrink-0 whitespace-nowrap font-bold text-[#007DA8] dark:text-[#01E8FC]">
                        {isHi ? 'पढ़ें →' : 'Open →'}
                      </span>
                    </div>
                    <MicroDateCaption date={job.publishedAt || job.createdAt} fallbackDate={job.updatedAt} lang={lang} />
                  </a>
                );
              })}
            </div>
          )}
        </section>

        {/* ==================== EXAM PREP POWER HUB (SUBJECTS + FULL-LENGTH MOCKS + CLASS NOTES) ==================== */}
        {(examSubjects.length > 0 || fullLengthMocks.length > 0 || classNotes.length > 0) && (
          <section
            aria-label={isHi ? 'एग्ज़ाम प्रेप पावर हब' : 'Exam Prep Power Hub'}
            className="mt-10 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <h2 className="flex items-center gap-2 font-display text-xl font-bold text-slate-900 dark:text-white md:text-2xl">
                  <GraduationCap className="h-5 w-5 text-[#007DA8] dark:text-[#01E8FC]" />
                  <span>
                    {lang === 'mix'
                      ? 'Exam Prep Power Hub — Subjects, PYQ Mock Tests & Class Notes'
                      : lang === 'hi'
                        ? 'एग्ज़ाम प्रेप पावर हब — विषय, PYQ मॉक टेस्ट व क्लास नोट्स'
                        : 'Exam Prep Power Hub — Core Subjects, PYQ Mock Tests & Class Notes'}
                  </span>
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {isHi
                    ? 'RRB, SSC, Banking, Bihar व सभी प्रतियोगी परीक्षाओं के लिए NCERT अध्याय, मॉक टेस्ट और यूट्यूब क्लास नोट्स'
                    : 'NCERT chapters, authentic TCS iON CBT Mock Tests, and curated YouTube Class Notes for all major exams'}
                </p>
              </div>
              <a
                href="/current-affairs"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/current-affairs');
                }}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC]"
              >
                <span>{isHi ? 'एग्ज़ाम प्रेप खोलें' : 'Open Exam Prep'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>

            {/* Core Subjects Quick Grid */}
            {examSubjects.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isHi ? 'Core Subjects (NCERT Chapters + Notes)' : 'Core Subjects'}
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7">
                  {examSubjects.map((sub) => (
                    <a
                      key={sub.slug}
                      href={`/current-affairs?subject=${encodeURIComponent(sub.slug)}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/current-affairs?subject=${encodeURIComponent(sub.slug)}`);
                      }}
                      className="group flex min-w-0 items-center gap-2 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 py-2.5 transition-colors hover:border-[#007DA8] hover:bg-white dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-[#01E8FC]"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: sub.accentColor || '#007DA8' }}
                      />
                      <span className="truncate text-xs font-bold text-slate-800 group-hover:text-[#007DA8] dark:text-slate-100 dark:group-hover:text-[#01E8FC]">
                        {lang === 'hi' ? sub.nameHi : sub.nameEn}
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Full-Length PYQ Mock Tests + Latest Class Notes */}
            <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
              {fullLengthMocks.length > 0 && (
                <div
                  data-testid="home-full-length-mocks-card"
                  className="min-w-0 overflow-hidden rounded-xl border border-slate-200/90 bg-slate-50/60 p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex min-w-0 items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                      <Award className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                      <span className="truncate">Full-Length PYQ Mock Tests (CBT)</span>
                    </h3>
                    <a
                      href="/exam-prep?view=mock_test"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate('/exam-prep?view=mock_test');
                      }}
                      className="shrink-0 text-[11px] font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC]"
                    >
                      {isHi ? 'सभी Tests →' : 'All Tests →'}
                    </a>
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {fullLengthMocks.map((mock) => (
                      <a
                        key={mock.id}
                        href={`/current-affairs?tab=mock_test&mock=${encodeURIComponent(mock.slug)}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/current-affairs?tab=mock_test&mock=${encodeURIComponent(mock.slug)}`);
                        }}
                        className="flex min-w-0 items-center justify-between gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 transition-colors hover:border-[#007DA8] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-[#01E8FC]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                            {lang === 'hi' ? mock.titleHi : mock.titleEn}
                          </p>
                          <p className="mt-0.5 truncate font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                            {mock.targetExamName} · {mock.questionCount} Qs · {mock.durationMinutes} min
                          </p>
                          <MicroDateCaption date={mock.updatedAt} lang={lang} />
                        </div>
                        <span className="shrink-0 rounded-md bg-[#007DA8] px-2.5 py-1 text-[11px] font-bold text-white">
                          {isHi ? 'शुरू करें' : 'Start'}
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {classNotes.length > 0 && (
                <div
                  data-testid="home-class-notes-card"
                  className="min-w-0 overflow-hidden rounded-xl border border-slate-200/90 bg-slate-50/60 p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex min-w-0 items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                      <Youtube className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                      <span className="truncate">Latest YouTube Class Notes</span>
                    </h3>
                    <a
                      href="/current-affairs?tab=class_notes"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate('/current-affairs?tab=class_notes');
                      }}
                      className="shrink-0 text-[11px] font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC]"
                    >
                      {isHi ? 'सभी Notes →' : 'All Notes →'}
                    </a>
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {classNotes.map((note) => (
                      <a
                        key={note.id}
                        href={`/current-affairs?subject=${encodeURIComponent(note.subjectSlug)}&tab=class_notes`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/current-affairs?subject=${encodeURIComponent(note.subjectSlug)}&tab=class_notes`);
                        }}
                        className="flex min-w-0 items-center justify-between gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 transition-colors hover:border-[#007DA8] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-[#01E8FC]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                            {lang === 'hi' ? note.titleHi : note.titleEn}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {note.teacherName || note.subjectSlug}
                            {note.classNumber ? ` · ${note.classNumber}` : ''}
                            {note.classDate ? ` · ${note.classDate}` : ''}
                          </p>
                          <MicroDateCaption date={note.updatedAt || note.classDate} lang={lang} />
                        </div>
                        <Sparkles className="h-4 w-4 shrink-0 text-[#007DA8] dark:text-[#01E8FC]" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ==================== SMART ANTI-REPEAT "ये भी पढ़ें" DISCOVERY STRIP ==================== */}
        {relatedStripItems.length > 0 && (
          <div className="mt-10">
            <RelatedReadingWidget
              variant="strip"
              items={relatedStripItems}
              lang={lang}
              onNavigate={navigate}
              headingMix="ये भी पढ़ें · इसे भी देखें (ताज़ा स्मार्ट चयन)"
              headingHi="ये भी पढ़ें · इसे भी देखें"
              headingEn="Read Also · Fresh Picks Across Portal"
            />
          </div>
        )}

        {/* ==================== DYNAMIC EXTENSIBLE MODULES SECTION ==================== */}
        {data.modules.length > 0 && (
          <section className="mt-10 border-t border-slate-200 pt-8 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white md:text-2xl">
                  {isHi ? 'अतिरिक्त डिजिटल सेवाएँ व मॉड्यूल्स' : 'Digital Services & Special Modules'}
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  {isHi
                    ? 'सरकारी योजनाएँ, छात्रवृत्तियाँ और अन्य उपयोगी संसाधन'
                    : 'Government welfare schemes, scholarships, study resources, and newly added sections.'}
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 md:grid-cols-3">
              {data.modules.map((mod) => (
                <a
                  key={mod.key}
                  href={`/m/${mod.key}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(`/m/${mod.key}`);
                  }}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-700 dark:text-indigo-400">
                        <FileText className="h-4 w-4" />
                        {mod.entryCount} {isHi ? 'अपडेट्स' : 'Entries'}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </div>
                    <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                      {lang === 'hi' ? mod.titleHi : mod.titleEn}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {isHi ? mod.descriptionHi || mod.descriptionEn : mod.descriptionEn}
                    </p>
                    <MicroDateCaption date={mod.updatedAt} fallbackDate={mod.createdAt} lang={lang} />
                  </div>
                </a>
              ))}
            </div>
          </section>
        )}

        {/* ==================== PORTAL FAQ ACCORDION (SYNCED WITH FAQPAGE SCHEMA) + UTILITY BAR ==================== */}
        <section
          data-testid="home-portal-faq"
          className="mt-10 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white sm:text-xl">
                {isHi ? 'पोर्टल से जुड़े अक्सर पूछे जाने वाले प्रश्न (FAQ)' : 'Frequently Asked Questions — NextGenEra AI Cyber'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {isHi ? '100% फ्री, सत्यापित स्रोत, ऑफ़लाइन PWA और Free AI Hub की पूरी जानकारी' : '100% free access, source verification, offline PWA & Free AI Hub'}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void shareItem('NextGenEra AI Cyber — Verified Jobs, Exam Prep & Free AI Hub', '/')}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-[11px] font-bold text-slate-700 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>{isHi ? 'शेयर पोर्टल' : 'Share Portal'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                aria-label="Back to top"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-bold text-slate-700 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <ArrowUp className="h-3.5 w-3.5" />
                <span>{isHi ? 'ऊपर' : 'Top'}</span>
              </button>
            </div>
          </div>

          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {PORTAL_HOME_FAQS.map((faq, idx) => {
              const open = openFaqIdx === idx;
              return (
                <div key={idx} className="py-2.5 first:pt-1 last:pb-0">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(open ? null : idx)}
                    className="flex w-full items-center justify-between gap-2 text-left text-xs font-bold text-slate-900 hover:text-[#007DA8] dark:text-white dark:hover:text-[#01E8FC] sm:text-sm cursor-pointer"
                  >
                    <span>{isHi ? faq.qHi : faq.qEn}</span>
                    {open ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
                  </button>
                  {open && (
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-[13px]">
                      {isHi ? faq.aHi : faq.aEn}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* ==================== NEXTGENERA TEAM STRIP (LIVE 30-MIN ONLINE/OFFLINE STATUS) ==================== */}
        <TeamSectionStrip />
      </div>
    </div>
  );
};
