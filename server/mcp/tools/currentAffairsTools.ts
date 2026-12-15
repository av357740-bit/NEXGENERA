import crypto from 'node:crypto';
import type {
  CaPeriodType,
  CaTemplateTheme,
  ContentStatus,
  JobFaqItem,
  PracticeMcq,
} from '../../../shared/types';
import {
  buildAutoRolledUpCompilations,
  formatSarvamReadableDate,
  getIstDateStrings,
  SARVAM_AI_CA_RULES,
} from '../../../shared/caRollup';
import {
  CA_PERIOD_META,
  auditBatchPhotoCompletion,
  normalizePhotoUrlForDedup,
  validatePhotoAccuracyMetadata,
} from '../../../shared/currentAffairs';
import {
  DAILY_CA_HARD_CAP,
  DAILY_CA_TARGET,
  evaluateDailyCaCap,
  injectA4PrintCssIfMissing,
  resolveActiveTeamMemberId,
  sanitizeFigureSvg,
  scanVerbatimHtmlForStaleYears,
} from '../../../shared/v24Rules';
import { STRICT_CA_40_TO_20_RULE_TEXT, validateCa60HourExamRelevance } from '../../../shared/v26Rules';
import {
  normalizeQuestionPyqProvenance,
  validateAuthenticPyqBatch,
} from '../../../shared/pyqRules';
import { getTeamMemberById } from '../../../shared/teamDirectory';
import {
  isValidExternalUrl,
  normalizeAiModelName,
  normalizeForDedup,
  sanitizeStringArray,
  sanitizeText,
  sanitizeUrl,
} from '../../../shared/utils';
import { type McpToolBundle, requireMasterDev, sortNewestFirst } from './types';

function collectExistingCaPhotoUrls(
  store: { getAllCurrentAffairs: (includeAll?: boolean) => Array<{ id: string; slug: string; imageUrl?: string }> },
  excludeIdOrSlug?: string
): Set<string> {
  const urls = new Set<string>();
  for (const post of store.getAllCurrentAffairs(true)) {
    if (excludeIdOrSlug && (post.id === excludeIdOrSlug || post.slug === excludeIdOrSlug)) continue;
    if (post.imageUrl) {
      const norm = normalizePhotoUrlForDedup(post.imageUrl);
      if (norm) urls.add(norm);
    }
  }
  return urls;
}

function sanitizeFaqs(raw: unknown): JobFaqItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .slice(0, 10)
    .map((f: Record<string, unknown>) => ({
      questionEn: sanitizeText(f?.questionEn, 240),
      questionHi: sanitizeText(f?.questionHi || f?.questionEn, 280),
      answerEn: sanitizeText(f?.answerEn, 800),
      answerHi: sanitizeText(f?.answerHi || f?.answerEn, 900),
    }))
    .filter((f) => f.questionEn && f.answerEn);
}

function sanitizeMcq(raw: Record<string, unknown>, existingId?: string): PracticeMcq {
  const questionEn = sanitizeText(raw.questionEn, 900);
  const optionsEn = sanitizeStringArray(raw.optionsEn, 4, 240);
  if (!questionEn || optionsEn.length < 2) {
    throw new Error('MCQ requires questionEn and at least 2 optionsEn.');
  }
  const optionsHi = sanitizeStringArray(raw.optionsHi, 4, 260);
  const idx = Number(raw.correctIndex);
  const correctIndex = Number.isInteger(idx) && idx >= 0 && idx < optionsEn.length ? idx : 0;
  const safeSvg = typeof raw.figureSvg === 'string' ? sanitizeFigureSvg(raw.figureSvg) : undefined;
  const safeImg = typeof raw.figureImageUrl === 'string' ? sanitizeUrl(raw.figureImageUrl) || undefined : undefined;
  let safeTable: PracticeMcq['figureTable'] = undefined;
  if (raw.figureTable && typeof raw.figureTable === 'object') {
    const ft = raw.figureTable as { headers?: unknown; rows?: unknown };
    if (Array.isArray(ft.headers) && Array.isArray(ft.rows) && ft.headers.length > 0) {
      safeTable = {
        headers: sanitizeStringArray(ft.headers, 10, 60),
        rows: ft.rows
          .slice(0, 15)
          .map((r) => (Array.isArray(r) ? sanitizeStringArray(r, 10, 60) : []))
          .filter((r) => r.length > 0),
      };
    }
  }
  const normPyq = normalizeQuestionPyqProvenance({
    questionEn,
    questionHi: sanitizeText(raw.questionHi || questionEn, 950),
    pyqExamName: typeof raw.pyqExamName === 'string' ? sanitizeText(raw.pyqExamName, 90) : undefined,
    pyqDate: typeof raw.pyqDate === 'string' ? sanitizeText(raw.pyqDate, 40) : undefined,
    pyqShift: typeof raw.pyqShift === 'string' ? sanitizeText(raw.pyqShift, 40) : undefined,
    pyqQuestionNumber:
      raw.pyqQuestionNumber !== undefined && raw.pyqQuestionNumber !== null
        ? sanitizeText(String(raw.pyqQuestionNumber), 24)
        : undefined,
    pyqSourceUrl: typeof raw.pyqSourceUrl === 'string' ? sanitizeUrl(raw.pyqSourceUrl) || undefined : undefined,
    pyqSourceLabel: typeof raw.pyqSourceLabel === 'string' ? sanitizeText(raw.pyqSourceLabel, 60) : undefined,
  });
  return {
    id: existingId || sanitizeText(raw.id, 60) || `mcq_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    questionEn: normPyq.questionEn || questionEn,
    questionHi: normPyq.questionHi || sanitizeText(raw.questionHi || questionEn, 950),
    optionsEn,
    optionsHi: optionsHi.length === optionsEn.length ? optionsHi : optionsEn,
    correctIndex,
    explanationEn: sanitizeText(raw.explanationEn || '', 1200),
    explanationHi: sanitizeText(raw.explanationHi || raw.explanationEn || '', 1300),
    topic: typeof raw.topic === 'string' ? sanitizeText(raw.topic, 80) : undefined,
    figureSvg: safeSvg,
    figureImageUrl: safeImg,
    pyqExamName: normPyq.pyqExamName,
    pyqDate: normPyq.pyqDate,
    pyqShift: normPyq.pyqShift,
    pyqQuestionNumber: normPyq.pyqQuestionNumber,
    pyqSourceUrl: normPyq.pyqSourceUrl,
    pyqSourceLabel: normPyq.pyqSourceLabel,
    figureAlt: typeof raw.figureAlt === 'string' ? sanitizeText(raw.figureAlt, 180) : undefined,
    figureCaptionEn: typeof raw.figureCaptionEn === 'string' ? sanitizeText(raw.figureCaptionEn, 180) : undefined,
    figureCaptionHi: typeof raw.figureCaptionHi === 'string' ? sanitizeText(raw.figureCaptionHi, 200) : undefined,
    figureTable: safeTable,
    solutionStepsEn: Array.isArray(raw.solutionStepsEn)
      ? sanitizeStringArray(raw.solutionStepsEn, 10, 360)
      : undefined,
    solutionStepsHi: Array.isArray(raw.solutionStepsHi)
      ? sanitizeStringArray(raw.solutionStepsHi, 10, 400)
      : undefined,
    shortcutTipEn: typeof raw.shortcutTipEn === 'string' ? sanitizeText(raw.shortcutTipEn, 320) : undefined,
    shortcutTipHi: typeof raw.shortcutTipHi === 'string' ? sanitizeText(raw.shortcutTipHi, 360) : undefined,
  };
}

export const currentAffairsToolsBundle: McpToolBundle = {
  definitions: [
    {
      name: 'ca_list_posts',
      description: 'List Current Affairs posts newest-first with optional category, date, status, and pagination filters.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['all', 'published', 'draft', 'archived'] },
          category: { type: 'string' },
          date: { type: 'string', description: 'YYYY-MM-DD' },
          limit: { type: 'number', description: 'Default 20, max 50.' },
        },
      },
    },
    {
      name: 'ca_get_post_detail',
      description: 'Fetch full bilingual detail of a single Current Affairs post by ID or slug including takeaways and MCQs.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: { identifier: { type: 'string', description: 'Post ID or slug.' } },
        required: ['identifier'],
      },
    },
    {
      name: 'ca_search_posts',
      description: 'Search Current Affairs posts across English/Hindi headlines, summaries, analysis, exam tags, and sources.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string' },
          category: { type: 'string' },
          limit: { type: 'number' },
        },
        required: ['query'],
      },
    },
    {
      name: 'ca_list_by_date_range',
      description: 'Retrieve Current Affairs briefs between startDate and endDate (inclusive, YYYY-MM-DD) for weekly/monthly compilations.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          startDate: { type: 'string', description: 'YYYY-MM-DD' },
          endDate: { type: 'string', description: 'YYYY-MM-DD' },
          category: { type: 'string' },
          includeDrafts: { type: 'boolean' },
        },
        required: ['startDate', 'endDate'],
      },
    },
    {
      name: 'ca_get_categories_and_stats',
      description: 'Get Current Affairs counts by category, date, status, total MCQs, and bilingual coverage percentage.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'ca_publish_post',
      description:
        'Publish or safely merge-update a verified bilingual Current Affairs brief with Static GK, Prelims/Mains Exam Angle, FAQs, MCQs, Important flag, optional imageOverlayText, and a MANDATORY REAL, LATEST, UNIQUE, TOPIC-RELATED HTTPS imageUrl (100% completion required — ZERO copyright excuses, ZERO duplicate photos across posts; skip only ~2% blatant paid-agency watermarks like Getty/Shutterstock and immediately pick another clean source).',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          date: { type: 'string', description: 'YYYY-MM-DD' },
          category: { type: 'string' },
          headlineEn: { type: 'string' },
          headlineHi: { type: 'string' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          analysisEn: { type: 'string' },
          analysisHi: { type: 'string' },
          keyTakeawaysEn: { type: 'array' },
          keyTakeawaysHi: { type: 'array' },
          staticGkEn: { type: 'array', description: 'Static GK bullet points linked to this topic.' },
          staticGkHi: { type: 'array' },
          examAngleEn: { type: 'string', description: 'Prelims / Mains exam perspective note.' },
          examAngleHi: { type: 'string' },
          faqs: { type: 'array', description: 'Array of { questionEn, questionHi, answerEn, answerHi }.' },
          examTags: { type: 'array' },
          mcqs: { type: 'array' },
          imageUrl: {
            type: 'string',
            description:
              'REQUIRED real, latest, UNIQUE, topic-related HTTPS photo (<150 KB preferred). NEVER omit imageUrl, NEVER reuse a photo URL from another post (server blocks duplicates!), and NEVER cite vague copyright excuses! Source from PIB, DD News, Ministry/Official portals, ISRO, RBI, UN/UNESCO, Wikimedia Commons, or clean editorial news. Skip ONLY ~2% blatant paid-agency watermarks (Getty/Shutterstock/Alamy/iStock) and immediately pick another clean source.',
          },
          imageAlt: { type: 'string' },
          imageCaption: { type: 'string' },
          imageOverlayText: {
            type: 'string',
            description:
              'Optional crisp headline text rendered cleanly over a dark bottom strip on the photo (max 140 chars, e.g., "SCO Dialogue Forum 2026 • New Delhi").',
          },
          imageEventYear: { type: 'number', description: 'Exact 4-digit year of the event depicted in the photo (e.g., 2026).' },
          imageSourcePage: { type: 'string', description: 'Webpage where the image was sourced.' },
          imageVerifiedRelevance: { type: 'boolean', description: 'Set true after confirming latest topic relevance.' },
          important: { type: 'boolean', description: 'Include in Important CA curated tab.' },
          importanceRank: { type: 'number', description: 'Optional 1..999 priority rank inside Important CA.' },
          authorName: { type: 'string' },
          authorNameHi: { type: 'string' },
          sourceName: { type: 'string' },
          sourceUrl: { type: 'string' },
          shortlistedFromCount: { type: 'number', description: 'Optional count of candidate stories screened in the 60-hour window (target 35-45 -> best 20-22).' },
          pinned: { type: 'boolean' },
        },
        required: ['headlineEn', 'sourceUrl'],
      },
    },
    {
      name: 'ca_bulk_publish_posts',
      description:
        'Batch create or update up to 30 Current Affairs posts in a single tool call (ideal for Daily batches AND Ready-Made HTML file imports — preserve 100% of user HTML data verbatim!). ULTRA-STRICT 100% UNIQUE PHOTO RULE: EVERY item in posts[] (e.g. 20/20, NEVER 13/20!) MUST have its OWN UNIQUE, real, latest, topic-related HTTPS imageUrl (server automatically blocks duplicate photos!). Optional imageOverlayText supported per item. Inspect photoCompletionAudit for missingSlugs or duplicateSlugs and patch immediately!',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          shortlistedFromCount: { type: 'number', description: 'Count of candidate stories screened across the past 60 hours before filtering down to the best 20-22.' },
          posts: {
            type: 'array',
            description:
              'Array of Current Affairs post objects (max 30) — 100% of items MUST include a distinct, non-duplicate, topic-related HTTPS imageUrl (and optional imageOverlayText).',
          },
        },
        required: ['posts'],
      },
    },
    {
      name: 'ca_update_post_fields',
      description:
        'Patch core fields (category, date, headline, summary, analysis, sourceName, imageUrl, imageAlt, imageOverlayText, imageEventYear) on an existing Current Affairs post with revision snapshot.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          date: { type: 'string' },
          category: { type: 'string' },
          headlineEn: { type: 'string' },
          headlineHi: { type: 'string' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          analysisEn: { type: 'string' },
          analysisHi: { type: 'string' },
          sourceName: { type: 'string' },
          imageUrl: { type: 'string', description: 'Unique real latest topic-related HTTPS photo URL (never duplicate another post photo).' },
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
      name: 'ca_set_status',
      description: 'Change Current Affairs post status (draft/archived for Content AI; approve/published requires Master Dev).',
      tier: 'content_ai',
      section: 'current_affairs',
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
      name: 'ca_pin_or_feature_post',
      description: 'Pin or unpin a high-priority Current Affairs brief to the top of the public feed.',
      tier: 'content_ai',
      section: 'current_affairs',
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
      name: 'ca_merge_duplicates',
      description: 'Merge unique takeaways, exam tags, and MCQs from a duplicate Current Affairs post into a primary post and archive the duplicate.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          primaryIdentifier: { type: 'string' },
          duplicateIdentifier: { type: 'string' },
        },
        required: ['primaryIdentifier', 'duplicateIdentifier'],
      },
    },
    {
      name: 'ca_update_bilingual_translation',
      description: 'Add or polish Hindi Devanagari (and/or English) headline, summary, analysis, and takeaways on a Current Affairs post.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          headlineHi: { type: 'string' },
          summaryHi: { type: 'string' },
          analysisHi: { type: 'string' },
          keyTakeawaysHi: { type: 'array' },
          headlineEn: { type: 'string' },
          summaryEn: { type: 'string' },
          analysisEn: { type: 'string' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'ca_manage_key_takeaways',
      description: 'Replace or append bilingual key takeaway bullet points on a Current Affairs post (max 10).',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          mode: { type: 'string', enum: ['replace', 'append'] },
          keyTakeawaysEn: { type: 'array' },
          keyTakeawaysHi: { type: 'array' },
        },
        required: ['identifier', 'keyTakeawaysEn'],
      },
    },
    {
      name: 'ca_manage_exam_tags',
      description: 'Replace, add, or remove exam tags (e.g., UPSC Prelims, SSC CGL, IBPS PO, State PCS) on a Current Affairs post.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          mode: { type: 'string', enum: ['replace', 'add', 'remove'] },
          tags: { type: 'array' },
        },
        required: ['identifier', 'tags'],
      },
    },
    {
      name: 'ca_verify_and_update_source',
      description: 'Update and verify the official source name and https:// source URL on a Current Affairs post.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          sourceName: { type: 'string' },
          sourceUrl: { type: 'string' },
        },
        required: ['identifier', 'sourceUrl'],
      },
    },
    {
      name: 'ca_add_mcq_question',
      description: 'Append a new bilingual Practice MCQ with 4 options, correctIndex, and explanation to a Current Affairs post (max 10 MCQs).',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          questionEn: { type: 'string' },
          questionHi: { type: 'string' },
          optionsEn: { type: 'array' },
          optionsHi: { type: 'array' },
          correctIndex: { type: 'number' },
          explanationEn: { type: 'string' },
          explanationHi: { type: 'string' },
        },
        required: ['identifier', 'questionEn', 'optionsEn', 'correctIndex'],
      },
    },
    {
      name: 'ca_update_mcq_question',
      description: 'Update an existing Practice MCQ by mcqId or 0-based index on a Current Affairs post.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          mcqId: { type: 'string' },
          index: { type: 'number' },
          questionEn: { type: 'string' },
          questionHi: { type: 'string' },
          optionsEn: { type: 'array' },
          optionsHi: { type: 'array' },
          correctIndex: { type: 'number' },
          explanationEn: { type: 'string' },
          explanationHi: { type: 'string' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'ca_remove_mcq_question',
      description: 'Remove an outdated or erroneous Practice MCQ by mcqId or 0-based index from a Current Affairs post.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          mcqId: { type: 'string' },
          index: { type: 'number' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'ca_bulk_replace_mcqs',
      description: 'Replace the complete MCQ quiz bank (up to 10 bilingual MCQs) on a Current Affairs post in one atomic call.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          mcqs: { type: 'array' },
        },
        required: ['identifier', 'mcqs'],
      },
    },
    {
      name: 'ca_generate_daily_quiz_digest',
      description: 'Compile a combined Practice Quiz digest of all published Current Affairs MCQs for a specific date or latest N posts.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          date: { type: 'string', description: 'Optional YYYY-MM-DD filter.' },
          limit: { type: 'number', description: 'Max questions (default 15, max 40).' },
        },
      },
    },
    {
      name: 'ca_link_related_content',
      description: 'Cross-link a Current Affairs slug into matching Jobs (relatedCurrentAffairSlug) and/or Explainer Videos (relatedCurrentAffairSlugs).',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          caIdentifier: { type: 'string' },
          jobIdentifiers: { type: 'array' },
          videoIdentifiers: { type: 'array' },
        },
        required: ['caIdentifier'],
      },
    },
    {
      name: 'ca_audit_missing_fields',
      description: 'Audit Current Affairs posts for missing Hindi translation, missing MCQs, missing takeaways, or unverified source URLs.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: { includeDrafts: { type: 'boolean' } },
      },
    },
    {
      name: 'ca_build_daily_digest_summary',
      description: 'Generate a structured bilingual Daily Revision Digest summary (headlines + key takeaways) for a given date or latest day.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: { date: { type: 'string', description: 'YYYY-MM-DD (defaults to latest available date).' } },
      },
    },
    {
      name: 'ca_get_revision_history',
      description: 'Inspect saved revision history snapshots for a Current Affairs post.',
      tier: 'content_ai',
      section: 'current_affairs',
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
      name: 'ca_rollback_post_revision',
      description: 'MASTER DEV ONLY: Roll back a Current Affairs post to a prior revision snapshot.',
      tier: 'master_dev',
      section: 'current_affairs',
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
    {
      name: 'ca_upsert_date_digest_banner',
      description:
        'Create or update the Level-1 16:9 Daily Date Digest card (title, highlight caption, badgeLabel, theme, AND MANDATORY related latest cover photo imageUrl + imageAlt) for a specific YYYY-MM-DD date.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          date: { type: 'string', description: 'YYYY-MM-DD' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          highlightEn: { type: 'string' },
          highlightHi: { type: 'string' },
          badgeLabel: { type: 'string', description: 'Short badge e.g. TODAY, SPECIAL, BUDGET' },
          theme: { type: 'string', enum: ['cyan', 'navy', 'emerald', 'indigo', 'amber', 'rose', 'teal'] },
          imageUrl: {
            type: 'string',
            description:
              'REQUIRED real, latest, topic-related 16:9 cover HTTPS photo for this Daily Digest card (matching that date’s top news story; never skip citing copyright excuses).',
          },
          imageAlt: { type: 'string' },
          imageOverlayText: { type: 'string', description: 'Optional short headline overlay displayed cleanly over the cover photo.' },
          imageEventYear: { type: 'number' },
          imageSourcePage: { type: 'string' },
          imageVerifiedRelevance: { type: 'boolean' },
          pinned: { type: 'boolean' },
        },
        required: ['date'],
      },
    },
    {
      name: 'ca_list_date_digests',
      description: 'List all Daily Date Digests with article counts, MCQ counts, cover photo status, and banner configuration.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          limit: { type: 'number', description: 'Default 25, max 60.' },
        },
      },
    },
    {
      name: 'ca_upsert_period_compilation',
      description:
        'Create or update a Period Compilation (weekly, monthly, 3_months, 6_months, 1_year, 1_5_year, 2_year) with a MANDATORY real related 16:9 cover photo (imageUrl + imageAlt), highlights, and optional auto-collected article slugs.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          periodType: {
            type: 'string',
            enum: ['weekly', 'monthly', '3_months', '6_months', '1_year', '1_5_year', '2_year'],
          },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          dateRangeLabel: { type: 'string' },
          startDate: { type: 'string', description: 'YYYY-MM-DD' },
          endDate: { type: 'string', description: 'YYYY-MM-DD' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          highlightsEn: { type: 'array' },
          highlightsHi: { type: 'array' },
          articleSlugs: { type: 'array' },
          autoCollectByRange: { type: 'boolean', description: 'Auto-attach published articles matching startDate..endDate.' },
          theme: { type: 'string', enum: ['cyan', 'navy', 'emerald', 'indigo', 'amber', 'rose', 'teal'] },
          imageUrl: {
            type: 'string',
            description:
              'REQUIRED real, latest, period-relevant 16:9 cover HTTPS photo for this Period Compilation card (never omit citing copyright excuses).',
          },
          imageAlt: { type: 'string' },
          imageOverlayText: { type: 'string', description: 'Optional short headline overlay displayed cleanly over the cover photo.' },
          imageEventYear: { type: 'number' },
          imageSourcePage: { type: 'string' },
          imageVerifiedRelevance: { type: 'boolean' },
          pinned: { type: 'boolean' },
        },
        required: ['periodType', 'titleEn'],
      },
    },
    {
      name: 'ca_list_period_compilations',
      description: 'List Current Affairs Period Compilations (Weekly through 2 Year) optionally filtered by periodType.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          periodType: {
            type: 'string',
            enum: ['all', 'weekly', 'monthly', '3_months', '6_months', '1_year', '1_5_year', '2_year'],
          },
          includeDrafts: { type: 'boolean' },
        },
      },
    },
    {
      name: 'ca_set_important_curated',
      description: 'Mark/unmark a Current Affairs post as Important CA and optionally set its priority importanceRank (1..999).',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          important: { type: 'boolean' },
          importanceRank: { type: 'number' },
        },
        required: ['identifier', 'important'],
      },
    },
    {
      name: 'ca_upsert_mock_test',
      description:
        'Create or update an Instant Timed Current Affairs / Subject Mock Test (zero-login student mode with Full Screen + negative marking toggle 0 / 0.25 / 0.33). READY-MADE HTML IMPORT SUPPORT: accepts up to 100 questions verbatim (questionEn/Hi, optionsEn/Hi, correctIndex, explanationEn/Hi) without dropping any data — or set autoCollectFromRecent=true.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          slug: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          descriptionEn: { type: 'string' },
          descriptionHi: { type: 'string' },
          category: { type: 'string' },
          examTag: { type: 'string' },
          durationMinutes: { type: 'number' },
          defaultNegativeMarking: { type: 'number', description: 'Allowed values: 0, 0.25, or 0.33.' },
          marksPerQuestion: { type: 'number' },
          questions: {
            type: 'array',
            description:
              'Up to 100 authentic MCQ objects. MANDATORY PYQ/SOURCE PROVENANCE ON EVERY QUESTION: { questionEn, questionHi, optionsEn, optionsHi, correctIndex, explanationEn, explanationHi, pyqExamName, pyqDate, pyqShift, pyqQuestionNumber, pyqSourceUrl (real direct HTTPS page/article/paper URL — NEVER a homepage or placeholder) }. NEVER embed exam/shift tags inside questionEn/Hi.',
          },
          autoCollectFromRecent: { type: 'boolean' },
          autoCollectLimit: { type: 'number' },
          pinned: { type: 'boolean' },
        },
        required: ['titleEn'],
      },
    },
    {
      name: 'ca_manage_static_gk_and_media',
      description:
        'Update Static GK bullets, Prelims/Mains Exam Angle, FAQs, optional imageOverlayText, and strictly verified UNIQUE latest-event photo metadata on a Current Affairs post.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          staticGkEn: { type: 'array' },
          staticGkHi: { type: 'array' },
          examAngleEn: { type: 'string' },
          examAngleHi: { type: 'string' },
          faqs: { type: 'array' },
          imageUrl: { type: 'string' },
          imageAlt: { type: 'string' },
          imageCaption: { type: 'string' },
          imageOverlayText: { type: 'string', description: 'Optional short headline overlay displayed cleanly over the photo.' },
          imageEventYear: { type: 'number' },
          imageSourcePage: { type: 'string' },
          imageVerifiedRelevance: { type: 'boolean' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'ca_upload_verbatim_html',
      description:
        'VERBATIM USER HTML STORAGE + FACT-CHECK + A4 PRINT GUARD: Store a user-provided ready-made Current Affairs HTML file verbatim (preserving 100% of user styles, layout, photos, tables, and wording while auto-injecting A4 Ctrl+P print CSS if missing). MANDATORY FACT-CHECK RULE: Before uploading, cross-verify that event years, winners, and themes (e.g., IFFI, Summits, Awards) are genuinely from the target current year and NOT stale previous-year facts; server also scans & flags stale-year references.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          scopeKey: {
            type: 'string',
            description:
              'Target scope key: "date:YYYY-MM-DD" for Daily CA HTML, "mock_test:YYYY-MM-DD" for standalone Daily Mock Test HTML, OR "period:weekly:<slug>" / "period:monthly:<slug>" / "period:weekly".',
          },
          title: { type: 'string', description: 'Human-readable title of the HTML file.' },
          htmlContent: { type: 'string', description: 'Full HTML content to preserve verbatim.' },
        },
        required: ['scopeKey', 'htmlContent'],
      },
    },
    {
      name: 'ca_get_auto_rollups',
      description:
        'Inspect automated Daily -> Weekly (7-day blocks) -> Monthly -> 3M -> 6M -> 1Y -> 1.5Y -> 2Y roll-ups, continuous numbering totals, chunk ranges (1-50, 1-100, 101-200), verbatim HTML presence, and companion completeness (Quiz + Mock Test + Download HTML).',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          periodType: {
            type: 'string',
            enum: ['all', 'weekly', 'monthly', '3_months', '6_months', '1_year', '1_5_year', '2_year'],
          },
        },
      },
    },
    {
      name: 'ca_get_daily_schedule_context',
      description:
        'MANDATORY FIRST CALL FOR DAILY / SCHEDULED CURRENT AFFAIRS RUNS: Computes exact IST today/yesterday dates, loads yesterday memory_DD-MM-YYYY.md (source for today Mock Test), loads past 7 days of published topics/headlines (strict duplicate-prevention blocklist), reports today current count vs 15-20 target (hard cap 25), and returns the autonomous Schedule execution steps.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          date: { type: 'string', description: 'Optional IST override YYYY-MM-DD (defaults to live IST today).' },
        },
      },
    },
    {
      name: 'ca_get_sarvam_rules',
      description:
        'Fetch the complete embedded Sarvam AI Current Affairs Standard & Schedule Rulebook (27 topics, Tier 1-5 sources, 4x research + 5-6x cross-verification, Faltu ban-list, Foreign Country 3-fact & Military Exercise 3-fact rules, 3-file separation, Railway RRB Mock Test + 5 score tiers, TTS rules, and pre-delivery checklist).',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'ca_save_daily_memory',
      description:
        'MANDATORY END-OF-RUN MEMORY PERSISTENCE: Saves today complete Current Affairs record as memory_DD-MM-YYYY.md in Cloud SQL / Portal Store so tomorrow scheduled run can automatically build the Mock Test and prevent 5-7 day duplicates. If markdownContent is omitted, auto-compiles clean Markdown from today published CA posts.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          date: { type: 'string', description: 'IST date YYYY-MM-DD (defaults to IST today).' },
          markdownContent: {
            type: 'string',
            description: 'Optional full Markdown content for memory_DD-MM-YYYY.md (auto-built from published posts if omitted).',
          },
        },
        required: [],
      },
    },
    {
      name: 'ca_replace_lower_priority_post',
      description:
        'DAILY CA 20–22 CAP PRIORITY SWAP: When a date already has 20–22 published Current Affairs posts across connected AI models and a truly high-impact breaking exam news arrives, cleanly replaces a lower-priority item (by replaceSlug) with the new high-priority post so daily count stays strictly <= 22.',
      tier: 'content_ai',
      section: 'current_affairs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          replaceSlug: { type: 'string', description: 'Exact slug of the lower-priority CA post on the same date to replace.' },
          date: { type: 'string', description: 'YYYY-MM-DD (defaults to replaced post date).' },
          category: { type: 'string' },
          headlineEn: { type: 'string' },
          headlineHi: { type: 'string' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          analysisEn: { type: 'string' },
          analysisHi: { type: 'string' },
          keyTakeawaysEn: { type: 'array' },
          keyTakeawaysHi: { type: 'array' },
          staticGkEn: { type: 'array' },
          staticGkHi: { type: 'array' },
          examTags: { type: 'array' },
          mcqs: { type: 'array' },
          imageUrl: { type: 'string' },
          imageAlt: { type: 'string' },
          sourceName: { type: 'string' },
          sourceUrl: { type: 'string' },
          importanceRank: { type: 'number' },
        },
        required: ['replaceSlug', 'headlineEn', 'sourceUrl'],
      },
    },
  ],
  handlers: {
    ca_list_posts(args, { store }) {
      const status = String(args.status || 'all');
      const category = String(args.category || '').trim().toLowerCase();
      const date = String(args.date || '').trim();
      const limit = Math.min(Math.max(Number(args.limit) || 20, 1), 50);
      let list = sortNewestFirst(store.getAllCurrentAffairs(true));
      if (status !== 'all') list = list.filter((c) => c.status === status);
      if (category) list = list.filter((c) => c.category.toLowerCase() === category);
      if (date) list = list.filter((c) => c.date === date);
      return {
        total: list.length,
        items: list.slice(0, limit).map((c) => ({
          id: c.id,
          slug: c.slug,
          date: c.date,
          category: c.category,
          headlineEn: c.headlineEn,
          headlineHi: c.headlineHi,
          status: c.status,
          pinned: Boolean(c.pinned),
          mcqsCount: c.mcqs.length,
          sourceVerified: c.sourceVerified,
          updatedAt: c.updatedAt,
        })),
      };
    },
    ca_get_post_detail(args, { store }) {
      const id = sanitizeText(args.identifier, 140);
      const post = store.getAllCurrentAffairs(true).find((c) => c.id === id || c.slug === id);
      if (!post) throw new Error(`Current Affair not found: ${id}`);
      return { ok: true, post };
    },
    ca_search_posts(args, { store }) {
      const q = normalizeForDedup(String(args.query || ''));
      const cat = String(args.category || '').trim().toLowerCase();
      const limit = Math.min(Math.max(Number(args.limit) || 15, 1), 40);
      const matches = sortNewestFirst(store.getAllCurrentAffairs(true)).filter((c) => {
        if (cat && c.category.toLowerCase() !== cat) return false;
        const hay = normalizeForDedup(
          `${c.headlineEn} ${c.headlineHi} ${c.summaryEn} ${c.summaryHi} ${c.analysisEn} ${c.examTags.join(' ')} ${c.sourceName}`
        );
        return !q || hay.includes(q);
      });
      return {
        total: matches.length,
        results: matches.slice(0, limit).map((c) => ({
          id: c.id,
          slug: c.slug,
          date: c.date,
          category: c.category,
          headlineEn: c.headlineEn,
          status: c.status,
        })),
      };
    },
    ca_list_by_date_range(args, { store }) {
      const startDate = sanitizeText(args.startDate, 20);
      const endDate = sanitizeText(args.endDate, 20);
      const category = String(args.category || '').trim().toLowerCase();
      const includeDrafts = Boolean(args.includeDrafts);
      const list = sortNewestFirst(store.getAllCurrentAffairs(includeDrafts)).filter((c) => {
        if (c.date < startDate || c.date > endDate) return false;
        if (category && c.category.toLowerCase() !== category) return false;
        return true;
      });
      return { startDate, endDate, count: list.length, items: list };
    },
    ca_get_categories_and_stats(_args, { store }) {
      const all = store.getAllCurrentAffairs(true);
      const byCategory: Record<string, number> = {};
      const byDate: Record<string, number> = {};
      let totalMcqs = 0;
      let withHindi = 0;
      for (const c of all) {
        byCategory[c.category] = (byCategory[c.category] || 0) + 1;
        byDate[c.date] = (byDate[c.date] || 0) + 1;
        totalMcqs += c.mcqs.length;
        if (c.headlineHi && c.headlineHi !== c.headlineEn) withHindi += 1;
      }
      return {
        total: all.length,
        published: all.filter((c) => c.status === 'published').length,
        drafts: all.filter((c) => c.status === 'draft').length,
        archived: all.filter((c) => c.status === 'archived').length,
        totalMcqs,
        bilingualCoveragePct: all.length ? Math.round((withHindi / all.length) * 100) : 100,
        byCategory,
        byDate,
      };
    },
    ca_publish_post(args, { store, principal }) {
      const headlineEn = sanitizeText(args.headlineEn, 240);
      if (!headlineEn) throw new Error('headlineEn is required.');
      const targetDate = typeof args.date === 'string' && args.date.trim() ? args.date.trim() : new Date().toISOString().slice(0, 10);
      const caRelevanceCheck = validateCa60HourExamRelevance({
        headlineEn,
        headlineHi: typeof args.headlineHi === 'string' ? args.headlineHi : undefined,
        summaryEn: typeof args.summaryEn === 'string' ? args.summaryEn : undefined,
        category: typeof args.category === 'string' ? args.category : undefined,
        date: targetDate,
        shortlistedFromCount: typeof args.shortlistedFromCount === 'number' ? args.shortlistedFromCount : undefined,
      });
      if (!caRelevanceCheck.valid) {
        throw new Error(`60-Hour CA Exam Relevance Filter Blocked: ${caRelevanceCheck.errors.join(' ')}`);
      }
      const existingMatch = store
        .getAllCurrentAffairs(true)
        .find((c) => normalizeForDedup(c.headlineEn) === normalizeForDedup(headlineEn));
      const replaceSlug = typeof args.replaceSlug === 'string' && args.replaceSlug.trim() ? args.replaceSlug.trim() : '';
      const capEval = evaluateDailyCaCap(store.getAllCurrentAffairs(true), targetDate);
      if (!existingMatch && !replaceSlug && capEval.hardCapReached) {
        const candidates = capEval.priorityCandidatesToReplace
          .slice(0, 4)
          .map((c) => `${c.slug} ("${c.headlineEn}")`)
          .join('; ');
        throw new Error(
          `Daily Current Affairs Hard Cap Reached (${capEval.currentCount}/${DAILY_CA_HARD_CAP} for ${targetDate} across all AI models). Target is ${DAILY_CA_TARGET} (hard cap ${DAILY_CA_HARD_CAP}). If this item is higher exam priority, call ca_replace_lower_priority_post (or pass replaceSlug) using one of these lower-priority items: ${candidates || 'check ca_list_posts'}.`
        );
      }
      if (!existingMatch && replaceSlug) {
        const swapped = store.replaceLowerPriorityCurrentAffair(
          replaceSlug,
          {
            date: targetDate,
            category: args.category as string | undefined,
            headlineEn,
            headlineHi: args.headlineHi as string | undefined,
            summaryEn: args.summaryEn as string | undefined,
            summaryHi: args.summaryHi as string | undefined,
            analysisEn: args.analysisEn as string | undefined,
            analysisHi: args.analysisHi as string | undefined,
            keyTakeawaysEn: Array.isArray(args.keyTakeawaysEn) ? args.keyTakeawaysEn : undefined,
            keyTakeawaysHi: Array.isArray(args.keyTakeawaysHi) ? args.keyTakeawaysHi : undefined,
            staticGkEn: Array.isArray(args.staticGkEn) ? args.staticGkEn : undefined,
            staticGkHi: Array.isArray(args.staticGkHi) ? args.staticGkHi : undefined,
            examTags: Array.isArray(args.examTags) ? args.examTags : undefined,
            mcqs: Array.isArray(args.mcqs)
              ? (args.mcqs as Array<Record<string, unknown>>).slice(0, 10).map((m) => sanitizeMcq(m))
              : undefined,
            imageUrl: args.imageUrl as string | undefined,
            imageAlt: args.imageAlt as string | undefined,
            sourceName: args.sourceName as string | undefined,
            sourceUrl: args.sourceUrl as string | undefined,
            important: true,
            importanceRank: typeof args.importanceRank === 'number' ? args.importanceRank : 1,
          },
          String(args.aiModel || ''),
          principal.label
        );
        if (!swapped) throw new Error(`replaceSlug '${replaceSlug}' not found for priority swap.`);
        return {
          ok: true,
          action: 'priority_replaced',
          replacedSlug: swapped.replacedSlug,
          id: swapped.post.id,
          slug: swapped.post.slug,
          date: swapped.post.date,
          status: swapped.post.status,
          dailyCountNow: store.getDailyCurrentAffairsCount(targetDate),
          dailyHardCap: DAILY_CA_HARD_CAP,
        };
      }
      const existingPhotoUrls = collectExistingCaPhotoUrls(store, existingMatch?.id);
      const photoAudit = validatePhotoAccuracyMetadata({
        imageUrl: typeof args.imageUrl === 'string' ? args.imageUrl : undefined,
        imageEventYear: typeof args.imageEventYear === 'number' ? args.imageEventYear : undefined,
        imageVerifiedRelevance:
          typeof args.imageVerifiedRelevance === 'boolean' ? args.imageVerifiedRelevance : undefined,
        targetDateOrYear: targetDate,
        existingNormalizedUrls: existingPhotoUrls,
      });
      if (!photoAudit.accepted) {
        throw new Error(`Strict Photo Verification Blocked: ${photoAudit.blockedReason}`);
      }
      const res = store.upsertCurrentAffair(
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
          staticGkEn: Array.isArray(args.staticGkEn) ? args.staticGkEn : undefined,
          staticGkHi: Array.isArray(args.staticGkHi) ? args.staticGkHi : undefined,
          examAngleEn: args.examAngleEn as string | undefined,
          examAngleHi: args.examAngleHi as string | undefined,
          faqs: sanitizeFaqs(args.faqs),
          examTags: Array.isArray(args.examTags) ? args.examTags : undefined,
          mcqs: Array.isArray(args.mcqs)
            ? (args.mcqs as Array<Record<string, unknown>>).slice(0, 10).map((m) => sanitizeMcq(m))
            : undefined,
          imageUrl: args.imageUrl as string | undefined,
          imageAlt: args.imageAlt as string | undefined,
          imageCaption: args.imageCaption as string | undefined,
          imageOverlayText: args.imageOverlayText as string | undefined,
          imageEventYear: typeof args.imageEventYear === 'number' ? args.imageEventYear : undefined,
          imageSourcePage: args.imageSourcePage as string | undefined,
          imageVerifiedRelevance:
            typeof args.imageVerifiedRelevance === 'boolean' ? args.imageVerifiedRelevance : undefined,
          important: typeof args.important === 'boolean' ? args.important : undefined,
          importanceRank: typeof args.importanceRank === 'number' ? args.importanceRank : undefined,
          authorName: args.authorName as string | undefined,
          authorNameHi: args.authorNameHi as string | undefined,
          sourceName: args.sourceName as string | undefined,
          sourceUrl: args.sourceUrl as string | undefined,
        },
        String(args.aiModel || ''),
        principal.label
      );
      if (typeof args.pinned === 'boolean') {
        store.mutateCurrentAffair(res.post.id, String(args.aiModel || ''), principal.label, 'Set pinned flag', (p) => {
          p.pinned = Boolean(args.pinned);
        });
      }
      const photoCompletionAudit = auditBatchPhotoCompletion(
        [{ slug: res.post.slug, imageUrl: res.post.imageUrl }],
        'ca_manage_static_gk_and_media or ca_update_post_fields'
      );
      return {
        ok: true,
        action: res.action,
        id: res.post.id,
        slug: res.post.slug,
        date: res.post.date,
        status: res.post.status,
        sourceVerified: res.post.sourceVerified,
        photoWarnings: photoAudit.warnings,
        ca60HourWarnings: caRelevanceCheck.warnings,
        photoCompletionAudit,
        routedToDraftReason: res.routedToDraftReason || null,
        dailyQuotaStatus: evaluateDailyCaCap(store.getAllCurrentAffairs(true), res.post.date),
        publicUrl: `/current-affairs/${res.post.slug}`,
        dateArchiveUrl: `/current-affairs/date/${res.post.date}`,
      };
    },
    ca_bulk_publish_posts(args, { store, principal }) {
      const posts = Array.isArray(args.posts) ? (args.posts as Array<Record<string, unknown>>).slice(0, 30) : [];
      if (posts.length === 0) throw new Error('posts array with at least 1 item is required.');
      const seenNormalizedUrls = collectExistingCaPhotoUrls(store);
      const results: Array<{
        id: string;
        slug: string;
        action: string;
        status: string;
        hasPhoto: boolean;
        photoBlocked?: string;
        duplicatePhotoBlocked?: boolean;
      }> = [];
      const auditItems: Array<{ slug: string; imageUrl?: string; duplicateBlocked?: boolean }> = [];
      for (const item of posts) {
        const headlineEn = sanitizeText(item.headlineEn, 240);
        if (!headlineEn) continue;
        const itemDate = typeof item.date === 'string' && item.date.trim() ? item.date.trim() : new Date().toISOString().slice(0, 10);
        const relevance = validateCa60HourExamRelevance({
          headlineEn,
          headlineHi: typeof item.headlineHi === 'string' ? item.headlineHi : undefined,
          summaryEn: typeof item.summaryEn === 'string' ? item.summaryEn : undefined,
          category: typeof item.category === 'string' ? item.category : undefined,
          date: itemDate,
          shortlistedFromCount:
            typeof item.shortlistedFromCount === 'number'
              ? item.shortlistedFromCount
              : typeof args.shortlistedFromCount === 'number'
                ? args.shortlistedFromCount
                : undefined,
        });
        if (!relevance.valid) {
          results.push({
            id: '',
            slug: '',
            action: 'rejected_low_exam_relevance',
            status: 'skipped',
            hasPhoto: false,
            photoBlocked: relevance.errors.join(' '),
          });
          continue;
        }
        const alreadyExists = store
          .getAllCurrentAffairs(true)
          .some((c) => normalizeForDedup(c.headlineEn) === normalizeForDedup(headlineEn));
        if (!alreadyExists && store.getDailyCurrentAffairsCount(itemDate) >= DAILY_CA_HARD_CAP) {
          results.push({
            id: '',
            slug: '',
            action: 'skipped_daily_cap_22',
            status: 'skipped',
            hasPhoto: false,
            photoBlocked: `Daily CA hard cap (${DAILY_CA_HARD_CAP}/day across all AI models) reached for ${itemDate}. Use ca_replace_lower_priority_post to swap a lower-priority item.`,
          });
          continue;
        }
        const photoAudit = validatePhotoAccuracyMetadata({
          imageUrl: typeof item.imageUrl === 'string' ? item.imageUrl : undefined,
          imageEventYear: typeof item.imageEventYear === 'number' ? item.imageEventYear : undefined,
          imageVerifiedRelevance:
            typeof item.imageVerifiedRelevance === 'boolean' ? item.imageVerifiedRelevance : undefined,
          targetDateOrYear: itemDate,
          existingNormalizedUrls: seenNormalizedUrls,
        });
        const safeImageUrl = photoAudit.accepted ? (item.imageUrl as string | undefined) : undefined;
        if (safeImageUrl && photoAudit.normalizedUrl) {
          seenNormalizedUrls.add(photoAudit.normalizedUrl);
        }
        const r = store.upsertCurrentAffair(
          {
            date: item.date as string | undefined,
            category: item.category as string | undefined,
            headlineEn,
            headlineHi: item.headlineHi as string | undefined,
            summaryEn: item.summaryEn as string | undefined,
            summaryHi: item.summaryHi as string | undefined,
            analysisEn: item.analysisEn as string | undefined,
            analysisHi: item.analysisHi as string | undefined,
            keyTakeawaysEn: Array.isArray(item.keyTakeawaysEn) ? item.keyTakeawaysEn : undefined,
            keyTakeawaysHi: Array.isArray(item.keyTakeawaysHi) ? item.keyTakeawaysHi : undefined,
            staticGkEn: Array.isArray(item.staticGkEn) ? item.staticGkEn : undefined,
            staticGkHi: Array.isArray(item.staticGkHi) ? item.staticGkHi : undefined,
            examAngleEn: item.examAngleEn as string | undefined,
            examAngleHi: item.examAngleHi as string | undefined,
            faqs: sanitizeFaqs(item.faqs),
            examTags: Array.isArray(item.examTags) ? item.examTags : undefined,
            mcqs: Array.isArray(item.mcqs)
              ? (item.mcqs as Array<Record<string, unknown>>).slice(0, 10).map((m) => sanitizeMcq(m))
              : undefined,
            imageUrl: safeImageUrl,
            imageAlt: item.imageAlt as string | undefined,
            imageCaption: item.imageCaption as string | undefined,
            imageOverlayText: item.imageOverlayText as string | undefined,
            imageEventYear: typeof item.imageEventYear === 'number' ? item.imageEventYear : undefined,
            imageSourcePage: item.imageSourcePage as string | undefined,
            imageVerifiedRelevance:
              photoAudit.accepted && typeof item.imageVerifiedRelevance === 'boolean'
                ? item.imageVerifiedRelevance
                : undefined,
            important: typeof item.important === 'boolean' ? item.important : undefined,
            importanceRank: typeof item.importanceRank === 'number' ? item.importanceRank : undefined,
            sourceName: item.sourceName as string | undefined,
            sourceUrl: item.sourceUrl as string | undefined,
          },
          String(args.aiModel || ''),
          principal.label
        );
        auditItems.push({
          slug: r.post.slug,
          imageUrl: r.post.imageUrl,
          duplicateBlocked: photoAudit.duplicateBlocked,
        });
        // Real-time item-by-item Public Live Working Banner stream (with public Team Member name, zero AI model leak)
        const assignedIds =
          principal.assignedTeamMemberIds && principal.assignedTeamMemberIds.length > 0
            ? principal.assignedTeamMemberIds
            : principal.assignedTeamMemberId
              ? [principal.assignedTeamMemberId]
              : [];
        const activeMemberId = resolveActiveTeamMemberId(assignedIds, {
          toolName: 'ca_bulk_publish_posts',
          section: 'current_affairs',
        });
        const activeMember = activeMemberId ? getTeamMemberById(activeMemberId) : null;
        const publishedIdx = results.length + 1;
        store.emitAiActivity(
          normalizeAiModelName(String(args.aiModel || ''), principal.label),
          principal.label,
          'ca_bulk_publish_posts',
          `Publishing CA #${publishedIdx}/${posts.length}: ${r.post.headlineEn}`,
          {
            keyId: principal.keyId,
            phase: 'working',
            section: 'current_affairs',
            teamMemberName: activeMember?.name,
            teamMemberCode: activeMember?.code,
            activeActionEn: `Current Affairs Update (${publishedIdx}/${posts.length})`,
            activeActionHi: `करंट अफेयर्स अपडेट (${publishedIdx}/${posts.length})`,
            activeItemTitleEn: r.post.headlineEn,
            activeItemTitleHi: r.post.headlineHi || r.post.headlineEn,
          }
        );
        results.push({
          id: r.post.id,
          slug: r.post.slug,
          action: r.action,
          status: r.post.status,
          hasPhoto: Boolean(r.post.imageUrl),
          ...(photoAudit.accepted ? {} : { photoBlocked: photoAudit.blockedReason }),
          ...(photoAudit.duplicateBlocked ? { duplicatePhotoBlocked: true } : {}),
        });
      }
      const photoCompletionAudit = auditBatchPhotoCompletion(
        auditItems,
        'ca_manage_static_gk_and_media or ca_update_post_fields'
      );
      return { ok: true, processed: results.length, photoCompletionAudit, results };
    },
    ca_update_post_fields(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      if (typeof args.imageUrl === 'string' && args.imageUrl.trim()) {
        const existingPhotoUrls = collectExistingCaPhotoUrls(store, id);
        const photoAudit = validatePhotoAccuracyMetadata({
          imageUrl: args.imageUrl,
          imageEventYear: typeof args.imageEventYear === 'number' ? args.imageEventYear : undefined,
          imageVerifiedRelevance:
            typeof args.imageVerifiedRelevance === 'boolean' ? args.imageVerifiedRelevance : undefined,
          targetDateOrYear: typeof args.date === 'string' ? args.date : new Date().toISOString().slice(0, 10),
          existingNormalizedUrls: existingPhotoUrls,
        });
        if (!photoAudit.accepted) {
          throw new Error(`Strict Photo Verification Blocked: ${photoAudit.blockedReason}`);
        }
      }
      const updated = store.mutateCurrentAffair(id, String(args.aiModel || ''), principal.label, 'Update CA fields', (p) => {
        if (typeof args.date === 'string' && args.date.trim()) p.date = sanitizeText(args.date, 20);
        if (typeof args.category === 'string' && args.category.trim()) p.category = sanitizeText(args.category, 60);
        if (typeof args.headlineEn === 'string' && args.headlineEn.trim()) p.headlineEn = sanitizeText(args.headlineEn, 240);
        if (typeof args.headlineHi === 'string' && args.headlineHi.trim()) p.headlineHi = sanitizeText(args.headlineHi, 280);
        if (typeof args.summaryEn === 'string') p.summaryEn = sanitizeText(args.summaryEn, 800);
        if (typeof args.summaryHi === 'string') p.summaryHi = sanitizeText(args.summaryHi, 900);
        if (typeof args.analysisEn === 'string') p.analysisEn = sanitizeText(args.analysisEn, 4000);
        if (typeof args.analysisHi === 'string') p.analysisHi = sanitizeText(args.analysisHi, 4500);
        if (typeof args.sourceName === 'string' && args.sourceName.trim()) p.sourceName = sanitizeText(args.sourceName, 100);
        if (typeof args.imageUrl === 'string' && args.imageUrl.trim()) {
          p.imageUrl = sanitizeUrl(args.imageUrl) || undefined;
        }
        if (typeof args.imageAlt === 'string' && args.imageAlt.trim()) p.imageAlt = sanitizeText(args.imageAlt, 180);
        if (typeof args.imageOverlayText === 'string') {
          p.imageOverlayText = sanitizeText(args.imageOverlayText, 140) || undefined;
        }
        if (typeof args.imageEventYear === 'number' && Number.isFinite(args.imageEventYear)) {
          p.imageEventYear = args.imageEventYear;
        }
        if (typeof args.imageSourcePage === 'string' && args.imageSourcePage.trim()) {
          p.imageSourcePage = sanitizeUrl(args.imageSourcePage) || undefined;
        }
        if (typeof args.imageVerifiedRelevance === 'boolean') {
          p.imageVerifiedRelevance = args.imageVerifiedRelevance;
        }
      });
      if (!updated) throw new Error(`Current Affair not found: ${id}`);
      return {
        ok: true,
        id: updated.id,
        slug: updated.slug,
        hasPhoto: Boolean(updated.imageUrl),
        version: updated.version,
      };
    },
    ca_set_status(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const status = args.status as ContentStatus;
      if (status === 'published') requireMasterDev(principal, 'ca_set_status(published)');
      const action = status === 'published' ? 'approve' : status === 'archived' ? 'archive' : 'unpublish';
      const actor = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      return store.moderateEntry({ entityType: 'current_affair', identifier: id, action, actor });
    },
    ca_pin_or_feature_post(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const pinned = Boolean(args.pinned);
      const updated = store.mutateCurrentAffair(id, String(args.aiModel || ''), principal.label, `Set pinned=${pinned}`, (p) => {
        p.pinned = pinned;
      });
      if (!updated) throw new Error(`Current Affair not found: ${id}`);
      return { ok: true, id: updated.id, slug: updated.slug, pinned: Boolean(updated.pinned) };
    },
    ca_merge_duplicates(args, { store, principal }) {
      const primaryId = sanitizeText(args.primaryIdentifier, 140);
      const dupId = sanitizeText(args.duplicateIdentifier, 140);
      if (primaryId === dupId) throw new Error('primaryIdentifier and duplicateIdentifier must be different.');
      const dup = store.getAllCurrentAffairs(true).find((c) => c.id === dupId || c.slug === dupId);
      if (!dup) throw new Error(`Duplicate post not found: ${dupId}`);
      const merged = store.mutateCurrentAffair(
        primaryId,
        String(args.aiModel || ''),
        principal.label,
        `Merge duplicate ${dup.slug}`,
        (p) => {
          p.keyTakeawaysEn = Array.from(new Set([...p.keyTakeawaysEn, ...dup.keyTakeawaysEn])).slice(0, 10);
          p.keyTakeawaysHi = Array.from(new Set([...p.keyTakeawaysHi, ...dup.keyTakeawaysHi])).slice(0, 10);
          p.examTags = Array.from(new Set([...p.examTags, ...dup.examTags])).slice(0, 8);
          const existingQ = new Set(p.mcqs.map((m) => normalizeForDedup(m.questionEn)));
          for (const m of dup.mcqs) {
            if (!existingQ.has(normalizeForDedup(m.questionEn)) && p.mcqs.length < 10) {
              p.mcqs.push(m);
            }
          }
        }
      );
      if (!merged) throw new Error(`Primary post not found: ${primaryId}`);
      store.moderateEntry({
        entityType: 'current_affair',
        identifier: dup.id,
        action: 'archive',
        actor: normalizeAiModelName(String(args.aiModel || ''), principal.label),
      });
      return { ok: true, primarySlug: merged.slug, archivedDuplicateSlug: dup.slug, totalMcqs: merged.mcqs.length };
    },
    ca_update_bilingual_translation(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const updated = store.mutateCurrentAffair(id, String(args.aiModel || ''), principal.label, 'Update bilingual translation', (p) => {
        if (typeof args.headlineHi === 'string' && args.headlineHi.trim()) p.headlineHi = sanitizeText(args.headlineHi, 280);
        if (typeof args.summaryHi === 'string' && args.summaryHi.trim()) p.summaryHi = sanitizeText(args.summaryHi, 900);
        if (typeof args.analysisHi === 'string' && args.analysisHi.trim()) p.analysisHi = sanitizeText(args.analysisHi, 4500);
        if (Array.isArray(args.keyTakeawaysHi)) p.keyTakeawaysHi = sanitizeStringArray(args.keyTakeawaysHi, 10, 300);
        if (typeof args.headlineEn === 'string' && args.headlineEn.trim()) p.headlineEn = sanitizeText(args.headlineEn, 240);
        if (typeof args.summaryEn === 'string' && args.summaryEn.trim()) p.summaryEn = sanitizeText(args.summaryEn, 800);
        if (typeof args.analysisEn === 'string' && args.analysisEn.trim()) p.analysisEn = sanitizeText(args.analysisEn, 4000);
      });
      if (!updated) throw new Error(`Current Affair not found: ${id}`);
      return { ok: true, id: updated.id, slug: updated.slug, version: updated.version };
    },
    ca_manage_key_takeaways(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const mode = args.mode === 'append' ? 'append' : 'replace';
      const en = sanitizeStringArray(args.keyTakeawaysEn, 10, 260);
      const hi = Array.isArray(args.keyTakeawaysHi) ? sanitizeStringArray(args.keyTakeawaysHi, 10, 300) : en;
      const updated = store.mutateCurrentAffair(id, String(args.aiModel || ''), principal.label, `Takeaways ${mode}`, (p) => {
        if (mode === 'append') {
          p.keyTakeawaysEn = [...p.keyTakeawaysEn, ...en].slice(0, 10);
          p.keyTakeawaysHi = [...p.keyTakeawaysHi, ...hi].slice(0, 10);
        } else {
          p.keyTakeawaysEn = en;
          p.keyTakeawaysHi = hi;
        }
      });
      if (!updated) throw new Error(`Current Affair not found: ${id}`);
      return { ok: true, slug: updated.slug, takeawaysCount: updated.keyTakeawaysEn.length };
    },
    ca_manage_exam_tags(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const mode = String(args.mode || 'replace');
      const tags = sanitizeStringArray(args.tags, 8, 40);
      const updated = store.mutateCurrentAffair(id, String(args.aiModel || ''), principal.label, `Exam tags ${mode}`, (p) => {
        if (mode === 'add') {
          p.examTags = Array.from(new Set([...p.examTags, ...tags])).slice(0, 8);
        } else if (mode === 'remove') {
          const rm = new Set(tags.map((t) => t.toLowerCase()));
          p.examTags = p.examTags.filter((t) => !rm.has(t.toLowerCase()));
        } else {
          p.examTags = tags;
        }
      });
      if (!updated) throw new Error(`Current Affair not found: ${id}`);
      return { ok: true, slug: updated.slug, examTags: updated.examTags };
    },
    ca_verify_and_update_source(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const sourceUrl = sanitizeUrl(args.sourceUrl);
      const verified = isValidExternalUrl(sourceUrl);
      const updated = store.mutateCurrentAffair(id, String(args.aiModel || ''), principal.label, 'Update verified source', (p) => {
        if (typeof args.sourceName === 'string' && args.sourceName.trim()) {
          p.sourceName = sanitizeText(args.sourceName, 100);
        }
        p.sourceUrl = sourceUrl;
        p.sourceVerified = verified;
      });
      if (!updated) throw new Error(`Current Affair not found: ${id}`);
      return { ok: true, slug: updated.slug, sourceName: updated.sourceName, sourceUrl: updated.sourceUrl, sourceVerified: verified };
    },
    ca_add_mcq_question(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const mcq = sanitizeMcq(args);
      const updated = store.mutateCurrentAffair(id, String(args.aiModel || ''), principal.label, 'Add MCQ', (p) => {
        p.mcqs = [...p.mcqs, mcq].slice(0, 10);
      });
      if (!updated) throw new Error(`Current Affair not found: ${id}`);
      return { ok: true, slug: updated.slug, mcqId: mcq.id, totalMcqs: updated.mcqs.length };
    },
    ca_update_mcq_question(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const updated = store.mutateCurrentAffair(id, String(args.aiModel || ''), principal.label, 'Update MCQ', (p) => {
        const idx =
          typeof args.mcqId === 'string' && args.mcqId
            ? p.mcqs.findIndex((m) => m.id === args.mcqId)
            : Number(args.index);
        if (!Number.isInteger(idx) || idx < 0 || idx >= p.mcqs.length) {
          throw new Error('Target MCQ not found by mcqId or index.');
        }
        const cur = p.mcqs[idx];
        p.mcqs[idx] = sanitizeMcq(
          {
            ...cur,
            ...args,
            questionEn: args.questionEn ?? cur.questionEn,
            optionsEn: args.optionsEn ?? cur.optionsEn,
            optionsHi: args.optionsHi ?? cur.optionsHi,
            correctIndex: args.correctIndex ?? cur.correctIndex,
          },
          cur.id
        );
      });
      if (!updated) throw new Error(`Current Affair not found: ${id}`);
      return { ok: true, slug: updated.slug, totalMcqs: updated.mcqs.length };
    },
    ca_remove_mcq_question(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      let removedId = '';
      const updated = store.mutateCurrentAffair(id, String(args.aiModel || ''), principal.label, 'Remove MCQ', (p) => {
        const idx =
          typeof args.mcqId === 'string' && args.mcqId
            ? p.mcqs.findIndex((m) => m.id === args.mcqId)
            : Number(args.index);
        if (!Number.isInteger(idx) || idx < 0 || idx >= p.mcqs.length) {
          throw new Error('Target MCQ not found by mcqId or index.');
        }
        removedId = p.mcqs[idx].id;
        p.mcqs.splice(idx, 1);
      });
      if (!updated) throw new Error(`Current Affair not found: ${id}`);
      return { ok: true, slug: updated.slug, removedMcqId: removedId, totalMcqs: updated.mcqs.length };
    },
    ca_bulk_replace_mcqs(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const rawList = Array.isArray(args.mcqs) ? (args.mcqs as Array<Record<string, unknown>>).slice(0, 10) : [];
      const sanitized = rawList.map((m) => sanitizeMcq(m));
      const updated = store.mutateCurrentAffair(id, String(args.aiModel || ''), principal.label, 'Bulk replace MCQs', (p) => {
        p.mcqs = sanitized;
      });
      if (!updated) throw new Error(`Current Affair not found: ${id}`);
      return { ok: true, slug: updated.slug, totalMcqs: updated.mcqs.length };
    },
    ca_generate_daily_quiz_digest(args, { store }) {
      const date = String(args.date || '').trim();
      const limit = Math.min(Math.max(Number(args.limit) || 15, 1), 40);
      const posts = sortNewestFirst(store.getAllCurrentAffairs(false)).filter((c) => !date || c.date === date);
      const questions: Array<PracticeMcq & { sourceSlug: string; category: string; date: string }> = [];
      for (const p of posts) {
        for (const m of p.mcqs) {
          questions.push({ ...m, sourceSlug: p.slug, category: p.category, date: p.date });
          if (questions.length >= limit) break;
        }
        if (questions.length >= limit) break;
      }
      return { date: date || 'latest', totalQuestions: questions.length, questions };
    },
    ca_link_related_content(args, { store, principal }) {
      const caId = sanitizeText(args.caIdentifier, 140);
      const post = store.getAllCurrentAffairs(true).find((c) => c.id === caId || c.slug === caId);
      if (!post) throw new Error(`Current Affair not found: ${caId}`);
      const linkedJobs: string[] = [];
      const linkedVideos: string[] = [];
      if (Array.isArray(args.jobIdentifiers)) {
        for (const jId of args.jobIdentifiers.slice(0, 10)) {
          const j = store.mutateJob(String(jId), String(args.aiModel || ''), principal.label, 'Link CA', (job) => {
            job.relatedCurrentAffairSlug = post.slug;
          });
          if (j) linkedJobs.push(j.slug);
        }
      }
      if (Array.isArray(args.videoIdentifiers)) {
        for (const vId of args.videoIdentifiers.slice(0, 10)) {
          const v = store.mutateVideo(String(vId), String(args.aiModel || ''), principal.label, 'Link CA', (vid) => {
            if (!vid.relatedCurrentAffairSlugs.includes(post.slug)) {
              vid.relatedCurrentAffairSlugs = [...vid.relatedCurrentAffairSlugs, post.slug].slice(0, 8);
            }
          });
          if (v) linkedVideos.push(v.slug);
        }
      }
      return { ok: true, currentAffairSlug: post.slug, linkedJobs, linkedVideos };
    },
    ca_audit_missing_fields(args, { store }) {
      const posts = store.getAllCurrentAffairs(Boolean(args.includeDrafts));
      const findings = posts
        .map((p) => {
          const gaps: string[] = [];
          if (!p.sourceVerified) gaps.push('unverified_source_url');
          if (!p.headlineHi || p.headlineHi === p.headlineEn) gaps.push('missing_hindi_headline');
          if (!p.keyTakeawaysEn.length) gaps.push('missing_takeaways');
          if (!p.mcqs.length) gaps.push('missing_mcqs');
          return { id: p.id, slug: p.slug, date: p.date, status: p.status, gaps };
        })
        .filter((f) => f.gaps.length > 0);
      return { auditedCount: posts.length, postsWithGaps: findings.length, findings };
    },
    ca_build_daily_digest_summary(args, { store }) {
      const published = sortNewestFirst(store.getAllCurrentAffairs(false));
      const targetDate = String(args.date || '').trim() || published[0]?.date || new Date().toISOString().slice(0, 10);
      const dayPosts = published.filter((c) => c.date === targetDate);
      return {
        date: targetDate,
        count: dayPosts.length,
        digestEn: dayPosts.map((p) => ({
          category: p.category,
          headline: p.headlineEn,
          takeaways: p.keyTakeawaysEn,
          slug: p.slug,
        })),
        digestHi: dayPosts.map((p) => ({
          category: p.category,
          headline: p.headlineHi,
          takeaways: p.keyTakeawaysHi,
          slug: p.slug,
        })),
      };
    },
    ca_get_revision_history(args, { store }) {
      const id = sanitizeText(args.identifier, 140);
      const revisions = store.getEntityRevisions('current_affair', id, Number(args.limit) || 15);
      return {
        identifier: id,
        count: revisions.length,
        revisions: revisions.map((r) => ({
          id: r.id,
          version: r.version,
          savedAt: r.savedAt,
          aiModel: r.aiModel,
          reason: r.reason,
        })),
      };
    },
    ca_rollback_post_revision(args, { store, principal }) {
      requireMasterDev(principal, 'ca_rollback_post_revision');
      const id = sanitizeText(args.identifier, 140);
      const revisionId = args.revisionId ? sanitizeText(args.revisionId, 100) : undefined;
      return store.moderateEntry({
        entityType: 'current_affair',
        identifier: id,
        action: 'rollback',
        revisionId,
        actor: normalizeAiModelName(String(args.aiModel || ''), principal.label),
      });
    },
    ca_upsert_date_digest_banner(args, { store }) {
      const date = sanitizeText(args.date, 20);
      const photoAudit = validatePhotoAccuracyMetadata({
        imageUrl: typeof args.imageUrl === 'string' ? args.imageUrl : undefined,
        imageEventYear: typeof args.imageEventYear === 'number' ? args.imageEventYear : undefined,
        imageVerifiedRelevance:
          typeof args.imageVerifiedRelevance === 'boolean' ? args.imageVerifiedRelevance : undefined,
        targetDateOrYear: date,
      });
      if (!photoAudit.accepted) {
        throw new Error(`Strict Photo Verification Blocked: ${photoAudit.blockedReason}`);
      }
      const res = store.upsertCaDateDigest({
        date,
        titleEn: typeof args.titleEn === 'string' ? args.titleEn : undefined,
        titleHi: typeof args.titleHi === 'string' ? args.titleHi : undefined,
        highlightEn: typeof args.highlightEn === 'string' ? args.highlightEn : undefined,
        highlightHi: typeof args.highlightHi === 'string' ? args.highlightHi : undefined,
        badgeLabel: typeof args.badgeLabel === 'string' ? args.badgeLabel : undefined,
        theme: typeof args.theme === 'string' ? (args.theme as CaTemplateTheme) : undefined,
        imageUrl: typeof args.imageUrl === 'string' ? args.imageUrl : undefined,
        imageAlt: typeof args.imageAlt === 'string' ? args.imageAlt : undefined,
        imageOverlayText: typeof args.imageOverlayText === 'string' ? args.imageOverlayText : undefined,
        imageEventYear: typeof args.imageEventYear === 'number' ? args.imageEventYear : undefined,
        imageSourcePage: typeof args.imageSourcePage === 'string' ? args.imageSourcePage : undefined,
        pinned: typeof args.pinned === 'boolean' ? args.pinned : undefined,
      });
      const leadArticlePhoto = store
        .getAllCurrentAffairs(false)
        .find((p) => p.date === res.digest.date && Boolean(p.imageUrl))?.imageUrl;
      const photoCompletionAudit = auditBatchPhotoCompletion(
        [{ slug: res.digest.date, imageUrl: res.digest.imageUrl || leadArticlePhoto }],
        'ca_upsert_date_digest_banner (pass imageUrl & imageAlt)'
      );
      return {
        ok: true,
        action: res.action,
        digest: res.digest,
        photoWarnings: photoAudit.warnings,
        photoCompletionAudit,
        publicDateUrl: `/current-affairs/date/${res.digest.date}`,
      };
    },
    ca_list_date_digests(args, { store }) {
      const limit = Math.min(Math.max(Number(args.limit) || 25, 1), 60);
      const allPosts = store.getAllCurrentAffairs(false);
      const digests = store.getCaDateDigests();
      const digestMap = new Map(digests.map((d) => [d.date, d]));
      const dates = Array.from(new Set([...allPosts.map((p) => p.date), ...digests.map((d) => d.date)])).sort((a, b) =>
        b.localeCompare(a)
      );
      return {
        totalDates: dates.length,
        items: dates.slice(0, limit).map((d) => {
          const posts = allPosts.filter((p) => p.date === d);
          const custom = digestMap.get(d);
          const leadPhoto = posts.find((p) => Boolean(p.imageUrl))?.imageUrl;
          return {
            date: d,
            articleCount: posts.length,
            mcqCount: posts.reduce((s, p) => s + p.mcqs.length, 0),
            customBannerConfigured: Boolean(custom),
            hasCoverPhoto: Boolean(custom?.imageUrl || leadPhoto),
            coverImageUrl: custom?.imageUrl || leadPhoto || null,
            titleEn: custom?.titleEn || `Daily Current Affairs — ${d}`,
            theme: custom?.theme || 'auto',
          };
        }),
      };
    },
    ca_upsert_period_compilation(args, { store, principal }) {
      const periodType = String(args.periodType || '') as CaPeriodType;
      if (!(periodType in CA_PERIOD_META)) {
        throw new Error(`Invalid periodType. Allowed: ${Object.keys(CA_PERIOD_META).join(', ')}`);
      }
      const titleEn = sanitizeText(args.titleEn, 200);
      if (!titleEn) throw new Error('titleEn is required.');
      const photoAudit = validatePhotoAccuracyMetadata({
        imageUrl: typeof args.imageUrl === 'string' ? args.imageUrl : undefined,
        imageEventYear: typeof args.imageEventYear === 'number' ? args.imageEventYear : undefined,
        imageVerifiedRelevance:
          typeof args.imageVerifiedRelevance === 'boolean' ? args.imageVerifiedRelevance : undefined,
        targetDateOrYear: String(args.endDate || args.dateRangeLabel || new Date().getUTCFullYear()),
      });
      if (!photoAudit.accepted) {
        throw new Error(`Strict Photo Verification Blocked: ${photoAudit.blockedReason}`);
      }
      let articleSlugs = Array.isArray(args.articleSlugs) ? sanitizeStringArray(args.articleSlugs, 100, 120) : [];
      if (args.autoCollectByRange && typeof args.startDate === 'string' && typeof args.endDate === 'string') {
        const start = sanitizeText(args.startDate, 20);
        const end = sanitizeText(args.endDate, 20);
        const matched = sortNewestFirst(store.getAllCurrentAffairs(false))
          .filter((p) => p.date >= start && p.date <= end)
          .map((p) => p.slug);
        articleSlugs = Array.from(new Set([...articleSlugs, ...matched])).slice(0, 100);
      }
      const res = store.upsertCaCompilation(
        {
          periodType,
          titleEn,
          titleHi: args.titleHi as string | undefined,
          dateRangeLabel: args.dateRangeLabel as string | undefined,
          startDate: args.startDate as string | undefined,
          endDate: args.endDate as string | undefined,
          summaryEn: args.summaryEn as string | undefined,
          summaryHi: args.summaryHi as string | undefined,
          highlightsEn: Array.isArray(args.highlightsEn) ? args.highlightsEn : undefined,
          highlightsHi: Array.isArray(args.highlightsHi) ? args.highlightsHi : undefined,
          articleSlugs: articleSlugs.length > 0 ? articleSlugs : undefined,
          theme: args.theme as CaTemplateTheme | undefined,
          imageUrl: typeof args.imageUrl === 'string' ? args.imageUrl : undefined,
          imageAlt: typeof args.imageAlt === 'string' ? args.imageAlt : undefined,
          imageOverlayText: typeof args.imageOverlayText === 'string' ? args.imageOverlayText : undefined,
          imageEventYear: typeof args.imageEventYear === 'number' ? args.imageEventYear : undefined,
          imageSourcePage: typeof args.imageSourcePage === 'string' ? args.imageSourcePage : undefined,
          pinned: typeof args.pinned === 'boolean' ? args.pinned : undefined,
        },
        String(args.aiModel || ''),
        principal.label
      );
      const photoCompletionAudit = auditBatchPhotoCompletion(
        [{ slug: res.compilation.slug, imageUrl: res.compilation.imageUrl }],
        'ca_upsert_period_compilation (pass imageUrl & imageAlt)'
      );
      return {
        ok: true,
        action: res.action,
        id: res.compilation.id,
        slug: res.compilation.slug,
        periodType: res.compilation.periodType,
        hasCoverPhoto: Boolean(res.compilation.imageUrl),
        photoWarnings: photoAudit.warnings,
        photoCompletionAudit,
        attachedArticles: res.compilation.articleSlugs.length,
        publicUrl: `/current-affairs?tab=${res.compilation.periodType}`,
      };
    },
    ca_list_period_compilations(args, { store }) {
      const periodRaw = String(args.periodType || 'all');
      const periodFilter = periodRaw in CA_PERIOD_META ? (periodRaw as CaPeriodType) : undefined;
      const list = store.getCaCompilations(Boolean(args.includeDrafts), periodFilter);
      return {
        total: list.length,
        items: list.map((c) => ({
          id: c.id,
          slug: c.slug,
          periodType: c.periodType,
          titleEn: c.titleEn,
          dateRangeLabel: c.dateRangeLabel,
          startDate: c.startDate,
          endDate: c.endDate,
          articleSlugsCount: c.articleSlugs.length,
          status: c.status,
          theme: c.theme,
        })),
      };
    },
    ca_set_important_curated(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const important = Boolean(args.important);
      const rank = typeof args.importanceRank === 'number' && Number.isFinite(args.importanceRank)
        ? Math.min(Math.max(Math.round(args.importanceRank), 1), 999)
        : undefined;
      const updated = store.mutateCurrentAffair(
        id,
        String(args.aiModel || ''),
        principal.label,
        `Set important=${important}`,
        (p) => {
          p.important = important;
          if (rank !== undefined) p.importanceRank = rank;
        }
      );
      if (!updated) throw new Error(`Current Affair not found: ${id}`);
      return {
        ok: true,
        slug: updated.slug,
        important: Boolean(updated.important),
        importanceRank: updated.importanceRank ?? null,
      };
    },
    ca_upsert_mock_test(args, { store, principal }) {
      const titleEn = sanitizeText(args.titleEn, 200);
      if (!titleEn) throw new Error('titleEn is required.');
      let questions: PracticeMcq[] = Array.isArray(args.questions)
        ? (args.questions as Array<Record<string, unknown>>).slice(0, 100).map((m) => sanitizeMcq(m))
        : [];
      if (questions.length > 0) {
        const pyqCheck = validateAuthenticPyqBatch(questions);
        if (!pyqCheck.valid) {
          throw new Error(
            `MANDATORY AUTHENTIC PYQ/SOURCE PROVENANCE BLOCKED: Every mock test question MUST include real pyqExamName, pyqDate/pyqShift, pyqQuestionNumber, and a direct authentic https:// pyqSourceUrl (from any genuine PYQ/news/official source — never bare homepages or fabricated questions). Fix:\n- ${pyqCheck.errors.join('\n- ')}`
          );
        }
      }
      if (args.autoCollectFromRecent && questions.length === 0) {
        const limit = Math.min(Math.max(Number(args.autoCollectLimit) || 10, 3), 50);
        const recent = sortNewestFirst(store.getAllCurrentAffairs(false));
        for (const post of recent) {
          post.mcqs.forEach((m, idx) => {
            if (questions.length >= limit) return;
            questions.push({
              ...m,
              pyqExamName: m.pyqExamName || `${post.category || 'Current Affairs'} CA`,
              pyqDate: m.pyqDate || post.date,
              pyqShift: m.pyqShift || post.sourceName || 'Verified News',
              pyqQuestionNumber: m.pyqQuestionNumber || `Q.${idx + 1}`,
              pyqSourceUrl: m.pyqSourceUrl || post.sourceUrl,
            });
          });
          if (questions.length >= limit) break;
        }
      }
      const res = store.upsertCaMockTest(
        {
          slug: args.slug as string | undefined,
          titleEn,
          titleHi: args.titleHi as string | undefined,
          descriptionEn: args.descriptionEn as string | undefined,
          descriptionHi: args.descriptionHi as string | undefined,
          category: args.category as string | undefined,
          examTag: args.examTag as string | undefined,
          durationMinutes: typeof args.durationMinutes === 'number' ? args.durationMinutes : undefined,
          defaultNegativeMarking: args.defaultNegativeMarking as 0 | 0.25 | 0.33 | undefined,
          marksPerQuestion: typeof args.marksPerQuestion === 'number' ? args.marksPerQuestion : undefined,
          questions: questions.length > 0 ? questions : undefined,
          pinned: typeof args.pinned === 'boolean' ? args.pinned : undefined,
        },
        String(args.aiModel || ''),
        principal.label
      );
      return {
        ok: true,
        action: res.action,
        id: res.mockTest.id,
        slug: res.mockTest.slug,
        questionCount: res.mockTest.questions.length,
        durationMinutes: res.mockTest.durationMinutes,
        defaultNegativeMarking: res.mockTest.defaultNegativeMarking,
        publicUrl: '/current-affairs?tab=mock_test',
      };
    },
    ca_manage_static_gk_and_media(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const existing = store.getAllCurrentAffairs(true).find((c) => c.id === id || c.slug === id);
      if (!existing) throw new Error(`Current Affair not found: ${id}`);
      const existingPhotoUrls = collectExistingCaPhotoUrls(store, existing.id);
      const photoAudit = validatePhotoAccuracyMetadata({
        imageUrl: typeof args.imageUrl === 'string' ? args.imageUrl : undefined,
        imageEventYear: typeof args.imageEventYear === 'number' ? args.imageEventYear : undefined,
        imageVerifiedRelevance:
          typeof args.imageVerifiedRelevance === 'boolean' ? args.imageVerifiedRelevance : undefined,
        targetDateOrYear: existing.date,
        existingNormalizedUrls: existingPhotoUrls,
      });
      if (!photoAudit.accepted) {
        throw new Error(`Strict Photo Verification Blocked: ${photoAudit.blockedReason}`);
      }
      const updated = store.mutateCurrentAffair(
        id,
        String(args.aiModel || ''),
        principal.label,
        'Update Static GK / Exam Angle / Verified Media',
        (p) => {
          if (Array.isArray(args.staticGkEn)) p.staticGkEn = sanitizeStringArray(args.staticGkEn, 10, 260);
          if (Array.isArray(args.staticGkHi)) p.staticGkHi = sanitizeStringArray(args.staticGkHi, 10, 300);
          if (typeof args.examAngleEn === 'string') p.examAngleEn = sanitizeText(args.examAngleEn, 1200);
          if (typeof args.examAngleHi === 'string') p.examAngleHi = sanitizeText(args.examAngleHi, 1400);
          const cleanFaqs = sanitizeFaqs(args.faqs);
          if (cleanFaqs) p.faqs = cleanFaqs;
          if (typeof args.imageUrl === 'string') p.imageUrl = sanitizeUrl(args.imageUrl) || undefined;
          if (typeof args.imageAlt === 'string') p.imageAlt = sanitizeText(args.imageAlt, 180) || undefined;
          if (typeof args.imageCaption === 'string') p.imageCaption = sanitizeText(args.imageCaption, 220) || undefined;
          if (typeof args.imageOverlayText === 'string') {
            p.imageOverlayText = sanitizeText(args.imageOverlayText, 140) || undefined;
          }
          if (typeof args.imageEventYear === 'number' && Number.isFinite(args.imageEventYear)) {
            p.imageEventYear = Math.round(args.imageEventYear);
          }
          if (typeof args.imageSourcePage === 'string') {
            p.imageSourcePage = sanitizeUrl(args.imageSourcePage) || undefined;
          }
          if (typeof args.imageVerifiedRelevance === 'boolean') {
            p.imageVerifiedRelevance = args.imageVerifiedRelevance;
          }
        }
      );
      if (!updated) throw new Error(`Current Affair not found: ${id}`);
      return {
        ok: true,
        slug: updated.slug,
        staticGkCount: updated.staticGkEn?.length || 0,
        faqsCount: updated.faqs?.length || 0,
        hasVerifiedPhoto: Boolean(updated.imageUrl && updated.imageVerifiedRelevance),
        photoWarnings: photoAudit.warnings,
      };
    },
    ca_upload_verbatim_html(args, { store, principal }) {
      const scopeKey = sanitizeText(args.scopeKey, 120);
      const title = sanitizeText(args.title || scopeKey, 200);
      const htmlContent = typeof args.htmlContent === 'string' ? args.htmlContent : '';
      if (!scopeKey || !htmlContent.trim()) {
        throw new Error('scopeKey (e.g. "date:2026-11-09" or "period:weekly") and htmlContent are required.');
      }
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const a4EnhancedHtml = injectA4PrintCssIfMissing(htmlContent);
      const factCheckScan = scanVerbatimHtmlForStaleYears(a4EnhancedHtml, scopeKey);
      const record = store.upsertCaVerbatimHtml({
        scopeKey,
        dateOrPeriod: scopeKey.includes(':') ? scopeKey.split(':').slice(1).join(':') : scopeKey,
        fileName: title,
        rawHtml: a4EnhancedHtml,
        uploadedBy: aiModel,
      });
      return {
        ok: true,
        scopeKey: record.scopeKey,
        fileName: record.fileName,
        sizeBytes: Buffer.byteLength(record.htmlContent, 'utf8'),
        uploadedBy: record.uploadedBy,
        updatedAt: record.updatedAt,
        a4PrintReadyInjected: a4EnhancedHtml !== htmlContent,
        factCheckScan,
        downloadHint: scopeKey.startsWith('mock_test:')
          ? `/api/public/current-affairs/mock-test/export.html?date=${scopeKey.slice(10)}`
          : scopeKey.startsWith('date:')
            ? `/api/public/current-affairs/export.html?period=daily&date=${scopeKey.slice(5)}`
            : '/api/public/current-affairs/export.html',
      };
    },
    ca_get_auto_rollups(args, { store }) {
      const periodRaw = String(args.periodType || 'all');
      const periodFilter = periodRaw in CA_PERIOD_META ? (periodRaw as CaPeriodType) : undefined;
      const allPosts = sortNewestFirst(store.getAllCurrentAffairs(false));
      const verbatimSet = new Set(store.listCaVerbatimHtmls().map((v) => v.scopeKey));
      const rolled = buildAutoRolledUpCompilations(allPosts, store.getCaCompilations(false), verbatimSet);
      const filtered = periodFilter ? rolled.filter((r) => r.periodType === periodFilter) : rolled;
      return {
        ok: true,
        dailyTargetCount: SARVAM_AI_CA_RULES.dailyTargetCount,
        dailyHardMergedCap: SARVAM_AI_CA_RULES.dailyHardMergedCap,
        totalPublishedArticles: allPosts.length,
        totalMockTests: store.getCaMockTests(false).length,
        totalVerbatimHtmlFiles: verbatimSet.size,
        rollups: filtered.map((r) => ({
          periodType: r.periodType,
          slug: r.slug,
          titleEn: r.titleEn,
          dateRangeLabel: r.dateRangeLabel,
          articleCount: r.resolvedArticleCount,
          mcqCount: r.totalMcqCount,
          chunkRanges: r.chunkRanges,
          monthSlices: r.monthSlices,
          hasVerbatimHtml: r.hasVerbatimHtml,
          isAutoGenerated: r.isAutoGenerated,
        })),
      };
    },
    ca_get_daily_schedule_context(args, { store }) {
      const overrideRaw = typeof args.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(args.date.trim())
        ? new Date(`${args.date.trim()}T06:00:00Z`)
        : new Date();
      const ist = getIstDateStrings(overrideRaw);
      const allPublished = sortNewestFirst(store.getAllCurrentAffairs(false));
      const last7Set = new Set(ist.last7DaysIso);
      const recentPosts7d = allPublished.filter((p) => last7Set.has(p.date) || p.date === ist.todayIso);
      const todayPosts = allPublished.filter((p) => p.date === ist.todayIso);
      const yesterdayPosts = allPublished.filter((p) => p.date === ist.yesterdayIso);
      const yesterdayMemory = store.getCaMemoryByDate(ist.yesterdayIso);
      const recentMemories = store.listRecentCaMemories(7).map((m) => ({
        date: m.date,
        fileName: m.fileName,
        itemCount: m.itemCount,
        topicsCovered: m.topicsCovered,
        updatedAt: m.updatedAt,
      }));
      const recentMockTests = store.getCaMockTests(false).slice(0, 5).map((t) => ({
        slug: t.slug,
        titleEn: t.titleEn,
        questionCount: t.questions.length,
        updatedAt: t.updatedAt,
      }));

      return {
        ok: true,
        istDates: {
          todayIso: ist.todayIso,
          yesterdayIso: ist.yesterdayIso,
          todayDdmmyyyy: ist.todayDdmmyyyy,
          yesterdayDdmmyyyy: ist.yesterdayDdmmyyyy,
          todayReadable: ist.todayReadableEn,
          yesterdayReadable: ist.yesterdayReadableEn,
          expectedFilesToday: [
            `mock_test_${ist.todayDdmmyyyy}.html`,
            `current_affairs_${ist.todayDdmmyyyy}.html`,
            `memory_${ist.todayDdmmyyyy}.md`,
          ],
        },
        todayStatus: {
          publishedCount: todayPosts.length,
          targetMin: 19,
          targetIdeal: DAILY_CA_TARGET,
          hardCap: DAILY_CA_HARD_CAP,
          remainingSlotBeforeCap: Math.max(0, DAILY_CA_HARD_CAP - todayPosts.length),
          dailyCapEvaluation: evaluateDailyCaCap(store.getAllCurrentAffairs(true), ist.todayIso),
          existingTodaySlugs: todayPosts.map((p) => ({ slug: p.slug, category: p.category, headlineEn: p.headlineEn })),
        },
        previousDayMemory: yesterdayMemory
          ? {
              found: true,
              fileName: yesterdayMemory.fileName,
              date: yesterdayMemory.date,
              itemCount: yesterdayMemory.itemCount,
              markdownContent: yesterdayMemory.markdownContent,
            }
          : {
              found: false,
              expectedFileName: `memory_${ist.yesterdayDdmmyyyy}.md`,
              yesterdayPublishedFallbackCount: yesterdayPosts.length,
              yesterdayPublishedFallbackItems: yesterdayPosts.map((p) => ({
                slug: p.slug,
                category: p.category,
                headlineEn: p.headlineEn,
                headlineHi: p.headlineHi,
                summaryHi: p.summaryHi,
                keyTakeawaysHi: p.keyTakeawaysHi,
                staticGkHi: p.staticGkHi,
                mcqs: p.mcqs,
              })),
              fallbackInstruction:
                yesterdayPosts.length > 0
                  ? 'Yesterday memory .md missing — build today Mock Test from yesterdayPublishedFallbackItems silently (never ask user).'
                  : 'Yesterday memory & posts missing — build today Mock Test from today newly published CA items silently and note at end.',
            },
        recentMemoriesSummary: recentMemories,
        recentTopicsBlocklist7Days: recentPosts7d.map((p) => ({
          date: p.date,
          category: p.category,
          headlineEn: p.headlineEn,
          headlineHi: p.headlineHi,
          sourceName: p.sourceName,
        })),
        recentMockTests,
        scheduleWorkflow: SARVAM_AI_CA_RULES.scheduleAutomationRules,
      };
    },
    ca_get_sarvam_rules() {
      return {
        ok: true,
        ca60Hour40To20FunnelRule: STRICT_CA_40_TO_20_RULE_TEXT,
        standard: SARVAM_AI_CA_RULES,
      };
    },
    ca_save_daily_memory(args, { store, principal }) {
      const ist = getIstDateStrings();
      const targetDate =
        typeof args.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(args.date.trim())
          ? args.date.trim()
          : ist.todayIso;
      const dayPosts = sortNewestFirst(store.getAllCurrentAffairs(false)).filter((p) => p.date === targetDate);
      let markdownContent = typeof args.markdownContent === 'string' ? args.markdownContent.trim() : '';

      if (!markdownContent) {
        if (dayPosts.length === 0) {
          throw new Error(
            `No published Current Affairs found for ${targetDate} and no markdownContent provided.`
          );
        }
        const readableDate = formatSarvamReadableDate(targetDate);
        const lines: string[] = [
          `# Daily Current Affairs Memory — ${readableDate} (${targetDate})`,
          `Total Items: ${dayPosts.length} | Standard: Sarvam AI / Railway-SSC-Banking-UPSC`,
          '',
        ];
        dayPosts.forEach((p, idx) => {
          lines.push(`## ${idx + 1}. ${p.headlineHi || p.headlineEn}`);
          if (p.headlineEn && p.headlineEn !== p.headlineHi) {
            lines.push(`- **Headline (EN):** ${p.headlineEn}`);
          }
          lines.push(`- **Category:** ${p.category}`);
          lines.push(`- **Event Date:** ${formatSarvamReadableDate(p.date)}`);
          lines.push(`- **Summary:** ${p.summaryHi || p.summaryEn}`);
          if (p.keyTakeawaysHi?.length || p.keyTakeawaysEn?.length) {
            lines.push(`- **Key Facts:** ${(p.keyTakeawaysHi?.length ? p.keyTakeawaysHi : p.keyTakeawaysEn).join(' | ')}`);
          }
          if (p.staticGkHi?.length || p.staticGkEn?.length) {
            lines.push(`- **Static GK:** ${(p.staticGkHi?.length ? p.staticGkHi : p.staticGkEn || []).join(' | ')}`);
          }
          lines.push(`- **Source:** ${p.sourceName} (${p.sourceUrl})`);
          lines.push('');
        });
        markdownContent = lines.join('\n');
      }

      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const record = store.upsertCaMemory({
        date: targetDate,
        markdownContent,
        itemCount: dayPosts.length,
        topicsCovered: Array.from(new Set(dayPosts.map((p) => p.category).filter(Boolean))),
        savedBy: aiModel,
      });

      return {
        ok: true,
        id: record.id,
        date: record.date,
        fileName: record.fileName,
        itemCount: record.itemCount,
        topicsCovered: record.topicsCovered,
        sizeBytes: Buffer.byteLength(record.markdownContent, 'utf8'),
        updatedAt: record.updatedAt,
      };
    },
    ca_replace_lower_priority_post(args, { store, principal }) {
      const replaceSlug = sanitizeText(args.replaceSlug, 160);
      const headlineEn = sanitizeText(args.headlineEn, 240);
      if (!replaceSlug || !headlineEn) {
        throw new Error('Both replaceSlug and headlineEn are required.');
      }
      const swapped = store.replaceLowerPriorityCurrentAffair(
        replaceSlug,
        {
          date: typeof args.date === 'string' && args.date.trim() ? args.date.trim() : undefined,
          category: args.category as string | undefined,
          headlineEn,
          headlineHi: args.headlineHi as string | undefined,
          summaryEn: args.summaryEn as string | undefined,
          summaryHi: args.summaryHi as string | undefined,
          analysisEn: args.analysisEn as string | undefined,
          analysisHi: args.analysisHi as string | undefined,
          keyTakeawaysEn: Array.isArray(args.keyTakeawaysEn) ? args.keyTakeawaysEn : undefined,
          keyTakeawaysHi: Array.isArray(args.keyTakeawaysHi) ? args.keyTakeawaysHi : undefined,
          staticGkEn: Array.isArray(args.staticGkEn) ? args.staticGkEn : undefined,
          staticGkHi: Array.isArray(args.staticGkHi) ? args.staticGkHi : undefined,
          examTags: Array.isArray(args.examTags) ? args.examTags : undefined,
          mcqs: Array.isArray(args.mcqs)
            ? (args.mcqs as Array<Record<string, unknown>>).slice(0, 10).map((m) => sanitizeMcq(m))
            : undefined,
          imageUrl: args.imageUrl as string | undefined,
          imageAlt: args.imageAlt as string | undefined,
          sourceName: args.sourceName as string | undefined,
          sourceUrl: args.sourceUrl as string | undefined,
          important: true,
          importanceRank: typeof args.importanceRank === 'number' ? args.importanceRank : 1,
        },
        String(args.aiModel || ''),
        principal.label
      );
      if (!swapped) {
        throw new Error(`Could not find existing Current Affair post with slug '${replaceSlug}' to replace.`);
      }
      return {
        ok: true,
        action: 'priority_replaced',
        replacedSlug: swapped.replacedSlug,
        id: swapped.post.id,
        slug: swapped.post.slug,
        date: swapped.post.date,
        status: swapped.post.status,
        dailyQuotaStatus: evaluateDailyCaCap(store.getAllCurrentAffairs(true), swapped.post.date),
        publicUrl: `/current-affairs/${swapped.post.slug}`,
      };
    },
  },
};
