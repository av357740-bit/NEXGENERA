import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  Edit3,
  ExternalLink,
  Eye,
  Search,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_AUTHOR_NAME_EN,
  DEFAULT_AUTHOR_NAME_HI,
  evaluateJobBoxState,
  getJobBoxMeta,
  getLiveStatusTag,
  getSectorHubBoxes,
  isOfflineJob,
  JOB_SECTORS,
  parseJobSector,
} from '../../shared/jobCategories';
import type { JobPost, JobPostType, JobSector, SocialLinksConfig } from '../../shared/types';
import { formatSafeDate, getDeadlineInfo, sanitizeUrl } from '../../shared/utils';
import { formatCompactIstLastUpdated } from '../../shared/v25Rules';
import {
  getJobSourceCategoryTag,
  getSectorDepartments,
  isJobNewWithin48Hours,
} from '../../shared/v30Rules';
import { DepartmentBannerImage } from '../components/DepartmentBannerImage';
import { MicroDateCaption } from '../components/MicroDateCaption';
import { ProFilterBar, type ProFilterGroup } from '../components/ProFilterBar';
import { RecentPostsWidget } from '../components/RecentPostsWidget';
import { isHindiLike, useApp, type Language } from '../context/AppContext';
import { useOwnerLiveEdit } from '../context/OwnerLiveEditContext';
import { fetchPublicJson } from '../lib/api';
import { applyRouteSeo } from '../utils/seo';

interface JobsResponse {
  sector?: JobSector;
  items: JobPost[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  facets: {
    states: string[];
    categories: string[];
    departments?: Array<{ key: string; labelEn: string; labelHi: string }>;
    qualifications: string[];
  };
  recentPosts?: JobPost[];
  socialLinks?: SocialLinksConfig;
}

interface JobsHubResponse {
  sector?: JobSector;
  sectorCounts?: Record<JobSector, number>;
  total: number;
  perBox: number;
  counts: Record<string, number>;
  sections: Record<string, JobPost[]>;
  lastUpdatedByBox?: Record<string, string>;
  socialLinks?: SocialLinksConfig;
}

function getJobTypeLabel(type: JobPost['type'], lang: Language): { text: string; tone: string } {
  const meta = getJobBoxMeta(type);
  const isHi = isHindiLike(lang);
  switch (type) {
    case 'new_recruitment':
      return { text: isHi ? meta.titleHi : meta.titleEn, tone: 'text-emerald-700 dark:text-emerald-400' };
    case 'upcoming_recruitment':
      return { text: isHi ? meta.titleHi : meta.titleEn, tone: 'text-sky-700 dark:text-sky-400' };
    case 'offline_jobs':
      return { text: isHi ? meta.titleHi : meta.titleEn, tone: 'text-amber-700 dark:text-amber-400' };
    case 'last_date_soon':
      return { text: isHi ? meta.titleHi : meta.titleEn, tone: 'text-red-700 dark:text-red-400' };
    case 'admit_card':
      return { text: isHi ? meta.titleHi : meta.titleEn, tone: 'text-emerald-700 dark:text-emerald-400' };
    case 'result':
    case 'apprenticeship_result':
      return { text: isHi ? meta.titleHi : meta.titleEn, tone: 'text-amber-700 dark:text-amber-400' };
    case 'answer_key':
      return { text: isHi ? meta.titleHi : meta.titleEn, tone: 'text-indigo-700 dark:text-indigo-400' };
    case 'syllabus':
    case 'apprenticeship_guide':
      return { text: isHi ? meta.titleHi : meta.titleEn, tone: 'text-violet-700 dark:text-violet-400' };
    case 'admission':
    case 'private_fresher':
      return { text: isHi ? meta.titleHi : meta.titleEn, tone: 'text-cyan-700 dark:text-cyan-400' };
    case 'sarkari_yojana':
    case 'private_walkin':
      return { text: isHi ? meta.titleHi : meta.titleEn, tone: 'text-rose-700 dark:text-rose-400' };
    case 'scholarship':
    case 'private_remote':
      return { text: isHi ? meta.titleHi : meta.titleEn, tone: 'text-teal-700 dark:text-teal-400' };
    case 'govt_apprenticeship':
    case 'private_it':
    case 'private_banking':
    case 'tech_govt':
    case 'tech_iti':
      return { text: isHi ? meta.titleHi : meta.titleEn, tone: 'text-blue-700 dark:text-blue-400' };
    case 'private_apprenticeship':
    case 'private_core':
    case 'private_sales':
    case 'tech_private':
    case 'tech_diploma':
    case 'tech_btech':
      return { text: isHi ? meta.titleHi : meta.titleEn, tone: 'text-purple-700 dark:text-purple-400' };
    case 'certificate':
      return { text: isHi ? meta.titleHi : meta.titleEn, tone: 'text-slate-700 dark:text-slate-300' };
    default:
      return {
        text: isHi ? meta.titleHi : meta.titleEn,
        tone: 'text-[#007DA8] dark:text-[#01E8FC]',
      };
  }
}

function isRecentlyPublished(isoDate?: string): boolean {
  return isJobNewWithin48Hours({ publishedAt: isoDate, createdAt: isoDate });
}

function formatBylineDate(isoDate?: string): string {
  if (!isoDate) return '';
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return '';
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

const VISITED_JOBS_STORAGE_KEY = 'nexgen_visited_jobs_v1';
const MAX_VISITED_JOBS = 500;

function readVisitedJobSlugs(): Set<string> {
  try {
    const raw = window.localStorage.getItem(VISITED_JOBS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((s): s is string => typeof s === 'string').slice(-MAX_VISITED_JOBS));
    }
  } catch {
    // ignore storage errors
  }
  return new Set();
}

export const JobsPage: React.FC = () => {
  const {
    searchParams,
    navigate,
    lang,
    isBookmarked,
    toggleBookmark,
    shareItem,
    publicLiveStatus,
    liveDataVersion,
    showToast,
  } = useApp();
  const { liveEditMode, refreshNonce, ownerRequest, requestQuickEdit, requestSafeDelete } = useOwnerLiveEdit();
  const isHi = isHindiLike(lang);

  const handleQuickEditJob = (job: JobPost) => {
    requestQuickEdit({
      title: `Edit Job: ${job.titleEn}`,
      subtitle: 'Previous version is saved automatically for 1-click rollback.',
      submitLabel: 'Save Job',
      fields: [
        { key: 'titleEn', label: 'Title (English)', required: true },
        { key: 'titleHi', label: 'Title (Hindi)' },
        { key: 'totalVacancies', label: 'Total Vacancies' },
        { key: 'lastDate', label: 'Last Date (YYYY-MM-DD)' },
      ],
      initialValues: {
        titleEn: job.titleEn || '',
        titleHi: job.titleHi || '',
        totalVacancies: job.totalVacancies || '',
        lastDate: job.lastDate || '',
      },
      onSubmit: async (vals) => {
        await ownerRequest('/api/owner/entry', {
          method: 'PATCH',
          body: JSON.stringify({
            entityType: 'job',
            identifier: job.id,
            patch: {
              titleEn: vals.titleEn.trim(),
              titleHi: vals.titleHi.trim() || vals.titleEn.trim(),
              totalVacancies: vals.totalVacancies.trim(),
              lastDate: vals.lastDate.trim(),
            },
          }),
        });
        showToast('Job updated live', 'success');
      },
    });
  };

  const handleQuickDeleteJob = (job: JobPost) => {
    requestSafeDelete({
      title: `Delete Job "${job.titleEn}"?`,
      description: 'Moves this job post to Owner Trash where it can be restored if needed.',
      confirmLabel: 'Move to Trash',
      onConfirm: async () => {
        await ownerRequest('/api/owner/moderate', {
          method: 'POST',
          body: JSON.stringify({
            entityType: 'job',
            identifier: job.id,
            action: 'delete',
          }),
        });
        showToast('Job moved to Trash', 'success');
      },
    });
  };

  const sector: JobSector = parseJobSector(searchParams.get('sector'));
  const sectorMeta = useMemo(
    () => JOB_SECTORS.find((s) => s.sector === sector) || JOB_SECTORS[0],
    [sector]
  );
  const sectorBoxes = useMemo(() => getSectorHubBoxes(sector), [sector]);
  const sectorTypeTabs = useMemo(
    () => [
      { id: 'all', labelEn: 'All Updates', labelHi: 'सभी Updates' },
      ...sectorBoxes.map((b) => ({ id: b.type, labelEn: b.shortEn, labelHi: b.shortHi })),
    ],
    [sectorBoxes]
  );

  const [type, setType] = useState(searchParams.get('type') || 'all');
  const [stateFilter, setStateFilter] = useState('all');
  const [department, setDepartment] = useState(searchParams.get('department') || 'all');
  const [category, setCategory] = useState('all');
  const [qualification, setQualification] = useState('all');
  const [mode, setMode] = useState('all');
  const [fee, setFee] = useState('all');
  const [sort, setSort] = useState('latest');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [page, setPage] = useState(1);
  const [previewJob, setPreviewJob] = useState<JobPost | null>(null);
  const [visitedSlugs, setVisitedSlugs] = useState<Set<string>>(() => readVisitedJobSlugs());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const markJobVisited = (slug: string) => {
    const current = readVisitedJobSlugs();
    if (!current.has(slug)) {
      const nextList = [...Array.from(current), slug].slice(-MAX_VISITED_JOBS);
      try {
        window.localStorage.setItem(VISITED_JOBS_STORAGE_KEY, JSON.stringify(nextList));
      } catch {
        // ignore quota errors
      }
      setVisitedSlugs(new Set(nextList));
    }
  };

  // Run lightweight 1s expiry tick ONLY while a per-box live hint is active
  const activeBoxActivity = publicLiveStatus?.jobBoxActivity || null;
  useEffect(() => {
    if (!activeBoxActivity || activeBoxActivity.expiresAt <= Date.now()) {
      return;
    }
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= activeBoxActivity.expiresAt) {
        window.clearInterval(timer);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeBoxActivity]);

  // Single ultra-fast cached sector hub state
  const [hubData, setHubData] = useState<JobsHubResponse | null>(null);
  const [hubLoading, setHubLoading] = useState(true);

  // Focused category / search / filter state (supports progressive Load More)
  const [data, setData] = useState<JobsResponse | null>(null);
  const [feedItems, setFeedItems] = useState<JobPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    const paramType = searchParams.get('type') || 'all';
    setType(paramType);
    const paramSearch = searchParams.get('search');
    setSearch(paramSearch !== null ? paramSearch : '');
    const paramDept = searchParams.get('department') || 'all';
    setDepartment(paramDept);
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    applyRouteSeo({
      title: `${sectorMeta.labelEn} Hub — Latest Updates, New Recruitments & Admit Cards`,
      description: `Verified ${sectorMeta.labelEn} updates, New Recruitments, Upcoming Vacancies, Admit Cards, Results & Department-wise listings on NextGenEra AI Cyber.`,
      canonicalPath: sector === 'govt' ? '/jobs' : `/jobs?sector=${sector}`,
    });
  }, [sector, sectorMeta.labelEn]);

  const isHubOverview =
    type === 'all' &&
    !search.trim() &&
    stateFilter === 'all' &&
    department === 'all' &&
    category === 'all' &&
    qualification === 'all' &&
    mode === 'all' &&
    fee === 'all' &&
    sort === 'latest';

  // Fetch single cached sector hub payload (15 verified items per box)
  useEffect(() => {
    if (!isHubOverview) return;
    const controller = new AbortController();
    if (!hubData || hubData.sector !== sector) {
      setHubLoading(true);
    }
    fetchPublicJson<JobsHubResponse>(
      `/api/public/jobs-hub?sector=${encodeURIComponent(sector)}&perBox=15`,
      controller.signal
    )
      .then((res) => setHubData(res))
      .catch(() => undefined)
      .finally(() => setHubLoading(false));
    return () => controller.abort();
  }, [isHubOverview, sector, refreshNonce, liveDataVersion]);

  // Fetch filtered/category listing when user selects a category tab, clicks "View more", or searches
  useEffect(() => {
    if (isHubOverview) return;
    const controller = new AbortController();
    if (page === 1) {
      if (feedItems.length === 0) setLoading(true);
    } else {
      setLoadingMore(true);
    }

    const qs = new URLSearchParams({
      sector,
      type,
      state: stateFilter,
      department,
      category,
      qualification,
      mode,
      fee,
      sort,
      search,
      page: String(page),
      limit: '10',
    });

    fetchPublicJson<JobsResponse>(`/api/public/jobs?${qs.toString()}`, controller.signal)
      .then((res) => {
        setData(res);
        setFeedItems((prev) => {
          if (page === 1) return res.items;
          const seen = new Set(prev.map((j) => j.id));
          return [...prev, ...res.items.filter((j) => !seen.has(j.id))];
        });
      })
      .catch(() => undefined)
      .finally(() => {
        setLoading(false);
        setLoadingMore(false);
      });

    return () => controller.abort();
  }, [
    isHubOverview,
    sector,
    type,
    stateFilter,
    department,
    category,
    qualification,
    mode,
    fee,
    sort,
    search,
    page,
    refreshNonce,
    liveDataVersion,
  ]);

  const openCategory = (nextType: string) => {
    setStateFilter('all');
    setDepartment('all');
    setCategory('all');
    setQualification('all');
    setMode('all');
    setFee('all');
    setSort('latest');
    setSearch('');
    setPage(1);
    const params = new URLSearchParams();
    if (sector !== 'govt') params.set('sector', sector);
    if (nextType !== 'all') params.set('type', nextType);
    const qs = params.toString();
    navigate(qs ? `/jobs?${qs}` : '/jobs');
  };

  const resetFilters = () => {
    openCategory('all');
  };

  const filterGroups = useMemo<ProFilterGroup[]>(
    () => [
      {
        id: 'state',
        label: isHi ? 'राज्य' : 'State',
        value: stateFilter,
        options: [
          { value: 'all', label: isHi ? 'सभी राज्य' : 'All States' },
          ...(data?.facets.states || []).map((st) => ({ value: st, label: st })),
        ],
        onChange: (v) => {
          setStateFilter(v);
          setPage(1);
        },
      },
      {
        id: 'department',
        label: isHi ? 'विभाग (Dept)' : 'Department',
        value: department,
        options: [
          { value: 'all', label: isHi ? 'सभी विभाग (All India)' : 'All Departments' },
          ...getSectorDepartments(sector).map((d) => ({
            value: d.key,
            label: isHi ? d.labelHi : d.labelEn,
          })),
        ],
        onChange: (v) => {
          setDepartment(v);
          setPage(1);
        },
      },
      {
        id: 'category',
        label: isHi ? 'श्रेणी' : 'Board / Category',
        value: category,
        options: [
          { value: 'all', label: isHi ? 'सभी श्रेणियाँ' : 'All Categories' },
          ...(data?.facets.categories || []).map((c) => ({ value: c, label: c })),
        ],
        onChange: (v) => {
          setCategory(v);
          setPage(1);
        },
      },
      {
        id: 'qualification',
        label: isHi ? 'योग्यता' : 'Qualification',
        value: qualification,
        options: [
          { value: 'all', label: isHi ? 'सभी योग्यताएँ' : 'All Qualifications' },
          ...(data?.facets.qualifications || []).map((q) => ({ value: q, label: q })),
        ],
        onChange: (v) => {
          setQualification(v);
          setPage(1);
        },
      },
      {
        id: 'fee',
        label: isHi ? 'शुल्क' : 'Fee',
        value: fee,
        options: [
          { value: 'all', label: isHi ? 'सभी शुल्क' : 'Any Fee' },
          { value: 'free', label: isHi ? 'निःशुल्क (₹0)' : 'Free (₹0)' },
          { value: 'under_100', label: isHi ? '₹100 तक' : 'Up to ₹100' },
          { value: 'paid', label: isHi ? '₹100 से अधिक' : 'Paid (> ₹100)' },
        ],
        onChange: (v) => {
          setFee(v);
          setPage(1);
        },
      },
      {
        id: 'mode',
        label: isHi ? 'माध्यम' : 'Mode',
        value: mode,
        options: [
          { value: 'all', label: isHi ? 'सभी माध्यम' : 'Any Mode' },
          { value: 'online', label: 'Online' },
          { value: 'offline', label: 'Offline' },
          { value: 'both', label: 'Online & Offline' },
        ],
        onChange: (v) => {
          setMode(v);
          setPage(1);
        },
      },
    ],
    [lang, sector, stateFilter, department, category, qualification, fee, mode, data]
  );

  const sortOptions = useMemo(
    () => [
      { value: 'latest', label: isHi ? 'नवीनतम पहले' : 'Newest First' },
      { value: 'closing_soon', label: isHi ? 'अंतिम तिथि निकट' : 'Closing Soonest' },
      { value: 'updated', label: isHi ? 'हाल ही में अपडेट' : 'Recently Updated' },
      { value: 'oldest', label: isHi ? 'पुराने पहले' : 'Oldest First' },
    ],
    [lang]
  );

  const activeBoxMeta = type !== 'all' ? getJobBoxMeta(type as JobPostType) : null;
  const hasMore = Boolean(data && page < data.totalPages);

  return (
    <div className="mx-auto max-w-7xl overflow-x-clip px-2.5 py-3.5 sm:px-6 md:py-7" data-testid={`jobs-sector-${sector}`}>
      {isHubOverview ? (
        /* ==================== DYNAMIC MULTI-SECTOR JOBS HUB (3-COL PC / 1-COL MOBILE) ==================== */
        <>
          {/* Compact Top Search & Title Row */}
          <div className="mb-3.5 flex flex-col gap-2.5 sm:mb-5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-base font-bold leading-snug tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                {sector === 'private'
                  ? isHi
                    ? 'Private Jobs Hub — IT, Banking, WFH, Walk-In व Freshers'
                    : 'Private Jobs Hub — IT, Banking, WFH, Walk-In & Campus Drives'
                  : sector === 'technical'
                    ? isHi
                      ? 'Technical Jobs Hub — Govt (RRB ALP/JE, SSC JE, ISRO/PSU) व Private Engineering / ITI / Diploma'
                      : 'Technical Jobs Hub — Govt (RRB ALP/JE, SSC JE, ISRO/PSU) & Private Engineering / ITI / Diploma'
                    : sector === 'apprenticeship'
                      ? isHi
                        ? 'Apprenticeship Hub — Govt (Railway/DRDO/PSU) व Private (NAPS)'
                        : 'Apprenticeship Hub — Govt (Railway/DRDO/PSU) & Private (NAPS)'
                      : isHi
                        ? 'Govt Jobs Hub — Latest Updates, Offline Jobs, Last Date Soon, Sarkari Result व Yojana'
                        : 'Govt Jobs Hub — Latest Updates, Offline Jobs, Last Date Soon, Results & Yojana'}
              </h1>
              <p className="mt-0.5 text-[11.5px] leading-snug text-slate-600 dark:text-slate-400 sm:text-sm">
                {isHi
                  ? `${sectorMeta.labelHi} की सभी ${sectorBoxes.length} श्रेणियों के नवीनतम सत्यापित अपडेट्स — किसी भी शीर्षक पर क्लिक करके पूरा विवरण व आधिकारिक लिंक देखें।`
                  : `Verified updates across all ${sectorBoxes.length} ${sectorMeta.labelEn} boxes — click any title for full details, eligibility, and direct official links.`}
              </p>
            </div>

            <div className="relative w-full sm:w-72 shrink-0">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                aria-label={isHi ? 'Jobs, Result या Apprenticeship खोजें' : 'Search jobs, results, or apprenticeships'}
                placeholder={
                  sector === 'private'
                    ? isHi
                      ? 'IT, WFH, Banking, कंपनी खोजें...'
                      : 'Search IT, WFH, banking, walk-in...'
                    : sector === 'technical'
                      ? isHi
                        ? 'RRB ALP, JE, ISRO, ITI, Diploma, B.Tech खोजें...'
                        : 'Search RRB ALP, JE, ISRO, ITI, Diploma, B.Tech...'
                      : sector === 'apprenticeship'
                        ? isHi
                          ? 'Railway, DRDO, NAPS, Stipend खोजें...'
                          : 'Search Railway, DRDO, NAPS, trade...'
                        : isHi
                          ? 'Govt Job, Offline Form, Yojana खोजें...'
                          : 'Search govt jobs, offline form, last date...'
                }
                className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#007DA8] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-[#01E8FC]"
              />
            </div>
          </div>

          {/* v3.0 Expanded Pan-India Department (विभाग) Dropdown + Quick-Filter Rail */}
          <div className="mb-3.5 flex flex-wrap items-center gap-2 sm:mb-5">
            <label className="inline-flex shrink-0 items-center gap-1.5">
              <span className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400">
                {isHi ? 'विभाग:' : 'Dept:'}
              </span>
              <select
                aria-label={isHi ? 'विभाग चुनें' : 'Select Department'}
                data-testid="jobs-overview-department-select"
                value={department}
                onChange={(e) => {
                  setDepartment(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-[11px] font-bold text-slate-800 outline-none focus:border-[#007DA8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="all">{isHi ? 'सभी विभाग (All India)' : 'All Departments'}</option>
                {getSectorDepartments(sector).map((dept) => (
                  <option key={dept.key} value={dept.key}>
                    {isHi ? dept.labelHi : dept.labelEn}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {getSectorDepartments(sector).map((dept) => (
                <button
                  key={dept.key}
                  type="button"
                  onClick={() => {
                    setDepartment(dept.key);
                    setPage(1);
                  }}
                  className="h-7 shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-[#01E8FC] dark:hover:text-[#01E8FC] cursor-pointer whitespace-nowrap"
                >
                  {isHi ? dept.labelHi : dept.labelEn}
                </button>
              ))}
            </div>
          </div>

          {/* Sector Boxes Grid: 3-Col on Desktop/Tablet, 1-Col Stacked on Mobile */}
          {hubLoading && !hubData ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {sectorBoxes.map((box) => (
                <div
                  key={box.type}
                  className="h-80 animate-pulse rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:gap-5 md:grid-cols-3">
              {sectorBoxes.map((box) => {
                const items = hubData?.sections?.[box.type] || [];
                const isLatestUpdateBox = box.type === 'latest_job';
                const isUpcomingBox = box.type === 'upcoming_recruitment';
                const isLastDateBox = box.type === 'last_date_soon';
                const isOfflineBox = box.type === 'offline_jobs';
                const showLiveBoxHint = Boolean(
                  activeBoxActivity &&
                    activeBoxActivity.boxType === box.type &&
                    activeBoxActivity.expiresAt > nowMs
                );
                return (
                  <section
                    key={box.type}
                    aria-labelledby={`box-heading-${box.type}`}
                    data-testid={`job-hub-box-${box.type}`}
                    className="flex min-w-0 flex-col overflow-hidden rounded-lg border-[1.5px] border-[#007DA8]/75 bg-white shadow-xs transition-shadow hover:shadow-md dark:border-[#02AFCD]/50 dark:bg-slate-900"
                  >
                    {/* Header Bar — Uniform Crisp Cyan-Blue Across All Cards Including Offline Jobs & Last Date Soon */}
                    <div className="bg-[#007DA8] px-3 py-2 text-center sm:px-4 sm:py-2.5 dark:bg-[#014F6E]">
                      <h2 id={`box-heading-${box.type}`} className="font-display text-[15px] font-bold tracking-tight text-white sm:text-lg">
                        <button
                          type="button"
                          onClick={() => openCategory(box.type)}
                          className="w-full text-center text-white hover:underline underline-offset-4 cursor-pointer"
                        >
                          {isHi ? box.titleHi : box.titleEn}
                        </button>
                      </h2>
                    </div>

                    {/* Crisp Hairline-Separated Link List */}
                    <div className="flex-1 divide-y divide-slate-200/85 px-3 sm:px-3.5 dark:divide-slate-800">
                      {items.length === 0 ? (
                        <p className="py-8 text-center text-xs text-slate-500 sm:py-10 dark:text-slate-400">
                          {isHi ? 'जल्द नए अपडेट्स जोड़े जाएँगे।' : 'Fresh verified updates coming soon.'}
                        </p>
                      ) : (
                        items.map((job) => {
                          const boxState = evaluateJobBoxState(job, box.type);
                          const isDemoted = boxState.demoted;
                          const isNew = !isDemoted && isRecentlyPublished(job.publishedAt || job.createdAt);
                          const liveTag = getLiveStatusTag(job);
                          const deadline = getDeadlineInfo(job.lastDate);
                          const offlineFlag = isOfflineJob(job);
                          const showTag =
                            !isDemoted &&
                            boxState.showActiveTag &&
                            (isLatestUpdateBox || isUpcomingBox || Boolean(liveTag.label) || isNew);
                          const isVisited = visitedSlugs.has(job.slug);
                          const daysLeftText =
                            !isDemoted &&
                            deadline.daysLeft !== null &&
                            deadline.daysLeft >= 0 &&
                            deadline.daysLeft <= 3
                              ? deadline.daysLeft === 0
                                ? isHi
                                  ? 'आज अंतिम दिन!'
                                  : 'Last Day Today!'
                                : isHi
                                  ? `${deadline.daysLeft} दिन शेष`
                                  : `${deadline.daysLeft}d left`
                              : null;

                          return (
                            <div key={job.id} className="flex items-center gap-1">
                              <a
                                href={`/jobs/${job.slug}`}
                                data-visited={isVisited ? 'true' : 'false'}
                                data-demoted={isDemoted ? 'true' : 'false'}
                                onClick={(e) => {
                                  e.preventDefault();
                                  markJobVisited(job.slug);
                                  navigate(`/jobs/${job.slug}`);
                                }}
                                className={`group flex min-h-[34px] sm:min-h-[38px] min-w-0 flex-1 items-center justify-between gap-2 py-1.5 sm:py-2 text-[12px] sm:text-[13px] leading-snug transition-colors hover:text-[#007DA8] dark:hover:text-[#01E8FC] ${
                                  isDemoted
                                    ? 'font-medium text-slate-500 opacity-75 dark:text-slate-400'
                                    : isVisited
                                      ? 'font-medium text-slate-500 opacity-80 dark:text-slate-400'
                                      : 'font-semibold text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                <div className="min-w-0 flex-1">
                                  <span className="line-clamp-2 block break-words">
                                    {job.titleEn}
                                    {isLastDateBox && daysLeftText && (
                                      <span className="ml-1.5 inline-block rounded bg-red-100 px-1.5 py-0.5 align-baseline font-mono-tabular text-[10px] font-extrabold text-red-700 dark:bg-red-950/80 dark:text-red-300">
                                        {daysLeftText}
                                      </span>
                                    )}
                                    {!isDemoted && boxState.stageTagLabel && (
                                      <span className="ml-1.5 inline-block rounded bg-violet-100 px-1.5 py-0.5 align-baseline text-[10px] font-extrabold uppercase tracking-wide text-violet-800 dark:bg-violet-950/70 dark:text-violet-300">
                                        {boxState.stageTagLabel}
                                      </span>
                                    )}
                                    {!isDemoted && offlineFlag && !isOfflineBox && (
                                      <span className="ml-1.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 align-baseline text-[10px] font-extrabold uppercase text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                                        Offline Only
                                      </span>
                                    )}
                                    {sector === 'apprenticeship' && job.stipendRange && (
                                      <span className="ml-1.5 inline-block font-mono-tabular text-[10.5px] font-bold text-emerald-700 dark:text-emerald-400">
                                        · {job.stipendRange}
                                      </span>
                                    )}
                                    {sector === 'technical' && job.technicalBranch && (
                                      <span className="ml-1.5 inline-block rounded bg-cyan-50 px-1.5 py-0.5 align-baseline text-[10px] font-bold text-[#007DA8] dark:bg-cyan-950/60 dark:text-[#01E8FC]">
                                        {job.technicalBranch}
                                      </span>
                                    )}
                                    {!isDemoted && boxState.showActiveTag && (() => {
                                      const sourceTag = isLatestUpdateBox ? getJobSourceCategoryTag(job) : null;
                                      const isNew48h = isJobNewWithin48Hours(job);
                                      return (
                                        <>
                                          {sourceTag && !boxState.stageTagLabel && (
                                            <span
                                              className={`ml-1.5 inline-block align-baseline text-[10px] font-extrabold uppercase tracking-wide live-tag-word ${sourceTag.className}`}
                                            >
                                              {isHi ? sourceTag.labelHi : sourceTag.label}
                                            </span>
                                          )}
                                          {job.type === 'upcoming_recruitment' &&
                                            (job.expectedPreNotification ||
                                              (!job.officialNotificationUrl && /expected|calendar|upcoming/i.test(job.titleEn || ''))) && (
                                            <span className="ml-1.5 inline-block rounded bg-sky-100 px-1.5 py-0.5 align-baseline text-[9.5px] font-extrabold uppercase tracking-wide text-sky-800 dark:bg-sky-950/70 dark:text-sky-300">
                                              {isHi ? 'संभावित' : 'Expected'}
                                            </span>
                                          )}
                                          {isNew48h && !isLastDateBox && !boxState.stageTagLabel && (
                                            <span className="ml-1.5 inline-block rounded bg-emerald-500/15 px-1 py-0.5 align-baseline text-[9.5px] font-extrabold uppercase tracking-wider text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                                              NEW
                                            </span>
                                          )}
                                          {!sourceTag && !isNew48h && !boxState.stageTagLabel && showTag && !isLastDateBox && liveTag.label && (
                                            <span
                                              className={`ml-1.5 inline-block align-baseline text-[10.5px] font-extrabold uppercase tracking-wide live-tag-word ${
                                                liveTag.className || (isUpcomingBox ? 'live-tag-amber' : 'live-tag-cyan')
                                              }`}
                                            >
                                              {liveTag.label}
                                            </span>
                                          )}
                                        </>
                                      );
                                    })()}
                                  </span>
                                  {isDemoted && (boxState.historicalNoteHi || boxState.historicalNoteEn) ? (
                                    <span className="mt-0.5 block text-[10.5px] font-medium text-slate-400 dark:text-slate-500">
                                      {isHi ? boxState.historicalNoteHi : boxState.historicalNoteEn}
                                    </span>
                                  ) : (
                                    <MicroDateCaption
                                      date={job.publishedAt || job.createdAt}
                                      fallbackDate={job.updatedAt}
                                      lang={lang}
                                      className="mt-0.5"
                                    />
                                  )}
                                </div>
                              </a>
                              {liveEditMode && (
                                <div className="flex shrink-0 items-center gap-0.5">
                                  <button
                                    type="button"
                                    title="Edit Job"
                                    onClick={() => handleQuickEditJob(job)}
                                    className="rounded p-1 text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40 cursor-pointer"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    title="Delete Job"
                                    onClick={() => handleQuickDeleteJob(job)}
                                    className="rounded p-1 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Box Footer — Real Last Updated Date + Time on Left, View More on Right */}
                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/80 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/40">
                      {showLiveBoxHint && activeBoxActivity ? (
                        <span
                          data-testid={`job-box-live-hint-${box.type}`}
                          className="inline-flex min-w-0 items-center gap-1.5 truncate text-[11px] font-semibold text-[#007DA8] dark:text-[#01E8FC]"
                        >
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500 animate-pulse" />
                          <span className="truncate">
                            {isHi ? activeBoxActivity.hintHi : activeBoxActivity.hintEn}
                          </span>
                        </span>
                      ) : hubData?.lastUpdatedByBox?.[box.type] ? (
                        <span
                          data-testid={`job-box-last-updated-${box.type}`}
                          className="font-mono-tabular min-w-0 truncate text-[10.5px] font-semibold text-slate-500 dark:text-slate-400"
                        >
                          Updated · {formatCompactIstLastUpdated(hubData.lastUpdatedByBox[box.type])}
                        </span>
                      ) : (
                        <span aria-hidden="true" />
                      )}
                      <button
                        type="button"
                        onClick={() => openCategory(box.type)}
                        className="inline-flex min-h-[34px] shrink-0 items-center gap-1 text-xs font-bold text-slate-900 transition-colors hover:text-[#007DA8] dark:text-slate-100 dark:hover:text-[#01E8FC] cursor-pointer"
                      >
                        <span>{isHi ? 'और देखें' : 'View more'}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* ==================== EDITORIAL CATEGORY FEED (2-COL PC WITH RECENT POSTS / 1-COL MOBILE) ==================== */
        <>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <button
                type="button"
                onClick={resetFilters}
                className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>
                  {isHi
                    ? `${sectorMeta.labelHi} हब (${sectorBoxes.length} बॉक्स) पर वापस जाएँ`
                    : `Back to ${sectorMeta.labelEn} Hub (${sectorBoxes.length} Boxes)`}
                </span>
              </button>
              <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white sm:text-3xl">
                {activeBoxMeta
                  ? isHi
                    ? activeBoxMeta.titleHi
                    : activeBoxMeta.titleEn
                  : isHi
                    ? 'खोज व फ़िल्टर परिणाम'
                    : 'Search & Filter Results'}
              </h1>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 sm:mt-1 sm:text-sm">
                {isHi
                  ? 'आधिकारिक लिंक, तिथियाँ, शुल्क और संपूर्ण जानकारी — किसी भी लेख पर क्लिक कर पूरा विवरण पढ़ें।'
                  : 'Verified official announcements with structured dates, fees, and full TOC guides — click any post to read in full.'}
              </p>
            </div>
          </div>

          <ProFilterBar
            accent="blue"
            lang={lang}
            search={search}
            searchPlaceholder={
              isHi
                ? 'विभाग, पद, कंपनी, योजना या विज्ञापन संख्या खोजें...'
                : 'Search department, company, post, scheme, or advt no...'
            }
            onSearchChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            tabs={type === 'all' ? sectorTypeTabs.map((t) => ({ id: t.id, label: t.labelEn })) : []}
            activeTab={type}
            onTabChange={(tabId) => openCategory(tabId)}
            filters={filterGroups}
            sortOptions={sortOptions}
            sortValue={sort}
            onSortChange={(v) => {
              setSort(v);
              setPage(1);
            }}
            totalCount={data?.total}
            loading={loading}
            onResetAll={resetFilters}
          />

          {/* 2-Column Editorial Feed on PC (lg:grid-cols-12: 8-col Articles + 4-col Sticky Recent Posts) | 1-Column Stacked on Mobile */}
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left / Main Column: Editorial Thumbnail + Headline + Byline + Excerpt Feed */}
            <div className="min-w-0 lg:col-span-8">
              {loading && feedItems.length === 0 ? (
                <div className="space-y-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="h-44 animate-pulse rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900"
                    />
                  ))}
                </div>
              ) : feedItems.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-base font-semibold text-slate-900 dark:text-white">
                    {isHi ? 'कोई मिलती-जुलती पोस्ट नहीं मिली' : 'No matching posts found'}
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-4 rounded-lg bg-[#007DA8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#006285] cursor-pointer"
                  >
                    {isHi ? 'सभी 11 बॉक्स देखें' : 'Return to Jobs Hub'}
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {feedItems.map((job) => {
                    const typeInfo = getJobTypeLabel(job.type, lang);
                    const deadline = getDeadlineInfo(job.lastDate);
                    const saved = isBookmarked('job', job.id);
                    const authorDisplay =
                      isHi
                        ? job.authorNameHi || DEFAULT_AUTHOR_NAME_HI
                        : job.authorName || DEFAULT_AUTHOR_NAME_EN;
                    const bylineDate = formatBylineDate(job.publishedAt || job.createdAt);

                    return (
                      <article
                        key={job.id}
                        className="card-perf overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition-colors hover:border-[#007DA8]/60 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-[#01E8FC]/50"
                      >
                        <div className="flex flex-col sm:flex-row">
                          {/* Thumbnail Photo (Full-width top on Mobile, Left 240px on PC/Tablet) */}
                          <a
                            href={`/jobs/${job.slug}`}
                            onClick={(e) => {
                              e.preventDefault();
                              navigate(`/jobs/${job.slug}`);
                            }}
                            className="block shrink-0 sm:w-56 md:w-64"
                          >
                            <DepartmentBannerImage
                              job={job}
                              lang={lang}
                              variant="card"
                              className="h-full rounded-none sm:rounded-none"
                            />
                          </a>

                          {/* Editorial Card Body */}
                          <div className="flex min-w-0 flex-1 flex-col justify-between p-4 sm:p-5">
                            <div>
                              {/* Clean unboxed top metadata row */}
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div className="flex flex-wrap items-center gap-2">
                                  {(() => {
                                    const liveTag = getLiveStatusTag(job);
                                    return (
                                      <span
                                        className={`text-[11px] font-extrabold uppercase tracking-wide live-tag-word ${liveTag.className}`}
                                      >
                                        {type === 'latest_job' ? liveTag.label : typeInfo.text}
                                      </span>
                                    );
                                  })()}
                                  {job.sourceVerified && (
                                    <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                                      <CheckCircle2 className="h-3 w-3" />
                                      <span>{isHi ? 'सत्यापित' : 'Verified'}</span>
                                    </span>
                                  )}
                                  {job.type === 'upcoming_recruitment' &&
                                    (job.expectedPreNotification ||
                                      (!job.officialNotificationUrl && /expected|calendar|upcoming/i.test(job.titleEn || ''))) && (
                                    <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-sky-800 dark:bg-sky-950/70 dark:text-sky-300">
                                      {isHi ? 'संभावित (Pre-Notification)' : 'Expected / Pre-Notification'}
                                    </span>
                                  )}
                                  {isOfflineJob(job) && (
                                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                                      Offline Form
                                    </span>
                                  )}
                                  {job.apprenticeshipTrack && (
                                    <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-blue-800 dark:bg-blue-950/70 dark:text-blue-300">
                                      {job.apprenticeshipTrack === 'govt' ? 'Govt Apprentice' : 'Private Apprentice'}
                                    </span>
                                  )}
                                  {job.technicalBranch && (
                                    <span className="rounded bg-cyan-100 px-1.5 py-0.5 text-[10px] font-bold text-[#007DA8] dark:bg-cyan-950/70 dark:text-[#01E8FC]">
                                      {job.technicalBranch}
                                    </span>
                                  )}
                                  {job.stipendRange && (
                                    <span className="font-mono-tabular text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                                      {job.stipendRange}
                                    </span>
                                  )}
                                </div>
                                <span
                                  className={`font-mono-tabular font-semibold ${
                                    deadline.urgency === 'today' || deadline.urgency === 'soon'
                                      ? 'text-red-700 dark:text-red-400'
                                      : deadline.urgency === 'expired'
                                        ? 'text-slate-400'
                                        : 'text-emerald-700 dark:text-emerald-400'
                                  }`}
                                >
                                  {job.type === 'upcoming_recruitment'
                                    ? isHi
                                      ? 'आगामी'
                                      : 'Upcoming'
                                    : isHi
                                      ? deadline.labelHi
                                      : deadline.labelEn}
                                </span>
                              </div>

                              {/* Bold Clickable Article Headline (Smart Bilingual: crisp English title + natural Hindi body) */}
                              <div className="mt-2 flex items-start justify-between gap-2">
                                <h2 className="min-w-0 flex-1 font-display text-base font-bold leading-snug text-slate-900 dark:text-white sm:text-lg">
                                  <a
                                    href={`/jobs/${job.slug}`}
                                    data-visited={visitedSlugs.has(job.slug) ? 'true' : 'false'}
                                    onClick={(e) => {
                                      e.preventDefault();
                                      markJobVisited(job.slug);
                                      navigate(`/jobs/${job.slug}`);
                                    }}
                                    className={`block text-left transition-colors hover:text-[#007DA8] dark:hover:text-[#01E8FC] ${
                                      visitedSlugs.has(job.slug) ? 'text-slate-500 dark:text-slate-400' : ''
                                    }`}
                                  >
                                    {job.titleEn}
                                  </a>
                                </h2>
                                {liveEditMode && (
                                  <div className="flex shrink-0 items-center gap-1">
                                    <button
                                      type="button"
                                      title="Edit Job"
                                      onClick={() => handleQuickEditJob(job)}
                                      className="inline-flex items-center gap-1 rounded-md border border-amber-400/60 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-900 dark:bg-amber-950/50 dark:text-amber-200 cursor-pointer"
                                    >
                                      <Edit3 className="h-3 w-3" />
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      title="Delete Job"
                                      onClick={() => handleQuickDeleteJob(job)}
                                      className="inline-flex items-center gap-1 rounded-md border border-rose-400/60 bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700 dark:bg-rose-950/50 dark:text-rose-200 cursor-pointer"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                      Delete
                                    </button>
                                  </div>
                                )}
                              </div>

                              {/* Date + Author Byline: DD/MM/YYYY by Pravej Ahmad */}
                              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                                {bylineDate && <span className="font-mono-tabular">{bylineDate}</span>}
                                {bylineDate && <span className="mx-1.5">·</span>}
                                <span>
                                  {isHi ? `लेखक: ${authorDisplay}` : `by ${authorDisplay}`}
                                </span>
                              </p>

                              {/* Clean 2-Line Excerpt */}
                              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-[13px]">
                                {isHi ? job.summaryHi : job.summaryEn}
                              </p>
                            </div>

                            {/* Bottom Action Strip */}
                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                              <a
                                href={`/jobs/${job.slug}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  markJobVisited(job.slug);
                                  navigate(`/jobs/${job.slug}`);
                                }}
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC]"
                              >
                                <span>{isHi ? 'पूरा पढ़ें' : 'Read more'}</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </a>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setPreviewJob(job)}
                                  aria-label={isHi ? 'त्वरित झलक' : 'Quick preview'}
                                  title={isHi ? 'त्वरित झलक' : 'Quick view'}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-[#007DA8]/50 hover:text-[#007DA8] dark:border-slate-800 dark:text-slate-400 dark:hover:text-[#01E8FC] cursor-pointer"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    toggleBookmark({
                                      type: 'job',
                                      id: job.id,
                                      slug: job.slug,
                                      titleEn: job.titleEn,
                                      titleHi: job.titleHi,
                                      subtitle: job.organizationEn,
                                      cachedData: job,
                                    })
                                  }
                                  aria-label={saved ? 'Remove bookmark' : 'Save bookmark'}
                                  className={`flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer ${
                                    saved
                                      ? 'border-[#007DA8] bg-cyan-50 text-[#007DA8] dark:border-[#01E8FC] dark:bg-cyan-950/50 dark:text-[#01E8FC]'
                                      : 'border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400'
                                  }`}
                                >
                                  <Bookmark className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void shareItem(job.titleEn, `/jobs/${job.slug}`)}
                                  aria-label="Share post"
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 cursor-pointer"
                                >
                                  <Share2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                            <MicroDateCaption
                              date={job.publishedAt || job.createdAt}
                              fallbackDate={job.updatedAt}
                              lang={lang}
                            />
                          </div>
                        </div>
                      </article>
                    );
                  })}

                  {/* Progressive Load More Button */}
                  {hasMore && (
                    <div className="pt-2 text-center">
                      <button
                        type="button"
                        disabled={loadingMore}
                        onClick={() => setPage((p) => p + 1)}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#007DA8] px-6 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#006285] disabled:opacity-60 cursor-pointer"
                      >
                        <span>
                          {loadingMore
                            ? isHi
                              ? 'लोड हो रहा है...'
                              : 'Loading more...'
                            : isHi
                              ? 'और पोस्ट्स लोड करें (Load More)'
                              : 'Load More'}
                        </span>
                        <ChevronDown className="h-4 w-4" />
                      </button>
                      {data && (
                        <p className="mt-2 font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                          {isHi
                            ? `${data.total} में से ${feedItems.length} दिख रहे हैं`
                            : `Showing ${feedItems.length} of ${data.total} verified posts`}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Sticky Sidebar on PC (Below Feed on Mobile): Recent Posts Box */}
            <aside className="min-w-0 lg:col-span-4">
              <div className="space-y-6 lg:sticky lg:top-24">
                <RecentPostsWidget posts={data?.recentPosts || []} />
              </div>
            </aside>
          </div>
        </>
      )}

      {/* ==================== QUICK VIEW SLIDE-OVER DRAWER ==================== */}
      {previewJob && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewJob.titleEn}
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setPreviewJob(null)}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl dark:bg-[#0F172A]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold text-[#007DA8] dark:text-[#01E8FC]">
                  {isHi ? previewJob.organizationHi : previewJob.organizationEn}
                </p>
                <h2 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
                  {isHi ? previewJob.titleHi : previewJob.titleEn}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewJob(null)}
                aria-label="Close quick view"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 text-sm">
              <DepartmentBannerImage job={previewJob} lang={lang} variant="card" />

              <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                {isHi ? previewJob.summaryHi : previewJob.summaryEn}
              </p>

              <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <dt className="text-slate-500">{isHi ? 'विवरण / पद' : 'Posts / Scope'}</dt>
                  <dd className="mt-0.5 font-mono-tabular font-bold text-slate-900 dark:text-white">
                    {previewJob.totalVacancies}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">{isHi ? 'अंतिम तिथि' : 'Last Date'}</dt>
                  <dd className="mt-0.5 font-mono-tabular font-bold text-slate-900 dark:text-white">
                    {formatSafeDate(previewJob.lastDate, lang)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">{isHi ? 'पात्रता / आयु' : 'Age / Eligibility'}</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">{previewJob.ageLimit}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">{isHi ? 'वेतन / लाभ' : 'Salary / Benefit'}</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">{previewJob.salaryRange}</dd>
                </div>
              </dl>

              {previewJob.importantDates.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {isHi ? 'महत्वपूर्ण तिथियाँ' : 'Important Dates'}
                  </h3>
                  <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                    {previewJob.importantDates.map((d, idx) => (
                      <li key={idx} className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className="text-slate-600 dark:text-slate-300">{isHi ? d.labelHi : d.labelEn}</span>
                        <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                          {formatSafeDate(d.value, lang)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {sanitizeUrl(previewJob.applyOnlineUrl) && (
                  <a
                    href={sanitizeUrl(previewJob.applyOnlineUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#007DA8] px-4 text-xs font-semibold text-white hover:bg-[#006285]"
                  >
                    <span>{isHi ? getJobBoxMeta(previewJob.type).actionLabelHi : getJobBoxMeta(previewJob.type).actionLabelEn}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                {sanitizeUrl(previewJob.officialNotificationUrl) && (
                  <a
                    href={sanitizeUrl(previewJob.officialNotificationUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100"
                  >
                    <span>{isHi ? 'नोटिफ़िकेशन' : 'Official Notice'}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>

            <div className="border-t border-slate-200 p-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  const target = previewJob.slug;
                  setPreviewJob(null);
                  navigate(`/jobs/${target}`);
                }}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#00122E] text-xs font-semibold text-white hover:bg-[#007DA8] dark:bg-[#007DA8] dark:hover:bg-[#006285] cursor-pointer"
              >
                <span>{isHi ? 'संपूर्ण विवरण व TOC पेज खोलें' : 'Open Full Article & TOC Page'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
