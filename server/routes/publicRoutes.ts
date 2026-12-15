import express, { type Request, type Response, type Router } from 'express';
import type { CaPeriodType, CurrentAffairPost, JobPost, JobPostType, JobSector, PublicLiveStatusPayload } from '../../shared/types';
import {
  buildAutoRolledUpCompilations,
  buildChunkRanges,
  formatMonthKeyLabel,
  formatSarvamReadableDate,
  getIstDateStrings,
} from '../../shared/caRollup';
import {
  buildOfflineCurrentAffairsHtml,
  buildStandaloneMockTestHtml,
  CA_PERIOD_META,
  CA_TOPIC_CATEGORIES,
  formatReadableDigestDate,
  pickThemeForDate,
} from '../../shared/currentAffairs';
import { buildOfflineClassNoteHtml, buildOfflineSubjectHtml } from '../../shared/examPrep';
import { synthesizeSubjectChapterCatalog } from '../../shared/ncertChapters';
import {
  evaluateJobBoxState,
  getJobSector,
  getSectorHubBoxes,
  isJobProcessCompleted,
  isLastDateSoonJob,
  isNewRecruitmentBoxJob,
  isTechnicalJob,
  matchesSectorView,
  parseJobSector,
  sortJobsByDaysLeftAsc,
  sortJobsForBox,
} from '../../shared/jobCategories';
import { runPortalSearch } from '../../shared/searchEngine';
import { NEXTGENERA_TEAM_DIRECTORY } from '../../shared/teamDirectory';
import { getDeadlineInfo, normalizeForDedup } from '../../shared/utils';
import { sortJobsNewestFirst } from '../../shared/v26Rules';
import {
  AI_HUB_SUBJECTS,
  AI_MODEL_CATEGORIES,
  filterAiModels,
  filterAiTopics,
  getAiHubStats,
} from '../../shared/v30AiHubCatalog';
import {
  EXPANDED_DEPARTMENT_CATALOG,
  getJobSourceCategoryTag,
  getSectorDepartments,
  isJobNewWithin48Hours,
  isMirroredIntoLatestUpdates,
  matchJobDepartment,
} from '../../shared/v30Rules';
import { APP_BUILD_ID, APP_VERSION } from '../../shared/version';
import type { AuthService } from '../services/authService';
import type { PortalDataStore } from '../services/dataStore';

/**
 * Helper: Serves cached JSON with ETag (304 Not Modified) and Zero DB reads.
 */
function serveCachedJson<T>(
  req: Request,
  res: Response,
  store: PortalDataStore,
  cacheKey: string,
  bucket: string,
  compute: () => T
): void {
  let hit = store.cache.get<T>(cacheKey);
  if (hit) {
    store.quota.recordPublicCacheHit();
    res.setHeader('X-Cache', 'HIT');
  } else {
    store.quota.recordPublicCacheMiss();
    hit = store.cache.set(cacheKey, bucket, compute());
    res.setHeader('X-Cache', 'MISS');
  }

  res.setHeader('ETag', hit.etag);
  res.setHeader('Cache-Control', 'no-cache, must-revalidate, max-age=0');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Surrogate-Control', 'no-store');

  if (req.headers['if-none-match'] === hit.etag) {
    res.status(304).end();
    return;
  }

  res.json(hit.value);
}

/**
 * Strips any internal-only fields so Public APIs NEVER leak private metadata.
 */
function toPublicJob<T extends { aiModel?: string }>(job: T): Omit<T, 'aiModel'> {
  const { aiModel: _ai, ...safe } = job;
  return safe;
}

/**
 * Strips internal-only fields AND forces pinned=false on Jobs so all Jobs tabs remain strictly Latest-First.
 */
function toPublicJobPost<T extends JobPost>(job: T): Omit<T, 'aiModel'> & { isNew48h: boolean; sourceCategoryTag: string } {
  const { aiModel: _ai, ...safe } = job;
  const tagMeta = getJobSourceCategoryTag(job);
  return {
    ...safe,
    pinned: false,
    isNew48h: isJobNewWithin48Hours(job),
    sourceCategoryTag: job.sourceCategoryTag || tagMeta.label,
  };
}

function getNewestTs(item: { publishedAt?: string; createdAt?: string; updatedAt?: string }): number {
  return Date.parse(item.publishedAt || item.createdAt || item.updatedAt || '') || 0;
}

function getUpdatedTs(item: { updatedAt?: string; publishedAt?: string; createdAt?: string }): number {
  return Date.parse(item.updatedAt || item.publishedAt || item.createdAt || '') || 0;
}

function sortPinnedNewestFirst<T extends { pinned?: boolean; publishedAt?: string; createdAt?: string; updatedAt?: string }>(
  items: T[],
  sortMode = 'latest'
): T[] {
  return [...items].sort((a, b) => {
    const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
    if (pinDiff !== 0) return pinDiff;
    if (sortMode === 'oldest') {
      return getNewestTs(a) - getNewestTs(b);
    }
    if (sortMode === 'updated') {
      return getUpdatedTs(b) - getUpdatedTs(a);
    }
    return getNewestTs(b) - getNewestTs(a);
  });
}

export function createPublicRouter(store: PortalDataStore, auth?: AuthService): Router {
  const router = express.Router();

  // NextGenEra Team live 30-minute Online/Offline presence (driven strictly by real MCP API key activity)
  router.get('/api/public/team', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-cache');
    const members = auth
      ? auth.getTeamLivePresence()
      : NEXTGENERA_TEAM_DIRECTORY.map((m) => ({
          ...m,
          isOnline: false,
          lastActiveAt: null,
          dailyCalls: 0,
          assignedKeyCount: 0,
        }));
    const onlineCount = members.filter((m) => m.isOnline).length;
    res.json({
      members,
      onlineCount,
      totalCount: members.length,
      onlineWindowMinutes: 30,
      checkedAt: new Date().toISOString(),
    });
  });

  // Strictly sanitized Public Live Status (ZERO AI model names, ZERO internal tools, ZERO key IDs)
  router.get('/api/public/live-status', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.json(store.getPublicLiveStatus());
  });

  // Strictly sanitized Public Live SSE stream (pauses cleanly when tab disconnects)
  router.get('/api/public/live-events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    // Send initial sanitized snapshot immediately
    res.write(`event: live_status\ndata: ${JSON.stringify(store.getPublicLiveStatus())}\n\n`);

    const onLiveEvent = (payload: PublicLiveStatusPayload) => {
      res.write(`event: live_status\ndata: ${JSON.stringify(payload)}\n\n`);
    };
    store.events.on('public_live_event', onLiveEvent);

    const heartbeat = setInterval(() => {
      res.write(`: hb ${Date.now()}\n\n`);
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      store.events.off('public_live_event', onLiveEvent);
    });
  });

  // Health endpoint (public safe diagnostics only)
  router.get('/api/health', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.json({
      status: 'ok',
      version: APP_VERSION,
      buildId: APP_BUILD_ID,
      uptimeSec: Math.round(process.uptime()),
      cacheEntries: store.cache.size(),
      database: 'ready',
    });
  });

  // Single lightweight cached Home payload (multi-section pools for dynamic rotating & trending showcase)
  router.get('/api/public/home', (req: Request, res: Response) => {
    serveCachedJson(req, res, store, 'public:home:v23', 'home', () => {
      const settings = store.getSettings();
      const jobs = sortJobsNewestFirst(store.getAllJobs(false), 'latest');
      const currentAffairs = sortPinnedNewestFirst(store.getAllCurrentAffairs(false), 'latest');
      const videos = sortPinnedNewestFirst(store.getAllVideos(false), 'latest');
      const modules = store.getModules(true);
      const dynamicEntries = sortPinnedNewestFirst(store.getDynamicEntries(undefined, false), 'latest');
      const examSubjects = store.getExamSubjects(false);
      const fullLengthMocks = store
        .getCaMockTests(false)
        .filter((m) => m.mockType === 'full_length_exam' || m.isFullLength === true)
        .slice(0, 8)
        .map((m) => ({
          id: m.id,
          slug: m.slug,
          titleEn: m.titleEn,
          titleHi: m.titleHi,
          targetExamName: m.examTag || m.category || 'Competitive Exam',
          questionCount: m.questions?.length || 0,
          durationMinutes: m.durationMinutes,
          negativeMarking: m.defaultNegativeMarking ?? 0,
          updatedAt: m.updatedAt,
        }));
      const classNotes = sortPinnedNewestFirst(
        store.getSubjectStudyItems(undefined, 'class_notes', false),
        'latest'
      )
        .slice(0, 8)
        .map((cn) => ({
          id: cn.id,
          slug: cn.slug,
          subjectSlug: cn.subjectSlug,
          titleEn: cn.titleEn,
          titleHi: cn.titleHi,
          teacherName: cn.teacherName,
          classNumber: cn.classNumber,
          classDate: cn.classDate,
          updatedAt: cn.updatedAt,
        }));

      const govtJobs = sortJobsForBox(
        jobs.filter((j) => matchesSectorView(j, 'govt') && !isLastDateSoonJob(j).matches),
        'latest_job'
      );
      const privateJobs = sortJobsForBox(jobs.filter((j) => matchesSectorView(j, 'private')), 'latest_job');
      const technicalJobs = sortJobsForBox(jobs.filter((j) => isTechnicalJob(j)), 'latest_job');
      const apprenticeshipJobs = sortJobsForBox(jobs.filter((j) => matchesSectorView(j, 'apprenticeship')), 'latest_job');
      const activeNewRecruitments = sortJobsForBox(
        jobs.filter((j) => isNewRecruitmentBoxJob(j) && !isJobProcessCompleted(j)),
        'new_recruitment'
      );
      const activeFeaturedJobs = sortJobsForBox(jobs, 'latest_job');

      const urgentJobs = sortJobsByDaysLeftAsc(jobs.filter((j) => isLastDateSoonJob(j).matches))
        .slice(0, 10)
        .map(toPublicJobPost);

      const aiHubModels = store.getAiHubModels();
      const aiHubTopics = store.getAiHubTopics();
      const aiHubStats = getAiHubStats(aiHubModels, aiHubTopics);
      const featuredModels = aiHubModels.filter((m) => m.isFeatured);
      const daySeed = Math.floor(Date.now() / (24 * 60 * 60 * 1000));
      const aiModelOfDay = featuredModels.length > 0 ? featuredModels[daySeed % featuredModels.length] : aiHubModels[0];

      return {
        brand: {
          name: settings.brandName,
          taglineEn: settings.taglineEn,
          taglineHi: settings.taglineHi,
          version: APP_VERSION,
        },
        counts: {
          jobs: jobs.length,
          latestJobs: govtJobs.filter((j) => isMirroredIntoLatestUpdates(j.type)).length,
          newRecruitments: activeNewRecruitments.length,
          upcomingRecruitments: jobs.filter((j) => j.type === 'upcoming_recruitment' && !isJobProcessCompleted(j)).length,
          admitCards: jobs.filter((j) => j.type === 'admit_card' && !isJobProcessCompleted(j)).length,
          results: jobs.filter((j) => j.type === 'result' && !isJobProcessCompleted(j)).length,
          answerKeys: jobs.filter((j) => j.type === 'answer_key' && !isJobProcessCompleted(j)).length,
          syllabus: jobs.filter((j) => j.type === 'syllabus').length,
          privateJobs: privateJobs.length,
          technicalJobs: technicalJobs.length,
          apprenticeships: apprenticeshipJobs.length,
          currentAffairs: currentAffairs.length,
          examSubjects: examSubjects.length,
          fullLengthMocks: fullLengthMocks.length,
          classNotes: classNotes.length,
          videos: videos.length,
          modules: modules.length,
          aiHubModels: aiHubStats.totalModels,
          aiHubTopics: aiHubStats.totalTopics,
        },
        aiHubStats,
        aiModelOfDay,
        lastUpdatedByCategory: store.getDashboardCategoryFreshness(),
        urgentJobs,
        latestJobs: govtJobs.filter((j) => isMirroredIntoLatestUpdates(j.type)).slice(0, 12).map(toPublicJobPost),
        newRecruitments: activeNewRecruitments.slice(0, 8).map(toPublicJobPost),
        upcomingRecruitments: jobs
          .filter((j) => j.type === 'upcoming_recruitment' && !isJobProcessCompleted(j))
          .slice(0, 8)
          .map(toPublicJobPost),
        admitCards: sortJobsForBox(jobs.filter((j) => j.type === 'admit_card'), 'admit_card')
          .slice(0, 8)
          .map(toPublicJobPost),
        results: sortJobsForBox(jobs.filter((j) => j.type === 'result'), 'result')
          .slice(0, 8)
          .map(toPublicJobPost),
        privateJobs: privateJobs.slice(0, 10).map(toPublicJobPost),
        technicalJobs: technicalJobs.slice(0, 10).map(toPublicJobPost),
        apprenticeships: apprenticeshipJobs.slice(0, 10).map(toPublicJobPost),
        featuredJobs: activeFeaturedJobs.slice(0, 12).map(toPublicJobPost),
        todayCurrentAffairs: currentAffairs.slice(0, 10).map(toPublicJob),
        examSubjects: examSubjects.slice(0, 10).map((s) => ({
          slug: s.slug,
          nameEn: s.nameEn,
          nameHi: s.nameHi,
          descriptionEn: s.descriptionEn,
          descriptionHi: s.descriptionHi,
          accentColor: s.accentColor,
        })),
        fullLengthMocks,
        classNotes,
        latestVideos: videos.slice(0, 4).map(toPublicJob),
        modules: modules.map((m) => ({
          ...m,
          entryCount: dynamicEntries.filter((e) => e.moduleKey === m.key).length,
        })),
      };
    });
  });

  // Single ultra-fast cached 4-Sector Jobs Hub payload (Govt Jobs, Private Jobs, Technical Jobs [cross-mirrored], Apprenticeship)
  router.get('/api/public/jobs-hub', (req: Request, res: Response) => {
    const sector: JobSector = parseJobSector(String(req.query.sector || 'govt'));
    const requestedPerBox = Number(req.query.perBox);
    const maxCap =
      Number.isFinite(requestedPerBox) && requestedPerBox > 0
        ? Math.min(Math.max(Math.floor(requestedPerBox), 1), 15)
        : 15;
    serveCachedJson(req, res, store, `jobs:hub:v8:${sector}:${maxCap}`, 'jobs', () => {
      const now = new Date();
      const allPublished = sortJobsNewestFirst(store.getAllJobs(false), 'latest');
      const sectorCounts: Record<JobSector, number> = {
        govt: allPublished.filter((j) => matchesSectorView(j, 'govt')).length,
        private: allPublished.filter((j) => matchesSectorView(j, 'private')).length,
        technical: allPublished.filter((j) => isTechnicalJob(j)).length,
        apprenticeship: allPublished.filter((j) => matchesSectorView(j, 'apprenticeship')).length,
      };
      const sorted = allPublished.filter((j) => matchesSectorView(j, sector));
      const sectorBoxes = getSectorHubBoxes(sector);
      const sections: Partial<Record<JobPostType, Array<Omit<JobPost, 'aiModel'>>>> = {};
      const counts: Partial<Record<JobPostType, number>> = {};
      const lastUpdatedByBox: Partial<Record<JobPostType, string>> = {};

      const maxIsoOf = (list: JobPost[]): string | undefined => {
        let bestMs = 0;
        let bestIso: string | undefined;
        for (const item of list) {
          const iso = item.updatedAt || item.publishedAt || item.createdAt;
          const ms = Date.parse(iso || '') || 0;
          if (ms > bestMs) {
            bestMs = ms;
            bestIso = iso;
          }
        }
        return bestIso;
      };

      for (const boxMeta of sectorBoxes) {
        const boxType = boxMeta.type;
        const boxLimit = Math.min(boxMeta.hubDefaultCount, maxCap, 15);
        // v3.2.0 Unified Lifecycle Box Routing & Non-Destructive Active-First Sorting:
        // - `new_recruitment` populated across ALL 4 sectors (never 0!)
        // - `last_date_soon` shows 0..3d active forms on top, expired demoted cleanly below (no deletion)
        // - `admit_card` & `answer_key` show active on top, passed stages demoted quietly below
        // - `latest_job` includes all mirrored updates (newest active on top, expired/completed demoted below)
        const matching = sorted.filter((j) => evaluateJobBoxState(j, boxType, now).included);
        const ordered = sortJobsForBox(matching, boxType, now);
        counts[boxType] = ordered.length;
        lastUpdatedByBox[boxType] = maxIsoOf(ordered);
        sections[boxType] = ordered.slice(0, boxLimit).map(toPublicJobPost);
      }

      const settings = store.getSettings();
      const departments = getSectorDepartments(sector).map((d) => ({
        key: d.key,
        labelEn: d.labelEn,
        labelHi: d.labelHi,
        count: sorted.filter((j) => matchJobDepartment(j, d.key)).length,
      }));
      return {
        sector,
        sectorCounts,
        total: sorted.length,
        perBox: maxCap,
        counts,
        departments,
        lastUpdatedByBox,
        sections,
        socialLinks: settings.socialLinks || {},
      };
    });
  });

  // Jobs listing with 4-sector support (incl. cross-mirrored Technical Jobs), virtual Offline/Last-Date-Soon filters & pagination
  router.get('/api/public/jobs', (req: Request, res: Response) => {
    const rawSector = String(req.query.sector || 'all').trim().toLowerCase();
    const sector: JobSector | 'all' =
      rawSector === 'govt' || rawSector === 'private' || rawSector === 'technical' || rawSector === 'apprenticeship'
        ? rawSector
        : 'all';
    const type = String(req.query.type || 'all');
    const state = String(req.query.state || 'all');
    const qualification = String(req.query.qualification || 'all');
    const category = String(req.query.category || 'all');
    const department = String(req.query.department || 'all');
    const mode = String(req.query.mode || 'all');
    const fee = String(req.query.fee || 'all');
    const search = normalizeForDedup(String(req.query.search || ''));
    const sort = String(req.query.sort || (type === 'last_date_soon' ? 'closing_soon' : 'latest'));
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 50);

    const cacheKey = `jobs:v6:${sector}:${type}:${state}:${qualification}:${category}:${department}:${mode}:${fee}:${search}:${sort}:${page}:${limit}`;
    serveCachedJson(req, res, store, cacheKey, 'jobs', () => {
      const now = new Date();
      const allGlobal = store.getAllJobs(false);
      const all = sector === 'all' ? allGlobal : allGlobal.filter((j) => matchesSectorView(j, sector));
      const deptList = sector === 'all' ? EXPANDED_DEPARTMENT_CATALOG : getSectorDepartments(sector);
      const facets = {
        states: Array.from(new Set(all.map((j) => j.state).filter(Boolean))).sort(),
        categories: Array.from(new Set(all.map((j) => j.category).filter(Boolean))).sort(),
        qualifications: Array.from(new Set(all.map((j) => j.qualification).filter(Boolean))).sort(),
        departments: deptList.map((d) => ({
          key: d.key,
          labelEn: d.labelEn,
          labelHi: d.labelHi,
          count: all.filter((j) => matchJobDepartment(j, d.key)).length,
        })),
      };

      const extractMaxFee = (summary: string, details: Array<{ amount: string }>): number | null => {
        const combined = [summary, ...details.map((d) => d.amount)].join(' ');
        if (/\b(free|nil|exempt|no fee|0\/-|₹\s*0\b)/i.test(summary) && !/[1-9]\d{1,4}/.test(summary)) {
          return 0;
        }
        const nums = Array.from(combined.matchAll(/(?:₹|rs\.?|inr)?\s*(\d{1,5})(?:\/-)?/gi))
          .map((m) => Number(m[1]))
          .filter((n) => Number.isFinite(n));
        if (nums.length === 0) return null;
        return Math.max(...nums);
      };

      let filtered = all.filter((j) => {
        if (type !== 'all') {
          if (!evaluateJobBoxState(j, type as JobPostType, now).included) return false;
        }
        if (state !== 'all' && j.state.toLowerCase() !== state.toLowerCase()) return false;
        if (qualification !== 'all' && j.qualification.toLowerCase() !== qualification.toLowerCase()) return false;
        if (category !== 'all' && j.category.toLowerCase() !== category.toLowerCase()) return false;
        if (department !== 'all' && !matchJobDepartment(j, department)) return false;
        if (mode !== 'all' && j.applicationMode !== mode) return false;
        if (fee !== 'all') {
          const maxFee = extractMaxFee(j.applicationFeeSummary || '', j.feeDetails || []);
          const hasFreeWord = /\b(free|nil|exempt|no fee|₹\s*0\b)/i.test(
            `${j.applicationFeeSummary} ${(j.feeDetails || []).map((d) => d.amount).join(' ')}`
          );
          if (fee === 'free' && !(maxFee === 0 || (hasFreeWord && (maxFee === null || maxFee === 0)))) {
            return false;
          }
          if (fee === 'under_100' && !(maxFee !== null && maxFee <= 100)) {
            return false;
          }
          if (fee === 'paid' && !(maxFee !== null && maxFee > 0)) {
            return false;
          }
        }
        if (search) {
          const hay = normalizeForDedup(
            `${j.titleEn} ${j.titleHi} ${j.organizationEn} ${j.organizationHi} ${j.category} ${j.state} ${j.qualification} ${j.advtNo}`
          );
          if (!hay.includes(search)) return false;
        }
        return true;
      });

      if (type === 'last_date_soon' || sort === 'closing_soon') {
        filtered = sortJobsByDaysLeftAsc(filtered, now);
      } else if (type !== 'all' && sort === 'latest') {
        filtered = sortJobsForBox(filtered, type as JobPostType, now);
      } else {
        const safeSort: 'latest' | 'oldest' | 'updated' =
          sort === 'oldest' || sort === 'updated' ? sort : 'latest';
        filtered = sortJobsNewestFirst(filtered, safeSort);
      }

      const total = filtered.length;
      const start = (page - 1) * limit;
      const items = filtered.slice(start, start + limit).map(toPublicJobPost);
      const recentPosts = sortJobsNewestFirst(all, 'latest').slice(0, 5).map(toPublicJobPost);
      const settings = store.getSettings();

      return {
        sector,
        items,
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        facets,
        recentPosts,
        socialLinks: settings.socialLinks || {},
      };
    });
  });

  // Single Job Detail
  router.get('/api/public/jobs/:slug', (req: Request, res: Response) => {
    const slug = String(req.params.slug || '');
    const job = store.getAllJobs(false).find((j) => j.slug === slug);
    if (!job) {
      res.status(404).json({ error: 'Job not found' });
      return;
    }
    serveCachedJson(req, res, store, `job:${slug}`, 'jobs', () => {
      const allJobs = sortJobsNewestFirst(store.getAllJobs(false), 'latest');
      const relatedVideo = job.relatedVideoSlug
        ? store.getAllVideos(false).find((v) => v.slug === job.relatedVideoSlug)
        : null;
      const relatedCa = job.relatedCurrentAffairSlug
        ? store.getAllCurrentAffairs(false).find((c) => c.slug === job.relatedCurrentAffairSlug)
        : null;
      const recentPosts = allJobs.filter((j) => j.slug !== job.slug).slice(0, 5).map(toPublicJobPost);
      const sameCategory = allJobs.filter((j) => j.slug !== job.slug && j.type === job.type);
      const fallbackOthers = allJobs.filter((j) => j.slug !== job.slug && j.type !== job.type);
      const relatedPosts = [...sameCategory, ...fallbackOthers].slice(0, 4).map(toPublicJobPost);
      const settings = store.getSettings();
      return {
        job: toPublicJobPost(job),
        relatedVideo: relatedVideo ? toPublicJob(relatedVideo) : null,
        relatedCurrentAffair: relatedCa ? toPublicJob(relatedCa) : null,
        recentPosts,
        relatedPosts,
        socialLinks: settings.socialLinks || {},
      };
    });
  });

  // Current Affairs Hub (2-Column Editorial Hub + Paginated 20-Day Level-1 Date Digests + Sidebar Data)
  router.get('/api/public/current-affairs/hub', (req: Request, res: Response) => {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 30);
    const cacheKey = `ca:hub:v16:${page}:${limit}`;
    serveCachedJson(req, res, store, cacheKey, 'current_affairs', () => {
      const allPosts = sortPinnedNewestFirst(store.getAllCurrentAffairs(false), 'latest');
      const customDigests = store.getCaDateDigests();
      const digestByDate = new Map(customDigests.map((d) => [d.date, d]));

      // Group published articles by YYYY-MM-DD date (newest date first)
      const groupedByDate = new Map<string, CurrentAffairPost[]>();
      for (const post of allPosts) {
        if (!post.date) continue;
        const arr = groupedByDate.get(post.date) || [];
        arr.push(post);
        groupedByDate.set(post.date, arr);
      }

      const allDates = Array.from(new Set([...groupedByDate.keys(), ...digestByDate.keys()])).sort((a, b) =>
        b.localeCompare(a)
      );

      const verbatimScopeSet = new Set(store.listCaVerbatimHtmls().map((v) => v.scopeKey));

      const allDigests = allDates.map((date) => {
        const dayPosts = groupedByDate.get(date) || [];
        const custom = digestByDate.get(date);
        const categories = Array.from(new Set(dayPosts.map((p) => p.category).filter(Boolean))).slice(0, 4);
        const totalMcqs = dayPosts.reduce((acc, p) => acc + (p.mcqs?.length || 0), 0);
        const topHeadlinesEn = dayPosts.slice(0, 3).map((p) => p.headlineEn);
        const topHeadlinesHi = dayPosts.slice(0, 3).map((p) => p.headlineHi || p.headlineEn);
        const leadPhotoPost = dayPosts.find((p) => Boolean(p.imageUrl));
        const coverImageUrl = custom?.imageUrl || leadPhotoPost?.imageUrl;
        const coverImageAlt = custom?.imageAlt || leadPhotoPost?.imageAlt || leadPhotoPost?.headlineEn;
        const readableEn = formatSarvamReadableDate(date);
        const lastUpdatedAt = (() => {
          let best = Date.parse(custom?.updatedAt || '') || 0;
          let iso = custom?.updatedAt;
          for (const p of dayPosts) {
            const pIso = p.updatedAt || p.publishedAt || p.createdAt;
            const ms = Date.parse(pIso || '') || 0;
            if (ms > best) {
              best = ms;
              iso = pIso;
            }
          }
          return iso || null;
        })();
        return {
          date,
          readableDateEn: readableEn,
          readableDateHi: formatReadableDigestDate(date, 'hi'),
          titleEn: custom?.titleEn || `Daily Current Affairs — ${readableEn}`,
          titleHi: custom?.titleHi || `डेली करंट अफेयर्स — ${formatReadableDigestDate(date, 'hi')}`,
          highlightEn:
            custom?.highlightEn ||
            topHeadlinesEn[0] ||
            'Verified Daily Current Affairs Analysis, Static GK & Practice MCQs',
          highlightHi:
            custom?.highlightHi ||
            topHeadlinesHi[0] ||
            'दैनिक समाचार विश्लेषण, स्टैटिक जीके व अभ्यास प्रश्न',
          badgeLabel: custom?.badgeLabel,
          theme: custom?.theme || pickThemeForDate(date),
          imageUrl: custom?.imageUrl,
          imageAlt: coverImageAlt,
          imageOverlayText: custom?.imageOverlayText || leadPhotoPost?.imageOverlayText,
          coverImageUrl,
          articleCount: dayPosts.length,
          mcqCount: totalMcqs,
          categories,
          topHeadlinesEn,
          topHeadlinesHi,
          hasVerbatimHtml: verbatimScopeSet.has(`date:${date}`),
          lastUpdatedAt,
        };
      });

      const totalDates = allDigests.length;
      const start = (page - 1) * limit;
      const dailyDigests = allDigests.slice(start, start + limit);

      const importantPosts = allPosts
        .filter((p) => p.important || p.pinned)
        .sort(
          (a, b) =>
            (a.importanceRank ?? 999) - (b.importanceRank ?? 999) ||
            (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) ||
            getNewestTs(b) - getNewestTs(a)
        )
        .slice(0, 20)
        .map(toPublicJob);

      const dailyQuizSample = allPosts
        .flatMap((p) =>
          (p.mcqs || []).map((m) => ({
            ...m,
            sourceSlug: p.slug,
            sourceDate: p.date,
            category: p.category,
            headlineEn: p.headlineEn,
          }))
        )
        .slice(0, 12);

      const rolledUp = buildAutoRolledUpCompilations(allPosts, store.getCaCompilations(false), verbatimScopeSet);
      const compilations = rolledUp.map((c) => {
        const { articles: compArticles, ...safeComp } = toPublicJob(c);
        let bestMs = Date.parse(c.updatedAt || '') || 0;
        let lastUpdatedAt = c.updatedAt || null;
        for (const art of compArticles || []) {
          const iso = art.updatedAt || art.publishedAt || art.createdAt;
          const ms = Date.parse(iso || '') || 0;
          if (ms > bestMs) {
            bestMs = ms;
            lastUpdatedAt = iso;
          }
        }
        return {
          ...safeComp,
          resolvedArticleCount: c.resolvedArticleCount,
          lastUpdatedAt,
        };
      });

      const mockTests = store.getCaMockTests(false).map((t) => ({
        id: t.id,
        slug: t.slug,
        titleEn: t.titleEn,
        titleHi: t.titleHi,
        descriptionEn: t.descriptionEn,
        descriptionHi: t.descriptionHi,
        category: t.category,
        examTag: t.examTag,
        durationMinutes: t.durationMinutes,
        defaultNegativeMarking: t.defaultNegativeMarking,
        marksPerQuestion: t.marksPerQuestion,
        questionCount: t.questions.length,
        pinned: Boolean(t.pinned),
        updatedAt: t.updatedAt,
      }));

      const topicCounts = CA_TOPIC_CATEGORIES.map((tc) => {
        const count = allPosts.filter((p) => {
          const cat = p.category.toLowerCase();
          const key = tc.key.toLowerCase();
          return cat === key || cat.includes(key.split(' ')[0]) || key.includes(cat.split(' ')[0]);
        }).length;
        return { ...tc, count };
      });

      const latestJobs = sortJobsNewestFirst(store.getAllJobs(false), 'latest')
        .slice(0, 6)
        .map((j) => ({
          id: j.id,
          slug: j.slug,
          type: j.type,
          titleEn: j.titleEn,
          titleHi: j.titleHi,
          lastDate: j.lastDate,
          badgeTag: j.badgeTag,
        }));

      return {
        totalArticles: allPosts.length,
        totalDates,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(totalDates / limit)),
        latestDate: allDates[0] || null,
        dailyDigests,
        latestHeadlines: allPosts.slice(0, 10).map(toPublicJob),
        importantPosts,
        dailyQuizSample,
        compilations,
        mockTests,
        topicCounts,
        recentPosts: allPosts.slice(0, 6).map(toPublicJob),
        latestJobs,
        facets: {
          dates: allDates,
          categories: Array.from(new Set(allPosts.map((c) => c.category).filter(Boolean))).sort(),
          examTags: Array.from(new Set(allPosts.flatMap((c) => c.examTags || []).filter(Boolean))).sort(),
        },
        socialLinks: store.getSettings().socialLinks || {},
      };
    });
  });

  // Level 2: Single-Date Current Affairs Archive (returns ALL articles of that date, 20–25+ supported cleanly)
  router.get('/api/public/current-affairs/date/:date', (req: Request, res: Response) => {
    const date = String(req.params.date || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: 'Invalid date format. Expected YYYY-MM-DD.' });
      return;
    }
    serveCachedJson(req, res, store, `ca:date:${date}`, 'current_affairs', () => {
      const allPosts = sortPinnedNewestFirst(store.getAllCurrentAffairs(false), 'latest');
      const allDates = Array.from(new Set(allPosts.map((p) => p.date).filter(Boolean))).sort((a, b) =>
        b.localeCompare(a)
      );
      const dayPosts = allPosts.filter((p) => p.date === date);
      const customDigest = store.getCaDateDigests().find((d) => d.date === date);
      const dateIndex = allDates.indexOf(date);
      const prevDate = dateIndex >= 0 && dateIndex + 1 < allDates.length ? allDates[dateIndex + 1] : null;
      const nextDate = dateIndex > 0 ? allDates[dateIndex - 1] : null;
      const latestJobs = sortJobsNewestFirst(store.getAllJobs(false), 'latest')
        .slice(0, 6)
        .map((j) => ({
          id: j.id,
          slug: j.slug,
          type: j.type,
          titleEn: j.titleEn,
          titleHi: j.titleHi,
          lastDate: j.lastDate,
          badgeTag: j.badgeTag,
        }));

      const leadPhotoPost = dayPosts.find((p) => Boolean(p.imageUrl));
      return {
        date,
        readableDateEn: formatReadableDigestDate(date, 'en'),
        readableDateHi: formatReadableDigestDate(date, 'hi'),
        digest: {
          date,
          titleEn: customDigest?.titleEn || `Daily Current Affairs — ${formatReadableDigestDate(date, 'en')}`,
          titleHi: customDigest?.titleHi || `डेली करंट अफेयर्स — ${formatReadableDigestDate(date, 'hi')}`,
          highlightEn:
            customDigest?.highlightEn ||
            dayPosts[0]?.headlineEn ||
            'Complete Daily News Analysis, Static GK & Practice MCQs',
          highlightHi:
            customDigest?.highlightHi ||
            dayPosts[0]?.headlineHi ||
            'दैनिक समाचार विश्लेषण, स्टैटिक जीके व अभ्यास प्रश्न',
          badgeLabel: customDigest?.badgeLabel,
          theme: customDigest?.theme || pickThemeForDate(date),
          imageUrl: customDigest?.imageUrl,
          imageAlt: customDigest?.imageAlt || leadPhotoPost?.imageAlt || leadPhotoPost?.headlineEn,
          imageOverlayText: customDigest?.imageOverlayText || leadPhotoPost?.imageOverlayText,
          coverImageUrl: customDigest?.imageUrl || leadPhotoPost?.imageUrl,
        },
        totalArticles: dayPosts.length,
        totalMcqs: dayPosts.reduce((acc, p) => acc + (p.mcqs?.length || 0), 0),
        categories: Array.from(new Set(dayPosts.map((p) => p.category).filter(Boolean))).sort(),
        items: dayPosts.map(toPublicJob),
        prevDate,
        nextDate,
        recentPosts: allPosts.filter((p) => p.date !== date).slice(0, 6).map(toPublicJob),
        latestJobs,
      };
    });
  });

  // Period Compilations (Auto Rolled-Up Weekly, Monthly, 3M, 6M, 1Y, 1.5Y, 2Y — Progressive Live Ongoing + RRB Q-A Briefs)
  router.get('/api/public/current-affairs/compilations', (req: Request, res: Response) => {
    const period = String(req.query.period || 'all').trim();
    const slug = String(req.query.slug || '').trim();
    const page = Math.max(Number(req.query.page) || 1, 1);
    const pageSize = Math.min(Math.max(Number(req.query.pageSize) || 50, 10), 100);
    const cacheKey = `ca:comp:v4:${period}:${slug}:${page}:${pageSize}`;
    serveCachedJson(req, res, store, cacheKey, 'current_affairs', () => {
      const validPeriods = Object.keys(CA_PERIOD_META) as CaPeriodType[];
      const periodFilter = validPeriods.includes(period as CaPeriodType) ? (period as CaPeriodType) : undefined;
      const allPosts = sortPinnedNewestFirst(store.getAllCurrentAffairs(false), 'latest');
      const verbatimScopeSet = new Set(store.listCaVerbatimHtmls().map((v) => v.scopeKey));
      const allRolledUp = buildAutoRolledUpCompilations(allPosts, store.getCaCompilations(false), verbatimScopeSet);
      const filtered = periodFilter ? allRolledUp.filter((c) => c.periodType === periodFilter) : allRolledUp;

      const enriched = filtered.map((c) => {
        const safe = toPublicJob(c);
        const matchedArticles = Array.isArray(c.articles) ? c.articles : [];
        const totalArticles = matchedArticles.length;
        const isExpandedSlug = Boolean(slug && c.slug === slug);
        const startOffset = isExpandedSlug ? (page - 1) * pageSize : 0;
        const sliceEnd = isExpandedSlug ? startOffset + pageSize : 15;
        const pagedSlice = matchedArticles.slice(startOffset, sliceEnd);
        const pagedBriefs = (c.rrbBriefs || []).slice(startOffset, sliceEnd);
        return {
          ...safe,
          articlePage: isExpandedSlug ? page : 1,
          articlePageSize: isExpandedSlug ? pageSize : 15,
          articleTotalPages: Math.max(1, Math.ceil(totalArticles / pageSize)),
          rrbBriefs: pagedBriefs,
          articles: pagedSlice.map((art, idx) => ({
            ...toPublicJob(art),
            sequenceNumber: startOffset + idx + 1,
          })),
        };
      });

      return {
        period: periodFilter || 'all',
        total: enriched.length,
        items: enriched,
      };
    });
  });

  // Dedicated Full-Detail Compilation Reader Endpoint (returns ALL compiled articles + RRB Q-A briefs)
  router.get('/api/public/current-affairs/compilations/:period/:slug', (req: Request, res: Response) => {
    const period = String(req.params.period || '').trim() as CaPeriodType;
    const slug = String(req.params.slug || '').trim();
    const cacheKey = `ca:comp:detail:${period}:${slug}`;
    serveCachedJson(req, res, store, cacheKey, 'current_affairs', () => {
      const allPosts = sortPinnedNewestFirst(store.getAllCurrentAffairs(false), 'latest');
      const verbatimScopeSet = new Set(store.listCaVerbatimHtmls().map((v) => v.scopeKey));
      const allRolledUp = buildAutoRolledUpCompilations(allPosts, store.getCaCompilations(false), verbatimScopeSet);
      const match =
        allRolledUp.find((c) => c.slug === slug && c.periodType === period) ||
        allRolledUp.find((c) => c.slug === slug) ||
        allRolledUp.find((c) => c.periodType === period);
      if (!match) {
        return { found: false, compilation: null };
      }
      const latestJobs = sortJobsNewestFirst(store.getAllJobs(false), 'latest')
        .slice(0, 6)
        .map((j) => ({
          id: j.id,
          slug: j.slug,
          type: j.type,
          titleEn: j.titleEn,
          titleHi: j.titleHi,
          lastDate: j.lastDate,
          badgeTag: j.badgeTag,
        }));
      return {
        found: true,
        compilation: {
          ...toPublicJob(match),
          articles: match.articles.map((art, idx) => ({
            ...toPublicJob(art),
            sequenceNumber: idx + 1,
          })),
        },
        recentPosts: allPosts.slice(0, 6).map(toPublicJob),
        latestJobs,
      };
    });
  });

  // Instant Timed Mock Tests List & Single Test (supports ?subject=<slug>|all|full-length-exam, ?mockType=..., ?examCode=...)
  router.get('/api/public/current-affairs/mock-tests', (req: Request, res: Response) => {
    const subject = String(req.query.subject || 'current-affairs').trim().toLowerCase();
    const mockType = String(req.query.mockType || 'all').trim().toLowerCase();
    const examCode = String(req.query.examCode || 'all').trim().toUpperCase();
    serveCachedJson(req, res, store, `ca:mocks:list:v4:${subject}:${mockType}:${examCode}`, 'current_affairs', () => {
      const rawTests = store.getCaMockTests(false);
      const filtered = rawTests.filter((t) => {
        const tSub = (t.subjectSlug || 'current-affairs').toLowerCase();
        const isFull = Boolean(t.isFullLength || t.mockType === 'full_length_exam' || tSub === 'full-length-exam');
        if (mockType === 'full_length_exam' && !isFull) return false;
        if (mockType === 'subject' && isFull) return false;
        if (examCode !== 'ALL' && (t.examCode || '').toUpperCase() !== examCode) return false;
        if (subject === 'all') return true;
        if (subject === 'full-length-exam') return isFull;
        if (subject === 'current-affairs') {
          return tSub === 'current-affairs' || isFull;
        }
        return tSub === subject;
      });
      const tests = filtered.map((t) => ({
        ...toPublicJob(t),
        subjectSlug: t.subjectSlug || 'current-affairs',
        questionCount: t.questions.length,
      }));
      return { subject, mockType, total: tests.length, items: tests };
    });
  });

  router.get('/api/public/current-affairs/mock-tests/:slug', (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').trim();
    const test = store.getCaMockTests(false).find((t) => t.slug === slug || t.id === slug);
    if (!test) {
      res.status(404).json({ error: 'Mock test not found' });
      return;
    }
    serveCachedJson(req, res, store, `ca:mocks:${test.slug}`, 'current_affairs', () => ({
      mockTest: toPublicJob(test),
    }));
  });

  // ==================== EXAM PREP HIERARCHY, CLASS NOTES & DISCOVERY APIs (v2.6.0) ====================

  router.get('/api/public/exam-prep/hierarchy', (req: Request, res: Response) => {
    serveCachedJson(req, res, store, 'examprep:hierarchy:v1', 'current_affairs', () => ({
      examBoardFolders: store.getExamBoardFolders(),
      mockCategoryFolders: store.getMockCategoryFolders(),
    }));
  });

  router.get('/api/public/exam-prep/class-notes', (req: Request, res: Response) => {
    const subjectSlug = String(req.query.subjectSlug || '').trim().toLowerCase();
    const q = String(req.query.q || '').trim();
    const cacheKey = `examprep:global-class-notes:v1:${subjectSlug || 'all'}:${q.toLowerCase().slice(0, 40)}`;
    serveCachedJson(req, res, store, cacheKey, 'current_affairs', () => {
      const items = store.getAllClassNotes({ subjectSlug: subjectSlug || undefined, q: q || undefined }).map(toPublicJob);
      const allNotes = store.getAllClassNotes();
      const countBySubject = new Map<string, number>();
      for (const n of allNotes) {
        countBySubject.set(n.subjectSlug, (countBySubject.get(n.subjectSlug) || 0) + 1);
      }
      const subjects = store
        .getExamSubjects(false)
        .filter((s) => !s.isCurrentAffairs)
        .map((s) => ({
          slug: s.slug,
          nameEn: s.nameEn,
          nameHi: s.nameHi,
          accentColor: s.accentColor || '#007DA8',
          classNotesCount: countBySubject.get(s.slug) || 0,
        }));
      return {
        total: items.length,
        totalAllSubjects: allNotes.length,
        subjects,
        items,
      };
    });
  });

  router.get('/api/public/discovery-highlights', (req: Request, res: Response) => {
    const excludeSubject = String(req.query.excludeSubject || '').trim().toLowerCase();
    serveCachedJson(req, res, store, `portal:discovery:v1:${excludeSubject || 'none'}`, 'current_affairs', () =>
      store.getDiscoveryHighlights(excludeSubject || undefined)
    );
  });

  // ==================== EXAM PREP SUBJECTS & CLASS NOTES APIs (v2.2.0) ====================

  router.get('/api/public/exam-prep/subjects', (req: Request, res: Response) => {
    serveCachedJson(req, res, store, 'examprep:subjects:list:v3', 'current_affairs', () => {
      const subjects = store.getExamSubjects(false);
      const allItems = store.getSubjectStudyItems(undefined, undefined, false);
      const allMocks = store.getCaMockTests(false);
      const allCa = store.getAllCurrentAffairs(false);

      return {
        total: subjects.length,
        subjects: subjects.map((sub) => {
          const isCa = sub.slug === 'current-affairs' || Boolean(sub.isCurrentAffairs);
          const subItems = allItems.filter((i) => i.subjectSlug === sub.slug);
          const subMocks = allMocks.filter((m) => (m.subjectSlug || 'current-affairs') === sub.slug);
          const synthesizedCount = isCa
            ? allCa.length
            : synthesizeSubjectChapterCatalog(sub.slug, store.getSubjectChapters(sub.slug), subItems).chapterCatalog.length;
          const quizCount = isCa
            ? allCa.reduce((sum, p) => sum + (p.mcqs?.length || 0), 0)
            : subItems.reduce((sum, i) => sum + (i.mcqs?.length || 0), 0);
          return {
            ...sub,
            counts: {
              total: isCa ? allCa.length : subItems.length,
              chapters: synthesizedCount,
              oneLiners: isCa
                ? allCa.length
                : subItems.reduce((sum, i) => sum + (i.qaPairs?.length || 0), 0),
              important: isCa
                ? allCa.filter((p) => p.important || p.pinned).length
                : subItems.filter((i) => i.contentType === 'important').length,
              classNotes: subItems.filter((i) => i.contentType === 'class_notes').length,
              quizQuestions: quizCount,
              mockTests: subMocks.length,
            },
          };
        }),
      };
    });
  });

  router.get('/api/public/exam-prep/subjects/:subjectSlug', (req: Request, res: Response) => {
    const subjectSlug = String(req.params.subjectSlug || '').trim().toLowerCase();
    serveCachedJson(req, res, store, `examprep:subject:v4:${subjectSlug}`, 'current_affairs', () => {
      const subject = store.getExamSubjects(false).find((s) => s.slug === subjectSlug);
      if (!subject) {
        return { found: false, subject: null };
      }
      const rawItems = store.getSubjectStudyItems(subjectSlug, undefined, false).map(toPublicJob);
      const rawChapters = store.getSubjectChapters(subjectSlug);
      const { chapterCatalog, normalizedItems: items } = synthesizeSubjectChapterCatalog(
        subjectSlug,
        rawChapters,
        rawItems
      );
      const mockTests = store
        .getCaMockTests(false)
        .filter((m) => (m.subjectSlug || 'current-affairs').toLowerCase() === subjectSlug)
        .map((t) => ({ ...toPublicJob(t), questionCount: t.questions.length }));
      const quizQuestions = items.flatMap((it) =>
        (it.mcqs || []).map((m, idx) => ({
          ...m,
          id: `${it.slug}_q_${idx}`,
          chapterSlug: it.chapterSlug || null,
          chapterNumber: it.chapterNumber ?? null,
          topicSlug: it.topicSlug || null,
          sourceTitleEn: it.titleEn,
          sourceTitleHi: it.titleHi,
        }))
      );
      return {
        found: true,
        subject,
        chapterCatalog,
        chapters: items.filter((i) => i.contentType === 'chapter'),
        oneLiners: items.filter((i) => i.contentType === 'one_liner' || (i.qaPairs && i.qaPairs.length > 0)),
        importantItems: items.filter((i) => i.contentType === 'important' || i.pinned),
        classNotes: items
          .filter((i) => i.contentType === 'class_notes')
          .sort((a, b) => (a.classNumber ?? 9999) - (b.classNumber ?? 9999) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt)),
        quizItems: items.filter((i) => i.contentType === 'quiz' || (i.mcqs && i.mcqs.length > 0)),
        quizQuestions,
        mockTests,
        allItems: items,
      };
    });
  });

  router.get('/api/public/exam-prep/subjects/:subjectSlug/export.html', (req: Request, res: Response) => {
    const subjectSlug = String(req.params.subjectSlug || '').trim().toLowerCase();
    const langRaw = String(req.query.lang || 'hi').toLowerCase();
    const lang: 'en' | 'hi' | 'bilingual' =
      langRaw === 'en' ? 'en' : langRaw === 'bilingual' ? 'bilingual' : 'hi';
    const chapterSlug = String(req.query.chapterSlug || '').trim().toLowerCase();
    const sectionRaw = String(req.query.section || 'all').trim().toLowerCase();
    const sectionFilter: 'all' | 'chapter' | 'one_liner' | 'important' | 'class_notes' =
      sectionRaw === 'chapter' || sectionRaw === 'one_liner' || sectionRaw === 'important' || sectionRaw === 'class_notes'
        ? sectionRaw
        : 'all';
    const subject = store.getExamSubjects(false).find((s) => s.slug === subjectSlug);
    if (!subject) {
      res.status(404).send('Subject not found');
      return;
    }
    let items = store.getSubjectStudyItems(subjectSlug, undefined, false);
    if (chapterSlug) {
      const matchedChapter = store.getSubjectChapters(subjectSlug).find((c) => c.slug === chapterSlug);
      items = items.filter(
        (it) =>
          it.chapterSlug === chapterSlug ||
          (matchedChapter?.chapterNumber && it.chapterNumber === matchedChapter.chapterNumber && !it.chapterSlug)
      );
    }
    const html = buildOfflineSubjectHtml({
      subject,
      items,
      langMode: lang,
      sectionFilter,
    });
    const suffix = chapterSlug ? `${chapterSlug}-${sectionFilter}` : sectionFilter;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${subject.slug}-${suffix}-exam-prep-${lang}.html"`);
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.send(html);
  });

  // Individual Class Note Card 100% Offline .HTML Download (Notes + Q-A One-Liners + Practice MCQs + Answer Key)
  router.get('/api/public/exam-prep/class-notes/:slug/export.html', (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const langRaw = String(req.query.lang || 'hi').toLowerCase();
    const langMode: 'en' | 'hi' | 'bilingual' =
      langRaw === 'en' ? 'en' : langRaw === 'bilingual' ? 'bilingual' : 'hi';
    const item = store
      .getSubjectStudyItems(undefined, 'class_notes', false)
      .find((it) => it.slug.toLowerCase() === slug || it.id.toLowerCase() === slug);
    if (!item) {
      res.status(404).send('Class note not found');
      return;
    }
    const subject = store.getExamSubjects(false).find((s) => s.slug === item.subjectSlug);
    const html = buildOfflineClassNoteHtml({
      item,
      subjectNameEn: subject?.nameEn || item.subjectSlug,
      subjectNameHi: subject?.nameHi || item.subjectSlug,
      langMode,
    });
    const safeName = item.slug.replace(/[^a-z0-9_-]+/gi, '-').slice(0, 70);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="class-notes-${safeName}-${langMode}.html"`);
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.send(html);
  });

  // Dynamic Practice Quiz / Instant Mock Test generator by Date, Subject Category, OR Auto-Rolled-Up Period + Chunk Range
  router.get('/api/public/current-affairs/practice', (req: Request, res: Response) => {
    const date = String(req.query.date || '').trim();
    const category = String(req.query.category || '').trim();
    const period = String(req.query.period || '').trim();
    const slug = String(req.query.slug || '').trim();
    const startParam = Number(req.query.start);
    const endParam = Number(req.query.end);
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 150);
    const cacheKey = `ca:practice:v2:${date || 'all'}:${category || 'all'}:${period || 'none'}:${slug || 'none'}:${startParam || 1}:${endParam || 0}:${limit}`;

    serveCachedJson(req, res, store, cacheKey, 'current_affairs', () => {
      const allPosts = sortPinnedNewestFirst(store.getAllCurrentAffairs(false), 'latest');
      let matchingPosts = allPosts;
      let resolvedTitleEn = '';
      let resolvedTitleHi = '';

      if (period && period in CA_PERIOD_META) {
        const verbatimScopeSet = new Set(store.listCaVerbatimHtmls().map((v) => v.scopeKey));
        const rolled = buildAutoRolledUpCompilations(allPosts, store.getCaCompilations(false), verbatimScopeSet);
        const comp =
          (slug ? rolled.find((c) => c.slug === slug) : undefined) ||
          rolled.find((c) => c.periodType === (period as CaPeriodType));
        if (comp) {
          matchingPosts = Array.isArray(comp.articles) ? comp.articles : [];
          resolvedTitleEn = `${comp.titleEn} — Practice Set`;
          resolvedTitleHi = `${comp.titleHi} — अभ्यास सेट`;
        }
      } else {
        if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
          matchingPosts = matchingPosts.filter((p) => p.date === date);
        }
        if (category && category.toLowerCase() !== 'all') {
          const catL = category.toLowerCase();
          matchingPosts = matchingPosts.filter((p) => {
            const pCat = p.category.toLowerCase();
            return pCat === catL || pCat.includes(catL.split(' ')[0]) || catL.includes(pCat.split(' ')[0]);
          });
        }
      }

      const allQuestions = matchingPosts.flatMap((p) =>
        (p.mcqs || []).map((m, idx) => ({
          ...m,
          topic: m.topic || p.category,
          pyqExamName: m.pyqExamName || p.examTags?.[0] || p.category,
          pyqDate: m.pyqDate || p.date,
          pyqShift: m.pyqShift || p.sourceName,
          pyqQuestionNumber: m.pyqQuestionNumber || `Q.${idx + 1}`,
          pyqSourceUrl: m.pyqSourceUrl || p.sourceUrl,
          sourceSlug: p.slug,
          sourceDate: p.date,
          category: p.category,
          headlineEn: p.headlineEn,
          headlineHi: p.headlineHi,
        }))
      );

      const totalAvailableQuestions = allQuestions.length;
      const chunkRanges = buildChunkRanges(totalAvailableQuestions);
      const startIndex = Number.isFinite(startParam) && startParam >= 1 ? Math.floor(startParam) - 1 : 0;
      const endIndex =
        Number.isFinite(endParam) && endParam > startIndex
          ? Math.min(Math.floor(endParam), startIndex + 150)
          : startIndex + limit;

      const questions = allQuestions.slice(startIndex, endIndex).map((q, i) => ({
        ...q,
        questionNumber: startIndex + i + 1,
      }));

      const readableEn = /^\d{4}-\d{2}-\d{2}$/.test(date) ? formatSarvamReadableDate(date) : '';
      const readableHi = /^\d{4}-\d{2}-\d{2}$/.test(date) ? formatReadableDigestDate(date, 'hi') : '';

      const titleEn =
        resolvedTitleEn ||
        (readableEn
          ? `Daily Current Affairs Practice — ${readableEn}`
          : category && category.toLowerCase() !== 'all'
            ? `${category} Current Affairs Practice`
            : 'Latest Daily Current Affairs Practice');

      const titleHi =
        resolvedTitleHi ||
        (readableHi
          ? `डेली करंट अफेयर्स अभ्यास — ${readableHi}`
          : category && category.toLowerCase() !== 'all'
            ? `${category} करंट अफेयर्स अभ्यास`
            : 'ताज़ा डेली करंट अफेयर्स अभ्यास');

      return {
        date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
        category: category && category.toLowerCase() !== 'all' ? category : null,
        period: period && period in CA_PERIOD_META ? period : null,
        slug: slug || null,
        titleEn,
        titleHi,
        startNumber: startIndex + 1,
        totalArticles: matchingPosts.length,
        totalAvailableQuestions,
        totalQuestions: questions.length,
        chunkRanges,
        availableDates: Array.from(new Set(allPosts.map((p) => p.date).filter(Boolean))).sort().reverse().slice(0, 30),
        availableCategories: Array.from(new Set(allPosts.map((p) => p.category).filter(Boolean))).sort(),
        questions,
      };
    });
  });

  // Offline HTML Study Digest Export (Verbatim User HTML priority + Auto Roll-Up + Month/Chunk Splits + Responsive PC Split Layout)
  router.get('/api/public/current-affairs/export.html', (req: Request, res: Response) => {
    const period = String(req.query.period || 'daily').trim();
    const date = String(req.query.date || '').trim();
    const slug = String(req.query.slug || '').trim();
    const chunk = String(req.query.chunk || '').trim();
    const month = String(req.query.month || '').trim();
    const mode = String(req.query.mode || 'auto').trim().toLowerCase();
    const includeMcqsParam = String(req.query.includeMcqs ?? req.query.include_mcqs ?? '').trim().toLowerCase();
    const separateParam = String(req.query.separate ?? '').trim().toLowerCase();
    const includeMcqs = !(
      includeMcqsParam === '0' ||
      includeMcqsParam === 'false' ||
      separateParam === '1' ||
      separateParam === 'true'
    );
    const langRaw = String(req.query.lang || 'bilingual').trim().toLowerCase();
    const langMode: 'en' | 'hi' | 'bilingual' =
      langRaw === 'en' ? 'en' : langRaw === 'hi' ? 'hi' : 'bilingual';

    const allPosts = sortPinnedNewestFirst(store.getAllCurrentAffairs(false), 'latest');
    const verbatimScopeSet = new Set(store.listCaVerbatimHtmls().map((v) => v.scopeKey));

    // 1) Serve Verbatim User-Uploaded HTML file if available (when combined/default mode & no slice requested)
    if (mode !== 'generated' && includeMcqs && !chunk && !month) {
      const candidateScopeKeys: string[] = [];
      if (period === 'daily') {
        const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : allPosts[0]?.date || '';
        if (targetDate) candidateScopeKeys.push(`date:${targetDate}`);
      } else if (period in CA_PERIOD_META) {
        if (slug) candidateScopeKeys.push(`period:${period}:${slug}`);
        candidateScopeKeys.push(`period:${period}`);
      }
      for (const sk of candidateScopeKeys) {
        const verbatim = store.getCaVerbatimHtml(sk);
        if (verbatim) {
          const safeFilename = `${sk.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 80)}.html`;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
          res.setHeader('X-Html-Mode', 'verbatim');
          res.setHeader('Cache-Control', 'public, max-age=60');
          res.send(verbatim.htmlContent);
          return;
        }
      }
    }

    let selected: CurrentAffairPost[] = [];
    let title = 'Daily Current Affairs 2026 Digest';
    let subtitle = 'Verified News Analysis, Static GK & Practice MCQs';
    let fileBase = 'nextgenera-current-affairs';
    let dateLabel = '';

    if (period === 'article' && slug) {
      const one = allPosts.find((p) => p.slug === slug);
      if (one) {
        selected = [one];
        title = one.headlineEn;
        dateLabel = formatSarvamReadableDate(one.date);
        subtitle = `${one.category} · ${dateLabel}`;
        fileBase = `ca-${one.date}-${one.slug.slice(0, 40)}`;
      }
    } else if (period === 'important') {
      selected = allPosts.filter((p) => p.important || p.pinned).slice(0, 40);
      if (selected.length === 0) selected = allPosts.slice(0, 20);
      title = 'Important Current Affairs — High-Yield Exam Revision';
      subtitle = includeMcqs
        ? 'Most Important Verified Affairs, Static GK & Practice MCQs'
        : 'Most Important Verified Affairs & Static GK Notes Only';
      fileBase = `important-current-affairs-${langMode}`;
    } else if (period in CA_PERIOD_META) {
      const pKey = period as CaPeriodType;
      const meta = CA_PERIOD_META[pKey];
      const rolled = buildAutoRolledUpCompilations(allPosts, store.getCaCompilations(false), verbatimScopeSet);
      const comp = (slug ? rolled.find((c) => c.slug === slug) : undefined) || rolled.find((c) => c.periodType === pKey);
      if (comp) {
        selected = comp.articles;
        title = comp.titleEn;
        dateLabel = comp.dateRangeLabel;
        subtitle = `${comp.dateRangeLabel} · ${meta.labelEn}`;
        fileBase = `${comp.slug}-${langMode}`;
      } else {
        selected = allPosts.slice(0, Math.min(allPosts.length, 60));
        title = `${meta.labelEn}`;
        subtitle = includeMcqs ? 'Compiled Exam Notes & Practice MCQs' : 'Compiled Exam Notes Only';
        fileBase = `ca-${pKey}-${langMode}`;
      }
    } else {
      const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : allPosts[0]?.date || getIstDateStrings().todayIso;
      selected = allPosts.filter((p) => p.date === targetDate);
      if (selected.length === 0) selected = allPosts.slice(0, 15);
      dateLabel = formatSarvamReadableDate(targetDate);
      title = `Daily Current Affairs — ${dateLabel}`;
      subtitle = includeMcqs
        ? `Complete Daily Study Digest (${langMode.toUpperCase()})`
        : `Daily Current Affairs Notes Only (${langMode.toUpperCase()})`;
      const parts = targetDate.split('-');
      fileBase =
        !includeMcqs && parts.length === 3
          ? `current_affairs_${parts[2]}-${parts[1]}-${parts[0]}`
          : `daily-current-affairs-${targetDate}-${langMode}`;
    }

    // Optional month slice for large 3M / 6M / 1Y / 1.5Y / 2Y exports
    let startNumber = 1;
    if (/^\d{4}-\d{2}$/.test(month)) {
      const monthFiltered = selected.filter((p) => (p.date || '').startsWith(month));
      if (monthFiltered.length > 0) {
        selected = monthFiltered;
        const mLabel = formatMonthKeyLabel(month);
        subtitle = `${subtitle} · ${mLabel}`;
        fileBase = `${fileBase}-${month}`;
      }
    }

    // Optional numeric chunk slice e.g. chunk=1-100 or chunk=101-200
    const chunkMatch = chunk.match(/^(\d+)-(\d+)$/);
    if (chunkMatch) {
      const cStart = Math.max(Number(chunkMatch[1]), 1);
      const cEnd = Math.max(Number(chunkMatch[2]), cStart);
      startNumber = cStart;
      selected = selected.slice(cStart - 1, cEnd);
      subtitle = `${subtitle} · Items ${cStart}–${Math.min(cEnd, cStart + selected.length - 1)}`;
      fileBase = `${fileBase}-part-${cStart}-${cEnd}`;
    }

    const html = buildOfflineCurrentAffairsHtml({
      title,
      subtitle,
      langMode,
      articles: selected,
      startNumber,
      includeMcqs,
      generatedDate: dateLabel || undefined,
    });

    const safeFilename = `${fileBase.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 80)}.html`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    res.setHeader('X-Html-Mode', 'generated');
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.send(html);
  });

  // Standalone Daily Mock Test Export (mock_test_DD-MM-YYYY.html — ZERO CA articles inside, Sarvam Section 7 & 12)
  router.get('/api/public/current-affairs/mock-test/export.html', (req: Request, res: Response) => {
    const slug = String(req.query.slug || '').trim();
    const dateParam = String(req.query.date || '').trim();
    const period = String(req.query.period || '').trim();
    const category = String(req.query.category || '').trim();
    const chunk = String(req.query.chunk || '').trim();
    const mode = String(req.query.mode || 'auto').trim().toLowerCase();
    const langRaw = String(req.query.lang || 'bilingual').trim().toLowerCase();
    const langMode: 'en' | 'hi' | 'bilingual' =
      langRaw === 'en' ? 'en' : langRaw === 'hi' ? 'hi' : 'bilingual';

    const ist = getIstDateStrings();
    const targetIsoDate = /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : ist.todayIso;
    const dParts = targetIsoDate.split('-');
    const ddMmYyyy = dParts.length === 3 ? `${dParts[2]}-${dParts[1]}-${dParts[0]}` : ist.todayDdmmyyyy;

    // 1) Serve verbatim uploaded Mock Test HTML when stored via scopeKey="mock_test:YYYY-MM-DD"
    if (mode !== 'generated' && !slug && !period && !chunk) {
      const verbatimMock = store.getCaVerbatimHtml(`mock_test:${targetIsoDate}`);
      if (verbatimMock) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="mock_test_${ddMmYyyy}.html"`);
        res.setHeader('X-Html-Mode', 'verbatim');
        res.setHeader('Cache-Control', 'public, max-age=60');
        res.send(verbatimMock.htmlContent);
        return;
      }
    }

    const allMockTests = store.getCaMockTests(false);
    const allPosts = sortPinnedNewestFirst(store.getAllCurrentAffairs(false), 'latest');

    let questions = [] as CurrentAffairPost['mcqs'];
    let title = `🎯 आज का Mock Test — ${formatSarvamReadableDate(targetIsoDate)}`;
    let dateLabel = ddMmYyyy;
    let fileName = `mock_test_${ddMmYyyy}.html`;
    let subtitleNote: string | undefined;

    if (slug) {
      const saved = allMockTests.find((t) => t.slug === slug || t.id === slug);
      if (saved) {
        questions = saved.questions;
        title = saved.titleHi || saved.titleEn;
        const createdIso = (saved.updatedAt || saved.createdAt || targetIsoDate).slice(0, 10);
        const cParts = createdIso.split('-');
        dateLabel = cParts.length === 3 ? `${cParts[2]}-${cParts[1]}-${cParts[0]}` : ddMmYyyy;
        fileName = `mock_test_${saved.slug.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 60)}.html`;
      }
    }

    if (questions.length === 0 && period && period in CA_PERIOD_META) {
      const verbatimScopeSet = new Set(store.listCaVerbatimHtmls().map((v) => v.scopeKey));
      const rolled = buildAutoRolledUpCompilations(allPosts, store.getCaCompilations(false), verbatimScopeSet);
      const comp = (slug ? rolled.find((c) => c.slug === slug) : undefined) || rolled.find((c) => c.periodType === (period as CaPeriodType));
      if (comp) {
        let collected = comp.articles.flatMap((a) => a.mcqs || []);
        const chunkMatch = chunk.match(/^(\d+)-(\d+)$/);
        if (chunkMatch) {
          const cStart = Math.max(Number(chunkMatch[1]), 1);
          const cEnd = Math.max(Number(chunkMatch[2]), cStart);
          collected = collected.slice(cStart - 1, cEnd);
          subtitleNote = `${comp.titleEn} • Q${cStart}–Q${Math.min(cEnd, cStart + collected.length - 1)} • ${collected.length} प्रश्न`;
        } else {
          subtitleNote = `${comp.titleEn} • ${collected.length} प्रश्न`;
        }
        questions = collected.slice(0, 100);
        title = `🎯 ${comp.titleHi || comp.titleEn} — Mock Test`;
        dateLabel = comp.dateRangeLabel;
        fileName = `mock_test_${comp.slug.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 60)}.html`;
      }
    }

    if (questions.length === 0) {
      // Rule 7: Prefer yesterday's CA MCQs for today's scheduled mock test if available, else target date / latest
      let sourcePosts: CurrentAffairPost[] = [];
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
        sourcePosts = allPosts.filter((p) => p.date === dateParam);
      } else {
        const yesterdayPosts = allPosts.filter((p) => p.date === ist.yesterdayIso);
        const todayPosts = allPosts.filter((p) => p.date === ist.todayIso);
        if (yesterdayPosts.some((p) => (p.mcqs || []).length > 0)) {
          sourcePosts = yesterdayPosts;
          subtitleNote = `कल के ${formatSarvamReadableDate(ist.yesterdayIso)} CA पर आधारित रिवीजन Mock Test • Railway | SSC | Banking | Bihar State Exams`;
        } else if (todayPosts.some((p) => (p.mcqs || []).length > 0)) {
          sourcePosts = todayPosts;
        } else {
          const latestDate = allPosts[0]?.date;
          sourcePosts = latestDate ? allPosts.filter((p) => p.date === latestDate) : allPosts.slice(0, 20);
          if (latestDate) {
            const lp = latestDate.split('-');
            if (lp.length === 3) {
              dateLabel = `${lp[2]}-${lp[1]}-${lp[0]}`;
              fileName = `mock_test_${dateLabel}.html`;
            }
          }
        }
      }

      if (category && category.toLowerCase() !== 'all') {
        const catL = category.toLowerCase();
        sourcePosts = sourcePosts.filter((p) => {
          const pCat = p.category.toLowerCase();
          return pCat === catL || pCat.includes(catL.split(' ')[0]) || catL.includes(pCat.split(' ')[0]);
        });
      }

      questions = sourcePosts.flatMap((p) => p.mcqs || []).slice(0, 100);
      if (questions.length === 0 && allMockTests.length > 0) {
        questions = allMockTests[0].questions.slice(0, 100);
        title = allMockTests[0].titleHi || allMockTests[0].titleEn;
      }
    }

    const html = buildStandaloneMockTestHtml({
      title,
      dateLabel,
      langMode,
      questions,
      subtitleNote,
    });

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('X-Html-Mode', 'generated');
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.send(html);
  });

  // Current Affairs List (Pinned + Newest-First default + sort support + important filter)
  router.get('/api/public/current-affairs', (req: Request, res: Response) => {
    const date = String(req.query.date || 'all');
    const category = String(req.query.category || 'all');
    const examTag = String(req.query.examTag || 'all');
    const importantOnly = String(req.query.important || 'false') === 'true';
    const search = normalizeForDedup(String(req.query.search || ''));
    const sort = String(req.query.sort || 'latest');
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 50);

    const cacheKey = `ca:${date}:${category}:${examTag}:${importantOnly}:${search}:${sort}:${page}:${limit}`;
    serveCachedJson(req, res, store, cacheKey, 'current_affairs', () => {
      const all = store.getAllCurrentAffairs(false);
      const facets = {
        dates: Array.from(new Set(all.map((c) => c.date).filter(Boolean))).sort().reverse(),
        categories: Array.from(new Set(all.map((c) => c.category).filter(Boolean))).sort(),
        examTags: Array.from(new Set(all.flatMap((c) => c.examTags || []).filter(Boolean))).sort(),
      };

      let filtered = all.filter((c) => {
        if (date !== 'all' && c.date !== date) return false;
        if (importantOnly && !c.important && !c.pinned) return false;
        if (category !== 'all') {
          const catL = c.category.toLowerCase();
          const filterL = category.toLowerCase();
          if (catL !== filterL && !catL.includes(filterL.split(' ')[0])) return false;
        }
        if (examTag !== 'all' && !c.examTags.some((t) => t.toLowerCase() === examTag.toLowerCase())) return false;
        if (search) {
          const hay = normalizeForDedup(
            `${c.headlineEn} ${c.headlineHi} ${c.summaryEn} ${c.summaryHi} ${c.category} ${c.examTags.join(' ')}`
          );
          if (!hay.includes(search)) return false;
        }
        return true;
      });

      if (sort === 'most_mcqs') {
        filtered = [...filtered].sort((a, b) => (b.mcqs.length - a.mcqs.length) || (getNewestTs(b) - getNewestTs(a)));
      } else if (importantOnly) {
        filtered = [...filtered].sort(
          (a, b) =>
            (a.importanceRank ?? 999) - (b.importanceRank ?? 999) ||
            (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) ||
            getNewestTs(b) - getNewestTs(a)
        );
      } else {
        filtered = sortPinnedNewestFirst(filtered, sort);
      }

      const total = filtered.length;
      const start = (page - 1) * limit;
      return {
        items: filtered.slice(start, start + limit).map(toPublicJob),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        facets,
      };
    });
  });

  // Single Current Affair Detail (Enriched for 2-Column Editorial Detail View)
  router.get('/api/public/current-affairs/:slug', (req: Request, res: Response) => {
    const slug = String(req.params.slug || '');
    const post = store.getAllCurrentAffairs(false).find((c) => c.slug === slug);
    if (!post) {
      res.status(404).json({ error: 'Current Affair not found' });
      return;
    }
    serveCachedJson(req, res, store, `ca:detail:${slug}`, 'current_affairs', () => {
      const allPosts = sortPinnedNewestFirst(store.getAllCurrentAffairs(false), 'latest');
      const sameDate = allPosts.filter((c) => c.slug !== post.slug && c.date === post.date);
      const sameCategory = allPosts.filter((c) => c.slug !== post.slug && c.date !== post.date && c.category === post.category);
      const relatedPosts = [...sameDate, ...sameCategory].slice(0, 5).map(toPublicJob);
      const recentPosts = allPosts.filter((c) => c.slug !== post.slug).slice(0, 6).map(toPublicJob);
      const latestJobs = sortJobsNewestFirst(store.getAllJobs(false), 'latest')
        .slice(0, 6)
        .map((j) => ({
          id: j.id,
          slug: j.slug,
          type: j.type,
          titleEn: j.titleEn,
          titleHi: j.titleHi,
          lastDate: j.lastDate,
          badgeTag: j.badgeTag,
        }));
      return {
        post: toPublicJob(post),
        relatedPosts,
        recentPosts,
        latestJobs,
      };
    });
  });

  // Explainer Videos List (Pinned + Newest-First default + sort support)
  router.get('/api/public/videos', (req: Request, res: Response) => {
    const topic = String(req.query.topic || 'all');
    const search = normalizeForDedup(String(req.query.search || ''));
    const sort = String(req.query.sort || 'latest');
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 50);

    const cacheKey = `vid:${topic}:${search}:${sort}:${page}:${limit}`;
    serveCachedJson(req, res, store, cacheKey, 'videos', () => {
      const all = store.getAllVideos(false);
      const facets = {
        topics: Array.from(new Set(all.map((v) => v.topic).filter(Boolean))).sort(),
      };
      let filtered = all.filter((v) => {
        if (topic !== 'all' && v.topic.toLowerCase() !== topic.toLowerCase()) return false;
        if (search) {
          const hay = normalizeForDedup(`${v.titleEn} ${v.titleHi} ${v.summaryEn} ${v.topic}`);
          if (!hay.includes(search)) return false;
        }
        return true;
      });
      if (sort === 'most_chapters') {
        filtered = [...filtered].sort((a, b) => (b.chapters.length - a.chapters.length) || (getNewestTs(b) - getNewestTs(a)));
      } else {
        filtered = sortPinnedNewestFirst(filtered, sort);
      }
      const total = filtered.length;
      const start = (page - 1) * limit;
      return {
        items: filtered.slice(start, start + limit).map(toPublicJob),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        facets,
      };
    });
  });

  // Single Video Detail
  router.get('/api/public/videos/:slug', (req: Request, res: Response) => {
    const slug = String(req.params.slug || '');
    const video = store.getAllVideos(false).find((v) => v.slug === slug);
    if (!video) {
      res.status(404).json({ error: 'Video not found' });
      return;
    }
    serveCachedJson(req, res, store, `vid:${slug}`, 'videos', () => {
      const relatedJobs = sortJobsNewestFirst(
        store.getAllJobs(false).filter((j) => video.relatedJobSlugs.includes(j.slug)),
        'latest'
      ).map(toPublicJobPost);
      const relatedCurrentAffairs = store
        .getAllCurrentAffairs(false)
        .filter((c) => video.relatedCurrentAffairSlugs.includes(c.slug))
        .map(toPublicJob);
      return { video: toPublicJob(video), relatedJobs, relatedCurrentAffairs };
    });
  });

  // Dynamic Extensible Modules
  router.get('/api/public/modules', (req: Request, res: Response) => {
    serveCachedJson(req, res, store, 'modules:list', 'modules', () => {
      const modules = store.getModules(true);
      const entries = store.getDynamicEntries(undefined, false);
      return {
        modules: modules.map((m) => ({
          ...m,
          entryCount: entries.filter((e) => e.moduleKey === m.key).length,
        })),
        socialLinks: store.getSettings().socialLinks,
      };
    });
  });

  router.get('/api/public/modules/:moduleKey', (req: Request, res: Response) => {
    const moduleKey = String(req.params.moduleKey || '');
    const search = normalizeForDedup(String(req.query.search || ''));
    const sort = String(req.query.sort || 'latest');
    const mod = store.getModules(true).find((m) => m.key === moduleKey);
    if (!mod) {
      res.status(404).json({ error: 'Module not found' });
      return;
    }
    serveCachedJson(req, res, store, `modules:${moduleKey}:${search}:${sort}`, 'modules', () => {
      const all = store.getDynamicEntries(moduleKey, false);
      const filtered = all.filter((e) => {
        if (!search) return true;
        const hay = normalizeForDedup(
          `${e.titleEn} ${e.titleHi} ${e.summaryEn} ${e.summaryHi} ${Object.values(e.metadata || {}).join(' ')}`
        );
        return hay.includes(search);
      });
      const items = sortPinnedNewestFirst(filtered, sort).map(toPublicJob);
      return { module: mod, items, total: items.length };
    });
  });

  router.get('/api/public/modules/:moduleKey/:slug', (req: Request, res: Response) => {
    const moduleKey = String(req.params.moduleKey || '');
    const slug = String(req.params.slug || '');
    const mod = store.getModules(true).find((m) => m.key === moduleKey);
    const entry = store.getDynamicEntries(moduleKey, false).find((e) => e.slug === slug);
    if (!mod || !entry) {
      res.status(404).json({ error: 'Entry not found' });
      return;
    }
    serveCachedJson(req, res, store, `modules:${moduleKey}:${slug}`, 'modules', () => ({
      module: mod,
      entry: toPublicJob(entry),
    }));
  });

  // Google-Style Internal-Only Portal Search (< 20ms cached) supporting BOTH Ctrl+K modal & /search?q= full page
  router.get('/api/public/search', (req: Request, res: Response) => {
    const rawQ = String(req.query.q || '').trim();
    const normQ = normalizeForDedup(rawQ);
    const category = String(req.query.category || 'all').trim().toLowerCase();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 30);
    const cacheKey = `search:v3:${normQ}:${category}:${page}:${limit}`;

    serveCachedJson(req, res, store, cacheKey, 'search', () => {
      const allJobs = sortJobsNewestFirst(store.getAllJobs(false), 'latest');
      const allCa = sortPinnedNewestFirst(store.getAllCurrentAffairs(false), 'latest');
      const allVideos = sortPinnedNewestFirst(store.getAllVideos(false), 'latest');
      const allModules = store.getModules(true);
      const allDynamic = sortPinnedNewestFirst(store.getDynamicEntries(undefined, false), 'latest');
      const allSubjects = store.getExamSubjects(false);
      const allStudyItems = sortPinnedNewestFirst(store.getSubjectStudyItems(undefined, undefined, false), 'latest');
      const allMocks = store.getCaMockTests(false);

      const recentPosts = [
        ...allJobs.slice(0, 6).map((j) => ({
          id: j.id,
          titleEn: j.titleEn,
          titleHi: j.titleHi,
          href: `/jobs/${j.slug}`,
          breadcrumb: `NextGenEra › Jobs › ${j.slug}`,
          date: j.publishedAt || j.updatedAt || j.createdAt,
          category: j.type === 'syllabus' ? 'syllabus' : 'job',
        })),
        ...allCa.slice(0, 3).map((c) => ({
          id: c.id,
          titleEn: c.headlineEn,
          titleHi: c.headlineHi,
          href: `/current-affairs/${c.slug}`,
          breadcrumb: `NextGenEra › Current Affairs › ${c.slug}`,
          date: c.date || c.publishedAt || c.createdAt,
          category: 'current_affair',
        })),
      ].slice(0, 7);

      if (!normQ) {
        return {
          query: '',
          tokens: [],
          totalCount: 0,
          filteredTotal: 0,
          page,
          limit,
          totalPages: 0,
          category,
          categoryCounts: { all: 0, job: 0, syllabus: 0, current_affair: 0, exam_prep: 0, mock_test: 0, module: 0 },
          suggestions: [],
          results: [],
          recentPosts,
          jobs: [],
          currentAffairs: [],
          videos: [],
          dynamicEntries: [],
        };
      }

      const result = runPortalSearch({
        query: rawQ,
        jobs: allJobs,
        currentAffairs: allCa,
        videos: allVideos,
        dynamicEntries: allDynamic,
        modules: allModules,
      });

      const tokens = result.tokens.length > 0 ? result.tokens : normQ.split(/\s+/).filter(Boolean);
      const matchesTokens = (haystack: string): number => {
        const normHay = normalizeForDedup(haystack);
        let hits = 0;
        for (const t of tokens) {
          if (normHay.includes(t)) hits += 1;
        }
        return hits;
      };

      type UnifiedSearchItem = {
        id: string;
        category: 'job' | 'syllabus' | 'current_affair' | 'exam_prep' | 'mock_test' | 'module';
        badgeLabel: string;
        titleEn: string;
        titleHi: string;
        snippetEn: string;
        snippetHi: string;
        href: string;
        breadcrumb: string;
        date: string;
        score: number;
      };

      const unified: UnifiedSearchItem[] = [];

      // 1. Jobs & Syllabus
      for (const j of result.jobs || []) {
        const isSyl = j.type === 'syllabus';
        unified.push({
          id: j.id,
          category: isSyl ? 'syllabus' : 'job',
          badgeLabel: isSyl ? 'Syllabus' : j.badgeTag || j.category || 'Jobs',
          titleEn: j.titleEn,
          titleHi: j.titleHi || j.titleEn,
          snippetEn: j.summaryEn || j.overviewEn || `${j.organizationEn} — ${j.totalVacancies}`,
          snippetHi: j.summaryHi || j.overviewHi || j.summaryEn || `${j.organizationHi || j.organizationEn}`,
          href: `/jobs/${j.slug}`,
          breadcrumb: `NextGenEra › ${isSyl ? 'Syllabus' : 'Jobs'} › ${j.slug}`,
          date: j.publishedAt || j.updatedAt || j.createdAt,
          score: 100 + matchesTokens(`${j.titleEn} ${j.titleHi} ${j.organizationEn} ${j.advtNo}`) * 15,
        });
      }

      // 2. Current Affairs
      for (const c of result.currentAffairs || []) {
        unified.push({
          id: c.id,
          category: 'current_affair',
          badgeLabel: c.category || 'Current Affairs',
          titleEn: c.headlineEn,
          titleHi: c.headlineHi || c.headlineEn,
          snippetEn: c.summaryEn,
          snippetHi: c.summaryHi || c.summaryEn,
          href: `/current-affairs/${c.slug}`,
          breadcrumb: `NextGenEra › Current Affairs › ${c.slug}`,
          date: c.date || c.publishedAt || c.createdAt,
          score: 90 + matchesTokens(`${c.headlineEn} ${c.headlineHi} ${c.category}`) * 14,
        });
      }

      // 3. Exam Prep Subjects & Study Items / Class Notes
      for (const sub of allSubjects) {
        const hits = matchesTokens(`${sub.nameEn} ${sub.nameHi} ${sub.descriptionEn} ${sub.slug}`);
        if (hits > 0) {
          unified.push({
            id: `sub_${sub.slug}`,
            category: 'exam_prep',
            badgeLabel: 'Exam Prep Subject',
            titleEn: `${sub.nameEn} — Complete Syllabus, Chapters, One-Liners & Mock Tests`,
            titleHi: `${sub.nameHi} — संपूर्ण सिलेबस, चैप्टर्स, वन-लाइनर और मॉक टेस्ट`,
            snippetEn: sub.descriptionEn,
            snippetHi: sub.descriptionHi || sub.descriptionEn,
            href: `/exam-prep/${sub.slug}`,
            breadcrumb: `NextGenEra › Exam Prep › ${sub.slug}`,
            date: sub.updatedAt || sub.createdAt,
            score: 85 + hits * 18,
          });
        }
      }
      for (const item of allStudyItems) {
        const hits = matchesTokens(`${item.titleEn} ${item.titleHi} ${item.summaryEn} ${item.subjectSlug} ${item.teacherName || ''}`);
        if (hits > 0) {
          const isClassNote = item.contentType === 'class_notes';
          unified.push({
            id: item.id,
            category: 'exam_prep',
            badgeLabel: isClassNote ? 'Class Notes' : 'Study Material',
            titleEn: item.titleEn,
            titleHi: item.titleHi || item.titleEn,
            snippetEn: item.summaryEn,
            snippetHi: item.summaryHi || item.summaryEn,
            href: `/exam-prep/${item.subjectSlug}?tab=${isClassNote ? 'class_notes' : 'chapters'}`,
            breadcrumb: `NextGenEra › Exam Prep › ${item.subjectSlug} › ${item.slug}`,
            date: item.publishedAt || item.updatedAt || item.createdAt,
            score: 80 + hits * 12,
          });
        }
      }

      // 4. Full-Length & Subject PYQ Mock Tests
      for (const mock of allMocks) {
        const hits = matchesTokens(`${mock.titleEn} ${mock.titleHi} ${mock.category || ''} ${mock.examTag || ''} ${mock.subjectSlug || ''}`);
        if (hits > 0) {
          const targetHref =
            mock.mockType === 'full_length_exam' || mock.isFullLength
              ? `/exam-prep?tab=full_mocks`
              : mock.subjectSlug && mock.subjectSlug !== 'current-affairs'
                ? `/exam-prep/${mock.subjectSlug}?tab=mock_test`
                : `/exam-prep/current-affairs`;
          unified.push({
            id: mock.id,
            category: 'mock_test',
            badgeLabel: mock.isFullLength ? 'Full-Length PYQ Mock' : 'Mock Test',
            titleEn: mock.titleEn,
            titleHi: mock.titleHi || mock.titleEn,
            snippetEn: `${mock.questions?.length || 0} Questions · ${mock.durationMinutes} min · ${mock.examTag || mock.category || 'CBT Exam'}`,
            snippetHi: `${mock.questions?.length || 0} प्रश्न · ${mock.durationMinutes} मिनट · ${mock.examTag || mock.category || 'CBT परीक्षा'}`,
            href: targetHref,
            breadcrumb: `NextGenEra › Exam Prep › Mock Test › ${mock.slug}`,
            date: mock.updatedAt || mock.createdAt,
            score: 88 + hits * 15,
          });
        }
      }

      // 5. Dynamic Modules & Entries
      for (const dyn of result.dynamicEntries || result.modules || []) {
        unified.push({
          id: dyn.id,
          category: 'module',
          badgeLabel: dyn.moduleKey || 'More',
          titleEn: dyn.titleEn,
          titleHi: dyn.titleHi || dyn.titleEn,
          snippetEn: dyn.summaryEn,
          snippetHi: dyn.summaryHi || dyn.summaryEn,
          href: `/more/${dyn.moduleKey}/${dyn.slug}`,
          breadcrumb: `NextGenEra › More › ${dyn.moduleKey} › ${dyn.slug}`,
          date: dyn.publishedAt || dyn.updatedAt || dyn.createdAt,
          score: 75 + matchesTokens(`${dyn.titleEn} ${dyn.titleHi}`) * 10,
        });
      }

      unified.sort((a, b) => b.score - a.score);

      const categoryCounts = {
        all: unified.length,
        job: unified.filter((r) => r.category === 'job').length,
        syllabus: unified.filter((r) => r.category === 'syllabus').length,
        current_affair: unified.filter((r) => r.category === 'current_affair').length,
        exam_prep: unified.filter((r) => r.category === 'exam_prep').length,
        mock_test: unified.filter((r) => r.category === 'mock_test').length,
        module: unified.filter((r) => r.category === 'module').length,
      };

      const filtered = category === 'all' ? unified : unified.filter((r) => r.category === category);
      const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
      const safePage = Math.min(page, totalPages);
      const pagedResults = filtered.slice((safePage - 1) * limit, safePage * limit);

      return {
        query: result.query,
        tokens: result.tokens,
        totalCount: unified.length,
        filteredTotal: filtered.length,
        page: safePage,
        limit,
        totalPages: filtered.length === 0 ? 0 : totalPages,
        category,
        categoryCounts,
        suggestions: result.suggestions,
        results: pagedResults,
        recentPosts,
        jobs: (result.jobs || []).map(toPublicJobPost),
        currentAffairs: (result.currentAffairs || []).map(toPublicJob),
        videos: (result.videos || []).map(toPublicJob),
        dynamicEntries: (result.dynamicEntries || result.modules || []).map(toPublicJob),
      };
    });
  });

  // v3.0.0 Free AI Hub Public Endpoints (42+ Verified Models + 10 Subjects x 520 Topics)
  router.get('/api/public/ai-hub', (req: Request, res: Response) => {
    const region = String(req.query.region || 'all') as 'all' | 'india' | 'global';
    const category = String(req.query.category || 'all');
    const subject = String(req.query.subject || 'all');
    const q = String(req.query.q || '').trim();
    const cacheKey = `aihub:v1:${region}:${category}:${subject}:${q}`;
    serveCachedJson(req, res, store, cacheKey, 'ai_hub', () => {
      const allModels = store.getAiHubModels();
      const allTopics = store.getAiHubTopics();
      const stats = getAiHubStats(allModels, allTopics);
      const models = filterAiModels(allModels, {
        region,
        category: category as any,
        q,
      });
      const topics = filterAiTopics(allTopics, {
        subjectSlug: subject,
        q,
      });
      return {
        stats,
        categories: AI_MODEL_CATEGORIES,
        subjects: AI_HUB_SUBJECTS,
        models,
        topics,
      };
    });
  });

  router.get('/api/public/ai-hub/topics/:slug', (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').trim();
    const topic = store.getAiHubTopicBySlug(slug);
    if (!topic) {
      res.status(404).json({ error: 'AI Hub topic not found.' });
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.json({ topic });
  });

  return router;
}
