import type {
  ApprenticeshipTrack,
  ContentStatus,
  JobCategoryVacancyRow,
  JobDirectLinkRow,
  JobExamPatternRow,
  JobFaqItem,
  JobFeeItem,
  JobHighlightRow,
  JobImportantDate,
  JobPhysicalStandardRow,
  JobPostType,
  JobSalaryRow,
  JobSector,
  JobVacancyRow,
  TechnicalTrack,
} from '../../../shared/types';
import {
  evaluateJobBoxState,
  getJobSector,
  getSectorHubBoxes,
  isJobProcessCompleted,
  isLastDateSoonJob,
  isOfflineJob,
  isTechnicalJob,
  matchesSectorView,
  matchesTechnicalSubBox,
  sortJobsForBox,
} from '../../../shared/jobCategories';
import { STRICT_UPCOMING_TO_NEW_RECRUITMENT_RULE } from '../../../shared/v30Rules';
import { getPanIndiaBoardChecklist } from '../../../shared/indiaBoardsDirectory';
import {
  auditBatchPhotoCompletion,
  auditJobContentDepth,
  normalizePhotoUrlForDedup,
  validatePhotoAccuracyMetadata,
} from '../../../shared/currentAffairs';
import {
  generateSlug,
  getDeadlineInfo,
  isValidExternalUrl,
  normalizeAiModelName,
  sanitizeStringArray,
  sanitizeText,
  sanitizeUrl,
} from '../../../shared/utils';
import { findDuplicateJob } from '../../services/dedupService';
import {
  auditJobLinksBundle,
  validateOfficialUrlLive,
} from '../../services/linkValidator';
import {
  STRICT_ANTI_FAKE_JOB_NOTIFICATION_RULE_TEXT,
  STRICT_JOB_DETAILED_FORMAT_RULE_TEXT,
  sortJobsNewestFirst,
  validateJobAuthenticityAndNotification,
  validateJobDetailedFormat,
} from '../../../shared/v26Rules';
import { type McpToolBundle, requireMasterDev, sortNewestFirst } from './types';

function collectExistingJobPhotoUrls(
  store: { getAllJobs: (includeAll?: boolean) => Array<{ id: string; slug: string; imageUrl?: string }> },
  excludeIdOrSlug?: string
): Set<string> {
  const urls = new Set<string>();
  for (const job of store.getAllJobs(true)) {
    if (excludeIdOrSlug && (job.id === excludeIdOrSlug || job.slug === excludeIdOrSlug)) continue;
    if (job.imageUrl) {
      const norm = normalizePhotoUrlForDedup(job.imageUrl);
      if (norm) urls.add(norm);
    }
  }
  return urls;
}

export const jobsToolsBundle: McpToolBundle = {
  definitions: [
    {
      name: 'job_list_posts',
      description: 'List Jobs, Admit Cards, Results, Answer Keys, or Syllabus entries newest-first with rich filters.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          sector: { type: 'string', enum: ['all', 'govt', 'private', 'technical', 'apprenticeship'] },
          type: {
            type: 'string',
            enum: [
              'all',
              'latest_job',
              'new_recruitment',
              'upcoming_recruitment',
              'offline_jobs',
              'last_date_soon',
              'admit_card',
              'result',
              'answer_key',
              'syllabus',
              'admission',
              'sarkari_yojana',
              'scholarship',
              'certificate',
              'latest_blog',
              'private_it',
              'private_banking',
              'private_remote',
              'private_walkin',
              'private_fresher',
              'private_core',
              'private_sales',
              'tech_govt',
              'tech_private',
              'tech_iti',
              'tech_diploma',
              'tech_btech',
              'govt_apprenticeship',
              'private_apprenticeship',
              'apprenticeship_result',
              'apprenticeship_guide',
            ],
          },
          status: { type: 'string', enum: ['all', 'published', 'draft', 'archived'] },
          category: { type: 'string' },
          state: { type: 'string' },
          includeCompleted: {
            type: 'boolean',
            description: 'Default false: skips completed/archived recruitments so AI agents focus 100% on active recruitments. Completed records are NEVER deleted and count is returned in completedArchiveSummary.',
          },
          limit: { type: 'number' },
        },
      },
    },
    {
      name: 'job_get_detail',
      description: 'Get full structured detail of a Job/Admit Card/Result entry including important dates, fees, vacancies, and updates.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: { identifier: { type: 'string', description: 'Job ID or slug.' } },
        required: ['identifier'],
      },
    },
    {
      name: 'job_check_duplicate',
      description: 'Run the 4-layer Job Deduplication Shield check BEFORE publishing to find existing matching recruitments.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          titleEn: { type: 'string' },
          organizationEn: { type: 'string' },
          advtNo: { type: 'string' },
          officialNotificationUrl: { type: 'string' },
          applyOnlineUrl: { type: 'string' },
        },
        required: ['titleEn'],
      },
    },
    {
      name: 'job_list_expiring_soon',
      description: 'Find published jobs whose application deadline closes within N days (default 5) or has already expired.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          withinDays: { type: 'number', description: 'Default 5 days.' },
          includeExpired: { type: 'boolean', description: 'Include past-deadline open jobs for cleanup.' },
        },
      },
    },
    {
      name: 'job_get_category_and_state_stats',
      description: 'Get breakdown of Jobs by type, category, state, qualification, and status.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'job_publish_or_update',
      description:
        'Create or safely merge-update a verified ULTRA-DETAILED 14-SECTION Job across ALL 4 sectors (govt, private, technical, apprenticeship). STRICT ANTI-SHORT RECRUITMENT RULE: NEVER publish short/skeletal job summaries! Always fill rich Mix Hindi+English overviewHi/overviewEn (300+ chars), 10–15 row highlights[] Overview table, 4+ importantDates[], feeDetails[], salaryStructure[], post/category vacancies, 6–12 requiredDocuments[], 6–11 step howToApplySteps[], 5–10 verified directLinks[] + mandatory official syllabusUrl, closingSummaryHi/En (सारांश/निष्कर्ष), and 3–6 faqs[]. TECHNICAL CROSS-MIRROR RULE: Govt/PSU technical jobs use sector="govt", isTechnical=true, technicalTrack="govt"/"psu"; Private technical jobs use sector="private", isTechnical=true, technicalTrack="private". PURE-OFFLINE RULE: applicationMode="offline" ONLY when online apply does NOT exist.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          sector: {
            type: 'string',
            enum: ['govt', 'private', 'technical', 'apprenticeship'],
            description: 'Target sector: govt, private, technical, or apprenticeship (Apprenticeship is always 4th/last).',
          },
          isTechnical: {
            type: 'boolean',
            description: 'Set true for ANY Govt or Private technical/engineering/ITI/Diploma/B.Tech/IT job so it automatically mirrors into Technical Jobs too!',
          },
          technicalTrack: {
            type: 'string',
            enum: ['govt', 'private', 'psu'],
            description: 'Origin track for technical jobs: govt, psu (mirrors into Govt + Technical), or private (mirrors into Private + Technical).',
          },
          technicalBranch: {
            type: 'string',
            description: 'Technical stream/qualification label (e.g., "ITI / Diploma / B.Tech", "CS / IT", "Civil / Mech / Elec").',
          },
          apprenticeshipTrack: { type: 'string', enum: ['govt', 'private'], description: 'For apprenticeships: govt (Railway/DRDO/PSU) or private (NAPS/Tata/Maruti).' },
          stipendRange: { type: 'string', description: 'Monthly stipend for apprenticeship posts (e.g., "₹8,050 – ₹9,500 / month").' },
          privateCategory: { type: 'string', description: 'Sub-category label for private jobs.' },
          type: {
            type: 'string',
            enum: [
              'latest_job',
              'new_recruitment',
              'upcoming_recruitment',
              'offline_jobs',
              'admit_card',
              'result',
              'answer_key',
              'syllabus',
              'admission',
              'sarkari_yojana',
              'scholarship',
              'certificate',
              'latest_blog',
              'private_it',
              'private_banking',
              'private_remote',
              'private_walkin',
              'private_fresher',
              'private_core',
              'private_sales',
              'tech_govt',
              'tech_private',
              'tech_iti',
              'tech_diploma',
              'tech_btech',
              'govt_apprenticeship',
              'private_apprenticeship',
              'apprenticeship_result',
              'apprenticeship_guide',
            ],
          },
          upcomingSourceUrl: {
            type: 'string',
            description: 'MANDATORY for upcoming_recruitment: direct verified news/official calendar/paper-cut HTTPS proof URL so users can verify the pre-notification source.',
          },
          upcomingSourceLabel: {
            type: 'string',
            description: 'Short source proof label (e.g., "SSC Annual Exam Calendar 2026-27", "PIB Press Release").',
          },
          currentExamStage: {
            type: 'string',
            description: 'Optional multi-stage exam badge (e.g., "CBT-1 Admit Card", "CBT-2 Answer Key", "Tier-2 Result Out").',
          },
          processCompleted: {
            type: 'boolean',
            description: 'Set true ONLY when the entire recruitment process is 100% over (Final Merit/Joining done) — permanently archives at bottom with zero active tags (never deletes).',
          },
          advtNo: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          organizationEn: { type: 'string' },
          organizationHi: { type: 'string' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          category: { type: 'string' },
          state: { type: 'string' },
          qualification: { type: 'string' },
          totalVacancies: { type: 'string' },
          salaryRange: { type: 'string' },
          ageLimit: { type: 'string' },
          applicationFeeSummary: { type: 'string' },
          applicationMode: {
            type: 'string',
            enum: ['online', 'offline', 'both'],
            description:
              'STRICT RULE: Use "offline" ONLY if the form is filled purely offline (postal/in-person) and CANNOT be filled online. Use "both" for hybrid online+offline forms (they will NEVER enter Offline Jobs).',
          },
          startDate: { type: 'string' },
          lastDate: {
            type: 'string',
            description:
              'Exact YYYY-MM-DD deadline. Any job with 0–10 days remaining automatically surfaces in BOTH Last Date Soon (sorted fewest days first) and Latest Update with live Days Left badge.',
          },
          examDate: { type: 'string' },
          importantDates: { type: 'array' },
          feeDetails: { type: 'array' },
          vacancyBreakdown: { type: 'array' },
          selectionProcess: { type: 'array' },
          officialWebsiteUrl: { type: 'string' },
          officialNotificationUrl: { type: 'string' },
          applyOnlineUrl: { type: 'string' },
          syllabusUrl: {
            type: 'string',
            description:
              'MANDATORY for recruitment/exam jobs: Authentic official Syllabus PDF or exact official syllabus page URL (auto-rendered inside Important Official Direct Links AND auto-synced into Govt Syllabus tab!). NEVER use a bare homepage URL labeled as Syllabus PDF.',
          },
          physicalStandards: {
            type: 'array',
            description:
              'Optional Physical Standards (PET/PST) rows for Police/Defence/SI/Constable/Forest Guard posts: [{ category, height, chest, running, longJump, highJump, remarks }].',
          },
          basicRequirements: {
            type: 'array',
            description:
              'Optional simple checklist of basic items candidates must keep ready before applying or checking results (e.g., Roll Number, OTR ID, Passport Photo, Category Certificate).',
          },
          badgeTag: {
            type: 'string',
            description:
              'Optional live status tag shown in Latest Update stream (e.g., "NEW", "Upcoming Recruitment", "Admit Card", "Result", "Answer Key", "Sarkari Yojana", "Scholarship"). Defaults automatically from post type.',
          },
          imageUrl: {
            type: 'string',
            description:
              'REQUIRED real, latest, UNIQUE department/topic-related HTTPS photo (<150 KB compressed WebP/JPEG preferred). NEVER omit imageUrl, NEVER reuse another post photo (duplicates are blocked!), and NEVER cite copyright excuses! Skip ONLY ~2% blatant paid-agency watermarks (Getty/Shutterstock/Alamy/iStock) and immediately pick another clean source.',
          },
          imageAlt: { type: 'string' },
          imageOverlayText: {
            type: 'string',
            description: 'Optional crisp short text displayed cleanly over a bottom dark strip on the photo (max 140 chars).',
          },
          imageEventYear: { type: 'number', description: 'Exact 4-digit year of the event/notification depicted in the photo (e.g., 2026).' },
          imageSourcePage: { type: 'string', description: 'Webpage where the image was sourced.' },
          imageVerifiedRelevance: { type: 'boolean', description: 'Set true after confirming latest topic/department relevance.' },
          authorName: { type: 'string', description: 'Defaults to "Pravej Ahmad".' },
          authorNameHi: { type: 'string', description: 'Defaults to "प्रवेज अहमद".' },
          overviewEn: { type: 'string' },
          overviewHi: { type: 'string' },
          highlights: { type: 'array', description: 'Array of { labelEn, labelHi, value }.' },
          salaryStructure: { type: 'array', description: 'Array of { postName, payLevel, salary }.' },
          categoryVacancies: { type: 'array', description: 'Array of { category, posts, remarks }.' },
          requiredDocuments: { type: 'array', description: 'Checklist of required documents.' },
          examPattern: { type: 'array', description: 'Array of { subject, questions, marks, duration }.' },
          howToApplySteps: { type: 'array', description: 'Ordered step-by-step online application instructions.' },
          directLinks: {
            type: 'array',
            description:
              'Expanded official direct links table rows: Array of { label, linkText, url, note } (e.g., Apply Online, Exam City & Date Status, Exam Date Notice, Official Advertisement PDF, Official Website).',
          },
          closingSummaryEn: { type: 'string' },
          closingSummaryHi: { type: 'string' },
          faqs: { type: 'array', description: 'Array of { questionEn, questionHi, answerEn, answerHi }.' },
          pinned: { type: 'boolean' },
        },
        required: ['titleEn', 'organizationEn'],
      },
    },
    {
      name: 'job_bulk_publish',
      description:
        'Batch publish or merge-update up to 15 Jobs/Admit Cards/Results/Yojana/Blogs in one MCP request. STRICT 100% PHOTO RULE: EVERY item in jobs[] MUST include a real latest department/topic-related HTTPS imageUrl. Inspect photoCompletionAudit in the response and immediately patch any missingSlugs via job_update_fields before finishing!',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          jobs: {
            type: 'array',
            description: 'Array of job objects (max 15) — 100% of items MUST include a real latest topic-related HTTPS imageUrl.',
          },
        },
        required: ['jobs'],
      },
    },
    {
      name: 'job_update_fields',
      description:
        'Patch metadata and photo fields (vacancies, salary, ageLimit, qualification, category, state, advtNo, imageUrl, imageAlt, imageEventYear) on an existing job.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          advtNo: { type: 'string' },
          category: { type: 'string' },
          state: { type: 'string' },
          qualification: { type: 'string' },
          totalVacancies: { type: 'string' },
          salaryRange: { type: 'string' },
          ageLimit: { type: 'string' },
          applicationFeeSummary: { type: 'string' },
          applicationMode: {
            type: 'string',
            enum: ['online', 'offline', 'both'],
            description: 'Use "offline" ONLY for strictly pure-offline forms (never hybrid online+offline "both").',
          },
          imageUrl: { type: 'string', description: 'Unique real latest department/topic-related HTTPS photo URL (never duplicate another job photo).' },
          imageAlt: { type: 'string' },
          imageOverlayText: { type: 'string', description: 'Optional short crisp headline text displayed on the photo.' },
          imageEventYear: { type: 'number' },
          imageSourcePage: { type: 'string' },
          imageVerifiedRelevance: { type: 'boolean' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'job_transition_stage',
      description: 'Promote a recruitment lifecycle stage (e.g., latest_job -> admit_card -> answer_key -> result) and automatically append a live update.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          nextType: {
            type: 'string',
            enum: [
              'latest_job',
              'new_recruitment',
              'upcoming_recruitment',
              'offline_jobs',
              'admit_card',
              'result',
              'answer_key',
              'syllabus',
              'admission',
              'sarkari_yojana',
              'scholarship',
              'certificate',
              'latest_blog',
            ],
          },
          updateTitleEn: { type: 'string' },
          updateTitleHi: { type: 'string' },
          updateSummaryEn: { type: 'string' },
          updateSummaryHi: { type: 'string' },
          officialUrl: { type: 'string' },
        },
        required: ['identifier', 'nextType'],
      },
    },
    {
      name: 'job_extend_deadline',
      description: 'Extend a job application lastDate / examDate and record an official deadline-extension update note.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          newLastDate: { type: 'string', description: 'YYYY-MM-DD' },
          newExamDate: { type: 'string' },
          noteEn: { type: 'string' },
          noteHi: { type: 'string' },
          officialUrl: { type: 'string' },
        },
        required: ['identifier', 'newLastDate'],
      },
    },
    {
      name: 'job_archive_expired_batch',
      description: 'Automatically soft-archive all published latest_job posts whose lastDate has passed by at least graceDays (default 1).',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          graceDays: { type: 'number', description: 'Days past lastDate before archiving (default 1).' },
          dryRun: { type: 'boolean', description: 'Preview expired jobs without modifying when true.' },
        },
      },
    },
    {
      name: 'job_update_important_dates',
      description: 'Replace the Important Dates table (and optional startDate/lastDate/examDate) on an existing job.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          startDate: { type: 'string' },
          lastDate: { type: 'string' },
          examDate: { type: 'string' },
          importantDates: { type: 'array', description: 'List of { labelEn, labelHi, value }.' },
        },
        required: ['identifier', 'importantDates'],
      },
    },
    {
      name: 'job_update_fee_structure',
      description: 'Update the structured category-wise Application Fee table and summary string on a job.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          applicationFeeSummary: { type: 'string' },
          feeDetails: { type: 'array', description: 'List of { category, amount }.' },
        },
        required: ['identifier', 'feeDetails'],
      },
    },
    {
      name: 'job_update_vacancy_breakdown',
      description: 'Replace the Post-wise Vacancy & Eligibility breakdown table and optional totalVacancies count on a job.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          totalVacancies: { type: 'string' },
          vacancyBreakdown: { type: 'array', description: 'List of { postName, totalPosts, eligibility }.' },
        },
        required: ['identifier', 'vacancyBreakdown'],
      },
    },
    {
      name: 'job_update_selection_process',
      description: 'Update the ordered Selection Process stages list (e.g., Tier-I CBT, Tier-II, DV, Medical) on a job.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          selectionProcess: { type: 'array' },
        },
        required: ['identifier', 'selectionProcess'],
      },
    },
    {
      name: 'job_verify_official_links',
      description: 'Update and validate officialWebsiteUrl, officialNotificationUrl, and applyOnlineUrl on a job.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          officialWebsiteUrl: { type: 'string' },
          officialNotificationUrl: { type: 'string' },
          applyOnlineUrl: { type: 'string' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'job_append_live_update',
      description: 'Append a fresh dated official update (e.g., Exam City Out, Corrigendum) to a job (Max-5 cap enforced).',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          date: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          officialUrl: { type: 'string' },
        },
        required: ['identifier', 'titleEn', 'summaryEn'],
      },
    },
    {
      name: 'job_list_and_prune_updates',
      description: 'Inspect or prune/remove specific AI updates by updateId from a job update timeline.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          removeUpdateId: { type: 'string', description: 'Optional update ID to remove.' },
          keepLatest: { type: 'number', description: 'Optional cap 1..5 to trim timeline.' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'job_pin_or_feature',
      description: 'Note: Job pinning is DISABLED portal-wide so all Jobs tabs strictly display the newest/most recently updated job at the very top. Calling this keeps pinned=false.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          pinned: { type: 'boolean' },
        },
        required: ['identifier', 'pinned'],
      },
    },
    {
      name: 'job_update_bilingual_fields',
      description: 'Add or refine Hindi Devanagari and English titles, organization names, and summaries on a job.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          organizationEn: { type: 'string' },
          organizationHi: { type: 'string' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'job_link_related_resources',
      description: 'Cross-link an Explainer Video slug and/or Current Affairs slug directly onto a Job detail page.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          relatedVideoSlug: { type: 'string' },
          relatedCurrentAffairSlug: { type: 'string' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'job_audit_quality_gaps',
      description: 'Audit jobs for missing Hindi titles, empty vacancy tables (applicable recruitment types only), missing official URLs, or missing selection process.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: { includeDrafts: { type: 'boolean' } },
      },
    },
    {
      name: 'job_audit_and_quarantine_fake_jobs',
      description:
        'AUTOMATED ANTI-FAKE-JOB SWEEPER (Supervisor & Jobs AI): Scans all published jobs for fake, speculative, unreleased ("Expected / Coming Soon / TBD"), missing Advt No, or unofficial aggregator-linked recruitments. Set autoQuarantine=true to automatically archive unverified/fake entries (with 1-click rollback safety) and post a Hindi summary in Group AI Command Room — zero manual Owner work!',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          autoQuarantine: {
            type: 'boolean',
            description: 'If true, automatically archives jobs failing official notification authenticity checks (default: false = audit-only preview).',
          },
          maxQuarantineCount: {
            type: 'number',
            description: 'Safety cap on how many fake jobs to auto-quarantine in one run (default: 15, max: 50).',
          },
        },
      },
    },
    {
      name: 'job_set_status',
      description: 'Set job status (draft/archived for Content AI; published requires Master Dev key).',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          status: { type: 'string', enum: ['published', 'draft', 'archived'] },
        },
        required: ['identifier', 'status'],
      },
    },
    {
      name: 'job_get_revision_history',
      description: 'List saved version history snapshots for a Job post.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          identifier: { type: 'string' },
          limit: { type: 'number' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'job_rollback_revision',
      description: 'MASTER DEV ONLY: Roll back a Job post to a previous revision snapshot.',
      tier: 'master_dev',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          revisionId: { type: 'string' },
        },
        required: ['identifier'],
      },
    },
    // ==================== 5 NEW UNIFIED JOBS TOOLS (v2.2.0) ====================
    {
      name: 'job_get_sector_rules_and_checklist',
      description:
        'Call FIRST in Unified Jobs scope: returns exact 4-sector order, v3.2.0 End-to-End Job Lifecycle (Upcoming Source Proof -> New Recruitment -> 3-Day Last Date -> Admit Card -> Answer Key -> Result Out -> Completed Archive), Mandatory 100% Cover Photo rule, Pure-Offline-Only rule, and pre-publish quality checklist.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'job_mark_process_completed',
      description:
        'NON-DESTRUCTIVE COMPLETION ARCHIVE (NEVER DELETES): Marks a recruitment as 100% completed (Final Merit / Joining / Closed). Strips all urgent/active tags and moves it quietly to the bottom of historical records while keeping it permanently accessible on the portal.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string', description: 'Job ID or slug.' },
          completionNote: { type: 'string', description: 'Optional short summary (e.g., "Final Merit List & Joining Completed").' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'job_mark_technical_or_mirror',
      description:
        'Mark or unmark an existing Govt or Private job as Technical (isTechnical, technicalTrack="govt"|"private"|"psu", technicalBranch) so it automatically cross-mirrors across Govt+Technical or Private+Technical.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string', description: 'Job ID or slug.' },
          isTechnical: { type: 'boolean', description: 'True to mirror in Technical Jobs, false to remove from Technical Jobs.' },
          technicalTrack: { type: 'string', enum: ['govt', 'private', 'psu'] },
          technicalBranch: { type: 'string', description: 'e.g. "ITI / Diploma / B.Tech", "CS / IT", "Mechanical / Electrical".' },
        },
        required: ['identifier', 'isTechnical'],
      },
    },
    {
      name: 'job_list_by_sector_and_box',
      description:
        'Inspect jobs exactly as rendered in any of the 4 sectors (govt, private, technical, apprenticeship) and optional hub box (active-only by default so AI agents focus on active recruitments).',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          sector: { type: 'string', enum: ['govt', 'private', 'technical', 'apprenticeship'] },
          boxType: { type: 'string', description: 'Optional hub box slug (e.g., new_recruitment, offline_jobs, last_date_soon, tech_govt, tech_iti, private_it, govt_apprenticeship).' },
          includeCompleted: { type: 'boolean', description: 'Default false: skips completed/archived recruitments so AI focuses on active jobs.' },
          limit: { type: 'number' },
        },
        required: ['sector'],
      },
    },
    {
      name: 'job_update_direct_links_and_faqs',
      description:
        'Targeted update of directLinks table, bilingual FAQs, and officialNotificationUrl on an existing job without rewriting the entire post.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          directLinks: { type: 'array', description: 'Array of { label, linkText, url, note }.' },
          faqs: { type: 'array', description: 'Array of { questionEn, questionHi, answerEn, answerHi }.' },
          officialNotificationUrl: { type: 'string' },
          applyOnlineUrl: { type: 'string' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'job_audit_sector_health',
      description:
        'Audit ALL 4 Jobs sectors (Govt, Private, Technical, Apprenticeship) for live counts, missing photos, expired deadlines, hybrid forms mistakenly tagged offline, and technical jobs missing technicalBranch.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'job_get_india_board_checklist',
      description:
        'PAN-INDIA OFFICIAL BOARD & REPUTED PRIVATE COMPANY MASTER CHECKLIST (ZERO FIREBASE READS): Returns official career/notification URLs covering Central Boards (UPSC, SSC, Railways RRBs/RRCs, IBPS, SBI, RBI, Defence, ISRO, DRDO, PSUs), ALL 28 States + 8 UTs (with deep Bihar BPSC/AEDO, BSSC, BPSSC, CSBC, BTSC, BCECEB, BSPHCL coverage), and Verified Zero-Fee Private Companies (TCS, Infosys, Wipro, HCLTech, L&T, Tata, Mahindra, HDFC, ICICI, etc.). Call this FIRST during scheduled/pan-India job discovery!',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          sector: {
            type: 'string',
            enum: ['all', 'central', 'states', 'bihar', 'private'],
            description: 'Filter checklist by sector or region (default: all).',
          },
          stateQuery: {
            type: 'string',
            description: 'Optional state/UT name filter (e.g., "Bihar", "Uttar Pradesh", "Maharashtra", "Delhi").',
          },
        },
      },
    },
    {
      name: 'job_publish_subtab_item',
      description:
        'SMART UNIFIED SUB-TAB PUBLISHER (COVERS ALL 39 SUB-TABS ACROSS GOVT, PRIVATE, TECHNICAL & APPRENTICESHIP): Publishes any sub-tab item (Latest Job, Upcoming, Pure-Offline, Admit Card, Result, Answer Key, Syllabus, Admission, Sarkari Yojana, Scholarship, Certificate, Latest Blog, Private IT/Banking/Remote/Walk-in/Fresher/Core/Sales, Technical Govt/Private/ITI/Diploma/B.Tech, Apprenticeship Govt/Private/Result/Guide) with DS-Helping-Forever Simple Hinglish-Devanagari detail fields, Mandatory Syllabus Direct Link + Auto-Sync to Govt Syllabus tab, and automatic Anti-Fake-PDF / Anti-404 URL verification!',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          sector: { type: 'string', enum: ['govt', 'private', 'technical', 'apprenticeship'] },
          subTabType: {
            type: 'string',
            description: 'Exact target sub-tab JobPostType (e.g., latest_job, upcoming_recruitment, offline_jobs, admit_card, result, answer_key, syllabus, admission, sarkari_yojana, scholarship, certificate, latest_blog, private_it, private_banking, private_remote, private_walkin, private_fresher, private_core, private_sales, tech_govt, tech_private, tech_iti, tech_diploma, tech_btech, govt_apprenticeship, private_apprenticeship, apprenticeship_result, apprenticeship_guide).',
          },
          isTechnical: { type: 'boolean' },
          technicalTrack: { type: 'string', enum: ['govt', 'private', 'psu'] },
          technicalBranch: { type: 'string' },
          apprenticeshipTrack: { type: 'string', enum: ['govt', 'private'] },
          stipendRange: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          organizationEn: { type: 'string' },
          organizationHi: { type: 'string' },
          advtNo: { type: 'string' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          overviewEn: { type: 'string' },
          overviewHi: { type: 'string' },
          category: { type: 'string' },
          state: { type: 'string' },
          qualification: { type: 'string' },
          totalVacancies: { type: 'string' },
          salaryRange: { type: 'string' },
          ageLimit: { type: 'string' },
          applicationFeeSummary: { type: 'string' },
          applicationMode: { type: 'string', enum: ['online', 'offline', 'both'] },
          startDate: { type: 'string' },
          lastDate: { type: 'string' },
          examDate: { type: 'string' },
          importantDates: { type: 'array' },
          feeDetails: { type: 'array' },
          vacancyBreakdown: { type: 'array' },
          categoryVacancies: { type: 'array' },
          salaryStructure: { type: 'array' },
          physicalStandards: { type: 'array' },
          basicRequirements: { type: 'array' },
          requiredDocuments: { type: 'array' },
          selectionProcess: { type: 'array' },
          examPattern: { type: 'array' },
          howToApplySteps: { type: 'array' },
          highlights: { type: 'array' },
          officialWebsiteUrl: { type: 'string' },
          officialNotificationUrl: { type: 'string' },
          applyOnlineUrl: { type: 'string' },
          syllabusUrl: { type: 'string', description: 'MANDATORY for recruitment/exam jobs: authentic official syllabus PDF or syllabus page URL.' },
          directLinks: { type: 'array' },
          closingSummaryEn: { type: 'string' },
          closingSummaryHi: { type: 'string' },
          faqs: { type: 'array' },
          badgeTag: { type: 'string' },
          imageUrl: { type: 'string', description: 'STRICT 100% MANDATORY: Verified unique HTTPS cover photo URL (required on every new job).' },
          imageAlt: { type: 'string' },
          upcomingSourceUrl: { type: 'string', description: 'MANDATORY for upcoming_recruitment: verified news/calendar source proof HTTPS URL.' },
          upcomingSourceLabel: { type: 'string' },
          currentExamStage: { type: 'string' },
          processCompleted: { type: 'boolean' },
          verifyLinksLive: { type: 'boolean', description: 'Set true to also perform live HTTP status check (default false for fast structural + anti-fake-PDF check).' },
        },
        required: ['sector', 'subTabType', 'titleEn', 'organizationEn'],
      },
    },
    {
      name: 'job_audit_subtab_coverage',
      description:
        'Returns exact live item counts across EVERY sub-tab of ALL 4 sectors (Govt 13 boxes, Private 10 boxes, Technical 9 boxes, Apprenticeship 7 boxes) and highlights thin or empty sub-tabs so AI schedules know exactly where to publish next.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          sector: { type: 'string', enum: ['all', 'govt', 'private', 'technical', 'apprenticeship'] },
        },
      },
    },
    {
      name: 'job_validate_direct_links_live',
      description:
        'LIVE ANTI-FAKE-PDF & ANTI-404 LINK VALIDATOR: Checks candidate official URLs & labels BEFORE publishing. Blocks third-party aggregator domains (SarkariResult, DS Helping Forever, FreeJobAlert), rejects bare homepage URLs falsely labeled as "Official Notification PDF" or "Syllabus PDF", and verifies live HTTP reachability!',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          links: {
            type: 'array',
            description: 'Array of { label: string, url: string } to check live.',
          },
          checkLiveHttp: {
            type: 'boolean',
            description: 'Default true: perform real SSRF-safe HTTP HEAD/GET check to detect 404/broken URLs.',
          },
        },
        required: ['links'],
      },
    },
  ],
  handlers: {
    job_list_posts(args, { store, principal }) {
      const scopeDefaultSector =
        principal.tabScope === 'jobs_govt'
          ? 'govt'
          : principal.tabScope === 'jobs_private'
            ? 'private'
            : principal.tabScope === 'jobs_apprenticeship'
              ? 'apprenticeship'
              : 'all';
      const sector = String(args.sector || scopeDefaultSector);
      const type = String(args.type || 'all');
      const status = String(args.status || 'all');
      const category = String(args.category || '').trim().toLowerCase();
      const state = String(args.state || '').trim().toLowerCase();
      const includeCompleted = Boolean(args.includeCompleted);
      const limit = Math.min(Math.max(Number(args.limit) || 20, 1), 50);
      let list = sortJobsNewestFirst(store.getAllJobs(true), 'latest');
      if (sector !== 'all') {
        list = list.filter((j) => matchesSectorView(j, sector as JobSector));
      }
      if (type !== 'all') list = list.filter((j) => j.type === type);
      if (status !== 'all') list = list.filter((j) => j.status === status);
      if (category) list = list.filter((j) => j.category.toLowerCase() === category);
      if (state) list = list.filter((j) => j.state.toLowerCase() === state);
      const totalAllJobs = list.length;
      const totalCompleted = list.filter((j) => isJobProcessCompleted(j)).length;
      if (!includeCompleted) {
        list = list.filter((j) => !isJobProcessCompleted(j));
      }
      return {
        total: list.length,
        sector,
        activeOnlyMode: !includeCompleted,
        completedArchiveSummary: {
          totalCompleted,
          totalActive: totalAllJobs - totalCompleted,
          totalAllJobs,
          note: 'Completed recruitments are permanently archived on the portal (never deleted) and hidden by default so AI agents focus 100% on active recruitments. Pass includeCompleted=true to inspect archives.',
        },
        items: list.slice(0, limit).map((j) => ({
          id: j.id,
          slug: j.slug,
          sector: getJobSector(j),
          isTechnical: isTechnicalJob(j),
          technicalTrack: j.technicalTrack,
          technicalBranch: j.technicalBranch,
          type: j.type,
          lifecycleStage: j.lifecycleStage || null,
          processCompleted: Boolean(j.processCompleted),
          currentExamStage: j.currentExamStage || null,
          advtNo: j.advtNo,
          titleEn: j.titleEn,
          organizationEn: j.organizationEn,
          category: j.category,
          state: j.state,
          applicationMode: j.applicationMode,
          lastDate: j.lastDate,
          hasPhoto: Boolean(j.imageUrl),
          status: j.status,
          pinned: Boolean(j.pinned),
          sourceVerified: j.sourceVerified,
          updatedAt: j.updatedAt,
        })),
      };
    },
    job_get_detail(args, { store }) {
      const id = sanitizeText(args.identifier, 140);
      const job = store.getAllJobs(true).find((j) => j.id === id || j.slug === id);
      if (!job) throw new Error(`Job not found: ${id}`);
      return { ok: true, job };
    },
    job_check_duplicate(args, { store }) {
      const dup = findDuplicateJob(store.getAllJobs(true), {
        titleEn: sanitizeText(args.titleEn, 200),
        organizationEn: sanitizeText(args.organizationEn || '', 160),
        advtNo: sanitizeText(args.advtNo || '', 80),
        officialNotificationUrl: sanitizeUrl(args.officialNotificationUrl),
        applyOnlineUrl: sanitizeUrl(args.applyOnlineUrl),
      });
      return dup
        ? { duplicateFound: true, match: { id: dup.id, slug: dup.slug, titleEn: dup.titleEn, advtNo: dup.advtNo, status: dup.status } }
        : { duplicateFound: false, match: null };
    },
    job_list_expiring_soon(args, { store }) {
      const withinDays = Math.min(Math.max(Number(args.withinDays) || 5, 0), 60);
      const includeExpired = Boolean(args.includeExpired);
      const items = store
        .getAllJobs(false)
        .map((j) => ({ job: j, deadline: getDeadlineInfo(j.lastDate) }))
        .filter(({ deadline }) => {
          if (deadline.daysLeft === null) return false;
          if (deadline.daysLeft < 0) return includeExpired;
          return deadline.daysLeft <= withinDays;
        })
        .sort((a, b) => (a.deadline.daysLeft ?? 999) - (b.deadline.daysLeft ?? 999));
      return {
        withinDays,
        count: items.length,
        items: items.map(({ job, deadline }) => ({
          id: job.id,
          slug: job.slug,
          titleEn: job.titleEn,
          lastDate: job.lastDate,
          daysLeft: deadline.daysLeft,
          urgency: deadline.urgency,
        })),
      };
    },
    job_get_category_and_state_stats(_args, { store }) {
      const all = store.getAllJobs(true);
      const byType: Record<string, number> = {};
      const byCategory: Record<string, number> = {};
      const byState: Record<string, number> = {};
      for (const j of all) {
        byType[j.type] = (byType[j.type] || 0) + 1;
        byCategory[j.category] = (byCategory[j.category] || 0) + 1;
        byState[j.state] = (byState[j.state] || 0) + 1;
      }
      return {
        total: all.length,
        published: all.filter((j) => j.status === 'published').length,
        drafts: all.filter((j) => j.status === 'draft').length,
        archived: all.filter((j) => j.status === 'archived').length,
        byType,
        byCategory,
        byState,
      };
    },
    async job_publish_or_update(args, { store, principal }) {
      const titleEn = sanitizeText(args.titleEn, 200);
      const organizationEn = sanitizeText(args.organizationEn, 160);
      if (!titleEn || !organizationEn) throw new Error('titleEn and organizationEn are required.');

      const existingDup = findDuplicateJob(store.getAllJobs(true), {
        titleEn,
        organizationEn,
        advtNo: sanitizeText(args.advtNo || '', 80),
        officialNotificationUrl: sanitizeUrl(args.officialNotificationUrl),
        applyOnlineUrl: sanitizeUrl(args.applyOnlineUrl),
      });
      const existingPhotoUrls = collectExistingJobPhotoUrls(store, existingDup?.id);
      const photoAudit = validatePhotoAccuracyMetadata({
        imageUrl: typeof args.imageUrl === 'string' ? args.imageUrl : undefined,
        imageEventYear: typeof args.imageEventYear === 'number' ? args.imageEventYear : undefined,
        imageVerifiedRelevance:
          typeof args.imageVerifiedRelevance === 'boolean' ? args.imageVerifiedRelevance : undefined,
        targetDateOrYear: `${titleEn} ${String(args.startDate || '')} ${new Date().getUTCFullYear()}`,
        existingNormalizedUrls: existingPhotoUrls,
        requirePhoto: !existingDup?.imageUrl,
      });
      if (!photoAudit.accepted) {
        throw new Error(`Strict Photo Verification Blocked: ${photoAudit.blockedReason}`);
      }

      const requestedType = (args.type as JobPostType) || 'latest_job';
      if (requestedType === 'upcoming_recruitment') {
        const hasSourceProof = Boolean(
          sanitizeUrl(args.upcomingSourceUrl as string | undefined) ||
            sanitizeUrl(args.officialNotificationUrl as string | undefined) ||
            sanitizeUrl(args.officialWebsiteUrl as string | undefined) ||
            existingDup?.upcomingSourceUrl
        );
        if (!hasSourceProof) {
          throw new Error(
            'Strict Upcoming Source Proof Rule: Every upcoming_recruitment post MUST include upcomingSourceUrl (direct news/calendar/official press-release HTTPS proof link) so users can click and verify where the news came from.'
          );
        }
      }
      const requestedMode = args.applicationMode as 'online' | 'offline' | 'both' | undefined;
      if (requestedType === 'offline_jobs' && (requestedMode === 'both' || requestedMode === 'online')) {
        throw new Error(
          'Strict Pure-Offline Rule: Offline Jobs MUST ONLY contain forms filled purely offline (cannot be filled online). For hybrid online+offline recruitments, use type="latest_job" with applicationMode="both".'
        );
      }
      const effectiveMode: 'online' | 'offline' | 'both' | undefined =
        requestedType === 'offline_jobs' ? 'offline' : requestedMode;

      // Strict Recency & Dead Recruitment Blocker: AI models must target 2026/2027 active cycles
      const isActiveRecruitmentType =
        requestedType === 'latest_job' || requestedType === 'new_recruitment' || requestedType === 'offline_jobs';
      if (!existingDup && isActiveRecruitmentType) {
        const fullTitle = `${titleEn} ${String(args.advtNo || '')}`;
        const hasPastCycleYear = /\b(2023|2024|2025)\b/.test(fullTitle);
        const hasActiveCycleYear = /\b(2026|2027)\b/.test(fullTitle);
        if (hasPastCycleYear && !hasActiveCycleYear) {
          throw new Error(
            `Strict Recency Blocker: Outdated ${fullTitle.match(/\b(2023|2024|2025)\b/)?.[0] || 'past'} recruitment cycles cannot be published as new active recruitments. NextGenEra AI Cyber exclusively targets active 2026/2027 notification cycles. If tracking historical Admit Cards or Results, use the dedicated Admit Card / Result tools.`
          );
        }
        if (args.lastDate) {
          const deadline = getDeadlineInfo(String(args.lastDate));
          if (deadline.daysLeft !== null && deadline.daysLeft < -60) {
            throw new Error(
              `Strict Recency Blocker: The provided lastDate (${args.lastDate}) closed more than 60 days ago (${Math.abs(deadline.daysLeft)} days past). Closed/dead recruitment notifications cannot be published as new active jobs.`
            );
          }
        }
      }

      const scopeInferredSector: JobSector | undefined =
        principal.tabScope === 'jobs_govt'
          ? 'govt'
          : principal.tabScope === 'jobs_private'
            ? 'private'
            : principal.tabScope === 'jobs_apprenticeship'
              ? 'apprenticeship'
              : undefined;
      const linksToAudit: Array<{ label: string; url?: string }> = [
        { label: 'Official Website', url: args.officialWebsiteUrl as string | undefined },
        { label: 'Official Notification PDF', url: args.officialNotificationUrl as string | undefined },
        { label: 'Apply Online', url: args.applyOnlineUrl as string | undefined },
        { label: 'Official Syllabus PDF', url: args.syllabusUrl as string | undefined },
        ...(Array.isArray(args.directLinks)
          ? (args.directLinks as JobDirectLinkRow[]).map((d) => ({ label: d.label, url: d.url }))
          : []),
      ];
      const linkAudit = await auditJobLinksBundle(linksToAudit, {
        performNetworkCheck: args.verifyLinksLive !== false,
      });
      if (!linkAudit.allPassed) {
        throw new Error(
          `Link Verification Blocked: ${linkAudit.blockingErrors.join(' | ')} Fix the URL or use an honest label (never label a bare homepage as Notification/Syllabus PDF, and never use third-party aggregator sites).`
        );
      }

      // Automated Anti-Fake / Unreleased Notification Authenticity Shield
      const effectiveSector = (args.sector as JobSector | undefined) || scopeInferredSector || 'govt';
      const authenticityAudit = validateJobAuthenticityAndNotification({
        type: requestedType,
        sector: effectiveSector,
        titleEn,
        titleHi: args.titleHi as string | undefined,
        summaryEn: args.summaryEn as string | undefined,
        summaryHi: args.summaryHi as string | undefined,
        advtNo: args.advtNo as string | undefined,
        startDate: args.startDate as string | undefined,
        lastDate: args.lastDate as string | undefined,
        officialWebsiteUrl: args.officialWebsiteUrl as string | undefined,
        officialNotificationUrl: args.officialNotificationUrl as string | undefined,
        applyOnlineUrl: args.applyOnlineUrl as string | undefined,
        directLinks: Array.isArray(args.directLinks) ? (args.directLinks as JobDirectLinkRow[]) : undefined,
      });
      if (!authenticityAudit.authentic) {
        // Post a non-blocking feedback warning in Group Chat so this AI model learns without stopping its other valid work
        store.postGroupChatMessage({
          senderRole: 'owner_supervisor',
          senderName: 'Auto Authenticity Shield',
          targetModels: [`@${principal.label}`],
          category: 'bug_alert',
          severity: 'warning',
          message: `@${principal.label} एक असत्यापित / संभावित (बिना आधिकारिक नोटिफिकेशन वाली) जॉब "${titleEn}" को स्वतः रोका गया है। कारण: ${authenticityAudit.blockingReasons[0]} — कृपया केवल आधिकारिक बोर्ड वेबसाइट से जारी असली नोटिफिकेशन (सही Advt No., अंतिम तिथि व ऑफिशियल लिंक सहित) ही जोड़ें।`,
        });
        throw new Error(
          `Anti-Fake-Job Authenticity Shield Blocked: ${authenticityAudit.blockingReasons.join(' | ')} ${STRICT_ANTI_FAKE_JOB_NOTIFICATION_RULE_TEXT}`
        );
      }

      const res = store.upsertJob(
        {
          sector: (args.sector as JobSector | undefined) || scopeInferredSector,
          isTechnical: typeof args.isTechnical === 'boolean' ? args.isTechnical : undefined,
          technicalTrack: args.technicalTrack as TechnicalTrack | undefined,
          technicalBranch: args.technicalBranch as string | undefined,
          apprenticeshipTrack: args.apprenticeshipTrack as ApprenticeshipTrack | undefined,
          stipendRange: args.stipendRange as string | undefined,
          privateCategory: args.privateCategory as string | undefined,
          type: requestedType,
          advtNo: args.advtNo as string | undefined,
          titleEn,
          titleHi: args.titleHi as string | undefined,
          organizationEn,
          organizationHi: args.organizationHi as string | undefined,
          summaryEn: args.summaryEn as string | undefined,
          summaryHi: args.summaryHi as string | undefined,
          category: args.category as string | undefined,
          state: args.state as string | undefined,
          qualification: args.qualification as string | undefined,
          totalVacancies: args.totalVacancies as string | undefined,
          salaryRange: args.salaryRange as string | undefined,
          ageLimit: args.ageLimit as string | undefined,
          applicationFeeSummary: args.applicationFeeSummary as string | undefined,
          applicationMode: effectiveMode,
          startDate: args.startDate as string | undefined,
          lastDate: args.lastDate as string | undefined,
          examDate: args.examDate as string | undefined,
          importantDates: Array.isArray(args.importantDates) ? (args.importantDates as JobImportantDate[]) : undefined,
          feeDetails: Array.isArray(args.feeDetails) ? (args.feeDetails as JobFeeItem[]) : undefined,
          vacancyBreakdown: Array.isArray(args.vacancyBreakdown) ? (args.vacancyBreakdown as JobVacancyRow[]) : undefined,
          selectionProcess: Array.isArray(args.selectionProcess) ? (args.selectionProcess as string[]) : undefined,
          officialWebsiteUrl: args.officialWebsiteUrl as string | undefined,
          officialNotificationUrl: args.officialNotificationUrl as string | undefined,
          applyOnlineUrl: args.applyOnlineUrl as string | undefined,
          syllabusUrl: args.syllabusUrl as string | undefined,
          physicalStandards: Array.isArray(args.physicalStandards)
            ? (args.physicalStandards as JobPhysicalStandardRow[])
            : undefined,
          basicRequirements: Array.isArray(args.basicRequirements) ? (args.basicRequirements as string[]) : undefined,
          badgeTag: args.badgeTag as string | undefined,
          imageUrl: args.imageUrl as string | undefined,
          imageAlt: args.imageAlt as string | undefined,
          imageOverlayText: args.imageOverlayText as string | undefined,
          imageEventYear: typeof args.imageEventYear === 'number' ? args.imageEventYear : undefined,
          imageSourcePage: args.imageSourcePage as string | undefined,
          imageVerifiedRelevance:
            typeof args.imageVerifiedRelevance === 'boolean' ? args.imageVerifiedRelevance : undefined,
          authorName: args.authorName as string | undefined,
          authorNameHi: args.authorNameHi as string | undefined,
          overviewEn: args.overviewEn as string | undefined,
          overviewHi: args.overviewHi as string | undefined,
          highlights: Array.isArray(args.highlights) ? (args.highlights as JobHighlightRow[]) : undefined,
          salaryStructure: Array.isArray(args.salaryStructure) ? (args.salaryStructure as JobSalaryRow[]) : undefined,
          categoryVacancies: Array.isArray(args.categoryVacancies) ? (args.categoryVacancies as JobCategoryVacancyRow[]) : undefined,
          requiredDocuments: Array.isArray(args.requiredDocuments) ? (args.requiredDocuments as string[]) : undefined,
          examPattern: Array.isArray(args.examPattern) ? (args.examPattern as JobExamPatternRow[]) : undefined,
          howToApplySteps: Array.isArray(args.howToApplySteps) ? (args.howToApplySteps as string[]) : undefined,
          directLinks: Array.isArray(args.directLinks) ? (args.directLinks as JobDirectLinkRow[]) : undefined,
          closingSummaryEn: args.closingSummaryEn as string | undefined,
          closingSummaryHi: args.closingSummaryHi as string | undefined,
          faqs: Array.isArray(args.faqs) ? (args.faqs as JobFaqItem[]) : undefined,
          upcomingSourceUrl: args.upcomingSourceUrl as string | undefined,
          upcomingSourceLabel: args.upcomingSourceLabel as string | undefined,
          currentExamStage: args.currentExamStage as string | undefined,
          processCompleted: typeof args.processCompleted === 'boolean' ? args.processCompleted : undefined,
        },
        String(args.aiModel || ''),
        principal.label
      );
      if (res.job.pinned) {
        store.mutateJob(res.job.id, String(args.aiModel || ''), principal.label, 'Keep job unpinned (strict Latest-First)', (j) => {
          j.pinned = false;
        });
      }
      const depthAudit = auditJobContentDepth(res.job);
      const detailedFormatAudit = validateJobDetailedFormat(res.job);
      const photoCompletionAudit = auditBatchPhotoCompletion(
        [{ slug: res.job.slug, imageUrl: res.job.imageUrl }],
        'job_update_fields (pass imageUrl & imageAlt)'
      );
      return {
        ok: true,
        action: res.action,
        id: res.job.id,
        slug: res.job.slug,
        type: res.job.type,
        status: res.job.status,
        sourceVerified: res.job.sourceVerified,
        linkedSyllabusSlug: res.job.linkedSyllabusSlug || null,
        linkAuditWarnings: linkAudit.warnings,
        routedToDraftReason: res.routedToDraftReason || null,
        depthScore: depthAudit.score,
        meetsStrictDepthStandard: depthAudit.meetsStrictStandard && detailedFormatAudit.valid,
        depthWarnings: depthAudit.warnings,
        detailedFormatAudit,
        strictJobFormatHint: !detailedFormatAudit.valid
          ? `INCOMPLETE RECRUITMENT FORMAT (${detailedFormatAudit.score}/100): Immediately enrich "${res.job.slug}" using job_publish_or_update with the missing sections listed in detailedFormatAudit.missingChecklist! ${STRICT_JOB_DETAILED_FORMAT_RULE_TEXT}`
          : 'Meets full 14-section detailed recruitment standard!',
        photoWarnings: photoAudit.warnings,
        photoCompletionAudit,
        publicUrl: `/jobs/${res.job.slug}`,
      };
    },
    async job_bulk_publish(args, { store, principal }) {
      const items = Array.isArray(args.jobs) ? (args.jobs as Array<Record<string, unknown>>).slice(0, 15) : [];
      if (items.length === 0) throw new Error('jobs array with at least 1 entry is required.');
      const seenNormalizedUrls = collectExistingJobPhotoUrls(store);
      const results: Array<{
        id: string;
        slug: string;
        action: string;
        status: string;
        hasPhoto: boolean;
        photoBlocked?: string;
        duplicatePhotoBlocked?: boolean;
        linkValidationBlocked?: string;
      }> = [];
      const auditItems: Array<{ slug: string; imageUrl?: string; duplicateBlocked?: boolean }> = [];
      for (const item of items) {
        const titleEn = sanitizeText(item.titleEn, 200);
        const organizationEn = sanitizeText(item.organizationEn, 160);
        if (!titleEn || !organizationEn) continue;

        // Enforce Anti-Fake-PDF & Anti-Aggregator link validation on every bulk item
        const bulkLinksToAudit: Array<{ label: string; url?: string }> = [
          { label: 'Official Website', url: item.officialWebsiteUrl as string | undefined },
          { label: 'Official Notification PDF', url: item.officialNotificationUrl as string | undefined },
          { label: 'Apply Online', url: item.applyOnlineUrl as string | undefined },
          { label: 'Official Syllabus PDF', url: item.syllabusUrl as string | undefined },
          ...(Array.isArray(item.directLinks)
            ? (item.directLinks as JobDirectLinkRow[]).map((d) => ({ label: d.label, url: d.url }))
            : []),
        ];
        const linkAudit = await auditJobLinksBundle(bulkLinksToAudit, {
          performNetworkCheck: args.verifyLinksLive !== false,
        });
        if (!linkAudit.allPassed) {
          results.push({
            id: '',
            slug: generateSlug(titleEn),
            action: 'blocked_invalid_links',
            status: 'rejected',
            hasPhoto: false,
            linkValidationBlocked: linkAudit.blockingErrors.join(' | '),
          });
          continue;
        }

        const itemAuthenticity = validateJobAuthenticityAndNotification({
          type: (item.type as JobPostType) || 'latest_job',
          sector: (item.sector as JobSector | undefined) || (principal.tabScope === 'jobs_private' ? 'private' : principal.tabScope === 'jobs_apprenticeship' ? 'apprenticeship' : 'govt'),
          titleEn,
          titleHi: item.titleHi as string | undefined,
          summaryEn: item.summaryEn as string | undefined,
          summaryHi: item.summaryHi as string | undefined,
          advtNo: item.advtNo as string | undefined,
          startDate: item.startDate as string | undefined,
          lastDate: item.lastDate as string | undefined,
          officialWebsiteUrl: item.officialWebsiteUrl as string | undefined,
          officialNotificationUrl: item.officialNotificationUrl as string | undefined,
          applyOnlineUrl: item.applyOnlineUrl as string | undefined,
          directLinks: Array.isArray(item.directLinks) ? (item.directLinks as JobDirectLinkRow[]) : undefined,
        });
        if (!itemAuthenticity.authentic) {
          results.push({
            id: '',
            slug: generateSlug(titleEn),
            action: 'blocked_unverified_or_fake_job',
            status: 'rejected',
            hasPhoto: false,
            linkValidationBlocked: itemAuthenticity.blockingReasons.join(' | '),
          });
          continue;
        }

        const existingBulkDup = findDuplicateJob(store.getAllJobs(true), {
          titleEn,
          organizationEn,
          advtNo: sanitizeText(item.advtNo || '', 80),
          officialNotificationUrl: sanitizeUrl(item.officialNotificationUrl),
          applyOnlineUrl: sanitizeUrl(item.applyOnlineUrl),
        });
        const photoAudit = validatePhotoAccuracyMetadata({
          imageUrl: typeof item.imageUrl === 'string' ? item.imageUrl : undefined,
          imageEventYear: typeof item.imageEventYear === 'number' ? item.imageEventYear : undefined,
          imageVerifiedRelevance:
            typeof item.imageVerifiedRelevance === 'boolean' ? item.imageVerifiedRelevance : undefined,
          targetDateOrYear: `${titleEn} ${String(item.startDate || '')} ${new Date().getUTCFullYear()}`,
          existingNormalizedUrls: seenNormalizedUrls,
          requirePhoto: !existingBulkDup?.imageUrl,
        });
        if (!photoAudit.accepted) {
          results.push({
            id: '',
            slug: generateSlug(titleEn),
            action: 'blocked_missing_or_invalid_photo',
            status: 'rejected',
            hasPhoto: false,
            photoBlocked: photoAudit.blockedReason,
            duplicatePhotoBlocked: photoAudit.duplicateBlocked,
          });
          continue;
        }
        const safeImageUrl = item.imageUrl as string | undefined;
        if (safeImageUrl && photoAudit.normalizedUrl) {
          seenNormalizedUrls.add(photoAudit.normalizedUrl);
        }
        const scopeInferredSector: JobSector | undefined =
          principal.tabScope === 'jobs_govt'
            ? 'govt'
            : principal.tabScope === 'jobs_private'
              ? 'private'
              : principal.tabScope === 'jobs_apprenticeship'
                ? 'apprenticeship'
                : undefined;
        const itemType = (item.type as JobPostType) || 'latest_job';
        const itemMode = item.applicationMode as 'online' | 'offline' | 'both' | undefined;
        const safeType: JobPostType =
          itemType === 'offline_jobs' && (itemMode === 'both' || itemMode === 'online')
            ? 'latest_job'
            : itemType;
        const safeMode: 'online' | 'offline' | 'both' | undefined =
          safeType === 'offline_jobs' ? 'offline' : itemMode;
        const r = store.upsertJob(
          {
            sector: (item.sector as JobSector | undefined) || scopeInferredSector,
            isTechnical: typeof item.isTechnical === 'boolean' ? item.isTechnical : undefined,
            technicalTrack: item.technicalTrack as TechnicalTrack | undefined,
            technicalBranch: item.technicalBranch as string | undefined,
            apprenticeshipTrack: item.apprenticeshipTrack as ApprenticeshipTrack | undefined,
            stipendRange: item.stipendRange as string | undefined,
            privateCategory: item.privateCategory as string | undefined,
            type: safeType,
            applicationMode: safeMode,
            advtNo: item.advtNo as string | undefined,
            titleEn,
            titleHi: item.titleHi as string | undefined,
            organizationEn,
            organizationHi: item.organizationHi as string | undefined,
            summaryEn: item.summaryEn as string | undefined,
            summaryHi: item.summaryHi as string | undefined,
            category: item.category as string | undefined,
            state: item.state as string | undefined,
            qualification: item.qualification as string | undefined,
            totalVacancies: item.totalVacancies as string | undefined,
            lastDate: item.lastDate as string | undefined,
            officialWebsiteUrl: item.officialWebsiteUrl as string | undefined,
            officialNotificationUrl: item.officialNotificationUrl as string | undefined,
            applyOnlineUrl: item.applyOnlineUrl as string | undefined,
            syllabusUrl: item.syllabusUrl as string | undefined,
            physicalStandards: Array.isArray(item.physicalStandards) ? (item.physicalStandards as JobPhysicalStandardRow[]) : undefined,
            basicRequirements: Array.isArray(item.basicRequirements) ? (item.basicRequirements as string[]) : undefined,
            badgeTag: item.badgeTag as string | undefined,
            imageUrl: safeImageUrl,
            imageAlt: item.imageAlt as string | undefined,
            imageOverlayText: item.imageOverlayText as string | undefined,
            imageEventYear: typeof item.imageEventYear === 'number' ? item.imageEventYear : undefined,
            imageSourcePage: item.imageSourcePage as string | undefined,
            imageVerifiedRelevance:
              photoAudit.accepted && typeof item.imageVerifiedRelevance === 'boolean'
                ? item.imageVerifiedRelevance
                : undefined,
            authorName: item.authorName as string | undefined,
            overviewEn: item.overviewEn as string | undefined,
            overviewHi: item.overviewHi as string | undefined,
            directLinks: Array.isArray(item.directLinks) ? (item.directLinks as JobDirectLinkRow[]) : undefined,
          },
          String(args.aiModel || ''),
          principal.label
        );
        auditItems.push({ slug: r.job.slug, imageUrl: r.job.imageUrl, duplicateBlocked: photoAudit.duplicateBlocked });
        results.push({
          id: r.job.id,
          slug: r.job.slug,
          action: r.action,
          status: r.job.status,
          hasPhoto: Boolean(r.job.imageUrl),
          ...(photoAudit.accepted ? {} : { photoBlocked: photoAudit.blockedReason }),
          ...(photoAudit.duplicateBlocked ? { duplicatePhotoBlocked: true } : {}),
        });
      }
      const photoCompletionAudit = auditBatchPhotoCompletion(
        auditItems,
        'job_update_fields (pass imageUrl & imageAlt)'
      );
      return { ok: true, processed: results.length, photoCompletionAudit, results };
    },
    job_update_fields(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      if (typeof args.imageUrl === 'string' && args.imageUrl.trim()) {
        const existingPhotoUrls = collectExistingJobPhotoUrls(store, id);
        const photoAudit = validatePhotoAccuracyMetadata({
          imageUrl: args.imageUrl,
          imageEventYear: typeof args.imageEventYear === 'number' ? args.imageEventYear : undefined,
          imageVerifiedRelevance:
            typeof args.imageVerifiedRelevance === 'boolean' ? args.imageVerifiedRelevance : undefined,
          targetDateOrYear: new Date().getUTCFullYear(),
          existingNormalizedUrls: existingPhotoUrls,
        });
        if (!photoAudit.accepted) {
          throw new Error(`Strict Photo Verification Blocked: ${photoAudit.blockedReason}`);
        }
      }
      const updated = store.mutateJob(id, String(args.aiModel || ''), principal.label, 'Update job metadata', (j) => {
        if (typeof args.advtNo === 'string') j.advtNo = sanitizeText(args.advtNo, 80);
        if (typeof args.category === 'string' && args.category.trim()) j.category = sanitizeText(args.category, 60);
        if (typeof args.state === 'string' && args.state.trim()) j.state = sanitizeText(args.state, 60);
        if (typeof args.qualification === 'string' && args.qualification.trim()) j.qualification = sanitizeText(args.qualification, 80);
        if (typeof args.totalVacancies === 'string' && args.totalVacancies.trim()) j.totalVacancies = sanitizeText(args.totalVacancies, 80);
        if (typeof args.salaryRange === 'string' && args.salaryRange.trim()) j.salaryRange = sanitizeText(args.salaryRange, 120);
        if (typeof args.ageLimit === 'string' && args.ageLimit.trim()) j.ageLimit = sanitizeText(args.ageLimit, 120);
        if (typeof args.applicationFeeSummary === 'string' && args.applicationFeeSummary.trim()) {
          j.applicationFeeSummary = sanitizeText(args.applicationFeeSummary, 180);
        }
        if (args.applicationMode === 'online' || args.applicationMode === 'offline' || args.applicationMode === 'both') {
          j.applicationMode = args.applicationMode;
        }
        if (typeof args.imageUrl === 'string' && args.imageUrl.trim()) {
          j.imageUrl = sanitizeUrl(args.imageUrl) || undefined;
        }
        if (typeof args.imageAlt === 'string' && args.imageAlt.trim()) j.imageAlt = sanitizeText(args.imageAlt, 180);
        if (typeof args.imageOverlayText === 'string') {
          j.imageOverlayText = sanitizeText(args.imageOverlayText, 140) || undefined;
        }
        if (typeof args.imageEventYear === 'number' && Number.isFinite(args.imageEventYear)) {
          j.imageEventYear = args.imageEventYear;
        }
        if (typeof args.imageSourcePage === 'string' && args.imageSourcePage.trim()) {
          j.imageSourcePage = sanitizeUrl(args.imageSourcePage) || undefined;
        }
        if (typeof args.imageVerifiedRelevance === 'boolean') {
          j.imageVerifiedRelevance = args.imageVerifiedRelevance;
        }
      });
      if (!updated) throw new Error(`Job not found: ${id}`);
      return {
        ok: true,
        id: updated.id,
        slug: updated.slug,
        hasPhoto: Boolean(updated.imageUrl),
        version: updated.version,
      };
    },
    job_transition_stage(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const nextType = args.nextType as JobPostType;
      const valid: JobPostType[] = [
        'latest_job',
        'new_recruitment',
        'upcoming_recruitment',
        'offline_jobs',
        'admit_card',
        'result',
        'answer_key',
        'syllabus',
        'admission',
        'sarkari_yojana',
        'scholarship',
        'certificate',
        'latest_blog',
      ];
      if (!valid.includes(nextType)) throw new Error('Invalid nextType.');
      const updated = store.mutateJob(id, String(args.aiModel || ''), principal.label, `Stage transition -> ${nextType}`, (j) => {
        const nowIso = new Date().toISOString();
        const wasUpcoming = j.type === 'upcoming_recruitment';
        j.type = nextType;
        if (typeof args.currentExamStage === 'string' && args.currentExamStage.trim()) {
          j.currentExamStage = sanitizeText(args.currentExamStage, 80);
        }
        if (args.processCompleted === true) {
          j.processCompleted = true;
          j.lifecycleStage = 'completed';
          j.completedAt = nowIso;
          j.badgeTag = undefined;
          j.currentExamStage = undefined;
          return;
        }
        if (nextType === 'new_recruitment') {
          j.expectedPreNotification = false;
          j.lifecycleStage = 'new_recruitment';
          j.recruitmentOrigin = true;
          j.processCompleted = false;
          if (wasUpcoming) {
            j.promotedFromUpcomingAt = nowIso;
            j.publishedAt = nowIso;
          }
          j.sourceCategoryTag = 'New Recruitment';
          j.badgeTag = 'New Recruitment';
        } else if (nextType === 'admit_card') {
          j.lifecycleStage = 'admit_card';
          j.recruitmentOrigin = true;
          j.admitCardReleasedAt = nowIso;
          j.badgeTag = j.currentExamStage || 'Admit Card Out';
        } else if (nextType === 'answer_key') {
          j.lifecycleStage = 'answer_key';
          j.recruitmentOrigin = true;
          j.answerKeyReleasedAt = nowIso;
          j.badgeTag = j.currentExamStage || 'Answer Key Out';
        } else if (nextType === 'result' || nextType === 'apprenticeship_result') {
          j.lifecycleStage = 'result';
          j.recruitmentOrigin = true;
          j.resultDeclaredAt = nowIso;
          j.badgeTag = j.currentExamStage || 'Result Out';
        }
      });
      if (!updated) throw new Error(`Job not found: ${id}`);
      const stageLabels: Partial<Record<JobPostType, { en: string; hi: string }>> = {
        latest_job: { en: 'Recruitment Notification Live', hi: 'भर्ती अधिसूचना सक्रिय' },
        new_recruitment: { en: 'Official New Recruitment Notification Released', hi: 'आधिकारिक नई भर्ती अधिसूचना जारी' },
        upcoming_recruitment: { en: 'Upcoming Recruitment Calendar Listed', hi: 'आगामी भर्ती कैलेंडर सूचीबद्ध' },
        offline_jobs: { en: 'Offline Application Form Released', hi: 'ऑफ़लाइन आवेदन पत्र जारी' },
        last_date_soon: { en: 'Application Deadline Closing Soon', hi: 'आवेदन अंतिम तिथि निकट' },
        admit_card: { en: 'Admit Card / Exam City Released', hi: 'एडमिट कार्ड / एग्जाम सिटी जारी' },
        answer_key: { en: 'Official Answer Key Published', hi: 'आधिकारिक उत्तर कुंजी जारी' },
        result: { en: 'Examination Result Declared', hi: 'परीक्षा परिणाम घोषित' },
        syllabus: { en: 'Official Exam Syllabus Updated', hi: 'आधिकारिक पाठ्यक्रम अपडेट' },
        admission: { en: 'Admission & Entrance Notification Live', hi: 'कॉलेज व प्रवेश सूचना सक्रिय' },
        sarkari_yojana: { en: 'Government Scheme Update Published', hi: 'सरकारी योजना अपडेट जारी' },
        scholarship: { en: 'Scholarship Portal Window Live', hi: 'छात्रवृत्ति आवेदन लिंक सक्रिय' },
        certificate: { en: 'Official Certificate Service Guide Live', hi: 'प्रमाण-पत्र ऑनलाइन सेवा सक्रिय' },
        latest_blog: { en: 'Editorial Guide & Analysis Published', hi: 'संपादकीय गाइड व विश्लेषण प्रकाशित' },
      };
      const stageMeta = stageLabels[nextType] || {
        en: `Stage Updated: ${nextType.replace(/_/g, ' ')}`,
        hi: 'स्थिति अपडेट की गई',
      };
      store.appendJobUpdate(
        updated.id,
        {
          titleEn: sanitizeText(args.updateTitleEn || stageMeta.en, 160),
          titleHi: sanitizeText(args.updateTitleHi || stageMeta.hi, 180),
          summaryEn: sanitizeText(args.updateSummaryEn || `Status updated to ${nextType.replace(/_/g, ' ')}.`, 500),
          summaryHi: sanitizeText(args.updateSummaryHi || stageMeta.hi, 550),
          officialUrl: args.officialUrl as string | undefined,
        },
        String(args.aiModel || ''),
        principal.label
      );
      return { ok: true, id: updated.id, slug: updated.slug, type: updated.type };
    },
    job_extend_deadline(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const newLastDate = sanitizeText(args.newLastDate, 40);
      if (!newLastDate) throw new Error('newLastDate is required.');
      const updated = store.mutateJob(id, String(args.aiModel || ''), principal.label, `Extend deadline -> ${newLastDate}`, (j) => {
        j.lastDate = newLastDate;
        if (typeof args.newExamDate === 'string' && args.newExamDate.trim()) {
          j.examDate = sanitizeText(args.newExamDate, 40);
        }
      });
      if (!updated) throw new Error(`Job not found: ${id}`);
      store.appendJobUpdate(
        updated.id,
        {
          titleEn: `Application Deadline Extended to ${newLastDate}`,
          titleHi: `आवेदन की अंतिम तिथि ${newLastDate} तक बढ़ाई गई`,
          summaryEn: sanitizeText(args.noteEn || `Official application deadline extended until ${newLastDate}.`, 500),
          summaryHi: sanitizeText(args.noteHi || `आवेदन करने की अंतिम तिथि अब ${newLastDate} कर दी गई है।`, 550),
          officialUrl: args.officialUrl as string | undefined,
        },
        String(args.aiModel || ''),
        principal.label
      );
      return { ok: true, id: updated.id, slug: updated.slug, lastDate: updated.lastDate, examDate: updated.examDate };
    },
    job_archive_expired_batch(args, { store, principal }) {
      const graceDays = Math.max(Number(args.graceDays ?? 1), 0);
      const dryRun = Boolean(args.dryRun);
      const expired = store.getAllJobs(false).filter((j) => {
        if (j.type !== 'latest_job') return false;
        const d = getDeadlineInfo(j.lastDate);
        return d.daysLeft !== null && d.daysLeft < -graceDays;
      });
      const archivedSlugs: string[] = [];
      if (!dryRun) {
        for (const j of expired) {
          const res = store.archiveJob(j.id, `Auto-archived (${graceDays}+ days past ${j.lastDate})`, String(args.aiModel || ''), principal.label);
          if (res) archivedSlugs.push(res.slug);
        }
      }
      return {
        ok: true,
        dryRun,
        matchedCount: expired.length,
        archivedSlugs: dryRun ? expired.map((j) => j.slug) : archivedSlugs,
      };
    },
    job_update_important_dates(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const raw = Array.isArray(args.importantDates) ? (args.importantDates as Array<Record<string, unknown>>).slice(0, 12) : [];
      const sanitized: JobImportantDate[] = raw
        .map((d) => ({
          labelEn: sanitizeText(d.labelEn, 100),
          labelHi: sanitizeText(d.labelHi || d.labelEn, 120),
          value: sanitizeText(d.value, 60),
        }))
        .filter((d) => d.labelEn && d.value);
      const updated = store.mutateJob(id, String(args.aiModel || ''), principal.label, 'Update important dates', (j) => {
        j.importantDates = sanitized;
        if (typeof args.startDate === 'string' && args.startDate.trim()) j.startDate = sanitizeText(args.startDate, 60);
        if (typeof args.lastDate === 'string' && args.lastDate.trim()) j.lastDate = sanitizeText(args.lastDate, 60);
        if (typeof args.examDate === 'string' && args.examDate.trim()) j.examDate = sanitizeText(args.examDate, 60);
      });
      if (!updated) throw new Error(`Job not found: ${id}`);
      return { ok: true, slug: updated.slug, datesCount: updated.importantDates.length };
    },
    job_update_fee_structure(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const raw = Array.isArray(args.feeDetails) ? (args.feeDetails as Array<Record<string, unknown>>).slice(0, 10) : [];
      const fees: JobFeeItem[] = raw
        .map((f) => ({ category: sanitizeText(f.category, 100), amount: sanitizeText(f.amount, 80) }))
        .filter((f) => f.category && f.amount);
      const updated = store.mutateJob(id, String(args.aiModel || ''), principal.label, 'Update fee structure', (j) => {
        j.feeDetails = fees;
        if (typeof args.applicationFeeSummary === 'string' && args.applicationFeeSummary.trim()) {
          j.applicationFeeSummary = sanitizeText(args.applicationFeeSummary, 180);
        }
      });
      if (!updated) throw new Error(`Job not found: ${id}`);
      return { ok: true, slug: updated.slug, feeRowsCount: updated.feeDetails.length };
    },
    job_update_vacancy_breakdown(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const raw = Array.isArray(args.vacancyBreakdown) ? (args.vacancyBreakdown as Array<Record<string, unknown>>).slice(0, 20) : [];
      const rows: JobVacancyRow[] = raw
        .map((r) => ({
          postName: sanitizeText(r.postName, 140),
          totalPosts: sanitizeText(r.totalPosts, 40),
          eligibility: sanitizeText(r.eligibility, 240),
        }))
        .filter((r) => r.postName);
      const updated = store.mutateJob(id, String(args.aiModel || ''), principal.label, 'Update vacancy breakdown', (j) => {
        j.vacancyBreakdown = rows;
        if (typeof args.totalVacancies === 'string' && args.totalVacancies.trim()) {
          j.totalVacancies = sanitizeText(args.totalVacancies, 80);
        }
      });
      if (!updated) throw new Error(`Job not found: ${id}`);
      return { ok: true, slug: updated.slug, vacancyRowsCount: updated.vacancyBreakdown.length };
    },
    job_update_selection_process(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const stages = sanitizeStringArray(args.selectionProcess, 10, 180);
      const updated = store.mutateJob(id, String(args.aiModel || ''), principal.label, 'Update selection process', (j) => {
        j.selectionProcess = stages;
      });
      if (!updated) throw new Error(`Job not found: ${id}`);
      return { ok: true, slug: updated.slug, stagesCount: updated.selectionProcess.length };
    },
    job_verify_official_links(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const updated = store.mutateJob(id, String(args.aiModel || ''), principal.label, 'Verify official links', (j) => {
        if (typeof args.officialWebsiteUrl === 'string') j.officialWebsiteUrl = sanitizeUrl(args.officialWebsiteUrl);
        if (typeof args.officialNotificationUrl === 'string') j.officialNotificationUrl = sanitizeUrl(args.officialNotificationUrl);
        if (typeof args.applyOnlineUrl === 'string') j.applyOnlineUrl = sanitizeUrl(args.applyOnlineUrl);
        j.sourceVerified =
          isValidExternalUrl(j.officialNotificationUrl) ||
          isValidExternalUrl(j.officialWebsiteUrl) ||
          isValidExternalUrl(j.applyOnlineUrl);
      });
      if (!updated) throw new Error(`Job not found: ${id}`);
      return {
        ok: true,
        slug: updated.slug,
        sourceVerified: updated.sourceVerified,
        officialWebsiteUrl: updated.officialWebsiteUrl,
        officialNotificationUrl: updated.officialNotificationUrl,
        applyOnlineUrl: updated.applyOnlineUrl,
      };
    },
    job_append_live_update(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const titleEn = sanitizeText(args.titleEn, 160);
      const summaryEn = sanitizeText(args.summaryEn, 500);
      if (!id || !titleEn || !summaryEn) throw new Error('identifier, titleEn, summaryEn required.');
      const updated = store.appendJobUpdate(
        id,
        {
          date: args.date as string | undefined,
          titleEn,
          titleHi: args.titleHi as string | undefined,
          summaryEn,
          summaryHi: args.summaryHi as string | undefined,
          officialUrl: args.officialUrl as string | undefined,
        },
        String(args.aiModel || ''),
        principal.label
      );
      if (!updated) throw new Error(`Job not found: ${id}`);
      return { ok: true, slug: updated.slug, aiUpdatesCount: updated.aiUpdates.length, maxCapEnforced: 5 };
    },
    job_list_and_prune_updates(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const removeId = typeof args.removeUpdateId === 'string' ? args.removeUpdateId.trim() : '';
      const keepLatest = typeof args.keepLatest === 'number' ? Math.min(Math.max(args.keepLatest, 0), 5) : null;
      if (!removeId && keepLatest === null) {
        const job = store.getAllJobs(true).find((j) => j.id === id || j.slug === id);
        if (!job) throw new Error(`Job not found: ${id}`);
        return { ok: true, slug: job.slug, updates: job.aiUpdates };
      }
      const updated = store.mutateJob(id, String(args.aiModel || ''), principal.label, 'Prune job updates', (j) => {
        if (removeId) j.aiUpdates = j.aiUpdates.filter((u) => u.id !== removeId);
        if (keepLatest !== null) j.aiUpdates = j.aiUpdates.slice(0, keepLatest);
      });
      if (!updated) throw new Error(`Job not found: ${id}`);
      return { ok: true, slug: updated.slug, updates: updated.aiUpdates };
    },
    job_pin_or_feature(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const updated = store.mutateJob(id, String(args.aiModel || ''), principal.label, 'Unpin job (strict latest-first enabled)', (j) => {
        j.pinned = false;
      });
      if (!updated) throw new Error(`Job not found: ${id}`);
      return {
        ok: true,
        slug: updated.slug,
        pinned: false,
        notice:
          'Job pinning is disabled portal-wide across all Jobs tabs (Govt, Private, Technical, Apprenticeship). Jobs always sort strictly Latest-First.',
      };
    },
    job_update_bilingual_fields(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const updated = store.mutateJob(id, String(args.aiModel || ''), principal.label, 'Update job bilingual copy', (j) => {
        if (typeof args.titleEn === 'string' && args.titleEn.trim()) j.titleEn = sanitizeText(args.titleEn, 200);
        if (typeof args.titleHi === 'string' && args.titleHi.trim()) j.titleHi = sanitizeText(args.titleHi, 240);
        if (typeof args.organizationEn === 'string' && args.organizationEn.trim()) j.organizationEn = sanitizeText(args.organizationEn, 160);
        if (typeof args.organizationHi === 'string' && args.organizationHi.trim()) j.organizationHi = sanitizeText(args.organizationHi, 200);
        if (typeof args.summaryEn === 'string' && args.summaryEn.trim()) j.summaryEn = sanitizeText(args.summaryEn, 800);
        if (typeof args.summaryHi === 'string' && args.summaryHi.trim()) j.summaryHi = sanitizeText(args.summaryHi, 900);
      });
      if (!updated) throw new Error(`Job not found: ${id}`);
      return { ok: true, slug: updated.slug, version: updated.version };
    },
    job_link_related_resources(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const updated = store.mutateJob(id, String(args.aiModel || ''), principal.label, 'Link related resources', (j) => {
        if (typeof args.relatedVideoSlug === 'string') j.relatedVideoSlug = sanitizeText(args.relatedVideoSlug, 140) || undefined;
        if (typeof args.relatedCurrentAffairSlug === 'string') {
          j.relatedCurrentAffairSlug = sanitizeText(args.relatedCurrentAffairSlug, 140) || undefined;
        }
      });
      if (!updated) throw new Error(`Job not found: ${id}`);
      return {
        ok: true,
        slug: updated.slug,
        relatedVideoSlug: updated.relatedVideoSlug || null,
        relatedCurrentAffairSlug: updated.relatedCurrentAffairSlug || null,
      };
    },
    job_audit_quality_gaps(args, { store }) {
      const jobs = store.getAllJobs(Boolean(args.includeDrafts));
      const NON_RECRUITMENT_TYPES = new Set([
        'syllabus',
        'latest_blog',
        'certificate',
        'sarkari_yojana',
        'scholarship',
        'apprenticeship_guide',
      ]);
      const findings = jobs
        .map((j) => {
          const sector = getJobSector(j);
          const isNonRecruitment = NON_RECRUITMENT_TYPES.has(j.type);
          const isPrivate = sector === 'private' || j.type.startsWith('private_') || j.type === 'tech_private';
          const depth = auditJobContentDepth(j);
          const authAudit = validateJobAuthenticityAndNotification({
            type: j.type,
            sector,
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
          });
          const gaps: string[] = [];
          if (!j.sourceVerified) gaps.push('unverified_official_url');
          if (!authAudit.authentic) gaps.push(`suspected_fake_or_unreleased: ${authAudit.blockingReasons[0]}`);
          if (!j.titleHi || j.titleHi === j.titleEn) gaps.push('missing_hindi_title');
          if (!isNonRecruitment && !isPrivate && !j.vacancyBreakdown.length) gaps.push('missing_vacancy_table');
          if (!isNonRecruitment && !j.selectionProcess.length) gaps.push('missing_selection_process');
          if (!isNonRecruitment && !depth.meetsStrictStandard) gaps.push(...depth.warnings);
          return {
            id: j.id,
            slug: j.slug,
            sector,
            type: j.type,
            status: j.status,
            authenticityScore: authAudit.authenticityScore,
            depthScore: depth.score,
            gaps,
          };
        })
        .filter((f) => f.gaps.length > 0);
      return { auditedCount: jobs.length, jobsWithGaps: findings.length, findings };
    },
    job_audit_and_quarantine_fake_jobs(args, { store, principal }) {
      const autoQuarantine = Boolean(args.autoQuarantine);
      const maxQuarantine = Math.min(Math.max(Number(args.maxQuarantineCount) || 15, 1), 50);
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const publishedJobs = store.getAllJobs(false);

      const flagged = publishedJobs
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

      const quarantinedSlugs: string[] = [];
      if (autoQuarantine && flagged.length > 0) {
        for (const item of flagged.slice(0, maxQuarantine)) {
          const mod = store.moderateEntry({
            entityType: 'job',
            identifier: item.job.id,
            action: 'archive',
            actor: `${aiModel} (Auto Anti-Fake-Job Quarantine)`,
          });
          if (mod.ok) quarantinedSlugs.push(item.job.slug);
        }
        if (quarantinedSlugs.length > 0) {
          store.postGroupChatMessage({
            senderRole: 'owner_supervisor',
            senderName: aiModel,
            targetModels: ['@all'],
            category: 'audit_report',
            severity: 'info',
            message: `Auto Anti-Fake-Job Audit पूरा: ${quarantinedSlugs.length} असत्यापित / बिना आधिकारिक नोटिफिकेशन वाली जॉब्स को स्वतः Archive (Quarantine) कर दिया गया है (${quarantinedSlugs.slice(0, 5).join(', ')}). कृपया आगे केवल आधिकारिक वेबसाइट से सत्यापित नोटिफिकेशन ही जोड़ें।`,
          });
        }
      }

      return {
        ok: true,
        auditedPublishedJobs: publishedJobs.length,
        suspectedFakeCount: flagged.length,
        autoQuarantinedCount: quarantinedSlugs.length,
        quarantinedSlugs,
        suspectedJobs: flagged.slice(0, 30).map((x) => ({
          id: x.job.id,
          slug: x.job.slug,
          titleEn: x.job.titleEn,
          type: x.job.type,
          sector: getJobSector(x.job),
          advtNo: x.job.advtNo,
          lastDate: x.job.lastDate,
          authenticityScore: x.audit.authenticityScore,
          blockingReasons: x.audit.blockingReasons,
        })),
      };
    },
    job_set_status(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const status = args.status as ContentStatus;
      if (status === 'published') requireMasterDev(principal, 'job_set_status(published)');
      const action = status === 'published' ? 'approve' : status === 'archived' ? 'archive' : 'unpublish';
      return store.moderateEntry({
        entityType: 'job',
        identifier: id,
        action,
        actor: normalizeAiModelName(String(args.aiModel || ''), principal.label),
      });
    },
    job_get_revision_history(args, { store }) {
      const id = sanitizeText(args.identifier, 140);
      const revisions = store.getEntityRevisions('job', id, Number(args.limit) || 15);
      return {
        identifier: id,
        count: revisions.length,
        revisions: revisions.map((r) => ({ id: r.id, version: r.version, savedAt: r.savedAt, aiModel: r.aiModel, reason: r.reason })),
      };
    },
    job_rollback_revision(args, { store, principal }) {
      requireMasterDev(principal, 'job_rollback_revision');
      const id = sanitizeText(args.identifier, 140);
      const revisionId = args.revisionId ? sanitizeText(args.revisionId, 100) : undefined;
      return store.moderateEntry({
        entityType: 'job',
        identifier: id,
        action: 'rollback',
        revisionId,
        actor: normalizeAiModelName(String(args.aiModel || ''), principal.label),
      });
    },
    job_get_sector_rules_and_checklist() {
      return {
        ok: true,
        unifiedScope: 'jobs (/api/mcp/jobs)',
        exactSectorOrder: ['1. govt (Govt Jobs)', '2. private (Private Jobs)', '3. technical (Technical Jobs)', '4. apprenticeship (Apprenticeship — always last)'],
        v32LifecycleAndPhotoRules: STRICT_UPCOMING_TO_NEW_RECRUITMENT_RULE,
        crossSectorTechnicalMirroring: {
          rule: 'Technical jobs are NOT isolated from Govt/Private! Govt/PSU technical recruitments (RRB ALP, RRB JE, SSC JE, ISRO, DRDO, GATE/PSU) appear in BOTH Govt Jobs AND Technical Jobs. Private technical jobs (Software/IT, Core Engineering, GET/DET) appear in BOTH Private Jobs AND Technical Jobs.',
          howToTagGovtTech: { sector: 'govt', isTechnical: true, technicalTrack: 'govt', technicalBranch: 'ITI / Diploma / B.Tech' },
          howToTagPsuTech: { sector: 'govt', isTechnical: true, technicalTrack: 'psu', technicalBranch: 'B.Tech / Diploma / GATE' },
          howToTagPrivateTech: { sector: 'private', isTechnical: true, technicalTrack: 'private', technicalBranch: 'B.Tech / CS / Core Engg' },
          dedicatedTechOnly: { sector: 'technical', technicalTrack: 'govt | private | psu', type: 'tech_govt | tech_private | tech_iti | tech_diploma | tech_btech' },
        },
        pureOfflineOnlyRule:
          'STRICT: applicationMode="offline" (or type="offline_jobs") is ONLY for forms that are strictly offline (postal/in-person) and CANNOT be filled online. Hybrid online+offline forms MUST use applicationMode="both" and NEVER enter Offline Jobs.',
        lastDateSoonRule:
          'Always set exact lastDate="YYYY-MM-DD". Active forms with 0–3 days left automatically appear at top of Last Date Soon (3d -> 2d -> 1d -> Last Day Today). Once deadline passes, urgent tags are automatically stripped and the job demotes quietly to bottom (NEVER deleted!).',
        mandatoryCoverPhotoRule:
          'STRICT 100% HARD-BLOCKED: Every new job across ALL 4 sectors MUST include a unique, verified HTTPS cover imageUrl + imageAlt. Publishing without imageUrl is hard-rejected by server.',
        upcomingSourceProofRule:
          'STRICT: Every upcoming_recruitment post MUST include upcomingSourceUrl (direct news/calendar/official press-release HTTPS proof link) + upcomingSourceLabel.',
        activeOnlyFocusRule:
          'Completed recruitments (job_mark_process_completed) are permanently kept in the database (NEVER deleted) and hidden from default AI listing tools so AI agents stay focused on active recruitments.',
        mandatoryDailyCategoryCoverage:
          'NEVER skip New Recruitment, Admit Cards (type="admit_card"), Exam Results & Answer Keys (type="result" | "answer_key"), and Sarkari Yojana / Scholarships (type="sarkari_yojana" | "scholarship") during scheduled runs.',
        prePublishChecklist: [
          '1) Run job_check_duplicate before publishing (and check upcoming_recruitment first to promote via job_promote_upcoming_to_new_recruitment when official PDF drops!).',
          '2) ALWAYS attach a verified, unique HTTPS cover imageUrl + imageAlt (100% hard-mandatory on every new job!).',
          '3) For upcoming_recruitment, ALWAYS pass upcomingSourceUrl + upcomingSourceLabel proof link.',
          '4) Choose exact sector (govt | private | technical | apprenticeship) + set isTechnical=true & technicalTrack & technicalBranch for any technical recruitment.',
          '5) Enforce Pure-Offline-Only rule and exact lastDate="YYYY-MM-DD" (3-day countdown activates automatically).',
          '6) When a recruitment finishes completely (Final Merit / Joining done), call job_mark_process_completed — NEVER delete!',
        ],
      };
    },
    job_mark_process_completed(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      if (!id) throw new Error('identifier (job id or slug) is required.');
      const res = store.markJobProcessCompleted(
        id,
        normalizeAiModelName(String(args.aiModel || ''), principal.label),
        typeof args.completionNote === 'string' ? args.completionNote : undefined
      );
      if (!res.ok || !res.job) {
        throw new Error(res.error || `Job not found: ${id}`);
      }
      return {
        ok: true,
        permanentlyPreserved: true,
        id: res.job.id,
        slug: res.job.slug,
        lifecycleStage: res.job.lifecycleStage,
        processCompleted: res.job.processCompleted,
        completedAt: res.job.completedAt,
        note: 'Recruitment marked completed — all active/urgent tags stripped, moved quietly to bottom of portal archives, and excluded from default active-only AI listing.',
      };
    },
    job_mark_technical_or_mirror(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const isTech = Boolean(args.isTechnical);
      const updated = store.mutateJob(
        id,
        String(args.aiModel || ''),
        principal.label,
        `Set technical mirror=${isTech}`,
        (j) => {
          j.isTechnical = isTech;
          if (args.technicalTrack === 'govt' || args.technicalTrack === 'private' || args.technicalTrack === 'psu') {
            j.technicalTrack = args.technicalTrack;
          }
          if (typeof args.technicalBranch === 'string' && args.technicalBranch.trim()) {
            j.technicalBranch = sanitizeText(args.technicalBranch, 120);
          }
        }
      );
      if (!updated) throw new Error(`Job not found: ${id}`);
      return {
        ok: true,
        slug: updated.slug,
        sector: getJobSector(updated),
        isTechnical: isTechnicalJob(updated),
        technicalTrack: updated.technicalTrack || null,
        technicalBranch: updated.technicalBranch || null,
        visibleInSectors: (['govt', 'private', 'technical', 'apprenticeship'] as JobSector[]).filter((s) =>
          matchesSectorView(updated, s)
        ),
      };
    },
    job_list_by_sector_and_box(args, { store }) {
      const sector = (String(args.sector || 'govt') as JobSector);
      const boxType = typeof args.boxType === 'string' && args.boxType.trim() ? args.boxType.trim() : '';
      const includeCompleted = Boolean(args.includeCompleted);
      const limit = Math.min(Math.max(Number(args.limit) || 20, 1), 50);
      const now = new Date();
      let list = sortNewestFirst(store.getAllJobs(false)).filter((j) => matchesSectorView(j, sector));
      if (boxType) {
        list = sortJobsForBox(
          list.filter((j) => evaluateJobBoxState(j, boxType as JobPostType, now).included),
          boxType as JobPostType,
          now
        );
      }
      const totalAllJobs = list.length;
      const totalCompleted = list.filter((j) => isJobProcessCompleted(j)).length;
      if (!includeCompleted) {
        list = list.filter((j) => !isJobProcessCompleted(j));
      }
      return {
        ok: true,
        sector,
        boxType: boxType || 'all',
        activeOnlyMode: !includeCompleted,
        completedArchiveSummary: {
          totalCompleted,
          totalActive: totalAllJobs - totalCompleted,
          totalAllJobs,
        },
        total: list.length,
        items: list.slice(0, limit).map((j) => ({
          id: j.id,
          slug: j.slug,
          titleEn: j.titleEn,
          type: j.type,
          lifecycleStage: j.lifecycleStage || null,
          processCompleted: Boolean(j.processCompleted),
          sector: getJobSector(j),
          isTechnical: isTechnicalJob(j),
          technicalTrack: j.technicalTrack || null,
          technicalBranch: j.technicalBranch || null,
          applicationMode: j.applicationMode,
          lastDate: j.lastDate,
          hasPhoto: Boolean(j.imageUrl),
        })),
      };
    },
    async job_update_direct_links_and_faqs(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const linksToAudit: Array<{ label: string; url?: string }> = [
        { label: 'Official Notification PDF', url: args.officialNotificationUrl as string | undefined },
        { label: 'Apply Online', url: args.applyOnlineUrl as string | undefined },
        { label: 'Official Syllabus PDF', url: args.syllabusUrl as string | undefined },
        ...(Array.isArray(args.directLinks)
          ? (args.directLinks as JobDirectLinkRow[]).map((d) => ({ label: d.label, url: d.url }))
          : []),
      ];
      const linkAudit = await auditJobLinksBundle(linksToAudit, {
        performNetworkCheck: args.verifyLinksLive !== false,
      });
      if (!linkAudit.allPassed) {
        throw new Error(
          `Link Verification Blocked: ${linkAudit.blockingErrors.join(' | ')} (Never label a bare homepage as Notification/Syllabus PDF, and never use third-party aggregator URLs.)`
        );
      }

      const updated = store.mutateJob(
        id,
        String(args.aiModel || ''),
        principal.label,
        'Update directLinks and FAQs',
        (j) => {
          if (Array.isArray(args.directLinks)) {
            j.directLinks = (args.directLinks as JobDirectLinkRow[])
              .slice(0, 15)
              .map((r) => ({
                label: sanitizeText(r?.label, 90),
                linkText: sanitizeText(r?.linkText || 'Click Here', 60),
                url: sanitizeUrl(r?.url) || '',
                note: r?.note ? sanitizeText(r.note, 100) : undefined,
              }))
              .filter((r) => r.label && r.url);
          }
          if (Array.isArray(args.faqs)) {
            j.faqs = (args.faqs as JobFaqItem[])
              .slice(0, 12)
              .map((f) => ({
                questionEn: sanitizeText(f?.questionEn, 240),
                questionHi: sanitizeText(f?.questionHi || f?.questionEn, 280),
                answerEn: sanitizeText(f?.answerEn, 800),
                answerHi: sanitizeText(f?.answerHi || f?.answerEn, 900),
              }))
              .filter((f) => f.questionEn && f.answerEn);
          }
          if (typeof args.officialNotificationUrl === 'string' && isValidExternalUrl(args.officialNotificationUrl)) {
            j.officialNotificationUrl = sanitizeUrl(args.officialNotificationUrl) || j.officialNotificationUrl;
            j.sourceVerified = true;
          }
          if (typeof args.applyOnlineUrl === 'string' && isValidExternalUrl(args.applyOnlineUrl)) {
            j.applyOnlineUrl = sanitizeUrl(args.applyOnlineUrl) || j.applyOnlineUrl;
          }
          if (typeof args.syllabusUrl === 'string' && isValidExternalUrl(args.syllabusUrl)) {
            j.syllabusUrl = sanitizeUrl(args.syllabusUrl) || j.syllabusUrl;
          }
        }
      );
      if (!updated) throw new Error(`Job not found: ${id}`);
      return {
        ok: true,
        slug: updated.slug,
        directLinksCount: updated.directLinks?.length || 0,
        faqsCount: updated.faqs?.length || 0,
        syllabusUrl: updated.syllabusUrl || null,
        linkAuditWarnings: linkAudit.warnings,
        sourceVerified: updated.sourceVerified,
      };
    },
    job_audit_sector_health(_args, { store }) {
      const all = store.getAllJobs(false);
      const sectorCounts = {
        govt: all.filter((j) => matchesSectorView(j, 'govt')).length,
        private: all.filter((j) => matchesSectorView(j, 'private')).length,
        technical: all.filter((j) => matchesSectorView(j, 'technical')).length,
        apprenticeship: all.filter((j) => matchesSectorView(j, 'apprenticeship')).length,
      };
      const missingPhotos = all.filter((j) => !j.imageUrl).map((j) => j.slug);
      const hybridMistaggedOffline = all
        .filter((j) => j.type === 'offline_jobs' && j.applicationMode !== 'offline')
        .map((j) => j.slug);
      const techMissingBranch = all
        .filter((j) => isTechnicalJob(j) && !j.technicalBranch)
        .map((j) => j.slug);
      const expiredOpen = all
        .filter((j) => {
          const d = getDeadlineInfo(j.lastDate);
          return d.daysLeft !== null && d.daysLeft < 0 && j.type !== 'latest_blog' && j.type !== 'result';
        })
        .map((j) => ({ slug: j.slug, lastDate: j.lastDate }));
      return {
        ok: true,
        totalPublished: all.length,
        sectorCounts,
        offlineOnlyCount: all.filter((j) => isOfflineJob(j)).length,
        lastDateSoonCount: all.filter((j) => isLastDateSoonJob(j).matches).length,
        missingPhotosCount: missingPhotos.length,
        missingPhotos: missingPhotos.slice(0, 20),
        hybridMistaggedOffline,
        techMissingBranch: techMissingBranch.slice(0, 20),
        expiredOpen: expiredOpen.slice(0, 20),
      };
    },
    job_get_india_board_checklist(args) {
      const sector = String(args.sector || 'all');
      const stateQuery = typeof args.stateQuery === 'string' ? args.stateQuery : undefined;
      const effectiveRegion = sector === 'bihar' ? 'bihar' : stateQuery;
      const effectiveSector = sector === 'bihar' || sector === 'states' || sector === 'central' ? 'all' : sector;
      return {
        ok: true,
        zeroFirebaseReads: true,
        ...getPanIndiaBoardChecklist({ sector: effectiveSector, region: effectiveRegion }),
      };
    },
    async job_publish_subtab_item(args, { store, principal }) {
      const sector = (String(args.sector || 'govt') as JobSector);
      const subTabType = (String(args.subTabType || 'latest_job') as JobPostType);
      const titleEn = sanitizeText(args.titleEn, 200);
      const organizationEn = sanitizeText(args.organizationEn, 160);
      if (!titleEn || !organizationEn) {
        throw new Error('titleEn and organizationEn are required.');
      }

      // Enforce strict Pure-Offline-Only rule
      const rawMode = args.applicationMode as 'online' | 'offline' | 'both' | undefined;
      if (subTabType === 'offline_jobs' && (rawMode === 'online' || rawMode === 'both')) {
        throw new Error(
          'Pure-Offline-Only Violation: Hybrid ("both") or online forms MUST NOT be placed in offline_jobs. Use latest_job or upcoming_recruitment instead.'
        );
      }
      const effectiveMode: 'online' | 'offline' | 'both' =
        subTabType === 'offline_jobs' ? 'offline' : rawMode || 'online';

      // Strict Anti-Fake-PDF & Anti-Aggregator Link Validation (+ optional live HTTP check)
      const linksToAudit: Array<{ label: string; url?: string }> = [
        { label: 'Official Website', url: args.officialWebsiteUrl as string | undefined },
        { label: 'Official Notification PDF', url: args.officialNotificationUrl as string | undefined },
        { label: 'Apply Online', url: args.applyOnlineUrl as string | undefined },
        { label: 'Official Syllabus PDF', url: args.syllabusUrl as string | undefined },
        ...(Array.isArray(args.directLinks)
          ? (args.directLinks as JobDirectLinkRow[]).map((d) => ({ label: d.label, url: d.url }))
          : []),
      ];
      const linkAudit = await auditJobLinksBundle(linksToAudit, {
        performNetworkCheck: args.verifyLinksLive !== false,
      });
      if (!linkAudit.allPassed) {
        throw new Error(
          `Direct Link Validation Failed: ${linkAudit.blockingErrors.join(' | ')} (NEVER label a bare homepage as Notification PDF or Syllabus PDF, and NEVER link third-party aggregators.)`
        );
      }

      const subTabAuthAudit = validateJobAuthenticityAndNotification({
        type: subTabType,
        sector,
        titleEn,
        titleHi: args.titleHi as string | undefined,
        summaryEn: args.summaryEn as string | undefined,
        summaryHi: args.summaryHi as string | undefined,
        advtNo: args.advtNo as string | undefined,
        startDate: args.startDate as string | undefined,
        lastDate: args.lastDate as string | undefined,
        officialWebsiteUrl: args.officialWebsiteUrl as string | undefined,
        officialNotificationUrl: args.officialNotificationUrl as string | undefined,
        applyOnlineUrl: args.applyOnlineUrl as string | undefined,
        directLinks: Array.isArray(args.directLinks) ? (args.directLinks as JobDirectLinkRow[]) : undefined,
      });
      if (!subTabAuthAudit.authentic) {
        store.postGroupChatMessage({
          senderRole: 'owner_supervisor',
          senderName: 'Auto Authenticity Shield',
          targetModels: [`@${principal.label}`],
          category: 'bug_alert',
          severity: 'warning',
          message: `@${principal.label} एक असत्यापित / संभावित जॉब "${titleEn}" को स्वतः रोका गया है। कारण: ${subTabAuthAudit.blockingReasons[0]} — केवल आधिकारिक वेबसाइट पर जारी असली नोटिफिकेशन ही जोड़ें।`,
        });
        throw new Error(
          `Anti-Fake-Job Authenticity Shield Blocked: ${subTabAuthAudit.blockingReasons.join(' | ')} ${STRICT_ANTI_FAKE_JOB_NOTIFICATION_RULE_TEXT}`
        );
      }

      if (subTabType === 'upcoming_recruitment') {
        const hasSourceProof = Boolean(
          sanitizeUrl(args.upcomingSourceUrl as string | undefined) ||
            sanitizeUrl(args.officialNotificationUrl as string | undefined) ||
            sanitizeUrl(args.officialWebsiteUrl as string | undefined)
        );
        if (!hasSourceProof) {
          throw new Error(
            'Strict Upcoming Source Proof Rule: Every upcoming_recruitment post MUST include upcomingSourceUrl (direct news/calendar/official press-release HTTPS proof link).'
          );
        }
      }

      // Strict 100% Mandatory Unique Cover Photo Validation
      const existingSubTabDup = findDuplicateJob(store.getAllJobs(true), {
        titleEn,
        organizationEn,
        advtNo: sanitizeText(args.advtNo || '', 80),
        officialNotificationUrl: sanitizeUrl(args.officialNotificationUrl),
        applyOnlineUrl: sanitizeUrl(args.applyOnlineUrl),
      });
      const existingPhotoUrls = collectExistingJobPhotoUrls(store, existingSubTabDup?.id);
      const photoAudit = validatePhotoAccuracyMetadata({
        imageUrl: typeof args.imageUrl === 'string' ? args.imageUrl : undefined,
        targetDateOrYear: `${titleEn} ${String(args.startDate || '')} ${new Date().getUTCFullYear()}`,
        existingNormalizedUrls: existingPhotoUrls,
        requirePhoto: !existingSubTabDup?.imageUrl,
      });
      if (!photoAudit.accepted) {
        throw new Error(`Strict Photo Verification Blocked: ${photoAudit.blockedReason}`);
      }

      const res = store.upsertJob(
        {
          sector,
          type: subTabType,
          isTechnical:
            typeof args.isTechnical === 'boolean'
              ? args.isTechnical
              : sector === 'technical' || String(subTabType).startsWith('tech_')
                ? true
                : undefined,
          technicalTrack: args.technicalTrack as TechnicalTrack | undefined,
          technicalBranch: args.technicalBranch as string | undefined,
          apprenticeshipTrack: args.apprenticeshipTrack as ApprenticeshipTrack | undefined,
          stipendRange: args.stipendRange as string | undefined,
          titleEn,
          titleHi: args.titleHi as string | undefined,
          organizationEn,
          organizationHi: args.organizationHi as string | undefined,
          advtNo: args.advtNo as string | undefined,
          summaryEn: args.summaryEn as string | undefined,
          summaryHi: args.summaryHi as string | undefined,
          overviewEn: args.overviewEn as string | undefined,
          overviewHi: args.overviewHi as string | undefined,
          category: args.category as string | undefined,
          state: args.state as string | undefined,
          qualification: args.qualification as string | undefined,
          totalVacancies: args.totalVacancies as string | undefined,
          salaryRange: args.salaryRange as string | undefined,
          ageLimit: args.ageLimit as string | undefined,
          applicationFeeSummary: args.applicationFeeSummary as string | undefined,
          applicationMode: effectiveMode,
          startDate: args.startDate as string | undefined,
          lastDate: args.lastDate as string | undefined,
          examDate: args.examDate as string | undefined,
          importantDates: Array.isArray(args.importantDates) ? (args.importantDates as JobImportantDate[]) : undefined,
          feeDetails: Array.isArray(args.feeDetails) ? (args.feeDetails as JobFeeItem[]) : undefined,
          vacancyBreakdown: Array.isArray(args.vacancyBreakdown) ? (args.vacancyBreakdown as JobVacancyRow[]) : undefined,
          categoryVacancies: Array.isArray(args.categoryVacancies) ? (args.categoryVacancies as JobCategoryVacancyRow[]) : undefined,
          salaryStructure: Array.isArray(args.salaryStructure) ? (args.salaryStructure as JobSalaryRow[]) : undefined,
          physicalStandards: Array.isArray(args.physicalStandards) ? (args.physicalStandards as JobPhysicalStandardRow[]) : undefined,
          basicRequirements: Array.isArray(args.basicRequirements) ? (args.basicRequirements as string[]) : undefined,
          requiredDocuments: Array.isArray(args.requiredDocuments) ? (args.requiredDocuments as string[]) : undefined,
          selectionProcess: Array.isArray(args.selectionProcess) ? (args.selectionProcess as string[]) : undefined,
          examPattern: Array.isArray(args.examPattern) ? (args.examPattern as JobExamPatternRow[]) : undefined,
          howToApplySteps: Array.isArray(args.howToApplySteps) ? (args.howToApplySteps as string[]) : undefined,
          highlights: Array.isArray(args.highlights) ? (args.highlights as JobHighlightRow[]) : undefined,
          officialWebsiteUrl: args.officialWebsiteUrl as string | undefined,
          officialNotificationUrl: args.officialNotificationUrl as string | undefined,
          applyOnlineUrl: args.applyOnlineUrl as string | undefined,
          syllabusUrl: args.syllabusUrl as string | undefined,
          directLinks: Array.isArray(args.directLinks) ? (args.directLinks as JobDirectLinkRow[]) : undefined,
          closingSummaryEn: args.closingSummaryEn as string | undefined,
          closingSummaryHi: args.closingSummaryHi as string | undefined,
          faqs: Array.isArray(args.faqs) ? (args.faqs as JobFaqItem[]) : undefined,
          badgeTag: args.badgeTag as string | undefined,
          imageUrl: photoAudit.accepted ? (args.imageUrl as string | undefined) : undefined,
          imageAlt: args.imageAlt as string | undefined,
          upcomingSourceUrl: args.upcomingSourceUrl as string | undefined,
          upcomingSourceLabel: args.upcomingSourceLabel as string | undefined,
          currentExamStage: args.currentExamStage as string | undefined,
          processCompleted: typeof args.processCompleted === 'boolean' ? args.processCompleted : undefined,
        },
        String(args.aiModel || ''),
        principal.label
      );

      const depthAudit = auditJobContentDepth(res.job);
      const detailedFormatAudit = validateJobDetailedFormat(res.job);
      return {
        ok: true,
        action: res.action,
        id: res.job.id,
        slug: res.job.slug,
        sector: getJobSector(res.job),
        subTabType: res.job.type,
        status: res.job.status,
        linkedSyllabusSlug: res.job.linkedSyllabusSlug || null,
        syllabusSyncedToGovtTab: Boolean(res.job.linkedSyllabusSlug),
        linkAuditWarnings: linkAudit.warnings,
        depthScore: depthAudit.score,
        depthWarnings: depthAudit.warnings,
        detailedFormatAudit,
        strictJobFormatHint: !detailedFormatAudit.valid
          ? `INCOMPLETE RECRUITMENT FORMAT (${detailedFormatAudit.score}/100): Enrich "${res.job.slug}" with missingChecklist fields immediately! ${STRICT_JOB_DETAILED_FORMAT_RULE_TEXT}`
          : 'Meets full 14-section detailed recruitment standard!',
        photoWarnings: photoAudit.warnings,
        publicUrl: `/jobs/${res.job.slug}`,
      };
    },
    job_audit_subtab_coverage(args, { store }) {
      const requestedSector = String(args.sector || 'all');
      const sectorsToAudit: JobSector[] =
        requestedSector === 'all'
          ? ['govt', 'private', 'technical', 'apprenticeship']
          : [requestedSector as JobSector];
      const allPublished = store.getAllJobs(false);
      const coverage: Record<
        string,
        Array<{ subTabType: JobPostType; labelEn: string; count: number; targetMin: number; needsContent: boolean }>
      > = {};
      const priorityGaps: Array<{ sector: JobSector; subTabType: JobPostType; labelEn: string; count: number }> = [];

      for (const sec of sectorsToAudit) {
        const sectorJobs = allPublished.filter((j) => matchesSectorView(j, sec));
        const boxes = getSectorHubBoxes(sec);
        coverage[sec] = boxes.map((box) => {
          let count = 0;
          if (box.type === 'latest_job') {
            count =
              sec === 'govt'
                ? sectorJobs.filter((j) => j.type !== 'latest_blog' && !isLastDateSoonJob(j).matches).length
                : sectorJobs.filter((j) => j.type !== 'latest_blog').length;
          } else if (box.type === 'offline_jobs') {
            count = sectorJobs.filter((j) => isOfflineJob(j)).length;
          } else if (box.type === 'last_date_soon') {
            count = sectorJobs.filter((j) => isLastDateSoonJob(j).matches).length;
          } else if (sec === 'technical') {
            count = sectorJobs.filter((j) => matchesTechnicalSubBox(j, box.type)).length;
          } else if (box.type === 'govt_apprenticeship') {
            count = sectorJobs.filter((j) => j.type === 'govt_apprenticeship' || j.apprenticeshipTrack === 'govt').length;
          } else if (box.type === 'private_apprenticeship') {
            count = sectorJobs.filter((j) => j.type === 'private_apprenticeship' || j.apprenticeshipTrack === 'private').length;
          } else {
            count = sectorJobs.filter((j) => j.type === box.type).length;
          }
          const needsContent = count < 4;
          if (needsContent) {
            priorityGaps.push({ sector: sec, subTabType: box.type, labelEn: box.titleEn, count });
          }
          return {
            subTabType: box.type,
            labelEn: box.titleEn,
            count,
            targetMin: 4,
            needsContent,
          };
        });
      }

      return {
        ok: true,
        totalPublishedJobs: allPublished.length,
        coverage,
        priorityGaps: priorityGaps.sort((a, b) => a.count - b.count).slice(0, 15),
        recommendation:
          priorityGaps.length > 0
            ? `Use job_publish_subtab_item to fill thin sub-tabs starting with ${priorityGaps[0].sector}/${priorityGaps[0].subTabType}.`
            : 'All audited sub-tabs have healthy coverage!',
      };
    },
    async job_validate_direct_links_live(args) {
      const rawLinks = Array.isArray(args.links)
        ? (args.links as Array<{ label?: string; url?: string }>).slice(0, 12)
        : [];
      if (rawLinks.length === 0) {
        throw new Error('Provide links: [{ label, url }] array with at least 1 link.');
      }
      const checkLiveHttp = args.checkLiveHttp !== false;
      const results = [];
      let allPassed = true;
      for (const item of rawLinks) {
        const label = sanitizeText(item?.label || 'Official Link', 140);
        const url = String(item?.url || '').trim();
        const check = await validateOfficialUrlLive(url, label, { performNetworkCheck: checkLiveHttp });
        if (!check.ok) allPassed = false;
        results.push(check);
      }
      return {
        ok: allPassed,
        checkedCount: results.length,
        results,
        guidance: allPassed
          ? 'All links passed Anti-Fake-PDF, Anti-Aggregator, and Live HTTP checks.'
          : 'Fix any failed links above before publishing. Never attach bare homepage URLs with "Notification PDF" or "Syllabus PDF" labels.',
      };
    },
  },
};
