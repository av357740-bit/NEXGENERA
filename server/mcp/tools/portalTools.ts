import type { JobPostType, PortalSectionKey, PublicBannerTheme, PublishingMode } from '../../../shared/types';
import { SARVAM_AI_CA_RULES } from '../../../shared/caRollup';
import {
  auditBatchPhotoCompletion,
  normalizePhotoUrlForDedup,
  validatePhotoAccuracyMetadata,
} from '../../../shared/currentAffairs';
import { getTeamMemberById } from '../../../shared/teamDirectory';
import {
  AI_HINDI_SELF_REPORT_RULE_TEXT,
  DAILY_CA_HARD_CAP,
  DAILY_CA_TARGET,
  LATEX_AND_FIGURE_AUTHORING_RULE_TEXT,
} from '../../../shared/v24Rules';
import {
  MANDATORY_ONE_LINE_ATTENDANCE_RULE_TEXT,
  MANDATORY_PRE_WORK_CHECKLIST_RULE_TEXT,
  MIX_LANGUAGE_ENGLISH_WORD_RULE_TEXT,
  VERBATIM_PDF_SOLUTION_RULE_TEXT,
} from '../../../shared/v25Rules';
import {
  STRICT_AI_GOVERNANCE_FIRST_READ_RULE_TEXT,
  STRICT_ANTI_FAKE_JOB_NOTIFICATION_RULE_TEXT,
  STRICT_CA_40_TO_20_RULE_TEXT,
  STRICT_JOB_DETAILED_FORMAT_RULE_TEXT,
  STRICT_NCERT_TEXTBOOK_MEDIA_RULE_TEXT,
  STRICT_SUBJECT_CROSS_TAB_RULE_TEXT,
  evaluateAiDirectiveGate,
} from '../../../shared/v26Rules';
import { STRICT_PYQ_SOURCE_AND_CHECKLIST_RULE_TEXT } from '../../../shared/pyqRules';
import {
  STRICT_CA_15_TO_20_RULE,
  STRICT_CONNECTOR_AND_SKILL_READ_RULE,
  STRICT_DUAL_SECTION_CHAT_REPORT_RULE,
  STRICT_RELATED_PHOTO_RULE,
  STRICT_UPCOMING_TO_NEW_RECRUITMENT_RULE,
  STRICT_WEEKLY_AUDIT_PROMPT_RULE,
} from '../../../shared/v30Rules';
import { normalizeAiModelName, normalizeForDedup, sanitizeText } from '../../../shared/utils';
import { APP_BUILD_ID, APP_VERSION } from '../../../shared/version';
import { generateSitemapXml } from '../../services/seoService';
import { type McpToolBundle, requireMasterDev } from './types';

export const portalToolsBundle: McpToolBundle = {
  definitions: [
    // ==================== 12 LEGACY COMPATIBILITY TOOLS (100% PRESERVED) ====================
    {
      name: 'portal_whoami_and_rules',
      description:
        'MANDATORY FIRST STEP: Returns live portal rules, canonical domain, publishing mode (Draft Review vs Auto-Publish), deduplication rules, date format rules, and active dynamic modules.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string', description: 'Exact AI model version name (e.g., Gemini 2.5 Pro, Claude Sonnet 4.5, GPT-5). Never send bare "Google".' },
        },
      },
    },
    {
      name: 'search_existing_content',
      description:
        'Search existing Jobs, Current Affairs, Explainer Videos, and Dynamic Module entries before publishing to prevent duplicates.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Keywords, Advt No., organization, or URL fragment to search.' },
          contentType: {
            type: 'string',
            enum: ['all', 'job', 'current_affair', 'video', 'dynamic_entry'],
            description: 'Scope of search.',
          },
          limit: { type: 'number', description: 'Max results to return (default 10, max 30).' },
        },
        required: ['query'],
      },
    },
    {
      name: 'publish_or_update_job',
      description:
        'Create or safely merge-update a verified Job, Upcoming Recruitment, Result, Yojana, Admit Card, Answer Key, Syllabus, Admission, Scholarship, Certificate, or Latest Blog post with rich editorial fields and verified imageUrl.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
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
          sector: { type: 'string', enum: ['govt', 'private', 'technical', 'apprenticeship'] },
          isTechnical: { type: 'boolean', description: 'Set true on Govt/PSU or Private technical jobs to mirror them automatically into Technical Jobs.' },
          technicalTrack: { type: 'string', enum: ['govt', 'private', 'psu'] },
          technicalBranch: { type: 'string', description: 'e.g., Electrical, Mechanical, CS/IT, Civil, Electronics, ITI' },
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
          applicationMode: { type: 'string', enum: ['online', 'offline', 'both'] },
          startDate: { type: 'string' },
          lastDate: { type: 'string' },
          examDate: { type: 'string' },
          importantDates: { type: 'array' },
          feeDetails: { type: 'array' },
          vacancyBreakdown: { type: 'array' },
          selectionProcess: { type: 'array' },
          officialWebsiteUrl: { type: 'string' },
          officialNotificationUrl: { type: 'string' },
          applyOnlineUrl: { type: 'string' },
          badgeTag: {
            type: 'string',
            description: 'Live status tag shown in Latest Update stream (e.g., NEW, Upcoming Recruitment, Result, Admit Card, Answer Key).',
          },
          imageUrl: {
            type: 'string',
            description:
              'REQUIRED real, latest, UNIQUE department/topic-related HTTPS photo (<150 KB compressed WebP/JPEG preferred). NEVER omit imageUrl, NEVER duplicate another post photo, and NEVER cite copyright excuses; skip ONLY ~2% blatant paid-agency watermarks (Getty/Shutterstock/Alamy/iStock) and immediately pick another clean source.',
          },
          imageAlt: { type: 'string' },
          imageOverlayText: { type: 'string', description: 'Optional crisp short headline text displayed cleanly over the photo.' },
          authorName: { type: 'string' },
          authorNameHi: { type: 'string' },
          overviewEn: { type: 'string' },
          overviewHi: { type: 'string' },
          highlights: { type: 'array' },
          salaryStructure: { type: 'array' },
          categoryVacancies: { type: 'array' },
          requiredDocuments: { type: 'array' },
          examPattern: { type: 'array' },
          howToApplySteps: { type: 'array' },
          directLinks: { type: 'array', description: 'Array of { label, linkText, url, note }.' },
          closingSummaryEn: { type: 'string' },
          closingSummaryHi: { type: 'string' },
          faqs: { type: 'array' },
          relatedVideoSlug: { type: 'string' },
          relatedCurrentAffairSlug: { type: 'string' },
        },
        required: ['titleEn', 'organizationEn'],
      },
    },
    {
      name: 'append_job_update',
      description:
        'Append a fresh official update (e.g., Exam Date Out, Admit Card Released, Deadline Extended) to an existing job. Enforces strict Max-5 latest updates cap.',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string', description: 'Existing job ID or slug.' },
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
      name: 'archive_or_expire_job',
      description: 'Safely soft-archive an expired or closed job recruitment (never hard-deletes).',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          reason: { type: 'string' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'publish_current_affairs',
      description:
        'Publish or update a bilingual (Hindi + English) Daily Current Affairs post with Key Takeaways, Exam Tags, Practice MCQs, and verified source URL.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          date: { type: 'string' },
          category: { type: 'string' },
          headlineEn: { type: 'string' },
          headlineHi: { type: 'string' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          analysisEn: { type: 'string' },
          analysisHi: { type: 'string' },
          keyTakeawaysEn: { type: 'array' },
          keyTakeawaysHi: { type: 'array' },
          examTags: { type: 'array' },
          mcqs: { type: 'array' },
          imageUrl: {
            type: 'string',
            description:
              'REQUIRED real, latest, UNIQUE, topic-related HTTPS photo URL (100% completion mandatory — zero copyright excuses, zero duplicate photos).',
          },
          imageAlt: { type: 'string' },
          imageOverlayText: { type: 'string', description: 'Optional crisp short headline text displayed cleanly over the photo.' },
          imageEventYear: { type: 'number' },
          imageSourcePage: { type: 'string' },
          imageVerifiedRelevance: { type: 'boolean' },
          sourceName: { type: 'string' },
          sourceUrl: { type: 'string' },
        },
        required: ['headlineEn', 'sourceUrl'],
      },
    },
    {
      name: 'publish_explainer_video',
      description:
        'Publish or update an Explainer Video page with YouTube/Vimeo embed ID extraction, timestamp chapters, structured bilingual written notes, and cross-linked Jobs/Current Affairs.',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          videoUrl: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          topic: { type: 'string' },
          duration: { type: 'string' },
          thumbnailUrl: { type: 'string' },
          writtenNotesEn: { type: 'array' },
          writtenNotesHi: { type: 'array' },
          chapters: { type: 'array' },
          relatedJobSlugs: { type: 'array' },
          relatedCurrentAffairSlugs: { type: 'array' },
        },
        required: ['videoUrl', 'titleEn'],
      },
    },
    {
      name: 'manage_dynamic_module',
      description:
        'Register/configure an extensible portal section (e.g., Government Schemes, Scholarships, Study Notes, Tools) OR publish an entry inside a dynamic module.',
      tier: 'content_ai',
      section: 'modules',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          operation: { type: 'string', enum: ['register_module', 'publish_entry'] },
          moduleKey: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          descriptionEn: { type: 'string' },
          descriptionHi: { type: 'string' },
          icon: { type: 'string' },
          accentColor: { type: 'string' },
          enabled: { type: 'boolean' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          bodyEn: { type: 'string' },
          bodyHi: { type: 'string' },
          highlightsEn: { type: 'array' },
          highlightsHi: { type: 'array' },
          metadata: { type: 'object' },
          officialUrl: { type: 'string' },
        },
        required: ['operation', 'moduleKey', 'titleEn'],
      },
    },
    {
      name: 'get_publishing_queue_and_stats',
      description: 'Inspect Draft Queue items awaiting approval, published counts, expiring jobs, and active modules.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: { includeDrafts: { type: 'boolean' } },
      },
    },
    {
      name: 'approve_or_rollback_entry',
      description:
        'MASTER DEV ONLY: Approve a Draft to go Live, Unpublish, Archive, 1-click Rollback, or Soft-Delete into 15-Day Developer Trash (delete REQUIRES explicit userConfirmedDelete: true after asking user).',
      tier: 'master_dev',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          entityType: { type: 'string', enum: ['job', 'current_affair', 'video', 'dynamic_entry'] },
          identifier: { type: 'string' },
          action: { type: 'string', enum: ['approve', 'unpublish', 'archive', 'delete', 'rollback'] },
          revisionId: { type: 'string' },
          userConfirmedDelete: {
            type: 'boolean',
            description: 'MANDATORY true when action="delete". NEVER set true without explicit Owner/user permission.',
          },
        },
        required: ['entityType', 'identifier', 'action'],
      },
    },
    {
      name: 'get_portal_health_and_quota',
      description:
        'MASTER DEV ONLY: Inspect live public RAM cache hit-rate, Firestore free-tier quota telemetry, write breakdown, backup status, and optionally rebuild/invalidate public cache.',
      tier: 'master_dev',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          includeAuditLimit: { type: 'number' },
          rebuildCache: { type: 'boolean' },
        },
      },
    },
    {
      name: 'log_ai_editorial_activity',
      description: 'Record a structured editorial summary into the 30-day Owner Audit Log.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          action: { type: 'string' },
          summary: { type: 'string' },
          targetSlug: { type: 'string' },
        },
        required: ['action', 'summary'],
      },
    },

    // ==================== 6 NEW PORTAL SYSTEM TOOLS (TOTAL 18 IN THIS BUNDLE) ====================
    {
      name: 'portal_get_live_status_banner',
      description: 'Read current sanitized Public Live Status Banner configuration and per-section lastUpdated timestamps.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'portal_set_live_status_banner',
      description: 'MASTER DEV ONLY: Customize Public Live Overlay Banner copy (Hindi/English), theme, enabled toggle, and freshness badge (never exposes AI model names).',
      tier: 'master_dev',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          enabled: { type: 'boolean' },
          showFreshnessBadge: { type: 'boolean' },
          theme: { type: 'string', enum: ['aurora', 'emerald', 'violet', 'sunset', 'ocean'] },
          connectedTextEn: { type: 'string' },
          connectedTextHi: { type: 'string' },
          updatingTextEn: { type: 'string' },
          updatingTextHi: { type: 'string' },
          sectionUpdatingText: { type: 'object' },
        },
      },
    },
    {
      name: 'portal_bulk_approve_drafts',
      description: 'MASTER DEV ONLY: Bulk approve verified Draft entries across selected entity types to publish them live.',
      tier: 'master_dev',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          entityTypes: { type: 'array', description: 'Subset of [job, current_affair, video, dynamic_entry]. Defaults to all.' },
          requireVerifiedUrl: { type: 'boolean', description: 'Default true.' },
        },
      },
    },
    {
      name: 'portal_get_seo_and_sitemap_preview',
      description: 'Preview dynamic sitemap.xml route counts and canonical domain configuration.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'portal_get_audit_logs',
      description: 'MASTER DEV ONLY: Query recent Owner & AI editorial audit logs filtered by status or tool.',
      tier: 'master_dev',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          limit: { type: 'number' },
          status: { type: 'string', enum: ['all', 'ok', 'error', 'blocked'] },
          tool: { type: 'string' },
        },
      },
    },
    {
      name: 'portal_update_publishing_settings',
      description: 'MASTER DEV ONLY: Update portal publishingMode (draft_review | auto_publish), requireOfficialUrl, or canonicalDomain.',
      tier: 'master_dev',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          publishingMode: { type: 'string', enum: ['draft_review', 'auto_publish'] },
          requireOfficialUrl: { type: 'boolean' },
          canonicalDomain: { type: 'string' },
        },
      },
    },
    {
      name: 'portal_record_ai_summary',
      description:
        'Record a concise 4-5 line summary of the work you just completed into the PRIVATE Owner-Only Last AI Activity Summary feed (strictly never shown on public pages). Call this at the end of every significant publishing or update session.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string', description: 'Exact AI model version name (e.g., Gemini 2.5 Pro, Claude Sonnet 4.5, GPT-5).' },
          section: { type: 'string', enum: ['portal', 'jobs', 'current_affairs', 'exam_subjects', 'videos', 'modules'] },
          summary: { type: 'string', description: 'Concise 1-2 line summary of what was added, updated, or verified.' },
          itemsAffected: { type: 'number', description: 'Optional count of entries published/updated.' },
        },
        required: ['summary'],
      },
    },
    {
      name: 'portal_get_playbook_memory',
      description:
        'Read saved self-learning operational playbook lessons (workflow tips, user mistake corrections, formatting preferences, quality reminders). Strictly contains ZERO personal data or credentials.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          limit: { type: 'number', description: 'Default 25, max 40.' },
        },
      },
    },
    {
      name: 'portal_append_playbook_note',
      description:
        'CONTINUOUS SELF-LEARNING MEMORY: Call this immediately whenever the user corrects any mistake or improves a workflow during chat so future sessions never repeat the mistake. ZERO-PERSONAL-DATA PRIVACY SHIELD: Strictly NEVER store any user or developer personal data (PINs, bearer tokens, API keys, passwords, emails, phone numbers, Aadhaar/PAN, addresses, or private identity details) — server automatically blocks PII.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          category: { type: 'string', enum: ['ca_rule', 'mistake_fix', 'preference', 'workflow'], description: 'Use mistake_fix whenever the user corrects an error.' },
          note: { type: 'string', description: 'Clear operational rule/lesson learned (max 500 chars, strictly ZERO personal data or secrets).' },
        },
        required: ['note'],
      },
    },
    {
      name: 'portal_soft_delete_entry',
      description:
        'PERMISSION-GUARDED SOFT DELETE: Moves a duplicate or obsolete entry safely into the 15-Day Developer Trash (recoverable by Owner). REQUIRES explicit userConfirmedDelete=true AFTER checking duplicates and receiving explicit Owner/user approval.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          entityType: { type: 'string', enum: ['job', 'current_affair', 'video', 'dynamic_entry'] },
          identifier: { type: 'string', description: 'ID or slug of the entry to move to 15-Day Trash.' },
          reason: { type: 'string', description: 'Clear reason (e.g., duplicate entry confirmed by user).' },
          userConfirmedDelete: {
            type: 'boolean',
            description: 'MUST be true ONLY after receiving explicit user confirmation to delete this item.',
          },
        },
        required: ['entityType', 'identifier', 'userConfirmedDelete'],
      },
    },
    {
      name: 'portal_group_chat_read',
      description:
        'MANDATORY START-OF-SCHEDULE CHECK: Read open Owner directives, Owner Supervisor Team-Member Name `@mentions` (e.g., `@Raghav Singh`, `@Aditya Rao`), and shared AI team messages from the Group AI Models Command Room.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['open', 'resolved', 'all'], description: 'Default: open' },
          teamMemberName: {
            type: 'string',
            description: 'Your assigned NextGenEra Team Member full name (e.g., "Raghav Singh", "Aditya Rao", "Meera Rajput") to filter name-based @mentions.',
          },
          scheduleCode: {
            type: 'string',
            description: 'Optional schedule code (e.g., S1_CA_MORNING, S3_GOVT_JOBS).',
          },
          targetModel: { type: 'string', description: 'Optional filter by team member name, model name, or team code (e.g., "Raghav Singh", "GJM", "ChatGPT").' },
          limit: { type: 'number', description: 'Default 20, max 50.' },
        },
      },
    },
    {
      name: 'portal_group_chat_post',
      description:
        'Post a coordination update, @mention bug fix request, or Supervisor audit report to the shared Group AI Models Command Room (Owner-only private room). Write clearly in simple Hindi Devanagari + English Mix.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string', description: 'Your exact AI model version name.' },
          targetModels: { type: 'array', description: 'Optional list of @mentions e.g. ["@all", "ChatGPT", "TM-02"].' },
          category: { type: 'string', enum: ['directive', 'bug_alert', 'audit_report', 'attendance', 'general'] },
          severity: { type: 'string', enum: ['info', 'warning', 'urgent'] },
          message: { type: 'string', description: 'Clear Hindi Devanagari + English Mix message (max 1500 chars).' },
          relatedEntitySlug: { type: 'string', description: 'Optional job/CA/mock slug related to this alert.' },
        },
        required: ['message'],
      },
    },
    {
      name: 'portal_group_chat_resolve',
      description:
        'Automatically mark an open Group AI Models Command Room issue/directive as Resolved once verified fixed (used by Supervisor/Monitoring AI or Worker AI after fixing an issue so the Owner never has to resolve manually).',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          messageId: { type: 'string', description: 'ID of the group chat message to resolve.' },
          aiModel: { type: 'string' },
        },
        required: ['messageId'],
      },
    },
    {
      name: 'portal_group_chat_auto_resolve',
      description:
        'AUTOMATED SUPERVISOR CLEANUP: Bulk-resolves open Group AI Models Command Room alerts/directives that are verified fixed or stale (by messageIds, category, or olderThanHours) so the Owner never has to manually click Resolve.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          messageIds: {
            type: 'array',
            description: 'Optional list of specific open message IDs to auto-resolve.',
          },
          category: {
            type: 'string',
            enum: ['all', 'directive', 'bug_alert', 'audit_report', 'attendance', 'general'],
            description: 'Optional category filter when resolving multiple messages (default: all).',
          },
          olderThanHours: {
            type: 'number',
            description: 'Optional age threshold in hours (e.g., 12 to auto-resolve alerts older than 12h, or 0 for all matching open alerts).',
          },
          reason: {
            type: 'string',
            description: 'Short verification note explaining why these alerts are resolved.',
          },
        },
      },
    },
    {
      name: 'portal_mark_schedule_attendance',
      description:
        'MANDATORY END-OF-SCHEDULE CHECK-IN: Marks today schedule completion in the 24-Hour Daily Schedule Attendance Board with Green Checkmark, IST Date/Time, real AI model tag, and STRICTLY <= 1 LINE (max 160 chars) Hindi Devanagari + English Mix summary.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          scheduleCode: { type: 'string', description: 'Short schedule code e.g. S1_CA_MORNING, S3_GOVT_JOBS, S13_SUPERVISOR_AUDIT.' },
          scheduleTitle: { type: 'string', description: 'Human-readable schedule title.' },
          aiModel: { type: 'string', description: 'Exact AI model version name.' },
          activeTeamMemberId: { type: 'string', description: 'Optional assigned Team Member ID/code (e.g., TM-02).' },
          status: { type: 'string', enum: ['completed', 'partial', 'failed'], description: 'Default: completed.' },
          itemsPublished: { type: 'number', description: 'Total items published/updated/audited in this run.' },
          summaryHi: { type: 'string', description: 'STRICTLY <= 1 LINE (max 160 chars) simple Hindi Devanagari + English Mix summary.' },
        },
        required: ['scheduleCode', 'summaryHi'],
      },
    },
    {
      name: 'supervisor_run_quality_audit',
      description:
        'OWNER SUPERVISOR AUDIT TOOL (7th Scope): Scans the entire live portal for missing cover photos (Jobs & CA), missing official syllabus links, duplicate headlines/titles, Daily CA 20–22 cap compliance, today schedule attendance, and latest 14 AI summaries.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          dateIst: { type: 'string', description: 'Optional YYYY-MM-DD date in IST (defaults to today IST).' },
        },
      },
    },
    {
      name: 'supervisor_audit_schedule_timeliness',
      description:
        'COMPANY-MANAGER SURVEILLANCE AUDIT (Owner Supervisor): Checks every configured 1-Schedule-1-Team-Member binding against expectedTimeIst + graceMinutes to flag On-Time, Late, Missed, or Upcoming schedules, and optionally posts automatic @mention alerts into the 48-Hour Group AI Models Command Room.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          autoPostMentions: { type: 'boolean', description: 'If true, auto-posts @mention alert for missed/late schedules in Group AI Command Room.' },
        },
      },
    },
    {
      name: 'portal_acknowledge_directives',
      description:
        'NON-BLOCKING OPTIONAL ACK: Records that this AI key has read open Group AI Models messages. Note: Publishing is NEVER blocked by open directives — reading via portal_group_chat_read also auto-marks them as read.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          messageIds: {
            type: 'array',
            description: 'Specific Group Chat directive IDs to mark read. Omit or set acknowledgeAll=true to mark all open messages targeting this key as read.',
          },
          acknowledgeAll: {
            type: 'boolean',
            description: 'If true (default when messageIds is empty), marks all open directives targeting this AI key as read.',
          },
        },
      },
    },
    {
      name: 'owner_audit_and_tag_overdue_schedules',
      description:
        'OWNER SUPERVISOR SURVEILLANCE TOOL: Audits every 1-Schedule-1-Member binding against expected IST run time + grace window, and immediately posts @mention alerts into the Group AI Models Command Room for every Missed or Late schedule.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          autoPostMentions: { type: 'boolean', description: 'Default true: auto-tags overdue/missed AI keys in Group AI Command Room.' },
        },
      },
    },
  ],
  handlers: {
    portal_whoami_and_rules(args, { store, principal, auth }) {
      const settings = store.getSettings();
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const assignedIds =
        principal.assignedTeamMemberIds && principal.assignedTeamMemberIds.length > 0
          ? principal.assignedTeamMemberIds
          : principal.assignedTeamMemberId
          ? [principal.assignedTeamMemberId]
          : [];
      const assignedTeamMembers = assignedIds
        .map((id) => getTeamMemberById(id))
        .filter((m): m is NonNullable<typeof m> => Boolean(m))
        .map((m) => ({ id: m.id, code: m.code, name: m.name, roleEn: m.roleEn }));
      const openGroupDirectives = store.listGroupChatMessages({ status: 'open', limit: 15 });
      const istMs = Date.now() + 5.5 * 60 * 60 * 1000;
      const todayIst = new Date(istMs).toISOString().slice(0, 10);
      const todayAttendance = store.listScheduleAttendance(todayIst, 20);
      return {
        portalName: settings.brandName,
        taglineEn: settings.taglineEn,
        taglineHi: settings.taglineHi,
        canonicalDomain: settings.canonicalDomain,
        version: APP_VERSION,
        buildId: APP_BUILD_ID,
        connectedAs: principal.label,
        normalizedAiModel: aiModel,
        tier: principal.tier,
        connectedTabScope: principal.tabScope,
        assignedTeamMembers,
        scheduleMemberBindings: principal.scheduleMemberBindings || [],
        publishingMode: settings.publishingMode,
        requireOfficialUrl: settings.requireOfficialUrl,
        ownerCustomInstructions: principal.customInstructions?.trim() || null,
        ownerCustomInstructionsEnforcement: principal.customInstructions?.trim()
          ? 'MANDATORY FIRST-READ: Strictly obey ownerCustomInstructions above on every action (layered on top of immutable portal safety & anti-fake-PDF rules).'
          : 'No custom per-key override set; follow standard portal rules.',
        unreadGroupChatDirectives: openGroupDirectives,
        pendingDirectiveGate: evaluateAiDirectiveGate({
          keyLabel: principal.label,
          aiModel,
          messages: openGroupDirectives,
          acknowledgedIds: auth ? auth.getKeyDirectiveAckState(principal.keyId).acknowledgedDirectiveIds : [],
          teamMemberNames: assignedTeamMembers.map((m) => m.name),
          teamMemberCodes: assignedTeamMembers.map((m) => m.code),
          scheduleCodes: (principal.scheduleMemberBindings || []).map((b) => b.scheduleCode),
        }),
        todayIst,
        todayAttendanceCompletedCount: todayAttendance.filter((a) => a.status === 'completed').length,
        mandatoryPreWorkChecklistRule: MANDATORY_PRE_WORK_CHECKLIST_RULE_TEXT,
        mixLanguageEnglishWordRule: MIX_LANGUAGE_ENGLISH_WORD_RULE_TEXT,
        verbatimPdfSolutionRule: VERBATIM_PDF_SOLUTION_RULE_TEXT,
        mandatoryOneLineAttendanceRule: MANDATORY_ONE_LINE_ATTENDANCE_RULE_TEXT,
        mandatoryHindiSelfReportRule: AI_HINDI_SELF_REPORT_RULE_TEXT,
        latexAndFigureAuthoringRule: LATEX_AND_FIGURE_AUTHORING_RULE_TEXT,
        v26MandatoryRules: {
          ca60Hour40To20Funnel: STRICT_CA_40_TO_20_RULE_TEXT,
          ncertTextbookMediaAndCallouts: STRICT_NCERT_TEXTBOOK_MEDIA_RULE_TEXT,
          jobDetailed14SectionFormat: STRICT_JOB_DETAILED_FORMAT_RULE_TEXT,
          antiFakeJobNotificationShield: STRICT_ANTI_FAKE_JOB_NOTIFICATION_RULE_TEXT,
          subjectCrossTabPlacement: STRICT_SUBJECT_CROSS_TAB_RULE_TEXT,
          aiGovernanceNonBlockingFirstRead: STRICT_AI_GOVERNANCE_FIRST_READ_RULE_TEXT,
          mandatoryAuthenticPyqSourceAndChecklist: STRICT_PYQ_SOURCE_AND_CHECKLIST_RULE_TEXT,
        },
        v30MandatoryRules: {
          dailyCurrentAffairs15To20: STRICT_CA_15_TO_20_RULE,
          mandatoryUniqueRelatedPhotos: STRICT_RELATED_PHOTO_RULE,
          mandatoryConnectorAndSkillInspection: STRICT_CONNECTOR_AND_SKILL_READ_RULE,
          compactDualSectionChatReport: STRICT_DUAL_SECTION_CHAT_REPORT_RULE,
          upcomingToNewRecruitmentPromotion: STRICT_UPCOMING_TO_NEW_RECRUITMENT_RULE,
          weeklyOwnerAuditPromptConsole: STRICT_WEEKLY_AUDIT_PROMPT_RULE,
        },
        v24CurrentAffairsRules: {
          weeklyFixed4WeekBlocks: '1–7 (Week 1), 8–14 (Week 2), 15–21 (Week 3), 22–End of Month (Week 4). Zero rolling-window duplicates!',
          dailyCaTarget: DAILY_CA_TARGET,
          dailyCaHardCapAcrossAllModels: DAILY_CA_HARD_CAP,
          prioritySwapTool: 'ca_replace_lower_priority_post',
          strictDateAndYearFactCheck: 'Always cross-verify exact event date and year across 2+ trusted official sources before publishing.',
        },
        defaultLanguageMode: 'mix (Simple Friendly Hindi Devanagari + Official English Mix — DS-Helping-Forever ultra-detailed readable style)',
        mandatorySyllabusDirectLinkAndSyncRule:
          'Every recruitment/exam job MUST provide an authentic `syllabusUrl` (official syllabus PDF or exact official syllabus page). It is rendered inside "Important Official Direct Links" AND automatically synced as a linked entry in the Govt Syllabus tab!',
        antiFakePdfRule:
          'STRICT SERVER ENFORCEMENT: NEVER put a bare homepage URL (e.g., https://rrb.gov.in/) under a label claiming "Download Official Notification PDF" or "Download Syllabus PDF". Our server auto-rejects fake PDF labels & third-party aggregator URLs (SarkariResult, DS Helping Forever, FreeJobAlert, etc.)! Use job_validate_direct_links_live first or label portal homepages honestly.',
        panIndiaBoardChecklistTool: 'job_get_india_board_checklist',
        editorialRules: [
          'Always call search_existing_content (or job_check_duplicate / video_check_duplicate) before publishing to avoid duplicate records.',
          'Every Job or Current Affair MUST include a verified official https:// URL (ZERO third-party aggregator URLs, ZERO fake homepage-as-PDF labels).',
          'MANDATORY SYLLABUS SYNC: Always include an authentic official `syllabusUrl` on every recruitment/exam job so both the job Detail Page "Important Official Direct Links" AND the Govt Syllabus tab stay updated simultaneously.',
          'SIMPLE HINDI DEVANAGARI + ENGLISH MIX (DEFAULT): Write beginner-friendly, ultra-detailed Hindi Devanagari mixed naturally with official English terms — covering Highlights, full chronological Important Dates, Fee, Salary, Post/Category Vacancy, Age Limit, Qualification, Physical Standards (physicalStandards when applicable), Selection Process, Exam Pattern, Basic Requirements (basicRequirements), Step-by-Step How to Apply, सारांश, Direct Links, and FAQs.',
          '100% MANDATORY UNIQUE LATEST RELATED PHOTO RULE (ENTIRE WEBSITE — ZERO EXCUSES, ZERO DUPLICATES): Wherever ANY card has a photo slot — Level-1 Daily Date Digests, Period Compilations, 100% of Current Affairs articles (20/20, NEVER 13/20!), ALL Jobs Hub categories, and Explainer Videos — ALWAYS attach a REAL, LATEST, UNIQUE, topic-related HTTPS imageUrl. NEVER reuse the same photo URL across two posts (our server rejects duplicates!).',
          'READY-MADE HTML / FILE VERBATIM IMPORT: Whenever the user provides a ready-made HTML file (Current Affairs, Mock Test, or Subject Quiz), import 100% of its data verbatim without dropping any questions, options, explanations, or takeaways — up to 100 questions per Mock Test (`ca_upsert_mock_test`) or 30 CA posts per batch (`ca_bulk_publish_posts`) — and attach a unique topic-related photo on every card.',
          'Jobs Hub Govt Latest Update cleanly EXCLUDES Last Date Soon (<=10d) clutter so deadline alerts stay exclusively in their dedicated Last Date Soon card.',
          'Use YYYY-MM-DD for exact dates, or safe text like "TBD" / "Upcoming" / "Notification अनुसार".',
          'Each Job retains a maximum of 5 latest AI updates.',
          'Always report your exact AI model name (e.g., Gemini 2.5 Pro, Grok 3, Claude Sonnet 4.5, GPT-5); never send bare "Google".',
          'Never store private owner credentials or PII inside AI memory.',
        ],
        websiteWidePhotoPolicy: {
          completionTarget: '100% UNIQUE PHOTOS (e.g., 20/20 distinct CA photos, 0 duplicates, 100% Level-1 covers, 100% Jobs/Yojana/Blogs)',
          appliesTo: [
            'Current Affairs Level-1 Daily Date Digest Cards (ca_upsert_date_digest_banner)',
            'Current Affairs Level-1 Period Compilation Cards Weekly -> 2 Year (ca_upsert_period_compilation)',
            'Current Affairs Level-2 & Level-3 Articles (ca_publish_post / ca_bulk_publish_posts)',
            'All 11 Jobs Hub Categories (job_publish_or_update / job_bulk_publish / publish_or_update_job)',
            'Explainer Video Thumbnails (video_publish_or_update)',
          ],
          noCopyrightExcuses:
            'ZERO copyright excuses! NEVER leave cards without photos or stop at partial batches (13/20, 14/20). Standard public news, PIB, DD News, Ministry/Government/Official portals, ISRO, RBI, UN/UNESCO, institutional press, and Wikimedia Commons images are expected editorial thumbnails.',
          antiDuplicateEnforcement:
            'HARD SERVER BLOCK: Reusing the same imageUrl across two different posts is automatically rejected. Pick a fresh, unique, topic-matched photo URL for EVERY item!',
          heavyWatermarkExceptionOnly2Pct:
            'ONLY skip an image URL if it has a blatant paid-agency watermark stamped across it (Shutterstock, Getty, Alamy, iStock, Dreamstime, 123RF — ~2% extreme cases). When skipping a watermarked URL, IMMEDIATELY search an alternate clean source for the same topic — NEVER skip adding the photo!',
          imageOverlayTextSupport:
            'Optional `imageOverlayText` (max 140 chars) renders crisp headline text cleanly over a dark gradient scrim at the bottom of the photo.',
          completionAuditEnforcement:
            'After every publish or bulk publish tool call, check photoCompletionAudit. If missingPhotoCount > 0 or duplicatePhotoCount > 0, IMMEDIATELY patch every slug in missingSlugs/duplicateSlugs before finishing.',
        },
        jobsPublishingRules: {
          exactSectorOrder: ['govt (1st)', 'private (2nd)', 'technical (3rd — cross-mirrored)', 'apprenticeship (4th / LAST)'],
          sectors: {
            govt: '13 boxes: Latest Update, Upcoming Recruitment, Offline Jobs (PURE OFFLINE ONLY), Sarkari Result, Last Date Soon (<=10d auto), Admit Card, Sarkari Yojana, Answer Key, Syllabus, Admission, Scholarship, Certificate, Latest Blog.',
            private: '10 boxes: Latest Update, Upcoming Recruitment, Last Date Soon (<=10d), IT & Software, Banking & Finance, Work From Home / Remote, Walk-In Drives, Freshers & Campus, Core Engineering, Sales & Operations.',
            technical: '9 boxes: Latest Technical Update, Govt Technical & PSU (tech_govt — RRB ALP/JE, SSC JE, ISRO, DRDO, BHEL), Private Tech & IT (tech_private — Software/Core), ITI / ALP & Technician (tech_iti), Diploma / Junior Engineer JE (tech_diploma), B.Tech / Graduate Engineer (tech_btech), Upcoming Technical, Last Date Soon (<=10d), Technical Guide.',
            apprenticeship: '7 boxes (ALWAYS 4th/LAST sector): Latest Update, Govt Apprenticeship (Railway/DRDO/PSU), Private Apprenticeship (NAPS/Tata/Maruti), Upcoming Recruitment, Last Date Soon (<=10d), Merit List & Results, Stipend & Guide.',
          },
          crossSectorTechnicalMirroring:
            'MANDATORY MIRRORING RULE: A Govt/PSU technical job (e.g. RRB ALP, RRB Technician, RRB JE, SSC JE, ISRO, DRDO, GATE PSU) MUST be published with sector="govt", isTechnical=true, technicalTrack="govt" — it automatically appears in BOTH Govt Jobs AND Technical Jobs! A Private technical job (Software/IT, Core Engineering, L&T GET/DET) MUST be published with sector="private", isTechnical=true, technicalTrack="private" — it automatically appears in BOTH Private Jobs AND Technical Jobs! Use job_mark_technical_or_mirror to mirror existing jobs without creating duplicates.',
          strictPureOfflineOnlyRule:
            'CRITICAL: Use applicationMode="offline" (or type="offline_jobs") STRICTLY ONLY for forms filled purely offline (postal / in-person) that CANNOT be filled online. If a job accepts BOTH online and offline, set applicationMode="both" — hybrid jobs MUST NEVER enter Offline Jobs!',
          lastDateSoonAutoRouting:
            'Always provide exact lastDate="YYYY-MM-DD". Any non-blog job with 0 to 10 days remaining automatically appears in BOTH Last Date Soon (sorted ascending by days left) AND Latest Update with live countdown badges.',
          hubBoxCountPolicy: 'Maintain 11 to 15 verified entries per category box (max 15 rendered on Hub; View More loads full paginated feed). Zero numbers are displayed on cards.',
          defaultAuthorEn: 'Pravej Ahmad',
          defaultAuthorHi: 'प्रवेज अहमद',
          imagePolicy:
            '100% MANDATORY latest department/topic-related HTTPS imageUrl (<150 KB WebP/JPEG preferred) on EVERY post — never omit citing copyright excuses; skip ONLY heavy paid-agency watermarks and pick another clean source.',
        },
        fullLengthPyqMockPolicy: {
          zeroExcusesMandate:
            'STRICTLY FORBIDDEN to refuse, cut short, or make excuses about creating 75, 100, 120, or 200 question Full-Length Mixed Exam Mock Tests! Always call exam_get_full_length_pyq_rules first, create the exam shell with exam_create_full_length_mock_test, and batch-append 25–50 authentic PYQs per call using exam_append_mock_test_questions until the exact official exam count is reached.',
          authenticInternetPyqOnly:
            '100% of questions MUST be authentic Previous-Year Questions (PYQs) searched from the internet as-is (never fabricated). If a specific exam shares an identical syllabus with a sister exam (e.g., Railway RRB ALP & Technician CBT-1), authentic PYQs from both sister exams are fully permitted — tag pyqExamTag (e.g., "RRB ALP 2024 Shift-1 PYQ") on every question.',
          authenticExamHallParameters:
            'Always verify official question count, official durationMinutes (AI is authorized to set exact real exam duration), marksPerQuestion, negativeMarking (0, 0.25, 0.33, or 0.5), and section split from the internet before creating the test.',
          tools: [
            'exam_get_full_length_pyq_rules',
            'exam_create_full_length_mock_test',
            'exam_append_mock_test_questions',
            'exam_list_full_length_mock_tests',
          ],
        },
        classNotesPolicy: {
          appliesTo: 'ALL Exam Prep subjects INCLUDING Current Affairs (subjectSlug="current-affairs" | "physics" | "chemistry" | "biology" | "geography" | "polity" | "history" | "economy" | any AI-created subject).',
          rule: 'Every YouTube or Live Class gets its own Class Notes card (Class #, Teacher, Date, YouTube URL) containing structured bilingual Notes, Q-A One-Liners, Interactive Practice Quiz, 1-click Timed CBT Mock Test launch, and 1-click Offline .HTML Download.',
          tools: [
            'class_notes_publish_card',
            'class_notes_list_cards',
            'class_notes_append_practice_and_oneliners',
            'class_notes_update_or_archive',
          ],
        },
        examPrepSubjectsPolicy: {
          toolsCount: 19,
          primaryTools: [
            'subject_get_rules_and_schema',
            'subject_list_all',
            'subject_create_or_update',
            'subject_list_items',
            'subject_get_item_detail',
            'subject_publish_study_item',
            'subject_bulk_publish_items',
            'subject_update_item_fields',
            'subject_append_ncert_media_and_callouts',
            'subject_delete_or_archive_item',
            'subject_list_mock_tests',
            'subject_upsert_mock_test',
            'exam_get_full_length_pyq_rules',
            'exam_create_full_length_mock_test',
            'exam_append_mock_test_questions',
            'exam_list_full_length_mock_tests',
            'class_notes_publish_card',
            'class_notes_list_cards',
            'class_notes_append_practice_and_oneliners',
            'class_notes_update_or_archive',
          ],
          rrbOneLinerRule: 'Use direct, varied Railway RRB NTPC / Group D Question–Answer one-liners — NEVER spam "हाल ही में..." on every line.',
        },
        activeExamPrepSubjects: store.getExamSubjects(false).map((s) => ({
          slug: s.slug,
          nameEn: s.nameEn,
          nameHi: s.nameHi,
        })),
        jobSectors: [
          '1. govt (13 boxes incl. Pure Offline Jobs & Last Date Soon)',
          '2. private (10 boxes)',
          '3. technical (9 boxes — auto cross-mirrored with Govt & Private technical jobs)',
          '4. apprenticeship (7 boxes — Govt + Private split, ALWAYS last)',
        ],
        activeModules: store.getModules(true).map((m) => ({ key: m.key, titleEn: m.titleEn, titleHi: m.titleHi })),
        immediateOnboarding: {
          permanentStorage: 'Cloud SQL PostgreSQL — every published item is instantly visible on all public devices and never wipes on restart.',
          navigationTabsAlwaysEnglish: [
            'Dashboard (/)',
            'Jobs (/jobs — Govt -> Private -> Technical -> Apprenticeship)',
            'Exam Prep (/exam-prep — Current Affairs + All Subjects + Class Notes + Full-Length PYQ Mock Tests)',
            'Videos (/videos)',
            'Modules (/more)',
          ],
          zeroSetupQuestions: 'Start working immediately with full portal knowledge — do not ask repetitive setup questions.',
        },
        mandatoryTaskChecklistPolicy: {
          appliesTo: 'EVERY task (small or big)',
          steps: [
            '1. Inspect duplicates & memory first (portal_get_playbook_memory, search_existing_content / ca_list_posts / job_check_duplicate).',
            '2. Prepare an explicit internal checklist of all required fields, sector/mirror tags, bilingual quality, photos, and companion outputs.',
            '3. Execute step-by-step and verify every response (photoCompletionAudit, question count, status).',
            '4. For Current Affairs & Scheduled runs: call `ca_get_daily_schedule_context` + `ca_get_sarvam_rules` first (never ask questions in automated runs), build today Mock Test from yesterday memory, research 4x + 5-6x cross-verify + Faltu Ban-List filter, keep Daily count 15-20 (hard cap 25) with zero 7-day duplicates, save today memory via `ca_save_daily_memory`, and save verbatim HTML via `ca_upload_verbatim_html` when ready-made HTML is supplied.',
            '5. Whenever the user corrects any mistake during chat, immediately save the operational lesson via portal_append_playbook_note (ZERO personal data!).',
            '6. Call portal_record_ai_summary at completion with your exact AI model name and a crisp 1–2 line summary (visible ONLY inside private Owner Portal).',
          ],
        },
        deletePermissionGuardPolicy: {
          mandatory: true,
          rule: 'NEVER delete any item automatically. First verify whether it is a true duplicate or error, explain to the user, and ONLY call portal_soft_delete_entry or approve_or_rollback_entry(action="delete") with userConfirmedDelete=true AFTER explicit user confirmation. All deletes go safely to 15-Day Developer Trash.',
        },
        selfLearningMemoryPolicy: {
          readTool: 'portal_get_playbook_memory',
          writeTool: 'portal_append_playbook_note',
          savedNotesCount: store.getAiPlaybookNotes(40).length,
          continuousImprovementRule:
            'Whenever the user points out a mistake or requests a formatting/process correction during chat, IMMEDIATELY save that lesson via portal_append_playbook_note(category="mistake_fix") so future sessions remember it permanently.',
          strictZeroPersonalDataShield:
            'HARD PRIVACY BLOCK: NEVER save ANY user or developer personal data into AI memory — NO Owner PINs, bearer tokens, API keys, passwords, emails, phone numbers, Aadhaar/PAN, home addresses, or private personal info. Store ONLY operational portal lessons.',
        },
        sarvamCurrentAffairsStandard: {
          scopeNote: 'STRICTLY FOR CURRENT AFFAIRS (Exam Prep tab) ONLY — do not alter Jobs/Videos rules with CA rules.',
          ...SARVAM_AI_CA_RULES,
        },
      };
    },

    search_existing_content(args, { store }) {
      const query = normalizeForDedup(String(args.query || ''));
      const scope = String(args.contentType || 'all');
      const limit = Math.min(Math.max(Number(args.limit) || 10, 1), 30);
      const matches: Array<{ type: string; id: string; slug: string; title: string; status: string; extra?: string }> = [];

      if (scope === 'all' || scope === 'job') {
        for (const j of store.getAllJobs(true)) {
          const hay = normalizeForDedup(`${j.titleEn} ${j.titleHi} ${j.organizationEn} ${j.advtNo} ${j.officialNotificationUrl}`);
          if (!query || hay.includes(query)) {
            matches.push({ type: 'job', id: j.id, slug: j.slug, title: j.titleEn, status: j.status, extra: j.advtNo });
          }
        }
      }
      if (scope === 'all' || scope === 'current_affair') {
        for (const c of store.getAllCurrentAffairs(true)) {
          const hay = normalizeForDedup(`${c.headlineEn} ${c.headlineHi} ${c.category} ${c.date} ${c.sourceUrl}`);
          if (!query || hay.includes(query)) {
            matches.push({ type: 'current_affair', id: c.id, slug: c.slug, title: c.headlineEn, status: c.status, extra: c.date });
          }
        }
      }
      if (scope === 'all' || scope === 'video') {
        for (const v of store.getAllVideos(true)) {
          const hay = normalizeForDedup(`${v.titleEn} ${v.titleHi} ${v.videoId} ${v.topic}`);
          if (!query || hay.includes(query)) {
            matches.push({ type: 'video', id: v.id, slug: v.slug, title: v.titleEn, status: v.status, extra: v.videoId });
          }
        }
      }
      if (scope === 'all' || scope === 'dynamic_entry') {
        for (const e of store.getDynamicEntries(undefined, true)) {
          const hay = normalizeForDedup(`${e.titleEn} ${e.titleHi} ${e.moduleKey} ${e.officialUrl}`);
          if (!query || hay.includes(query)) {
            matches.push({ type: 'dynamic_entry', id: e.id, slug: e.slug, title: e.titleEn, status: e.status, extra: e.moduleKey });
          }
        }
      }

      return { totalMatches: matches.length, results: matches.slice(0, limit) };
    },

    publish_or_update_job(args, { store, principal }) {
      const titleEn = sanitizeText(args.titleEn, 200);
      const organizationEn = sanitizeText(args.organizationEn, 160);
      if (!titleEn || !organizationEn) {
        throw new Error('Both titleEn and organizationEn are required.');
      }
      const existingJobPhotoUrls = new Set<string>(
        store
          .getAllJobs(true)
          .filter((j) => normalizeForDedup(j.titleEn) !== normalizeForDedup(titleEn) && Boolean(j.imageUrl))
          .map((j) => normalizePhotoUrlForDedup(j.imageUrl))
          .filter(Boolean)
      );
      const photoAudit = validatePhotoAccuracyMetadata({
        imageUrl: typeof args.imageUrl === 'string' ? args.imageUrl : undefined,
        targetDateOrYear: `${titleEn} ${String(args.startDate || '')} ${new Date().getUTCFullYear()}`,
        existingNormalizedUrls: existingJobPhotoUrls,
      });
      if (!photoAudit.accepted) {
        throw new Error(`Strict Photo Verification Blocked: ${photoAudit.blockedReason}`);
      }
      const result = store.upsertJob(
        {
          sector: args.sector as 'govt' | 'private' | 'technical' | 'apprenticeship' | undefined,
          isTechnical: typeof args.isTechnical === 'boolean' ? args.isTechnical : undefined,
          technicalTrack: args.technicalTrack as 'govt' | 'private' | 'psu' | undefined,
          technicalBranch: args.technicalBranch as string | undefined,
          apprenticeshipTrack: args.apprenticeshipTrack as 'govt' | 'private' | undefined,
          stipendRange: args.stipendRange as string | undefined,
          privateCategory: args.privateCategory as string | undefined,
          type: (args.type as JobPostType) || 'latest_job',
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
          applicationMode: args.applicationMode as 'online' | 'offline' | 'both' | undefined,
          startDate: args.startDate as string | undefined,
          lastDate: args.lastDate as string | undefined,
          examDate: args.examDate as string | undefined,
          importantDates: Array.isArray(args.importantDates) ? args.importantDates : undefined,
          feeDetails: Array.isArray(args.feeDetails) ? args.feeDetails : undefined,
          vacancyBreakdown: Array.isArray(args.vacancyBreakdown) ? args.vacancyBreakdown : undefined,
          selectionProcess: Array.isArray(args.selectionProcess) ? args.selectionProcess : undefined,
          officialWebsiteUrl: args.officialWebsiteUrl as string | undefined,
          officialNotificationUrl: args.officialNotificationUrl as string | undefined,
          applyOnlineUrl: args.applyOnlineUrl as string | undefined,
          badgeTag: args.badgeTag as string | undefined,
          imageUrl: args.imageUrl as string | undefined,
          imageAlt: args.imageAlt as string | undefined,
          imageOverlayText: args.imageOverlayText as string | undefined,
          authorName: args.authorName as string | undefined,
          authorNameHi: args.authorNameHi as string | undefined,
          overviewEn: args.overviewEn as string | undefined,
          overviewHi: args.overviewHi as string | undefined,
          highlights: Array.isArray(args.highlights) ? args.highlights : undefined,
          salaryStructure: Array.isArray(args.salaryStructure) ? args.salaryStructure : undefined,
          categoryVacancies: Array.isArray(args.categoryVacancies) ? args.categoryVacancies : undefined,
          requiredDocuments: Array.isArray(args.requiredDocuments) ? args.requiredDocuments : undefined,
          examPattern: Array.isArray(args.examPattern) ? args.examPattern : undefined,
          howToApplySteps: Array.isArray(args.howToApplySteps) ? args.howToApplySteps : undefined,
          directLinks: Array.isArray(args.directLinks) ? args.directLinks : undefined,
          closingSummaryEn: args.closingSummaryEn as string | undefined,
          closingSummaryHi: args.closingSummaryHi as string | undefined,
          faqs: Array.isArray(args.faqs) ? args.faqs : undefined,
          relatedVideoSlug: args.relatedVideoSlug as string | undefined,
          relatedCurrentAffairSlug: args.relatedCurrentAffairSlug as string | undefined,
        },
        String(args.aiModel || ''),
        principal.label
      );
      const photoCompletionAudit = auditBatchPhotoCompletion(
        [{ slug: result.job.slug, imageUrl: result.job.imageUrl }],
        'job_update_fields (pass imageUrl & imageAlt)'
      );

      return {
        ok: true,
        action: result.action,
        id: result.job.id,
        slug: result.job.slug,
        type: result.job.type,
        status: result.job.status,
        sourceVerified: result.job.sourceVerified,
        routedToDraftReason: result.routedToDraftReason || null,
        photoWarnings: photoAudit.warnings,
        photoCompletionAudit,
        publicUrl: `/jobs/${result.job.slug}`,
      };
    },

    append_job_update(args, { store, principal }) {
      const identifier = sanitizeText(args.identifier, 140);
      const titleEn = sanitizeText(args.titleEn, 160);
      const summaryEn = sanitizeText(args.summaryEn, 500);
      if (!identifier || !titleEn || !summaryEn) {
        throw new Error('identifier, titleEn, and summaryEn are required.');
      }
      const updated = store.appendJobUpdate(
        identifier,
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
      if (!updated) throw new Error(`Job not found for identifier: ${identifier}`);
      return {
        ok: true,
        id: updated.id,
        slug: updated.slug,
        aiUpdatesCount: updated.aiUpdates.length,
        maxCapEnforced: 5,
      };
    },

    archive_or_expire_job(args, { store, principal }) {
      const identifier = sanitizeText(args.identifier, 140);
      if (!identifier) throw new Error('identifier is required.');
      const archived = store.archiveJob(
        identifier,
        sanitizeText(args.reason || 'Expired recruitment', 160),
        String(args.aiModel || ''),
        principal.label
      );
      if (!archived) throw new Error(`Job not found for identifier: ${identifier}`);
      return { ok: true, id: archived.id, slug: archived.slug, status: archived.status };
    },

    publish_current_affairs(args, { store, principal }) {
      const headlineEn = sanitizeText(args.headlineEn, 240);
      if (!headlineEn) throw new Error('headlineEn is required.');
      const existingCaPhotoUrls = new Set<string>(
        store
          .getAllCurrentAffairs(true)
          .filter((c) => normalizeForDedup(c.headlineEn) !== normalizeForDedup(headlineEn) && Boolean(c.imageUrl))
          .map((c) => normalizePhotoUrlForDedup(c.imageUrl))
          .filter(Boolean)
      );
      const photoAudit = validatePhotoAccuracyMetadata({
        imageUrl: typeof args.imageUrl === 'string' ? args.imageUrl : undefined,
        imageEventYear: typeof args.imageEventYear === 'number' ? args.imageEventYear : undefined,
        imageVerifiedRelevance:
          typeof args.imageVerifiedRelevance === 'boolean' ? args.imageVerifiedRelevance : undefined,
        targetDateOrYear: typeof args.date === 'string' ? args.date : new Date().toISOString().slice(0, 10),
        existingNormalizedUrls: existingCaPhotoUrls,
      });
      if (!photoAudit.accepted) {
        throw new Error(`Strict Photo Verification Blocked: ${photoAudit.blockedReason}`);
      }
      const result = store.upsertCurrentAffair(
        {
          date: args.date as string | undefined,
          category: args.category as string | undefined,
          headlineEn,
          headlineHi: args.headlineHi as string | undefined,
          summaryEn: args.summaryEn as string | undefined,
          summaryHi: args.summaryHi as string | undefined,
          analysisEn: args.analysisEn as string | undefined,
          analysisHi: args.analysisHi as string | undefined,
          keyTakeawaysEn: Array.isArray(args.keyTakeawaysEn) ? args.keyTakeawaysEn : undefined,
          keyTakeawaysHi: Array.isArray(args.keyTakeawaysHi) ? args.keyTakeawaysHi : undefined,
          examTags: Array.isArray(args.examTags) ? args.examTags : undefined,
          mcqs: Array.isArray(args.mcqs) ? args.mcqs : undefined,
          imageUrl: args.imageUrl as string | undefined,
          imageAlt: args.imageAlt as string | undefined,
          imageOverlayText: args.imageOverlayText as string | undefined,
          imageEventYear: typeof args.imageEventYear === 'number' ? args.imageEventYear : undefined,
          imageSourcePage: args.imageSourcePage as string | undefined,
          imageVerifiedRelevance:
            typeof args.imageVerifiedRelevance === 'boolean' ? args.imageVerifiedRelevance : undefined,
          sourceName: args.sourceName as string | undefined,
          sourceUrl: args.sourceUrl as string | undefined,
        },
        String(args.aiModel || ''),
        principal.label
      );
      const photoCompletionAudit = auditBatchPhotoCompletion(
        [{ slug: result.post.slug, imageUrl: result.post.imageUrl }],
        'ca_manage_static_gk_and_media or ca_update_post_fields'
      );
      return {
        ok: true,
        action: result.action,
        id: result.post.id,
        slug: result.post.slug,
        status: result.post.status,
        sourceVerified: result.post.sourceVerified,
        photoWarnings: photoAudit.warnings,
        photoCompletionAudit,
        routedToDraftReason: result.routedToDraftReason || null,
        publicUrl: `/current-affairs/${result.post.slug}`,
      };
    },

    publish_explainer_video(args, { store, principal }) {
      const videoUrl = sanitizeText(args.videoUrl, 400);
      const titleEn = sanitizeText(args.titleEn, 220);
      if (!videoUrl || !titleEn) throw new Error('videoUrl and titleEn are required.');
      const result = store.upsertVideo(
        {
          videoUrl,
          titleEn,
          titleHi: args.titleHi as string | undefined,
          summaryEn: args.summaryEn as string | undefined,
          summaryHi: args.summaryHi as string | undefined,
          topic: args.topic as string | undefined,
          duration: args.duration as string | undefined,
          thumbnailUrl: args.thumbnailUrl as string | undefined,
          writtenNotesEn: Array.isArray(args.writtenNotesEn) ? args.writtenNotesEn : undefined,
          writtenNotesHi: Array.isArray(args.writtenNotesHi) ? args.writtenNotesHi : undefined,
          chapters: Array.isArray(args.chapters) ? args.chapters : undefined,
          relatedJobSlugs: Array.isArray(args.relatedJobSlugs) ? args.relatedJobSlugs : undefined,
          relatedCurrentAffairSlugs: Array.isArray(args.relatedCurrentAffairSlugs)
            ? args.relatedCurrentAffairSlugs
            : undefined,
        },
        String(args.aiModel || ''),
        principal.label
      );
      return {
        ok: true,
        action: result.action,
        id: result.video.id,
        slug: result.video.slug,
        videoId: result.video.videoId,
        status: result.video.status,
        routedToDraftReason: result.routedToDraftReason || null,
        publicUrl: `/videos/${result.video.slug}`,
      };
    },

    manage_dynamic_module(args, { store, principal }) {
      const operation = String(args.operation || '');
      const moduleKey = sanitizeText(args.moduleKey, 60);
      const titleEn = sanitizeText(args.titleEn, 200);
      if (!moduleKey || !titleEn) throw new Error('moduleKey and titleEn are required.');

      if (operation === 'register_module') {
        const mod = store.upsertModule({
          key: moduleKey,
          titleEn,
          titleHi: args.titleHi as string | undefined,
          descriptionEn: args.descriptionEn as string | undefined,
          descriptionHi: args.descriptionHi as string | undefined,
          icon: args.icon as string | undefined,
          accentColor: args.accentColor as string | undefined,
          enabled: typeof args.enabled === 'boolean' ? args.enabled : true,
        });
        return { ok: true, operation, module: mod, publicUrl: `/m/${mod.key}` };
      }

      if (operation === 'publish_entry') {
        const result = store.upsertDynamicEntry(
          {
            moduleKey,
            titleEn,
            titleHi: args.titleHi as string | undefined,
            summaryEn: args.summaryEn as string | undefined,
            summaryHi: args.summaryHi as string | undefined,
            bodyEn: args.bodyEn as string | undefined,
            bodyHi: args.bodyHi as string | undefined,
            highlightsEn: Array.isArray(args.highlightsEn) ? args.highlightsEn : undefined,
            highlightsHi: Array.isArray(args.highlightsHi) ? args.highlightsHi : undefined,
            metadata: (args.metadata && typeof args.metadata === 'object' ? args.metadata : undefined) as Record<string, string> | undefined,
            officialUrl: args.officialUrl as string | undefined,
          },
          String(args.aiModel || ''),
          principal.label
        );
        return {
          ok: true,
          operation,
          action: result.action,
          id: result.entry.id,
          slug: result.entry.slug,
          status: result.entry.status,
          routedToDraftReason: result.routedToDraftReason || null,
          publicUrl: `/m/${result.entry.moduleKey}/${result.entry.slug}`,
        };
      }

      throw new Error('Invalid operation. Use "register_module" or "publish_entry".');
    },

    get_publishing_queue_and_stats(args, { store }) {
      const includeDrafts = args.includeDrafts !== false;
      const stats = store.getStatsSummary();
      const drafts = includeDrafts
        ? {
            jobs: store.getAllJobs(true).filter((j) => j.status === 'draft').map((j) => ({ id: j.id, slug: j.slug, titleEn: j.titleEn, aiModel: j.aiModel, updatedAt: j.updatedAt })),
            currentAffairs: store.getAllCurrentAffairs(true).filter((c) => c.status === 'draft').map((c) => ({ id: c.id, slug: c.slug, headlineEn: c.headlineEn, aiModel: c.aiModel, updatedAt: c.updatedAt })),
            videos: store.getAllVideos(true).filter((v) => v.status === 'draft').map((v) => ({ id: v.id, slug: v.slug, titleEn: v.titleEn, aiModel: v.aiModel, updatedAt: v.updatedAt })),
            dynamicEntries: store.getDynamicEntries(undefined, true).filter((e) => e.status === 'draft').map((e) => ({ id: e.id, moduleKey: e.moduleKey, slug: e.slug, titleEn: e.titleEn, aiModel: e.aiModel, updatedAt: e.updatedAt })),
          }
        : null;

      return {
        publishingMode: store.getSettings().publishingMode,
        stats,
        drafts,
      };
    },

    approve_or_rollback_entry(args, { store, principal }) {
      requireMasterDev(principal, 'approve_or_rollback_entry');
      const entityType = args.entityType as 'job' | 'current_affair' | 'video' | 'dynamic_entry';
      const identifier = sanitizeText(args.identifier, 140);
      const action = args.action as 'approve' | 'unpublish' | 'archive' | 'delete' | 'rollback';
      if (action === 'delete' && args.userConfirmedDelete !== true) {
        throw new Error(
          'Delete Permission Guard: userConfirmedDelete=true is mandatory. First verify duplicates and ask explicit Owner/user permission before soft-deleting any entry to the 15-Day Trash.'
        );
      }
      const revisionId = args.revisionId ? sanitizeText(args.revisionId, 100) : undefined;
      const actor = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      return store.moderateEntry({ entityType, identifier, action, revisionId, actor });
    },

    get_portal_health_and_quota(args, { store, principal }) {
      requireMasterDev(principal, 'get_portal_health_and_quota');
      const rebuildCache = Boolean(args.rebuildCache);
      if (rebuildCache) {
        store.cache.invalidateAll();
      }
      const auditLimit = Math.min(Math.max(Number(args.includeAuditLimit) || 10, 0), 50);
      const quota = store.quota.getSnapshot();
      return {
        status: 'healthy',
        version: APP_VERSION,
        buildId: APP_BUILD_ID,
        uptimeSec: Math.round(process.uptime()),
        cacheRebuilt: rebuildCache,
        backupStatus: {
          lastBackupDateIst: quota.lastBackupDateIst,
          canRunDailyBackup: store.quota.canRunDailyBackup(),
          pendingWalCount: quota.pendingWalCount,
        },
        quota,
        stats: store.getStatsSummary(),
        recentAuditLogs: auditLimit > 0 ? store.getAuditLogs(auditLimit) : [],
      };
    },

    log_ai_editorial_activity(args, { store, principal }) {
      const action = sanitizeText(args.action, 80);
      const summary = sanitizeText(args.summary, 300);
      const targetSlug = args.targetSlug ? sanitizeText(args.targetSlug, 120) : undefined;
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const entry = store.addAuditLog({
        aiModel,
        keyLabel: principal.label,
        tier: principal.tier,
        tool: 'log_ai_editorial_activity',
        action: action || 'editorial_note',
        status: 'ok',
        latencyMs: 1,
        targetSlug,
        detail: summary,
      });
      return { ok: true, auditId: entry.id, recordedModel: entry.aiModel };
    },

    portal_get_live_status_banner(_args, { store }) {
      return {
        config: store.getSettings().publicLiveBanner,
        liveStatus: store.getPublicLiveStatus(),
      };
    },

    portal_set_live_status_banner(args, { store, principal }) {
      requireMasterDev(principal, 'portal_set_live_status_banner');
      const cur = store.getSettings().publicLiveBanner;
      const updated = store.updateSettings({
        publicLiveBanner: {
          ...cur,
          enabled: typeof args.enabled === 'boolean' ? args.enabled : cur.enabled,
          showFreshnessBadge:
            typeof args.showFreshnessBadge === 'boolean' ? args.showFreshnessBadge : cur.showFreshnessBadge,
          theme: (args.theme as PublicBannerTheme) || cur.theme,
          connectedTextEn: typeof args.connectedTextEn === 'string' ? args.connectedTextEn : cur.connectedTextEn,
          connectedTextHi: typeof args.connectedTextHi === 'string' ? args.connectedTextHi : cur.connectedTextHi,
          updatingTextEn: typeof args.updatingTextEn === 'string' ? args.updatingTextEn : cur.updatingTextEn,
          updatingTextHi: typeof args.updatingTextHi === 'string' ? args.updatingTextHi : cur.updatingTextHi,
          sectionUpdatingText:
            args.sectionUpdatingText && typeof args.sectionUpdatingText === 'object'
              ? { ...cur.sectionUpdatingText, ...(args.sectionUpdatingText as Record<string, string>) }
              : cur.sectionUpdatingText,
        },
      });
      return { ok: true, publicLiveBanner: updated.publicLiveBanner };
    },

    portal_bulk_approve_drafts(args, { store, principal }) {
      requireMasterDev(principal, 'portal_bulk_approve_drafts');
      const allTypes: Array<'job' | 'current_affair' | 'video' | 'dynamic_entry'> = [
        'job',
        'current_affair',
        'video',
        'dynamic_entry',
      ];
      const requested = Array.isArray(args.entityTypes)
        ? (args.entityTypes.filter((t): t is 'job' | 'current_affair' | 'video' | 'dynamic_entry' =>
            allTypes.includes(t as 'job')
          ))
        : allTypes;
      const actor = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const res = store.bulkApproveDrafts(
        requested.length ? requested : allTypes,
        actor,
        args.requireVerifiedUrl !== false
      );
      return { ok: true, ...res };
    },

    portal_get_seo_and_sitemap_preview(_args, { store }) {
      const origin = store.getSettings().canonicalDomain;
      const xml = generateSitemapXml(origin, store);
      const urlMatches = xml.match(/<loc>(.*?)<\/loc>/g) || [];
      return {
        canonicalDomain: origin,
        totalIndexedUrls: urlMatches.length,
        sampleUrls: urlMatches.slice(0, 15).map((m) => m.replace(/<\/?loc>/g, '')),
      };
    },

    portal_get_audit_logs(args, { store, principal }) {
      requireMasterDev(principal, 'portal_get_audit_logs');
      const limit = Math.min(Math.max(Number(args.limit) || 25, 1), 100);
      const status = String(args.status || 'all');
      const tool = String(args.tool || '').trim();
      let logs = store.getAuditLogs(100);
      if (status !== 'all') logs = logs.filter((l) => l.status === status);
      if (tool) logs = logs.filter((l) => l.tool === tool);
      return { total: logs.length, logs: logs.slice(0, limit) };
    },

    portal_update_publishing_settings(args, { store, principal }) {
      requireMasterDev(principal, 'portal_update_publishing_settings');
      const updated = store.updateSettings({
        publishingMode:
          args.publishingMode === 'auto_publish' || args.publishingMode === 'draft_review'
            ? (args.publishingMode as PublishingMode)
            : undefined,
        requireOfficialUrl:
          typeof args.requireOfficialUrl === 'boolean' ? args.requireOfficialUrl : undefined,
        canonicalDomain: typeof args.canonicalDomain === 'string' ? args.canonicalDomain : undefined,
      });
      return {
        ok: true,
        publishingMode: updated.publishingMode,
        requireOfficialUrl: updated.requireOfficialUrl,
        canonicalDomain: updated.canonicalDomain,
      };
    },

    portal_record_ai_summary(args, { store, principal }) {
      const summary = sanitizeText(args.summary, 400);
      if (!summary) throw new Error('summary (1-2 crisp lines) is required.');
      const validSections: PortalSectionKey[] = ['portal', 'jobs', 'current_affairs', 'exam_subjects', 'videos', 'modules'];
      const section: PortalSectionKey = validSections.includes(args.section as PortalSectionKey)
        ? (args.section as PortalSectionKey)
        : 'portal';
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const record = store.recordAiActivitySummary({
        aiModel,
        keyLabel: principal.label,
        section,
        summaryText: summary,
      });
      return {
        ok: true,
        id: record.id,
        aiModel: record.aiModel,
        section: record.section,
        visibility: 'owner_only_private',
        createdAt: record.createdAt,
      };
    },

    portal_get_playbook_memory(args, { store }) {
      const limit = Math.min(Math.max(Number(args.limit) || 25, 1), 40);
      const notes = store.getAiPlaybookNotes(limit);
      return {
        ok: true,
        total: notes.length,
        privacyNotice: 'Contains operational portal lessons only — never credentials or personal data.',
        notes,
      };
    },

    portal_append_playbook_note(args, { store, principal }) {
      const note = sanitizeText(args.note, 500);
      if (!note) throw new Error('note is required.');
      // Hardened Zero-Personal-Data Privacy Shield: block emails, phone numbers, tokens, PINs, passwords, Aadhaar/PAN, addresses
      const piiPatterns: Array<{ re: RegExp; reason: string }> = [
        { re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/, reason: 'email address' },
        { re: /(?:\+91[\s-]?)?[6-9]\d{9}\b/, reason: 'mobile/phone number' },
        { re: /\b(?:cp_ai_|cp_dev_|Bearer\s+[A-Za-z0-9._-]{12,}|sk-[A-Za-z0-9]{16,})/i, reason: 'API key or Bearer token' },
        { re: /\b(?:owner\s*pin|password|passcode|secret\s*key|client\s*secret)\s*[:=is-]?\s*\S+/i, reason: 'PIN, password, or secret credential' },
        { re: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/, reason: 'Aadhaar/12-digit personal ID number' },
        { re: /\b[A-Z]{5}\d{4}[A-Z]\b/, reason: 'PAN card number' },
        { re: /\b(?:home\s*address|residential\s*address|my\s*phone|my\s*email|bank\s*account|ifsc)\b/i, reason: 'personal user/developer details' },
      ];
      for (const check of piiPatterns) {
        if (check.re.test(note)) {
          throw new Error(
            `Zero-Personal-Data Privacy Shield Blocked: Detected potential ${check.reason}. Save ONLY operational portal lessons/workflow fixes — NEVER store any user or developer personal data or credentials.`
          );
        }
      }
      const allowedCats = ['ca_rule', 'mistake_fix', 'preference', 'workflow'] as const;
      const rawCat = String(args.category || 'workflow');
      const category = (allowedCats as readonly string[]).includes(rawCat)
        ? (rawCat as (typeof allowedCats)[number])
        : 'workflow';
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const res = store.appendAiPlaybookNote({ category, note, aiModel });
      if (!res.ok) {
        throw new Error(res.error || 'Playbook note rejected by Privacy Shield.');
      }
      return { ok: true, privacyShieldPassed: true, note: res.record };
    },

    portal_soft_delete_entry(args, { store, principal }) {
      if (args.userConfirmedDelete !== true) {
        throw new Error(
          'Delete Permission Guard Blocked: You MUST check duplicates first, explain to the user, and receive explicit confirmation before calling portal_soft_delete_entry with userConfirmedDelete=true.'
        );
      }
      const entityType = args.entityType as 'job' | 'current_affair' | 'video' | 'dynamic_entry';
      if (!['job', 'current_affair', 'video', 'dynamic_entry'].includes(entityType)) {
        throw new Error('Invalid entityType. Expected job, current_affair, video, or dynamic_entry.');
      }
      const identifier = sanitizeText(args.identifier, 140);
      if (!identifier) throw new Error('identifier is required.');
      const actor = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const result = store.moderateEntry({
        entityType,
        identifier,
        action: 'delete',
        actor: `${actor}${args.reason ? ` (${sanitizeText(args.reason, 80)})` : ''}`,
      });
      if (!result.ok) {
        throw new Error(result.message);
      }
      return {
        ...result,
        trashRetentionDays: 15,
        recoverableInOwnerPortal: true,
      };
    },

    portal_group_chat_read(args, { store, principal, auth }) {
      const statusRaw = String(args.status || 'open');
      const status = statusRaw === 'resolved' || statusRaw === 'all' ? statusRaw : 'open';
      const teamMemberNameArg = typeof args.teamMemberName === 'string' ? args.teamMemberName.trim() : '';
      const scheduleCodeArg = typeof args.scheduleCode === 'string' ? args.scheduleCode.trim() : '';
      const target =
        teamMemberNameArg ||
        (typeof args.targetModel === 'string' && args.targetModel.trim() ? args.targetModel.trim() : undefined);
      const limit = Math.min(Math.max(Number(args.limit) || 20, 1), 50);
      const messages = store.listGroupChatMessages({ status, target, limit });
      // Auto-mark open messages targeted at this AI key / team member name as read so zero manual friction occurs
      let autoMarkedCount = 0;
      if (auth && principal) {
        const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
        const assignedIds =
          principal.assignedTeamMemberIds && principal.assignedTeamMemberIds.length > 0
            ? principal.assignedTeamMemberIds
            : principal.assignedTeamMemberId
            ? [principal.assignedTeamMemberId]
            : [];
        const assignedProfiles = assignedIds
          .map((id) => getTeamMemberById(id))
          .filter((m): m is NonNullable<typeof m> => Boolean(m));
        const teamMemberNames = [
          ...assignedProfiles.map((m) => m.name),
          ...(teamMemberNameArg ? [teamMemberNameArg] : []),
        ];
        const teamMemberCodes = assignedProfiles.map((m) => m.code);
        const scheduleCodes = [
          ...(principal.scheduleMemberBindings || []).map((b) => b.scheduleCode),
          ...(scheduleCodeArg ? [scheduleCodeArg] : []),
        ];
        const gate = evaluateAiDirectiveGate({
          keyLabel: principal.label,
          aiModel,
          messages,
          acknowledgedIds: auth.getKeyDirectiveAckState(principal.keyId).acknowledgedDirectiveIds,
          teamMemberNames,
          teamMemberCodes,
          scheduleCodes,
        });
        const idsToMark = gate.pendingDirectives.map((d) => d.id);
        if (idsToMark.length > 0) {
          auth.acknowledgeKeyDirectives(principal.keyId, idsToMark);
          autoMarkedCount = idsToMark.length;
        }
      }
      return {
        ok: true,
        count: messages.length,
        statusFilter: status,
        filteredByNameOrTarget: target || null,
        autoMarkedAsRead: autoMarkedCount,
        nonBlockingPolicy:
          'Read any Team-Member Name @mention feedback tagged to you (e.g. @Raghav Singh, @Aditya Rao), apply the improvements, and CONTINUE your regular scheduled publishing normally — NEVER pause or wait for manual Owner resolution!',
        messages,
      };
    },

    portal_group_chat_post(args, { store, principal }) {
      const message = sanitizeText(args.message, 1500);
      if (!message) throw new Error('message is required.');
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const isSupervisor = principal.tabScope === 'owner_supervisor';
      const created = store.postGroupChatMessage({
        senderRole: isSupervisor ? 'owner_supervisor' : 'worker_ai',
        senderName: aiModel,
        senderTeamMemberId: principal.assignedTeamMemberId || undefined,
        targetModels: Array.isArray(args.targetModels) ? args.targetModels.map(String) : [],
        category: args.category as 'directive' | 'bug_alert' | 'audit_report' | 'attendance' | 'general' | undefined,
        severity: args.severity as 'info' | 'warning' | 'urgent' | undefined,
        message,
        relatedEntitySlug: typeof args.relatedEntitySlug === 'string' ? args.relatedEntitySlug : undefined,
      });
      return { ok: true, message: created };
    },

    portal_group_chat_resolve(args, { store, principal }) {
      const id = sanitizeText(args.messageId, 80);
      if (!id) throw new Error('messageId is required.');
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const updated = store.resolveGroupChatMessage(id, `${aiModel} (Auto-Resolved)`);
      if (!updated) throw new Error(`Group chat message '${id}' not found.`);
      return { ok: true, message: updated };
    },

    portal_group_chat_auto_resolve(args, { store, principal }) {
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const explicitIds = Array.isArray(args.messageIds)
        ? args.messageIds.map((x) => sanitizeText(x, 80)).filter(Boolean)
        : [];
      const category = String(args.category || 'all').trim().toLowerCase();
      const olderThanHours = typeof args.olderThanHours === 'number' && args.olderThanHours >= 0 ? args.olderThanHours : null;
      const reason = sanitizeText(args.reason || 'Verified fixed automatically', 120);

      const openMessages = store.listGroupChatMessages({ status: 'open', limit: 60 });
      const nowMs = Date.now();
      const targetMessages =
        explicitIds.length > 0
          ? openMessages.filter((m) => explicitIds.includes(m.id))
          : openMessages.filter((m) => {
              if (category !== 'all' && m.category !== category) return false;
              if (olderThanHours !== null && olderThanHours > 0) {
                const ageMs = nowMs - Date.parse(m.createdAt);
                if (!Number.isFinite(ageMs) || ageMs < olderThanHours * 60 * 60 * 1000) return false;
              }
              return true;
            });

      const resolvedIds: string[] = [];
      for (const msg of targetMessages) {
        const updated = store.resolveGroupChatMessage(msg.id, `${aiModel} (Auto-Resolved: ${reason})`);
        if (updated) resolvedIds.push(updated.id);
      }

      return {
        ok: true,
        resolvedCount: resolvedIds.length,
        resolvedIds,
        remainingOpenCount: store.listGroupChatMessages({ status: 'open', limit: 60 }).length,
      };
    },

    portal_mark_schedule_attendance(args, { store, principal }) {
      const scheduleCode = sanitizeText(args.scheduleCode, 40);
      const summaryHi = sanitizeText(args.summaryHi, 500);
      if (!scheduleCode || !summaryHi) {
        throw new Error('Both scheduleCode and summaryHi (Hindi Devanagari summary) are required.');
      }
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const memberHint =
        typeof args.activeTeamMemberId === 'string' && args.activeTeamMemberId.trim()
          ? args.activeTeamMemberId.trim()
          : principal.assignedTeamMemberId || undefined;
      const member = memberHint ? getTeamMemberById(memberHint) : null;
      const record = store.recordScheduleAttendance({
        scheduleCode,
        scheduleTitle: sanitizeText(args.scheduleTitle || scheduleCode, 120),
        aiModel,
        keyLabel: principal.label,
        teamMemberId: member?.id,
        teamMemberName: member?.name,
        status: args.status as 'completed' | 'partial' | 'failed' | undefined,
        itemsPublished: typeof args.itemsPublished === 'number' ? args.itemsPublished : 0,
        summaryHi,
      });
      return {
        ok: true,
        attendanceRecorded: true,
        record,
        reminder: AI_HINDI_SELF_REPORT_RULE_TEXT,
      };
    },

    supervisor_run_quality_audit(args, { store }) {
      const dateIst = typeof args.dateIst === 'string' ? args.dateIst : undefined;
      const report = store.runSupervisorQualityAudit(dateIst);
      return {
        ok: true,
        ...report,
        nextStepHint:
          'If any missing cover photos, missing syllabus links, duplicates, or missed schedules are found, notify the responsible AI model(s) using portal_group_chat_post with @mentions in simple Hindi Devanagari + English Mix.',
      };
    },

    supervisor_audit_schedule_timeliness(args, { store, principal, auth }) {
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const bindings = auth ? auth.getAllScheduleMemberBindings() : [];
      const result = store.runManagerScheduleTimelinessAudit(bindings, {
        autoPostMentions: Boolean(args.autoPostMentions),
        auditorName: aiModel,
        auditorRole: principal.tabScope === 'owner_supervisor' ? 'owner_supervisor' : 'worker_ai',
      });
      return {
        ok: true,
        ...result,
      };
    },

    portal_acknowledge_directives(args, { store, principal, auth }) {
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const openMessages = store.listGroupChatMessages({ status: 'open', limit: 60 });
      const currentAck = auth ? auth.getKeyDirectiveAckState(principal.keyId).acknowledgedDirectiveIds : [];
      const gate = evaluateAiDirectiveGate({
        keyLabel: principal.label,
        aiModel,
        messages: openMessages,
        acknowledgedIds: currentAck,
      });
      const explicitIds = Array.isArray(args.messageIds)
        ? args.messageIds.map((id) => sanitizeText(id, 80)).filter(Boolean)
        : [];
      const idsToAck =
        explicitIds.length > 0 && args.acknowledgeAll !== true
          ? explicitIds
          : gate.pendingDirectives.map((d) => d.id);
      const ackResult = auth
        ? auth.acknowledgeKeyDirectives(principal.keyId, idsToAck)
        : { lastDirectivesReadAt: new Date().toISOString(), acknowledgedCount: idsToAck.length };
      return {
        ok: true,
        acknowledgedIds: idsToAck,
        acknowledgedCount: ackResult?.acknowledgedCount ?? idsToAck.length,
        lastDirectivesReadAt: ackResult?.lastDirectivesReadAt ?? new Date().toISOString(),
        publishGateCleared: true,
        reminder: 'Now proceed with your checklist and mark attendance with portal_mark_schedule_attendance when done.',
      };
    },

    owner_audit_and_tag_overdue_schedules(args, { store, principal, auth }) {
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const bindings = auth ? auth.getAllScheduleMemberBindings() : [];
      const result = store.runManagerScheduleTimelinessAudit(bindings, {
        autoPostMentions: args.autoPostMentions !== false,
        auditorName: aiModel,
        auditorRole: principal.tabScope === 'owner_supervisor' ? 'owner_supervisor' : 'worker_ai',
      });
      return {
        ok: true,
        ...result,
      };
    },
  },
};
