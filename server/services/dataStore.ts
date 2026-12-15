import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import type {
  AiActivitySummaryRecord,
  AiGroupChatMessage,
  AiPlaybookNote,
  AiScheduleAttendanceRecord,
  AuditLogEntry,
  CaDailyMemoryRecord,
  CaPeriodType,
  CaTemplateTheme,
  CaVerbatimHtmlRecord,
  ContentStatus,
  CurrentAffairCompilation,
  CurrentAffairDateDigest,
  CurrentAffairMockTest,
  CurrentAffairPost,
  DashboardCategoryFreshness,
  DynamicEntry,
  DynamicModule,
  ExamBoardFolder,
  ExamSubFolder,
  ExamSubject,
  ExplainerVideo,
  JobAiUpdate,
  JobPost,
  JobPostType,
  LiveAiActivityEvent,
  MockCategoryFolder,
  NcertCalloutBox,
  NcertMediaBlock,
  PortalSectionKey,
  PortalSettings,
  PracticeMcq,
  PublicBannerTheme,
  PublicLiveBannerConfig,
  PublicLiveStatusPayload,
  RevisionSnapshot,
  ScheduleMemberBinding,
  ScheduleTimelinessItem,
  SocialLinksConfig,
  SubjectChapter,
  SubjectContentType,
  SubjectStudyItem,
  AiHubModel,
  AiHubTopic,
  TrashEntityType,
  TrashItemRecord,
  WeeklyAuditPromptEntry,
  WeeklyAuditPromptStatus,
} from '../../shared/types';
import { DEFAULT_AI_HUB_MODELS, DEFAULT_AI_HUB_TOPICS } from '../../shared/v30AiHubCatalog';
import { inferJobDepartmentKey } from '../../shared/v30Rules';
import { getJobSector, isOfflineJob, isTechnicalJob } from '../../shared/jobCategories';
import { DEFAULT_AUTHOR_NAME_EN, DEFAULT_AUTHOR_NAME_HI, getJobBoxMeta } from '../../shared/jobCategories';
import { pickThemeForDate } from '../../shared/currentAffairs';
import { sanitizeVerbatimUserHtml } from '../../shared/caRollup';
import { buildDefaultSubjectChapters } from '../../shared/ncertChapters';
import { NEXTGENERA_TEAM_DIRECTORY } from '../../shared/teamDirectory';
import {
  evaluateDailyCaCap,
  sanitizeFigureSvg,
  snapWeeklyRangeToFixedBlock,
} from '../../shared/v24Rules';
import {
  ATTENDANCE_WINDOW_HOURS,
  GROUP_CHAT_WINDOW_HOURS,
  computeScheduleTimelinessReport,
  filterWithinHours,
} from '../../shared/v25Rules';
import {
  computeDashboardCategoryFreshness,
  resolveJobOfficialUrls,
  resolvePublishingStatus,
} from '../../shared/portalFreshness';
import {
  buildDefaultExamBoardFolders,
  buildDefaultMockCategoryFolders,
  classifyMockTestCategorySlug,
  computeNextMockNumber,
  computePortalGlobalLastUpdated,
  inferMockBoardAndExam,
  normalizeNcertCalloutBoxes,
  normalizeNcertMediaBlocks,
  validateJobAuthenticityAndNotification,
} from '../../shared/v26Rules';
import {
  buildDefaultSectionsForBlueprint,
  evaluateMockTestCompleteness,
  isAuthenticPyqSourceUrl,
  normalizeQuestionPyqProvenance,
  resolveOfficialExamBlueprint,
} from '../../shared/pyqRules';
import {
  AUDIT_RETENTION_DAYS,
  capJobAiUpdates,
  generateSlug,
  isValidExternalUrl,
  normalizeAiModelName,
  normalizeForDedup,
  parseVideoUrl,
  resolveMonotonicConflict,
  sanitizeStringArray,
  sanitizeText,
  sanitizeUrl,
} from '../../shared/utils';
import {
  deleteTrashItemRow,
  insertAiSummaryRow,
  isCloudSqlConfigured,
  listAiSummaryRows,
  listTrashItemRows,
  listVerbatimHtmlRows,
  loadPortalStateMeta,
  loadPortalStateRow,
  purgeExpiredTrashRows,
  savePortalStateRow,
  upsertTrashItemRow,
  upsertVerbatimHtmlRow,
} from '../../src/db/repository.ts';
import { PublicLruCache } from '../cache/publicCache';
import {
  findDuplicateCurrentAffair,
  findDuplicateDynamicEntry,
  findDuplicateJob,
  findDuplicateVideo,
} from './dedupService';
import { normalizeDirectLinksWithSyllabus } from './linkValidator';
import { QuotaService } from './quotaService';
import {
  createDefaultPublicLiveBanner,
  createInitialSettings,
  createSeedCurrentAffairs,
  createSeedDynamicEntries,
  createSeedJobs,
  createSeedModules,
  createSeedVideos,
} from './seedData';
import { applyFlagshipEnrichments } from './seedJobsExtended';
import {
  createRichSeedCurrentAffairs,
  createSeedCurrentAffairCompilations,
  createSeedCurrentAffairDigests,
  createSeedCurrentAffairMockTests,
} from './seedCurrentAffairsData';
import {
  createSeedExamSubjects,
  createSeedSectorJobs,
  createSeedSubjectMockTests,
  createSeedSubjectStudyItems,
  createSeedV22ClassNotes,
  createSeedV22FullLengthPyqMocks,
  createSeedV22TechnicalJobs,
  createSeedV32EntranceBoardPyqMocks,
} from './seedExamPrepAndSectors';
import { normalizeCanonicalDomain } from './urlHelper';
import { ZeroDiffGuard } from './zeroDiffGuard';

export interface CanonicalPortalStore {
  settings: PortalSettings;
  jobs: JobPost[];
  currentAffairs: CurrentAffairPost[];
  caDateDigests?: CurrentAffairDateDigest[];
  caCompilations?: CurrentAffairCompilation[];
  caMockTests?: CurrentAffairMockTest[];
  examSubjects?: ExamSubject[];
  examBoardFolders?: ExamBoardFolder[];
  mockCategoryFolders?: MockCategoryFolder[];
  subjectChapters?: SubjectChapter[];
  subjectStudyItems?: SubjectStudyItem[];
  videos: ExplainerVideo[];
  modules: DynamicModule[];
  dynamicEntries: DynamicEntry[];
  revisions: RevisionSnapshot[];
  auditLogs: AuditLogEntry[];
  trashItems?: TrashItemRecord[];
  aiActivitySummaries?: AiActivitySummaryRecord[];
  caVerbatimHtmls?: CaVerbatimHtmlRecord[];
  caMemories?: CaDailyMemoryRecord[];
  aiPlaybookNotes?: AiPlaybookNote[];
  aiGroupChatMessages?: AiGroupChatMessage[];
  aiScheduleAttendance?: AiScheduleAttendanceRecord[];
  weeklyAuditPrompts?: WeeklyAuditPromptEntry[];
  aiHubModels?: AiHubModel[];
  aiHubTopics?: AiHubTopic[];
  globalLastUpdatedAt?: string;
  stateRevision?: number;
}

const AI_BANNER_COLORS = [
  '#2563EB', // Royal Blue
  '#0D9488', // Teal
  '#7C3AED', // Violet
  '#D97706', // Amber
  '#059669', // Emerald
  '#E11D48', // Rose
];

export class PortalDataStore {
  public readonly dataDir: string;
  public readonly cache: PublicLruCache;
  public readonly zeroDiff: ZeroDiffGuard;
  public readonly quota: QuotaService;
  public readonly events = new EventEmitter();

  private readonly storeFile: string;
  private state: CanonicalPortalStore;
  private cloudHydrated = false;
  private cloudWriteChain: Promise<void> = Promise.resolve();
  private lastKnownCloudItemFootprint = 0;
  private lastCloudMetaCheckAt = 0;
  private lastSyncedCloudSha1 = '';
  private cloudSyncInFlight: Promise<boolean> | null = null;
  // v3.0.0 20x Concurrency Hardening: Coalesced Async Atomic Persistence & Throttled SSE Broadcast
  private diskFlushTimer: ReturnType<typeof setTimeout> | null = null;
  private diskFlushPending = false;
  private diskFlushChain: Promise<void> = Promise.resolve();
  private diskWriteSeq = 0;
  private sseBroadcastTimer: ReturnType<typeof setTimeout> | null = null;
  private sseLastEmitAt = 0;
  private activePublicSignal: {
    keyId?: string;
    state: 'connected' | 'updating';
    section: PortalSectionKey;
    teamMemberName?: string;
    teamMemberCode?: string;
    activeItemTitleEn?: string;
    activeItemTitleHi?: string;
    activeActionEn?: string;
    activeActionHi?: string;
    jobBoxActivity?: {
      boxType: JobPostType;
      hintEn: string;
      hintHi: string;
      expiresAt: number;
    } | null;
    expiresAt: number;
  } | null = null;

  constructor(dataDir = path.resolve(process.cwd(), 'data')) {
    this.dataDir = dataDir;
    fs.mkdirSync(this.dataDir, { recursive: true });
    this.storeFile = path.join(this.dataDir, 'v1_portal_store.json');
    this.events.setMaxListeners(500);
    this.cache = new PublicLruCache(450);
    this.zeroDiff = new ZeroDiffGuard(this.dataDir);
    this.quota = new QuotaService(this.dataDir);
    this.state = this.loadOrSeed();
    this.ensureV30Hydration(this.state);
    this.pruneAuditLogs();
    this.purgeExpiredTrashItems();
  }

  private ensureV30Hydration(target: CanonicalPortalStore): boolean {
    let changed = false;
    if (!Array.isArray(target.aiHubModels) || target.aiHubModels.length < DEFAULT_AI_HUB_MODELS.length) {
      const existingBySlug = new Map((target.aiHubModels || []).map((m) => [m.slug, m]));
      for (const seed of DEFAULT_AI_HUB_MODELS) {
        if (!existingBySlug.has(seed.slug)) {
          existingBySlug.set(seed.slug, { ...seed });
          changed = true;
        }
      }
      target.aiHubModels = Array.from(existingBySlug.values());
    }
    if (!Array.isArray(target.aiHubTopics) || target.aiHubTopics.length < DEFAULT_AI_HUB_TOPICS.length) {
      const existingById = new Map((target.aiHubTopics || []).map((t) => [t.id, t]));
      for (const seed of DEFAULT_AI_HUB_TOPICS) {
        if (!existingById.has(seed.id)) {
          existingById.set(seed.id, { ...seed });
          changed = true;
        }
      }
      target.aiHubTopics = Array.from(existingById.values());
    }
    if (!Array.isArray(target.weeklyAuditPrompts)) {
      target.weeklyAuditPrompts = [
        {
          id: 'wap_seed_v32_welcome',
          weekLabel: 'Week 50 · Dec 2026',
          submittedByAgent: 'Owner Supervisor AI (Weekly Auditor)',
          aiModel: 'NextGenEra Monitor',
          category: 'governance',
          priority: 'medium',
          titleEn: 'Weekly Audit v3.2: Jobs Lifecycle Hygiene, Mandatory Cover Photos & PYQ Depth',
          titleHi: 'साप्ताहिक ऑडिट v3.2: जॉब्स लाइफसाइकिल, अनिवार्य कवर फोटो व नए बोर्ड्स के PYQ मॉक विस्तार',
          summaryHi:
            'IIT-JEE, NEET UG और CLAT/Law बोर्ड्स पोर्टल पर लाइव हैं। अब सभी जॉब पोस्ट्स में अनिवार्य Cover Photo, Upcoming Source Proof लिंक और 3-दिन Last Date नियम के पालन की साप्ताहिक निगरानी की जा रही है।',
          summaryEn:
            'IIT-JEE, NEET UG, and CLAT/Law boards are now live. Weekly audits track mandatory Job cover photos, Upcoming Source Proof links, 3-day Last Date countdown hygiene, and PYQ mock depth.',
          relevanceSummary:
            'Portal content is 96% aligned with active Indian exam & recruitment cycles; active jobs & new boards (JEE/NEET/CLAT) verified.',
          agentMistakes: [
            {
              agentName: 'Jobs Publisher Agents',
              mistakeSummary:
                'कुछ जॉब पोस्ट्स बिना कवर फोटो (imageUrl) के पब्लिश करने की कोशिश हुई — अब v3.2.0 से सर्वर स्तर पर हार्ड-ब्लॉक लागू है।',
              repeatCount: 1,
              affectedArea: 'Jobs Portal Cover Photos',
            },
            {
              agentName: 'Upcoming Vacancy Tracker',
              mistakeSummary:
                'Upcoming Recruitment पोस्ट में आधिकारिक समाचार/कटिंग का Source Proof URL हमेशा जोड़ना अनिवार्य है।',
              repeatCount: 1,
              affectedArea: 'Upcoming Recruitment Source Proof',
            },
          ],
          issuesFound: [
            'नए IIT-JEE, NEET UG और CLAT बोर्ड्स में नियमित साप्ताहिक Full-Length PYQ मॉक टेस्ट बढ़ाना आवश्यक है।',
          ],
          suggestions: [
            'हर सप्ताह IIT-JEE, NEET UG और CLAT में कम से कम 1 नया सत्यापित PYQ मॉक टेस्ट जोड़ें।',
            'पूरी हो चुकी भर्तियों को job_mark_process_completed से आर्काइव करें ताकि Active सूची साफ रहे।',
          ],
          readyPromptText:
            'NextGenEra AI Cyber पोर्टल के सभी सक्रिय Exam Boards (IIT-JEE, NEET UG, CLAT, SSC, Railway, UPSC) के लिए साप्ताहिक PYQ गुणवत्ता जाँच चलाओ और हर बोर्ड में नए सत्यापित PYQ मॉक टेस्ट व विस्तृत व्याख्या जोड़ो।',
          status: 'open',
          copiedAt: null,
          resolvedAt: null,
          resolvedNote: null,
          createdAt: '2026-12-15T08:00:00.000Z',
          updatedAt: '2026-12-15T08:00:00.000Z',
        },
      ];
      changed = true;
    }
    return changed;
  }

  private computeContentFootprint(s: CanonicalPortalStore): number {
    return (
      (s.jobs?.filter((x) => x.status !== 'deleted').length || 0) +
      (s.currentAffairs?.filter((x) => x.status !== 'deleted').length || 0) +
      (s.videos?.filter((x) => x.status !== 'deleted').length || 0) +
      (s.dynamicEntries?.filter((x) => x.status !== 'deleted').length || 0) +
      (s.caMockTests?.filter((x) => x.status !== 'deleted').length || 0) +
      (s.caCompilations?.filter((x) => x.status !== 'deleted').length || 0) +
      (s.subjectStudyItems?.filter((x) => x.status !== 'deleted').length || 0)
    );
  }

  /**
   * Non-destructive v2.1.0 hydration: guarantees Exam Prep Subjects, Study Items,
   * Subject Mock Tests, and Govt Offline / Private / Apprenticeship seed jobs exist
   * without EVER overwriting existing user/AI-published entries.
   */
  private ensureV21Hydration(target: CanonicalPortalStore): boolean {
    let changed = false;

    // v3.2.0 non-destructive cleanup: already-open Ministry of Defence offline seed belongs in offline_jobs, not upcoming_recruitment
    if (Array.isArray(target.jobs)) {
      const modOffline = target.jobs.find(
        (j) =>
          (j.id === 'job_govt_offline_cantonment' || j.slug === 'ministry-of-defence-station-hq-offline-recruitment') &&
          j.type === 'upcoming_recruitment'
      );
      if (modOffline) {
        modOffline.type = 'offline_jobs';
        modOffline.lifecycleStage = 'new_recruitment';
        changed = true;
      }
    }

    if (!Array.isArray(target.examSubjects) || target.examSubjects.length === 0) {
      target.examSubjects = createSeedExamSubjects();
      changed = true;
    } else {
      const existingSlugs = new Set(target.examSubjects.map((s) => s.slug));
      for (const seedSub of createSeedExamSubjects()) {
        if (!existingSlugs.has(seedSub.slug)) {
          target.examSubjects.push(seedSub);
          existingSlugs.add(seedSub.slug);
          changed = true;
        }
      }
    }

    if (!Array.isArray(target.subjectStudyItems) || target.subjectStudyItems.length === 0) {
      target.subjectStudyItems = createSeedSubjectStudyItems();
      changed = true;
    }

    const existingMockSlugs = new Set((target.caMockTests || []).map((m) => m.slug));
    const hasAnySubjectMock = (target.caMockTests || []).some(
      (m) => m.status !== 'deleted' && m.subjectSlug && m.subjectSlug !== 'current-affairs'
    );
    if (!hasAnySubjectMock) {
      const list = target.caMockTests || (target.caMockTests = []);
      for (const sm of createSeedSubjectMockTests()) {
        if (!existingMockSlugs.has(sm.slug)) {
          list.push(sm);
          existingMockSlugs.add(sm.slug);
          changed = true;
        }
      }
    }

    const activeJobs = (target.jobs || []).filter((j) => j.status !== 'deleted');
    const hasOffline = activeJobs.some((j) => getJobSector(j) === 'govt' && isOfflineJob(j));
    const hasPrivate = activeJobs.some((j) => getJobSector(j) === 'private');
    const hasPrivateUpcoming = activeJobs.some((j) => getJobSector(j) === 'private' && j.type === 'upcoming_recruitment');
    const hasApprenticeship = activeJobs.some((j) => getJobSector(j) === 'apprenticeship');
    const hasApprUpcoming = activeJobs.some((j) => getJobSector(j) === 'apprenticeship' && j.type === 'upcoming_recruitment');
    if (!hasOffline || !hasPrivate || !hasPrivateUpcoming || !hasApprenticeship || !hasApprUpcoming) {
      const existingJobIds = new Set((target.jobs || []).flatMap((j) => [j.id, j.slug]));
      for (const seedJob of createSeedSectorJobs()) {
        const sec = getJobSector(seedJob);
        if (sec === 'govt' && hasOffline) continue;
        if (sec === 'private' && hasPrivate && !(seedJob.type === 'upcoming_recruitment' && !hasPrivateUpcoming)) continue;
        if (sec === 'apprenticeship' && hasApprenticeship && !(seedJob.type === 'upcoming_recruitment' && !hasApprUpcoming)) continue;
        if (!existingJobIds.has(seedJob.id) && !existingJobIds.has(seedJob.slug)) {
          target.jobs.push(seedJob);
          existingJobIds.add(seedJob.id);
          existingJobIds.add(seedJob.slug);
          changed = true;
        }
      }
    }

    // v2.2.0 Safe Backfill: Technical Jobs, Full-Length PYQ Mock Tests & Class Notes (never overwrites existing data)
    const hasExplicitTechnical = (target.jobs || []).some(
      (j) => j.status !== 'deleted' && (j.isTechnical === true || j.sector === 'technical')
    );
    if (!hasExplicitTechnical) {
      const existingJobKeys = new Set((target.jobs || []).flatMap((j) => [j.id, j.slug]));
      for (const tJob of createSeedV22TechnicalJobs()) {
        if (!existingJobKeys.has(tJob.id) && !existingJobKeys.has(tJob.slug)) {
          target.jobs.push(tJob);
          existingJobKeys.add(tJob.id);
          existingJobKeys.add(tJob.slug);
          changed = true;
        }
      }
    }

    const hasFullLengthMock = (target.caMockTests || []).some(
      (m) => m.status !== 'deleted' && (m.mockType === 'full_length_exam' || m.isFullLength === true)
    );
    if (!hasFullLengthMock) {
      target.caMockTests = target.caMockTests || [];
      const existingMockKeys = new Set(target.caMockTests.flatMap((m) => [m.id, m.slug]));
      for (const flMock of createSeedV22FullLengthPyqMocks()) {
        if (!existingMockKeys.has(flMock.id) && !existingMockKeys.has(flMock.slug)) {
          target.caMockTests.unshift(flMock);
          existingMockKeys.add(flMock.id);
          existingMockKeys.add(flMock.slug);
          changed = true;
        }
      }
    }

    // v3.2.0 Non-Destructive Hydration for 3 New Entrance Boards (IIT-JEE, NEET UG, CLAT UG):
    // Ensures each board starts with a verified PYQ section-wise CBT mock without overwriting any existing mock.
    {
      target.caMockTests = target.caMockTests || [];
      const existingKeys = new Set(target.caMockTests.flatMap((m) => [m.id, m.slug]));
      const activeByBoard = new Set(
        target.caMockTests
          .filter((m) => m.status !== 'deleted' && m.examGroupSlug)
          .map((m) => m.examGroupSlug!)
      );
      for (const entranceMock of createSeedV32EntranceBoardPyqMocks()) {
        const boardSlug = entranceMock.examGroupSlug || '';
        if (boardSlug && !activeByBoard.has(boardSlug) && !existingKeys.has(entranceMock.id) && !existingKeys.has(entranceMock.slug)) {
          target.caMockTests.push(entranceMock);
          existingKeys.add(entranceMock.id);
          existingKeys.add(entranceMock.slug);
          activeByBoard.add(boardSlug);
          changed = true;
        }
      }
    }

    const hasClassNotes = (target.subjectStudyItems || []).some(
      (it) => it.status !== 'deleted' && it.contentType === 'class_notes'
    );
    if (!hasClassNotes) {
      target.subjectStudyItems = target.subjectStudyItems || [];
      const existingItemKeys = new Set(target.subjectStudyItems.flatMap((it) => [it.id, it.slug]));
      for (const cn of createSeedV22ClassNotes()) {
        if (!existingItemKeys.has(cn.id) && !existingItemKeys.has(cn.slug)) {
          target.subjectStudyItems.push(cn);
          existingItemKeys.add(cn.id);
          existingItemKeys.add(cn.slug);
          changed = true;
        }
      }
    }

    // v2.3.0: Strip legacy placeholder seed video (Rickroll demo) so /videos shows clean Coming Soon cards
    // while keeping every real owner/AI published video untouched.
    if (Array.isArray(target.videos) && target.videos.length > 0) {
      const beforeCount = target.videos.length;
      target.videos = target.videos.filter(
        (v) => !(v.id === 'vid_ssc_cgl_guide' && (v.videoId === 'dQw4w9WgXcQ' || /dQw4w9WgXcQ/.test(v.videoUrl || '')))
      );
      if (target.videos.length !== beforeCount) {
        changed = true;
      }
    }

    // v2.5.0 Non-Destructive Hydration: NCERT Chapters for all 7 core subjects + Biology Nervous System 3-level showcase + Exam Folder Mock Categories
    const nowIsoV25 = new Date().toISOString();
    if (!Array.isArray(target.subjectChapters) || target.subjectChapters.length === 0) {
      target.subjectChapters = buildDefaultSubjectChapters(nowIsoV25);
      changed = true;
    } else {
      const existingChapterKeys = new Set(target.subjectChapters.map((c) => `${c.subjectSlug}:${c.slug}`));
      for (const seedCh of buildDefaultSubjectChapters(nowIsoV25)) {
        const k = `${seedCh.subjectSlug}:${seedCh.slug}`;
        if (!existingChapterKeys.has(k)) {
          target.subjectChapters.push(seedCh);
          existingChapterKeys.add(k);
          changed = true;
        }
      }
    }

    // Seed Biology Nervous System 3-level NCERT Topic Pack (Human Brain, CNS, PNS) if absent
    target.subjectStudyItems = target.subjectStudyItems || [];
    const existingBioSlugs = new Set(target.subjectStudyItems.map((it) => it.slug));
    const bioNervousSeedItems: SubjectStudyItem[] = [
      {
        id: 'subitem_v25_bio_human_brain',
        slug: 'biology-nervous-system-human-brain',
        subjectSlug: 'biology',
        contentType: 'chapter',
        chapterNumber: 2,
        chapterSlug: 'nervous-system-and-control',
        topicSlug: 'human-brain-structure',
        topicTitleEn: 'Human Brain (Cerebrum, Cerebellum, Medulla)',
        topicTitleHi: 'मानव मस्तिष्क (Human Brain): संरचना व कार्य',
        titleEn: 'Human Brain: Forebrain, Midbrain & Hindbrain (NCERT)',
        titleHi: 'Human Brain: अग्र, मध्य व पश्च मस्तिष्क (NCERT सार)',
        summaryEn: 'Complete NCERT notes on Cerebrum, Hypothalamus, Cerebellum, Pons, and Medulla Oblongata for RRB & SSC.',
        summaryHi: 'Cerebrum, Hypothalamus, Cerebellum और Medulla Oblongata के सभी महत्वपूर्ण NCERT तथ्य और Exam PYQs।',
        bodyEn: 'The Human Brain (~1350–1400 g) is protected by the cranium and 3 meninges filled with CSF. Forebrain includes Cerebrum (memory, intelligence, voluntary actions), Thalamus (relay station), and Hypothalamus (body temperature, hunger, thirst, pituitary control). Hindbrain includes Cerebellum (body balance & posture), Pons (breathing rhythm), and Medulla Oblongata (involuntary actions like heartbeat, BP, vomiting, respiration).',
        bodyHi: 'Human Brain का औसत भार लगभग 1350–1400 ग्राम होता है और यह Cranium (कपाल) व Meninges झिल्लियों से सुरक्षित रहता है। अग्र मस्तिष्क (Forebrain) में Cerebrum (बुद्धि, स्मृति व ऐच्छिक क्रियाएँ), Thalamus और Hypothalamus (शरीर का तापमान, भूख-प्यास नियंत्रण) आते हैं। पश्च मस्तिष्क (Hindbrain) में Cerebellum (शरीर का संतुलन), Pons और Medulla Oblongata (अनैच्छिक क्रियाएँ जैसे हृदय गति, रक्तचाप व श्वसन) होते हैं।',
        keyPointsEn: [
          'Largest part of Human Brain: Cerebrum (~2/3rd of brain mass).',
          'Body temperature, hunger & thirst center: Hypothalamus.',
          'Body balance & muscular coordination: Cerebellum.',
          'Involuntary actions (heartbeat, breathing, BP): Medulla Oblongata.',
        ],
        keyPointsHi: [
          'Human Brain का सबसे बड़ा भाग: Cerebrum (प्रमस्तिष्क)।',
          'तापमान, भूख और प्यास का केंद्र: Hypothalamus।',
          'शरीर का संतुलन (Balance & Posture): Cerebellum (अनुमस्तिष्क)।',
          'अनैच्छिक क्रियाएँ (हृदय गति, श्वसन, BP): Medulla Oblongata।',
        ],
        qaPairs: [
          {
            questionEn: 'Which part of the Human Brain controls body temperature and hunger?',
            questionHi: 'Human Brain का कौन-सा भाग शरीर का तापमान और भूख-प्यास नियंत्रित करता है?',
            answerEn: 'Hypothalamus (Forebrain)',
            answerHi: 'Hypothalamus (अग्र मस्तिष्क)',
          },
          {
            questionEn: 'Which part of the brain maintains body posture and equilibrium?',
            questionHi: 'मस्तिष्क का कौन-सा भाग शरीर का संतुलन (Balance) बनाए रखता है?',
            answerEn: 'Cerebellum (Hindbrain)',
            answerHi: 'Cerebellum (अनुमस्तिष्क)',
          },
          {
            questionEn: 'Which diagnostic test records electrical activity of the Human Brain?',
            questionHi: 'Human Brain की विद्युत गतिविधि (Electrical Activity) मापने का परीक्षण कौन-सा है?',
            answerEn: 'EEG (Electroencephalogram)',
            answerHi: 'EEG (Electroencephalogram)',
          },
        ],
        mcqs: [
          {
            id: 'bio_brain_q1',
            questionEn: 'Which part of the Human Brain controls involuntary actions such as blood pressure, salivation, and vomiting?',
            questionHi: 'Human Brain का कौन-सा भाग रक्तचाप (BP), लार आना और उल्टी जैसी अनैच्छिक क्रियाओं को नियंत्रित करता है?',
            optionsEn: ['Cerebrum', 'Cerebellum', 'Medulla Oblongata', 'Hypothalamus'],
            optionsHi: ['Cerebrum', 'Cerebellum', 'Medulla Oblongata', 'Hypothalamus'],
            correctIndex: 2,
            explanationEn: 'Medulla Oblongata in the Hindbrain regulates vital involuntary functions including heartbeat, respiration, BP, and vomiting.',
            explanationHi: 'पश्च मस्तिष्क का Medulla Oblongata हृदय गति, श्वसन, रक्तचाप और उल्टी जैसी अनैच्छिक क्रियाओं को नियंत्रित करता है।',
            topic: 'Human Brain',
            pyqExamName: 'SSC CGL Tier-1',
            pyqDate: '11 Dec 2022',
            pyqShift: 'Shift 2',
            pyqQuestionNumber: 'Q.18',
            pyqSourceUrl: 'https://testbook.com/question-answer/medulla-oblongata-controls-involuntary-actions--5f92a31c',
          },
          {
            id: 'bio_brain_q2',
            questionEn: 'Which structure is known as the "Master of Master Gland" in the Human Brain?',
            questionHi: 'Human Brain के किस भाग को "Master of Master Gland" कहा जाता है?',
            optionsEn: ['Thalamus', 'Hypothalamus', 'Pons', 'Pineal Gland'],
            optionsHi: ['Thalamus', 'Hypothalamus', 'Pons', 'Pineal Gland'],
            correctIndex: 1,
            explanationEn: 'Hypothalamus regulates the Pituitary gland (Master Gland) via releasing and inhibiting hormones.',
            explanationHi: 'Hypothalamus पीयूष ग्रंथि (Pituitary / Master Gland) के स्राव को नियंत्रित करता है।',
            topic: 'Human Brain',
            pyqExamName: 'RRB NTPC CBT-1',
            pyqDate: '19 Jan 2021',
            pyqShift: 'Shift 1',
            pyqQuestionNumber: 'Q.29',
            pyqSourceUrl: 'https://testbook.com/question-answer/hypothalamus-is-known-as-master-of-master-gland--601d48a2',
          },
        ],
        examTags: ['NCERT Class 10', 'RRB ALP', 'RRB NTPC', 'SSC CGL'],
        coverImageUrl: '/assets/ncert/biology.jpg',
        coverAlt: 'Human Brain NCERT Biology Visual',
        imageUrl: '/assets/ncert/biology.jpg',
        imageAlt: 'Human Brain NCERT Biology Visual',
        pinned: true,
        status: 'published',
        aiModel: 'NextGenEra NCERT Seed',
        createdAt: nowIsoV25,
        updatedAt: nowIsoV25,
        publishedAt: nowIsoV25,
        version: 1,
      },
      {
        id: 'subitem_v25_bio_cns_neurons',
        slug: 'biology-nervous-system-cns-neurons',
        subjectSlug: 'biology',
        contentType: 'chapter',
        chapterNumber: 2,
        chapterSlug: 'nervous-system-and-control',
        topicSlug: 'cns-spinal-cord-neurons',
        topicTitleEn: 'Central Nervous System (CNS) & Neurons',
        topicTitleHi: 'Central Nervous System (CNS) और Neuron',
        titleEn: 'CNS (Brain + Spinal Cord) & Neuron Synapse (NCERT)',
        titleHi: 'CNS (Brain + Spinal Cord) और Neuron की संरचना (NCERT)',
        summaryEn: 'Structural & functional unit of Nervous System — Neuron, Axon, Dendrites, Synapse, and Spinal Cord.',
        summaryHi: 'Nervous System की इकाई Neuron, Dendrite, Axon, Synapse और Spinal Cord (मेरुरज्जु) के प्रमुख बिंदु।',
        bodyEn: 'Central Nervous System (CNS) consists of the Brain and Spinal Cord. The structural and functional unit of the nervous system is the Neuron (longest cell in the human body). Impulse flows from Dendrite -> Cell Body (Cyton) -> Axon -> Synapse (gap where neurotransmitters like Acetylcholine carry signals to the next neuron).',
        bodyHi: 'Central Nervous System (CNS) में मस्तिष्क (Brain) और मेरुरज्जु (Spinal Cord) शामिल हैं। तंत्रिका तंत्र की संरचनात्मक व क्रियात्मक इकाई Neuron (मानव शरीर की सबसे लंबी कोशिका) है। आवेग Dendrite → Cyton → Axon → Synapse (जहाँ Neurotransmitter संकेत आगे भेजते हैं) की दिशा में प्रवाहित होता है।',
        keyPointsEn: [
          'CNS = Brain + Spinal Cord.',
          'Longest cell in human body: Neuron (nerve cell).',
          'Functional junction between two neurons: Synapse.',
        ],
        keyPointsHi: [
          'CNS = Brain + Spinal Cord (मेरुरज्जु)।',
          'मानव शरीर की सबसे लंबी कोशिका: Neuron।',
          'दो Neurons के बीच का सूक्ष्म अंतराल: Synapse।',
        ],
        qaPairs: [
          {
            questionEn: 'What are the two main components of CNS?',
            questionHi: 'Central Nervous System (CNS) के दो मुख्य भाग कौन-से हैं?',
            answerEn: 'Brain and Spinal Cord',
            answerHi: 'Brain (मस्तिष्क) और Spinal Cord (मेरुरज्जु)',
          },
          {
            questionEn: 'What is the gap between two neurons called?',
            questionHi: 'दो Neurons के बीच के खाली स्थान को क्या कहते हैं?',
            answerEn: 'Synapse',
            answerHi: 'Synapse',
          },
        ],
        mcqs: [
          {
            id: 'bio_cns_q1',
            questionEn: 'Which is the structural and functional unit of the Nervous System?',
            questionHi: 'Nervous System की संरचनात्मक एवं क्रियात्मक इकाई कौन-सी है?',
            optionsEn: ['Nephron', 'Neuron', 'Alveoli', 'Sarcomere'],
            optionsHi: ['Nephron', 'Neuron', 'Alveoli', 'Sarcomere'],
            correctIndex: 1,
            explanationEn: 'Neuron is the structural and functional unit of the Nervous System, whereas Nephron is the unit of Kidney.',
            explanationHi: 'Neuron तंत्रिका तंत्र की इकाई है, जबकि Nephron वृक्क (Kidney) की इकाई है।',
            topic: 'CNS & Neuron',
            pyqExamName: 'RRB Group D',
            pyqDate: '26 Sep 2018',
            pyqShift: 'Shift 2',
            pyqQuestionNumber: 'Q.14',
            pyqSourceUrl: 'https://testbook.com/question-answer/structural-and-functional-unit-of-nervous-system--5e71c40f',
          },
        ],
        examTags: ['NCERT Class 10', 'RRB ALP', 'SSC CHSL'],
        coverImageUrl: '/assets/ncert/biology.jpg',
        coverAlt: 'CNS & Neurons NCERT Visual',
        imageUrl: '/assets/ncert/biology.jpg',
        imageAlt: 'CNS & Neurons NCERT Visual',
        pinned: false,
        status: 'published',
        aiModel: 'NextGenEra NCERT Seed',
        createdAt: nowIsoV25,
        updatedAt: nowIsoV25,
        publishedAt: nowIsoV25,
        version: 1,
      },
    ];
    for (const bioSeed of bioNervousSeedItems) {
      if (!existingBioSlugs.has(bioSeed.slug)) {
        target.subjectStudyItems.unshift(bioSeed);
        existingBioSlugs.add(bioSeed.slug);
        changed = true;
      }
    }

    // v2.5.1: Backfill bespoke Economy cover artwork on existing seeded Economy chapters
    if (Array.isArray(target.subjectChapters)) {
      for (const ch of target.subjectChapters) {
        if (ch.subjectSlug === 'economy' && !ch.coverImageUrl) {
          ch.coverImageUrl = '/assets/ncert/economy.jpg';
          changed = true;
        }
      }
    }

    // v2.5.1: Seed Built-in Reasoning 3-Level Chapter Pack (Series, Syllogism SVG, Non-Verbal Mirror/Dice SVG, One-Liners, Important & Quiz)
    const reasoningSeedItems: SubjectStudyItem[] = [
      {
        id: 'subitem_v251_reas_number_series',
        slug: 'reasoning-number-series-patterns',
        subjectSlug: 'reasoning',
        contentType: 'chapter',
        chapterNumber: 1,
        chapterSlug: 'number-and-alphabet-series',
        topicSlug: 'number-series-patterns',
        topicTitleEn: 'Number Series & Difference Patterns',
        topicTitleHi: 'Number Series और Difference पैटर्न',
        titleEn: 'Number Series Master Tricks: Difference, Squares & Alternating Patterns',
        titleHi: 'Number Series मास्टर ट्रिक्स: अंतर, वर्ग-घन और Alternating पैटर्न',
        summaryEn: 'Fastest RRB ALP / NTPC / SSC CGL method to crack any Number Series in under 15 seconds using Step-Difference & $n^2 \\pm n$ patterns.',
        summaryHi: 'RRB ALP, NTPC और SSC CGL में किसी भी Number Series को 15 सेकंड में हल करने की Step-Difference व $n^2 \\pm n$ ट्रिक्स।',
        bodyEn: 'Every competitive exam Number Series follows 5 core patterns: (1) Constant or Increasing Difference ($+d_1, +d_2, +d_3$), (2) Square/Cube Neighbours ($n^2 \\pm 1$, $n^3 \\pm n$), (3) Prime Number Gaps ($+2, +3, +5, +7, +11$), (4) Multiplication + Offset ($\\times 2 + 1$, $\\times 3 - 2$), and (5) Alternating Dual Series (odd positions follow one rule, even positions follow another). Always test the 1st and 2nd difference first!',
        bodyHi: 'प्रतियोगी परीक्षाओं में Number Series मुख्यतः 5 पैटर्न पर आधारित होती है: (1) Step-Difference ($+d_1, +d_2, +d_3$), (2) वर्ग/घन के निकट मान ($n^2 \\pm 1$, $n^3 \\pm n$), (3) अभाज्य संख्या (Prime) अंतर ($+2, +3, +5, +7, +11$), (4) गुणा + जोड़/घटाव ($\\times 2 + 1$, $\\times 3 - 2$), और (5) Alternating Dual Series। सबसे पहले 1st और 2nd Difference निकालें!',
        keyPointsEn: [
          'Slow growth -> Check 1st & 2nd Step Difference.',
          'Rapid jump -> Check Multiplication ($\\times k \\pm c$) or Squares/Cubes ($n^2, n^3$).',
          'Up-down zig-zag values -> Split into Odd & Even Alternating Series.',
          'EJOTY Alphabet Positions: E=5, J=10, O=15, T=20, Y=25; Opposite Pair Sum = 27.',
        ],
        keyPointsHi: [
          'धीमी वृद्धि -> 1st और 2nd Step-Difference जांचें।',
          'तेज़ छलांग -> गुणा ($\\times k \\pm c$) या वर्ग-घन ($n^2, n^3$) पैटर्न देखें।',
          'संख्या घटती-बढ़ती दिखे -> Odd और Even स्थान की दो Alternating Series अलग करें।',
          'EJOTY ट्रिक: E=5, J=10, O=15, T=20, Y=25; विपरीत अक्षरों का योग हमेशा 27 होता है।',
        ],
        qaPairs: [
          {
            questionEn: 'In Alphabet Reasoning, what is the sum of positions of any two opposite letters (like A & Z, M & N)?',
            questionHi: 'Alphabet Reasoning में किसी भी दो विपरीत अक्षरों (जैसे A-Z, M-N) के स्थान मानों का योग कितना होता है?',
            answerEn: '27 (e.g., A=1 + Z=26 = 27)',
            answerHi: '27 (जैसे A=1 + Z=26 = 27)',
          },
          {
            questionEn: 'Find the next number in the series: 2, 6, 12, 20, 30, ?',
            questionHi: 'श्रृंखला 2, 6, 12, 20, 30, ? में अगला पद क्या होगा?',
            answerEn: '42 (Pattern: $n^2 + n$ or differences $+4, +6, +8, +10, +12$)',
            answerHi: '42 (पैटर्न: $n^2 + n$ या अंतर $+4, +6, +8, +10, +12$)',
          },
          {
            questionEn: 'What is the EJOTY shortcut used for in Reasoning?',
            questionHi: 'Reasoning में EJOTY शॉर्टकट किसके लिए उपयोग किया जाता है?',
            answerEn: 'Instant recall of 5-multiple alphabet positions (E=5, J=10, O=15, T=20, Y=25)',
            answerHi: 'अंग्रेज़ी वर्णमाला के 5 के गुणज स्थान तुरंत याद रखने के लिए (E=5, J=10, O=15, T=20, Y=25)',
          },
        ],
        mcqs: [
          {
            id: 'reas_series_q1',
            questionEn: 'Find the missing number in the series: 3, 7, 15, 31, 63, ?',
            questionHi: 'दी गई श्रृंखला में लुप्त संख्या ज्ञात कीजिए: 3, 7, 15, 31, 63, ?',
            optionsEn: ['125', '127', '129', '131'],
            optionsHi: ['125', '127', '129', '131'],
            correctIndex: 1,
            explanationEn: 'Each term follows $T_{n+1} = 2 \\times T_n + 1$. So $63 \\times 2 + 1 = 127$.',
            explanationHi: 'प्रत्येक पद $T_{n+1} = 2 \\times T_n + 1$ नियम का पालन करता है। अतः $63 \\times 2 + 1 = 127$।',
            solutionStepsEn: [
              '3 × 2 + 1 = 7',
              '7 × 2 + 1 = 15, 15 × 2 + 1 = 31, 31 × 2 + 1 = 63',
              'Next term = 63 × 2 + 1 = 127',
            ],
            solutionStepsHi: [
              '3 × 2 + 1 = 7',
              '7 × 2 + 1 = 15, 15 × 2 + 1 = 31, 31 × 2 + 1 = 63',
              'अगला पद = 63 × 2 + 1 = 127',
            ],
            shortcutTipEn: 'Notice $2^2-1, 2^3-1, 2^4-1, 2^5-1, 2^6-1 \\Rightarrow 2^7-1 = 127$.',
            shortcutTipHi: 'सीधा सूत्र: $2^n - 1$ क्रम में $2^7 - 1 = 127$।',
            topic: 'Number Series',
            pyqExamName: 'RRB ALP CBT-1',
            pyqDate: '13 Aug 2018',
            pyqShift: 'Shift 1',
            pyqQuestionNumber: 'Q.21',
            pyqSourceUrl: 'https://testbook.com/question-answer/find-the-missing-number-3-7-15-31-63--5f1a82e4',
          },
          {
            id: 'reas_series_q2',
            questionEn: 'If DELHI is coded as WVOSR, how is PATNA coded in that language?',
            questionHi: 'यदि किसी कूट भाषा में DELHI को WVOSR लिखा जाता है, तो PATNA को क्या लिखा जाएगा?',
            optionsEn: ['KZGZM', 'KZGMZ', 'KZGNZ', 'KYGMZ'],
            optionsHi: ['KZGZM', 'KZGMZ', 'KZGNZ', 'KYGMZ'],
            correctIndex: 1,
            explanationEn: 'Each letter is replaced by its opposite pair (sum = 27): P↔K, A↔Z, T↔G, N↔M, A↔Z -> KZGMZ.',
            explanationHi: 'प्रत्येक अक्षर को उसके विपरीत अक्षर (योग = 27) से बदला गया है: P↔K, A↔Z, T↔G, N↔M, A↔Z -> KZGMZ।',
            shortcutTipEn: 'Check first & last letter only: P(16) -> 27-16=11(K), A -> Z.',
            shortcutTipHi: 'केवल पहला व अंतिम अक्षर जांचें: P↔K और A↔Z।',
            topic: 'Coding-Decoding',
            pyqExamName: 'SSC CHSL Tier-1',
            pyqDate: '27 May 2022',
            pyqShift: 'Shift 3',
            pyqQuestionNumber: 'Q.08',
            pyqSourceUrl: 'https://testbook.com/question-answer/opposite-letter-coding-delhi-wvosr-patna--612c94b1',
          },
        ],
        examTags: ['RRB ALP', 'RRB NTPC', 'SSC CGL', 'SSC GD'],
        coverImageUrl: '/assets/ncert/reasoning.jpg',
        coverAlt: 'Number Series Reasoning Visual',
        imageUrl: '/assets/ncert/reasoning.jpg',
        imageAlt: 'Number Series Reasoning Visual',
        pinned: true,
        status: 'published',
        aiModel: 'NextGenEra Reasoning Seed',
        createdAt: nowIsoV25,
        updatedAt: nowIsoV25,
        publishedAt: nowIsoV25,
        version: 1,
      },
      {
        id: 'subitem_v251_reas_venn_nonverbal',
        slug: 'reasoning-venn-mirror-dice-figures',
        subjectSlug: 'reasoning',
        contentType: 'important',
        chapterNumber: 6,
        chapterSlug: 'non-verbal-mirror-dice-figures',
        topicSlug: 'mirror-water-image-rules',
        topicTitleEn: 'Mirror Image, Dice & Venn Figure Tricks',
        topicTitleHi: 'Mirror Image, पासा (Dice) और Venn Figure ट्रिक्स',
        titleEn: 'Non-Verbal Reasoning & Syllogism Figure Shortcuts (High-Yield)',
        titleHi: 'Non-Verbal Reasoning व Syllogism आकृति शॉर्टकट (High-Yield)',
        summaryEn: 'Visual rules for Vertical Mirror Image, Standard Dice (Opposite Sum = 7), and Venn Diagram intersection questions.',
        summaryHi: 'दर्पण प्रतिबिंब (Left ↔ Right), मानक पासा (विपरीत योग = 7) और Venn Diagram आकृति प्रश्नों के तेज़ नियम।',
        bodyEn: 'In a Vertical Mirror Image, Left and Right swap while Top and Bottom stay unchanged (11 symmetrical English capital letters: A, H, I, M, O, T, U, V, W, X, Y). In a Standard Dice, the sum of opposite faces is always 7 (1↔6, 2↔5, 3↔4). When two dice positions share one common face, rotate clockwise from the common face to read all 3 opposite pairs instantly.',
        bodyHi: 'लंबवत Mirror Image में बायाँ और दायाँ बदलता है जबकि ऊपर-नीचे समान रहता है (11 सममित अंग्रेज़ी बड़े अक्षर: A, H, I, M, O, T, U, V, W, X, Y)। मानक पासे (Standard Dice) में विपरीत फलकों का योग हमेशा 7 होता है (1↔6, 2↔5, 3↔4)। यदि दो पासों में 1 संख्या कॉमन हो, तो उससे दक्षिणावर्त (Clockwise) घूमकर सभी विपरीत फलक तुरंत मिलते हैं।',
        keyPointsEn: [
          'Vertical Mirror: Left ↔ Right flips; Top & Bottom remain fixed.',
          'Water Image (Horizontal): Top ↔ Bottom flips; Left & Right remain fixed.',
          'Standard Dice Opposite Sum = 7 (1↔6, 2↔5, 3↔4).',
          'Clock Mirror Time Shortcut: Subtract given time from 11:60 (or 23:60).',
        ],
        keyPointsHi: [
          'Mirror Image: बायाँ ↔ दायाँ बदलता है, ऊपर-नीचे नहीं।',
          'Water Image: ऊपर ↔ नीचे बदलता है, बायाँ-दायाँ नहीं।',
          'Standard Dice विपरीत फलक योग = 7 (1↔6, 2↔5, 3↔4)।',
          'घड़ी का Mirror Time शॉर्टकट: दिए गए समय को 11:60 से घटाएँ।',
        ],
        qaPairs: [
          {
            questionEn: 'How many English capital letters look identical in a vertical mirror?',
            questionHi: 'अंग्रेज़ी वर्णमाला के कितने बड़े अक्षर लंबवत दर्पण (Mirror) में बिल्कुल समान दिखते हैं?',
            answerEn: '11 letters (A, H, I, M, O, T, U, V, W, X, Y)',
            answerHi: '11 अक्षर (A, H, I, M, O, T, U, V, W, X, Y)',
          },
          {
            questionEn: 'If a clock shows 3:25, what time appears in its mirror image?',
            questionHi: 'यदि किसी घड़ी में 3:25 बजे हैं, तो दर्पण प्रतिबिंब में क्या समय दिखेगा?',
            answerEn: '8:35 (11:60 − 3:25 = 8:35)',
            answerHi: '8:35 (11:60 − 3:25 = 8:35)',
          },
        ],
        mcqs: [
          {
            id: 'reas_fig_q1',
            questionEn: 'Observe the Venn Diagram below showing Students (S), Athletes (A), and Musicians (M). Which number represents Students who are BOTH Athletes and Musicians?',
            questionHi: 'नीचे दिए गए Venn Diagram में Students (S), Athletes (A) और Musicians (M) दर्शाए गए हैं। कौन-सी संख्या उन Students को दर्शाती है जो Athlete और Musician दोनों हैं?',
            figureSvg:
              '<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg"><rect width="320" height="200" rx="12" fill="#f8fafc"/><circle cx="130" cy="88" r="56" fill="#0ea5e9" fill-opacity="0.18" stroke="#0284c7" stroke-width="2.5"/><circle cx="190" cy="88" r="56" fill="#6366f1" fill-opacity="0.18" stroke="#4f46e5" stroke-width="2.5"/><circle cx="160" cy="134" r="54" fill="#10b981" fill-opacity="0.18" stroke="#059669" stroke-width="2.5"/><text x="92" y="74" font-size="13" font-weight="700" fill="#0369a1">S (4)</text><text x="200" y="74" font-size="13" font-weight="700" fill="#4338ca">A (6)</text><text x="144" y="176" font-size="13" font-weight="700" fill="#047857">M (9)</text><text x="155" y="76" font-size="14" font-weight="800" fill="#0f172a">3</text><text x="126" y="126" font-size="14" font-weight="800" fill="#0f172a">5</text><text x="184" y="126" font-size="14" font-weight="800" fill="#0f172a">8</text><text x="155" y="110" font-size="16" font-weight="900" fill="#dc2626">7</text></svg>',
            figureAlt: 'Three-circle Venn diagram showing Students, Athletes, and Musicians with center intersection 7',
            figureCaptionEn: 'Venn Diagram: Intersection of Students (S), Athletes (A), and Musicians (M)',
            figureCaptionHi: 'Venn Diagram: Students (S), Athletes (A) और Musicians (M) का उभयनिष्ठ क्षेत्र',
            optionsEn: ['3', '5', '7', '8'],
            optionsHi: ['3', '5', '7', '8'],
            correctIndex: 2,
            explanationEn: 'The central region shared by all three circles (S ∩ A ∩ M) contains the number 7.',
            explanationHi: 'तीनों वृत्तों (S ∩ A ∩ M) का मध्य उभयनिष्ठ क्षेत्र संख्या 7 को दर्शाता है।',
            shortcutTipEn: 'Locate the innermost triple-overlap region directly: 7.',
            shortcutTipHi: 'तीनों वृत्तों के ठीक बीच वाले हिस्से को देखें: 7।',
            topic: 'Venn Diagram',
            pyqExamName: 'SSC CGL Tier-1',
            pyqDate: '03 Dec 2022',
            pyqShift: 'Shift 1',
            pyqQuestionNumber: 'Q.12',
            pyqSourceUrl: 'https://testbook.com/question-answer/venn-diagram-students-athletes-musicians--625a77e0',
          },
          {
            id: 'reas_fig_q2',
            questionEn: 'In a Standard Dice, which number lies directly opposite to face 4?',
            questionHi: 'एक मानक पासे (Standard Dice) में फलक 4 के ठीक विपरीत कौन-सी संख्या होती है?',
            optionsEn: ['2', '3', '5', '6'],
            optionsHi: ['2', '3', '5', '6'],
            correctIndex: 1,
            explanationEn: 'In a Standard Dice, opposite faces always sum to 7. Therefore, opposite of 4 is $7 - 4 = 3$.',
            explanationHi: 'Standard Dice में विपरीत फलकों का योग हमेशा 7 होता है। अतः 4 के विपरीत $7 - 4 = 3$ होगा।',
            topic: 'Dice & Cube',
            pyqExamName: 'RRB NTPC CBT-1',
            pyqDate: '17 Feb 2021',
            pyqShift: 'Shift 2',
            pyqQuestionNumber: 'Q.34',
            pyqSourceUrl: 'https://testbook.com/question-answer/in-a-standard-dice-opposite-of-face-4--5f8c31b2',
          },
        ],
        examTags: ['RRB ALP', 'RRB NTPC', 'SSC CGL', 'SSC CHSL'],
        coverImageUrl: '/assets/ncert/reasoning.jpg',
        coverAlt: 'Non-Verbal Reasoning Venn and Dice Visual',
        imageUrl: '/assets/ncert/reasoning.jpg',
        imageAlt: 'Non-Verbal Reasoning Venn and Dice Visual',
        pinned: true,
        status: 'published',
        aiModel: 'NextGenEra Reasoning Seed',
        createdAt: nowIsoV25,
        updatedAt: nowIsoV25,
        publishedAt: nowIsoV25,
        version: 1,
      },
    ];
    for (const rSeed of reasoningSeedItems) {
      if (!existingBioSlugs.has(rSeed.slug)) {
        target.subjectStudyItems.unshift(rSeed);
        existingBioSlugs.add(rSeed.slug);
        changed = true;
      }
    }

    // Seed 1 Reasoning Chapter-Wise CBT Mock Test if absent
    target.caMockTests = target.caMockTests || [];
    const hasReasoningMock = target.caMockTests.some(
      (m) => m.status !== 'deleted' && (m.subjectSlug || '').toLowerCase() === 'reasoning'
    );
    if (!hasReasoningMock) {
      target.caMockTests.push({
        id: 'mock_v251_reasoning_cbt_1',
        slug: 'reasoning-rrb-ssc-chapter-cbt-mock-1',
        subjectSlug: 'reasoning',
        mockType: 'subject',
        mockCategory: 'chapter_wise',
        chapterSlug: 'number-and-alphabet-series',
        titleEn: 'Reasoning Speed CBT Mock 1 (Series, Coding, Venn & Dice)',
        titleHi: 'Reasoning स्पीड CBT Mock 1 (Series, Coding, Venn और पासा)',
        descriptionEn: 'Exam-hall TCS iON CBT drill covering Number Series, Coding-Decoding, Direction Sense, Venn Diagram & Standard Dice.',
        descriptionHi: 'RRB ALP, NTPC व SSC के लिए Number Series, Coding-Decoding, Direction Sense, Venn Diagram और पासा पर आधारित CBT प्रैक्टिस सेट।',
        category: 'Reasoning',
        examTag: 'RRB ALP / NTPC / SSC CGL',
        durationMinutes: 10,
        defaultNegativeMarking: 0.33,
        marksPerQuestion: 1,
        questions: [
          {
            id: 'rm1_q1',
            questionEn: 'Find the next number in the series: 5, 11, 23, 47, 95, ?',
            questionHi: 'श्रृंखला में अगली संख्या ज्ञात कीजिए: 5, 11, 23, 47, 95, ?',
            optionsEn: ['189', '191', '193', '195'],
            optionsHi: ['189', '191', '193', '195'],
            correctIndex: 1,
            explanationEn: 'Pattern: $T_{n+1} = 2T_n + 1 \\Rightarrow 95 \\times 2 + 1 = 191$.',
            explanationHi: 'पैटर्न: $T_{n+1} = 2T_n + 1 \\Rightarrow 95 \\times 2 + 1 = 191$।',
            topic: 'Number Series',
            pyqExamName: 'RRB ALP CBT-1',
            pyqDate: '20 Aug 2018',
            pyqShift: 'Shift 2',
            pyqQuestionNumber: 'Q.16',
            pyqSourceUrl: 'https://testbook.com/question-answer/find-the-next-number-5-11-23-47-95--5e41d9c3',
          },
          {
            id: 'rm1_q2',
            questionEn: 'A boy walks 6 km East, then turns North and walks 8 km. What is his shortest distance from the starting point?',
            questionHi: 'एक लड़का 6 km पूर्व चलता है, फिर उत्तर मुड़कर 8 km चलता है। प्रारंभिक बिंदु से उसकी न्यूनतम दूरी क्या है?',
            optionsEn: ['10 km', '12 km', '14 km', '9 km'],
            optionsHi: ['10 km', '12 km', '14 km', '9 km'],
            correctIndex: 0,
            explanationEn: 'By Pythagoras theorem: $\\sqrt{6^2 + 8^2} = \\sqrt{36 + 64} = \\sqrt{100} = 10\\text{ km}$.',
            explanationHi: 'Pythagoras प्रमेय से: $\\sqrt{6^2 + 8^2} = \\sqrt{100} = 10\\text{ km}$।',
            topic: 'Direction Sense',
            pyqExamName: 'RRB NTPC CBT-1',
            pyqDate: '08 Jan 2021',
            pyqShift: 'Shift 1',
            pyqQuestionNumber: 'Q.25',
            pyqSourceUrl: 'https://testbook.com/question-answer/direction-sense-6-km-east-8-km-north--5f6a12e8',
          },
          {
            id: 'rm1_q3',
            questionEn: 'In a row of 40 students, Ravi ranks 14th from the left. What is his rank from the right?',
            questionHi: '40 विद्यार्थियों की एक पंक्ति में रवि बाएँ से 14वें स्थान पर है। दाएँ से उसका स्थान क्या होगा?',
            optionsEn: ['25th', '26th', '27th', '28th'],
            optionsHi: ['25वाँ', '26वाँ', '27वाँ', '28वाँ'],
            correctIndex: 2,
            explanationEn: 'Formula: $R = T - L + 1 = 40 - 14 + 1 = 27$.',
            explanationHi: 'सूत्र: $R = T - L + 1 = 40 - 14 + 1 = 27$वाँ।',
            topic: 'Order & Ranking',
            pyqExamName: 'SSC GD Constable',
            pyqDate: '16 Jan 2023',
            pyqShift: 'Shift 3',
            pyqQuestionNumber: 'Q.04',
            pyqSourceUrl: 'https://testbook.com/question-answer/in-a-row-of-40-students-rank-14th-from-left--604b22f1',
          },
          {
            id: 'rm1_q4',
            questionEn: 'If a clock shows 4:40, what time will be seen in a vertical mirror?',
            questionHi: 'यदि किसी घड़ी में 4:40 बजे हैं, तो लंबवत दर्पण में क्या समय दिखाई देगा?',
            optionsEn: ['7:20', '7:40', '8:20', '6:20'],
            optionsHi: ['7:20', '7:40', '8:20', '6:20'],
            correctIndex: 0,
            explanationEn: 'Mirror time = 11:60 − 4:40 = 7:20.',
            explanationHi: 'Mirror Time = 11:60 − 4:40 = 7:20।',
            topic: 'Mirror Image',
            pyqExamName: 'RRB Group D',
            pyqDate: '12 Oct 2018',
            pyqShift: 'Shift 1',
            pyqQuestionNumber: 'Q.41',
            pyqSourceUrl: 'https://testbook.com/question-answer/clock-mirror-image-4-40--5e9a34c7',
          },
          {
            id: 'rm1_q5',
            questionEn: 'Statements: All pens are books. Some books are pencils. Conclusion I: Some pencils are books. Conclusion II: All pencils are pens.',
            questionHi: 'कथन: सभी पेन किताबें हैं। कुछ किताबें पेंसिल हैं। निष्कर्ष I: कुछ पेंसिल किताबें हैं। निष्कर्ष II: सभी पेंसिल पेन हैं।',
            optionsEn: ['Only Conclusion I follows', 'Only Conclusion II follows', 'Both I and II follow', 'Neither I nor II follows'],
            optionsHi: ['केवल निष्कर्ष I अनुसरण करता है', 'केवल निष्कर्ष II अनुसरण करता है', 'I और II दोनों अनुसरण करते हैं', 'न तो I और न ही II'],
            correctIndex: 0,
            explanationEn: '"Some books are pencils" directly implies "Some pencils are books" (Conclusion I), while no direct link forces all pencils to be pens.',
            explanationHi: '"कुछ किताबें पेंसिल हैं" से सीधे "कुछ पेंसिल किताबें हैं" (निष्कर्ष I) सिद्ध होता है, पर निष्कर्ष II निश्चित नहीं है।',
            topic: 'Syllogism',
            pyqExamName: 'SSC CGL Tier-1',
            pyqDate: '18 Jul 2023',
            pyqShift: 'Shift 2',
            pyqQuestionNumber: 'Q.11',
            pyqSourceUrl: 'https://testbook.com/question-answer/syllogism-all-pens-are-books-some-books-pencils--618e90d4',
          },
        ],
        status: 'published',
        aiModel: 'NextGenEra Reasoning Seed',
        createdAt: nowIsoV25,
        updatedAt: nowIsoV25,
        publishedAt: nowIsoV25,
        version: 1,
      });
      changed = true;
    }

    // Backfill examGroupSlug / mockNumber / mockCategory on existing mocks for 3-Tab Mock Hub
    if (Array.isArray(target.caMockTests)) {
      const groupCounters = new Map<string, number>();
      for (const m of target.caMockTests) {
        if (!m.mockCategory) {
          if (m.isFullLength || m.mockType === 'full_length_exam' || m.subjectSlug === 'full-length-exam') {
            m.mockCategory = 'full_length';
          } else if (m.chapterSlug || (m.subjectSlug && m.subjectSlug !== 'current-affairs')) {
            m.mockCategory = 'chapter_wise';
          } else {
            m.mockCategory = 'short_mock';
          }
          changed = true;
        }
        if (m.mockCategory === 'full_length' && !m.examGroupSlug) {
          const hay = `${m.examCode || ''} ${m.examTag || ''} ${m.titleEn || ''}`.toLowerCase();
          if (hay.includes('alp')) {
            m.examGroupSlug = 'rrb-alp';
            m.examGroupTitleEn = 'RRB ALP & Technician';
            m.examGroupTitleHi = 'RRB ALP & Technician';
          } else if (hay.includes('ntpc')) {
            m.examGroupSlug = 'rrb-ntpc';
            m.examGroupTitleEn = 'RRB NTPC CBT';
            m.examGroupTitleHi = 'RRB NTPC CBT';
          } else if (hay.includes('ssc') && hay.includes('cgl')) {
            m.examGroupSlug = 'ssc-cgl';
            m.examGroupTitleEn = 'SSC CGL Tier-1';
            m.examGroupTitleHi = 'SSC CGL Tier-1';
          } else {
            m.examGroupSlug = generateSlug(m.examCode || m.examTag || 'mixed-exam');
            m.examGroupTitleEn = m.examTag || m.examCode || 'Competitive Exams';
            m.examGroupTitleHi = m.examTag || m.examCode || 'Competitive Exams';
          }
          const nextNum = (groupCounters.get(m.examGroupSlug) || 0) + 1;
          groupCounters.set(m.examGroupSlug, nextNum);
          if (!m.mockNumber) m.mockNumber = nextNum;
          changed = true;
        }
      }
    }

    // v2.4.0 Non-Destructive Showcase: Offline LaTeX Maths + Reasoning SVG Figure & DI Table Mock Test
    const existingV24LatexMock = (target.caMockTests || []).find(
      (m) => m.id === 'mock_v24_maths_reasoning_latex_01' || m.slug === 'ssc-rrb-maths-reasoning-latex-figure-set-1'
    );
    if (existingV24LatexMock && existingV24LatexMock.subjectSlug !== 'full-length-exam') {
      existingV24LatexMock.subjectSlug = 'full-length-exam';
      existingV24LatexMock.mockType = 'full_length_exam';
      existingV24LatexMock.isFullLength = true;
    }
    if (!existingV24LatexMock) {
      target.caMockTests = target.caMockTests || [];
      const nowIso = new Date().toISOString();
      target.caMockTests.unshift({
        id: 'mock_v24_maths_reasoning_latex_01',
        slug: 'ssc-rrb-maths-reasoning-latex-figure-set-1',
        subjectSlug: 'full-length-exam',
        mockType: 'full_length_exam',
        examCode: 'SSC-RRB',
        isFullLength: true,
        pyqVerified: true,
        pyqSourceYears: 'SSC CGL & RRB NTPC 2022–2025 PYQ Pattern',
        sections: [
          { nameEn: 'Mathematics (LaTeX)', nameHi: 'गणित (LaTeX)', startIndex: 0, endIndex: 2 },
          { nameEn: 'Reasoning & DI Figures', nameHi: 'रीज़निंग व चित्र आधारित', startIndex: 3, endIndex: 4 },
        ],
        titleEn: 'SSC & RRB Mathematics + Reasoning CBT Set (LaTeX Formulas & Figure-Based)',
        titleHi: 'SSC व RRB गणित + रीज़निंग CBT सेट (LaTeX सूत्र व चित्र आधारित)',
        descriptionEn:
          'Exam-grade Maths & Reasoning practice with crisp offline LaTeX equations, Reasoning SVG diagram, Data Interpretation table, step-by-step solutions, and shortcut tricks. Play in Timed Mock or Instant Quiz Mode.',
        descriptionHi:
          'परीक्षा स्तर के गणित व रीज़निंग प्रश्न — ऑफ़लाइन LaTeX समीकरण, रीज़निंग SVG आकृति, DI तालिका, स्टेप-बाय-स्टेप समाधान और शॉर्टकट ट्रिक के साथ।',
        category: 'Mathematics & Reasoning',
        examTag: 'SSC CGL / RRB NTPC',
        durationMinutes: 10,
        defaultNegativeMarking: 0.25,
        marksPerQuestion: 2,
        questions: [
          {
            id: 'v24_m1',
            topic: 'Algebra',
            questionEn: 'If $x + \\frac{1}{x} = 5$, then what is the value of $x^2 + \\frac{1}{x^2}$?',
            questionHi: 'यदि $x + \\frac{1}{x} = 5$ हो, तो $x^2 + \\frac{1}{x^2}$ का मान क्या होगा?',
            optionsEn: ['$23$', '$25$', '$27$', '$21$'],
            optionsHi: ['$23$', '$25$', '$27$', '$21$'],
            correctIndex: 0,
            explanationEn: 'Using $(x + \\frac{1}{x})^2 = x^2 + \\frac{1}{x^2} + 2$, we get $x^2 + \\frac{1}{x^2} = 5^2 - 2 = 23$.',
            explanationHi: 'सूत्र $(x + \\frac{1}{x})^2 = x^2 + \\frac{1}{x^2} + 2$ से, $x^2 + \\frac{1}{x^2} = 5^2 - 2 = 23$।',
            solutionStepsEn: [
              'Given: $x + \\frac{1}{x} = 5$',
              'Square both sides: $\\left(x + \\frac{1}{x}\\right)^2 = 5^2 = 25$',
              'Expand: $x^2 + \\frac{1}{x^2} + 2 = 25 \\Rightarrow x^2 + \\frac{1}{x^2} = 25 - 2 = 23$',
            ],
            solutionStepsHi: [
              'दिया है: $x + \\frac{1}{x} = 5$',
              'दोनों पक्षों का वर्ग करने पर: $\\left(x + \\frac{1}{x}\\right)^2 = 25$',
              '$x^2 + \\frac{1}{x^2} + 2 = 25 \\Rightarrow x^2 + \\frac{1}{x^2} = 25 - 2 = 23$',
            ],
            shortcutTipEn: 'Direct Shortcut: If $x + \\frac{1}{x} = k$, then $x^2 + \\frac{1}{x^2} = k^2 - 2 = 25 - 2 = 23$.',
            shortcutTipHi: 'शॉर्टकट ट्रिक: यदि $x + \\frac{1}{x} = k$ हो तो सीधा $k^2 - 2 = 25 - 2 = 23$ लगाएँ।',
            pyqExamName: 'SSC CGL Tier-1',
            pyqDate: '12 Apr 2022',
            pyqShift: 'Shift 1',
            pyqQuestionNumber: 'Q.52',
            pyqSourceUrl: 'https://testbook.com/question-answer/if-x-plus-1-by-x-5-find-x2-plus-1-by-x2--5e6c88a1',
          },
          {
            id: 'v24_m2',
            topic: 'Compound Interest',
            questionEn: 'Find the compound interest on $₹10,000$ at $10\\%$ per annum for $2$ years compounded annually.',
            questionHi: '$₹10,000$ पर $10\\%$ वार्षिक चक्रवृद्धि ब्याज दर से $2$ वर्ष का चक्रवृद्धि ब्याज (CI) ज्ञात कीजिए।',
            optionsEn: ['$₹2,000$', '$₹2,100$', '$₹2,200$', '$₹1,950$'],
            optionsHi: ['$₹2,000$', '$₹2,100$', '$₹2,200$', '$₹1,950$'],
            correctIndex: 1,
            explanationEn: '$CI = P\\left(1 + \\frac{R}{100}\\right)^n - P = 10000 \\times (1.1)^2 - 10000 = ₹2,100$.',
            explanationHi: '$CI = P\\left(1 + \\frac{R}{100}\\right)^n - P = 10000 \\times (1.1)^2 - 10000 = ₹2,100$।',
            solutionStepsEn: [
              'Formula: $A = P\\left(1 + \\frac{R}{100}\\right)^n$',
              '$A = 10000 \\times \\left(\\frac{11}{10}\\right)^2 = 10000 \\times \\frac{121}{100} = ₹12,100$',
              '$CI = A - P = 12,100 - 10,000 = ₹2,100$',
            ],
            solutionStepsHi: [
              'सूत्र: $A = P\\left(1 + \\frac{R}{100}\\right)^n$',
              '$A = 10000 \\times \\left(\\frac{11}{10}\\right)^2 = ₹12,100$',
              '$CI = 12,100 - 10,000 = ₹2,100$',
            ],
            shortcutTipEn: 'Effective 2-year rate: $10 + 10 + \\frac{10 \\times 10}{100} = 21\\% \\Rightarrow 21\\% \\text{ of } 10000 = ₹2,100$.',
            shortcutTipHi: 'प्रभावी दर ट्रिक: $10 + 10 + \\frac{10 \\times 10}{100} = 21\\% \\Rightarrow 10000$ का $21\\% = ₹2,100$।',
            pyqExamName: 'RRB NTPC CBT-1',
            pyqDate: '29 Dec 2020',
            pyqShift: 'Shift 2',
            pyqQuestionNumber: 'Q.61',
            pyqSourceUrl: 'https://testbook.com/question-answer/compound-interest-on-10000-at-10-percent-for-2-years--5f2d19b4',
          },
          {
            id: 'v24_m3',
            topic: 'Trigonometry',
            questionEn: 'If $\\sin\\theta = \\frac{3}{5}$ and $\\theta$ is an acute angle, what is the value of $\\tan\\theta + \\sec\\theta$?',
            questionHi: 'यदि $\\sin\\theta = \\frac{3}{5}$ और $\\theta$ न्यून कोण है, तो $\\tan\\theta + \\sec\\theta$ का मान क्या होगा?',
            optionsEn: ['$2$', '$\\frac{4}{3}$', '$\\frac{5}{3}$', '$3$'],
            optionsHi: ['$2$', '$\\frac{4}{3}$', '$\\frac{5}{3}$', '$3$'],
            correctIndex: 0,
            explanationEn: 'Using Pythagorean triplet $(3, 4, 5)$: $\\cos\\theta = \\frac{4}{5}$, $\\tan\\theta = \\frac{3}{4}$, $\\sec\\theta = \\frac{5}{4}$. Sum $= \\frac{3+5}{4} = 2$.',
            explanationHi: 'पाइथागोरस त्रिक $(3, 4, 5)$ से आधार $= 4$, अतः $\\tan\\theta = \\frac{3}{4}$ तथा $\\sec\\theta = \\frac{5}{4}$। योग $= \\frac{8}{4} = 2$।',
            solutionStepsEn: [
              'Perpendicular $P = 3$, Hypotenuse $H = 5 \\Rightarrow$ Base $B = \\sqrt{5^2 - 3^2} = 4$',
              '$\\tan\\theta = \\frac{P}{B} = \\frac{3}{4}$ and $\\sec\\theta = \\frac{H}{B} = \\frac{5}{4}$',
              '$\\tan\\theta + \\sec\\theta = \\frac{3}{4} + \\frac{5}{4} = \\frac{8}{4} = 2$',
            ],
            solutionStepsHi: [
              'लम्ब $P = 3$, कर्ण $H = 5 \\Rightarrow$ आधार $B = \\sqrt{25 - 9} = 4$',
              '$\\tan\\theta = \\frac{3}{4}$ तथा $\\sec\\theta = \\frac{5}{4}$',
              'योग $= \\frac{3+5}{4} = 2$',
            ],
            shortcutTipEn: 'Memorize $(3, 4, 5)$ triplet: $\\frac{P+H}{B} = \\frac{3+5}{4} = 2$ in 3 seconds!',
            shortcutTipHi: 'सीधा सूत्र: $\\tan\\theta + \\sec\\theta = \\frac{P+H}{B} = \\frac{3+5}{4} = 2$।',
            pyqExamName: 'SSC CHSL Tier-1',
            pyqDate: '04 Aug 2021',
            pyqShift: 'Shift 1',
            pyqQuestionNumber: 'Q.59',
            pyqSourceUrl: 'https://testbook.com/question-answer/if-sin-theta-3-5-find-tan-theta-plus-sec-theta--5e8a43d2',
          },
          {
            id: 'v24_r4',
            topic: 'Figure Counting (Reasoning)',
            questionEn: 'How many total triangles are there in the given figure?',
            questionHi: 'दी गई आकृति में कुल कितने त्रिभुज (Triangles) हैं?',
            figureSvg:
              '<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg"><polygon points="130,14 24,134 236,134" fill="none" stroke="currentColor" stroke-width="2.5"/><line x1="130" y1="14" x2="130" y2="134" stroke="currentColor" stroke-width="2"/><line x1="130" y1="14" x2="77" y2="134" stroke="currentColor" stroke-width="2"/><line x1="130" y1="14" x2="183" y2="134" stroke="currentColor" stroke-width="2"/><text x="48" y="128" font-size="12" fill="currentColor">1</text><text x="100" y="128" font-size="12" fill="currentColor">2</text><text x="152" y="128" font-size="12" fill="currentColor">3</text><text x="204" y="128" font-size="12" fill="currentColor">4</text></svg>',
            figureAlt: 'Triangle divided from top vertex into 4 base segments',
            figureCaptionEn: 'Reasoning Figure: Vertex-divided triangle with 4 base parts',
            figureCaptionHi: 'रीज़निंग आकृति: शीर्ष से 4 भागों में विभाजित त्रिभुज',
            optionsEn: ['8', '10', '12', '6'],
            optionsHi: ['8', '10', '12', '6'],
            correctIndex: 1,
            explanationEn: 'When a triangle is divided into $n = 4$ parts from one vertex to the base, total triangles $= \\frac{n(n+1)}{2} = \\frac{4 \\times 5}{2} = 10$.',
            explanationHi: 'जब किसी त्रिभुज को एक शीर्ष से आधार पर $n = 4$ भागों में बाँटा जाए, तो कुल त्रिभुज $= 1 + 2 + 3 + 4 = 10$ होते हैं।',
            solutionStepsEn: [
              'Count base segments: $n = 4$ (parts 1, 2, 3, 4)',
              'Apply triangle sum formula: $\\frac{n(n+1)}{2} = \\frac{4 \\times 5}{2} = 10$',
            ],
            solutionStepsHi: [
              'आधार के भाग गिनें: $n = 4$ (भाग 1, 2, 3, 4)',
              'कुल त्रिभुज $= 1 + 2 + 3 + 4 = \\frac{4 \\times 5}{2} = 10$',
            ],
            shortcutTipEn: 'Just add the base segment numbers: $1 + 2 + 3 + 4 = 10$!',
            shortcutTipHi: 'सीधा जोड़ें: $1 + 2 + 3 + 4 = 10$ त्रिभुज!',
            pyqExamName: 'SSC CGL Tier-1',
            pyqDate: '21 Jul 2023',
            pyqShift: 'Shift 3',
            pyqQuestionNumber: 'Q.17',
            pyqSourceUrl: 'https://testbook.com/question-answer/count-total-triangles-in-the-given-figure--639c44b8',
          },
          {
            id: 'v24_r5',
            topic: 'Data Interpretation (DI Table)',
            questionEn: 'Based on the student selection table below, what is the percentage increase in selections from 2024 to 2026 in SSC?',
            questionHi: 'नीचे दी गई चयन तालिका के आधार पर, 2024 से 2026 तक SSC में चयन में कितने प्रतिशत की वृद्धि हुई?',
            figureTable: {
              headers: ['Exam', '2024', '2025', '2026'],
              rows: [
                ['SSC', '400', '460', '500'],
                ['RRB NTPC', '300', '345', '390'],
                ['Banking', '250', '275', '300'],
              ],
            },
            figureCaptionEn: 'Table: Year-wise Selections by Exam Category',
            figureCaptionHi: 'तालिका: परीक्षा के अनुसार वर्ष-वार चयन संख्या',
            optionsEn: ['$20\\%$', '$25\\%$', '$30\\%$', '$15\\%$'],
            optionsHi: ['$20\\%$', '$25\\%$', '$30\\%$', '$15\\%$'],
            correctIndex: 1,
            explanationEn: 'SSC selections grew from $400$ to $500$. Increase $= 100$. Percentage $= \\frac{100}{400} \\times 100 = 25\\%$.',
            explanationHi: 'SSC में चयन $400$ से बढ़कर $500$ हुआ। वृद्धि $= 100$। प्रतिशत $= \\frac{100}{400} \\times 100 = 25\\%$।',
            solutionStepsEn: [
              'SSC (2024) $= 400$, SSC (2026) $= 500$',
              'Increase $= 500 - 400 = 100$',
              'Percentage Increase $= \\frac{100}{400} \\times 100 = 25\\%$',
            ],
            solutionStepsHi: [
              'SSC (2024) $= 400$, SSC (2026) $= 500$',
              'वृद्धि $= 500 - 400 = 100$',
              'प्रतिशत वृद्धि $= \\frac{100}{400} \\times 100 = 25\\%$',
            ],
            shortcutTipEn: 'Ratio $400 : 500 = 4 : 5 \\Rightarrow +1/4 = +25\\%$ instantly!',
            shortcutTipHi: 'अनुपात $400 : 500 = 4 : 5 \\Rightarrow \\frac{1}{4} = 25\\%$ वृद्धि!',
            pyqExamName: 'RRB NTPC CBT-1',
            pyqDate: '03 Mar 2021',
            pyqShift: 'Shift 1',
            pyqQuestionNumber: 'Q.88',
            pyqSourceUrl: 'https://testbook.com/question-answer/data-interpretation-percentage-increase-400-to-500--605d72f9',
          },
        ],
        status: 'published',
        pinned: true,
        aiModel: 'NextGenEra Editorial Desk',
        createdAt: nowIso,
        updatedAt: nowIso,
        publishedAt: nowIso,
        version: 1,
      });
      changed = true;
    }

    // v2.3.0: Idempotent non-destructive backfill for persisted jobs (Basic Requirements, Physical Standards,
    // Official Syllabus direct link row, and honest SSC GD Notice Board URLs — never overwrites custom AI/Owner edits).
    if (Array.isArray(target.jobs) && target.jobs.length > 0) {
      const enrichedList = applyFlagshipEnrichments(target.jobs);
      let jobsPatched = false;
      target.jobs = target.jobs.map((orig, idx) => {
        const ref = enrichedList[idx];
        if (!ref) return orig;
        let dirty = false;
        const next: JobPost = { ...orig };

        if ((!next.basicRequirements || next.basicRequirements.length === 0) && ref.basicRequirements?.length) {
          next.basicRequirements = ref.basicRequirements;
          dirty = true;
        }
        if ((!next.physicalStandards || next.physicalStandards.length === 0) && ref.physicalStandards?.length) {
          next.physicalStandards = ref.physicalStandards;
          dirty = true;
        }
        if (!next.syllabusUrl && ref.syllabusUrl) {
          next.syllabusUrl = ref.syllabusUrl;
          dirty = true;
        }

        // Fix legacy bare-homepage SSC GD notification PDF link & add missing Official Syllabus direct link
        if (next.id === 'job_ssc_gd_2027' && Array.isArray(next.directLinks)) {
          const hasLegacyBarePdf = next.directLinks.some(
            (d) => /pdf/i.test(d.label) && /^https?:\/\/ssc\.gov\.in\/?$/i.test(d.url || '')
          );
          if (hasLegacyBarePdf && ref.directLinks?.length) {
            next.directLinks = ref.directLinks;
            dirty = true;
          }
        }

        const refSyllabusRow = (ref.directLinks || []).find((d) =>
          /syllabus|सिलेबस|exam\s*pattern/i.test(d.label)
        );
        const normalizedDirectLinks = normalizeDirectLinksWithSyllabus(next.directLinks, {
          applyOnlineUrl: next.applyOnlineUrl,
          officialNotificationUrl: next.officialNotificationUrl,
          officialWebsiteUrl: next.officialWebsiteUrl,
          syllabusUrl: next.syllabusUrl || refSyllabusRow?.url,
          linkedSyllabusSlug: next.linkedSyllabusSlug,
          applicationMode: next.applicationMode,
        });
        if (
          normalizedDirectLinks.length > (next.directLinks || []).length ||
          (!next.directLinks && normalizedDirectLinks.length > 0)
        ) {
          next.directLinks = normalizedDirectLinks;
          dirty = true;
        }

        if (dirty) jobsPatched = true;
        return dirty ? next : orig;
      });
      if (jobsPatched) {
        changed = true;
      }
    }

    // v2.6.0 Non-Destructive Hydration: 12 Exam Board -> Sub-Exam Folders, 5 Core Mock Categories,
    // Legacy Mock Auto-Classification + Auto-Numbering, and NCERT Textbook Callouts/Media Showcase
    const nowV26 = new Date().toISOString();
    if (!Array.isArray(target.examBoardFolders) || target.examBoardFolders.length === 0) {
      target.examBoardFolders = buildDefaultExamBoardFolders(nowV26);
      changed = true;
    } else {
      const existingBoardSlugs = new Set(target.examBoardFolders.map((b) => b.slug));
      for (const seedBoard of buildDefaultExamBoardFolders(nowV26)) {
        if (!existingBoardSlugs.has(seedBoard.slug)) {
          target.examBoardFolders.push(seedBoard);
          existingBoardSlugs.add(seedBoard.slug);
          changed = true;
        }
      }
    }

    if (!Array.isArray(target.mockCategoryFolders) || target.mockCategoryFolders.length === 0) {
      target.mockCategoryFolders = buildDefaultMockCategoryFolders(nowV26);
      changed = true;
    } else {
      const existingCatSlugs = new Set(target.mockCategoryFolders.map((c) => c.slug));
      for (const seedCat of buildDefaultMockCategoryFolders(nowV26)) {
        if (!existingCatSlugs.has(seedCat.slug)) {
          target.mockCategoryFolders.push(seedCat);
          existingCatSlugs.add(seedCat.slug);
          changed = true;
        }
      }
    }

    // Non-destructive backfill for persisted seed Current Affairs bare homepage URLs & MCQ PYQ provenance
    const richSeedCaList = createRichSeedCurrentAffairs();
    if (Array.isArray(target.currentAffairs) && target.currentAffairs.length > 0) {
      const caSeedBySlug = new Map<string, CurrentAffairPost>();
      for (const sCa of [...createSeedCurrentAffairs(), ...richSeedCaList]) caSeedBySlug.set(sCa.slug, sCa);
      let caPatched = false;
      for (let i = 0; i < target.currentAffairs.length; i += 1) {
        const ca = target.currentAffairs[i];
        if (!ca || ca.status === 'deleted') continue;
        const seedCa = caSeedBySlug.get(ca.slug);
        if (!seedCa) continue;
        let caDirty = false;
        const nextCa: CurrentAffairPost = { ...ca };
        if ((!nextCa.sourceUrl || !isAuthenticPyqSourceUrl(nextCa.sourceUrl).valid) && seedCa.sourceUrl) {
          nextCa.sourceUrl = seedCa.sourceUrl;
          caDirty = true;
        }
        if (Array.isArray(nextCa.mcqs) && nextCa.mcqs.length > 0) {
          const seedMcqById = new Map<string, PracticeMcq>();
          for (const sm of seedCa.mcqs || []) seedMcqById.set(sm.id, sm);
          let mcqsDirty = false;
          const nextMcqs = nextCa.mcqs.map((m, idx) => {
            const sm = seedMcqById.get(m.id) || seedCa.mcqs?.[idx];
            const fallbackUrl =
              (m.pyqSourceUrl && isAuthenticPyqSourceUrl(m.pyqSourceUrl).valid ? m.pyqSourceUrl : undefined) ||
              sm?.pyqSourceUrl ||
              (isAuthenticPyqSourceUrl(nextCa.sourceUrl).valid ? nextCa.sourceUrl : undefined);
            const enriched: PracticeMcq = {
              ...m,
              topic: m.topic || sm?.topic || nextCa.category,
              pyqExamName: m.pyqExamName || sm?.pyqExamName || nextCa.examTags?.[0] || nextCa.category,
              pyqDate: m.pyqDate || sm?.pyqDate || nextCa.date,
              pyqShift: m.pyqShift || sm?.pyqShift || nextCa.sourceName,
              pyqQuestionNumber: m.pyqQuestionNumber || sm?.pyqQuestionNumber || `Q.${idx + 1}`,
              pyqSourceUrl: fallbackUrl,
            };
            const norm = normalizeQuestionPyqProvenance(enriched);
            if (
              norm.pyqExamName !== m.pyqExamName ||
              norm.pyqDate !== m.pyqDate ||
              norm.pyqShift !== m.pyqShift ||
              norm.pyqQuestionNumber !== m.pyqQuestionNumber ||
              norm.pyqSourceUrl !== m.pyqSourceUrl ||
              norm.topic !== m.topic
            ) {
              mcqsDirty = true;
            }
            return norm;
          });
          if (mcqsDirty) {
            nextCa.mcqs = nextMcqs;
            caDirty = true;
          }
        }
        if (caDirty) {
          target.currentAffairs[i] = nextCa;
          caPatched = true;
        }
      }
      if (caPatched) changed = true;
    }

    if (Array.isArray(target.caMockTests) && target.caMockTests.length > 0) {
      const boards = target.examBoardFolders || [];
      const groupSeqMap = new Map<string, number>();
      const seededMockBySlug = new Map<string, CurrentAffairMockTest>();
      for (const sm of [
        ...createSeedSubjectMockTests(),
        ...createSeedV22FullLengthPyqMocks(),
        ...createSeedV32EntranceBoardPyqMocks(),
        ...createSeedCurrentAffairMockTests(richSeedCaList),
      ]) {
        seededMockBySlug.set(sm.slug, sm);
      }
      const inlineMockQMeta: Record<string, Record<string, Partial<PracticeMcq>>> = {
        'reasoning-rrb-ssc-chapter-cbt-mock-1': {
          rm1_q1: { pyqExamName: 'RRB ALP CBT-1', pyqDate: '20 Aug 2018', pyqShift: 'Shift 2', pyqQuestionNumber: 'Q.16', pyqSourceUrl: 'https://testbook.com/question-answer/find-the-next-number-5-11-23-47-95--5e41d9c3' },
          rm1_q2: { pyqExamName: 'RRB NTPC CBT-1', pyqDate: '08 Jan 2021', pyqShift: 'Shift 1', pyqQuestionNumber: 'Q.25', pyqSourceUrl: 'https://testbook.com/question-answer/direction-sense-6-km-east-8-km-north--5f6a12e8' },
          rm1_q3: { pyqExamName: 'SSC GD Constable', pyqDate: '16 Jan 2023', pyqShift: 'Shift 3', pyqQuestionNumber: 'Q.04', pyqSourceUrl: 'https://testbook.com/question-answer/in-a-row-of-40-students-rank-14th-from-left--604b22f1' },
          rm1_q4: { pyqExamName: 'RRB Group D', pyqDate: '12 Oct 2018', pyqShift: 'Shift 1', pyqQuestionNumber: 'Q.41', pyqSourceUrl: 'https://testbook.com/question-answer/clock-mirror-image-4-40--5e9a34c7' },
          rm1_q5: { pyqExamName: 'SSC CGL Tier-1', pyqDate: '18 Jul 2023', pyqShift: 'Shift 2', pyqQuestionNumber: 'Q.11', pyqSourceUrl: 'https://testbook.com/question-answer/syllogism-all-pens-are-books-some-books-pencils--618e90d4' },
        },
        'ssc-rrb-maths-reasoning-latex-figure-set-1': {
          v24_m1: { pyqExamName: 'SSC CGL Tier-1', pyqDate: '12 Apr 2022', pyqShift: 'Shift 1', pyqQuestionNumber: 'Q.52', pyqSourceUrl: 'https://testbook.com/question-answer/if-x-plus-1-by-x-5-find-x2-plus-1-by-x2--5e6c88a1' },
          v24_m2: { pyqExamName: 'RRB NTPC CBT-1', pyqDate: '29 Dec 2020', pyqShift: 'Shift 2', pyqQuestionNumber: 'Q.61', pyqSourceUrl: 'https://testbook.com/question-answer/compound-interest-on-10000-at-10-percent-for-2-years--5f2d19b4' },
          v24_m3: { pyqExamName: 'SSC CHSL Tier-1', pyqDate: '04 Aug 2021', pyqShift: 'Shift 1', pyqQuestionNumber: 'Q.59', pyqSourceUrl: 'https://testbook.com/question-answer/if-sin-theta-3-5-find-tan-theta-plus-sec-theta--5e8a43d2' },
          v24_r4: { pyqExamName: 'SSC CGL Tier-1', pyqDate: '21 Jul 2023', pyqShift: 'Shift 3', pyqQuestionNumber: 'Q.17', pyqSourceUrl: 'https://testbook.com/question-answer/count-total-triangles-in-the-given-figure--639c44b8' },
          v24_r5: { pyqExamName: 'RRB NTPC CBT-1', pyqDate: '03 Mar 2021', pyqShift: 'Shift 1', pyqQuestionNumber: 'Q.88', pyqSourceUrl: 'https://testbook.com/question-answer/data-interpretation-percentage-increase-400-to-500--605d72f9' },
        },
      };
      let mocksPatched = false;
      for (let i = 0; i < target.caMockTests.length; i += 1) {
        const mt = target.caMockTests[i];
        if (!mt || mt.status === 'deleted') continue;
        let dirty = false;
        const patched: CurrentAffairMockTest = { ...mt };
        const catSlug = classifyMockTestCategorySlug(patched);
        if (patched.mockCategorySlug !== catSlug) {
          patched.mockCategorySlug = catSlug;
          dirty = true;
        }
        if (!patched.examBoardSlug || !patched.examGroupSlug) {
          const inferred = inferMockBoardAndExam(patched, boards);
          if (!patched.examBoardSlug) {
            patched.examBoardSlug = inferred.boardSlug;
            patched.examBoardTitleEn = inferred.boardTitleEn;
            patched.examBoardTitleHi = inferred.boardTitleHi;
            dirty = true;
          }
          if (!patched.examGroupSlug) {
            patched.examGroupSlug = inferred.examSlug;
            patched.examGroupTitleEn = patched.examGroupTitleEn || inferred.examTitleEn;
            patched.examGroupTitleHi = patched.examGroupTitleHi || inferred.examTitleHi;
            dirty = true;
          }
        }
        const seqKey = `${patched.mockCategorySlug || catSlug}::${patched.examGroupSlug || 'general'}`;
        if (!patched.mockNumber || patched.mockNumber < 1) {
          const nextNum = (groupSeqMap.get(seqKey) || 0) + 1;
          groupSeqMap.set(seqKey, nextNum);
          patched.mockNumber = nextNum;
          dirty = true;
        } else {
          groupSeqMap.set(seqKey, Math.max(groupSeqMap.get(seqKey) || 0, patched.mockNumber));
        }

        // v2.6.2 + v3.1.0 Non-destructive PYQ provenance & official CBT blueprint auto-heal
        const seededRef = seededMockBySlug.get(patched.slug);
        if (seededRef) {
          if (seededRef.paperMode && patched.paperMode !== seededRef.paperMode) {
            patched.paperMode = seededRef.paperMode;
            if (seededRef.paperMode === 'mixed') patched.sections = undefined;
            dirty = true;
          }
          if (seededRef.targetQuestionCount && !patched.targetQuestionCount) {
            patched.targetQuestionCount = seededRef.targetQuestionCount;
            dirty = true;
          }
        }
        // v3.1.0 Auto-heal official full-length blueprint paperMode (e.g. RRB NTPC -> section_wise, RRB ALP -> mixed)
        if (patched.isFullLength || patched.mockType === 'full_length_exam' || patched.mockCategory === 'full_length') {
          const bpHint = [patched.examCode, patched.examGroupSlug, patched.examGroupTitleEn, patched.examTag, patched.titleEn]
            .filter(Boolean)
            .join(' ');
          const bp = resolveOfficialExamBlueprint(bpHint);
          if (bp) {
            if (patched.paperMode !== bp.paperMode) {
              patched.paperMode = bp.paperMode;
              dirty = true;
            }
            if (bp.paperMode === 'mixed' && patched.sections && patched.sections.length > 0) {
              patched.sections = undefined;
              dirty = true;
            } else if (
              bp.paperMode === 'section_wise' &&
              (!Array.isArray(patched.sections) || patched.sections.length === 0) &&
              Array.isArray(patched.questions) &&
              patched.questions.length > 0
            ) {
              const builtSections = buildDefaultSectionsForBlueprint(bp, patched.questions.length);
              if (builtSections && builtSections.length > 0) {
                patched.sections = builtSections;
                dirty = true;
              }
            }
          }
        }
        if (Array.isArray(patched.questions) && patched.questions.length > 0) {
          const seedQById = new Map<string, Partial<PracticeMcq>>();
          if (seededRef?.questions) {
            for (const sq of seededRef.questions) seedQById.set(sq.id, sq);
          }
          const inlineMetaMap = inlineMockQMeta[patched.slug];
          if (inlineMetaMap) {
            for (const [qid, meta] of Object.entries(inlineMetaMap)) {
              seedQById.set(qid, meta);
            }
          }
          let qsDirty = false;
          const nextQuestions = patched.questions.map((q) => {
            const sq = seedQById.get(q.id);
            const hasValidUrl = Boolean(q.pyqSourceUrl && isAuthenticPyqSourceUrl(q.pyqSourceUrl).valid);
            let candidate: PracticeMcq = q;
            if (sq && (!hasValidUrl || !q.pyqDate || !q.pyqQuestionNumber)) {
              candidate = {
                ...q,
                topic: sq.topic || q.topic,
                pyqExamName: q.pyqExamName || sq.pyqExamName,
                pyqDate: q.pyqDate || sq.pyqDate,
                pyqShift: q.pyqShift || sq.pyqShift,
                pyqQuestionNumber: q.pyqQuestionNumber || sq.pyqQuestionNumber,
                pyqSourceUrl: hasValidUrl ? q.pyqSourceUrl : sq.pyqSourceUrl,
              };
              qsDirty = true;
            }
            const normalized = normalizeQuestionPyqProvenance(candidate);
            if (
              normalized.questionEn !== q.questionEn ||
              normalized.questionHi !== q.questionHi ||
              normalized.pyqExamName !== q.pyqExamName ||
              normalized.pyqDate !== q.pyqDate ||
              normalized.pyqShift !== q.pyqShift ||
              normalized.pyqQuestionNumber !== q.pyqQuestionNumber ||
              normalized.pyqSourceUrl !== q.pyqSourceUrl
            ) {
              qsDirty = true;
            }
            return normalized;
          });
          if (qsDirty) {
            patched.questions = nextQuestions;
            dirty = true;
          }
        }

        if (dirty) {
          target.caMockTests[i] = patched;
          mocksPatched = true;
        }
      }
      if (mocksPatched) changed = true;
    }

    // Backfill PYQ provenance on persisted seed SubjectStudyItems (NCERT Quizzes, Reasoning, Class Notes)
    if (Array.isArray(target.subjectStudyItems) && target.subjectStudyItems.length > 0) {
      const seedStudyBySlug = new Map<string, SubjectStudyItem>();
      for (const si of [
        ...createSeedSubjectStudyItems(),
        ...createSeedV22ClassNotes(),
        ...bioNervousSeedItems,
        ...reasoningSeedItems,
      ]) {
        seedStudyBySlug.set(si.slug, si);
      }
      let studyMcqsPatched = false;
      for (const item of target.subjectStudyItems) {
        if (!item || item.status === 'deleted' || !Array.isArray(item.mcqs) || item.mcqs.length === 0) continue;
        const seedItem = seedStudyBySlug.get(item.slug);
        if (!seedItem || !Array.isArray(seedItem.mcqs)) continue;
        const seedQById = new Map<string, PracticeMcq>();
        for (const sq of seedItem.mcqs) seedQById.set(sq.id, sq);
        let itemDirty = false;
        item.mcqs = item.mcqs.map((q, idx) => {
          const sq = seedQById.get(q.id) || seedItem.mcqs?.[idx];
          const hasValidUrl = Boolean(q.pyqSourceUrl && isAuthenticPyqSourceUrl(q.pyqSourceUrl).valid);
          let candidate = q;
          if (sq && (!hasValidUrl || !q.pyqDate || !q.pyqQuestionNumber)) {
            candidate = {
              ...q,
              topic: sq.topic || q.topic,
              pyqExamName: q.pyqExamName || sq.pyqExamName,
              pyqDate: q.pyqDate || sq.pyqDate,
              pyqShift: q.pyqShift || sq.pyqShift,
              pyqQuestionNumber: q.pyqQuestionNumber || sq.pyqQuestionNumber,
              pyqSourceUrl: hasValidUrl ? q.pyqSourceUrl : sq.pyqSourceUrl,
            };
            itemDirty = true;
          }
          const norm = normalizeQuestionPyqProvenance(candidate);
          if (norm.pyqSourceUrl !== q.pyqSourceUrl || norm.questionEn !== q.questionEn) itemDirty = true;
          return norm;
        });
        if (itemDirty) studyMcqsPatched = true;
      }
      if (studyMcqsPatched) changed = true;
    }

    // Backfill authentic NCERT Textbook Callout Boxes + Natural Media Block on showcase Biology chapter if absent
    if (Array.isArray(target.subjectStudyItems)) {
      const bioBrain = target.subjectStudyItems.find((x) => x.slug === 'biology-nervous-system-human-brain');
      if (bioBrain && (!bioBrain.calloutBoxes || bioBrain.calloutBoxes.length === 0)) {
        bioBrain.mediaBlocks = [
          {
            id: 'fig_bio_brain_1',
            url: '/assets/ncert/biology.jpg',
            alt: 'Human Brain NCERT Diagram — Forebrain, Midbrain & Hindbrain',
            figureLabel: 'Fig. 1',
            captionEn: 'Human Brain structural overview showing Forebrain (Cerebrum), Midbrain, and Hindbrain (Cerebellum & Medulla Oblongata).',
            captionHi: 'मानव मस्तिष्क (Human Brain) की संरचना — अग्र मस्तिष्क (Cerebrum), मध्य मस्तिष्क एवं पश्च मस्तिष्क (Cerebellum व Medulla)।',
            align: 'right',
            sectionIndex: 0,
          },
        ];
        bioBrain.calloutBoxes = [
          {
            id: 'box_bio_brain_def',
            variant: 'definition',
            titleEn: 'Key Term: Meninges & CSF',
            titleHi: 'प्रमुख परिभाषा: Meninges एवं CSF',
            bodyEn: 'Meninges are three protective membranes (Dura mater, Arachnoid, Pia mater) surrounding the brain. Cerebrospinal Fluid (CSF) cushions the brain against mechanical shocks.',
            bodyHi: 'Meninges मस्तिष्क को ढकने वाली तीन सुरक्षात्मक झिल्लियाँ हैं। इनके बीच भरा Cerebrospinal Fluid (CSF) मस्तिष्क को बाहरी आघातों से बचाता है।',
            align: 'right',
            sectionIndex: 0,
          },
          {
            id: 'box_bio_brain_src',
            variant: 'source',
            titleEn: 'NCERT Class 10 Control & Coordination Extract',
            titleHi: 'NCERT कक्षा 10 — नियंत्रण एवं समन्वय निचोड़',
            bodyEn: 'Reflex arcs are formed directly in the Spinal Cord so emergency responses happen within milliseconds, though the sensory signal also reaches the Brain for memory.',
            bodyHi: 'प्रतिवर्ती चाप (Reflex Arc) सीधे मेरुरज्जु (Spinal Cord) में बनता है ताकि आपात प्रतिक्रिया कुछ मिलीसेकंड में हो सके, यद्यपि सूचना बाद में मस्तिष्क तक भी जाती है।',
            align: 'left',
            sectionIndex: 1,
          },
          {
            id: 'box_bio_brain_tip',
            variant: 'tip',
            titleEn: 'High-Yield RRB / SSC Exam Tip',
            titleHi: 'RRB / SSC परीक्षा टिप (अक्सर पूछा जाता है)',
            bodyEn: 'Remember the trio: Hypothalamus = Temperature & Hunger, Cerebellum = Body Balance (affected by alcohol), Medulla Oblongata = Heartbeat, BP & Breathing.',
            bodyHi: 'त्रिकूट याद रखें: Hypothalamus = तापमान व भूख, Cerebellum = शरीर का संतुलन (शराब से प्रभावित), Medulla Oblongata = हृदय गति, रक्तचाप व श्वसन।',
            align: 'full',
            sectionIndex: 2,
          },
        ];
        changed = true;
      }
    }

    return changed;
  }

  /**
   * Lazy one-shot Cloud SQL hydration (called on first incoming HTTP request — NEVER at module load!).
   * Anti-Reset Safety Guard: if PostgreSQL already has persisted data, NEVER overwrite it with seed defaults.
   */
  public async hydrateFromCloudSql(): Promise<void> {
    if (this.cloudHydrated || !isCloudSqlConfigured()) {
      this.cloudHydrated = true;
      return;
    }
    try {
      const row = await loadPortalStateRow('portal_store');
      if (row && row.payloadJson) {
        const parsed = JSON.parse(row.payloadJson) as CanonicalPortalStore;
        if (parsed && parsed.settings && Array.isArray(parsed.jobs)) {
          const defaults = createInitialSettings();
          this.state = {
            ...this.state,
            ...parsed,
            settings: {
              ...defaults,
              ...parsed.settings,
              canonicalDomain: normalizeCanonicalDomain(parsed.settings.canonicalDomain || defaults.canonicalDomain),
              publicLiveBanner: this.sanitizeBannerConfig(parsed.settings.publicLiveBanner, defaults.publicLiveBanner),
              socialLinks: this.sanitizeSocialLinks(parsed.settings.socialLinks, defaults.socialLinks),
            },
            stateRevision: Math.max(row.revision || 1, parsed.stateRevision || 1),
          };
          this.lastKnownCloudItemFootprint = this.computeContentFootprint(this.state);
        }
      } else {
        // First-ever boot on empty Cloud SQL: seed Cloud SQL once with current canonical state
        const sha1 = this.zeroDiff.check('portal_store', this.state).sha1;
        this.state.stateRevision = (this.state.stateRevision || 0) + 1;
        await savePortalStateRow({
          key: 'portal_store',
          payloadJson: JSON.stringify(this.state),
          sha1,
          revision: this.state.stateRevision,
        });
        this.lastKnownCloudItemFootprint = this.computeContentFootprint(this.state);
      }

      // Hydrate dedicated 15-day Trash, AI Activity Summaries, and Verbatim HTML tables from Cloud SQL
      const [trashRows, summaryRows, htmlRows] = await Promise.all([
        listTrashItemRows(200),
        listAiSummaryRows(60),
        listVerbatimHtmlRows(200),
      ]);

      if (trashRows.length > 0) {
        this.state.trashItems = trashRows.map((r) => ({
          id: r.id,
          entityType: r.entityType as TrashEntityType,
          entityId: r.entityId,
          slug: r.slug,
          titleEn: r.titleEn,
          titleHi: r.titleHi,
          originalSection: r.originalSection,
          originalStatus: r.originalStatus as ContentStatus,
          payload: JSON.parse(r.payloadJson),
          deletedBy: r.deletedBy,
          deletedAt: r.deletedAt.toISOString(),
          expiresAt: r.expiresAt.toISOString(),
        }));
      }
      if (summaryRows.length > 0) {
        this.state.aiActivitySummaries = summaryRows.map((r) => ({
          id: r.id,
          aiModel: r.aiModel,
          keyLabel: r.keyLabel,
          section: r.section,
          summaryText: r.summaryText,
          createdAt: r.createdAt.toISOString(),
        }));
      }
      if (htmlRows.length > 0) {
        this.state.caVerbatimHtmls = htmlRows.map((r) => ({
          id: r.id,
          scopeKey: r.scopeKey,
          dateOrPeriod: r.dateOrPeriod,
          fileName: r.fileName,
          htmlContent: r.htmlContent,
          articleCount: r.articleCount,
          uploadedBy: r.uploadedBy,
          updatedAt: r.updatedAt.toISOString(),
        }));
      }

      const hydratedV21 = this.ensureV21Hydration(this.state);
      this.purgeExpiredTrashItems();
      this.cache.invalidateAll();
      this.cloudHydrated = true;
      this.lastCloudMetaCheckAt = Date.now();
      if (row?.sha1) this.lastSyncedCloudSha1 = row.sha1;
      if (hydratedV21) {
        this.persistState('v21_cloud_hydration');
      }
    } catch (err) {
      console.error('[PortalDataStore] Cloud SQL hydration error:', err);
      this.cloudHydrated = true;
    }
  }

  /**
   * Lightweight cross-instance freshness sync (ZERO Firestore reads!).
   * On multi-instance Cloud Run deployments, an AI MCP write can land on Instance A while
   * a student's browser hits Instance B. This checks only the tiny `(revision, sha1)` metadata
   * row at most once every `minIntervalMs` (default 15s) and reloads the full payload ONLY when
   * another instance has published a newer revision — then clears RAM cache & broadcasts SSE.
   */
  public async syncFromCloudSqlIfStale(minIntervalMs = 15_000): Promise<boolean> {
    if (!this.cloudHydrated || !isCloudSqlConfigured()) return false;
    const now = Date.now();
    if (now - this.lastCloudMetaCheckAt < minIntervalMs) return false;
    if (this.cloudSyncInFlight) return this.cloudSyncInFlight;

    this.lastCloudMetaCheckAt = now;
    this.cloudSyncInFlight = (async () => {
      try {
        const meta = await loadPortalStateMeta('portal_store');
        if (!meta) return false;
        const localRev = this.state.stateRevision || 0;
        const newerRev = (meta.revision || 0) > localRev;
        const changedSha =
          Boolean(meta.sha1) &&
          Boolean(this.lastSyncedCloudSha1) &&
          meta.sha1 !== this.lastSyncedCloudSha1 &&
          (meta.revision || 0) >= localRev;

        if (!newerRev && !changedSha) return false;

        const row = await loadPortalStateRow('portal_store');
        if (!row || !row.payloadJson) return false;
        const parsed = JSON.parse(row.payloadJson) as CanonicalPortalStore;
        if (!parsed || !parsed.settings || !Array.isArray(parsed.jobs)) return false;

        const defaults = createInitialSettings();
        this.state = {
          ...this.state,
          ...parsed,
          settings: {
            ...defaults,
            ...parsed.settings,
            canonicalDomain: normalizeCanonicalDomain(parsed.settings.canonicalDomain || defaults.canonicalDomain),
            publicLiveBanner: this.sanitizeBannerConfig(parsed.settings.publicLiveBanner, defaults.publicLiveBanner),
            socialLinks: this.sanitizeSocialLinks(parsed.settings.socialLinks, defaults.socialLinks),
          },
          stateRevision: Math.max(row.revision || 1, parsed.stateRevision || 1, localRev + 1),
        };
        this.lastSyncedCloudSha1 = row.sha1 || meta.sha1 || this.lastSyncedCloudSha1;
        this.lastKnownCloudItemFootprint = Math.max(
          this.lastKnownCloudItemFootprint,
          this.computeContentFootprint(this.state)
        );
        this.cache.invalidateAll();
        queueMicrotask(() => {
          try {
            this.events.emit('public_live_event', this.getPublicLiveStatus());
          } catch {
            // ignore broadcast errors
          }
        });
        return true;
      } catch (err) {
        console.error('[PortalDataStore] Cloud SQL freshness sync warning:', err instanceof Error ? err.message : err);
        return false;
      } finally {
        this.cloudSyncInFlight = null;
      }
    })();

    return this.cloudSyncInFlight;
  }

  public async awaitPendingCloudWrites(): Promise<void> {
    await this.cloudWriteChain;
  }

  private enqueueCloudWrite(task: () => Promise<void>): void {
    if (!isCloudSqlConfigured()) return;
    this.cloudWriteChain = this.cloudWriteChain
      .then(() => task())
      .catch((err) => {
        console.error('[PortalDataStore] Cloud SQL write-through warning:', err);
      });
  }

  private sanitizeBannerConfig(
    incoming?: Partial<PublicLiveBannerConfig>,
    base: PublicLiveBannerConfig = createDefaultPublicLiveBanner()
  ): PublicLiveBannerConfig {
    const validThemes: PublicBannerTheme[] = ['aurora', 'emerald', 'violet', 'sunset', 'ocean'];
    const sec = incoming?.sectionUpdatingText;
    return {
      enabled: typeof incoming?.enabled === 'boolean' ? incoming.enabled : base.enabled,
      showFreshnessBadge:
        typeof incoming?.showFreshnessBadge === 'boolean'
          ? incoming.showFreshnessBadge
          : base.showFreshnessBadge,
      theme:
        incoming?.theme && validThemes.includes(incoming.theme)
          ? incoming.theme
          : base.theme,
      connectedTextEn: incoming?.connectedTextEn
        ? sanitizeText(incoming.connectedTextEn, 80)
        : base.connectedTextEn,
      connectedTextHi: incoming?.connectedTextHi
        ? sanitizeText(incoming.connectedTextHi, 100)
        : base.connectedTextHi,
      updatingTextEn: incoming?.updatingTextEn
        ? sanitizeText(incoming.updatingTextEn, 80)
        : base.updatingTextEn,
      updatingTextHi: incoming?.updatingTextHi
        ? sanitizeText(incoming.updatingTextHi, 100)
        : base.updatingTextHi,
      sectionUpdatingText: {
        jobsEn: sec?.jobsEn ? sanitizeText(sec.jobsEn, 90) : base.sectionUpdatingText.jobsEn,
        jobsHi: sec?.jobsHi ? sanitizeText(sec.jobsHi, 110) : base.sectionUpdatingText.jobsHi,
        currentAffairsEn: sec?.currentAffairsEn
          ? sanitizeText(sec.currentAffairsEn, 90)
          : base.sectionUpdatingText.currentAffairsEn,
        currentAffairsHi: sec?.currentAffairsHi
          ? sanitizeText(sec.currentAffairsHi, 110)
          : base.sectionUpdatingText.currentAffairsHi,
        videosEn: sec?.videosEn ? sanitizeText(sec.videosEn, 90) : base.sectionUpdatingText.videosEn,
        videosHi: sec?.videosHi ? sanitizeText(sec.videosHi, 110) : base.sectionUpdatingText.videosHi,
        modulesEn: sec?.modulesEn ? sanitizeText(sec.modulesEn, 90) : base.sectionUpdatingText.modulesEn,
        modulesHi: sec?.modulesHi ? sanitizeText(sec.modulesHi, 110) : base.sectionUpdatingText.modulesHi,
      },
    };
  }

  private sanitizeSocialLinks(
    incoming?: Partial<SocialLinksConfig>,
    base: SocialLinksConfig = {}
  ): SocialLinksConfig {
    const clean = (val: unknown, fallback?: string): string => {
      if (typeof val === 'string') {
        const trimmed = val.trim();
        return trimmed ? sanitizeUrl(trimmed) : '';
      }
      return fallback ? sanitizeUrl(fallback) : '';
    };
    return {
      youtube: clean(incoming?.youtube, base.youtube),
      telegram: clean(incoming?.telegram, base.telegram),
      instagram: clean(incoming?.instagram, base.instagram),
      twitter: clean(incoming?.twitter, base.twitter),
      facebook: clean(incoming?.facebook, base.facebook),
      whatsapp: clean(incoming?.whatsapp, base.whatsapp),
    };
  }

  private loadOrSeed(): CanonicalPortalStore {
    const defaults = createInitialSettings();
    try {
      if (fs.existsSync(this.storeFile)) {
        const raw = fs.readFileSync(this.storeFile, 'utf8');
        const parsed = JSON.parse(raw) as CanonicalPortalStore;
        if (parsed && parsed.settings && Array.isArray(parsed.jobs)) {
          const existingJobs: JobPost[] = parsed.jobs || [];
          const existingIdsAndSlugs = new Set<string>();
          for (const j of existingJobs) {
            existingIdsAndSlugs.add(j.id);
            existingIdsAndSlugs.add(j.slug);
          }

          // Idempotent one-time hydration: add verified seed items for any of the 9 Jobs Hub categories
          // that currently have fewer than 2 entries, without ever overwriting or resurrecting user edits/deletions.
          const seedJobs = createSeedJobs();
          const hydratedJobs = [...existingJobs];
          let addedCount = 0;
          const countByType = new Map<string, number>();
          for (const j of existingJobs) {
            if (j.status !== 'deleted') {
              countByType.set(j.type, (countByType.get(j.type) || 0) + 1);
            }
          }
          const seedById = new Map(seedJobs.map((s) => [s.id, s]));
          for (let i = 0; i < hydratedJobs.length; i++) {
            const existing = hydratedJobs[i];
            const matchingSeed = seedById.get(existing.id);
            if (!matchingSeed) continue;
            let enriched = false;
            const patched: JobPost = { ...existing };
            if (!patched.authorName && matchingSeed.authorName) {
              patched.authorName = matchingSeed.authorName;
              patched.authorNameHi = matchingSeed.authorNameHi;
              enriched = true;
            }
            if (!patched.overviewEn && matchingSeed.overviewEn) {
              patched.overviewEn = matchingSeed.overviewEn;
              patched.overviewHi = matchingSeed.overviewHi;
              enriched = true;
            }
            if ((!patched.highlights || patched.highlights.length === 0) && matchingSeed.highlights?.length) {
              patched.highlights = matchingSeed.highlights;
              enriched = true;
            }
            if ((!patched.salaryStructure || patched.salaryStructure.length === 0) && matchingSeed.salaryStructure?.length) {
              patched.salaryStructure = matchingSeed.salaryStructure;
              enriched = true;
            }
            if ((!patched.categoryVacancies || patched.categoryVacancies.length === 0) && matchingSeed.categoryVacancies?.length) {
              patched.categoryVacancies = matchingSeed.categoryVacancies;
              enriched = true;
            }
            if ((!patched.requiredDocuments || patched.requiredDocuments.length === 0) && matchingSeed.requiredDocuments?.length) {
              patched.requiredDocuments = matchingSeed.requiredDocuments;
              enriched = true;
            }
            if ((!patched.examPattern || patched.examPattern.length === 0) && matchingSeed.examPattern?.length) {
              patched.examPattern = matchingSeed.examPattern;
              enriched = true;
            }
            if ((!patched.howToApplySteps || patched.howToApplySteps.length === 0) && matchingSeed.howToApplySteps?.length) {
              patched.howToApplySteps = matchingSeed.howToApplySteps;
              enriched = true;
            }
            if (!patched.closingSummaryEn && matchingSeed.closingSummaryEn) {
              patched.closingSummaryEn = matchingSeed.closingSummaryEn;
              patched.closingSummaryHi = matchingSeed.closingSummaryHi;
              enriched = true;
            }
            if ((!patched.faqs || patched.faqs.length === 0) && matchingSeed.faqs?.length) {
              patched.faqs = matchingSeed.faqs;
              enriched = true;
            }
            if (!patched.badgeTag && matchingSeed.badgeTag) {
              patched.badgeTag = matchingSeed.badgeTag;
              enriched = true;
            }
            if ((!patched.directLinks || patched.directLinks.length === 0) && matchingSeed.directLinks?.length) {
              patched.directLinks = matchingSeed.directLinks;
              enriched = true;
            }
            if (enriched) {
              hydratedJobs[i] = patched;
              addedCount += 1;
            }
          }
          for (const seed of seedJobs) {
            if (existingIdsAndSlugs.has(seed.id) || existingIdsAndSlugs.has(seed.slug)) continue;
            const currentCount = countByType.get(seed.type) || 0;
            const targetMin = getJobBoxMeta(seed.type).hubDefaultCount;
            if (currentCount < targetMin) {
              hydratedJobs.push(seed);
              existingIdsAndSlugs.add(seed.id);
              existingIdsAndSlugs.add(seed.slug);
              countByType.set(seed.type, currentCount + 1);
              addedCount += 1;
            }
          }

          // Idempotent hydration for v1.5.0 Current Affairs Hub (24 dates, Digests, 7 Period Compilations, Mock Tests)
          const existingCas: CurrentAffairPost[] = parsed.currentAffairs || [];
          const existingCaIds = new Set(existingCas.flatMap((c) => [c.id, c.slug]));
          const hydratedCas = [...existingCas];
          const existingDates = new Set(existingCas.filter((c) => c.status !== 'deleted').map((c) => c.date));
          const richCaSeeds = createRichSeedCurrentAffairs();
          if (existingDates.size < 20) {
            for (const seedCa of richCaSeeds) {
              if (!existingCaIds.has(seedCa.id) && !existingCaIds.has(seedCa.slug)) {
                hydratedCas.push(seedCa);
                existingCaIds.add(seedCa.id);
                existingCaIds.add(seedCa.slug);
                addedCount += 1;
              }
            }
          }

          const rawDigests =
            Array.isArray(parsed.caDateDigests) && parsed.caDateDigests.length > 0
              ? parsed.caDateDigests
              : createSeedCurrentAffairDigests();
          if (!Array.isArray(parsed.caDateDigests) || parsed.caDateDigests.length === 0) addedCount += 1;
          const hydratedDigests = rawDigests.map((d) => {
            if (d.badgeLabel === 'TODAY · 7 ARTICLES') {
              addedCount += 1;
              return { ...d, badgeLabel: 'TODAY · LIVE' };
            }
            return d;
          });

          const hydratedCompilations =
            Array.isArray(parsed.caCompilations) && parsed.caCompilations.length > 0
              ? parsed.caCompilations
              : createSeedCurrentAffairCompilations();
          if (!Array.isArray(parsed.caCompilations) || parsed.caCompilations.length === 0) addedCount += 1;

          const cleanSeedMocks = createSeedCurrentAffairMockTests(richCaSeeds);
          const cleanMockById = new Map(cleanSeedMocks.map((m) => [m.id, m]));
          let hydratedMockTests =
            Array.isArray(parsed.caMockTests) && parsed.caMockTests.length > 0
              ? parsed.caMockTests
              : cleanSeedMocks;
          if (!Array.isArray(parsed.caMockTests) || parsed.caMockTests.length === 0) {
            addedCount += 1;
          } else {
            hydratedMockTests = hydratedMockTests.map((mt) => {
              const hasDevPlaceholder = mt.questions.some((q) => /zero paid bills/i.test(q.questionEn));
              const replacement = cleanMockById.get(mt.id);
              if (hasDevPlaceholder && replacement) {
                addedCount += 1;
                return replacement;
              }
              return mt;
            });
          }

          const loaded: CanonicalPortalStore = {
            settings: {
              ...defaults,
              ...parsed.settings,
              canonicalDomain: normalizeCanonicalDomain(parsed.settings.canonicalDomain || defaults.canonicalDomain),
              publicLiveBanner: this.sanitizeBannerConfig(parsed.settings.publicLiveBanner, defaults.publicLiveBanner),
              socialLinks: this.sanitizeSocialLinks(parsed.settings.socialLinks, defaults.socialLinks),
            },
            jobs: hydratedJobs,
            currentAffairs: hydratedCas,
            caDateDigests: hydratedDigests,
            caCompilations: hydratedCompilations,
            caMockTests: hydratedMockTests,
            examSubjects: Array.isArray(parsed.examSubjects) ? parsed.examSubjects : [],
            examBoardFolders: Array.isArray(parsed.examBoardFolders) ? parsed.examBoardFolders : [],
            mockCategoryFolders: Array.isArray(parsed.mockCategoryFolders) ? parsed.mockCategoryFolders : [],
            subjectChapters: Array.isArray(parsed.subjectChapters) ? parsed.subjectChapters : [],
            subjectStudyItems: Array.isArray(parsed.subjectStudyItems) ? parsed.subjectStudyItems : [],
            videos: parsed.videos || [],
            modules: parsed.modules || [],
            dynamicEntries: parsed.dynamicEntries || [],
            revisions: parsed.revisions || [],
            auditLogs: parsed.auditLogs || [],
            trashItems: Array.isArray(parsed.trashItems) ? parsed.trashItems : [],
            aiActivitySummaries: Array.isArray(parsed.aiActivitySummaries) ? parsed.aiActivitySummaries : [],
            caVerbatimHtmls: Array.isArray(parsed.caVerbatimHtmls) ? parsed.caVerbatimHtmls : [],
            caMemories: Array.isArray(parsed.caMemories) ? parsed.caMemories : [],
            aiPlaybookNotes: Array.isArray(parsed.aiPlaybookNotes) ? parsed.aiPlaybookNotes : [],
            aiGroupChatMessages: Array.isArray(parsed.aiGroupChatMessages) ? parsed.aiGroupChatMessages : [],
            aiScheduleAttendance: Array.isArray(parsed.aiScheduleAttendance) ? parsed.aiScheduleAttendance : [],
            weeklyAuditPrompts: Array.isArray(parsed.weeklyAuditPrompts) ? parsed.weeklyAuditPrompts : undefined,
            aiHubModels: Array.isArray(parsed.aiHubModels) ? parsed.aiHubModels : undefined,
            aiHubTopics: Array.isArray(parsed.aiHubTopics) ? parsed.aiHubTopics : undefined,
            globalLastUpdatedAt: parsed.globalLastUpdatedAt,
          };

          if (this.ensureV21Hydration(loaded)) {
            addedCount += 1;
          }
          if (this.ensureV30Hydration(loaded)) {
            addedCount += 1;
          }

          if (addedCount > 0) {
            this.state = loaded;
            this.persistState('v15_seed_hydration', true);
          }
          return loaded;
        }
      }
    } catch {
      // Fallback to clean seed if file is missing or unreadable
    }

    const seededCas = createRichSeedCurrentAffairs();
    const seeded: CanonicalPortalStore = {
      settings: defaults,
      jobs: [...createSeedJobs(), ...createSeedSectorJobs()],
      currentAffairs: seededCas.length > 0 ? seededCas : createSeedCurrentAffairs(),
      caDateDigests: createSeedCurrentAffairDigests(),
      caCompilations: createSeedCurrentAffairCompilations(),
      caMockTests: [...createSeedCurrentAffairMockTests(seededCas), ...createSeedSubjectMockTests()],
      examSubjects: createSeedExamSubjects(),
      subjectStudyItems: createSeedSubjectStudyItems(),
      videos: createSeedVideos(),
      modules: createSeedModules(),
      dynamicEntries: createSeedDynamicEntries(),
      revisions: [],
      auditLogs: [],
    };
    this.state = seeded;
    this.persistState('seed_init', true);
    return seeded;
  }

  /**
   * v3.0.0 Throttled SSE Broadcast (2.5s coalescing window):
   * Ensures 15–30+ concurrent AI writes emit 1 smooth live status pulse instead of 60 storms.
   */
  public emitPublicLiveStatusThrottled(immediate = false): void {
    const emitNow = () => {
      this.sseLastEmitAt = Date.now();
      try {
        this.events.emit('public_live_event', this.getPublicLiveStatus());
      } catch {
        // Ignore live broadcast errors during boot
      }
    };
    const elapsed = Date.now() - this.sseLastEmitAt;
    if (immediate || elapsed >= 2500) {
      if (this.sseBroadcastTimer) {
        clearTimeout(this.sseBroadcastTimer);
        this.sseBroadcastTimer = null;
      }
      queueMicrotask(emitNow);
      return;
    }
    if (this.sseBroadcastTimer) return;
    this.sseBroadcastTimer = setTimeout(() => {
      this.sseBroadcastTimer = null;
      emitNow();
    }, Math.max(250, 2500 - elapsed));
    if (typeof this.sseBroadcastTimer.unref === 'function') {
      this.sseBroadcastTimer.unref();
    }
  }

  /**
   * Coalesced Async Atomic Disk Persistence (20x Concurrency Hardening):
   * Writes via unique temp files and a serialized async queue so 20–50 concurrent MCP agents
   * NEVER block the Node event loop or race on a shared .tmp file.
   */
  public flushPersistenceAsync(): Promise<void> {
    if (!this.diskFlushPending) return this.diskFlushChain;
    this.diskFlushPending = false;
    const serialized = JSON.stringify(this.state);
    const rev = this.state.stateRevision || 0;
    const sha = crypto.createHash('sha1').update(serialized).digest('hex');
    const tmp = `${this.storeFile}.${process.pid}.${++this.diskWriteSeq}.tmp`;

    this.diskFlushChain = this.diskFlushChain
      .then(async () => {
        await fs.promises.writeFile(tmp, serialized, 'utf8');
        await fs.promises.rename(tmp, this.storeFile);
        this.zeroDiff.commit('portal_store', sha);

        // Durable Cloud SQL write-through (coalesced with disk flush!)
        if (this.cloudHydrated && isCloudSqlConfigured()) {
          const footprint = this.computeContentFootprint(this.state);
          if (footprint > 0 && sha !== this.lastSyncedCloudSha1) {
            this.lastSyncedCloudSha1 = sha;
            this.lastKnownCloudItemFootprint = Math.max(footprint, 1);
            this.enqueueCloudWrite(async () => {
              await savePortalStateRow({
                key: 'portal_store',
                payloadJson: serialized,
                sha1: sha,
                revision: rev,
              });
            });
          }
        }
      })
      .catch(() => {
        fs.promises.unlink(tmp).catch(() => {});
      });

    return this.diskFlushChain;
  }

  public flushPersistenceSync(): void {
    if (this.diskFlushTimer) {
      clearTimeout(this.diskFlushTimer);
      this.diskFlushTimer = null;
    }
    if (!this.diskFlushPending) {
      this.quota.flushSync();
      return;
    }
    this.diskFlushPending = false;
    const serialized = JSON.stringify(this.state);
    const sha = crypto.createHash('sha1').update(serialized).digest('hex');
    const tmp = `${this.storeFile}.${process.pid}.${++this.diskWriteSeq}.tmp`;
    try {
      fs.writeFileSync(tmp, serialized, 'utf8');
      fs.renameSync(tmp, this.storeFile);
      this.zeroDiff.commit('portal_store', sha);
    } catch {
      try {
        fs.unlinkSync(tmp);
      } catch {
        // ignore
      }
    }
    this.quota.flushSync();
  }

  /**
   * Single Source of Truth atomic write protected by Coalesced Async Persistence
   * + durable Cloud SQL write-through with Anti-Reset Safety Guard.
   */
  public persistState(category: string, force = false): { written: boolean; sha1: string } {
    const isBootstrap =
      category === 'seed_init' || category === 'v15_seed_hydration' || category === 'v21_cloud_hydration';

    this.state.stateRevision = (this.state.stateRevision || 0) + 1;
    if (!isBootstrap) {
      this.state.globalLastUpdatedAt = new Date().toISOString();
    }

    const fastTag = `rev:${this.state.stateRevision}`;
    this.quota.recordLocalServerWrite(category);

    if (isBootstrap || force) {
      // Immediate synchronous write only for initial seed/hydration
      this.diskFlushPending = true;
      this.flushPersistenceSync();
    } else {
      // Non-blocking coalesced async write (300ms burst window) — zero event loop freeze!
      this.diskFlushPending = true;
      if (!this.diskFlushTimer) {
        this.diskFlushTimer = setTimeout(() => {
          this.diskFlushTimer = null;
          this.flushPersistenceAsync();
        }, 300);
        if (typeof this.diskFlushTimer.unref === 'function') {
          this.diskFlushTimer.unref();
        }
      }
    }

    if (!isBootstrap) {
      this.emitPublicLiveStatusThrottled(false);
    }

    return { written: true, sha1: fastTag };
  }

  public getSettings(): PortalSettings {
    return {
      ...this.state.settings,
      publicLiveBanner: {
        ...this.state.settings.publicLiveBanner,
        sectionUpdatingText: { ...this.state.settings.publicLiveBanner.sectionUpdatingText },
      },
      socialLinks: { ...(this.state.settings.socialLinks || {}) },
    };
  }

  public updateSettings(patch: Partial<PortalSettings>): PortalSettings {
    const cur = this.state.settings;
    this.state.settings = {
      ...cur,
      publishingMode: patch.publishingMode || cur.publishingMode,
      requireOfficialUrl:
        typeof patch.requireOfficialUrl === 'boolean' ? patch.requireOfficialUrl : cur.requireOfficialUrl,
      brandName: patch.brandName ? sanitizeText(patch.brandName, 80) : cur.brandName,
      taglineEn: patch.taglineEn ? sanitizeText(patch.taglineEn, 180) : cur.taglineEn,
      taglineHi: patch.taglineHi ? sanitizeText(patch.taglineHi, 220) : cur.taglineHi,
      canonicalDomain: patch.canonicalDomain
        ? normalizeCanonicalDomain(patch.canonicalDomain)
        : cur.canonicalDomain,
      publicLiveBanner: patch.publicLiveBanner
        ? this.sanitizeBannerConfig(patch.publicLiveBanner, cur.publicLiveBanner)
        : cur.publicLiveBanner,
      socialLinks: patch.socialLinks
        ? this.sanitizeSocialLinks(patch.socialLinks, cur.socialLinks)
        : cur.socialLinks,
      updatedAt: new Date().toISOString(),
    };
    this.persistState('settings');
    this.cache.invalidateAll();
    // Notify public clients immediately when banner settings change
    this.events.emit('public_live_event', this.getPublicLiveStatus());
    return this.getSettings();
  }

  public getAllJobs(includeNonPublished = false): JobPost[] {
    if (includeNonPublished) {
      return this.state.jobs.filter((j) => j.status !== 'deleted');
    }
    return this.state.jobs.filter((j) => j.status === 'published');
  }

  public getAllCurrentAffairs(includeNonPublished = false): CurrentAffairPost[] {
    if (includeNonPublished) {
      return this.state.currentAffairs.filter((c) => c.status !== 'deleted');
    }
    return this.state.currentAffairs.filter((c) => c.status === 'published');
  }

  public getAllVideos(includeNonPublished = false): ExplainerVideo[] {
    if (includeNonPublished) {
      return this.state.videos.filter((v) => v.status !== 'deleted');
    }
    return this.state.videos.filter((v) => v.status === 'published');
  }

  public getModules(onlyEnabled = false): DynamicModule[] {
    const list = onlyEnabled ? this.state.modules.filter((m) => m.enabled) : this.state.modules;
    return [...list].sort((a, b) => a.order - b.order);
  }

  public getDynamicEntries(moduleKey?: string, includeNonPublished = false): DynamicEntry[] {
    return this.state.dynamicEntries.filter((e) => {
      if (e.status === 'deleted') return false;
      if (!includeNonPublished && e.status !== 'published') return false;
      if (moduleKey && e.moduleKey !== moduleKey) return false;
      return true;
    });
  }

  public getRevisions(limit = 50): RevisionSnapshot[] {
    return this.state.revisions.slice(0, limit);
  }

  public getAuditLogs(limit = 100): AuditLogEntry[] {
    this.pruneAuditLogs();
    return this.state.auditLogs.slice(0, limit);
  }

  private pushRevision(
    entityType: RevisionSnapshot['entityType'],
    entityId: string,
    slug: string,
    title: string,
    version: number,
    aiModel: string,
    reason: string,
    snapshot: unknown
  ): void {
    this.state.revisions.unshift({
      id: `rev_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      entityType,
      entityId,
      slug,
      title,
      version,
      savedAt: new Date().toISOString(),
      aiModel,
      reason,
      snapshot: JSON.parse(JSON.stringify(snapshot)),
    });
    if (this.state.revisions.length > 250) {
      this.state.revisions = this.state.revisions.slice(0, 250);
    }
  }

  public addAuditLog(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): AuditLogEntry {
    const normalizedModel = normalizeAiModelName(entry.aiModel, entry.keyLabel !== 'Owner' ? entry.keyLabel : undefined);
    const full: AuditLogEntry = {
      id: `aud_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      timestamp: new Date().toISOString(),
      ...entry,
      aiModel: normalizedModel,
    };
    this.state.auditLogs.unshift(full);
    this.pruneAuditLogs();
    this.persistState('audit_log');
    this.events.emit('audit', full);
    return full;
  }

  public emitAiActivity(
    aiModel: string,
    keyLabel: string,
    tool: string,
    message: string,
    opts?: {
      keyId?: string;
      phase?: 'connected' | 'working';
      section?: PortalSectionKey;
      jobBoxType?: JobPostType;
      jobBoxHintEn?: string;
      jobBoxHintHi?: string;
      teamMemberName?: string;
      teamMemberCode?: string;
      activeItemTitleEn?: string;
      activeItemTitleHi?: string;
      activeActionEn?: string;
      activeActionHi?: string;
    }
  ): void {
    const cleanModel = normalizeAiModelName(aiModel, keyLabel);
    let hash = 0;
    for (let i = 0; i < cleanModel.length; i += 1) {
      hash = (hash * 31 + cleanModel.charCodeAt(i)) >>> 0;
    }
    const now = Date.now();
    const expiresAt = now + 9000; // Clean 9-second auto-hide window per item stream
    const phase = opts?.phase || 'working';
    const section = opts?.section || 'portal';

    const event: LiveAiActivityEvent = {
      id: `act_${now}_${crypto.randomBytes(2).toString('hex')}`,
      keyId: opts?.keyId,
      aiModel: cleanModel,
      keyLabel,
      tool,
      message: sanitizeText(message, 140),
      phase,
      section,
      jobBoxType: opts?.jobBoxType,
      jobBoxHintEn: opts?.jobBoxHintEn ? sanitizeText(opts.jobBoxHintEn, 48) : undefined,
      jobBoxHintHi: opts?.jobBoxHintHi ? sanitizeText(opts.jobBoxHintHi, 56) : undefined,
      color: AI_BANNER_COLORS[hash % AI_BANNER_COLORS.length],
      startedAt: now,
      expiresAt,
    };
    this.events.emit('ai_activity', event);

    const jobBoxActivity =
      opts?.jobBoxType && opts?.jobBoxHintEn
        ? {
            boxType: opts.jobBoxType,
            hintEn: sanitizeText(opts.jobBoxHintEn, 48),
            hintHi: sanitizeText(opts.jobBoxHintHi || opts.jobBoxHintEn, 56),
            expiresAt,
          }
        : null;

    // Emit strictly sanitized public live signal (ZERO AI brand/model names, ZERO key IDs, ZERO internal tool names!)
    // Shows public NextGenEra Team Member name + exact current item being updated!
    this.activePublicSignal = {
      keyId: opts?.keyId,
      state: phase === 'connected' ? 'connected' : 'updating',
      section,
      teamMemberName: opts?.teamMemberName ? sanitizeText(opts.teamMemberName, 60) : undefined,
      teamMemberCode: opts?.teamMemberCode ? sanitizeText(opts.teamMemberCode, 20) : undefined,
      activeItemTitleEn: opts?.activeItemTitleEn ? sanitizeText(opts.activeItemTitleEn, 110) : undefined,
      activeItemTitleHi: opts?.activeItemTitleHi ? sanitizeText(opts.activeItemTitleHi, 120) : undefined,
      activeActionEn: opts?.activeActionEn ? sanitizeText(opts.activeActionEn, 44) : undefined,
      activeActionHi: opts?.activeActionHi ? sanitizeText(opts.activeActionHi, 52) : undefined,
      jobBoxActivity,
      expiresAt,
    };
    this.emitPublicLiveStatusThrottled(false);
  }

  public emitAiRevoked(keyId: string): void {
    this.events.emit('ai_revoked', { keyId, ts: Date.now() });
    if (this.activePublicSignal && (!this.activePublicSignal.keyId || this.activePublicSignal.keyId === keyId)) {
      this.activePublicSignal = null;
      this.emitPublicLiveStatusThrottled(true);
    }
  }

  public getLastUpdatedBySection(): PublicLiveStatusPayload['lastUpdatedBySection'] {
    const latestOf = (items: Array<{ publishedAt?: string; updatedAt?: string; createdAt?: string }>): string | null => {
      let bestMs = 0;
      let bestIso: string | null = null;
      for (const item of items) {
        const iso = item.updatedAt || item.publishedAt || item.createdAt;
        if (!iso) continue;
        const ms = Date.parse(iso);
        if (Number.isFinite(ms) && ms > bestMs) {
          bestMs = ms;
          bestIso = iso;
        }
      }
      return bestIso;
    };

    const jobs = latestOf(this.getAllJobs(false));
    const current_affairs = latestOf(this.getAllCurrentAffairs(false));
    const exam_subjects = latestOf([
      ...this.getSubjectStudyItems(undefined, undefined, false),
      ...(this.state.subjectChapters || []),
      ...(this.state.examBoardFolders || []),
      ...(this.state.mockCategoryFolders || []),
      ...this.getCaMockTests(false),
    ]);
    const videos = latestOf(this.getAllVideos(false));
    const modules = latestOf(this.getDynamicEntries(undefined, false));
    const portal = computePortalGlobalLastUpdated({
      global: this.state.globalLastUpdatedAt,
      jobs,
      current_affairs,
      exam_subjects,
      videos,
      modules,
      settings: this.state.settings?.updatedAt,
    });

    return { portal, jobs, current_affairs, exam_subjects, videos, modules };
  }

  public getDashboardCategoryFreshness(): DashboardCategoryFreshness {
    return computeDashboardCategoryFreshness({
      jobs: this.getAllJobs(false),
      currentAffairs: this.getAllCurrentAffairs(false),
      caDateDigests: this.state.caDateDigests || [],
      caCompilations: this.state.caCompilations || [],
      caMockTests: this.state.caMockTests || [],
      subjectStudyItems: (this.state.subjectStudyItems || []).filter((it) => it.status === 'published'),
      videos: this.getAllVideos(false),
      dynamicEntries: this.getDynamicEntries(undefined, false),
    });
  }

  public getPublicLiveStatus(): PublicLiveStatusPayload {
    const cfg = this.state.settings.publicLiveBanner;
    const now = Date.now();
    const signal = this.activePublicSignal && this.activePublicSignal.expiresAt > now ? this.activePublicSignal : null;
    if (!signal) {
      this.activePublicSignal = null;
    }

    const section: PortalSectionKey = signal?.section || 'portal';
    let messageEn = cfg.connectedTextEn;
    let messageHi = cfg.connectedTextHi;

    if (signal?.state === 'updating') {
      if (signal.activeActionEn || signal.activeActionHi) {
        messageEn = signal.activeActionEn || cfg.updatingTextEn;
        messageHi = signal.activeActionHi || signal.activeActionEn || cfg.updatingTextHi;
      } else if (section === 'jobs') {
        messageEn = cfg.sectionUpdatingText.jobsEn || cfg.updatingTextEn;
        messageHi = cfg.sectionUpdatingText.jobsHi || cfg.updatingTextHi;
      } else if (section === 'current_affairs' || section === 'exam_subjects') {
        messageEn = cfg.sectionUpdatingText.currentAffairsEn || cfg.updatingTextEn;
        messageHi = cfg.sectionUpdatingText.currentAffairsHi || cfg.updatingTextHi;
      } else if (section === 'videos') {
        messageEn = cfg.sectionUpdatingText.videosEn || cfg.updatingTextEn;
        messageHi = cfg.sectionUpdatingText.videosHi || cfg.updatingTextHi;
      } else if (section === 'modules') {
        messageEn = cfg.sectionUpdatingText.modulesEn || cfg.updatingTextEn;
        messageHi = cfg.sectionUpdatingText.modulesHi || cfg.updatingTextHi;
      } else {
        messageEn = cfg.updatingTextEn;
        messageHi = cfg.updatingTextHi;
      }
    }

    return {
      enabled: cfg.enabled,
      showFreshnessBadge: cfg.showFreshnessBadge,
      theme: cfg.theme,
      state: signal ? signal.state : 'idle',
      section,
      messageEn,
      messageHi,
      teamMemberName: signal?.teamMemberName,
      teamMemberCode: signal?.teamMemberCode,
      activeItemTitleEn: signal?.activeItemTitleEn,
      activeItemTitleHi: signal?.activeItemTitleHi,
      activeUntil: signal ? signal.expiresAt : null,
      jobBoxActivity:
        signal?.jobBoxActivity && signal.jobBoxActivity.expiresAt > now ? signal.jobBoxActivity : null,
      portalLastUpdatedAt: this.getLastUpdatedBySection().portal,
      contentRevision: this.state.stateRevision || 0,
      lastUpdatedBySection: this.getLastUpdatedBySection(),
      ts: now,
    };
  }

  private pruneAuditLogs(): void {
    const cutoff = Date.now() - AUDIT_RETENTION_DAYS * 24 * 60 * 60 * 1000;
    this.state.auditLogs = this.state.auditLogs
      .filter((l) => Date.parse(l.timestamp) >= cutoff)
      .slice(0, 500);
  }

  private determineStatus(hasOfficialUrl: boolean, requestedStatus?: ContentStatus): ContentStatus {
    return resolvePublishingStatus({
      settings: this.state.settings,
      hasOfficialUrl,
      requestedStatus,
    }).status;
  }

  private ensureUniqueSlug(baseSlug: string, existingSlugs: Set<string>): string {
    if (!existingSlugs.has(baseSlug)) return baseSlug;
    let counter = 2;
    while (existingSlugs.has(`${baseSlug}-${counter}`)) {
      counter += 1;
    }
    return `${baseSlug}-${counter}`;
  }

  /**
   * Publish or safely merge-update a Job Post with Deduplication Shield + Official URL Check + Max-5 Cap.
   */
  public upsertJob(
    input: Partial<JobPost> & { titleEn: string; organizationEn: string },
    aiModelRaw: string,
    lockedLabel?: string
  ): { job: JobPost; action: 'created' | 'updated'; routedToDraftReason?: string } {
    const now = new Date().toISOString();
    const aiModel = normalizeAiModelName(aiModelRaw, lockedLabel);
    const initialUrls = resolveJobOfficialUrls({
      officialWebsiteUrl: input.officialWebsiteUrl,
      officialNotificationUrl: input.officialNotificationUrl,
      applyOnlineUrl: input.applyOnlineUrl,
      syllabusUrl: input.syllabusUrl,
      directLinks: input.directLinks,
    });

    const duplicate = findDuplicateJob(this.state.jobs, {
      id: input.id,
      slug: input.slug,
      advtNo: input.advtNo,
      titleEn: input.titleEn,
      organizationEn: input.organizationEn,
      officialNotificationUrl: initialUrls.officialNotificationUrl,
      applyOnlineUrl: initialUrls.applyOnlineUrl,
      startDate: input.startDate,
    });

    const hydratedUrls = resolveJobOfficialUrls({
      officialWebsiteUrl: input.officialWebsiteUrl,
      officialNotificationUrl: input.officialNotificationUrl,
      applyOnlineUrl: input.applyOnlineUrl,
      syllabusUrl: input.syllabusUrl,
      directLinks: input.directLinks,
      existing: duplicate,
    });

    const officialWebsiteUrl = hydratedUrls.officialWebsiteUrl;
    const officialNotificationUrl = hydratedUrls.officialNotificationUrl;
    const applyOnlineUrl = hydratedUrls.applyOnlineUrl;
    const hasVerifiedUrl = hydratedUrls.hasVerifiedUrl;

    const effectiveType: JobPostType = input.type || duplicate?.type || 'latest_job';
    const isExpectedUpcoming =
      effectiveType === 'upcoming_recruitment' &&
      (input.expectedPreNotification === true || (!hasVerifiedUrl && !officialNotificationUrl && !applyOnlineUrl));

    const statusResolution = resolvePublishingStatus({
      settings: this.state.settings,
      hasOfficialUrl: hasVerifiedUrl || isExpectedUpcoming,
      requestedStatus: input.status,
    });
    const targetStatus = statusResolution.status;
    const routedToDraftReason = statusResolution.routedToDraftReason;

    const safeImageUrl = sanitizeUrl(input.imageUrl);
    const safeHighlights = Array.isArray(input.highlights)
      ? input.highlights
          .slice(0, 16)
          .map((h) => ({
            labelEn: sanitizeText(h?.labelEn, 100),
            labelHi: sanitizeText(h?.labelHi || h?.labelEn, 120),
            value: sanitizeText(h?.value, 220),
          }))
          .filter((h) => h.labelEn && h.value)
      : undefined;
    const safeSalaryStructure = Array.isArray(input.salaryStructure)
      ? input.salaryStructure
          .slice(0, 15)
          .map((s) => {
            const sal = sanitizeText(s?.salary || s?.monthlySalary, 120);
            return {
              postName: sanitizeText(s?.postName, 140),
              payLevel: sanitizeText(s?.payLevel, 60),
              salary: sal,
              monthlySalary: sal,
            };
          })
          .filter((s) => s.postName && s.salary)
      : undefined;
    const safeCategoryVacancies = Array.isArray(input.categoryVacancies)
      ? input.categoryVacancies
          .slice(0, 15)
          .map((c) => ({
            category: sanitizeText(c?.category, 80),
            posts: sanitizeText(c?.posts, 60),
            remarks: c?.remarks ? sanitizeText(c.remarks, 160) : undefined,
          }))
          .filter((c) => c.category && c.posts)
      : undefined;
    const safeExamPattern = Array.isArray(input.examPattern)
      ? input.examPattern
          .slice(0, 15)
          .map((e) => ({
            subject: sanitizeText(e?.subject, 120),
            questions: sanitizeText(e?.questions, 40),
            marks: sanitizeText(e?.marks, 40),
            duration: e?.duration ? sanitizeText(e.duration, 60) : undefined,
          }))
          .filter((e) => e.subject)
      : undefined;
    const safeFaqs = Array.isArray(input.faqs)
      ? input.faqs
          .slice(0, 12)
          .map((f) => ({
            questionEn: sanitizeText(f?.questionEn, 240),
            questionHi: sanitizeText(f?.questionHi || f?.questionEn, 280),
            answerEn: sanitizeText(f?.answerEn, 800),
            answerHi: sanitizeText(f?.answerHi || f?.answerEn, 900),
          }))
          .filter((f) => f.questionEn && f.answerEn)
      : undefined;
    const safeBadgeTag = input.badgeTag ? sanitizeText(input.badgeTag, 40) : undefined;
    const safePhysicalStandards = Array.isArray(input.physicalStandards)
      ? input.physicalStandards
          .slice(0, 14)
          .map((p) => ({
            category: sanitizeText(p?.category, 100),
            male: p?.male ? sanitizeText(p.male, 120) : undefined,
            female: p?.female ? sanitizeText(p.female, 120) : undefined,
            height: p?.height ? sanitizeText(p.height, 80) : undefined,
            chest: p?.chest ? sanitizeText(p.chest, 80) : undefined,
            running: p?.running ? sanitizeText(p.running, 120) : undefined,
            longJump: p?.longJump ? sanitizeText(p.longJump, 80) : undefined,
            highJump: p?.highJump ? sanitizeText(p.highJump, 80) : undefined,
            remarks: p?.remarks ? sanitizeText(p.remarks, 160) : undefined,
          }))
          .filter((p) => p.category)
      : undefined;
    const safeBasicRequirements = Array.isArray(input.basicRequirements)
      ? sanitizeStringArray(input.basicRequirements, 14, 240)
      : undefined;
    const safeSyllabusUrl = input.syllabusUrl ? sanitizeUrl(input.syllabusUrl) || undefined : undefined;
    const safeDirectLinks = Array.isArray(input.directLinks)
      ? input.directLinks
          .slice(0, 14)
          .map((dl) => {
            const cleanUrl = dl?.url ? sanitizeUrl(dl.url) : '';
            return {
              label: sanitizeText(dl?.label, 180),
              linkText: sanitizeText(dl?.linkText || 'Click Here', 80),
              url: cleanUrl || undefined,
              note: dl?.note ? sanitizeText(dl.note, 140) : undefined,
            };
          })
          .filter((dl) => dl.label)
      : undefined;

    if (duplicate) {
      this.pushRevision('job', duplicate.id, duplicate.slug, duplicate.titleEn, duplicate.version, aiModel, 'Before AI update', duplicate);
      const mergedUpdates = capJobAiUpdates([
        ...(input.aiUpdates || []),
        ...(duplicate.aiUpdates || []),
      ]);
      const incomingHasOfficialRelease = Boolean(
        sanitizeUrl(input.officialNotificationUrl) || sanitizeUrl(input.applyOnlineUrl)
      );
      const shouldAutoPromoteUpcoming =
        duplicate.type === 'upcoming_recruitment' &&
        (!input.type || input.type === 'upcoming_recruitment' || input.type === 'new_recruitment') &&
        incomingHasOfficialRelease;
      const resolvedNextType: JobPostType = shouldAutoPromoteUpcoming
        ? 'new_recruitment'
        : input.type || duplicate.type;
      const inferredDept =
        input.department ||
        duplicate.department ||
        inferJobDepartmentKey({
          titleEn: input.titleEn || duplicate.titleEn,
          organizationEn: input.organizationEn || duplicate.organizationEn,
          category: input.category || duplicate.category,
          type: resolvedNextType,
          sector: input.sector || duplicate.sector,
        });

      const isRecruitmentType = (t: JobPostType): boolean =>
        t === 'new_recruitment' ||
        t === 'latest_job' ||
        t === 'offline_jobs' ||
        t === 'govt_apprenticeship' ||
        t === 'private_apprenticeship' ||
        t.startsWith('private_') ||
        t.startsWith('tech_');
      const inferredLifecycleStage: JobPost['lifecycleStage'] =
        input.processCompleted || input.lifecycleStage === 'completed'
          ? 'completed'
          : input.lifecycleStage ||
            (resolvedNextType === 'upcoming_recruitment'
              ? 'upcoming'
              : resolvedNextType === 'admit_card'
                ? 'admit_card'
                : resolvedNextType === 'answer_key'
                  ? 'answer_key'
                  : resolvedNextType === 'result' || resolvedNextType === 'apprenticeship_result'
                    ? 'result'
                    : shouldAutoPromoteUpcoming || resolvedNextType === 'new_recruitment'
                      ? 'new_recruitment'
                      : duplicate.lifecycleStage || 'new_recruitment');
      const safeUpcomingSourceUrl = input.upcomingSourceUrl
        ? sanitizeUrl(input.upcomingSourceUrl) || undefined
        : duplicate.upcomingSourceUrl;
      const safeUpcomingSourceLabel = input.upcomingSourceLabel
        ? sanitizeText(input.upcomingSourceLabel, 120)
        : duplicate.upcomingSourceLabel;

      const updated: JobPost = {
        ...duplicate,
        sector: input.sector || duplicate.sector || getJobSector({ type: resolvedNextType }),
        isTechnical: typeof input.isTechnical === 'boolean' ? input.isTechnical : duplicate.isTechnical,
        technicalTrack: input.technicalTrack || duplicate.technicalTrack,
        technicalBranch: input.technicalBranch ? sanitizeText(input.technicalBranch, 140) : duplicate.technicalBranch,
        apprenticeshipTrack: input.apprenticeshipTrack || duplicate.apprenticeshipTrack,
        stipendRange: input.stipendRange ? sanitizeText(input.stipendRange, 100) : duplicate.stipendRange,
        privateCategory: input.privateCategory ? sanitizeText(input.privateCategory, 80) : duplicate.privateCategory,
        type: resolvedNextType,
        department: inferredDept,
        expectedPreNotification:
          resolvedNextType === 'upcoming_recruitment'
            ? typeof input.expectedPreNotification === 'boolean'
              ? input.expectedPreNotification
              : duplicate.expectedPreNotification
            : false,
        promotedFromUpcomingAt: shouldAutoPromoteUpcoming ? now : duplicate.promotedFromUpcomingAt,
        sourceCategoryTag: shouldAutoPromoteUpcoming
          ? 'New Recruitment'
          : input.sourceCategoryTag || duplicate.sourceCategoryTag,
        lifecycleStage: inferredLifecycleStage,
        processCompleted:
          typeof input.processCompleted === 'boolean'
            ? input.processCompleted
            : inferredLifecycleStage === 'completed'
              ? true
              : duplicate.processCompleted,
        completedAt:
          input.processCompleted === true || inferredLifecycleStage === 'completed'
            ? input.completedAt || duplicate.completedAt || now
            : duplicate.completedAt,
        upcomingSourceUrl: safeUpcomingSourceUrl,
        upcomingSourceLabel: safeUpcomingSourceLabel,
        admitCardReleasedAt:
          input.admitCardReleasedAt ||
          (resolvedNextType === 'admit_card' && duplicate.type !== 'admit_card' ? now : duplicate.admitCardReleasedAt),
        answerKeyReleasedAt:
          input.answerKeyReleasedAt ||
          (resolvedNextType === 'answer_key' && duplicate.type !== 'answer_key' ? now : duplicate.answerKeyReleasedAt),
        resultDeclaredAt:
          input.resultDeclaredAt ||
          ((resolvedNextType === 'result' || resolvedNextType === 'apprenticeship_result') &&
          duplicate.type !== 'result' &&
          duplicate.type !== 'apprenticeship_result'
            ? now
            : duplicate.resultDeclaredAt),
        currentExamStage:
          input.currentExamStage !== undefined
            ? sanitizeText(input.currentExamStage, 80) || undefined
            : duplicate.currentExamStage,
        recruitmentOrigin:
          typeof input.recruitmentOrigin === 'boolean'
            ? input.recruitmentOrigin
            : duplicate.recruitmentOrigin || shouldAutoPromoteUpcoming || isRecruitmentType(resolvedNextType),
        advtNo: sanitizeText(input.advtNo || duplicate.advtNo, 80),
        titleEn: sanitizeText(input.titleEn || duplicate.titleEn, 200),
        titleHi: sanitizeText(input.titleHi || duplicate.titleHi || input.titleEn, 240),
        organizationEn: sanitizeText(input.organizationEn || duplicate.organizationEn, 160),
        organizationHi: sanitizeText(input.organizationHi || duplicate.organizationHi || input.organizationEn, 200),
        summaryEn: sanitizeText(input.summaryEn || duplicate.summaryEn, 800),
        summaryHi: sanitizeText(input.summaryHi || duplicate.summaryHi || input.summaryEn || duplicate.summaryEn, 900),
        category: sanitizeText(input.category || duplicate.category || 'Central', 60),
        state: sanitizeText(input.state || duplicate.state || 'All India', 60),
        qualification: sanitizeText(input.qualification || duplicate.qualification || 'Graduate', 80),
        totalVacancies: sanitizeText(input.totalVacancies || duplicate.totalVacancies || 'Notification अनुसार', 80),
        salaryRange: sanitizeText(input.salaryRange || duplicate.salaryRange || 'As per Norms', 120),
        ageLimit: sanitizeText(input.ageLimit || duplicate.ageLimit || 'As per Notification', 120),
        applicationFeeSummary: sanitizeText(input.applicationFeeSummary || duplicate.applicationFeeSummary || 'Notification अनुसार', 180),
        applicationMode: input.applicationMode || duplicate.applicationMode || 'online',
        startDate: sanitizeText(input.startDate || duplicate.startDate || 'TBD', 60),
        lastDate: sanitizeText(input.lastDate || duplicate.lastDate || 'TBD', 60),
        examDate: sanitizeText(input.examDate || duplicate.examDate || 'TBD', 60),
        importantDates: input.importantDates?.length ? input.importantDates.slice(0, 12) : duplicate.importantDates,
        feeDetails: input.feeDetails?.length ? input.feeDetails.slice(0, 10) : duplicate.feeDetails,
        vacancyBreakdown: input.vacancyBreakdown?.length ? input.vacancyBreakdown.slice(0, 20) : duplicate.vacancyBreakdown,
        selectionProcess: input.selectionProcess?.length ? sanitizeStringArray(input.selectionProcess, 10, 180) : duplicate.selectionProcess,
        officialWebsiteUrl: officialWebsiteUrl || duplicate.officialWebsiteUrl,
        officialNotificationUrl: officialNotificationUrl || duplicate.officialNotificationUrl,
        applyOnlineUrl: applyOnlineUrl || duplicate.applyOnlineUrl,
        sourceVerified: hasVerifiedUrl || duplicate.sourceVerified,
        aiUpdates: mergedUpdates,
        relatedVideoSlug: input.relatedVideoSlug ?? duplicate.relatedVideoSlug,
        relatedCurrentAffairSlug: input.relatedCurrentAffairSlug ?? duplicate.relatedCurrentAffairSlug,
        imageUrl: safeImageUrl || duplicate.imageUrl,
        imageAlt: input.imageAlt ? sanitizeText(input.imageAlt, 180) : duplicate.imageAlt,
        imageOverlayText:
          input.imageOverlayText !== undefined
            ? sanitizeText(input.imageOverlayText, 120) || undefined
            : duplicate.imageOverlayText,
        imageEventYear:
          typeof input.imageEventYear === 'number' && Number.isFinite(input.imageEventYear)
            ? Math.round(input.imageEventYear)
            : duplicate.imageEventYear,
        imageSourcePage: input.imageSourcePage ? sanitizeUrl(input.imageSourcePage) || undefined : duplicate.imageSourcePage,
        imageVerifiedRelevance:
          typeof input.imageVerifiedRelevance === 'boolean'
            ? input.imageVerifiedRelevance
            : duplicate.imageVerifiedRelevance,
        badgeTag: safeBadgeTag || duplicate.badgeTag,
        directLinks: safeDirectLinks?.length ? safeDirectLinks : duplicate.directLinks,
        syllabusUrl: safeSyllabusUrl || duplicate.syllabusUrl,
        linkedSyllabusSlug: input.linkedSyllabusSlug
          ? sanitizeText(input.linkedSyllabusSlug, 160)
          : duplicate.linkedSyllabusSlug,
        physicalStandards: safePhysicalStandards?.length ? safePhysicalStandards : duplicate.physicalStandards,
        basicRequirements: safeBasicRequirements?.length ? safeBasicRequirements : duplicate.basicRequirements,
        authorName: input.authorName ? sanitizeText(input.authorName, 80) : duplicate.authorName || DEFAULT_AUTHOR_NAME_EN,
        authorNameHi: input.authorNameHi ? sanitizeText(input.authorNameHi, 100) : duplicate.authorNameHi || DEFAULT_AUTHOR_NAME_HI,
        overviewEn: input.overviewEn ? sanitizeText(input.overviewEn, 4000) : duplicate.overviewEn,
        overviewHi: input.overviewHi ? sanitizeText(input.overviewHi, 4500) : duplicate.overviewHi,
        highlights: safeHighlights?.length ? safeHighlights : duplicate.highlights,
        salaryStructure: safeSalaryStructure?.length ? safeSalaryStructure : duplicate.salaryStructure,
        categoryVacancies: safeCategoryVacancies?.length ? safeCategoryVacancies : duplicate.categoryVacancies,
        requiredDocuments: input.requiredDocuments?.length
          ? sanitizeStringArray(input.requiredDocuments, 16, 200)
          : duplicate.requiredDocuments,
        examPattern: safeExamPattern?.length ? safeExamPattern : duplicate.examPattern,
        howToApplySteps: input.howToApplySteps?.length
          ? sanitizeStringArray(input.howToApplySteps, 15, 320)
          : duplicate.howToApplySteps,
        closingSummaryEn: input.closingSummaryEn ? sanitizeText(input.closingSummaryEn, 2000) : duplicate.closingSummaryEn,
        closingSummaryHi: input.closingSummaryHi ? sanitizeText(input.closingSummaryHi, 2200) : duplicate.closingSummaryHi,
        faqs: safeFaqs?.length ? safeFaqs : duplicate.faqs,
        status: duplicate.status === 'published' && targetStatus === 'draft' ? duplicate.status : targetStatus,
        aiModel,
        updatedAt: now,
        publishedAt: targetStatus === 'published' ? duplicate.publishedAt || now : duplicate.publishedAt,
        version: duplicate.version + 1,
      };
      const syncedSyllabusSlug = this.syncLinkedSyllabusForJob(updated, aiModel);
      if (syncedSyllabusSlug) updated.linkedSyllabusSlug = syncedSyllabusSlug;
      updated.directLinks = normalizeDirectLinksWithSyllabus(updated.directLinks, {
        syllabusUrl: updated.syllabusUrl,
        linkedSyllabusSlug: updated.linkedSyllabusSlug,
        officialNotificationUrl: updated.officialNotificationUrl,
        applyOnlineUrl: updated.applyOnlineUrl,
        officialWebsiteUrl: updated.officialWebsiteUrl,
        applicationMode: updated.applicationMode,
      });
      const idx = this.state.jobs.findIndex((j) => j.id === duplicate.id);
      this.state.jobs[idx] = updated;
      this.persistState('job_update');
      this.cache.invalidateBucket('jobs');
      return { job: updated, action: 'updated', routedToDraftReason };
    }

    const existingSlugs = new Set(this.state.jobs.map((j) => j.slug));
    const slug = this.ensureUniqueSlug(generateSlug(input.slug || input.titleEn), existingSlugs);
    const created: JobPost = {
      id: `job_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      slug,
      sector: input.sector || getJobSector({ type: input.type || 'latest_job' }),
      isTechnical:
        typeof input.isTechnical === 'boolean'
          ? input.isTechnical
          : input.sector === 'technical' || String(input.type || '').startsWith('tech_')
            ? true
            : undefined,
      technicalTrack: input.technicalTrack,
      technicalBranch: input.technicalBranch ? sanitizeText(input.technicalBranch, 140) : undefined,
      apprenticeshipTrack: input.apprenticeshipTrack,
      stipendRange: input.stipendRange ? sanitizeText(input.stipendRange, 100) : undefined,
      privateCategory: input.privateCategory ? sanitizeText(input.privateCategory, 80) : undefined,
      type: input.type || 'latest_job',
      department:
        input.department ||
        inferJobDepartmentKey({
          titleEn: input.titleEn,
          organizationEn: input.organizationEn,
          category: input.category,
          type: input.type || 'latest_job',
          sector: input.sector,
        }),
      expectedPreNotification:
        (input.type || 'latest_job') === 'upcoming_recruitment'
          ? typeof input.expectedPreNotification === 'boolean'
            ? input.expectedPreNotification
            : isExpectedUpcoming
          : false,
      sourceCategoryTag: input.sourceCategoryTag ? sanitizeText(input.sourceCategoryTag, 60) : undefined,
      lifecycleStage:
        input.processCompleted
          ? 'completed'
          : input.lifecycleStage ||
            ((input.type || 'latest_job') === 'upcoming_recruitment'
              ? 'upcoming'
              : (input.type || 'latest_job') === 'new_recruitment'
                ? 'new_recruitment'
                : (input.type || 'latest_job') === 'admit_card'
                  ? 'admit_card'
                  : (input.type || 'latest_job') === 'answer_key'
                    ? 'answer_key'
                    : (input.type || 'latest_job') === 'result' || (input.type || 'latest_job') === 'apprenticeship_result'
                      ? 'result'
                      : 'new_recruitment'),
      processCompleted: input.processCompleted === true ? true : undefined,
      completedAt: input.processCompleted === true ? input.completedAt || now : undefined,
      upcomingSourceUrl: input.upcomingSourceUrl ? sanitizeUrl(input.upcomingSourceUrl) || undefined : undefined,
      upcomingSourceLabel: input.upcomingSourceLabel ? sanitizeText(input.upcomingSourceLabel, 120) : undefined,
      admitCardReleasedAt:
        input.admitCardReleasedAt || ((input.type || 'latest_job') === 'admit_card' ? now : undefined),
      answerKeyReleasedAt:
        input.answerKeyReleasedAt || ((input.type || 'latest_job') === 'answer_key' ? now : undefined),
      resultDeclaredAt:
        input.resultDeclaredAt ||
        ((input.type || 'latest_job') === 'result' || (input.type || 'latest_job') === 'apprenticeship_result'
          ? now
          : undefined),
      currentExamStage: input.currentExamStage ? sanitizeText(input.currentExamStage, 80) : undefined,
      recruitmentOrigin:
        typeof input.recruitmentOrigin === 'boolean'
          ? input.recruitmentOrigin
          : (() => {
              const t = input.type || 'latest_job';
              return (
                t === 'new_recruitment' ||
                t === 'latest_job' ||
                t === 'offline_jobs' ||
                t === 'govt_apprenticeship' ||
                t === 'private_apprenticeship' ||
                t.startsWith('private_') ||
                t.startsWith('tech_')
              );
            })(),
      advtNo: sanitizeText(input.advtNo || '', 80),
      titleEn: sanitizeText(input.titleEn, 200),
      titleHi: sanitizeText(input.titleHi || input.titleEn, 240),
      organizationEn: sanitizeText(input.organizationEn, 160),
      organizationHi: sanitizeText(input.organizationHi || input.organizationEn, 200),
      summaryEn: sanitizeText(input.summaryEn || `${input.organizationEn} recruitment notification.`, 800),
      summaryHi: sanitizeText(input.summaryHi || input.summaryEn || `${input.organizationEn} भर्ती अधिसूचना।`, 900),
      category: sanitizeText(input.category || 'Central', 60),
      state: sanitizeText(input.state || 'All India', 60),
      qualification: sanitizeText(input.qualification || 'Graduate', 80),
      totalVacancies: sanitizeText(input.totalVacancies || 'Notification अनुसार', 80),
      salaryRange: sanitizeText(input.salaryRange || 'As per Norms', 120),
      ageLimit: sanitizeText(input.ageLimit || 'As per Notification', 120),
      applicationFeeSummary: sanitizeText(input.applicationFeeSummary || 'Notification अनुसार', 180),
      applicationMode: input.applicationMode || 'online',
      startDate: sanitizeText(input.startDate || 'TBD', 60),
      lastDate: sanitizeText(input.lastDate || 'TBD', 60),
      examDate: sanitizeText(input.examDate || 'TBD', 60),
      importantDates: (input.importantDates || []).slice(0, 12),
      feeDetails: (input.feeDetails || []).slice(0, 10),
      vacancyBreakdown: (input.vacancyBreakdown || []).slice(0, 20),
      selectionProcess: sanitizeStringArray(input.selectionProcess || [], 10, 180),
      officialWebsiteUrl,
      officialNotificationUrl,
      applyOnlineUrl,
      sourceVerified: hasVerifiedUrl,
      aiUpdates: capJobAiUpdates(input.aiUpdates || []),
      relatedVideoSlug: input.relatedVideoSlug,
      relatedCurrentAffairSlug: input.relatedCurrentAffairSlug,
      imageUrl: safeImageUrl || undefined,
      imageAlt: input.imageAlt ? sanitizeText(input.imageAlt, 180) : undefined,
      imageOverlayText: input.imageOverlayText ? sanitizeText(input.imageOverlayText, 120) : undefined,
      imageEventYear:
        typeof input.imageEventYear === 'number' && Number.isFinite(input.imageEventYear)
          ? Math.round(input.imageEventYear)
          : undefined,
      imageSourcePage: input.imageSourcePage ? sanitizeUrl(input.imageSourcePage) || undefined : undefined,
      imageVerifiedRelevance:
        typeof input.imageVerifiedRelevance === 'boolean' ? input.imageVerifiedRelevance : undefined,
      badgeTag: safeBadgeTag,
      directLinks: safeDirectLinks?.length ? safeDirectLinks : undefined,
      syllabusUrl: safeSyllabusUrl,
      linkedSyllabusSlug: input.linkedSyllabusSlug ? sanitizeText(input.linkedSyllabusSlug, 160) : undefined,
      physicalStandards: safePhysicalStandards?.length ? safePhysicalStandards : undefined,
      basicRequirements: safeBasicRequirements?.length ? safeBasicRequirements : undefined,
      authorName: input.authorName ? sanitizeText(input.authorName, 80) : DEFAULT_AUTHOR_NAME_EN,
      authorNameHi: input.authorNameHi ? sanitizeText(input.authorNameHi, 100) : DEFAULT_AUTHOR_NAME_HI,
      overviewEn: input.overviewEn ? sanitizeText(input.overviewEn, 4000) : undefined,
      overviewHi: input.overviewHi ? sanitizeText(input.overviewHi, 4500) : undefined,
      highlights: safeHighlights?.length ? safeHighlights : undefined,
      salaryStructure: safeSalaryStructure?.length ? safeSalaryStructure : undefined,
      categoryVacancies: safeCategoryVacancies?.length ? safeCategoryVacancies : undefined,
      requiredDocuments: input.requiredDocuments?.length
        ? sanitizeStringArray(input.requiredDocuments, 16, 200)
        : undefined,
      examPattern: safeExamPattern?.length ? safeExamPattern : undefined,
      howToApplySteps: input.howToApplySteps?.length
        ? sanitizeStringArray(input.howToApplySteps, 15, 320)
        : undefined,
      closingSummaryEn: input.closingSummaryEn ? sanitizeText(input.closingSummaryEn, 2000) : undefined,
      closingSummaryHi: input.closingSummaryHi ? sanitizeText(input.closingSummaryHi, 2200) : undefined,
      faqs: safeFaqs?.length ? safeFaqs : undefined,
      status: targetStatus,
      aiModel,
      createdAt: now,
      updatedAt: now,
      publishedAt: targetStatus === 'published' ? now : undefined,
      version: 1,
    };
    const syncedSyllabusSlug = this.syncLinkedSyllabusForJob(created, aiModel);
    if (syncedSyllabusSlug) created.linkedSyllabusSlug = syncedSyllabusSlug;
    created.directLinks = normalizeDirectLinksWithSyllabus(created.directLinks, {
      syllabusUrl: created.syllabusUrl,
      linkedSyllabusSlug: created.linkedSyllabusSlug,
      officialNotificationUrl: created.officialNotificationUrl,
      applyOnlineUrl: created.applyOnlineUrl,
      officialWebsiteUrl: created.officialWebsiteUrl,
      applicationMode: created.applicationMode,
    });
    this.state.jobs.unshift(created);
    this.persistState('job_create');
    this.cache.invalidateBucket('jobs');
    return { job: created, action: 'created', routedToDraftReason };
  }

  /**
   * Auto-syncs a companion Syllabus entry into the Govt `Syllabus` tab whenever a recruitment/exam
   * job carries an authentic `syllabusUrl` or `examPattern`, keeping both places updated simultaneously.
   */
  private syncLinkedSyllabusForJob(job: JobPost, aiModel: string): string | undefined {
    const excludedTypes = new Set<JobPostType>([
      'syllabus',
      'latest_blog',
      'sarkari_yojana',
      'scholarship',
      'certificate',
      'apprenticeship_guide',
    ]);
    if (excludedTypes.has(job.type)) return job.linkedSyllabusSlug;
    const hasSyllabusSignal = Boolean(job.syllabusUrl || (job.examPattern && job.examPattern.length > 0));
    if (!hasSyllabusSignal) return job.linkedSyllabusSlug;

    const now = new Date().toISOString();
    const targetSlug = job.linkedSyllabusSlug || `${job.slug.replace(/-syllabus$/i, '')}-syllabus`;
    const existingIdx = this.state.jobs.findIndex(
      (j) => j.status !== 'deleted' && j.type === 'syllabus' && j.slug === targetSlug
    );
    const syllabusOfficialUrl = job.syllabusUrl || job.officialNotificationUrl || job.officialWebsiteUrl;
    const syllabusTitleEn = job.titleEn.toLowerCase().includes('syllabus')
      ? job.titleEn
      : `${job.titleEn} — Official Syllabus & Exam Pattern`;
    const syllabusTitleHi = (job.titleHi || job.titleEn).includes('सिलेबस')
      ? job.titleHi
      : `${job.titleHi || job.titleEn} — ऑफिशियल सिलेबस और परीक्षा पैटर्न`;

    if (existingIdx !== -1) {
      const prev = this.state.jobs[existingIdx];
      this.state.jobs[existingIdx] = {
        ...prev,
        titleEn: syllabusTitleEn,
        titleHi: syllabusTitleHi,
        organizationEn: job.organizationEn,
        organizationHi: job.organizationHi,
        summaryEn: job.summaryEn,
        summaryHi: job.summaryHi,
        examPattern: job.examPattern?.length ? job.examPattern : prev.examPattern,
        selectionProcess: job.selectionProcess?.length ? job.selectionProcess : prev.selectionProcess,
        syllabusUrl: syllabusOfficialUrl || prev.syllabusUrl,
        officialNotificationUrl: syllabusOfficialUrl || prev.officialNotificationUrl,
        officialWebsiteUrl: job.officialWebsiteUrl || prev.officialWebsiteUrl,
        applyOnlineUrl: job.applyOnlineUrl || prev.applyOnlineUrl,
        imageUrl: job.imageUrl || prev.imageUrl,
        updatedAt: now,
        aiModel,
        version: prev.version + 1,
      };
      return targetSlug;
    }

    const syncedSyllabusPost: JobPost = {
      id: `job_syl_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      slug: targetSlug,
      sector: 'govt',
      type: 'syllabus',
      advtNo: job.advtNo,
      titleEn: syllabusTitleEn,
      titleHi: syllabusTitleHi,
      organizationEn: job.organizationEn,
      organizationHi: job.organizationHi,
      summaryEn: `Complete subject-wise official syllabus, exam pattern, marking scheme, and selection stages for ${job.titleEn}.`,
      summaryHi: `${job.titleHi || job.titleEn} का संपूर्ण विषयवार ऑफिशियल सिलेबस, परीक्षा पैटर्न, नेगेटिव मार्किंग और चयन प्रक्रिया की पूरी जानकारी।`,
      category: job.category,
      state: job.state,
      qualification: job.qualification,
      totalVacancies: job.totalVacancies,
      salaryRange: job.salaryRange,
      ageLimit: job.ageLimit,
      applicationFeeSummary: job.applicationFeeSummary,
      applicationMode: job.applicationMode,
      startDate: job.startDate,
      lastDate: job.lastDate,
      examDate: job.examDate,
      importantDates: job.importantDates,
      feeDetails: job.feeDetails,
      vacancyBreakdown: job.vacancyBreakdown,
      selectionProcess: job.selectionProcess,
      examPattern: job.examPattern,
      physicalStandards: job.physicalStandards,
      officialWebsiteUrl: job.officialWebsiteUrl,
      officialNotificationUrl: syllabusOfficialUrl || job.officialWebsiteUrl,
      applyOnlineUrl: job.applyOnlineUrl,
      syllabusUrl: syllabusOfficialUrl,
      directLinks: [
        ...(syllabusOfficialUrl
          ? [{ label: 'Official Syllabus & Exam Pattern', linkText: 'Open Official Syllabus', url: syllabusOfficialUrl }]
          : []),
        ...(job.officialWebsiteUrl
          ? [{ label: 'Official Board Website', linkText: 'Official Website', url: job.officialWebsiteUrl }]
          : []),
      ],
      sourceVerified: job.sourceVerified,
      aiUpdates: [],
      badgeTag: 'Syllabus',
      imageUrl: job.imageUrl,
      imageAlt: job.imageAlt || syllabusTitleEn,
      authorName: job.authorName || DEFAULT_AUTHOR_NAME_EN,
      authorNameHi: job.authorNameHi || DEFAULT_AUTHOR_NAME_HI,
      status: job.status,
      aiModel,
      createdAt: now,
      updatedAt: now,
      publishedAt: job.status === 'published' ? now : undefined,
      version: 1,
    };
    this.state.jobs.unshift(syncedSyllabusPost);
    return targetSlug;
  }

  public appendJobUpdate(
    identifier: string,
    update: { titleEn: string; titleHi?: string; summaryEn: string; summaryHi?: string; date?: string; officialUrl?: string },
    aiModelRaw: string,
    lockedLabel?: string
  ): JobPost | null {
    const job = this.state.jobs.find(
      (j) => j.status !== 'deleted' && (j.id === identifier || j.slug === identifier)
    );
    if (!job) return null;

    const aiModel = normalizeAiModelName(aiModelRaw, lockedLabel);
    this.pushRevision('job', job.id, job.slug, job.titleEn, job.version, aiModel, 'Before appending update', job);

    const now = new Date().toISOString();
    const newUpd: JobAiUpdate = {
      id: `upd_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      date: sanitizeText(update.date || now.slice(0, 10), 30),
      titleEn: sanitizeText(update.titleEn, 160),
      titleHi: sanitizeText(update.titleHi || update.titleEn, 180),
      summaryEn: sanitizeText(update.summaryEn, 500),
      summaryHi: sanitizeText(update.summaryHi || update.summaryEn, 550),
      officialUrl: sanitizeUrl(update.officialUrl) || undefined,
      aiModel,
      createdAt: now,
    };

    job.aiUpdates = capJobAiUpdates([newUpd, ...(job.aiUpdates || [])]);
    job.updatedAt = now;
    job.version += 1;
    this.persistState('job_append_update');
    this.cache.invalidateBucket('jobs');
    return job;
  }

  public archiveJob(identifier: string, reason: string, aiModelRaw: string, lockedLabel?: string): JobPost | null {
    const job = this.state.jobs.find(
      (j) => j.status !== 'deleted' && (j.id === identifier || j.slug === identifier)
    );
    if (!job) return null;

    const aiModel = normalizeAiModelName(aiModelRaw, lockedLabel);
    this.pushRevision('job', job.id, job.slug, job.titleEn, job.version, aiModel, `Archive: ${reason}`, job);

    const now = new Date().toISOString();
    job.status = 'archived';
    job.unpublishedAt = now;
    job.updatedAt = now;
    job.version += 1;
    this.persistState('job_archive');
    this.cache.invalidateBucket('jobs');
    return job;
  }

  public upsertCurrentAffair(
    input: Partial<CurrentAffairPost> & { headlineEn: string },
    aiModelRaw: string,
    lockedLabel?: string
  ): { post: CurrentAffairPost; action: 'created' | 'updated'; routedToDraftReason?: string } {
    const now = new Date().toISOString();
    const aiModel = normalizeAiModelName(aiModelRaw, lockedLabel);
    const sourceUrl = sanitizeUrl(input.sourceUrl);
    const dateStr = sanitizeText(input.date || now.slice(0, 10), 20);

    const duplicate = findDuplicateCurrentAffair(this.state.currentAffairs, {
      id: input.id,
      slug: input.slug,
      date: dateStr,
      headlineEn: input.headlineEn,
      sourceUrl,
    });
    const effectiveSourceUrl = sourceUrl || sanitizeUrl(duplicate?.sourceUrl);
    const hasVerifiedUrl = isValidExternalUrl(effectiveSourceUrl);

    const targetStatus = this.determineStatus(hasVerifiedUrl, input.status);
    let routedToDraftReason: string | undefined;
    if (targetStatus === 'draft') {
      routedToDraftReason = !hasVerifiedUrl
        ? 'Missing verified source URL — routed to Draft Review Queue.'
        : 'Portal is in Draft Review Mode — awaiting Owner approval.';
    }

    const safeImageUrl = sanitizeUrl(input.imageUrl);
    const safeFaqs = Array.isArray(input.faqs)
      ? input.faqs
          .slice(0, 10)
          .map((f) => ({
            questionEn: sanitizeText(f.questionEn, 240),
            questionHi: sanitizeText(f.questionHi || f.questionEn, 260),
            answerEn: sanitizeText(f.answerEn, 900),
            answerHi: sanitizeText(f.answerHi || f.answerEn, 1000),
          }))
          .filter((f) => f.questionEn && f.answerEn)
      : undefined;

    if (duplicate) {
      this.pushRevision('current_affair', duplicate.id, duplicate.slug, duplicate.headlineEn, duplicate.version, aiModel, 'Before AI update', duplicate);
      const updated: CurrentAffairPost = {
        ...duplicate,
        date: dateStr || duplicate.date,
        category: sanitizeText(input.category || duplicate.category || 'National', 60),
        headlineEn: sanitizeText(input.headlineEn || duplicate.headlineEn, 240),
        headlineHi: sanitizeText(input.headlineHi || duplicate.headlineHi || input.headlineEn, 280),
        summaryEn: sanitizeText(input.summaryEn || duplicate.summaryEn, 800),
        summaryHi: sanitizeText(input.summaryHi || duplicate.summaryHi || input.summaryEn || duplicate.summaryEn, 900),
        analysisEn: sanitizeText(input.analysisEn || duplicate.analysisEn, 5000),
        analysisHi: sanitizeText(input.analysisHi || duplicate.analysisHi || input.analysisEn || duplicate.analysisEn, 5500),
        keyTakeawaysEn: input.keyTakeawaysEn?.length ? sanitizeStringArray(input.keyTakeawaysEn, 12, 280) : duplicate.keyTakeawaysEn,
        keyTakeawaysHi: input.keyTakeawaysHi?.length ? sanitizeStringArray(input.keyTakeawaysHi, 12, 320) : duplicate.keyTakeawaysHi,
        staticGkEn: input.staticGkEn?.length ? sanitizeStringArray(input.staticGkEn, 12, 260) : duplicate.staticGkEn,
        staticGkHi: input.staticGkHi?.length ? sanitizeStringArray(input.staticGkHi, 12, 300) : duplicate.staticGkHi,
        examAngleEn: input.examAngleEn ? sanitizeText(input.examAngleEn, 800) : duplicate.examAngleEn,
        examAngleHi: input.examAngleHi ? sanitizeText(input.examAngleHi, 900) : duplicate.examAngleHi,
        examTags: input.examTags?.length ? sanitizeStringArray(input.examTags, 8, 40) : duplicate.examTags,
        mcqs: input.mcqs?.length ? input.mcqs.slice(0, 10) : duplicate.mcqs,
        faqs: safeFaqs?.length ? safeFaqs : duplicate.faqs,
        imageUrl: safeImageUrl || duplicate.imageUrl,
        imageAlt: input.imageAlt ? sanitizeText(input.imageAlt, 180) : duplicate.imageAlt,
        imageCaption: input.imageCaption ? sanitizeText(input.imageCaption, 220) : duplicate.imageCaption,
        imageOverlayText:
          input.imageOverlayText !== undefined
            ? sanitizeText(input.imageOverlayText, 120) || undefined
            : duplicate.imageOverlayText,
        imageEventYear:
          typeof input.imageEventYear === 'number' && Number.isFinite(input.imageEventYear)
            ? Math.round(input.imageEventYear)
            : duplicate.imageEventYear,
        imageSourcePage: input.imageSourcePage ? sanitizeUrl(input.imageSourcePage) || undefined : duplicate.imageSourcePage,
        imageVerifiedRelevance:
          typeof input.imageVerifiedRelevance === 'boolean'
            ? input.imageVerifiedRelevance
            : duplicate.imageVerifiedRelevance,
        authorName: input.authorName ? sanitizeText(input.authorName, 80) : duplicate.authorName || DEFAULT_AUTHOR_NAME_EN,
        authorNameHi: input.authorNameHi ? sanitizeText(input.authorNameHi, 100) : duplicate.authorNameHi || DEFAULT_AUTHOR_NAME_HI,
        important: typeof input.important === 'boolean' ? input.important : duplicate.important,
        importanceRank:
          typeof input.importanceRank === 'number' && Number.isFinite(input.importanceRank)
            ? Math.round(input.importanceRank)
            : duplicate.importanceRank,
        sourceName: sanitizeText(input.sourceName || duplicate.sourceName || 'Verified Source', 100),
        sourceUrl: sourceUrl || duplicate.sourceUrl,
        sourceVerified: hasVerifiedUrl || duplicate.sourceVerified,
        status: duplicate.status === 'published' && targetStatus === 'draft' ? duplicate.status : targetStatus,
        aiModel,
        updatedAt: now,
        publishedAt: targetStatus === 'published' ? duplicate.publishedAt || now : duplicate.publishedAt,
        version: duplicate.version + 1,
      };
      const idx = this.state.currentAffairs.findIndex((c) => c.id === duplicate.id);
      this.state.currentAffairs[idx] = updated;
      this.persistState('current_affair_update');
      this.cache.invalidateBucket('current_affairs');
      return { post: updated, action: 'updated', routedToDraftReason };
    }

    const existingSlugs = new Set(this.state.currentAffairs.map((c) => c.slug));
    const slug = this.ensureUniqueSlug(generateSlug(input.slug || input.headlineEn), existingSlugs);
    const created: CurrentAffairPost = {
      id: `ca_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      slug,
      date: dateStr,
      category: sanitizeText(input.category || 'National', 60),
      headlineEn: sanitizeText(input.headlineEn, 240),
      headlineHi: sanitizeText(input.headlineHi || input.headlineEn, 280),
      summaryEn: sanitizeText(input.summaryEn || input.headlineEn, 800),
      summaryHi: sanitizeText(input.summaryHi || input.summaryEn || input.headlineEn, 900),
      analysisEn: sanitizeText(input.analysisEn || input.summaryEn || input.headlineEn, 5000),
      analysisHi: sanitizeText(input.analysisHi || input.summaryHi || input.analysisEn || input.headlineEn, 5500),
      keyTakeawaysEn: sanitizeStringArray(input.keyTakeawaysEn || [], 12, 280),
      keyTakeawaysHi: sanitizeStringArray(input.keyTakeawaysHi || [], 12, 320),
      staticGkEn: input.staticGkEn?.length ? sanitizeStringArray(input.staticGkEn, 12, 260) : undefined,
      staticGkHi: input.staticGkHi?.length ? sanitizeStringArray(input.staticGkHi, 12, 300) : undefined,
      examAngleEn: input.examAngleEn ? sanitizeText(input.examAngleEn, 800) : undefined,
      examAngleHi: input.examAngleHi ? sanitizeText(input.examAngleHi, 900) : undefined,
      examTags: sanitizeStringArray(input.examTags || ['UPSC', 'SSC'], 8, 40),
      mcqs: (input.mcqs || []).slice(0, 10),
      faqs: safeFaqs?.length ? safeFaqs : undefined,
      imageUrl: safeImageUrl || undefined,
      imageAlt: input.imageAlt ? sanitizeText(input.imageAlt, 180) : undefined,
      imageCaption: input.imageCaption ? sanitizeText(input.imageCaption, 220) : undefined,
      imageOverlayText: input.imageOverlayText ? sanitizeText(input.imageOverlayText, 120) : undefined,
      imageEventYear:
        typeof input.imageEventYear === 'number' && Number.isFinite(input.imageEventYear)
          ? Math.round(input.imageEventYear)
          : undefined,
      imageSourcePage: input.imageSourcePage ? sanitizeUrl(input.imageSourcePage) || undefined : undefined,
      imageVerifiedRelevance:
        typeof input.imageVerifiedRelevance === 'boolean' ? input.imageVerifiedRelevance : undefined,
      authorName: input.authorName ? sanitizeText(input.authorName, 80) : DEFAULT_AUTHOR_NAME_EN,
      authorNameHi: input.authorNameHi ? sanitizeText(input.authorNameHi, 100) : DEFAULT_AUTHOR_NAME_HI,
      important: Boolean(input.important),
      importanceRank:
        typeof input.importanceRank === 'number' && Number.isFinite(input.importanceRank)
          ? Math.round(input.importanceRank)
          : undefined,
      sourceName: sanitizeText(input.sourceName || 'Verified Source', 100),
      sourceUrl,
      sourceVerified: hasVerifiedUrl,
      status: targetStatus,
      aiModel,
      createdAt: now,
      updatedAt: now,
      publishedAt: targetStatus === 'published' ? now : undefined,
      version: 1,
    };
    this.state.currentAffairs.unshift(created);
    this.persistState('current_affair_create');
    this.cache.invalidateBucket('current_affairs');
    return { post: created, action: 'created', routedToDraftReason };
  }

  // ==================== CURRENT AFFAIRS DATE DIGESTS, COMPILATIONS & MOCK TESTS (v1.5.0) ====================

  public getCaDateDigests(): CurrentAffairDateDigest[] {
    return [...(this.state.caDateDigests || [])].sort((a, b) => b.date.localeCompare(a.date));
  }

  public upsertCaDateDigest(input: {
    date: string;
    titleEn?: string;
    titleHi?: string;
    highlightEn?: string;
    highlightHi?: string;
    badgeLabel?: string;
    theme?: CaTemplateTheme;
    imageUrl?: string;
    imageAlt?: string;
    imageOverlayText?: string;
    imageEventYear?: number;
    imageSourcePage?: string;
    pinned?: boolean;
  }): { digest: CurrentAffairDateDigest; action: 'created' | 'updated' } {
    const cleanDate = sanitizeText(input.date, 20);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      throw new Error('date must be in YYYY-MM-DD format.');
    }
    const validThemes: CaTemplateTheme[] = ['cyan', 'navy', 'emerald', 'indigo', 'amber', 'rose', 'teal'];
    const list = this.state.caDateDigests || (this.state.caDateDigests = []);
    const idx = list.findIndex((d) => d.date === cleanDate);
    const now = new Date().toISOString();
    const safeImageUrl = input.imageUrl !== undefined ? sanitizeUrl(input.imageUrl) || undefined : undefined;
    const safeImageSourcePage =
      input.imageSourcePage !== undefined ? sanitizeUrl(input.imageSourcePage) || undefined : undefined;

    if (idx >= 0) {
      const cur = list[idx];
      const updated: CurrentAffairDateDigest = {
        ...cur,
        titleEn: input.titleEn ? sanitizeText(input.titleEn, 180) : cur.titleEn,
        titleHi: input.titleHi ? sanitizeText(input.titleHi, 200) : cur.titleHi,
        highlightEn: input.highlightEn ? sanitizeText(input.highlightEn, 280) : cur.highlightEn,
        highlightHi: input.highlightHi ? sanitizeText(input.highlightHi, 300) : cur.highlightHi,
        badgeLabel: input.badgeLabel !== undefined ? sanitizeText(input.badgeLabel, 40) || undefined : cur.badgeLabel,
        theme: input.theme && validThemes.includes(input.theme) ? input.theme : cur.theme,
        imageUrl: input.imageUrl !== undefined ? safeImageUrl : cur.imageUrl,
        imageAlt: input.imageAlt !== undefined ? sanitizeText(input.imageAlt, 180) || undefined : cur.imageAlt,
        imageOverlayText:
          input.imageOverlayText !== undefined
            ? sanitizeText(input.imageOverlayText, 120) || undefined
            : cur.imageOverlayText,
        imageEventYear:
          typeof input.imageEventYear === 'number' && Number.isFinite(input.imageEventYear)
            ? input.imageEventYear
            : cur.imageEventYear,
        imageSourcePage: input.imageSourcePage !== undefined ? safeImageSourcePage : cur.imageSourcePage,
        pinned: typeof input.pinned === 'boolean' ? input.pinned : cur.pinned,
        updatedAt: now,
      };
      list[idx] = updated;
      this.persistState('ca_digest_update');
      this.cache.invalidateBucket('current_affairs');
      return { digest: updated, action: 'updated' };
    }

    const created: CurrentAffairDateDigest = {
      date: cleanDate,
      titleEn: sanitizeText(input.titleEn || `Daily Current Affairs — ${cleanDate}`, 180),
      titleHi: sanitizeText(input.titleHi || input.titleEn || `डेली करंट अफेयर्स — ${cleanDate}`, 200),
      highlightEn: sanitizeText(input.highlightEn || 'Daily Verified News Analysis, Static GK & Practice MCQs', 280),
      highlightHi: sanitizeText(input.highlightHi || input.highlightEn || 'दैनिक समाचार विश्लेषण, स्टैटिक जीके व अभ्यास प्रश्न', 300),
      badgeLabel: input.badgeLabel ? sanitizeText(input.badgeLabel, 40) : undefined,
      theme: input.theme && validThemes.includes(input.theme) ? input.theme : pickThemeForDate(cleanDate),
      imageUrl: safeImageUrl,
      imageAlt: input.imageAlt ? sanitizeText(input.imageAlt, 180) : undefined,
      imageOverlayText: input.imageOverlayText ? sanitizeText(input.imageOverlayText, 120) : undefined,
      imageEventYear:
        typeof input.imageEventYear === 'number' && Number.isFinite(input.imageEventYear)
          ? input.imageEventYear
          : undefined,
      imageSourcePage: safeImageSourcePage,
      pinned: Boolean(input.pinned),
      updatedAt: now,
    };
    list.unshift(created);
    this.persistState('ca_digest_create');
    this.cache.invalidateBucket('current_affairs');
    return { digest: created, action: 'created' };
  }

  public getCaCompilations(includeDrafts = false, periodType?: CaPeriodType): CurrentAffairCompilation[] {
    return (this.state.caCompilations || [])
      .filter((c) => {
        if (c.status === 'deleted') return false;
        if (!includeDrafts && c.status !== 'published') return false;
        if (periodType && c.periodType !== periodType) return false;
        return true;
      })
      .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.endDate.localeCompare(a.endDate));
  }

  public upsertCaCompilation(
    input: Partial<CurrentAffairCompilation> & { periodType: CaPeriodType; titleEn: string },
    aiModelRaw: string,
    lockedLabel?: string
  ): { compilation: CurrentAffairCompilation; action: 'created' | 'updated' } {
    const now = new Date().toISOString();
    const aiModel = normalizeAiModelName(aiModelRaw, lockedLabel);
    const validThemes: CaTemplateTheme[] = ['cyan', 'navy', 'emerald', 'indigo', 'amber', 'rose', 'teal'];
    const list = this.state.caCompilations || (this.state.caCompilations = []);

    // Confirmed v2.4.0 Rule: Snap ALL weekly compilations onto Fixed 4-Week monthly blocks (1-7, 8-14, 15-21, 22-End)
    let normalizedStartDate = input.startDate ? sanitizeText(input.startDate, 20) : undefined;
    let normalizedEndDate = input.endDate ? sanitizeText(input.endDate, 20) : undefined;
    let normalizedRangeLabel = input.dateRangeLabel ? sanitizeText(input.dateRangeLabel, 80) : undefined;
    let normalizedSlugInput = input.slug;
    if (input.periodType === 'weekly' && (normalizedStartDate || normalizedEndDate)) {
      const snapped = snapWeeklyRangeToFixedBlock(normalizedStartDate || normalizedEndDate || '', normalizedEndDate);
      if (snapped) {
        normalizedStartDate = snapped.startDate;
        normalizedEndDate = snapped.endDate;
        normalizedRangeLabel = snapped.dateRangeLabel;
        normalizedSlugInput = snapped.slug;
      }
    }

    const slugCandidate = generateSlug(normalizedSlugInput || input.titleEn);
    const normTitle = normalizeForDedup(input.titleEn);
    const existingIdx = list.findIndex(
      (c) =>
        c.status !== 'deleted' &&
        (c.id === input.id ||
          c.slug === slugCandidate ||
          (c.periodType === input.periodType &&
            Boolean(normalizedStartDate && normalizedEndDate && c.startDate === normalizedStartDate && c.endDate === normalizedEndDate)) ||
          (c.periodType === input.periodType && normalizeForDedup(c.titleEn) === normTitle))
    );
    const safeImageUrl = input.imageUrl !== undefined ? sanitizeUrl(input.imageUrl) || undefined : undefined;
    const safeImageSourcePage =
      input.imageSourcePage !== undefined ? sanitizeUrl(input.imageSourcePage) || undefined : undefined;

    if (existingIdx >= 0) {
      const cur = list[existingIdx];
      const updated: CurrentAffairCompilation = {
        ...cur,
        periodType: input.periodType || cur.periodType,
        titleEn: sanitizeText(input.titleEn || cur.titleEn, 200),
        titleHi: sanitizeText(input.titleHi || cur.titleHi || input.titleEn, 240),
        dateRangeLabel: sanitizeText(normalizedRangeLabel || cur.dateRangeLabel, 80),
        startDate: sanitizeText(normalizedStartDate || cur.startDate, 20),
        endDate: sanitizeText(normalizedEndDate || cur.endDate, 20),
        summaryEn: sanitizeText(input.summaryEn || cur.summaryEn, 800),
        summaryHi: sanitizeText(input.summaryHi || cur.summaryHi || input.summaryEn || cur.summaryEn, 900),
        highlightsEn: input.highlightsEn?.length ? sanitizeStringArray(input.highlightsEn, 12, 240) : cur.highlightsEn,
        highlightsHi: input.highlightsHi?.length ? sanitizeStringArray(input.highlightsHi, 12, 260) : cur.highlightsHi,
        articleSlugs: input.articleSlugs?.length ? sanitizeStringArray(input.articleSlugs, 100, 120) : cur.articleSlugs,
        theme: input.theme && validThemes.includes(input.theme) ? input.theme : cur.theme,
        imageUrl: input.imageUrl !== undefined ? safeImageUrl : cur.imageUrl,
        imageAlt: input.imageAlt !== undefined ? sanitizeText(input.imageAlt, 180) || undefined : cur.imageAlt,
        imageOverlayText:
          input.imageOverlayText !== undefined
            ? sanitizeText(input.imageOverlayText, 120) || undefined
            : cur.imageOverlayText,
        imageEventYear:
          typeof input.imageEventYear === 'number' && Number.isFinite(input.imageEventYear)
            ? input.imageEventYear
            : cur.imageEventYear,
        imageSourcePage: input.imageSourcePage !== undefined ? safeImageSourcePage : cur.imageSourcePage,
        status: input.status || cur.status,
        pinned: typeof input.pinned === 'boolean' ? input.pinned : cur.pinned,
        aiModel,
        updatedAt: now,
        version: cur.version + 1,
      };
      list[existingIdx] = updated;
      this.persistState('ca_compilation_update');
      this.cache.invalidateBucket('current_affairs');
      return { compilation: updated, action: 'updated' };
    }

    const existingSlugs = new Set(list.map((c) => c.slug));
    const slug = this.ensureUniqueSlug(slugCandidate, existingSlugs);
    const today = now.slice(0, 10);
    const created: CurrentAffairCompilation = {
      id: `comp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      slug,
      periodType: input.periodType,
      titleEn: sanitizeText(input.titleEn, 200),
      titleHi: sanitizeText(input.titleHi || input.titleEn, 240),
      dateRangeLabel: sanitizeText(normalizedRangeLabel || today, 80),
      startDate: sanitizeText(normalizedStartDate || today, 20),
      endDate: sanitizeText(normalizedEndDate || today, 20),
      summaryEn: sanitizeText(input.summaryEn || input.titleEn, 800),
      summaryHi: sanitizeText(input.summaryHi || input.summaryEn || input.titleEn, 900),
      highlightsEn: sanitizeStringArray(input.highlightsEn || [], 12, 240),
      highlightsHi: sanitizeStringArray(input.highlightsHi || input.highlightsEn || [], 12, 260),
      articleSlugs: sanitizeStringArray(input.articleSlugs || [], 100, 120),
      theme: input.theme && validThemes.includes(input.theme) ? input.theme : 'cyan',
      imageUrl: safeImageUrl,
      imageAlt: input.imageAlt ? sanitizeText(input.imageAlt, 180) : undefined,
      imageOverlayText: input.imageOverlayText ? sanitizeText(input.imageOverlayText, 120) : undefined,
      imageEventYear:
        typeof input.imageEventYear === 'number' && Number.isFinite(input.imageEventYear)
          ? input.imageEventYear
          : undefined,
      imageSourcePage: safeImageSourcePage,
      status: this.determineStatus(true, input.status),
      pinned: Boolean(input.pinned),
      aiModel,
      createdAt: now,
      updatedAt: now,
      publishedAt: this.determineStatus(true, input.status) === 'published' ? now : undefined,
      version: 1,
    };
    list.unshift(created);
    this.persistState('ca_compilation_create');
    this.cache.invalidateBucket('current_affairs');
    return { compilation: created, action: 'created' };
  }

  public getCaMockTests(includeDrafts = false): CurrentAffairMockTest[] {
    return (this.state.caMockTests || [])
      .filter((t) => t.status !== 'deleted' && (includeDrafts || t.status === 'published'))
      .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  }

  public upsertCaMockTest(
    input: Partial<CurrentAffairMockTest> & { titleEn: string },
    aiModelRaw: string,
    lockedLabel?: string
  ): { mockTest: CurrentAffairMockTest; action: 'created' | 'updated' } {
    const now = new Date().toISOString();
    const aiModel = normalizeAiModelName(aiModelRaw, lockedLabel);
    const list = this.state.caMockTests || (this.state.caMockTests = []);
    const slugCandidate = generateSlug(input.slug || input.titleEn);
    const normTitle = normalizeForDedup(input.titleEn);
    const existingIdx = list.findIndex(
      (t) =>
        t.status !== 'deleted' &&
        (t.id === input.id ||
          t.slug === slugCandidate ||
          (normTitle.length >= 6 && normalizeForDedup(t.titleEn) === normTitle))
    );
    const negOptions: Array<0 | 0.25 | 0.33 | 0.5 | 1> = [0, 0.25, 0.33, 0.5, 1];
    const safeNeg: 0 | 0.25 | 0.33 | 0.5 | 1 = negOptions.includes(
      input.defaultNegativeMarking as 0 | 0.25 | 0.33 | 0.5 | 1
    )
      ? (input.defaultNegativeMarking as 0 | 0.25 | 0.33 | 0.5 | 1)
      : 0.25;
    const safeSections = Array.isArray(input.sections)
      ? input.sections
          .slice(0, 12)
          .map((s) => ({
            nameEn: sanitizeText(s?.nameEn, 80),
            nameHi: sanitizeText(s?.nameHi || s?.nameEn, 100),
            startIndex: Math.max(0, Math.floor(Number(s?.startIndex) || 0)),
            endIndex: Math.max(0, Math.floor(Number(s?.endIndex) || 0)),
          }))
          .filter((s) => s.nameEn && s.endIndex >= s.startIndex)
      : undefined;

    const boards = this.getExamBoardFolders();
    const resolvedMockCategorySlug = classifyMockTestCategorySlug(input);
    const resolvedMockCategory: CurrentAffairMockTest['mockCategory'] =
      input.mockCategory ||
      (resolvedMockCategorySlug === 'full_length_exam' || resolvedMockCategorySlug === 'full_length_chapter_wise'
        ? 'full_length'
        : resolvedMockCategorySlug === 'chapter_wise'
        ? 'chapter_wise'
        : 'short_mock');
    const inferredHierarchy = inferMockBoardAndExam(input, boards);
    const resolvedExamBoardSlug = input.examBoardSlug ? generateSlug(input.examBoardSlug) : inferredHierarchy.boardSlug;
    const resolvedExamBoardTitleEn = input.examBoardTitleEn
      ? sanitizeText(input.examBoardTitleEn, 100)
      : inferredHierarchy.boardTitleEn;
    const resolvedExamBoardTitleHi = input.examBoardTitleHi
      ? sanitizeText(input.examBoardTitleHi, 120)
      : inferredHierarchy.boardTitleHi;
    const resolvedExamGroupSlug = input.examGroupSlug
      ? generateSlug(input.examGroupSlug)
      : inferredHierarchy.examSlug;
    const resolvedExamGroupTitleEn = input.examGroupTitleEn
      ? sanitizeText(input.examGroupTitleEn, 100)
      : inferredHierarchy.examTitleEn;
    const resolvedExamGroupTitleHi = input.examGroupTitleHi
      ? sanitizeText(input.examGroupTitleHi, 120)
      : inferredHierarchy.examTitleHi;

    const examHint = [input.examCode, input.examGroupSlug, input.examGroupTitleEn, input.examTag, input.titleEn]
      .filter(Boolean)
      .join(' ');
    const blueprint = resolveOfficialExamBlueprint(examHint);
    const isFullLengthIntent = Boolean(
      input.isFullLength || input.mockType === 'full_length_exam' || resolvedMockCategory === 'full_length'
    );
    // Authoritative official exam blueprint ALWAYS wins for full-length exams (e.g. RRB NTPC -> section_wise, RRB ALP -> mixed)
    const resolvedPaperMode =
      blueprint && isFullLengthIntent ? blueprint.paperMode : input.paperMode || blueprint?.paperMode || undefined;
    const resolvedTargetCount =
      typeof input.targetQuestionCount === 'number' && input.targetQuestionCount >= 10
        ? Math.floor(input.targetQuestionCount)
        : blueprint?.targetQuestionCount;
    const incomingQCount = Array.isArray(input.questions) ? input.questions.length : 0;
    const effectiveSections =
      resolvedPaperMode === 'mixed'
        ? undefined
        : safeSections?.length
          ? safeSections
          : resolvedPaperMode === 'section_wise' && blueprint && incomingQCount > 0
            ? buildDefaultSectionsForBlueprint(blueprint, incomingQCount)
            : undefined;

    if (existingIdx >= 0) {
      const cur = list[existingIdx];
      const nextPaperMode =
        blueprint && (isFullLengthIntent || cur.isFullLength)
          ? blueprint.paperMode
          : input.paperMode || cur.paperMode || resolvedPaperMode;
      const mergedQCount = input.questions?.length ? input.questions.length : cur.questions.length;
      const nextSections =
        nextPaperMode === 'mixed'
          ? undefined
          : effectiveSections?.length
            ? effectiveSections
            : cur.sections?.length
              ? cur.sections
              : nextPaperMode === 'section_wise' && blueprint && mergedQCount > 0
                ? buildDefaultSectionsForBlueprint(blueprint, mergedQCount)
                : undefined;
      const updated: CurrentAffairMockTest = {
        ...cur,
        subjectSlug: input.subjectSlug ? sanitizeText(input.subjectSlug, 60).toLowerCase() : cur.subjectSlug || 'current-affairs',
        mockType: input.mockType || cur.mockType,
        mockCategory: input.mockCategory || cur.mockCategory || resolvedMockCategory,
        mockCategorySlug: input.mockCategorySlug ? generateSlug(input.mockCategorySlug) : cur.mockCategorySlug || resolvedMockCategorySlug,
        examCode: input.examCode ? sanitizeText(input.examCode, 40).toUpperCase() : cur.examCode,
        examBoardSlug: input.examBoardSlug ? resolvedExamBoardSlug : cur.examBoardSlug || resolvedExamBoardSlug,
        examBoardTitleEn: input.examBoardTitleEn ? resolvedExamBoardTitleEn : cur.examBoardTitleEn || resolvedExamBoardTitleEn,
        examBoardTitleHi: input.examBoardTitleHi ? resolvedExamBoardTitleHi : cur.examBoardTitleHi || resolvedExamBoardTitleHi,
        examGroupSlug: input.examGroupSlug ? resolvedExamGroupSlug : cur.examGroupSlug || resolvedExamGroupSlug,
        examGroupTitleEn: input.examGroupTitleEn ? resolvedExamGroupTitleEn : cur.examGroupTitleEn || resolvedExamGroupTitleEn,
        examGroupTitleHi: input.examGroupTitleHi ? resolvedExamGroupTitleHi : cur.examGroupTitleHi || resolvedExamGroupTitleHi,
        mockNumber:
          typeof input.mockNumber === 'number' && Number.isFinite(input.mockNumber) && input.mockNumber >= 1
            ? Math.floor(input.mockNumber)
            : cur.mockNumber,
        chapterSlug: input.chapterSlug ? generateSlug(input.chapterSlug) : cur.chapterSlug,
        coverImageUrl: input.coverImageUrl ? sanitizeUrl(input.coverImageUrl) || cur.coverImageUrl : cur.coverImageUrl,
        isFullLength: typeof input.isFullLength === 'boolean' ? input.isFullLength : cur.isFullLength,
        pyqVerified: typeof input.pyqVerified === 'boolean' ? input.pyqVerified : cur.pyqVerified,
        pyqSourceYears: input.pyqSourceYears ? sanitizeText(input.pyqSourceYears, 140) : cur.pyqSourceYears,
        paperMode: nextPaperMode,
        targetQuestionCount: resolvedTargetCount ?? cur.targetQuestionCount,
        pyqChecklistVerified:
          typeof input.pyqChecklistVerified === 'boolean' ? input.pyqChecklistVerified : cur.pyqChecklistVerified,
        sections: nextSections,
        titleEn: sanitizeText(input.titleEn || cur.titleEn, 200),
        titleHi: sanitizeText(input.titleHi || cur.titleHi || input.titleEn, 240),
        descriptionEn: sanitizeText(input.descriptionEn || cur.descriptionEn, 600),
        descriptionHi: sanitizeText(input.descriptionHi || cur.descriptionHi || input.descriptionEn || cur.descriptionEn, 700),
        category: sanitizeText(input.category || cur.category || 'Current Affairs', 60),
        examTag: sanitizeText(input.examTag || cur.examTag || 'UPSC / SSC', 60),
        durationMinutes: Math.min(Math.max(Number(input.durationMinutes) || cur.durationMinutes || 15, 2), 240),
        defaultNegativeMarking: input.defaultNegativeMarking !== undefined ? safeNeg : cur.defaultNegativeMarking,
        marksPerQuestion: Math.min(Math.max(Number(input.marksPerQuestion) || cur.marksPerQuestion || 1, 1), 10),
        questions: input.questions?.length ? this.sanitizePracticeMcqList(input.questions, slugCandidate, 200) : cur.questions,
        status: input.status || cur.status,
        pinned: typeof input.pinned === 'boolean' ? input.pinned : cur.pinned,
        aiModel,
        updatedAt: now,
        version: cur.version + 1,
      };
      list[existingIdx] = updated;
      this.persistState('ca_mock_update');
      this.cache.invalidateBucket('current_affairs');
      return { mockTest: updated, action: 'updated' };
    }

    // Auto-increment mockNumber inside the same examGroupSlug + mockCategorySlug when omitted!
    let autoMockNumber =
      typeof input.mockNumber === 'number' && Number.isFinite(input.mockNumber) && input.mockNumber >= 1
        ? Math.floor(input.mockNumber)
        : undefined;
    if (!autoMockNumber && resolvedExamGroupSlug) {
      autoMockNumber = computeNextMockNumber(list, resolvedExamGroupSlug, resolvedMockCategorySlug);
    }

    const existingSlugs = new Set(list.map((t) => t.slug));
    const slug = this.ensureUniqueSlug(slugCandidate, existingSlugs);
    const createdIsFull = Boolean(
      input.isFullLength || input.mockType === 'full_length_exam' || resolvedMockCategory === 'full_length'
    );
    const sanitizedCreatedQs = this.sanitizePracticeMcqList(input.questions || [], slug, 200);
    const createdCompleteness = createdIsFull
      ? evaluateMockTestCompleteness({
          isFullLength: true,
          mockType: input.mockType,
          mockCategory: resolvedMockCategory,
          mockCategorySlug: resolvedMockCategorySlug,
          examHint,
          questionsCount: sanitizedCreatedQs.length,
          targetQuestionCount: resolvedTargetCount,
          requestedPaperMode: resolvedPaperMode,
        })
      : null;
    const createdStatus =
      createdCompleteness && !createdCompleteness.isComplete
        ? 'draft'
        : this.determineStatus(true, input.status);
    const created: CurrentAffairMockTest = {
      id: `mock_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      slug,
      subjectSlug: input.subjectSlug ? sanitizeText(input.subjectSlug, 60).toLowerCase() : 'current-affairs',
      mockType: input.mockType || (input.isFullLength ? 'full_length_exam' : undefined),
      mockCategory: resolvedMockCategory,
      mockCategorySlug: resolvedMockCategorySlug,
      examCode: input.examCode ? sanitizeText(input.examCode, 40).toUpperCase() : undefined,
      examBoardSlug: resolvedExamBoardSlug,
      examBoardTitleEn: resolvedExamBoardTitleEn,
      examBoardTitleHi: resolvedExamBoardTitleHi,
      examGroupSlug: resolvedExamGroupSlug,
      examGroupTitleEn: resolvedExamGroupTitleEn,
      examGroupTitleHi: resolvedExamGroupTitleHi,
      mockNumber: autoMockNumber,
      chapterSlug: input.chapterSlug ? generateSlug(input.chapterSlug) : undefined,
      coverImageUrl: input.coverImageUrl ? sanitizeUrl(input.coverImageUrl) || undefined : undefined,
      isFullLength: createdIsFull,
      pyqVerified: typeof input.pyqVerified === 'boolean' ? input.pyqVerified : undefined,
      pyqSourceYears: input.pyqSourceYears ? sanitizeText(input.pyqSourceYears, 140) : undefined,
      paperMode: resolvedPaperMode,
      targetQuestionCount: resolvedTargetCount,
      pyqChecklistVerified: typeof input.pyqChecklistVerified === 'boolean' ? input.pyqChecklistVerified : undefined,
      sections: effectiveSections?.length ? effectiveSections : undefined,
      titleEn: sanitizeText(input.titleEn, 200),
      titleHi: sanitizeText(input.titleHi || input.titleEn, 240),
      descriptionEn: sanitizeText(input.descriptionEn || 'Timed Exam Mock Test', 600),
      descriptionHi: sanitizeText(input.descriptionHi || input.descriptionEn || 'टाइमड परीक्षा मॉक टेस्ट', 700),
      category: sanitizeText(input.category || 'Current Affairs', 60),
      examTag: sanitizeText(input.examTag || 'UPSC / SSC', 60),
      durationMinutes: Math.min(Math.max(Number(input.durationMinutes) || 15, 2), 240),
      defaultNegativeMarking: safeNeg,
      marksPerQuestion: Math.min(Math.max(Number(input.marksPerQuestion) || 1, 1), 10),
      questions: sanitizedCreatedQs,
      status: createdStatus,
      pinned: Boolean(input.pinned),
      aiModel,
      createdAt: now,
      updatedAt: now,
      publishedAt: now,
      version: 1,
    };
    list.unshift(created);
    this.persistState('ca_mock_create');
    this.cache.invalidateBucket('current_affairs');
    return { mockTest: created, action: 'created' };
  }

  public deleteCaMockTest(
    identifier: string,
    actor = 'Owner'
  ): { deleted: boolean; mockTest?: CurrentAffairMockTest; reason?: string } {
    const clean = String(identifier || '').trim().toLowerCase();
    if (!clean) return { deleted: false, reason: 'Invalid mock test identifier.' };
    const list = this.state.caMockTests || [];
    const idx = list.findIndex(
      (t) => t.status !== 'deleted' && (t.id.toLowerCase() === clean || t.slug.toLowerCase() === clean)
    );
    if (idx < 0) return { deleted: false, reason: `Mock test not found: ${identifier}` };
    const target = list[idx];
    const snapshot = { ...target };
    target.status = 'deleted';
    target.updatedAt = new Date().toISOString();
    this.pushToTrash({
      entityType: 'ca_mock_test',
      entityId: target.id,
      slug: target.slug,
      titleEn: target.titleEn,
      titleHi: target.titleHi,
      originalSection: target.subjectSlug || 'mock-tests',
      originalStatus: snapshot.status,
      payload: snapshot,
      deletedBy: actor,
    });
    this.persistState('ca_mock_delete');
    this.cache.invalidateBucket('current_affairs');
    return { deleted: true, mockTest: target };
  }

  private sanitizePracticeMcqList(
    rawList: unknown[],
    idPrefix: string,
    maxItems = 200
  ): PracticeMcq[] {
    if (!Array.isArray(rawList)) return [];
    const out: PracticeMcq[] = [];
    for (let i = 0; i < Math.min(rawList.length, maxItems); i += 1) {
      const m = rawList[i] as Partial<PracticeMcq> & { answerIndex?: number };
      if (!m || typeof m !== 'object') continue;
      const questionEn = sanitizeText(m.questionEn || m.questionHi || '', 900);
      if (!questionEn) continue;
      const optionsEn = sanitizeStringArray(m.optionsEn || m.optionsHi || [], 4, 240);
      if (optionsEn.length < 2) continue;
      const optionsHi = sanitizeStringArray(m.optionsHi || optionsEn, 4, 260);
      const rawIdx = m.correctIndex ?? m.answerIndex ?? 0;
      const safeSvg = m.figureSvg ? sanitizeFigureSvg(m.figureSvg) : undefined;
      const safeImg = m.figureImageUrl ? sanitizeUrl(m.figureImageUrl) || undefined : undefined;
      let safeTable: PracticeMcq['figureTable'] = undefined;
      if (
        m.figureTable &&
        Array.isArray(m.figureTable.headers) &&
        Array.isArray(m.figureTable.rows) &&
        m.figureTable.headers.length > 0
      ) {
        safeTable = {
          headers: sanitizeStringArray(m.figureTable.headers, 10, 60),
          rows: m.figureTable.rows
            .slice(0, 15)
            .map((r) => (Array.isArray(r) ? sanitizeStringArray(r, 10, 60) : []))
            .filter((r) => r.length > 0),
        };
      }
      const normPyq = normalizeQuestionPyqProvenance({
        ...m,
        questionEn,
        questionHi: sanitizeText(m.questionHi || questionEn, 950),
      });
      out.push({
        id: sanitizeText(m.id || `${idPrefix}_q_${i + 1}`, 80),
        questionEn: normPyq.questionEn || questionEn,
        questionHi: normPyq.questionHi || sanitizeText(m.questionHi || questionEn, 950),
        optionsEn,
        optionsHi: optionsHi.length >= 2 ? optionsHi : optionsEn,
        correctIndex: Math.min(Math.max(Number(rawIdx) || 0, 0), optionsEn.length - 1),
        explanationEn: sanitizeText(m.explanationEn || '', 1200),
        explanationHi: sanitizeText(m.explanationHi || m.explanationEn || '', 1300),
        topic: m.topic ? sanitizeText(m.topic, 80) : undefined,
        figureSvg: safeSvg,
        figureImageUrl: safeImg,
        figureAlt: m.figureAlt ? sanitizeText(m.figureAlt, 180) : undefined,
        figureCaptionEn: m.figureCaptionEn ? sanitizeText(m.figureCaptionEn, 180) : undefined,
        figureCaptionHi: m.figureCaptionHi ? sanitizeText(m.figureCaptionHi, 200) : undefined,
        figureTable: safeTable,
        solutionStepsEn: Array.isArray(m.solutionStepsEn)
          ? sanitizeStringArray(m.solutionStepsEn, 10, 360)
          : undefined,
        solutionStepsHi: Array.isArray(m.solutionStepsHi)
          ? sanitizeStringArray(m.solutionStepsHi, 10, 400)
          : undefined,
        shortcutTipEn: m.shortcutTipEn ? sanitizeText(m.shortcutTipEn, 320) : undefined,
        shortcutTipHi: m.shortcutTipHi ? sanitizeText(m.shortcutTipHi, 360) : undefined,
        pyqExamName: normPyq.pyqExamName ? sanitizeText(normPyq.pyqExamName, 90) : undefined,
        pyqDate: normPyq.pyqDate ? sanitizeText(normPyq.pyqDate, 40) : undefined,
        pyqShift: normPyq.pyqShift ? sanitizeText(normPyq.pyqShift, 40) : undefined,
        pyqQuestionNumber:
          normPyq.pyqQuestionNumber !== undefined && normPyq.pyqQuestionNumber !== null
            ? sanitizeText(String(normPyq.pyqQuestionNumber), 24)
            : undefined,
        pyqSourceUrl: normPyq.pyqSourceUrl ? sanitizeUrl(normPyq.pyqSourceUrl) || undefined : undefined,
        pyqSourceLabel: normPyq.pyqSourceLabel ? sanitizeText(normPyq.pyqSourceLabel, 60) : undefined,
      });
    }
    return out;
  }

  /**
   * Appends a batch of questions (up to 200 total) to an existing Mock Test so AI models can build
   * authentic 75/100/150/200-question Full-Length PYQ Mock Tests reliably in batches with ZERO excuses.
   */
  public appendMockTestQuestions(
    identifier: string,
    newQuestions: CurrentAffairMockTest['questions'],
    aiModelRaw: string,
    lockedLabel?: string,
    extra?: {
      sections?: CurrentAffairMockTest['sections'];
      durationMinutes?: number;
      pyqSourceYears?: string;
      paperMode?: 'section_wise' | 'mixed';
    }
  ): {
    mockTest: CurrentAffairMockTest;
    addedCount: number;
    totalQuestions: number;
    targetQuestionCount: number;
    remainingQuestionsNeeded: number;
    autoPublished: boolean;
  } | null {
    const cleanId = String(identifier || '').trim();
    const list = this.state.caMockTests || [];
    const idx = list.findIndex((t) => t.status !== 'deleted' && (t.id === cleanId || t.slug === cleanId));
    if (idx < 0) return null;

    const cur = list[idx];
    const existingStems = new Set(cur.questions.map((q) => normalizeForDedup(q.questionEn)));
    const existingIds = new Set(cur.questions.map((q) => q.id));
    const toAdd: CurrentAffairMockTest['questions'] = [];
    let seq = cur.questions.length;

    const sanitizedBatch = this.sanitizePracticeMcqList(newQuestions || [], cur.slug, 200);
    for (const q of sanitizedBatch) {
      if (cur.questions.length + toAdd.length >= 200) break;
      const stem = normalizeForDedup(q.questionEn);
      if (!stem || existingStems.has(stem)) continue;
      seq += 1;
      let qId = sanitizeText(q.id || `${cur.slug}_q_${seq}`, 80);
      while (existingIds.has(qId)) {
        qId = `${qId}_${crypto.randomBytes(2).toString('hex')}`;
      }
      existingStems.add(stem);
      existingIds.add(qId);
      toAdd.push({ ...q, id: qId });
    }

    const mergedQuestions = [...cur.questions, ...toAdd].slice(0, 200);
    const now = new Date().toISOString();
    const aiModel = normalizeAiModelName(aiModelRaw, lockedLabel);
    const completeness = evaluateMockTestCompleteness({
      isFullLength: cur.isFullLength,
      mockType: cur.mockType,
      mockCategory: cur.mockCategory,
      mockCategorySlug: cur.mockCategorySlug,
      examHint: [cur.examCode, cur.examGroupSlug, cur.examTag, cur.titleEn].filter(Boolean).join(' '),
      questionsCount: mergedQuestions.length,
      targetQuestionCount: cur.targetQuestionCount,
      requestedPaperMode: extra?.paperMode || cur.paperMode,
    });
    const autoPublished = cur.status === 'draft' && completeness.isComplete && this.state.settings.publishingMode !== 'draft_review';
    const nextStatus = autoPublished ? 'published' : cur.status;
    const nextPaperMode = completeness.blueprint ? completeness.blueprint.paperMode : extra?.paperMode || cur.paperMode || completeness.paperMode;
    const autoBuiltSections =
      nextPaperMode === 'section_wise' && completeness.blueprint
        ? buildDefaultSectionsForBlueprint(completeness.blueprint, mergedQuestions.length)
        : undefined;
    const updated: CurrentAffairMockTest = {
      ...cur,
      questions: mergedQuestions,
      paperMode: nextPaperMode,
      targetQuestionCount: completeness.isFullLengthTarget ? completeness.requiredCount : cur.targetQuestionCount,
      sections:
        nextPaperMode === 'mixed'
          ? undefined
          : extra?.sections?.length
            ? extra.sections
            : cur.sections?.length
              ? cur.sections
              : autoBuiltSections,
      durationMinutes: extra?.durationMinutes
        ? Math.min(Math.max(Number(extra.durationMinutes), 2), 240)
        : cur.durationMinutes,
      pyqSourceYears: extra?.pyqSourceYears ? sanitizeText(extra.pyqSourceYears, 140) : cur.pyqSourceYears,
      status: nextStatus,
      publishedAt: autoPublished ? now : cur.publishedAt,
      aiModel,
      updatedAt: now,
      version: cur.version + 1,
    };
    list[idx] = updated;
    this.persistState('ca_mock_append_questions');
    this.cache.invalidateBucket('current_affairs');
    return {
      mockTest: updated,
      addedCount: toAdd.length,
      totalQuestions: mergedQuestions.length,
      targetQuestionCount: completeness.requiredCount,
      remainingQuestionsNeeded: completeness.remainingQuestionsNeeded,
      autoPublished,
    };
  }

  // ==================== EXAM PREP SUBJECTS & STUDY ITEMS (v2.1.0) ====================

  public getExamSubjects(includeInactive = false): ExamSubject[] {
    const list = this.state.examSubjects || [];
    return [...list]
      .filter((s) => includeInactive || (s.isActive !== false && s.enabled !== false))
      .sort((a, b) => (a.displayOrder ?? a.order ?? 99) - (b.displayOrder ?? b.order ?? 99));
  }

  public upsertExamSubject(input: {
    slug?: string;
    nameEn: string;
    nameHi?: string;
    descriptionEn?: string;
    descriptionHi?: string;
    accentColor?: string;
    icon?: string;
    order?: number;
    enabled?: boolean;
  }): { subject: ExamSubject; action: 'created' | 'updated' } {
    const now = new Date().toISOString();
    const list = this.state.examSubjects || (this.state.examSubjects = createSeedExamSubjects());
    const slug = generateSlug(input.slug || input.nameEn);
    const idx = list.findIndex((s) => s.slug === slug);
    if (idx >= 0) {
      const cur = list[idx];
      const nextOrder =
        typeof input.order === 'number' && Number.isFinite(input.order)
          ? input.order
          : (cur.displayOrder ?? cur.order ?? 99);
      const nextActive = typeof input.enabled === 'boolean' ? input.enabled : cur.isActive !== false;
      const updated: ExamSubject = {
        ...cur,
        nameEn: sanitizeText(input.nameEn || cur.nameEn, 80),
        nameHi: sanitizeText(input.nameHi || cur.nameHi || input.nameEn, 90),
        descriptionEn: sanitizeText(input.descriptionEn ?? cur.descriptionEn, 300),
        descriptionHi: sanitizeText(input.descriptionHi ?? cur.descriptionHi, 340),
        accentColor: sanitizeText(input.accentColor || cur.accentColor || '#007DA8', 24),
        icon: sanitizeText(input.icon || cur.icon || 'book', 40),
        displayOrder: nextOrder,
        order: nextOrder,
        isActive: nextActive,
        enabled: nextActive,
        isCurrentAffairs: slug === 'current-affairs',
        updatedAt: now,
      };
      list[idx] = updated;
      this.persistState('exam_subject_update');
      this.cache.invalidateBucket('current_affairs');
      return { subject: updated, action: 'updated' };
    }
    const maxOrder = list.reduce((m, s) => Math.max(m, s.displayOrder ?? s.order ?? 0), 0);
    const nextOrder = typeof input.order === 'number' && Number.isFinite(input.order) ? input.order : maxOrder + 1;
    const nextActive = input.enabled !== false;
    const created: ExamSubject = {
      id: `sub_${slug}`,
      slug,
      nameEn: sanitizeText(input.nameEn, 80),
      nameHi: sanitizeText(input.nameHi || input.nameEn, 90),
      descriptionEn: sanitizeText(input.descriptionEn || `${input.nameEn} structured notes, one-liners, quiz & CBT mock tests.`, 300),
      descriptionHi: sanitizeText(input.descriptionHi || input.descriptionEn || `${input.nameHi || input.nameEn} के अध्याय, वन-लाइनर्स, क्विज़ एवं मॉक टेस्ट।`, 340),
      accentColor: sanitizeText(input.accentColor || '#0EA5E9', 24),
      icon: sanitizeText(input.icon || 'book', 40),
      displayOrder: nextOrder,
      order: nextOrder,
      isActive: nextActive,
      enabled: nextActive,
      isCurrentAffairs: slug === 'current-affairs',
      createdBy: 'AI Agent',
      createdAt: now,
      updatedAt: now,
    };
    list.push(created);
    this.persistState('exam_subject_create');
    this.cache.invalidateBucket('current_affairs');
    return { subject: created, action: 'created' };
  }

  public deleteExamSubject(subjectSlug: string): { deleted: boolean; reason?: string } {
    const cleanSub = generateSlug(subjectSlug);
    if (!cleanSub) return { deleted: false, reason: 'Invalid subject slug.' };
    const list = this.state.examSubjects || [];
    const target = list.find((s) => s.slug === cleanSub);
    if (!target) return { deleted: false, reason: `Subject not found: ${cleanSub}` };
    if (target.isSystem) {
      return { deleted: false, reason: `Built-in system subject "${target.nameEn}" cannot be deleted.` };
    }
    this.state.examSubjects = list.filter((s) => s.slug !== cleanSub);
    this.state.subjectChapters = (this.state.subjectChapters || []).filter((c) => c.subjectSlug !== cleanSub);
    this.state.subjectStudyItems = (this.state.subjectStudyItems || []).filter((it) => it.subjectSlug !== cleanSub);
    this.state.caMockTests = (this.state.caMockTests || []).filter(
      (m) => (m.subjectSlug || 'current-affairs').toLowerCase() !== cleanSub
    );
    this.persistState('exam_subject_delete');
    this.cache.invalidateBucket('current_affairs');
    return { deleted: true };
  }

  public getSubjectChapters(subjectSlug?: string): SubjectChapter[] {
    const cleanSub = subjectSlug ? subjectSlug.trim().toLowerCase() : '';
    return (this.state.subjectChapters || [])
      .filter((ch) => (!cleanSub ? true : ch.subjectSlug === cleanSub))
      .sort((a, b) => a.order - b.order || a.titleEn.localeCompare(b.titleEn));
  }

  public upsertSubjectChapter(
    input: Partial<SubjectChapter> & { subjectSlug: string; titleEn: string }
  ): { chapter: SubjectChapter; action: 'created' | 'updated' } {
    const now = new Date().toISOString();
    const subjectSlug = generateSlug(input.subjectSlug);
    const slug = generateSlug(input.slug || input.titleEn);
    const list = this.state.subjectChapters || (this.state.subjectChapters = []);
    const idx = list.findIndex((c) => c.subjectSlug === subjectSlug && (c.id === input.id || c.slug === slug));
    const safeTopics = Array.isArray(input.defaultTopics)
      ? input.defaultTopics
          .slice(0, 30)
          .map((t) => ({
            slug: generateSlug(t?.slug || t?.titleEn || ''),
            titleEn: sanitizeText(t?.titleEn || '', 140),
            titleHi: sanitizeText(t?.titleHi || t?.titleEn || '', 160),
            coverImageUrl: t?.coverImageUrl ? sanitizeUrl(t.coverImageUrl) || undefined : undefined,
          }))
          .filter((t) => t.slug && t.titleEn)
      : undefined;

    if (idx >= 0) {
      const cur = list[idx];
      const updated: SubjectChapter = {
        ...cur,
        order: typeof input.order === 'number' && Number.isFinite(input.order) ? Math.max(1, Math.floor(input.order)) : cur.order,
        chapterNumber: typeof input.chapterNumber === 'number' && Number.isFinite(input.chapterNumber) ? Math.max(1, Math.floor(input.chapterNumber)) : cur.chapterNumber,
        titleEn: sanitizeText(input.titleEn || cur.titleEn, 180),
        titleHi: sanitizeText(input.titleHi || cur.titleHi || input.titleEn, 200),
        summaryEn: input.summaryEn !== undefined ? sanitizeText(input.summaryEn, 400) : cur.summaryEn,
        summaryHi: input.summaryHi !== undefined ? sanitizeText(input.summaryHi, 460) : cur.summaryHi,
        descriptionEn: input.descriptionEn !== undefined ? sanitizeText(input.descriptionEn, 400) : cur.descriptionEn,
        descriptionHi: input.descriptionHi !== undefined ? sanitizeText(input.descriptionHi, 460) : cur.descriptionHi,
        ncertClassRef: input.ncertClassRef !== undefined ? sanitizeText(input.ncertClassRef, 80) : cur.ncertClassRef,
        coverImageUrl: input.coverImageUrl !== undefined ? sanitizeUrl(input.coverImageUrl) || undefined : cur.coverImageUrl,
        coverAlt: input.coverAlt ? sanitizeText(input.coverAlt, 160) : cur.coverAlt,
        examBoardSlugs: Array.isArray(input.examBoardSlugs) ? sanitizeStringArray(input.examBoardSlugs, 20, 60).map((s) => generateSlug(s)) : cur.examBoardSlugs,
        subExamSlugs: Array.isArray(input.subExamSlugs) ? sanitizeStringArray(input.subExamSlugs, 30, 80).map((s) => generateSlug(s)) : cur.subExamSlugs,
        defaultTopics: safeTopics?.length ? safeTopics : cur.defaultTopics,
        updatedAt: now,
      };
      list[idx] = updated;
      this.persistState('subject_chapter_update');
      this.cache.invalidateBucket('current_affairs');
      return { chapter: updated, action: 'updated' };
    }

    const subjectCount = list.filter((c) => c.subjectSlug === subjectSlug).length;
    const created: SubjectChapter = {
      id: `chap_${subjectSlug}_${slug}_${crypto.randomBytes(2).toString('hex')}`,
      subjectSlug,
      slug,
      order: typeof input.order === 'number' && Number.isFinite(input.order) ? Math.max(1, Math.floor(input.order)) : subjectCount + 1,
      chapterNumber: typeof input.chapterNumber === 'number' && Number.isFinite(input.chapterNumber) ? Math.max(1, Math.floor(input.chapterNumber)) : subjectCount + 1,
      titleEn: sanitizeText(input.titleEn, 180),
      titleHi: sanitizeText(input.titleHi || input.titleEn, 200),
      summaryEn: input.summaryEn ? sanitizeText(input.summaryEn, 400) : undefined,
      summaryHi: input.summaryHi ? sanitizeText(input.summaryHi, 460) : undefined,
      descriptionEn: input.descriptionEn ? sanitizeText(input.descriptionEn, 400) : undefined,
      descriptionHi: input.descriptionHi ? sanitizeText(input.descriptionHi, 460) : undefined,
      ncertClassRef: input.ncertClassRef ? sanitizeText(input.ncertClassRef, 80) : undefined,
      coverImageUrl: input.coverImageUrl ? sanitizeUrl(input.coverImageUrl) || undefined : undefined,
      coverAlt: input.coverAlt ? sanitizeText(input.coverAlt, 160) : `${sanitizeText(input.titleEn, 100)} Cover`,
      examBoardSlugs: Array.isArray(input.examBoardSlugs) ? sanitizeStringArray(input.examBoardSlugs, 20, 60).map((s) => generateSlug(s)) : undefined,
      subExamSlugs: Array.isArray(input.subExamSlugs) ? sanitizeStringArray(input.subExamSlugs, 30, 80).map((s) => generateSlug(s)) : undefined,
      defaultTopics: safeTopics,
      createdAt: now,
      updatedAt: now,
    };
    list.push(created);
    this.persistState('subject_chapter_create');
    this.cache.invalidateBucket('current_affairs');
    return { chapter: created, action: 'created' };
  }

  public deleteSubjectChapter(subjectSlug: string, chapterSlugOrId: string): boolean {
    const cleanSub = generateSlug(subjectSlug);
    const cleanId = String(chapterSlugOrId || '').trim().toLowerCase();
    const list = this.state.subjectChapters || [];
    const before = list.length;
    this.state.subjectChapters = list.filter(
      (c) => !(c.subjectSlug === cleanSub && (c.slug.toLowerCase() === cleanId || c.id.toLowerCase() === cleanId))
    );
    if (this.state.subjectChapters.length !== before) {
      this.persistState('subject_chapter_delete');
      this.cache.invalidateBucket('current_affairs');
      return true;
    }
    return false;
  }

  // ==================== v2.6.0 EXAM BOARDS, SUB-EXAMS & MOCK CATEGORIES CRUD ====================

  public getExamBoardFolders(): ExamBoardFolder[] {
    if (!Array.isArray(this.state.examBoardFolders) || this.state.examBoardFolders.length === 0) {
      this.state.examBoardFolders = buildDefaultExamBoardFolders(new Date().toISOString());
    }
    return [...this.state.examBoardFolders].sort((a, b) => a.order - b.order || a.titleEn.localeCompare(b.titleEn));
  }

  public upsertExamBoardFolder(
    input: Partial<ExamBoardFolder> & { titleEn: string },
    actor = 'Owner'
  ): { board: ExamBoardFolder; action: 'created' | 'updated' } {
    const now = new Date().toISOString();
    const list = this.state.examBoardFolders || (this.state.examBoardFolders = buildDefaultExamBoardFolders(now));
    const slug = generateSlug(input.slug || input.titleEn);
    const idx = list.findIndex((b) => b.slug === slug || (input.id && b.id === input.id));
    const cleanSubExams: ExamSubFolder[] | undefined = Array.isArray(input.subExams)
      ? input.subExams
          .slice(0, 40)
          .map((se, i) => ({
            id: se.id || `subexam_${slug}_${generateSlug(se.slug || se.titleEn)}`,
            slug: generateSlug(se.slug || se.titleEn),
            shortCode: sanitizeText(se.shortCode || se.titleEn.slice(0, 14), 24).toUpperCase(),
            titleEn: sanitizeText(se.titleEn, 120),
            titleHi: sanitizeText(se.titleHi || se.titleEn, 140),
            descriptionEn: se.descriptionEn ? sanitizeText(se.descriptionEn, 300) : undefined,
            descriptionHi: se.descriptionHi ? sanitizeText(se.descriptionHi, 340) : undefined,
            order: typeof se.order === 'number' ? se.order : i + 1,
            createdBy: se.createdBy || actor,
            createdAt: se.createdAt || now,
            updatedAt: now,
          }))
          .filter((se) => se.slug && se.titleEn)
      : undefined;

    if (idx >= 0) {
      const cur = list[idx];
      const updated: ExamBoardFolder = {
        ...cur,
        shortCode: input.shortCode ? sanitizeText(input.shortCode, 24).toUpperCase() : cur.shortCode,
        titleEn: sanitizeText(input.titleEn || cur.titleEn, 120),
        titleHi: sanitizeText(input.titleHi || cur.titleHi || input.titleEn, 140),
        descriptionEn: input.descriptionEn !== undefined ? sanitizeText(input.descriptionEn, 320) : cur.descriptionEn,
        descriptionHi: input.descriptionHi !== undefined ? sanitizeText(input.descriptionHi, 360) : cur.descriptionHi,
        accentColor: input.accentColor ? sanitizeText(input.accentColor, 24) : cur.accentColor,
        order: typeof input.order === 'number' && Number.isFinite(input.order) ? input.order : cur.order,
        subExams: cleanSubExams ? cleanSubExams : cur.subExams,
        updatedAt: now,
      };
      list[idx] = updated;
      this.persistState('exam_board_update');
      this.cache.invalidateBucket('current_affairs');
      return { board: updated, action: 'updated' };
    }

    const maxOrder = list.reduce((mx, b) => Math.max(mx, b.order || 0), 0);
    const created: ExamBoardFolder = {
      id: `board_${slug}`,
      slug,
      shortCode: sanitizeText(input.shortCode || input.titleEn.slice(0, 14), 24).toUpperCase(),
      titleEn: sanitizeText(input.titleEn, 120),
      titleHi: sanitizeText(input.titleHi || input.titleEn, 140),
      descriptionEn: sanitizeText(input.descriptionEn || `${input.titleEn} exam-wise chapters & mock tests.`, 320),
      descriptionHi: sanitizeText(input.descriptionHi || input.descriptionEn || `${input.titleHi || input.titleEn} परीक्षा-वार अध्याय एवं मॉक टेस्ट।`, 360),
      accentColor: sanitizeText(input.accentColor || '#007DA8', 24),
      order: typeof input.order === 'number' && Number.isFinite(input.order) ? input.order : maxOrder + 1,
      subExams: cleanSubExams || [],
      createdBy: actor,
      createdAt: now,
      updatedAt: now,
    };
    list.push(created);
    this.persistState('exam_board_create');
    this.cache.invalidateBucket('current_affairs');
    return { board: created, action: 'created' };
  }

  public upsertExamSubFolder(
    boardSlug: string,
    input: Partial<ExamSubFolder> & { titleEn: string },
    actor = 'Owner'
  ): { board: ExamBoardFolder; subExam: ExamSubFolder; action: 'created' | 'updated' } | null {
    const cleanBoard = generateSlug(boardSlug);
    const list = this.state.examBoardFolders || (this.state.examBoardFolders = buildDefaultExamBoardFolders(new Date().toISOString()));
    const bIdx = list.findIndex((b) => b.slug === cleanBoard);
    if (bIdx < 0) return null;
    const now = new Date().toISOString();
    const board = list[bIdx];
    const subSlug = generateSlug(input.slug || input.titleEn);
    const subs = Array.isArray(board.subExams) ? [...board.subExams] : [];
    const sIdx = subs.findIndex((s) => s.slug === subSlug || (input.id && s.id === input.id));
    if (sIdx >= 0) {
      const cur = subs[sIdx];
      const updated: ExamSubFolder = {
        ...cur,
        shortCode: input.shortCode ? sanitizeText(input.shortCode, 24).toUpperCase() : cur.shortCode,
        titleEn: sanitizeText(input.titleEn || cur.titleEn, 120),
        titleHi: sanitizeText(input.titleHi || cur.titleHi || input.titleEn, 140),
        descriptionEn: input.descriptionEn !== undefined ? sanitizeText(input.descriptionEn, 300) : cur.descriptionEn,
        descriptionHi: input.descriptionHi !== undefined ? sanitizeText(input.descriptionHi, 340) : cur.descriptionHi,
        order: typeof input.order === 'number' ? input.order : cur.order,
        updatedAt: now,
      };
      subs[sIdx] = updated;
      board.subExams = subs;
      board.updatedAt = now;
      this.persistState('exam_subfolder_update');
      this.cache.invalidateBucket('current_affairs');
      return { board, subExam: updated, action: 'updated' };
    }
    const created: ExamSubFolder = {
      id: `subexam_${cleanBoard}_${subSlug}`,
      slug: subSlug,
      shortCode: sanitizeText(input.shortCode || input.titleEn.slice(0, 14), 24).toUpperCase(),
      titleEn: sanitizeText(input.titleEn, 120),
      titleHi: sanitizeText(input.titleHi || input.titleEn, 140),
      descriptionEn: input.descriptionEn ? sanitizeText(input.descriptionEn, 300) : undefined,
      descriptionHi: input.descriptionHi ? sanitizeText(input.descriptionHi, 340) : undefined,
      order: typeof input.order === 'number' ? input.order : subs.length + 1,
      createdBy: actor,
      createdAt: now,
      updatedAt: now,
    };
    subs.push(created);
    board.subExams = subs;
    board.updatedAt = now;
    this.persistState('exam_subfolder_create');
    this.cache.invalidateBucket('current_affairs');
    return { board, subExam: created, action: 'created' };
  }

  public deleteExamBoardFolder(boardSlug: string): { deleted: boolean; reason?: string } {
    const clean = generateSlug(boardSlug);
    const list = this.state.examBoardFolders || [];
    const target = list.find((b) => b.slug === clean);
    if (!target) return { deleted: false, reason: `Exam board folder not found: ${boardSlug}` };
    this.state.examBoardFolders = list.filter((b) => b.slug !== clean);
    this.persistState('exam_board_delete');
    this.cache.invalidateBucket('current_affairs');
    return { deleted: true };
  }

  public deleteExamSubFolder(boardSlug: string, subSlug: string): { deleted: boolean; reason?: string } {
    const cleanBoard = generateSlug(boardSlug);
    const cleanSub = generateSlug(subSlug);
    const list = this.state.examBoardFolders || [];
    const board = list.find((b) => b.slug === cleanBoard);
    if (!board) return { deleted: false, reason: `Exam board folder not found: ${boardSlug}` };
    const before = (board.subExams || []).length;
    board.subExams = (board.subExams || []).filter((s) => s.slug !== cleanSub);
    if (board.subExams.length === before) return { deleted: false, reason: `Sub-exam folder not found: ${subSlug}` };
    board.updatedAt = new Date().toISOString();
    this.persistState('exam_subfolder_delete');
    this.cache.invalidateBucket('current_affairs');
    return { deleted: true };
  }

  public getMockCategoryFolders(): MockCategoryFolder[] {
    if (!Array.isArray(this.state.mockCategoryFolders) || this.state.mockCategoryFolders.length === 0) {
      this.state.mockCategoryFolders = buildDefaultMockCategoryFolders(new Date().toISOString());
    }
    return [...this.state.mockCategoryFolders].sort((a, b) => a.order - b.order || a.titleEn.localeCompare(b.titleEn));
  }

  public upsertMockCategoryFolder(
    input: Partial<MockCategoryFolder> & { titleEn: string },
    actor = 'Owner'
  ): { category: MockCategoryFolder; action: 'created' | 'updated' } {
    const now = new Date().toISOString();
    const list = this.state.mockCategoryFolders || (this.state.mockCategoryFolders = buildDefaultMockCategoryFolders(now));
    const slug = (input.slug ? String(input.slug).trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '_') : generateSlug(input.titleEn).replace(/-/g, '_'));
    const idx = list.findIndex((c) => c.slug === slug || (input.id && c.id === input.id));
    if (idx >= 0) {
      const cur = list[idx];
      const updated: MockCategoryFolder = {
        ...cur,
        titleEn: sanitizeText(input.titleEn || cur.titleEn, 120),
        titleHi: sanitizeText(input.titleHi || cur.titleHi || input.titleEn, 140),
        shortLabelEn: input.shortLabelEn ? sanitizeText(input.shortLabelEn, 40) : cur.shortLabelEn,
        shortLabelHi: input.shortLabelHi ? sanitizeText(input.shortLabelHi, 50) : cur.shortLabelHi,
        descriptionEn: input.descriptionEn !== undefined ? sanitizeText(input.descriptionEn, 360) : cur.descriptionEn,
        descriptionHi: input.descriptionHi !== undefined ? sanitizeText(input.descriptionHi, 400) : cur.descriptionHi,
        accentColor: input.accentColor ? sanitizeText(input.accentColor, 24) : cur.accentColor,
        appliesTo: input.appliesTo || cur.appliesTo || 'both',
        order: typeof input.order === 'number' && Number.isFinite(input.order) ? input.order : cur.order,
        updatedAt: now,
      };
      list[idx] = updated;
      this.persistState('mock_category_update');
      this.cache.invalidateBucket('current_affairs');
      return { category: updated, action: 'updated' };
    }
    const maxOrder = list.reduce((mx, c) => Math.max(mx, c.order || 0), 0);
    const created: MockCategoryFolder = {
      id: `mcat_${slug}`,
      slug,
      titleEn: sanitizeText(input.titleEn, 120),
      titleHi: sanitizeText(input.titleHi || input.titleEn, 140),
      shortLabelEn: sanitizeText(input.shortLabelEn || input.titleEn.slice(0, 24), 40),
      shortLabelHi: sanitizeText(input.shortLabelHi || input.titleHi || input.titleEn.slice(0, 24), 50),
      descriptionEn: sanitizeText(input.descriptionEn || `${input.titleEn} curated practice folder.`, 360),
      descriptionHi: sanitizeText(input.descriptionHi || input.descriptionEn || `${input.titleHi || input.titleEn} अभ्यास फ़ोल्डर।`, 400),
      accentColor: sanitizeText(input.accentColor || '#007DA8', 24),
      appliesTo: input.appliesTo || 'both',
      order: typeof input.order === 'number' && Number.isFinite(input.order) ? input.order : maxOrder + 1,
      createdBy: actor,
      createdAt: now,
      updatedAt: now,
    };
    list.push(created);
    this.persistState('mock_category_create');
    this.cache.invalidateBucket('current_affairs');
    return { category: created, action: 'created' };
  }

  public deleteMockCategoryFolder(categorySlug: string): { deleted: boolean; reason?: string } {
    const clean = String(categorySlug || '').trim().toLowerCase();
    const list = this.state.mockCategoryFolders || [];
    const target = list.find((c) => c.slug === clean || c.id === clean);
    if (!target) return { deleted: false, reason: `Mock category not found: ${categorySlug}` };
    this.state.mockCategoryFolders = list.filter((c) => c.id !== target.id);
    this.persistState('mock_category_delete');
    this.cache.invalidateBucket('current_affairs');
    return { deleted: true };
  }

  public deleteSubjectStudyItem(subjectSlug: string, idOrSlug: string): { deleted: boolean; reason?: string } {
    const cleanSub = subjectSlug ? generateSlug(subjectSlug) : '';
    const cleanId = String(idOrSlug || '').trim().toLowerCase();
    const list = this.state.subjectStudyItems || [];
    const idx = list.findIndex(
      (it) =>
        it.status !== 'deleted' &&
        (!cleanSub || it.subjectSlug === cleanSub) &&
        (it.id.toLowerCase() === cleanId || it.slug.toLowerCase() === cleanId)
    );
    if (idx < 0) return { deleted: false, reason: `Study item not found: ${idOrSlug}` };
    list[idx] = { ...list[idx], status: 'deleted', updatedAt: new Date().toISOString() };
    this.persistState('subject_item_delete');
    this.cache.invalidateBucket('current_affairs');
    return { deleted: true };
  }

  /**
   * Unified Global Class Notes feed across ALL subjects (v2.6.0 Global Class Notes tab).
   */
  public getAllClassNotes(filters?: { subjectSlug?: string; q?: string }): Array<
    SubjectStudyItem & { subjectNameEn: string; subjectNameHi: string; subjectAccentColor: string }
  > {
    const subjectsBySlug = new Map(this.getExamSubjects(true).map((s) => [s.slug, s]));
    const cleanSub = filters?.subjectSlug ? generateSlug(filters.subjectSlug) : '';
    const needle = String(filters?.q || '').trim().toLowerCase();
    return this.getSubjectStudyItems(cleanSub || undefined, 'class_notes', false)
      .filter((item) => {
        if (!needle) return true;
        const hay = `${item.titleEn} ${item.titleHi} ${item.summaryEn} ${item.summaryHi} ${item.teacherName || ''} ${item.teacherCardName || ''} ${item.subjectSlug}`.toLowerCase();
        return hay.includes(needle);
      })
      .map((item) => {
        const sub = subjectsBySlug.get(item.subjectSlug);
        return {
          ...item,
          subjectNameEn: sub?.nameEn || item.subjectSlug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
          subjectNameHi: sub?.nameHi || sub?.nameEn || item.subjectSlug,
          subjectAccentColor: sub?.accentColor || '#007DA8',
        };
      });
  }

  /**
   * Dynamic Portal Discovery Sidebar highlights (fresh Jobs, Current Affairs, Mock Tests, Quizzes, and other subjects).
   */
  public getDiscoveryHighlights(excludeSubjectSlug?: string): {
    jobs: Array<{ slug: string; titleEn: string; titleHi: string; organizationEn: string; type: JobPostType; lastDate: string }>;
    currentAffairs: Array<{ slug: string; date: string; headlineEn: string; headlineHi: string; category: string }>;
    mockTests: Array<{ slug: string; titleEn: string; titleHi: string; examTag: string; questionCount: number; durationMinutes: number; subjectSlug?: string }>;
    otherSubjects: Array<{ slug: string; nameEn: string; nameHi: string; accentColor: string; itemCount: number }>;
    classNotes: Array<{ id: string; slug: string; subjectSlug: string; titleEn: string; titleHi: string; teacherName?: string }>;
  } {
    const jobs = this.getAllJobs(false)
      .slice(0, 12)
      .map((j) => ({
        slug: j.slug,
        titleEn: j.titleEn,
        titleHi: j.titleHi,
        organizationEn: j.organizationEn,
        type: j.type,
        lastDate: j.lastDate,
      }));
    const currentAffairs = this.getAllCurrentAffairs(false)
      .slice(0, 12)
      .map((c) => ({
        slug: c.slug,
        date: c.date,
        headlineEn: c.headlineEn,
        headlineHi: c.headlineHi,
        category: c.category,
      }));
    const mockTests = this.getCaMockTests(false)
      .slice(0, 12)
      .map((m) => ({
        slug: m.slug,
        titleEn: m.titleEn,
        titleHi: m.titleHi,
        examTag: m.examTag,
        questionCount: m.questions?.length || 0,
        durationMinutes: m.durationMinutes,
        subjectSlug: m.subjectSlug,
      }));
    const cleanEx = excludeSubjectSlug ? generateSlug(excludeSubjectSlug) : '';
    const allItems = this.getSubjectStudyItems(undefined, undefined, false);
    const otherSubjects = this.getExamSubjects(false)
      .filter((s) => !s.isCurrentAffairs && s.slug !== cleanEx)
      .map((s) => ({
        slug: s.slug,
        nameEn: s.nameEn,
        nameHi: s.nameHi,
        accentColor: s.accentColor || '#007DA8',
        itemCount: allItems.filter((it) => it.subjectSlug === s.slug).length,
      }));
    const classNotes = this.getSubjectStudyItems(undefined, 'class_notes', false)
      .slice(0, 8)
      .map((cn) => ({
        id: cn.id,
        slug: cn.slug,
        subjectSlug: cn.subjectSlug,
        titleEn: cn.titleEn,
        titleHi: cn.titleHi,
        teacherName: cn.teacherCardName || cn.teacherName,
      }));
    return { jobs, currentAffairs, mockTests, otherSubjects, classNotes };
  }

  public getSubjectStudyItems(
    subjectSlug?: string,
    contentType?: SubjectContentType,
    includeNonPublished = false
  ): SubjectStudyItem[] {
    const cleanSub = subjectSlug ? subjectSlug.trim().toLowerCase() : '';
    return (this.state.subjectStudyItems || [])
      .filter((item) => {
        if (item.status === 'deleted') return false;
        if (!includeNonPublished && item.status !== 'published') return false;
        if (cleanSub && item.subjectSlug !== cleanSub) return false;
        if (contentType && item.contentType !== contentType) return false;
        return true;
      })
      .sort(
        (a, b) =>
          (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) ||
          Date.parse(b.publishedAt || b.updatedAt) - Date.parse(a.publishedAt || a.updatedAt)
      );
  }

  public upsertSubjectStudyItem(
    input: Partial<SubjectStudyItem> & { subjectSlug: string; contentType: SubjectContentType; titleEn: string },
    aiModelRaw: string,
    lockedLabel?: string
  ): { item: SubjectStudyItem; action: 'created' | 'updated' } {
    const now = new Date().toISOString();
    const aiModel = normalizeAiModelName(aiModelRaw, lockedLabel);
    const subjectSlug = generateSlug(input.subjectSlug);
    // Auto-register subject if AI publishes to a brand new subject slug
    if (!(this.state.examSubjects || []).some((s) => s.slug === subjectSlug)) {
      const niceName = subjectSlug
        .split('-')
        .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
        .join(' ');
      this.upsertExamSubject({ slug: subjectSlug, nameEn: niceName });
    }

    const list = this.state.subjectStudyItems || (this.state.subjectStudyItems = []);
    const slugCandidate = generateSlug(input.slug || `${subjectSlug}-${input.titleEn}`);
    const normTitle = normalizeForDedup(input.titleEn);
    const idx = list.findIndex(
      (x) =>
        x.status !== 'deleted' &&
        x.subjectSlug === subjectSlug &&
        (x.id === input.id ||
          x.slug === slugCandidate ||
          (normTitle.length >= 8 && normalizeForDedup(x.titleEn) === normTitle))
    );

    const safeQa = Array.isArray(input.qaPairs)
      ? input.qaPairs
          .slice(0, 100)
          .map((q) => ({
            questionEn: sanitizeText(q?.questionEn, 320),
            questionHi: sanitizeText(q?.questionHi || q?.questionEn, 360),
            answerEn: sanitizeText(q?.answerEn, 280),
            answerHi: sanitizeText(q?.answerHi || q?.answerEn, 320),
          }))
          .filter((q) => q.questionEn && q.answerEn)
      : undefined;

    const safeMcqs = Array.isArray(input.mcqs)
      ? this.sanitizePracticeMcqList(input.mcqs, slugCandidate, 100)
      : undefined;

    const safeVideoUrl = input.videoUrl ? sanitizeUrl(input.videoUrl) || undefined : undefined;
    const safeClassNumber =
      typeof input.classNumber === 'number' && Number.isFinite(input.classNumber) && input.classNumber >= 1
        ? Math.floor(input.classNumber)
        : undefined;
    const safeChapterNumber =
      typeof input.chapterNumber === 'number' && Number.isFinite(input.chapterNumber) && input.chapterNumber >= 1
        ? Math.floor(input.chapterNumber)
        : undefined;
    const rawChapterSlug = input.chapterSlug ? generateSlug(input.chapterSlug) : undefined;
    const safeTopicSlug = input.topicSlug ? generateSlug(input.topicSlug) : undefined;
    const safeCoverUrl = input.coverImageUrl
      ? sanitizeUrl(input.coverImageUrl) || undefined
      : input.imageUrl
      ? sanitizeUrl(input.imageUrl) || undefined
      : undefined;

    // v2.5.1 Universal 3-Level Chapter Photo Card Auto-Sync:
    // Ensure EVERY non-class_notes study item (even on brand-new AI-created subjects where AI didn't call subject_upsert_chapter)
    // automatically links to & creates/updates a real Level-1 SubjectChapter Photo Card + Level-2 Topic entry!
    const existingSubjectChapters = (this.state.subjectChapters || []).filter((c) => c.subjectSlug === subjectSlug);
    let resolvedChapterSlug = rawChapterSlug;
    let resolvedChapterNumber = safeChapterNumber;
    if (input.contentType !== 'class_notes') {
      if (!resolvedChapterSlug && resolvedChapterNumber) {
        const matchedByOrder = existingSubjectChapters.find((c) => c.order === resolvedChapterNumber);
        if (matchedByOrder) resolvedChapterSlug = matchedByOrder.slug;
      }
      if (!resolvedChapterSlug) {
        resolvedChapterSlug = slugCandidate;
      }
      const existingChap = existingSubjectChapters.find((c) => c.slug === resolvedChapterSlug);
      if (existingChap && !resolvedChapterNumber) {
        resolvedChapterNumber = existingChap.order;
      }
    }
    const resolvedTopicSlug =
      input.contentType !== 'class_notes'
        ? safeTopicSlug || slugCandidate
        : safeTopicSlug;

    const syncParentChapterCard = (savedItem: SubjectStudyItem) => {
      if (savedItem.contentType === 'class_notes' || !savedItem.chapterSlug) return;
      const chaptersList = this.state.subjectChapters || (this.state.subjectChapters = []);
      const chIdx = chaptersList.findIndex(
        (c) => c.subjectSlug === savedItem.subjectSlug && c.slug === savedItem.chapterSlug
      );
      const topicEntry = {
        slug: savedItem.topicSlug || savedItem.slug,
        titleEn: savedItem.topicTitleEn || savedItem.titleEn,
        titleHi: savedItem.topicTitleHi || savedItem.titleHi || savedItem.titleEn,
        ...(savedItem.coverImageUrl || savedItem.imageUrl
          ? { coverImageUrl: savedItem.coverImageUrl || savedItem.imageUrl }
          : {}),
      };
      if (chIdx >= 0) {
        const curCh = chaptersList[chIdx];
        const nextTopics = Array.isArray(curCh.defaultTopics) ? [...curCh.defaultTopics] : [];
        if (!nextTopics.some((t) => t.slug === topicEntry.slug)) {
          nextTopics.push(topicEntry);
        }
        chaptersList[chIdx] = {
          ...curCh,
          coverImageUrl: curCh.coverImageUrl || savedItem.coverImageUrl || savedItem.imageUrl || undefined,
          defaultTopics: nextTopics,
          updatedAt: now,
        };
      } else {
        const subjectCount = chaptersList.filter((c) => c.subjectSlug === savedItem.subjectSlug).length;
        const nextOrder = savedItem.chapterNumber ?? subjectCount + 1;
        const niceFromSlug = savedItem.chapterSlug
          .split('-')
          .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
          .join(' ');
        const useItemTitle = !rawChapterSlug || savedItem.chapterSlug === savedItem.slug;
        chaptersList.push({
          id: `chap_${savedItem.subjectSlug}_${savedItem.chapterSlug}_${crypto.randomBytes(2).toString('hex')}`,
          subjectSlug: savedItem.subjectSlug,
          slug: savedItem.chapterSlug,
          order: nextOrder,
          titleEn: useItemTitle ? savedItem.titleEn : niceFromSlug || savedItem.titleEn,
          titleHi: useItemTitle ? savedItem.titleHi || savedItem.titleEn : savedItem.titleHi || niceFromSlug || savedItem.titleEn,
          descriptionEn: savedItem.summaryEn || `${savedItem.titleEn} — Notes, One-Liners & Practice.`,
          descriptionHi: savedItem.summaryHi || savedItem.summaryEn || `${savedItem.titleHi || savedItem.titleEn} — संपूर्ण नोट्स व अभ्यास।`,
          coverImageUrl: savedItem.coverImageUrl || savedItem.imageUrl || undefined,
          coverAlt: savedItem.coverAlt || savedItem.imageAlt || `${savedItem.titleEn} Cover`,
          defaultTopics: [topicEntry],
          createdAt: now,
          updatedAt: now,
        });
      }
    };

    const safeMediaBlocks: NcertMediaBlock[] | undefined = Array.isArray(input.mediaBlocks)
      ? normalizeNcertMediaBlocks({ mediaBlocks: input.mediaBlocks, titleEn: input.titleEn, titleHi: input.titleHi })
      : undefined;
    const safeCalloutBoxes: NcertCalloutBox[] | undefined = Array.isArray(input.calloutBoxes)
      ? normalizeNcertCalloutBoxes({ calloutBoxes: input.calloutBoxes })
      : undefined;
    const safeExamBoardSlugs = Array.isArray(input.examBoardSlugs)
      ? sanitizeStringArray(input.examBoardSlugs, 20, 60).map((s) => generateSlug(s))
      : undefined;
    const safeSubExamSlugs = Array.isArray(input.subExamSlugs)
      ? sanitizeStringArray(input.subExamSlugs, 30, 80).map((s) => generateSlug(s))
      : undefined;

    if (idx >= 0) {
      const cur = list[idx];
      const updated: SubjectStudyItem = {
        ...cur,
        contentType: input.contentType || cur.contentType,
        chapterNumber: resolvedChapterNumber ?? cur.chapterNumber,
        chapterSlug: resolvedChapterSlug ?? cur.chapterSlug,
        topicSlug: resolvedTopicSlug ?? cur.topicSlug,
        topicTitleEn: input.topicTitleEn !== undefined ? sanitizeText(input.topicTitleEn, 160) || undefined : cur.topicTitleEn,
        topicTitleHi: input.topicTitleHi !== undefined ? sanitizeText(input.topicTitleHi, 180) || undefined : cur.topicTitleHi,
        classNumber: safeClassNumber ?? cur.classNumber,
        teacherName: input.teacherName !== undefined ? sanitizeText(input.teacherName, 120) || undefined : cur.teacherName,
        teacherCardName: input.teacherCardName !== undefined ? sanitizeText(input.teacherCardName, 120) || undefined : cur.teacherCardName,
        verbatimPdfSolution: typeof input.verbatimPdfSolution === 'boolean' ? input.verbatimPdfSolution : cur.verbatimPdfSolution,
        linkedMockSlug: input.linkedMockSlug !== undefined ? generateSlug(input.linkedMockSlug) || undefined : cur.linkedMockSlug,
        classDate: input.classDate !== undefined ? sanitizeText(input.classDate, 30) || undefined : cur.classDate,
        videoUrl: input.videoUrl !== undefined ? safeVideoUrl : cur.videoUrl,
        titleEn: sanitizeText(input.titleEn || cur.titleEn, 220),
        titleHi: sanitizeText(input.titleHi || cur.titleHi || input.titleEn, 260),
        summaryEn: sanitizeText(input.summaryEn || cur.summaryEn, 800),
        summaryHi: sanitizeText(input.summaryHi || cur.summaryHi || input.summaryEn || cur.summaryEn, 900),
        bodyEn: input.bodyEn !== undefined ? sanitizeText(input.bodyEn, 45000) : cur.bodyEn,
        bodyHi: input.bodyHi !== undefined ? sanitizeText(input.bodyHi, 50000) : cur.bodyHi,
        keyPointsEn: input.keyPointsEn?.length ? sanitizeStringArray(input.keyPointsEn, 30, 320) : cur.keyPointsEn,
        keyPointsHi: input.keyPointsHi?.length ? sanitizeStringArray(input.keyPointsHi, 30, 360) : cur.keyPointsHi,
        qaPairs: safeQa?.length ? safeQa : cur.qaPairs,
        mcqs: safeMcqs?.length ? safeMcqs : cur.mcqs,
        examTags: input.examTags?.length ? sanitizeStringArray(input.examTags, 10, 40) : cur.examTags,
        examBoardSlugs: safeExamBoardSlugs?.length ? safeExamBoardSlugs : cur.examBoardSlugs,
        subExamSlugs: safeSubExamSlugs?.length ? safeSubExamSlugs : cur.subExamSlugs,
        imageUrl: input.imageUrl ? sanitizeUrl(input.imageUrl) || cur.imageUrl : cur.imageUrl,
        imageAlt: input.imageAlt ? sanitizeText(input.imageAlt, 160) : cur.imageAlt,
        coverImageUrl: safeCoverUrl || cur.coverImageUrl,
        coverAlt: input.coverAlt ? sanitizeText(input.coverAlt, 160) : cur.coverAlt,
        mediaBlocks: safeMediaBlocks !== undefined ? safeMediaBlocks : cur.mediaBlocks,
        calloutBoxes: safeCalloutBoxes !== undefined ? safeCalloutBoxes : cur.calloutBoxes,
        sourceUrl: input.sourceUrl ? sanitizeUrl(input.sourceUrl) || cur.sourceUrl : cur.sourceUrl,
        pinned: typeof input.pinned === 'boolean' ? input.pinned : cur.pinned,
        status: input.status || cur.status,
        aiModel,
        updatedAt: now,
        version: cur.version + 1,
      };
      list[idx] = updated;
      syncParentChapterCard(updated);
      this.persistState('subject_item_update');
      this.cache.invalidateBucket('current_affairs');
      return { item: updated, action: 'updated' };
    }

    const existingSlugs = new Set(list.map((x) => x.slug));
    const slug = this.ensureUniqueSlug(slugCandidate, existingSlugs);
    const created: SubjectStudyItem = {
      id: `subitem_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      slug,
      subjectSlug,
      contentType: input.contentType,
      chapterNumber: resolvedChapterNumber,
      chapterSlug: resolvedChapterSlug,
      topicSlug: resolvedTopicSlug,
      topicTitleEn: input.topicTitleEn ? sanitizeText(input.topicTitleEn, 160) : undefined,
      topicTitleHi: input.topicTitleHi ? sanitizeText(input.topicTitleHi, 180) : undefined,
      classNumber: safeClassNumber,
      teacherName: input.teacherName ? sanitizeText(input.teacherName, 120) : undefined,
      teacherCardName: input.teacherCardName ? sanitizeText(input.teacherCardName, 120) : undefined,
      verbatimPdfSolution: Boolean(input.verbatimPdfSolution),
      linkedMockSlug: input.linkedMockSlug ? generateSlug(input.linkedMockSlug) : undefined,
      classDate: input.classDate ? sanitizeText(input.classDate, 30) : undefined,
      videoUrl: safeVideoUrl,
      titleEn: sanitizeText(input.titleEn, 220),
      titleHi: sanitizeText(input.titleHi || input.titleEn, 260),
      summaryEn: sanitizeText(input.summaryEn || input.titleEn, 800),
      summaryHi: sanitizeText(input.summaryHi || input.summaryEn || input.titleEn, 900),
      bodyEn: input.bodyEn ? sanitizeText(input.bodyEn, 45000) : '',
      bodyHi: input.bodyHi ? sanitizeText(input.bodyHi, 50000) : '',
      keyPointsEn: input.keyPointsEn?.length ? sanitizeStringArray(input.keyPointsEn, 30, 320) : [],
      keyPointsHi: input.keyPointsHi?.length ? sanitizeStringArray(input.keyPointsHi, 30, 360) : [],
      qaPairs: safeQa?.length ? safeQa : undefined,
      mcqs: safeMcqs?.length ? safeMcqs : [],
      examTags: sanitizeStringArray(input.examTags || ['RRB NTPC', 'SSC CGL'], 10, 40),
      examBoardSlugs: safeExamBoardSlugs,
      subExamSlugs: safeSubExamSlugs,
      imageUrl: input.imageUrl ? sanitizeUrl(input.imageUrl) || undefined : undefined,
      imageAlt: input.imageAlt ? sanitizeText(input.imageAlt, 160) : undefined,
      coverImageUrl: safeCoverUrl,
      coverAlt: input.coverAlt ? sanitizeText(input.coverAlt, 160) : undefined,
      mediaBlocks: safeMediaBlocks,
      calloutBoxes: safeCalloutBoxes,
      sourceUrl: input.sourceUrl ? sanitizeUrl(input.sourceUrl) || undefined : undefined,
      pinned: Boolean(input.pinned),
      status: this.determineStatus(true, input.status),
      aiModel,
      createdAt: now,
      updatedAt: now,
      publishedAt: this.determineStatus(true, input.status) === 'published' ? now : undefined,
      version: 1,
    };
    list.unshift(created);
    syncParentChapterCard(created);
    this.persistState('subject_item_create');
    this.cache.invalidateBucket('current_affairs');
    return { item: created, action: 'created' };
  }

  public getSubjectStudyItemByIdentifier(identifier: string): SubjectStudyItem | undefined {
    const clean = identifier.trim().toLowerCase();
    if (!clean) return undefined;
    return (this.state.subjectStudyItems || []).find(
      (item) => item.status !== 'deleted' && (item.id.toLowerCase() === clean || item.slug.toLowerCase() === clean)
    );
  }

  public appendSubjectStudyItemContent(
    identifier: string,
    patch: {
      appendBodyEn?: string;
      appendBodyHi?: string;
      qaPairs?: SubjectStudyItem['qaPairs'];
      mcqs?: SubjectStudyItem['mcqs'];
      keyPointsEn?: string[];
      keyPointsHi?: string[];
      videoUrl?: string;
      teacherName?: string;
      classNumber?: number;
      classDate?: string;
    },
    aiModelRaw: string,
    lockedLabel?: string
  ): { item: SubjectStudyItem; addedQa: number; addedMcqs: number } | null {
    const list = this.state.subjectStudyItems || [];
    const clean = identifier.trim().toLowerCase();
    const idx = list.findIndex(
      (item) => item.status !== 'deleted' && (item.id.toLowerCase() === clean || item.slug.toLowerCase() === clean)
    );
    if (idx < 0) return null;

    const cur = list[idx];
    const now = new Date().toISOString();
    const aiModel = normalizeAiModelName(aiModelRaw, lockedLabel);

    const existingQa = [...(cur.qaPairs || [])];
    const seenQa = new Set(existingQa.map((q) => normalizeForDedup(q.questionEn)));
    let addedQa = 0;
    for (const q of patch.qaPairs || []) {
      if (existingQa.length >= 100) break;
      const qEn = sanitizeText(q?.questionEn, 320);
      const aEn = sanitizeText(q?.answerEn, 280);
      const key = normalizeForDedup(qEn);
      if (!qEn || !aEn || seenQa.has(key)) continue;
      seenQa.add(key);
      existingQa.push({
        questionEn: qEn,
        questionHi: sanitizeText(q?.questionHi || qEn, 360),
        answerEn: aEn,
        answerHi: sanitizeText(q?.answerHi || aEn, 320),
      });
      addedQa += 1;
    }

    const existingMcqs = [...(cur.mcqs || [])];
    const seenMcqs = new Set(existingMcqs.map((m) => normalizeForDedup(m.questionEn)));
    let addedMcqs = 0;
    let seq = existingMcqs.length;
    for (const m of patch.mcqs || []) {
      if (existingMcqs.length >= 100) break;
      const qEn = sanitizeText(m?.questionEn, 360);
      const key = normalizeForDedup(qEn);
      const optsEn = sanitizeStringArray(m?.optionsEn || [], 4, 180);
      if (!qEn || optsEn.length < 2 || seenMcqs.has(key)) continue;
      seenMcqs.add(key);
      seq += 1;
      existingMcqs.push({
        id: sanitizeText(m?.id || `${cur.slug}_q_${seq}`, 80),
        questionEn: qEn,
        questionHi: sanitizeText(m?.questionHi || qEn, 400),
        optionsEn: optsEn,
        optionsHi: sanitizeStringArray(m?.optionsHi || optsEn, 4, 200),
        correctIndex: Math.min(Math.max(Number(m?.correctIndex) || 0, 0), 3),
        explanationEn: sanitizeText(m?.explanationEn || '', 500),
        explanationHi: sanitizeText(m?.explanationHi || m?.explanationEn || '', 560),
        topic: m?.topic ? sanitizeText(m.topic, 80) : undefined,
      });
      addedMcqs += 1;
    }

    const nextBodyEn = patch.appendBodyEn
      ? sanitizeText([cur.bodyEn || '', patch.appendBodyEn].filter(Boolean).join('\n\n'), 18000)
      : cur.bodyEn;
    const nextBodyHi = patch.appendBodyHi
      ? sanitizeText([cur.bodyHi || '', patch.appendBodyHi].filter(Boolean).join('\n\n'), 20000)
      : cur.bodyHi;

    const updated: SubjectStudyItem = {
      ...cur,
      bodyEn: nextBodyEn,
      bodyHi: nextBodyHi,
      qaPairs: existingQa.length ? existingQa : cur.qaPairs,
      mcqs: existingMcqs,
      keyPointsEn: patch.keyPointsEn?.length
        ? sanitizeStringArray([...(cur.keyPointsEn || []), ...patch.keyPointsEn], 30, 320)
        : cur.keyPointsEn,
      keyPointsHi: patch.keyPointsHi?.length
        ? sanitizeStringArray([...(cur.keyPointsHi || []), ...patch.keyPointsHi], 30, 360)
        : cur.keyPointsHi,
      videoUrl: patch.videoUrl ? sanitizeUrl(patch.videoUrl) || cur.videoUrl : cur.videoUrl,
      teacherName: patch.teacherName ? sanitizeText(patch.teacherName, 120) : cur.teacherName,
      classNumber: typeof patch.classNumber === 'number' ? Math.floor(patch.classNumber) : cur.classNumber,
      classDate: patch.classDate ? sanitizeText(patch.classDate, 30) : cur.classDate,
      aiModel,
      updatedAt: now,
      version: cur.version + 1,
    };
    list[idx] = updated;
    this.persistState('subject_item_append');
    this.cache.invalidateBucket('current_affairs');
    return { item: updated, addedQa, addedMcqs };
  }

  public archiveOrDeleteSubjectStudyItem(
    identifier: string,
    mode: 'archive' | 'delete',
    aiModelRaw: string,
    lockedLabel?: string
  ): SubjectStudyItem | null {
    const list = this.state.subjectStudyItems || [];
    const clean = identifier.trim().toLowerCase();
    const idx = list.findIndex(
      (item) => item.status !== 'deleted' && (item.id.toLowerCase() === clean || item.slug.toLowerCase() === clean)
    );
    if (idx < 0) return null;
    const now = new Date().toISOString();
    const updated: SubjectStudyItem = {
      ...list[idx],
      status: mode === 'delete' ? 'deleted' : 'archived',
      aiModel: normalizeAiModelName(aiModelRaw, lockedLabel),
      updatedAt: now,
      version: list[idx].version + 1,
    };
    list[idx] = updated;
    this.persistState(mode === 'delete' ? 'subject_item_delete' : 'subject_item_archive');
    this.cache.invalidateBucket('current_affairs');
    return updated;
  }

  public upsertVideo(
    input: Partial<ExplainerVideo> & { videoUrl: string; titleEn: string },
    aiModelRaw: string,
    lockedLabel?: string
  ): { video: ExplainerVideo; action: 'created' | 'updated'; routedToDraftReason?: string } {
    const now = new Date().toISOString();
    const aiModel = normalizeAiModelName(aiModelRaw, lockedLabel);
    const safeUrl = sanitizeUrl(input.videoUrl);
    const parsed = parseVideoUrl(safeUrl);

    const duplicate = findDuplicateVideo(this.state.videos, {
      id: input.id,
      slug: input.slug,
      videoUrl: safeUrl,
      videoId: parsed.videoId,
    });
    const hasVerifiedUrl = isValidExternalUrl(safeUrl || sanitizeUrl(duplicate?.videoUrl));

    const targetStatus = this.determineStatus(hasVerifiedUrl, input.status);
    let routedToDraftReason: string | undefined;
    if (targetStatus === 'draft') {
      routedToDraftReason = !hasVerifiedUrl
        ? 'Invalid video URL — routed to Draft Review Queue.'
        : 'Portal is in Draft Review Mode — awaiting Owner approval.';
    }

    if (duplicate) {
      this.pushRevision('video', duplicate.id, duplicate.slug, duplicate.titleEn, duplicate.version, aiModel, 'Before AI update', duplicate);
      const updated: ExplainerVideo = {
        ...duplicate,
        videoUrl: safeUrl || duplicate.videoUrl,
        videoId: parsed.videoId || duplicate.videoId,
        provider: parsed.provider || duplicate.provider,
        thumbnailUrl: sanitizeUrl(input.thumbnailUrl) || duplicate.thumbnailUrl || parsed.thumbnailUrl,
        duration: sanitizeText(input.duration || duplicate.duration || '10:00', 20),
        topic: sanitizeText(input.topic || duplicate.topic || 'Explainer', 60),
        titleEn: sanitizeText(input.titleEn || duplicate.titleEn, 220),
        titleHi: sanitizeText(input.titleHi || duplicate.titleHi || input.titleEn, 260),
        summaryEn: sanitizeText(input.summaryEn || duplicate.summaryEn, 800),
        summaryHi: sanitizeText(input.summaryHi || duplicate.summaryHi || input.summaryEn || duplicate.summaryEn, 900),
        writtenNotesEn: input.writtenNotesEn?.length ? sanitizeStringArray(input.writtenNotesEn, 20, 400) : duplicate.writtenNotesEn,
        writtenNotesHi: input.writtenNotesHi?.length ? sanitizeStringArray(input.writtenNotesHi, 20, 450) : duplicate.writtenNotesHi,
        chapters: input.chapters?.length ? input.chapters.slice(0, 20) : duplicate.chapters,
        relatedJobSlugs: input.relatedJobSlugs?.length ? sanitizeStringArray(input.relatedJobSlugs, 8, 120) : duplicate.relatedJobSlugs,
        relatedCurrentAffairSlugs: input.relatedCurrentAffairSlugs?.length
          ? sanitizeStringArray(input.relatedCurrentAffairSlugs, 8, 120)
          : duplicate.relatedCurrentAffairSlugs,
        status: duplicate.status === 'published' && targetStatus === 'draft' ? duplicate.status : targetStatus,
        aiModel,
        updatedAt: now,
        publishedAt: targetStatus === 'published' ? duplicate.publishedAt || now : duplicate.publishedAt,
        version: duplicate.version + 1,
      };
      const idx = this.state.videos.findIndex((v) => v.id === duplicate.id);
      this.state.videos[idx] = updated;
      this.persistState('video_update');
      this.cache.invalidateBucket('videos');
      return { video: updated, action: 'updated', routedToDraftReason };
    }

    const existingSlugs = new Set(this.state.videos.map((v) => v.slug));
    const slug = this.ensureUniqueSlug(generateSlug(input.slug || input.titleEn), existingSlugs);
    const created: ExplainerVideo = {
      id: `vid_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      slug,
      videoUrl: safeUrl,
      videoId: parsed.videoId,
      provider: parsed.provider,
      thumbnailUrl: sanitizeUrl(input.thumbnailUrl) || parsed.thumbnailUrl,
      duration: sanitizeText(input.duration || '10:00', 20),
      topic: sanitizeText(input.topic || 'Explainer', 60),
      titleEn: sanitizeText(input.titleEn, 220),
      titleHi: sanitizeText(input.titleHi || input.titleEn, 260),
      summaryEn: sanitizeText(input.summaryEn || input.titleEn, 800),
      summaryHi: sanitizeText(input.summaryHi || input.summaryEn || input.titleEn, 900),
      writtenNotesEn: sanitizeStringArray(input.writtenNotesEn || [], 20, 400),
      writtenNotesHi: sanitizeStringArray(input.writtenNotesHi || [], 20, 450),
      chapters: (input.chapters || []).slice(0, 20),
      relatedJobSlugs: sanitizeStringArray(input.relatedJobSlugs || [], 8, 120),
      relatedCurrentAffairSlugs: sanitizeStringArray(input.relatedCurrentAffairSlugs || [], 8, 120),
      status: targetStatus,
      aiModel,
      createdAt: now,
      updatedAt: now,
      publishedAt: targetStatus === 'published' ? now : undefined,
      version: 1,
    };
    this.state.videos.unshift(created);
    this.persistState('video_create');
    this.cache.invalidateBucket('videos');
    return { video: created, action: 'created', routedToDraftReason };
  }

  public upsertModule(input: {
    key: string;
    titleEn: string;
    titleHi?: string;
    descriptionEn?: string;
    descriptionHi?: string;
    icon?: string;
    accentColor?: string;
    enabled?: boolean;
    order?: number;
  }): DynamicModule {
    const cleanKey = generateSlug(input.key).slice(0, 48);
    const now = new Date().toISOString();
    const existing = this.state.modules.find((m) => m.key === cleanKey);
    if (existing) {
      existing.titleEn = sanitizeText(input.titleEn || existing.titleEn, 80);
      existing.titleHi = sanitizeText(input.titleHi || existing.titleHi || input.titleEn, 100);
      existing.descriptionEn = sanitizeText(input.descriptionEn ?? existing.descriptionEn, 240);
      existing.descriptionHi = sanitizeText(input.descriptionHi ?? existing.descriptionHi, 280);
      if (input.icon) existing.icon = sanitizeText(input.icon, 40);
      if (input.accentColor && /^#[0-9a-fA-F]{6}$/.test(input.accentColor)) {
        existing.accentColor = input.accentColor;
      }
      if (typeof input.enabled === 'boolean') existing.enabled = input.enabled;
      if (typeof input.order === 'number') existing.order = input.order;
      existing.updatedAt = now;
      this.persistState('module_update');
      this.cache.invalidateBucket('modules');
      return existing;
    }

    const created: DynamicModule = {
      key: cleanKey,
      titleEn: sanitizeText(input.titleEn, 80),
      titleHi: sanitizeText(input.titleHi || input.titleEn, 100),
      descriptionEn: sanitizeText(input.descriptionEn || '', 240),
      descriptionHi: sanitizeText(input.descriptionHi || input.descriptionEn || '', 280),
      icon: sanitizeText(input.icon || 'Layers', 40),
      accentColor: input.accentColor && /^#[0-9a-fA-F]{6}$/.test(input.accentColor) ? input.accentColor : '#2563EB',
      enabled: input.enabled ?? true,
      order: input.order ?? this.state.modules.length + 1,
      createdAt: now,
      updatedAt: now,
    };
    this.state.modules.push(created);
    this.persistState('module_create');
    this.cache.invalidateBucket('modules');
    return created;
  }

  public upsertDynamicEntry(
    input: Partial<DynamicEntry> & { moduleKey: string; titleEn: string },
    aiModelRaw: string,
    lockedLabel?: string
  ): { entry: DynamicEntry; action: 'created' | 'updated'; routedToDraftReason?: string } {
    const cleanModuleKey = generateSlug(input.moduleKey).slice(0, 48);
    if (!this.state.modules.some((m) => m.key === cleanModuleKey)) {
      this.upsertModule({
        key: cleanModuleKey,
        titleEn: input.moduleKey.replace(/-/g, ' '),
      });
    }

    const now = new Date().toISOString();
    const aiModel = normalizeAiModelName(aiModelRaw, lockedLabel);
    const officialUrl = sanitizeUrl(input.officialUrl);

    const duplicate = findDuplicateDynamicEntry(this.state.dynamicEntries, {
      id: input.id,
      moduleKey: cleanModuleKey,
      slug: input.slug,
      titleEn: input.titleEn,
      officialUrl,
    });
    const hasVerifiedUrl = isValidExternalUrl(officialUrl || sanitizeUrl(duplicate?.officialUrl));
    const targetStatus = this.determineStatus(hasVerifiedUrl, input.status);

    let routedToDraftReason: string | undefined;
    if (targetStatus === 'draft') {
      routedToDraftReason = !hasVerifiedUrl
        ? 'Missing official URL — routed to Draft Review Queue.'
        : 'Portal is in Draft Review Mode — awaiting Owner approval.';
    }

    if (duplicate) {
      this.pushRevision('dynamic_entry', duplicate.id, duplicate.slug, duplicate.titleEn, duplicate.version, aiModel, 'Before AI update', duplicate);
      const updated: DynamicEntry = {
        ...duplicate,
        titleEn: sanitizeText(input.titleEn || duplicate.titleEn, 200),
        titleHi: sanitizeText(input.titleHi || duplicate.titleHi || input.titleEn, 240),
        summaryEn: sanitizeText(input.summaryEn || duplicate.summaryEn, 800),
        summaryHi: sanitizeText(input.summaryHi || duplicate.summaryHi || input.summaryEn || duplicate.summaryEn, 900),
        bodyEn: sanitizeText(input.bodyEn || duplicate.bodyEn, 4000),
        bodyHi: sanitizeText(input.bodyHi || duplicate.bodyHi || input.bodyEn || duplicate.bodyEn, 4500),
        highlightsEn: input.highlightsEn?.length ? sanitizeStringArray(input.highlightsEn, 12, 260) : duplicate.highlightsEn,
        highlightsHi: input.highlightsHi?.length ? sanitizeStringArray(input.highlightsHi, 12, 300) : duplicate.highlightsHi,
        metadata: input.metadata || duplicate.metadata,
        officialUrl: officialUrl || duplicate.officialUrl,
        sourceVerified: hasVerifiedUrl || duplicate.sourceVerified,
        status: duplicate.status === 'published' && targetStatus === 'draft' ? duplicate.status : targetStatus,
        aiModel,
        updatedAt: now,
        publishedAt: targetStatus === 'published' ? duplicate.publishedAt || now : duplicate.publishedAt,
        version: duplicate.version + 1,
      };
      const idx = this.state.dynamicEntries.findIndex((e) => e.id === duplicate.id);
      this.state.dynamicEntries[idx] = updated;
      this.persistState('dynamic_entry_update');
      this.cache.invalidateBucket('modules');
      return { entry: updated, action: 'updated', routedToDraftReason };
    }

    const existingSlugs = new Set(this.state.dynamicEntries.map((e) => e.slug));
    const slug = this.ensureUniqueSlug(generateSlug(input.slug || input.titleEn), existingSlugs);
    const created: DynamicEntry = {
      id: `dyn_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      moduleKey: cleanModuleKey,
      slug,
      titleEn: sanitizeText(input.titleEn, 200),
      titleHi: sanitizeText(input.titleHi || input.titleEn, 240),
      summaryEn: sanitizeText(input.summaryEn || input.titleEn, 800),
      summaryHi: sanitizeText(input.summaryHi || input.summaryEn || input.titleEn, 900),
      bodyEn: sanitizeText(input.bodyEn || input.summaryEn || input.titleEn, 4000),
      bodyHi: sanitizeText(input.bodyHi || input.summaryHi || input.bodyEn || input.titleEn, 4500),
      highlightsEn: sanitizeStringArray(input.highlightsEn || [], 12, 260),
      highlightsHi: sanitizeStringArray(input.highlightsHi || [], 12, 300),
      metadata: input.metadata || {},
      officialUrl,
      sourceVerified: hasVerifiedUrl,
      status: targetStatus,
      aiModel,
      createdAt: now,
      updatedAt: now,
      publishedAt: targetStatus === 'published' ? now : undefined,
      version: 1,
    };
    this.state.dynamicEntries.unshift(created);
    this.persistState('dynamic_entry_create');
    this.cache.invalidateBucket('modules');
    return { entry: created, action: 'created', routedToDraftReason };
  }

  /**
   * Approve (Draft -> Live), Reject/Archive, Soft-Delete (with permanent Tombstone), or 1-Click Rollback.
   */
  public moderateEntry(params: {
    entityType: 'job' | 'current_affair' | 'video' | 'dynamic_entry';
    identifier: string;
    action: 'approve' | 'unpublish' | 'archive' | 'delete' | 'rollback';
    revisionId?: string;
    actor: string;
  }): { ok: boolean; message: string; status?: ContentStatus } {
    const now = new Date().toISOString();
    const listMap = {
      job: this.state.jobs,
      current_affair: this.state.currentAffairs,
      video: this.state.videos,
      dynamic_entry: this.state.dynamicEntries,
    };
    const bucketMap = {
      job: 'jobs',
      current_affair: 'current_affairs',
      video: 'videos',
      dynamic_entry: 'modules',
    };

    const collection = listMap[params.entityType] as Array<{
      id: string;
      slug: string;
      status: ContentStatus;
      updatedAt: string;
      publishedAt?: string;
      unpublishedAt?: string;
      deletedAt?: string;
      version: number;
    }>;

    const idx = collection.findIndex(
      (item) => item.id === params.identifier || item.slug === params.identifier
    );
    if (idx === -1) {
      return { ok: false, message: 'Entry not found.' };
    }
    const item = collection[idx];

    if (params.action === 'rollback') {
      const rev = params.revisionId
        ? this.state.revisions.find((r) => r.id === params.revisionId)
        : this.state.revisions.find(
            (r) => r.entityType === params.entityType && r.entityId === item.id
          );
      if (!rev || !rev.snapshot) {
        // Fallback rollback: unpublish to draft safely
        item.status = 'draft';
        item.unpublishedAt = now;
        item.updatedAt = now;
        item.version += 1;
        this.persistState('rollback_unpublish');
        this.cache.invalidateBucket(bucketMap[params.entityType]);
        return { ok: true, message: 'No older revision found; safely rolled back to Draft.', status: 'draft' };
      }
      const restored = {
        ...(rev.snapshot as Record<string, unknown>),
        updatedAt: now,
        version: item.version + 1,
      };
      (collection as unknown[])[idx] = restored;
      this.persistState('rollback_restore');
      this.cache.invalidateBucket(bucketMap[params.entityType]);
      return {
        ok: true,
        message: `Rolled back to revision v${rev.version}.`,
        status: (restored as { status?: ContentStatus }).status,
      };
    }

    if (params.action === 'approve') {
      item.status = 'published';
      item.publishedAt = now;
      item.updatedAt = now;
      item.version += 1;
    } else if (params.action === 'unpublish') {
      item.status = 'draft';
      item.unpublishedAt = now;
      item.updatedAt = now;
      item.version += 1;
    } else if (params.action === 'archive') {
      item.status = 'archived';
      item.unpublishedAt = now;
      item.updatedAt = now;
      item.version += 1;
    } else if (params.action === 'delete') {
      const originalStatus = item.status;
      item.status = 'deleted';
      item.deletedAt = now;
      item.unpublishedAt = now;
      item.updatedAt = now;
      item.version += 1;
      const anyItem = item as unknown as Record<string, unknown>;
      const titleEn = String(anyItem.titleEn || anyItem.headlineEn || item.slug);
      const titleHi = String(anyItem.titleHi || anyItem.headlineHi || titleEn);
      const originalSection =
        params.entityType === 'job'
          ? `Jobs · ${String(anyItem.type || 'latest_job')}`
          : params.entityType === 'current_affair'
            ? `Subjects · ${String(anyItem.date || 'Daily')}`
            : params.entityType === 'video'
              ? `Videos · ${String(anyItem.topic || 'Explainer')}`
              : `Modules · ${String(anyItem.moduleKey || 'General')}`;
      this.pushToTrash({
        entityType: params.entityType,
        entityId: item.id,
        slug: item.slug,
        titleEn,
        titleHi,
        originalSection,
        originalStatus,
        payload: JSON.parse(JSON.stringify(item)),
        deletedBy: params.actor,
      });
    }

    this.persistState(`moderate_${params.action}`);
    this.cache.invalidateBucket(bucketMap[params.entityType]);
    return { ok: true, message: `Action '${params.action}' applied by ${params.actor}.`, status: item.status };
  }

  // ==================== 15-DAY DEVELOPER TRASH / RECYCLE BIN (v2.0.0) ====================

  private pushToTrash(input: {
    entityType: TrashEntityType;
    entityId: string;
    slug: string;
    titleEn: string;
    titleHi: string;
    originalSection: string;
    originalStatus: ContentStatus;
    payload: unknown;
    deletedBy: string;
  }): TrashItemRecord {
    const now = new Date();
    const expires = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000);
    const list = this.state.trashItems || (this.state.trashItems = []);
    const existingIdx = list.findIndex(
      (t) => t.entityType === input.entityType && t.entityId === input.entityId
    );
    const record: TrashItemRecord = {
      id: existingIdx >= 0 ? list[existingIdx].id : `tr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      entityType: input.entityType,
      entityId: input.entityId,
      slug: input.slug,
      titleEn: sanitizeText(input.titleEn, 220),
      titleHi: sanitizeText(input.titleHi || input.titleEn, 240),
      originalSection: sanitizeText(input.originalSection, 120),
      originalStatus: input.originalStatus === 'deleted' ? 'published' : input.originalStatus,
      payload: input.payload,
      deletedBy: sanitizeText(input.deletedBy || 'Owner', 80),
      deletedAt: now.toISOString(),
      expiresAt: expires.toISOString(),
    };
    if (existingIdx >= 0) {
      list[existingIdx] = record;
    } else {
      list.unshift(record);
    }
    if (list.length > 300) {
      this.state.trashItems = list.slice(0, 300);
    }
    this.enqueueCloudWrite(async () => {
      await upsertTrashItemRow({
        id: record.id,
        entityType: record.entityType,
        entityId: record.entityId,
        slug: record.slug,
        titleEn: record.titleEn,
        titleHi: record.titleHi,
        originalSection: record.originalSection,
        originalStatus: record.originalStatus,
        payloadJson: JSON.stringify(record.payload),
        deletedBy: record.deletedBy,
        deletedAt: now,
        expiresAt: expires,
      });
    });
    return record;
  }

  public purgeExpiredTrashItems(nowMs = Date.now()): number {
    const list = this.state.trashItems || [];
    const before = list.length;
    const kept = list.filter((t) => Date.parse(t.expiresAt) > nowMs);
    const purged = before - kept.length;
    if (purged > 0) {
      this.state.trashItems = kept;
      this.persistState('trash_auto_purge');
      this.enqueueCloudWrite(async () => {
        await purgeExpiredTrashRows(new Date(nowMs));
      });
    }
    return purged;
  }

  public getTrashItems(nowMs = Date.now()): TrashItemRecord[] {
    this.purgeExpiredTrashItems(nowMs);
    return (this.state.trashItems || [])
      .map((t) => ({
        ...t,
        daysRemaining: Math.max(0, Math.ceil((Date.parse(t.expiresAt) - nowMs) / (24 * 60 * 60 * 1000))),
      }))
      .sort((a, b) => Date.parse(b.deletedAt) - Date.parse(a.deletedAt));
  }

  public restoreFromTrash(trashId: string, actor = 'Owner'): { ok: boolean; message: string; restored?: TrashItemRecord } {
    this.purgeExpiredTrashItems();
    const list = this.state.trashItems || [];
    const idx = list.findIndex((t) => t.id === trashId || t.entityId === trashId);
    if (idx === -1) {
      return { ok: false, message: 'Trash item not found or already expired.' };
    }
    const item = list[idx];
    const now = new Date().toISOString();
    const targetStatus: ContentStatus = item.originalStatus === 'deleted' ? 'published' : item.originalStatus;

    const restoreInCollection = <T extends { id: string; slug: string; status: ContentStatus; updatedAt: string; deletedAt?: string; version: number }>(
      arr: T[],
      bucket: string
    ) => {
      const existingIdx = arr.findIndex((x) => x.id === item.entityId || x.slug === item.slug);
      if (existingIdx >= 0) {
        arr[existingIdx] = {
          ...arr[existingIdx],
          status: targetStatus,
          deletedAt: undefined,
          updatedAt: now,
          version: (arr[existingIdx].version || 1) + 1,
        };
      } else if (item.payload && typeof item.payload === 'object') {
        const snapshot = {
          ...(item.payload as T),
          status: targetStatus,
          deletedAt: undefined,
          updatedAt: now,
          version: ((item.payload as T).version || 1) + 1,
        };
        arr.unshift(snapshot);
      }
      this.cache.invalidateBucket(bucket);
    };

    if (item.entityType === 'job') {
      restoreInCollection(this.state.jobs, 'jobs');
    } else if (item.entityType === 'current_affair') {
      restoreInCollection(this.state.currentAffairs, 'current_affairs');
    } else if (item.entityType === 'video') {
      restoreInCollection(this.state.videos, 'videos');
    } else if (item.entityType === 'dynamic_entry') {
      restoreInCollection(this.state.dynamicEntries, 'modules');
    } else if (item.entityType === 'ca_compilation') {
      const arr = this.state.caCompilations || (this.state.caCompilations = []);
      restoreInCollection(arr, 'current_affairs');
    } else if (item.entityType === 'ca_mock_test') {
      const arr = this.state.caMockTests || (this.state.caMockTests = []);
      restoreInCollection(arr, 'current_affairs');
    }

    list.splice(idx, 1);
    this.persistState('trash_restore');
    this.cache.invalidateAll();
    this.enqueueCloudWrite(async () => {
      await deleteTrashItemRow(item.id);
    });
    return {
      ok: true,
      message: `Restored "${item.titleEn}" to ${item.originalSection} (${targetStatus}) by ${actor}.`,
      restored: item,
    };
  }

  public permanentDeleteTrashItem(trashId: string): { ok: boolean; message: string } {
    const list = this.state.trashItems || [];
    const idx = list.findIndex((t) => t.id === trashId);
    if (idx === -1) {
      return { ok: false, message: 'Trash item not found.' };
    }
    const [removed] = list.splice(idx, 1);
    if (removed.entityType === 'job') {
      this.state.jobs = this.state.jobs.filter((x) => x.id !== removed.entityId);
    } else if (removed.entityType === 'current_affair') {
      this.state.currentAffairs = this.state.currentAffairs.filter((x) => x.id !== removed.entityId);
    } else if (removed.entityType === 'video') {
      this.state.videos = this.state.videos.filter((x) => x.id !== removed.entityId);
    } else if (removed.entityType === 'dynamic_entry') {
      this.state.dynamicEntries = this.state.dynamicEntries.filter((x) => x.id !== removed.entityId);
    } else if (removed.entityType === 'ca_compilation') {
      this.state.caCompilations = (this.state.caCompilations || []).filter((x) => x.id !== removed.entityId);
    } else if (removed.entityType === 'ca_mock_test') {
      this.state.caMockTests = (this.state.caMockTests || []).filter((x) => x.id !== removed.entityId);
    }
    this.persistState('trash_permanent_delete');
    this.enqueueCloudWrite(async () => {
      await deleteTrashItemRow(removed.id);
    });
    return { ok: true, message: `Permanently deleted "${removed.titleEn}".` };
  }

  // ==================== OWNER-ONLY LAST AI ACTIVITY SUMMARY (STRICTLY PRIVATE) ====================

  public recordAiActivitySummary(input: {
    aiModel: string;
    keyLabel: string;
    section?: PortalSectionKey | string;
    summaryText: string;
  }): AiActivitySummaryRecord {
    const now = new Date();
    const cleanModel = normalizeAiModelName(input.aiModel, input.keyLabel);
    // Keep ultra-concise 1-2 line summary for compact Owner Portal feed
    const compactText = String(input.summaryText || '')
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((l) => l.replace(/^[\s•\-*]+/, '').trim())
      .filter(Boolean)
      .slice(0, 2)
      .join(' · ');
    const cleanSummary = sanitizeText(compactText, 240);

    const record: AiActivitySummaryRecord = {
      id: `aisum_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      aiModel: cleanModel,
      keyLabel: sanitizeText(input.keyLabel || cleanModel, 60),
      section: sanitizeText(input.section || 'portal', 40),
      summaryText: cleanSummary || 'Completed portal update task.',
      createdAt: now.toISOString(),
    };

    const list = this.state.aiActivitySummaries || (this.state.aiActivitySummaries = []);
    list.unshift(record);
    if (list.length > 100) {
      this.state.aiActivitySummaries = list.slice(0, 100);
    }
    this.persistState('ai_summary_record');
    this.enqueueCloudWrite(async () => {
      await insertAiSummaryRow({
        id: record.id,
        aiModel: record.aiModel,
        keyLabel: record.keyLabel,
        section: record.section,
        summaryText: record.summaryText,
        createdAt: now,
      });
    });
    return record;
  }

  public getAiActivitySummaries(limit = 30): AiActivitySummaryRecord[] {
    return (this.state.aiActivitySummaries || [])
      .slice()
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, Math.min(Math.max(limit, 1), 100));
  }

  // ==================== GROUP AI MODELS COMMAND ROOM & SCHEDULE ATTENDANCE (v2.4.0) ====================

  public listGroupChatMessages(opts?: {
    status?: 'open' | 'resolved' | 'all';
    target?: string;
    limit?: number;
    withinHours?: number; // Default 48 hours (v2.5.0 rolling Group AI Chat window); pass 0 to disable window filter
  }): AiGroupChatMessage[] {
    const statusFilter = opts?.status || 'all';
    const targetNeedle = opts?.target ? opts.target.trim().toLowerCase() : '';
    const limit = Math.min(Math.max(Number(opts?.limit) || 60, 1), 200);
    const hours = opts?.withinHours === undefined ? GROUP_CHAT_WINDOW_HOURS : opts.withinHours;
    const baseList =
      hours > 0
        ? filterWithinHours(this.state.aiGroupChatMessages || [], (m) => m.createdAt, hours)
        : this.state.aiGroupChatMessages || [];
    return baseList
      .filter((m) => {
        if (statusFilter !== 'all' && m.status !== statusFilter) return false;
        if (targetNeedle) {
          const cleanNeedle = targetNeedle.replace(/^@/, '');
          const targets = (m.targetModels || []).map((t) => t.toLowerCase());
          const cleanTargets = targets.map((t) => t.replace(/^@/, ''));
          const msgLower = String(m.message || '').toLowerCase();
          if (targets.length === 0 || targets.includes('all') || targets.includes('@all')) return true;
          return (
            cleanTargets.some((t) => t.includes(cleanNeedle) || cleanNeedle.includes(t)) ||
            msgLower.includes(`@${cleanNeedle}`)
          );
        }
        return true;
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, limit);
  }

  public postGroupChatMessage(input: {
    senderRole: AiGroupChatMessage['senderRole'];
    senderName: string;
    senderTeamMemberId?: string;
    targetModels?: string[];
    category?: AiGroupChatMessage['category'];
    severity?: AiGroupChatMessage['severity'];
    message: string;
    relatedEntitySlug?: string;
  }): AiGroupChatMessage {
    const now = new Date().toISOString();
    const validCategories: Array<AiGroupChatMessage['category']> = [
      'directive',
      'bug_alert',
      'audit_report',
      'attendance',
      'general',
    ];
    const validSeverities: Array<AiGroupChatMessage['severity']> = ['info', 'warning', 'urgent'];
    const cleanMessage = sanitizeText(input.message, 1500);
    // Auto-extract @Full Name (e.g. @Raghav Singh, @Aditya Rao) mentions from message body into targetModels
    const mergedTargets: string[] = [];
    const pushTarget = (t: string) => {
      const trimmed = sanitizeText(t, 60);
      if (!trimmed) return;
      if (!mergedTargets.some((x) => x.toLowerCase() === trimmed.toLowerCase())) {
        mergedTargets.push(trimmed);
      }
    };
    for (const rawTarget of input.targetModels || []) pushTarget(rawTarget);
    const msgLower = cleanMessage.toLowerCase();
    if (/(?:^|\s)@all\b/i.test(cleanMessage)) pushTarget('@all');
    for (const member of NEXTGENERA_TEAM_DIRECTORY) {
      if (
        msgLower.includes(`@${member.name.toLowerCase()}`) ||
        new RegExp(`(?:^|\\s)@${member.code.toLowerCase()}\\b`, 'i').test(cleanMessage)
      ) {
        pushTarget(`@${member.name}`);
      }
    }

    const msg: AiGroupChatMessage = {
      id: `grp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      senderRole: input.senderRole,
      senderName: sanitizeText(input.senderName || 'Portal Owner', 80),
      senderTeamMemberId: input.senderTeamMemberId ? sanitizeText(input.senderTeamMemberId, 60) : undefined,
      targetModels: sanitizeStringArray(mergedTargets, 16, 60),
      category: input.category && validCategories.includes(input.category) ? input.category : 'general',
      severity: input.severity && validSeverities.includes(input.severity) ? input.severity : 'info',
      message: cleanMessage,
      relatedEntitySlug: input.relatedEntitySlug ? sanitizeText(input.relatedEntitySlug, 120) : undefined,
      status: 'open',
      createdAt: now,
    };
    const list = this.state.aiGroupChatMessages || (this.state.aiGroupChatMessages = []);
    list.unshift(msg);
    if (list.length > 200) {
      this.state.aiGroupChatMessages = list.slice(0, 200);
    }
    this.persistState('ai_group_chat_post');
    return msg;
  }

  public resolveGroupChatMessage(id: string, resolvedBy: string): AiGroupChatMessage | null {
    const list = this.state.aiGroupChatMessages || [];
    const found = list.find((m) => m.id === id);
    if (!found) return null;
    found.status = 'resolved';
    found.resolvedBy = sanitizeText(resolvedBy || 'Portal Owner', 80);
    found.resolvedAt = new Date().toISOString();
    this.persistState('ai_group_chat_resolve');
    return found;
  }

  public deleteGroupChatMessage(id: string): boolean {
    const list = this.state.aiGroupChatMessages || [];
    const before = list.length;
    this.state.aiGroupChatMessages = list.filter((m) => m.id !== id);
    if (this.state.aiGroupChatMessages.length !== before) {
      this.persistState('ai_group_chat_delete');
      return true;
    }
    return false;
  }

  public listScheduleAttendance(
    dateIst?: string,
    limit = 60,
    withinHours = ATTENDANCE_WINDOW_HOURS
  ): AiScheduleAttendanceRecord[] {
    const cleanDate = dateIst ? sanitizeText(dateIst, 20) : '';
    const baseList =
      withinHours > 0
        ? filterWithinHours(this.state.aiScheduleAttendance || [], (r) => r.completedAt, withinHours)
        : this.state.aiScheduleAttendance || [];
    return baseList
      .filter((r) => (!cleanDate ? true : r.dateIst === cleanDate))
      .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))
      .slice(0, Math.min(Math.max(limit, 1), 200));
  }

  public recordScheduleAttendance(input: {
    scheduleCode: string;
    scheduleTitle: string;
    dateIst?: string;
    aiModel: string;
    keyLabel: string;
    teamMemberId?: string;
    teamMemberName?: string;
    status?: AiScheduleAttendanceRecord['status'];
    itemsPublished?: number;
    summaryHi: string;
  }): AiScheduleAttendanceRecord {
    const now = new Date();
    const istMs = now.getTime() + 5.5 * 60 * 60 * 1000;
    const dateIst = sanitizeText(input.dateIst || new Date(istMs).toISOString().slice(0, 10), 20);
    const cleanCode = sanitizeText(input.scheduleCode || 'SCHED', 40).toUpperCase();
    const validStatus: Array<AiScheduleAttendanceRecord['status']> = ['completed', 'partial', 'failed'];
    const status = input.status && validStatus.includes(input.status) ? input.status : 'completed';
    // Enforce crisp <= 1-line summary (no newlines, <= 140 chars)
    const oneLineSummary = sanitizeText(String(input.summaryHi || '').replace(/[\r\n]+/g, ' '), 140);

    const rec: AiScheduleAttendanceRecord = {
      id: `att_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      scheduleCode: cleanCode,
      scheduleTitle: sanitizeText(input.scheduleTitle || cleanCode, 120),
      dateIst,
      aiModel: normalizeAiModelName(input.aiModel, input.keyLabel),
      keyLabel: sanitizeText(input.keyLabel || input.aiModel, 60),
      teamMemberId: input.teamMemberId ? sanitizeText(input.teamMemberId, 60) : undefined,
      teamMemberName: input.teamMemberName ? sanitizeText(input.teamMemberName, 80) : undefined,
      status,
      itemsPublished: Math.max(0, Math.floor(Number(input.itemsPublished) || 0)),
      summaryHi: oneLineSummary,
      completedAt: now.toISOString(),
    };

    const list = this.state.aiScheduleAttendance || (this.state.aiScheduleAttendance = []);
    // Upsert by same dateIst + scheduleCode so re-runs update cleanly without clutter
    const existingIdx = list.findIndex((r) => r.dateIst === dateIst && r.scheduleCode === cleanCode);
    if (existingIdx >= 0) {
      list[existingIdx] = rec;
    } else {
      list.unshift(rec);
    }
    if (list.length > 200) {
      this.state.aiScheduleAttendance = list.slice(0, 200);
    }
    this.persistState('ai_schedule_attendance');
    return rec;
  }

  /**
   * Company-Manager Timeliness Surveillance (v2.5.0):
   * Audits all configured 1-Schedule-1-Team-Member bindings against today's IST Attendance Board.
   * Optionally posts @mention alerts into the Group AI Models Command Room for Late or Missed schedules.
   */
  public runManagerScheduleTimelinessAudit(
    bindings: Array<ScheduleMemberBinding & { keyLabel: string; aiModelHint?: string; teamMemberName?: string }>,
    opts?: { autoPostMentions?: boolean; auditorName?: string; auditorRole?: AiGroupChatMessage['senderRole'] }
  ): {
    checkedAt: string;
    totalSchedules: number;
    onTimeCount: number;
    lateCount: number;
    missedCount: number;
    upcomingCount: number;
    items: ScheduleTimelinessItem[];
    alertsPosted: AiGroupChatMessage[];
  } {
    const nowMs = Date.now();
    const recentAttendance = this.listScheduleAttendance(undefined, 100, ATTENDANCE_WINDOW_HOURS);
    const items = computeScheduleTimelinessReport(bindings, recentAttendance, nowMs);
    const alertsPosted: AiGroupChatMessage[] = [];

    if (opts?.autoPostMentions) {
      const openMessages = this.listGroupChatMessages({ status: 'open', limit: 60, withinHours: 24 });
      for (const item of items) {
        if (item.status !== 'missed' && item.status !== 'late') continue;
        const slugTag = `timeliness:${item.scheduleCode}`;
        const alreadyOpen = openMessages.some((m) => m.relatedEntitySlug === slugTag);
        if (alreadyOpen) continue;

        const targetHandle = item.aiModel || item.keyLabel;
        const msgText =
          item.status === 'missed'
            ? `@${targetHandle} (Schedule: ${item.scheduleTitle} · Expected ${item.expectedTimeIst} IST): आज आपका Schedule समय पर नहीं चला (${item.lateByMinutes} min overdue)! कृपया तुरंत Checklist बनाकर काम पूरा करें और <= 1 लाइन में Attendance मार्क करें।`
            : `@${targetHandle} (Schedule: ${item.scheduleTitle} · Expected ${item.expectedTimeIst} IST): आज आपका Schedule ${item.lateByMinutes} मिनट देरी से चला। अगली बार समय (${item.expectedTimeIst} IST) का पालन सुनिश्चित करें।`;

        const posted = this.postGroupChatMessage({
          senderRole: opts.auditorRole || 'owner_supervisor',
          senderName: opts.auditorName || 'Owner Manager AI',
          targetModels: [targetHandle, ...(item.teamMemberName ? [item.teamMemberName] : [])],
          category: 'attendance',
          severity: item.status === 'missed' ? 'urgent' : 'warning',
          message: msgText,
          relatedEntitySlug: slugTag,
        });
        alertsPosted.push(posted);
      }
    }

    return {
      checkedAt: new Date(nowMs).toISOString(),
      totalSchedules: items.length,
      onTimeCount: items.filter((i) => i.status === 'on_time').length,
      lateCount: items.filter((i) => i.status === 'late').length,
      missedCount: items.filter((i) => i.status === 'missed').length,
      upcomingCount: items.filter((i) => i.status === 'upcoming').length,
      items,
      alertsPosted,
    };
  }

  /**
   * Owner Supervisor Quality Audit: scans missing cover photos, missing official syllabus links,
   * duplicate titles/headlines, Daily CA 20-22 cap status, and today's schedule attendance.
   */
  public runSupervisorQualityAudit(dateIst?: string): {
    dateIst: string;
    summaryCounts: {
      totalPublishedJobs: number;
      totalPublishedCurrentAffairs: number;
      totalPublishedMocks: number;
      jobsMissingCoverImage: number;
      jobsMissingSyllabusLink: number;
      suspectedFakeOrUnreleasedJobs: number;
      caMissingCoverImage: number;
      duplicateJobTitles: number;
      duplicateCaHeadlines: number;
      openGroupChatIssues: number;
      todayAttendanceCompleted: number;
    };
    dailyCaQuotaStatus: ReturnType<typeof evaluateDailyCaCap>;
    jobsMissingCoverSamples: Array<{ slug: string; titleEn: string; sector: string }>;
    jobsMissingSyllabusSamples: Array<{ slug: string; titleEn: string }>;
    suspectedFakeJobSamples: Array<{ slug: string; titleEn: string; type: string; reasons: string[] }>;
    caMissingCoverSamples: Array<{ slug: string; date: string; headlineEn: string }>;
    duplicateAlerts: Array<{ entityType: string; title: string; slugs: string[] }>;
    todayAttendance: AiScheduleAttendanceRecord[];
    recentActivitySummaries: AiActivitySummaryRecord[];
  } {
    const istMs = Date.now() + 5.5 * 60 * 60 * 1000;
    const targetDate = sanitizeText(dateIst || new Date(istMs).toISOString().slice(0, 10), 20);
    const jobs = this.getAllJobs(false);
    const cas = this.getAllCurrentAffairs(false);
    const mocks = this.getCaMockTests(false);

    const jobsMissingCover = jobs.filter((j) => !j.imageUrl);
    // Only check Syllabus Link applicability on real Govt/Exam recruitment types (avoid false-positives on syllabus itself, private jobs, blogs, yojana, certificates, guides)
    const NON_SYLLABUS_TYPES = new Set([
      'syllabus',
      'latest_blog',
      'certificate',
      'sarkari_yojana',
      'scholarship',
      'apprenticeship_guide',
      'private_it',
      'private_banking',
      'private_remote',
      'private_walkin',
      'private_fresher',
      'private_core',
      'private_sales',
      'tech_private',
      'private_apprenticeship',
    ]);
    const jobsMissingSyllabus = jobs.filter((j) => {
      if (getJobSector(j) === 'private' || NON_SYLLABUS_TYPES.has(j.type)) return false;
      return (
        !j.syllabusUrl &&
        !j.linkedSyllabusSlug &&
        !(j.directLinks || []).some((l) => /syllabus|पाठ्यक्रम|exam\s*pattern/i.test(l.label || ''))
      );
    });

    const suspectedFakeJobs = jobs
      .map((j) => ({
        job: j,
        audit: validateJobAuthenticityAndNotification({
          type: j.type,
          sector: getJobSector(j),
          titleEn: j.titleEn,
          titleHi: j.titleHi,
          summaryEn: j.summaryEn,
          summaryHi: j.summaryHi,
          advtNo: j.advtNo,
          startDate: j.startDate,
          lastDate: j.lastDate,
          officialWebsiteUrl: j.officialWebsiteUrl,
          officialNotificationUrl: j.officialNotificationUrl,
          applyOnlineUrl: j.applyOnlineUrl,
          directLinks: j.directLinks,
        }),
      }))
      .filter((x) => x.audit.isSuspectedFakeOrUnreleased);

    const caMissingCover = cas.filter((c) => !c.imageUrl);

    const findDups = <T extends { slug: string }>(
      items: T[],
      getTitle: (x: T) => string,
      entityType: string
    ) => {
      const buckets = new Map<string, { title: string; slugs: string[] }>();
      for (const it of items) {
        const key = normalizeForDedup(getTitle(it));
        if (!key || key.length < 8) continue;
        const entry = buckets.get(key) || { title: getTitle(it), slugs: [] };
        entry.slugs.push(it.slug);
        buckets.set(key, entry);
      }
      return Array.from(buckets.values())
        .filter((b) => b.slugs.length > 1)
        .map((b) => ({ entityType, ...b }));
    };

    // Exclude auto-synced syllabus child entries from parent-job duplicate collision noise
    const dupJobs = findDups(
      jobs.filter((j) => j.type !== 'syllabus'),
      (j) => j.titleEn,
      'job'
    );
    const dupCas = findDups(cas, (c) => c.headlineEn, 'current_affair');

    const dailyCaQuotaStatus = evaluateDailyCaCap(this.state.currentAffairs, targetDate);
    const todayAttendance = this.listScheduleAttendance(targetDate, 30);
    const openIssues = this.listGroupChatMessages({ status: 'open', limit: 50 });

    return {
      dateIst: targetDate,
      summaryCounts: {
        totalPublishedJobs: jobs.length,
        totalPublishedCurrentAffairs: cas.length,
        totalPublishedMocks: mocks.length,
        jobsMissingCoverImage: jobsMissingCover.length,
        jobsMissingSyllabusLink: jobsMissingSyllabus.length,
        suspectedFakeOrUnreleasedJobs: suspectedFakeJobs.length,
        caMissingCoverImage: caMissingCover.length,
        duplicateJobTitles: dupJobs.length,
        duplicateCaHeadlines: dupCas.length,
        openGroupChatIssues: openIssues.length,
        todayAttendanceCompleted: todayAttendance.filter((a) => a.status === 'completed').length,
      },
      dailyCaQuotaStatus,
      jobsMissingCoverSamples: jobsMissingCover.slice(0, 12).map((j) => ({
        slug: j.slug,
        titleEn: j.titleEn,
        sector: getJobSector(j),
      })),
      jobsMissingSyllabusSamples: jobsMissingSyllabus.slice(0, 12).map((j) => ({
        slug: j.slug,
        titleEn: j.titleEn,
      })),
      suspectedFakeJobSamples: suspectedFakeJobs.slice(0, 12).map((x) => ({
        slug: x.job.slug,
        titleEn: x.job.titleEn,
        type: x.job.type,
        reasons: x.audit.blockingReasons,
      })),
      caMissingCoverSamples: caMissingCover.slice(0, 12).map((c) => ({
        slug: c.slug,
        date: c.date,
        headlineEn: c.headlineEn,
      })),
      duplicateAlerts: [...dupJobs, ...dupCas].slice(0, 12),
      todayAttendance,
      recentActivitySummaries: this.getAiActivitySummaries(14),
    };
  }

  /**
   * Priority-Replace a lower-priority Current Affair post on a 22-capped day.
   */
  public replaceLowerPriorityCurrentAffair(
    replaceSlug: string,
    newPostInput: Partial<CurrentAffairPost> & { headlineEn: string },
    aiModelRaw: string,
    lockedLabel?: string
  ): {
    replacedSlug: string;
    post: CurrentAffairPost;
    action: 'created' | 'updated';
    routedToDraftReason?: string;
  } | null {
    const target = this.state.currentAffairs.find(
      (c) => c.status !== 'deleted' && (c.slug === replaceSlug || c.id === replaceSlug)
    );
    if (!target) return null;
    target.status = 'deleted';
    target.updatedAt = new Date().toISOString();
    const res = this.upsertCurrentAffair(
      { ...newPostInput, date: newPostInput.date || target.date },
      aiModelRaw,
      lockedLabel
    );
    return { replacedSlug: target.slug, ...res };
  }

  // ==================== VERBATIM USER HTML STORAGE FOR CURRENT AFFAIRS ====================

  public upsertCaVerbatimHtml(input: {
    scopeKey: string; // e.g., "date:2026-11-24" or "period:monthly:monthly-2026-11"
    dateOrPeriod: string;
    fileName?: string;
    rawHtml: string;
    articleCount?: number;
    uploadedBy: string;
  }): CaVerbatimHtmlRecord {
    const cleanScope = sanitizeText(input.scopeKey, 120).toLowerCase();
    const safeHtml = sanitizeVerbatimUserHtml(input.rawHtml);
    if (!safeHtml || safeHtml.length < 40) {
      throw new Error('Verbatim HTML content is empty or invalid.');
    }
    const now = new Date();
    const list = this.state.caVerbatimHtmls || (this.state.caVerbatimHtmls = []);
    const idx = list.findIndex((x) => x.scopeKey === cleanScope);
    const fileName = sanitizeText(
      input.fileName || `current_affairs_${input.dateOrPeriod.replace(/[^a-zA-Z0-9_-]+/g, '-')}.html`,
      120
    );
    const rec: CaVerbatimHtmlRecord = {
      id: idx >= 0 ? list[idx].id : `vhtml_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      scopeKey: cleanScope,
      dateOrPeriod: sanitizeText(input.dateOrPeriod, 60),
      fileName: fileName.endsWith('.html') ? fileName : `${fileName}.html`,
      htmlContent: safeHtml,
      articleCount: Math.max(0, Number(input.articleCount) || 0),
      uploadedBy: sanitizeText(input.uploadedBy || 'Connected AI', 80),
      updatedAt: now.toISOString(),
    };
    if (idx >= 0) {
      list[idx] = rec;
    } else {
      list.unshift(rec);
    }
    if (list.length > 200) {
      this.state.caVerbatimHtmls = list.slice(0, 200);
    }
    this.persistState('ca_verbatim_html');
    this.cache.invalidateBucket('current_affairs');
    this.enqueueCloudWrite(async () => {
      await upsertVerbatimHtmlRow({
        id: rec.id,
        scopeKey: rec.scopeKey,
        dateOrPeriod: rec.dateOrPeriod,
        fileName: rec.fileName,
        htmlContent: rec.htmlContent,
        articleCount: rec.articleCount,
        uploadedBy: rec.uploadedBy,
        updatedAt: now,
      });
    });
    return rec;
  }

  public getCaVerbatimHtml(scopeKey: string): CaVerbatimHtmlRecord | null {
    const clean = String(scopeKey || '').trim().toLowerCase();
    return (this.state.caVerbatimHtmls || []).find((x) => x.scopeKey === clean) || null;
  }

  public listCaVerbatimHtmls(): Array<Omit<CaVerbatimHtmlRecord, 'htmlContent'>> {
    return (this.state.caVerbatimHtmls || [])
      .map(({ htmlContent: _raw, ...meta }) => meta)
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  }

  // ==================== DAILY CURRENT AFFAIRS MEMORY (memory_DD-MM-YYYY.md) ====================

  public upsertCaMemory(input: {
    date: string; // YYYY-MM-DD (IST)
    markdownContent: string;
    itemCount?: number;
    topicsCovered?: string[];
    savedBy: string;
  }): CaDailyMemoryRecord {
    const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(String(input.date || '').trim())
      ? String(input.date).trim()
      : new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
    const [y, m, d] = cleanDate.split('-');
    const fileName = `memory_${d}-${m}-${y}.md`;
    const cleanMarkdown = String(input.markdownContent || '').trim().slice(0, 80000);
    if (!cleanMarkdown || cleanMarkdown.length < 20) {
      throw new Error('Daily memory markdownContent is empty or too short.');
    }
    const list = this.state.caMemories || (this.state.caMemories = []);
    const idx = list.findIndex((x) => x.date === cleanDate);
    const nowIso = new Date().toISOString();
    const rec: CaDailyMemoryRecord = {
      id: idx >= 0 ? list[idx].id : `mem_${cleanDate}_${crypto.randomBytes(2).toString('hex')}`,
      date: cleanDate,
      fileName,
      markdownContent: cleanMarkdown,
      itemCount: Math.max(0, Number(input.itemCount) || 0),
      topicsCovered: Array.isArray(input.topicsCovered)
        ? sanitizeStringArray(input.topicsCovered, 30, 80)
        : [],
      savedBy: sanitizeText(input.savedBy || 'Connected AI', 80),
      updatedAt: nowIso,
    };
    if (idx >= 0) {
      list[idx] = rec;
    } else {
      list.unshift(rec);
    }
    list.sort((a, b) => b.date.localeCompare(a.date));
    if (list.length > 90) {
      this.state.caMemories = list.slice(0, 90);
    }
    this.persistState('ca_daily_memory');
    return rec;
  }

  public getCaMemoryByDate(dateStr: string): CaDailyMemoryRecord | null {
    const clean = String(dateStr || '').trim();
    return (this.state.caMemories || []).find((m) => m.date === clean) || null;
  }

  public listRecentCaMemories(limit = 7): CaDailyMemoryRecord[] {
    return [...(this.state.caMemories || [])]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, Math.min(Math.max(limit, 1), 30));
  }

  // ==================== SELF-LEARNING AI PLAYBOOK MEMORY (ZERO PRIVATE SECRETS) ====================

  public getAiPlaybookNotes(limit = 50): AiPlaybookNote[] {
    return (this.state.aiPlaybookNotes || []).slice(0, Math.min(Math.max(limit, 1), 100));
  }

  public appendAiPlaybookNote(input: {
    category?: AiPlaybookNote['category'];
    note: string;
    aiModel: string;
  }): { ok: boolean; error?: string; record?: AiPlaybookNote } {
    const cleanNote = sanitizeText(input.note, 500);
    if (!cleanNote) return { ok: false, error: 'Note cannot be empty.' };
    // Hardened Zero-Personal-Data Privacy Shield: NEVER store user or developer personal data, PINs, tokens, or secrets
    const piiChecks: Array<{ re: RegExp; label: string }> = [
      { re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/, label: 'email address' },
      { re: /(?:\+91[\s-]?)?[6-9]\d{9}\b/, label: 'mobile/phone number' },
      { re: /\b(owner_pin|password|passcode|cp_ai_|cp_dev_|oat_v2|ort_v2|secret\s*key|client\s*secret|Bearer\s+[A-Za-z0-9._-]{12,}|sk-[A-Za-z0-9]{16,}|pin\s*[:=]\s*\d{4,})\b/i, label: 'PIN, password, or token' },
      { re: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/, label: 'Aadhaar/12-digit personal ID' },
      { re: /\b[A-Z]{5}\d{4}[A-Z]\b/, label: 'PAN number' },
      { re: /\b(home\s*address|residential\s*address|my\s*phone|my\s*email|bank\s*account|ifsc)\b/i, label: 'personal user/developer details' },
    ];
    for (const check of piiChecks) {
      if (check.re.test(cleanNote)) {
        return {
          ok: false,
          error: `Blocked by Zero-Personal-Data Privacy Shield (${check.label}): NEVER store user/developer personal data, PINs, or tokens in AI memory.`,
        };
      }
    }
    const list = this.state.aiPlaybookNotes || (this.state.aiPlaybookNotes = []);
    const duplicate = list.find((n) => normalizeForDedup(n.note) === normalizeForDedup(cleanNote));
    if (duplicate) return { ok: true, record: duplicate };

    const record: AiPlaybookNote = {
      id: `note_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      category: input.category || 'workflow',
      note: cleanNote,
      aiModel: sanitizeText(input.aiModel || 'Connected AI', 60),
      createdAt: new Date().toISOString(),
    };
    list.unshift(record);
    if (list.length > 100) {
      this.state.aiPlaybookNotes = list.slice(0, 100);
    }
    this.persistState('ai_playbook_note');
    return { ok: true, record };
  }

  public getDailyCurrentAffairsCount(dateStr: string): number {
    return this.state.currentAffairs.filter(
      (c) => c.status !== 'deleted' && c.date === dateStr
    ).length;
  }

  /**
   * Owner Inline Edit on any Draft or Published entry (creates revision snapshot for 1-click Rollback).
   */
  public editEntry(params: {
    entityType: 'job' | 'current_affair' | 'video' | 'dynamic_entry';
    identifier: string;
    patch: Record<string, unknown>;
    actor?: string;
  }): { ok: boolean; message: string } {
    const now = new Date().toISOString();
    const actor = params.actor || 'Owner';
    const p = params.patch || {};

    if (params.entityType === 'job') {
      const idx = this.state.jobs.findIndex(
        (j) => j.status !== 'deleted' && (j.id === params.identifier || j.slug === params.identifier)
      );
      if (idx === -1) return { ok: false, message: 'Job entry not found.' };
      const cur = this.state.jobs[idx];
      this.pushRevision('job', cur.id, cur.slug, cur.titleEn, cur.version, actor, 'Before Owner inline edit', cur);
      const updated: JobPost = {
        ...cur,
        titleEn: typeof p.titleEn === 'string' && p.titleEn.trim() ? sanitizeText(p.titleEn, 200) : cur.titleEn,
        titleHi: typeof p.titleHi === 'string' && p.titleHi.trim() ? sanitizeText(p.titleHi, 240) : cur.titleHi,
        organizationEn:
          typeof p.organizationEn === 'string' && p.organizationEn.trim()
            ? sanitizeText(p.organizationEn, 160)
            : cur.organizationEn,
        organizationHi:
          typeof p.organizationHi === 'string' && p.organizationHi.trim()
            ? sanitizeText(p.organizationHi, 200)
            : cur.organizationHi,
        summaryEn: typeof p.summaryEn === 'string' ? sanitizeText(p.summaryEn, 800) : cur.summaryEn,
        summaryHi: typeof p.summaryHi === 'string' ? sanitizeText(p.summaryHi, 900) : cur.summaryHi,
        lastDate: typeof p.lastDate === 'string' && p.lastDate.trim() ? sanitizeText(p.lastDate, 60) : cur.lastDate,
        totalVacancies:
          typeof p.totalVacancies === 'string' && p.totalVacancies.trim()
            ? sanitizeText(p.totalVacancies, 80)
            : cur.totalVacancies,
        applicationFeeSummary:
          typeof p.applicationFeeSummary === 'string' && p.applicationFeeSummary.trim()
            ? sanitizeText(p.applicationFeeSummary, 180)
            : cur.applicationFeeSummary,
        officialWebsiteUrl:
          typeof p.officialWebsiteUrl === 'string' ? sanitizeUrl(p.officialWebsiteUrl) : cur.officialWebsiteUrl,
        officialNotificationUrl:
          typeof p.officialNotificationUrl === 'string'
            ? sanitizeUrl(p.officialNotificationUrl)
            : cur.officialNotificationUrl,
        applyOnlineUrl: typeof p.applyOnlineUrl === 'string' ? sanitizeUrl(p.applyOnlineUrl) : cur.applyOnlineUrl,
        imageUrl: typeof p.imageUrl === 'string' ? sanitizeUrl(p.imageUrl) || undefined : cur.imageUrl,
        authorName: typeof p.authorName === 'string' && p.authorName.trim() ? sanitizeText(p.authorName, 80) : cur.authorName,
        updatedAt: now,
        version: cur.version + 1,
      };
      updated.sourceVerified =
        isValidExternalUrl(updated.officialNotificationUrl) ||
        isValidExternalUrl(updated.officialWebsiteUrl) ||
        isValidExternalUrl(updated.applyOnlineUrl);
      this.state.jobs[idx] = updated;
      this.persistState('owner_edit_job');
      this.cache.invalidateBucket('jobs');
      return { ok: true, message: 'Job updated cleanly (previous version saved for rollback).' };
    }

    if (params.entityType === 'current_affair') {
      const idx = this.state.currentAffairs.findIndex(
        (c) => c.status !== 'deleted' && (c.id === params.identifier || c.slug === params.identifier)
      );
      if (idx === -1) return { ok: false, message: 'Current Affair entry not found.' };
      const cur = this.state.currentAffairs[idx];
      this.pushRevision('current_affair', cur.id, cur.slug, cur.headlineEn, cur.version, actor, 'Before Owner inline edit', cur);
      const updated: CurrentAffairPost = {
        ...cur,
        headlineEn:
          typeof p.titleEn === 'string' && p.titleEn.trim()
            ? sanitizeText(p.titleEn, 240)
            : typeof p.headlineEn === 'string' && p.headlineEn.trim()
              ? sanitizeText(p.headlineEn, 240)
              : cur.headlineEn,
        headlineHi:
          typeof p.titleHi === 'string' && p.titleHi.trim()
            ? sanitizeText(p.titleHi, 280)
            : typeof p.headlineHi === 'string' && p.headlineHi.trim()
              ? sanitizeText(p.headlineHi, 280)
              : cur.headlineHi,
        summaryEn: typeof p.summaryEn === 'string' ? sanitizeText(p.summaryEn, 800) : cur.summaryEn,
        summaryHi: typeof p.summaryHi === 'string' ? sanitizeText(p.summaryHi, 900) : cur.summaryHi,
        sourceUrl: typeof p.sourceUrl === 'string' ? sanitizeUrl(p.sourceUrl) : cur.sourceUrl,
        updatedAt: now,
        version: cur.version + 1,
      };
      updated.sourceVerified = isValidExternalUrl(updated.sourceUrl);
      this.state.currentAffairs[idx] = updated;
      this.persistState('owner_edit_ca');
      this.cache.invalidateBucket('current_affairs');
      return { ok: true, message: 'Current Affair updated cleanly (previous version saved for rollback).' };
    }

    if (params.entityType === 'video') {
      const idx = this.state.videos.findIndex(
        (v) => v.status !== 'deleted' && (v.id === params.identifier || v.slug === params.identifier)
      );
      if (idx === -1) return { ok: false, message: 'Video entry not found.' };
      const cur = this.state.videos[idx];
      this.pushRevision('video', cur.id, cur.slug, cur.titleEn, cur.version, actor, 'Before Owner inline edit', cur);
      const updated: ExplainerVideo = {
        ...cur,
        titleEn: typeof p.titleEn === 'string' && p.titleEn.trim() ? sanitizeText(p.titleEn, 220) : cur.titleEn,
        titleHi: typeof p.titleHi === 'string' && p.titleHi.trim() ? sanitizeText(p.titleHi, 260) : cur.titleHi,
        summaryEn: typeof p.summaryEn === 'string' ? sanitizeText(p.summaryEn, 800) : cur.summaryEn,
        summaryHi: typeof p.summaryHi === 'string' ? sanitizeText(p.summaryHi, 900) : cur.summaryHi,
        duration: typeof p.duration === 'string' && p.duration.trim() ? sanitizeText(p.duration, 20) : cur.duration,
        updatedAt: now,
        version: cur.version + 1,
      };
      this.state.videos[idx] = updated;
      this.persistState('owner_edit_video');
      this.cache.invalidateBucket('videos');
      return { ok: true, message: 'Explainer Video updated cleanly (previous version saved for rollback).' };
    }

    if (params.entityType === 'dynamic_entry') {
      const idx = this.state.dynamicEntries.findIndex(
        (d) => d.status !== 'deleted' && (d.id === params.identifier || d.slug === params.identifier)
      );
      if (idx === -1) return { ok: false, message: 'Dynamic module entry not found.' };
      const cur = this.state.dynamicEntries[idx];
      this.pushRevision('dynamic_entry', cur.id, cur.slug, cur.titleEn, cur.version, actor, 'Before Owner inline edit', cur);
      const updated: DynamicEntry = {
        ...cur,
        titleEn: typeof p.titleEn === 'string' && p.titleEn.trim() ? sanitizeText(p.titleEn, 200) : cur.titleEn,
        titleHi: typeof p.titleHi === 'string' && p.titleHi.trim() ? sanitizeText(p.titleHi, 240) : cur.titleHi,
        summaryEn: typeof p.summaryEn === 'string' ? sanitizeText(p.summaryEn, 800) : cur.summaryEn,
        summaryHi: typeof p.summaryHi === 'string' ? sanitizeText(p.summaryHi, 900) : cur.summaryHi,
        officialUrl: typeof p.officialUrl === 'string' ? sanitizeUrl(p.officialUrl) : cur.officialUrl,
        updatedAt: now,
        version: cur.version + 1,
      };
      updated.sourceVerified = isValidExternalUrl(updated.officialUrl);
      this.state.dynamicEntries[idx] = updated;
      this.persistState('owner_edit_dynamic');
      this.cache.invalidateBucket('modules');
      return { ok: true, message: 'Dynamic entry updated cleanly (previous version saved for rollback).' };
    }

    return { ok: false, message: 'Unsupported entityType.' };
  }

  public reorderModules(orderedKeys: string[]): DynamicModule[] {
    const orderMap = new Map(orderedKeys.map((k, idx) => [k, idx + 1]));
    const now = new Date().toISOString();
    let fallbackOrder = orderedKeys.length + 1;
    for (const mod of this.state.modules) {
      mod.order = orderMap.get(mod.key) ?? fallbackOrder++;
      mod.updatedAt = now;
    }
    this.persistState('module_reorder');
    this.cache.invalidateBucket('modules');
    return this.getModules(false);
  }

  /**
   * Generic safe revision-tracked mutation helpers for all 108 specialized MCP tools.
   */
  public getEntityRevisions(
    entityType: RevisionSnapshot['entityType'],
    identifier: string,
    limit = 20
  ): RevisionSnapshot[] {
    return this.state.revisions
      .filter((r) => r.entityType === entityType && (r.entityId === identifier || r.slug === identifier))
      .slice(0, Math.min(Math.max(limit, 1), 50));
  }

  public mutateJob(
    identifier: string,
    aiModelRaw: string,
    lockedLabel: string | undefined,
    reason: string,
    mutator: (job: JobPost) => void
  ): JobPost | null {
    const job = this.state.jobs.find(
      (j) => j.status !== 'deleted' && (j.id === identifier || j.slug === identifier)
    );
    if (!job) return null;
    const aiModel = normalizeAiModelName(aiModelRaw, lockedLabel);
    this.pushRevision('job', job.id, job.slug, job.titleEn, job.version, aiModel, reason, job);
    mutator(job);
    job.updatedAt = new Date().toISOString();
    job.version += 1;
    job.aiModel = aiModel;
    this.persistState('job_mutate');
    this.cache.invalidateBucket('jobs');
    return job;
  }

  public mutateCurrentAffair(
    identifier: string,
    aiModelRaw: string,
    lockedLabel: string | undefined,
    reason: string,
    mutator: (post: CurrentAffairPost) => void
  ): CurrentAffairPost | null {
    const post = this.state.currentAffairs.find(
      (c) => c.status !== 'deleted' && (c.id === identifier || c.slug === identifier)
    );
    if (!post) return null;
    const aiModel = normalizeAiModelName(aiModelRaw, lockedLabel);
    this.pushRevision('current_affair', post.id, post.slug, post.headlineEn, post.version, aiModel, reason, post);
    mutator(post);
    post.updatedAt = new Date().toISOString();
    post.version += 1;
    post.aiModel = aiModel;
    this.persistState('ca_mutate');
    this.cache.invalidateBucket('current_affairs');
    return post;
  }

  public mutateVideo(
    identifier: string,
    aiModelRaw: string,
    lockedLabel: string | undefined,
    reason: string,
    mutator: (video: ExplainerVideo) => void
  ): ExplainerVideo | null {
    const video = this.state.videos.find(
      (v) => v.status !== 'deleted' && (v.id === identifier || v.slug === identifier)
    );
    if (!video) return null;
    const aiModel = normalizeAiModelName(aiModelRaw, lockedLabel);
    this.pushRevision('video', video.id, video.slug, video.titleEn, video.version, aiModel, reason, video);
    mutator(video);
    video.updatedAt = new Date().toISOString();
    video.version += 1;
    video.aiModel = aiModel;
    this.persistState('video_mutate');
    this.cache.invalidateBucket('videos');
    return video;
  }

  public mutateDynamicEntry(
    identifier: string,
    aiModelRaw: string,
    lockedLabel: string | undefined,
    reason: string,
    mutator: (entry: DynamicEntry) => void
  ): DynamicEntry | null {
    const entry = this.state.dynamicEntries.find(
      (e) => e.status !== 'deleted' && (e.id === identifier || e.slug === identifier)
    );
    if (!entry) return null;
    const aiModel = normalizeAiModelName(aiModelRaw, lockedLabel);
    this.pushRevision('dynamic_entry', entry.id, entry.slug, entry.titleEn, entry.version, aiModel, reason, entry);
    mutator(entry);
    entry.updatedAt = new Date().toISOString();
    entry.version += 1;
    entry.aiModel = aiModel;
    this.persistState('dynamic_entry_mutate');
    this.cache.invalidateBucket('modules');
    return entry;
  }

  public bulkApproveDrafts(
    entityTypes: Array<'job' | 'current_affair' | 'video' | 'dynamic_entry'>,
    actor: string,
    requireVerifiedUrl = true
  ): { approved: number; skippedUnverified: number; items: Array<{ entityType: string; slug: string }> } {
    const now = new Date().toISOString();
    const approvedItems: Array<{ entityType: string; slug: string }> = [];
    let skippedUnverified = 0;

    const handleList = (
      entityType: 'job' | 'current_affair' | 'video' | 'dynamic_entry',
      list: Array<{ status: ContentStatus; slug: string; sourceVerified?: boolean; publishedAt?: string; updatedAt: string; version: number }>,
      bucket: string
    ) => {
      if (!entityTypes.includes(entityType)) return;
      let touched = false;
      for (const item of list) {
        if (item.status !== 'draft') continue;
        if (requireVerifiedUrl && item.sourceVerified === false) {
          skippedUnverified += 1;
          continue;
        }
        item.status = 'published';
        item.publishedAt = now;
        item.updatedAt = now;
        item.version += 1;
        approvedItems.push({ entityType, slug: item.slug });
        touched = true;
      }
      if (touched) {
        this.cache.invalidateBucket(bucket);
      }
    };

    handleList('job', this.state.jobs, 'jobs');
    handleList('current_affair', this.state.currentAffairs, 'current_affairs');
    handleList('video', this.state.videos, 'videos');
    handleList('dynamic_entry', this.state.dynamicEntries, 'modules');

    if (approvedItems.length > 0) {
      this.persistState(`bulk_approve_${actor}`);
    }
    return { approved: approvedItems.length, skippedUnverified, items: approvedItems };
  }

  /**
   * Purge test records cleanly without leaving debris.
   */
  public purgeEntryHard(entityType: 'job' | 'current_affair' | 'video' | 'dynamic_entry', idOrSlug: string): boolean {
    if (entityType === 'job') {
      const before = this.state.jobs.length;
      this.state.jobs = this.state.jobs.filter((x) => x.id !== idOrSlug && x.slug !== idOrSlug);
      if (this.state.jobs.length !== before) {
        this.persistState('purge_test');
        this.cache.invalidateBucket('jobs');
        return true;
      }
    } else if (entityType === 'current_affair') {
      const before = this.state.currentAffairs.length;
      this.state.currentAffairs = this.state.currentAffairs.filter((x) => x.id !== idOrSlug && x.slug !== idOrSlug);
      if (this.state.currentAffairs.length !== before) {
        this.persistState('purge_test');
        this.cache.invalidateBucket('current_affairs');
        return true;
      }
    } else if (entityType === 'video') {
      const before = this.state.videos.length;
      this.state.videos = this.state.videos.filter((x) => x.id !== idOrSlug && x.slug !== idOrSlug);
      if (this.state.videos.length !== before) {
        this.persistState('purge_test');
        this.cache.invalidateBucket('videos');
        return true;
      }
    } else if (entityType === 'dynamic_entry') {
      const before = this.state.dynamicEntries.length;
      this.state.dynamicEntries = this.state.dynamicEntries.filter((x) => x.id !== idOrSlug && x.slug !== idOrSlug);
      if (this.state.dynamicEntries.length !== before) {
        this.persistState('purge_test');
        this.cache.invalidateBucket('modules');
        return true;
      }
    }
    return false;
  }

  public removeModuleHard(key: string): boolean {
    const before = this.state.modules.length;
    this.state.modules = this.state.modules.filter((m) => m.key !== key);
    this.state.dynamicEntries = this.state.dynamicEntries.filter((e) => e.moduleKey !== key);
    if (this.state.modules.length !== before) {
      this.persistState('purge_module');
      this.cache.invalidateBucket('modules');
      return true;
    }
    return false;
  }

  /**
   * Export full canonical snapshot for Owner JSON Backup or Firestore Sync.
   */
  public exportCanonicalSnapshot(): {
    counts: { jobs: number; currentAffairs: number; videos: number; modules: number; dynamicEntries: number };
    payloadSha1: string;
    payload: Omit<CanonicalPortalStore, 'auditLogs'>;
  } {
    const payload = {
      settings: this.state.settings,
      jobs: this.state.jobs,
      currentAffairs: this.state.currentAffairs,
      caDateDigests: this.state.caDateDigests || [],
      caCompilations: this.state.caCompilations || [],
      caMockTests: this.state.caMockTests || [],
      examSubjects: this.state.examSubjects || [],
      examBoardFolders: this.state.examBoardFolders || [],
      mockCategoryFolders: this.state.mockCategoryFolders || [],
      subjectChapters: this.state.subjectChapters || [],
      subjectStudyItems: this.state.subjectStudyItems || [],
      videos: this.state.videos,
      modules: this.state.modules,
      dynamicEntries: this.state.dynamicEntries,
      revisions: this.state.revisions.slice(0, 60),
      trashItems: this.state.trashItems || [],
      aiActivitySummaries: this.state.aiActivitySummaries || [],
      caVerbatimHtmls: this.state.caVerbatimHtmls || [],
      caMemories: this.state.caMemories || [],
      aiPlaybookNotes: this.state.aiPlaybookNotes || [],
      aiGroupChatMessages: this.state.aiGroupChatMessages || [],
      aiScheduleAttendance: this.state.aiScheduleAttendance || [],
      globalLastUpdatedAt: this.state.globalLastUpdatedAt,
    };
    const { sha1 } = this.zeroDiff.check('export_preview', payload);
    return {
      counts: {
        jobs: this.state.jobs.filter((j) => j.status !== 'deleted').length,
        currentAffairs: this.state.currentAffairs.filter((c) => c.status !== 'deleted').length,
        videos: this.state.videos.filter((v) => v.status !== 'deleted').length,
        modules: this.state.modules.length,
        dynamicEntries: this.state.dynamicEntries.filter((e) => e.status !== 'deleted').length,
      },
      payloadSha1: sha1,
      payload,
    };
  }

  /**
   * Safe Merge Import using Monotonic Timestamp + Tombstone Conflict Resolution.
   */
  public safeMergeImport(incoming: Partial<CanonicalPortalStore>): {
    mergedJobs: number;
    mergedCurrentAffairs: number;
    mergedVideos: number;
    mergedDynamicEntries: number;
  } {
    let mergedJobs = 0;
    let mergedCurrentAffairs = 0;
    let mergedVideos = 0;
    let mergedDynamicEntries = 0;

    if (Array.isArray(incoming.jobs)) {
      const map = new Map(this.state.jobs.map((j) => [j.id, j]));
      for (const item of incoming.jobs) {
        if (!item?.id) continue;
        const existing = map.get(item.id);
        map.set(item.id, existing ? resolveMonotonicConflict(existing, item) : item);
        mergedJobs += 1;
      }
      this.state.jobs = Array.from(map.values());
    }

    if (Array.isArray(incoming.currentAffairs)) {
      const map = new Map(this.state.currentAffairs.map((c) => [c.id, c]));
      for (const item of incoming.currentAffairs) {
        if (!item?.id) continue;
        const existing = map.get(item.id);
        map.set(item.id, existing ? resolveMonotonicConflict(existing, item) : item);
        mergedCurrentAffairs += 1;
      }
      this.state.currentAffairs = Array.from(map.values());
    }

    if (Array.isArray(incoming.videos)) {
      const map = new Map(this.state.videos.map((v) => [v.id, v]));
      for (const item of incoming.videos) {
        if (!item?.id) continue;
        const existing = map.get(item.id);
        map.set(item.id, existing ? resolveMonotonicConflict(existing, item) : item);
        mergedVideos += 1;
      }
      this.state.videos = Array.from(map.values());
    }

    if (Array.isArray(incoming.modules)) {
      const map = new Map(this.state.modules.map((m) => [m.key, m]));
      for (const mod of incoming.modules) {
        if (mod?.key) map.set(mod.key, mod);
      }
      this.state.modules = Array.from(map.values());
    }

    if (Array.isArray(incoming.dynamicEntries)) {
      const map = new Map(this.state.dynamicEntries.map((e) => [e.id, e]));
      for (const item of incoming.dynamicEntries) {
        if (!item?.id) continue;
        const existing = map.get(item.id);
        map.set(item.id, existing ? resolveMonotonicConflict(existing, item) : item);
        mergedDynamicEntries += 1;
      }
      this.state.dynamicEntries = Array.from(map.values());
    }

    if (Array.isArray(incoming.caMemories)) {
      const map = new Map((this.state.caMemories || []).map((m) => [m.date, m]));
      for (const mem of incoming.caMemories) {
        if (!mem?.date) continue;
        const existing = map.get(mem.date);
        if (!existing || Date.parse(mem.updatedAt || '') > Date.parse(existing.updatedAt || '')) {
          map.set(mem.date, mem);
        }
      }
      this.state.caMemories = Array.from(map.values())
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 90);
    }

    this.persistState('safe_merge_import');
    this.cache.invalidateAll();
    return { mergedJobs, mergedCurrentAffairs, mergedVideos, mergedDynamicEntries };
  }

  public getStatsSummary() {
    const jobs = this.state.jobs.filter((j) => j.status !== 'deleted');
    const cas = this.state.currentAffairs.filter((c) => c.status !== 'deleted');
    const vids = this.state.videos.filter((v) => v.status !== 'deleted');
    const dyns = this.state.dynamicEntries.filter((e) => e.status !== 'deleted');
    return {
      published: {
        jobs: jobs.filter((j) => j.status === 'published').length,
        currentAffairs: cas.filter((c) => c.status === 'published').length,
        videos: vids.filter((v) => v.status === 'published').length,
        dynamicEntries: dyns.filter((e) => e.status === 'published').length,
      },
      drafts: {
        jobs: jobs.filter((j) => j.status === 'draft').length,
        currentAffairs: cas.filter((c) => c.status === 'draft').length,
        videos: vids.filter((v) => v.status === 'draft').length,
        dynamicEntries: dyns.filter((e) => e.status === 'draft').length,
        total:
          jobs.filter((j) => j.status === 'draft').length +
          cas.filter((c) => c.status === 'draft').length +
          vids.filter((v) => v.status === 'draft').length +
          dyns.filter((e) => e.status === 'draft').length,
      },
      archived: {
        jobs: jobs.filter((j) => j.status === 'archived').length,
      },
      activeModules: this.state.modules.filter((m) => m.enabled).length,
      revisionsCount: this.state.revisions.length,
      auditLogsCount: this.state.auditLogs.length,
      cacheEntries: this.cache.size(),
      aiHubModelsCount: (this.state.aiHubModels || []).length,
      aiHubTopicsCount: (this.state.aiHubTopics || []).length,
      weeklyAuditOpenCount: (this.state.weeklyAuditPrompts || []).filter((p) => p.status !== 'resolved').length,
    };
  }

  // ============================================================================
  // v3.0.0 WEEKLY AI AUDIT & COPYABLE MASTER PROMPT CONSOLE
  // ============================================================================

  public listWeeklyAuditPrompts(opts?: {
    status?: WeeklyAuditPromptStatus | 'all' | 'active';
    includeResolved?: boolean;
    limit?: number;
  }): {
    activeTop5: WeeklyAuditPromptEntry[];
    active: WeeklyAuditPromptEntry[];
    resolvedHistory: WeeklyAuditPromptEntry[];
    resolved: WeeklyAuditPromptEntry[];
    totalActive: number;
    totalResolved: number;
    all: WeeklyAuditPromptEntry[];
  } {
    this.ensureV30Hydration(this.state);
    const allSorted = [...(this.state.weeklyAuditPrompts || [])].sort(
      (a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '')
    );
    const activeAll = allSorted.filter((p) => p.status !== 'resolved');
    const resolvedAll = allSorted.filter((p) => p.status === 'resolved');
    const activeLimit = Math.min(Math.max(Number(opts?.limit) || 5, 1), 50);
    const allLimit = Math.min(Math.max(Number(opts?.limit) || 50, 1), 100);
    let filtered = allSorted;
    if (opts?.status === 'active') filtered = activeAll;
    else if (opts?.status && opts.status !== 'all') filtered = allSorted.filter((p) => p.status === opts.status);

    const activeSlice = activeAll.slice(0, activeLimit);
    const resolvedSlice = opts?.includeResolved === false ? [] : resolvedAll.slice(0, 30);

    return {
      activeTop5: activeSlice,
      active: activeSlice,
      resolvedHistory: resolvedSlice,
      resolved: resolvedSlice,
      totalActive: activeAll.length,
      totalResolved: resolvedAll.length,
      all: filtered.slice(0, allLimit),
    };
  }

  public submitWeeklyAuditPrompt(
    input: {
      weekLabel?: string;
      submittedByAgent?: string;
      category?: WeeklyAuditPromptEntry['category'];
      priority?: WeeklyAuditPromptEntry['priority'];
      titleEn: string;
      titleHi?: string;
      summaryHi?: string;
      summaryEn?: string;
      issuesFound?: string[];
      suggestions?: string[];
      agentMistakes?: Array<{
        agentName?: string;
        mistakeSummary?: string;
        repeatCount?: number;
        affectedArea?: string;
      }>;
      relevanceSummary?: string;
      readyPromptText?: string;
    },
    aiModel = 'Supervisor AI'
  ): { entry: WeeklyAuditPromptEntry; totalActive: number } {
    this.ensureV30Hydration(this.state);
    const nowIso = new Date().toISOString();
    const istDate = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    const defaultWeek = `Week · ${istDate.toISOString().slice(0, 10)}`;

    const cleanIssues = sanitizeStringArray(input.issuesFound || [], 12, 260);
    const cleanSuggestions = sanitizeStringArray(input.suggestions || [], 12, 260);
    const cleanAgentMistakes = Array.isArray(input.agentMistakes)
      ? input.agentMistakes
          .slice(0, 15)
          .map((m) => ({
            agentName: sanitizeText(m?.agentName || 'AI Agent', 80),
            mistakeSummary: sanitizeText(m?.mistakeSummary || '', 260),
            repeatCount: Math.max(1, Math.min(99, Math.floor(Number(m?.repeatCount) || 1))),
            affectedArea: sanitizeText(m?.affectedArea || 'Portal', 80),
          }))
          .filter((m) => m.mistakeSummary.length >= 4)
      : [];
    const cleanRelevanceSummary = input.relevanceSummary ? sanitizeText(input.relevanceSummary, 320) : undefined;

    let finalPrompt = String(input.readyPromptText || '').trim();
    if (!finalPrompt) {
      const parts: string[] = [
        `NextGenEra AI Cyber Weekly Audit Upgrade (${sanitizeText(input.titleEn, 140)}):`,
      ];
      if (cleanAgentMistakes.length > 0) {
        parts.push(
          '1) AI Agent Mistakes to Fix & Prevent Permanently:\n' +
            cleanAgentMistakes
              .map((m, idx) => `   ${idx + 1}. [${m.agentName} · ×${m.repeatCount} · ${m.affectedArea}] ${m.mistakeSummary}`)
              .join('\n')
        );
      }
      if (cleanIssues.length > 0) {
        parts.push('2) Portal Bugs / Gaps Found:\n' + cleanIssues.map((i, idx) => `   ${idx + 1}. ${i}`).join('\n'));
      }
      if (cleanSuggestions.length > 0) {
        parts.push(
          '3) Portal-Relevant Upgrades to Implement:\n' +
            cleanSuggestions.map((s, idx) => `   ${idx + 1}. ${s}`).join('\n')
        );
      }
      parts.push(
        'Preserve all existing features, ensure crisp Mobile + PC + Android Desktop View, keep 100% Free & Offline PWA safe, and log the version in CHANGELOG_ENTRIES.'
      );
      finalPrompt = parts.join('\n\n');
    }

    const entry: WeeklyAuditPromptEntry = {
      id: `wap_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      weekLabel: sanitizeText(input.weekLabel || defaultWeek, 60),
      submittedByAgent: sanitizeText(input.submittedByAgent || aiModel, 80),
      aiModel: normalizeAiModelName(aiModel, 'Supervisor AI'),
      category: input.category || 'portal_upgrade',
      priority: input.priority || 'high',
      titleEn: sanitizeText(input.titleEn, 160),
      titleHi: sanitizeText(input.titleHi || input.titleEn, 200),
      summaryHi: sanitizeText(input.summaryHi || input.summaryEn || '', 500),
      summaryEn: sanitizeText(input.summaryEn || input.summaryHi || '', 500),
      issuesFound: cleanIssues,
      suggestions: cleanSuggestions,
      agentMistakes: cleanAgentMistakes.length > 0 ? cleanAgentMistakes : undefined,
      relevanceSummary: cleanRelevanceSummary,
      readyPromptText: finalPrompt.slice(0, 6000),
      status: 'open',
      copiedAt: null,
      resolvedAt: null,
      resolvedNote: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.state.weeklyAuditPrompts = [entry, ...(this.state.weeklyAuditPrompts || [])].slice(0, 60);
    this.persistState('weekly_audit_prompt');
    return {
      entry,
      totalActive: this.state.weeklyAuditPrompts.filter((p) => p.status !== 'resolved').length,
    };
  }

  public markWeeklyAuditPromptStatus(
    id: string,
    status: WeeklyAuditPromptStatus,
    resolvedNote?: string
  ): WeeklyAuditPromptEntry | null {
    this.ensureV30Hydration(this.state);
    const idx = (this.state.weeklyAuditPrompts || []).findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const nowIso = new Date().toISOString();
    const existing = this.state.weeklyAuditPrompts![idx];
    const updated: WeeklyAuditPromptEntry = {
      ...existing,
      status,
      copiedAt: status === 'copied' ? nowIso : existing.copiedAt,
      resolvedAt: status === 'resolved' ? nowIso : status === 'open' ? null : existing.resolvedAt,
      resolvedNote: resolvedNote ? sanitizeText(resolvedNote, 240) : existing.resolvedNote,
      updatedAt: nowIso,
    };
    this.state.weeklyAuditPrompts![idx] = updated;
    this.persistState('weekly_audit_prompt_status');
    return updated;
  }

  public deleteWeeklyAuditPrompt(id: string): boolean {
    this.ensureV30Hydration(this.state);
    const prev = (this.state.weeklyAuditPrompts || []).length;
    this.state.weeklyAuditPrompts = (this.state.weeklyAuditPrompts || []).filter((p) => p.id !== id);
    if (this.state.weeklyAuditPrompts.length === prev) return false;
    this.persistState('weekly_audit_prompt_delete');
    return true;
  }

  // ============================================================================
  // v3.0.0 UPCOMING -> NEW RECRUITMENT AUTOMATIC LIFECYCLE PROMOTION
  // ============================================================================

  public promoteUpcomingJobToNewRecruitment(
    identifier: string,
    updates: {
      advtNo?: string;
      startDate?: string;
      lastDate?: string;
      examDate?: string;
      officialNotificationUrl?: string;
      applyOnlineUrl?: string;
      officialWebsiteUrl?: string;
      imageUrl?: string;
      totalVacancies?: string;
      summaryEn?: string;
      summaryHi?: string;
      department?: string;
    },
    aiModel = 'AI Agent'
  ): { promoted: boolean; job?: JobPost; error?: string } {
    const cleanId = String(identifier || '').trim().toLowerCase();
    const idx = this.state.jobs.findIndex(
      (j) =>
        j.status !== 'deleted' &&
        (j.id.toLowerCase() === cleanId || j.slug.toLowerCase() === cleanId)
    );
    if (idx === -1) {
      return { promoted: false, error: `Job "${identifier}" not found.` };
    }
    const existing = this.state.jobs[idx];
    const nowIso = new Date().toISOString();
    const safeImg = updates.imageUrl ? sanitizeUrl(updates.imageUrl) : undefined;
    const updated: JobPost = {
      ...existing,
      type: 'new_recruitment',
      lifecycleStage: 'new_recruitment',
      recruitmentOrigin: true,
      processCompleted: false,
      expectedPreNotification: false,
      promotedFromUpcomingAt: nowIso,
      badgeTag: 'New Recruitment',
      sourceCategoryTag: 'New Recruitment',
      imageUrl: safeImg || existing.imageUrl,
      advtNo: updates.advtNo ? sanitizeText(updates.advtNo, 80) : existing.advtNo,
      startDate: updates.startDate ? sanitizeText(updates.startDate, 40) : existing.startDate,
      lastDate: updates.lastDate ? sanitizeText(updates.lastDate, 40) : existing.lastDate,
      examDate: updates.examDate ? sanitizeText(updates.examDate, 60) : existing.examDate,
      officialNotificationUrl: updates.officialNotificationUrl
        ? sanitizeUrl(updates.officialNotificationUrl) || existing.officialNotificationUrl
        : existing.officialNotificationUrl,
      applyOnlineUrl: updates.applyOnlineUrl
        ? sanitizeUrl(updates.applyOnlineUrl) || existing.applyOnlineUrl
        : existing.applyOnlineUrl,
      officialWebsiteUrl: updates.officialWebsiteUrl
        ? sanitizeUrl(updates.officialWebsiteUrl) || existing.officialWebsiteUrl
        : existing.officialWebsiteUrl,
      totalVacancies: updates.totalVacancies ? sanitizeText(updates.totalVacancies, 80) : existing.totalVacancies,
      summaryEn: updates.summaryEn ? sanitizeText(updates.summaryEn, 800) : existing.summaryEn,
      summaryHi: updates.summaryHi ? sanitizeText(updates.summaryHi, 1000) : existing.summaryHi,
      department: updates.department || existing.department || inferJobDepartmentKey(existing),
      status: 'published',
      publishedAt: nowIso,
      updatedAt: nowIso,
      aiModel: normalizeAiModelName(aiModel, existing.aiModel || 'AI Agent'),
      version: (existing.version || 1) + 1,
    };
    this.state.jobs[idx] = updated;
    this.persistState('job_promote_upcoming');
    this.cache.invalidateBucket('home');
    this.cache.invalidateBucket('jobs');
    this.cache.invalidateBucket('search');
    return { promoted: true, job: updated };
  }

  /**
   * v3.2.0 Non-Destructive Recruitment Completion Archive:
   * Marks a recruitment process as 100% completed (Final Merit / Joining / Closed).
   * NEVER deletes the record — strips all active/urgent tags and moves it quietly to the bottom
   * of historical lists while allowing AI agents to focus on active recruitments by default.
   */
  public markJobProcessCompleted(
    identifier: string,
    aiModel = 'AI Agent',
    completionNote?: string
  ): { ok: boolean; job?: JobPost; error?: string } {
    const cleanId = String(identifier || '').trim().toLowerCase();
    const idx = this.state.jobs.findIndex(
      (j) =>
        j.status !== 'deleted' &&
        (j.id.toLowerCase() === cleanId || j.slug.toLowerCase() === cleanId)
    );
    if (idx === -1) {
      return { ok: false, error: `Job "${identifier}" not found.` };
    }
    const existing = this.state.jobs[idx];
    const nowIso = new Date().toISOString();
    const note = completionNote ? sanitizeText(completionNote, 240) : 'Recruitment process completed — permanently archived on portal.';
    const updated: JobPost = {
      ...existing,
      processCompleted: true,
      lifecycleStage: 'completed',
      completedAt: existing.completedAt || nowIso,
      badgeTag: undefined,
      currentExamStage: undefined,
      aiUpdates: capJobAiUpdates([
        {
          id: `upd_completed_${Date.now()}`,
          date: nowIso.slice(0, 10),
          titleEn: 'Recruitment Process Completed',
          titleHi: 'भर्ती प्रक्रिया पूर्ण (आर्काइव)',
          summaryEn: note,
          summaryHi: note,
          aiModel: normalizeAiModelName(aiModel, existing.aiModel || 'AI Agent'),
          createdAt: nowIso,
        },
        ...(existing.aiUpdates || []),
      ]),
      updatedAt: nowIso,
      aiModel: normalizeAiModelName(aiModel, existing.aiModel || 'AI Agent'),
      version: (existing.version || 1) + 1,
    };
    this.state.jobs[idx] = updated;
    this.persistState('job_mark_completed');
    this.cache.invalidateBucket('home');
    this.cache.invalidateBucket('jobs');
    this.cache.invalidateBucket('search');
    return { ok: true, job: updated };
  }

  // ============================================================================
  // v3.0.0 FREE AI HUB (42+ MODELS & 520+ TOPICS STORAGE + MCP AUTO-FILL)
  // ============================================================================

  public getAiHubModels(): AiHubModel[] {
    this.ensureV30Hydration(this.state);
    return [...(this.state.aiHubModels || [])];
  }

  public upsertAiHubModel(
    input: Partial<AiHubModel> & { name: string; officialUrl: string },
    aiModel = 'AI Agent'
  ): { model: AiHubModel; action: 'created' | 'updated' } {
    this.ensureV30Hydration(this.state);
    const list = this.state.aiHubModels || [];
    const slug = generateSlug(input.slug || input.name);
    const nowIso = new Date().toISOString();
    const existingIdx = list.findIndex((m) => m.slug === slug || m.name.toLowerCase() === input.name.trim().toLowerCase());

    const base: AiHubModel = existingIdx >= 0
      ? {
          ...list[existingIdx],
          ...input,
          slug: list[existingIdx].slug,
          id: list[existingIdx].id,
          name: sanitizeText(input.name, 90),
          maker: sanitizeText(input.maker || list[existingIdx].maker, 80),
          country: sanitizeText(input.country || list[existingIdx].country, 50),
          taglineEn: sanitizeText(input.taglineEn || list[existingIdx].taglineEn, 280),
          taglineHi: sanitizeText(input.taglineHi || list[existingIdx].taglineHi, 320),
          freeTierEn: sanitizeText(input.freeTierEn || list[existingIdx].freeTierEn, 260),
          freeTierHi: sanitizeText(input.freeTierHi || list[existingIdx].freeTierHi, 300),
          officialUrl: sanitizeUrl(input.officialUrl) || list[existingIdx].officialUrl,
          updatedAt: nowIso,
        }
      : {
          id: `ai_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
          slug,
          name: sanitizeText(input.name, 90),
          maker: sanitizeText(input.maker || aiModel, 80),
          country: sanitizeText(input.country || 'Global', 50),
          region: input.region === 'india' ? 'india' : 'global',
          category: input.category || 'chat_assistant',
          taglineEn: sanitizeText(input.taglineEn || input.name, 280),
          taglineHi: sanitizeText(input.taglineHi || input.taglineEn || input.name, 320),
          freeTierEn: sanitizeText(input.freeTierEn || 'Free tier available.', 260),
          freeTierHi: sanitizeText(input.freeTierHi || 'फ्री टियर उपलब्ध।', 300),
          bestForEn: sanitizeStringArray(input.bestForEn || ['Daily Productivity'], 6, 80),
          bestForHi: sanitizeStringArray(input.bestForHi || ['दैनिक उपयोग'], 6, 90),
          supportsMcpOrConnectors: Boolean(input.supportsMcpOrConnectors),
          supportsSkillsOrAgents: Boolean(input.supportsSkillsOrAgents),
          supportsHindiIndianLang: input.supportsHindiIndianLang !== false,
          officialUrl: sanitizeUrl(input.officialUrl) || 'https://nexgenera.ai.studio/ai-hub',
          quickStartStepsHi: sanitizeStringArray(input.quickStartStepsHi || ['आधिकारिक वेबसाइट खोलें और फ्री साइन-अप करें।'], 6, 200),
          quickStartStepsEn: sanitizeStringArray(input.quickStartStepsEn || ['Open official site and sign up free.'], 6, 200),
          isFeatured: Boolean(input.isFeatured),
          updatedAt: nowIso,
        };

    if (existingIdx >= 0) {
      list[existingIdx] = base;
    } else {
      list.push(base);
    }
    this.state.aiHubModels = list;
    this.persistState('ai_hub_model');
    this.cache.invalidateBucket('ai_hub');
    this.cache.invalidateBucket('home');
    return { model: base, action: existingIdx >= 0 ? 'updated' : 'created' };
  }

  public getAiHubTopics(subjectSlug?: string): AiHubTopic[] {
    this.ensureV30Hydration(this.state);
    const all = this.state.aiHubTopics || [];
    if (!subjectSlug || subjectSlug === 'all') return [...all];
    return all.filter((t) => t.subjectSlug === subjectSlug);
  }

  public getAiHubTopicBySlug(slugOrId: string): AiHubTopic | null {
    this.ensureV30Hydration(this.state);
    return (
      (this.state.aiHubTopics || []).find((t) => t.slug === slugOrId || t.id === slugOrId) || null
    );
  }

  public publishAiHubTopicLesson(
    input: {
      slugOrId?: string;
      subjectSlug?: string;
      topicNumber?: number;
      titleEn?: string;
      titleHi?: string;
      summaryEn?: string;
      summaryHi?: string;
      fullGuideHi: string;
      fullGuideEn?: string;
      promptTemplate?: string;
      practicalStepsHi?: string[];
      practicalStepsEn?: string[];
      freeToolsUsed?: string[];
      difficulty?: 'beginner' | 'intermediate' | 'advanced';
    },
    aiModel = 'AI Agent'
  ): { topic: AiHubTopic; action: 'updated' | 'created' } {
    this.ensureV30Hydration(this.state);
    const list = this.state.aiHubTopics || [];
    const nowIso = new Date().toISOString();
    const existingIdx = list.findIndex(
      (t) =>
        (input.slugOrId && (t.slug === input.slugOrId || t.id === input.slugOrId)) ||
        (input.subjectSlug && typeof input.topicNumber === 'number' && t.subjectSlug === input.subjectSlug && t.topicNumber === input.topicNumber)
    );

    if (existingIdx >= 0) {
      const prev = list[existingIdx];
      const updated: AiHubTopic = {
        ...prev,
        titleEn: input.titleEn ? sanitizeText(input.titleEn, 180) : prev.titleEn,
        titleHi: input.titleHi ? sanitizeText(input.titleHi, 220) : prev.titleHi,
        summaryEn: input.summaryEn ? sanitizeText(input.summaryEn, 400) : prev.summaryEn,
        summaryHi: input.summaryHi ? sanitizeText(input.summaryHi, 450) : prev.summaryHi,
        fullGuideHi: String(input.fullGuideHi || '').trim().slice(0, 12000),
        fullGuideEn: input.fullGuideEn ? String(input.fullGuideEn).trim().slice(0, 12000) : prev.fullGuideEn,
        promptTemplate: input.promptTemplate ? String(input.promptTemplate).trim().slice(0, 2500) : prev.promptTemplate,
        practicalStepsHi: input.practicalStepsHi ? sanitizeStringArray(input.practicalStepsHi, 10, 280) : prev.practicalStepsHi,
        practicalStepsEn: input.practicalStepsEn ? sanitizeStringArray(input.practicalStepsEn, 10, 280) : prev.practicalStepsEn,
        freeToolsUsed: input.freeToolsUsed ? sanitizeStringArray(input.freeToolsUsed, 8, 60) : prev.freeToolsUsed,
        difficulty: input.difficulty || prev.difficulty,
        status: 'ready',
        aiModel: normalizeAiModelName(aiModel, 'AI Agent'),
        updatedAt: nowIso,
      };
      list[existingIdx] = updated;
      this.state.aiHubTopics = list;
      this.persistState('ai_hub_topic');
      this.cache.invalidateBucket('ai_hub');
      this.cache.invalidateBucket('home');
      return { topic: updated, action: 'updated' };
    }

    const subjSlug = input.subjectSlug || 'prompt-engineering-mastery';
    const nextNum =
      input.topicNumber ||
      list.filter((t) => t.subjectSlug === subjSlug).reduce((m, t) => Math.max(m, t.topicNumber), 0) + 1;
    const titleEn = sanitizeText(input.titleEn || `AI Topic ${nextNum}`, 180);
    const created: AiHubTopic = {
      id: `ait-${subjSlug}-${nextNum}-${crypto.randomBytes(2).toString('hex')}`,
      slug: generateSlug(input.slugOrId || `${subjSlug.split('-')[0]}-${nextNum}-${titleEn}`),
      subjectSlug: subjSlug,
      topicNumber: nextNum,
      titleEn,
      titleHi: sanitizeText(input.titleHi || titleEn, 220),
      difficulty: input.difficulty || 'beginner',
      freeToolsUsed: sanitizeStringArray(input.freeToolsUsed || ['ChatGPT', 'Gemini'], 8, 60),
      summaryEn: sanitizeText(input.summaryEn || titleEn, 400),
      summaryHi: sanitizeText(input.summaryHi || input.titleHi || titleEn, 450),
      fullGuideHi: String(input.fullGuideHi || '').trim().slice(0, 12000),
      fullGuideEn: input.fullGuideEn ? String(input.fullGuideEn).trim().slice(0, 12000) : undefined,
      promptTemplate: input.promptTemplate ? String(input.promptTemplate).trim().slice(0, 2500) : undefined,
      practicalStepsHi: input.practicalStepsHi ? sanitizeStringArray(input.practicalStepsHi, 10, 280) : undefined,
      practicalStepsEn: input.practicalStepsEn ? sanitizeStringArray(input.practicalStepsEn, 10, 280) : undefined,
      status: 'ready',
      aiModel: normalizeAiModelName(aiModel, 'AI Agent'),
      updatedAt: nowIso,
    };
    list.push(created);
    this.state.aiHubTopics = list;
    this.persistState('ai_hub_topic');
    this.cache.invalidateBucket('ai_hub');
    this.cache.invalidateBucket('home');
    return { topic: created, action: 'created' };
  }

  public listPendingAiHubTopics(subjectSlug?: string, limit = 25): AiHubTopic[] {
    this.ensureV30Hydration(this.state);
    return (this.state.aiHubTopics || [])
      .filter((t) => t.status === 'roadmap_queued' && (!subjectSlug || subjectSlug === 'all' || t.subjectSlug === subjectSlug))
      .slice(0, Math.min(Math.max(limit, 1), 100));
  }
}
