import { validatePhotoAccuracyMetadata } from '../../../shared/currentAffairs';
import type { ContentStatus, MockTestCategory, MockTestSection, PracticeMcq, SubjectContentType } from '../../../shared/types';
import { normalizeAiModelName, sanitizeStringArray, sanitizeText, sanitizeUrl } from '../../../shared/utils';
import { LATEX_AND_FIGURE_AUTHORING_RULE_TEXT, sanitizeFigureSvg } from '../../../shared/v24Rules';
import {
  MANDATORY_PRE_WORK_CHECKLIST_RULE_TEXT,
  MIX_LANGUAGE_ENGLISH_WORD_RULE_TEXT,
  VERBATIM_PDF_SOLUTION_RULE_TEXT,
} from '../../../shared/v25Rules';
import {
  NCERT_MAX_MEDIA_BLOCKS,
  NCERT_MIN_TARGET_PHOTOS,
  STRICT_NCERT_TEXTBOOK_MEDIA_RULE_TEXT,
  STRICT_SUBJECT_CROSS_TAB_RULE_TEXT,
  normalizeNcertCalloutBoxes,
  normalizeNcertMediaBlocks,
  validateNcertStudyDepth,
} from '../../../shared/v26Rules';
import {
  OFFICIAL_EXAM_BLUEPRINTS,
  STRICT_PYQ_SOURCE_AND_CHECKLIST_RULE_TEXT,
  buildDefaultSectionsForBlueprint,
  evaluateMockTestCompleteness,
  normalizeQuestionPyqProvenance,
  resolveOfficialExamBlueprint,
  validateAuthenticPyqBatch,
} from '../../../shared/pyqRules';
import { type McpToolBundle, sortNewestFirst } from './types';

function assertAuthenticStudyMediaUrls(params: {
  coverImageUrl?: string;
  imageUrl?: string;
  mediaBlocks?: Array<{ url?: string }>;
}): void {
  const seen = new Set<string>();
  const candidates: Array<{ label: string; url: string }> = [];
  if (params.coverImageUrl && params.coverImageUrl.trim()) {
    candidates.push({ label: 'coverImageUrl', url: params.coverImageUrl.trim() });
  }
  if (params.imageUrl && params.imageUrl.trim()) {
    candidates.push({ label: 'imageUrl', url: params.imageUrl.trim() });
  }
  for (let i = 0; i < (params.mediaBlocks || []).length; i += 1) {
    const u = String(params.mediaBlocks?.[i]?.url || '').trim();
    if (u) candidates.push({ label: `mediaBlocks[${i}].url`, url: u });
  }
  for (const item of candidates) {
    // Allow trusted local bundled static diagrams (/assets/...)
    if (item.url.startsWith('/')) continue;
    const audit = validatePhotoAccuracyMetadata({
      imageUrl: item.url,
      existingNormalizedUrls: seen,
    });
    if (!audit.accepted) {
      throw new Error(`Strict Authentic Photo Verification Blocked (${item.label}): ${audit.blockedReason}`);
    }
    seen.add(item.url.toLowerCase());
  }
}

function normalizeIncomingMcqs(rawMcqs: unknown): unknown[] | undefined {
  if (!Array.isArray(rawMcqs)) return undefined;
  return rawMcqs.map((m) => {
    if (!m || typeof m !== 'object') return m;
    const obj = m as Record<string, unknown>;
    const idx = typeof obj.correctIndex === 'number'
      ? obj.correctIndex
      : typeof obj.answerIndex === 'number'
        ? obj.answerIndex
        : 0;
    const safeSvg = typeof obj.figureSvg === 'string' ? sanitizeFigureSvg(obj.figureSvg) : undefined;
    const safeImg = typeof obj.figureImageUrl === 'string' ? sanitizeUrl(obj.figureImageUrl) || undefined : undefined;
    let safeTable: PracticeMcq['figureTable'] = undefined;
    if (obj.figureTable && typeof obj.figureTable === 'object') {
      const ft = obj.figureTable as { headers?: unknown; rows?: unknown };
      const headers = Array.isArray(ft.headers) ? ft.headers.slice(0, 10).map((h) => sanitizeText(h, 80)) : [];
      const rows = Array.isArray(ft.rows)
        ? ft.rows
            .slice(0, 15)
            .map((r) => (Array.isArray(r) ? r.slice(0, 10).map((c) => sanitizeText(c, 80)) : []))
            .filter((r) => r.length > 0)
        : [];
      if (headers.length > 0 && rows.length > 0) {
        safeTable = { headers, rows };
      }
    }
    const normPyq = normalizeQuestionPyqProvenance({
      questionEn: typeof obj.questionEn === 'string' ? obj.questionEn : undefined,
      questionHi: typeof obj.questionHi === 'string' ? obj.questionHi : undefined,
      pyqExamName: typeof obj.pyqExamName === 'string' ? sanitizeText(obj.pyqExamName, 90) : undefined,
      pyqDate: typeof obj.pyqDate === 'string' ? sanitizeText(obj.pyqDate, 40) : undefined,
      pyqShift: typeof obj.pyqShift === 'string' ? sanitizeText(obj.pyqShift, 40) : undefined,
      pyqQuestionNumber:
        obj.pyqQuestionNumber !== undefined && obj.pyqQuestionNumber !== null
          ? sanitizeText(String(obj.pyqQuestionNumber), 24)
          : undefined,
      pyqSourceUrl: typeof obj.pyqSourceUrl === 'string' ? sanitizeUrl(obj.pyqSourceUrl) || undefined : undefined,
      pyqSourceLabel: typeof obj.pyqSourceLabel === 'string' ? sanitizeText(obj.pyqSourceLabel, 60) : undefined,
    });
    return {
      ...obj,
      ...(normPyq.questionEn ? { questionEn: normPyq.questionEn } : {}),
      ...(normPyq.questionHi ? { questionHi: normPyq.questionHi } : {}),
      correctIndex: Math.min(Math.max(Math.floor(idx), 0), 3),
      ...(safeSvg ? { figureSvg: safeSvg } : { figureSvg: undefined }),
      ...(safeImg ? { figureImageUrl: safeImg } : { figureImageUrl: undefined }),
      ...(typeof obj.figureAlt === 'string' ? { figureAlt: sanitizeText(obj.figureAlt, 180) } : {}),
      ...(typeof obj.figureCaptionEn === 'string' ? { figureCaptionEn: sanitizeText(obj.figureCaptionEn, 220) } : {}),
      ...(typeof obj.figureCaptionHi === 'string' ? { figureCaptionHi: sanitizeText(obj.figureCaptionHi, 240) } : {}),
      ...(safeTable ? { figureTable: safeTable } : { figureTable: undefined }),
      ...(Array.isArray(obj.solutionStepsEn) ? { solutionStepsEn: sanitizeStringArray(obj.solutionStepsEn, 10, 360) } : {}),
      ...(Array.isArray(obj.solutionStepsHi) ? { solutionStepsHi: sanitizeStringArray(obj.solutionStepsHi, 10, 400) } : {}),
      ...(typeof obj.shortcutTipEn === 'string' ? { shortcutTipEn: sanitizeText(obj.shortcutTipEn, 320) } : {}),
      ...(typeof obj.shortcutTipHi === 'string' ? { shortcutTipHi: sanitizeText(obj.shortcutTipHi, 360) } : {}),
      ...(normPyq.pyqExamName ? { pyqExamName: normPyq.pyqExamName } : {}),
      ...(normPyq.pyqDate ? { pyqDate: normPyq.pyqDate } : {}),
      ...(normPyq.pyqShift ? { pyqShift: normPyq.pyqShift } : {}),
      ...(normPyq.pyqQuestionNumber ? { pyqQuestionNumber: normPyq.pyqQuestionNumber } : {}),
      ...(normPyq.pyqSourceUrl ? { pyqSourceUrl: normPyq.pyqSourceUrl } : {}),
      ...(normPyq.pyqSourceLabel ? { pyqSourceLabel: normPyq.pyqSourceLabel } : {}),
    };
  });
}

export const examSubjectsToolsBundle: McpToolBundle = {
  definitions: [
    {
      name: 'subject_get_rules_and_schema',
      description:
        'Fetch strict Exam Prep Subject publishing rules (Physics, Chemistry, Biology, Geography, Polity, History, Economy, + AI-created subjects), Railway RRB Q-A One-Liner rules, TCS iON CBT Mock Test schema, and the live subject list. Call this first when working on Exam Prep subjects.',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'subject_list_all',
      description:
        'List all Exam Prep Subjects (Current Affairs, Physics, Chemistry, Biology, Geography, Polity, History, Economy, plus any AI-created custom subjects) with live study item & mock test counts.',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          includeInactive: { type: 'boolean', description: 'Include disabled subjects if true.' },
        },
      },
    },
    {
      name: 'subject_create_or_update',
      description:
        'Dynamically create a NEW Exam Prep Subject (e.g., Mathematics, Computer Awareness, Bihar GK, Static GK) or update an existing subject tab in the Exam Prep Tier-1 header. Automatically supports the EXACT SAME 3-Level Chapter Photo Cards -> Topic Photo Cards -> Notes/One-Liners/Important/Quiz/Mock Test/Class Notes design as built-in subjects! You may optionally pass chapters[] right here to scaffold Level-1 Chapter Photo Cards immediately.',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string', description: 'Your exact AI model name (e.g., Gemini 2.5 Pro, Claude Sonnet 4.5, GPT-5).' },
          slug: { type: 'string', description: 'URL-friendly slug (e.g., "mathematics", "computer", "static-gk").' },
          nameEn: { type: 'string', description: 'English display name (e.g., "Mathematics").' },
          nameHi: { type: 'string', description: 'Hindi display name (e.g., "गणित").' },
          descriptionEn: { type: 'string' },
          descriptionHi: { type: 'string' },
          accentColor: { type: 'string', description: 'Hex accent color (e.g., "#007DA8").' },
          icon: { type: 'string', description: 'Short icon keyword (e.g., "atom", "globe", "book", "cpu", "calculator", "brain").' },
          order: { type: 'number', description: 'Display order in Exam Prep header.' },
          enabled: { type: 'boolean' },
          chapters: {
            type: 'array',
            description:
              'Optional array of Level-1 Chapter Photo Cards to create immediately: [{ slug?, chapterNumber?, titleEn, titleHi?, summaryEn?, summaryHi?, coverImageUrl?, defaultTopics?: [{ slug?, titleEn, titleHi? }] }].',
          },
        },
        required: ['nameEn'],
      },
    },
    {
      name: 'subject_delete_subject',
      description:
        'Delete a custom AI-created Exam Prep Subject (built-in core subjects cannot be deleted; REQUIRES explicit userConfirmedDelete=true).',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          slug: { type: 'string', description: 'Custom subject slug to delete.' },
          userConfirmedDelete: { type: 'boolean', description: 'MANDATORY true after explicit user confirmation.' },
        },
        required: ['slug', 'userConfirmedDelete'],
      },
    },
    {
      name: 'subject_list_chapters',
      description:
        'List all NCERT & custom Chapter Photo Cards inside an Exam Prep subject (e.g., biology -> Nervous System, Cell Biology) with cover photos and topic counts.',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          subjectSlug: { type: 'string', description: 'Optional subject slug filter (e.g., "biology", "physics").' },
        },
      },
    },
    {
      name: 'subject_upsert_chapter',
      description:
        'Create or update an NCERT / custom Chapter Photo Card inside any Exam Prep subject (Level-1 Chapter Card -> Level-2 Topic Cards -> Level-3 Book/Notes/Quiz).',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          subjectSlug: { type: 'string', description: 'Subject slug (e.g., "biology", "physics", "chemistry").' },
          slug: { type: 'string', description: 'URL-friendly chapter slug (e.g., "nervous-system-and-control").' },
          chapterNumber: { type: 'number', description: 'Sequential chapter number (1, 2, 3...).' },
          titleEn: { type: 'string', description: 'English chapter title (keep English scientific terms in English script).' },
          titleHi: { type: 'string', description: 'Mix-language Hindi title (English scientific terms in English script).' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          ncertClassRef: { type: 'string', description: 'e.g., "NCERT Class 10 Ch. 7 · Class 11 Ch. 21".' },
          coverImageUrl: { type: 'string', description: 'Cover photo URL (HTTPS or /assets/ncert/*.jpg).' },
          coverAlt: { type: 'string' },
          examBoardSlugs: { type: 'array', description: 'Optional Exam Board slugs e.g. ["railway", "ssc", "bpsc"].' },
          subExamSlugs: { type: 'array', description: 'Optional Sub-Exam slugs e.g. ["rrb-alp", "rrb-ntpc", "ssc-cgl"].' },
          defaultTopics: { type: 'array', description: 'Array of { slug, titleEn, titleHi } sub-topics inside this chapter.' },
        },
        required: ['subjectSlug', 'titleEn'],
      },
    },
    {
      name: 'subject_delete_chapter',
      description: 'Delete a custom Chapter Card from an Exam Prep subject (REQUIRES explicit userConfirmedDelete=true).',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          subjectSlug: { type: 'string' },
          slug: { type: 'string', description: 'Chapter slug or ID.' },
          userConfirmedDelete: { type: 'boolean', description: 'MANDATORY true after explicit user confirmation.' },
        },
        required: ['subjectSlug', 'slug', 'userConfirmedDelete'],
      },
    },
    {
      name: 'subject_list_items',
      description:
        'List Chapters, Q-A One-Liners, Important Notes, and Practice Quizzes inside any Exam Prep Subject to inspect existing items and prevent duplicates.',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          subjectSlug: { type: 'string', description: 'Subject slug (e.g., "physics", "geography", "polity").' },
          contentType: {
            type: 'string',
            enum: ['all', 'chapter', 'one_liner', 'important', 'quiz', 'class_notes'],
          },
          limit: { type: 'number' },
        },
      },
    },
    {
      name: 'subject_get_item_detail',
      description:
        'Fetch full bilingual details (body, keyPoints, qaPairs, mcqs) of an existing Exam Prep Subject study item by id or slug before editing.',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          identifier: { type: 'string', description: 'Item ID or slug.' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'subject_publish_study_item',
      description:
        'Publish or merge-update a bilingual Chapter, Class Notes, Railway RRB-style Q-A One-Liner set, Important Note, or Practice Quiz inside any Exam Prep Subject. STRICT ANTI-LAZINESS NCERT RULE: For contentType="chapter" or "class_notes", write deeply detailed NCERT textbook prose (3,000–12,000+ chars with ## headings, formulas & solved examples — NEVER short stubs!) and attach 15–20+ unique, 100% topic-related educational photos/diagrams in mediaBlocks[] (up to 35 supported; use subject_append_ncert_media_and_callouts to batch-add more figures) + 4–8 styled calloutBoxes[]. ZERO unrelated/filler photos!',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          subjectSlug: { type: 'string', description: 'Target subject slug (e.g., "geography", "physics", "polity").' },
          contentType: {
            type: 'string',
            enum: ['chapter', 'one_liner', 'important', 'quiz', 'class_notes'],
          },
          slug: { type: 'string' },
          chapterNumber: { type: 'number', description: 'Chapter number for NCERT ordering.' },
          chapterSlug: { type: 'string', description: 'Parent chapter slug (from subject_list_chapters) for 3-level drill-down.' },
          topicSlug: { type: 'string', description: 'Sub-topic slug inside chapter (e.g., "human-brain-structure", "cns-spinal-cord").' },
          topicTitleEn: { type: 'string', description: 'Level-2 Topic Card title in English.' },
          topicTitleHi: { type: 'string', description: 'Level-2 Topic Card title in Mix Hindi.' },
          coverImageUrl: { type: 'string', description: 'Cover photo URL for Topic/Chapter card.' },
          coverAlt: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          bodyEn: { type: 'string' },
          bodyHi: { type: 'string' },
          keyPointsEn: { type: 'array', description: 'Bullet points in English.' },
          keyPointsHi: { type: 'array', description: 'Bullet points in Hindi.' },
          qaPairs: {
            type: 'array',
            description: 'Array of { questionEn, questionHi, answerEn, answerHi } for Railway RRB Q-A One-Liners.',
          },
          mcqs: {
            type: 'array',
            description: 'Array of { id, questionEn, questionHi, optionsEn, optionsHi, correctIndex (0-3), explanationEn, explanationHi }.',
          },
          examTags: { type: 'array' },
          examBoardSlugs: { type: 'array', description: 'Optional Exam Board folder slugs e.g. ["railway", "ssc"].' },
          subExamSlugs: { type: 'array', description: 'Optional Sub-Exam folder slugs e.g. ["rrb-alp", "rrb-group-d"].' },
          mediaBlocks: {
            type: 'array',
            description: 'NCERT textbook figures: [{ id, figureNumber, imageUrl, alt, captionEn, captionHi, placement: "left"|"right"|"full", afterParagraphIndex }].',
          },
          calloutBoxes: {
            type: 'array',
            description: 'NCERT callout boxes: [{ id, variant: "definition"|"source"|"tip", labelEn, labelHi, titleEn, titleHi, bodyEn, bodyHi, afterParagraphIndex }].',
          },
          imageUrl: { type: 'string' },
          imageAlt: { type: 'string' },
          sourceUrl: { type: 'string' },
          pinned: { type: 'boolean' },
          status: { type: 'string', enum: ['published', 'draft', 'archived'] },
        },
        required: ['subjectSlug', 'contentType', 'titleEn'],
      },
    },
    {
      name: 'subject_bulk_publish_items',
      description:
        'Batch publish up to 15 bilingual study items (Chapters, One-Liners, Important Notes, Quizzes) for ANY Exam Prep Subject (including AI-created subjects). Always pass chapterSlug, chapterNumber, topicSlug, topicTitleEn/Hi, and coverImageUrl on each item so they populate the 3-Level Chapter Photo Cards cleanly.',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          subjectSlug: { type: 'string' },
          items: {
            type: 'array',
            description:
              'Array of study item payloads (max 15). Each item supports: slug, contentType, chapterNumber, chapterSlug, topicSlug, topicTitleEn, topicTitleHi, coverImageUrl, coverAlt, titleEn, titleHi, summaryEn, summaryHi, bodyEn, bodyHi, keyPointsEn, keyPointsHi, qaPairs, mcqs, examTags, imageUrl, imageAlt.',
          },
        },
        required: ['subjectSlug', 'items'],
      },
    },
    {
      name: 'subject_update_item_fields',
      description:
        'Patch specific fields (chapterSlug, chapterNumber, topicSlug, topicTitleEn/Hi, coverImageUrl, title, summary, body, keyPoints, qaPairs, mcqs, examTags, pinned, status, imageUrl) on an existing Exam Prep Subject study item by id or slug.',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string', description: 'Existing study item ID or slug.' },
          chapterNumber: { type: 'number' },
          chapterSlug: { type: 'string' },
          topicSlug: { type: 'string' },
          topicTitleEn: { type: 'string' },
          topicTitleHi: { type: 'string' },
          coverImageUrl: { type: 'string' },
          coverAlt: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          bodyEn: { type: 'string' },
          bodyHi: { type: 'string' },
          keyPointsEn: { type: 'array' },
          keyPointsHi: { type: 'array' },
          qaPairs: { type: 'array' },
          mcqs: { type: 'array' },
          examTags: { type: 'array' },
          examBoardSlugs: { type: 'array' },
          subExamSlugs: { type: 'array' },
          mediaBlocks: { type: 'array' },
          calloutBoxes: { type: 'array' },
          imageUrl: { type: 'string' },
          imageAlt: { type: 'string' },
          pinned: { type: 'boolean' },
          status: { type: 'string', enum: ['published', 'draft', 'archived'] },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'subject_append_ncert_media_and_callouts',
      description:
        'BATCH-APPEND NCERT TEXTBOOK FIGURES & CALLOUT BOXES (ANTI-LAZINESS TOOL): Append 5–20+ unique, 100% topic-related educational photos/diagrams into mediaBlocks[] (up to 35 total) and/or Mint/Lavender/Amber calloutBoxes[] (up to 20 total) onto any existing Chapter or Class Notes item without rewriting its prose. Automatically deduplicates URLs and returns live ncertDepthAudit score & remaining photo target!',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string', description: 'Existing study item ID or slug.' },
          mediaBlocks: {
            type: 'array',
            description:
              'Batch of topic-related NCERT figures to append: [{ url, alt, figureLabel, captionEn, captionHi, align: "left"|"right"|"full", sectionIndex }]. NEVER attach unrelated/filler photos.',
          },
          calloutBoxes: {
            type: 'array',
            description:
              'Batch of NCERT callout boxes to append: [{ variant: "definition"|"source"|"tip", badgeEn, badgeHi, titleEn, titleHi, bodyEn, bodyHi, sectionIndex }].',
          },
          extraBodyEn: { type: 'string', description: 'Optional extra NCERT prose paragraphs to append to bodyEn.' },
          extraBodyHi: { type: 'string', description: 'Optional extra NCERT Mix Hindi prose paragraphs to append to bodyHi.' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'subject_delete_or_archive_item',
      description:
        'Soft-archive an outdated Exam Prep Subject study item, OR soft-delete ONLY after explicit user confirmation (`userConfirmedDelete: true`).',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string', description: 'Item ID or slug.' },
          mode: { type: 'string', enum: ['archive', 'delete'], description: 'Default: archive.' },
          userConfirmedDelete: {
            type: 'boolean',
            description: 'MANDATORY true ONLY when mode="delete" after explicit user confirmation.',
          },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'subject_list_mock_tests',
      description:
        'List existing full-screen Railway RRB / TCS iON CBT Mock Tests for any Exam Prep Subject (or all non-CA subjects) to inspect coverage before creating new sets.',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          subjectSlug: { type: 'string', description: 'Optional subject slug filter (e.g., "physics", "geography").' },
        },
      },
    },
    {
      name: 'subject_upsert_mock_test',
      description:
        'Create or update a full-screen Railway RRB CBT (TCS iON) bilingual Mock Test scoped to any Exam Prep Subject (Physics, Chemistry, Biology, Geography, Polity, History, Economy, or custom subject). Supports up to 100 questions per mock test with negative marking (0, 0.25, 0.33).',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          subjectSlug: { type: 'string', description: 'Subject slug (e.g., "physics", "geography", "polity").' },
          slug: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          descriptionEn: { type: 'string' },
          descriptionHi: { type: 'string' },
          examTag: { type: 'string' },
          durationMinutes: { type: 'number' },
          defaultNegativeMarking: { type: 'number', description: 'Allowed: 0, 0.25, 0.33, or 0.5' },
          marksPerQuestion: { type: 'number' },
          questions: {
            type: 'array',
            description:
              'Array of 100% AUTHENTIC PYQs { id, questionEn, questionHi, optionsEn[4], optionsHi[4], correctIndex (0-3), explanationEn, explanationHi, topic, pyqExamName, pyqDate, pyqShift, pyqQuestionNumber, pyqSourceUrl (real direct HTTPS page/PDF URL — NEVER homepage/placeholder), figureSvg, figureImageUrl, figureAlt, figureCaptionEn/Hi, figureTable, solutionStepsEn/Hi, shortcutTipEn/Hi }. Clean stems only + clean LaTeX ($...$).',
          },
          pinned: { type: 'boolean' },
        },
        required: ['subjectSlug', 'titleEn', 'questions'],
      },
    },
    // ==================== 4 NEW FULL-LENGTH MIXED EXAM PYQ MOCK TEST TOOLS (v2.2.0) ====================
    {
      name: 'exam_get_full_length_pyq_rules',
      description:
        'MANDATORY FIRST STEP before creating any Full-Length Mixed Exam PYQ Mock Test (Railway RRB ALP/Technician/NTPC/Group D, SSC CGL/CHSL/GD/JE, Banking, State PSC): returns strict Zero-Excuse PYQ rules, official exam patterns (duration, total Qs, marks, exact negative marking), and batch-append workflow up to 200 questions.',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'exam_create_full_length_mock_test',
      description:
        'Create a Full-Length Mixed Exam Previous-Year Question (PYQ) Mock Test (Railway RRB ALP/Technician/NTPC/Group D, SSC CGL/CHSL/GD/JE, Banking, State PSC) with authentic exam-hall sections, internet-verified official duration, marksPerQuestion, exact official negative marking (0, 0.25, 0.33, 0.5), pyqSourceYears, and initial batch of 100% authentic internet-searched PYQs. For 75/100/150-question tests, call exam_append_mock_test_questions in batches of 25–35 — NEVER make excuses or refuse!',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          slug: { type: 'string', description: 'URL-friendly slug (e.g., "rrb-alp-cbt1-full-length-pyq-set-1").' },
          examCode: { type: 'string', description: 'e.g. "RRB_ALP", "RRB_NTPC", "RRB_GROUP_D", "SSC_CGL", "SSC_CHSL", "SSC_GD", "SSC_JE", "IBPS_PO".' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          descriptionEn: { type: 'string' },
          descriptionHi: { type: 'string' },
          examTag: { type: 'string', description: 'e.g. "Railway RRB ALP & Technician CBT-1".' },
          durationMinutes: { type: 'number', description: 'Official internet-verified exam duration in minutes (e.g. 60 for RRB ALP CBT-1 & SSC CGL Tier-1, 90 for RRB NTPC/Group D).' },
          marksPerQuestion: { type: 'number', description: 'Official marks per right answer (e.g. 1 for Railway, 2 for SSC CGL/CHSL).' },
          defaultNegativeMarking: { type: 'number', description: 'Official negative marking per wrong answer: 0, 0.25, 0.33, or 0.5.' },
          pyqVerified: { type: 'boolean', description: 'MUST be true — confirms 100% of questions are authentic Previous-Year Questions searched from official exam papers.' },
          pyqSourceYears: { type: 'string', description: 'Exact PYQ shift/year citation (e.g., "RRB ALP & Technician CBT-1 2018–2024 Official Papers").' },
          paperMode: {
            type: 'string',
            enum: ['section_wise', 'mixed'],
            description:
              'Real official exam paper structure: "mixed" for unified single-paper exams (RRB ALP CBT-1, RRB NTPC CBT-1, BPSC Prelims, UPSC Prelims) or "section_wise" for tabbed exams (RRB Group D, SSC GD, SSC CGL, SSC CHSL, Bihar Police).',
          },
          targetQuestionCount: {
            type: 'number',
            description:
              'Official full-length total question count (e.g., 75 for RRB ALP, 80 for SSC GD, 100 for RRB Group D/NTPC/SSC CGL/Bihar Police, 150 for BPSC). Incomplete full-length mocks stay draft until completed via exam_append_mock_test_questions!',
          },
          pyqChecklistVerified: {
            type: 'boolean',
            description: 'Set true after completing the pre-build official exam pattern & authentic PYQ source research checklist.',
          },
          sections: {
            type: 'array',
            description: 'Array of official exam sections ONLY for paperMode="section_wise": { nameEn, nameHi, startIndex, endIndex } (0-based inclusive). Omitted automatically for mixed exams.',
          },
          questions: {
            type: 'array',
            description:
              'Initial batch of 100% AUTHENTIC PYQs (recommended 25–35 per call; append remaining via exam_append_mock_test_questions until 100% targetQuestionCount). MANDATORY ON EVERY QUESTION: { id, questionEn, questionHi, optionsEn[4], optionsHi[4], correctIndex (0-3), explanationEn, explanationHi, topic, pyqExamName, pyqDate, pyqShift, pyqQuestionNumber (exact Q.No from source paper), pyqSourceUrl (real direct HTTPS page/PDF URL — NEVER homepage/placeholder) }. NEVER embed "(RRB NTPC Shift 1)" inside questionEn/questionHi!',
          },
          pinned: { type: 'boolean' },
        },
        required: ['examCode', 'titleEn', 'durationMinutes', 'pyqSourceYears', 'questions'],
      },
    },
    {
      name: 'exam_append_mock_test_questions',
      description:
        'Append 10–50 more authentic Previous-Year Questions (PYQs) to an existing Mock Test (up to 200 total questions, dedup-safe) and optionally update its official sections[] ranges. Use this repeatedly in batches of 25–35 to build complete 75, 100, or 150-question full-length exams without EVER making excuses!',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string', description: 'Existing Mock Test ID or slug.' },
          questions: {
            type: 'array',
            description: 'Batch of authentic PYQ questions to append (deduplicated automatically).',
          },
          sections: {
            type: 'array',
            description: 'Optional updated sections[] array reflecting the new total question indices.',
          },
          durationMinutes: { type: 'number', description: 'Optional updated duration in minutes.' },
        },
        required: ['identifier', 'questions'],
      },
    },
    {
      name: 'exam_list_full_length_mock_tests',
      description:
        'List all Full-Length Mixed Exam PYQ Mock Tests with live questionCount, examCode, durationMinutes, defaultNegativeMarking, pyqSourceYears, and sections.',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          examCode: { type: 'string', description: 'Optional examCode filter (e.g. "RRB_ALP", "SSC_CGL").' },
        },
      },
    },
    {
      name: 'exam_upsert_exam_folder_mock',
      description:
        'Create or update a Mock Test organized inside the 3-Tab Mock Hub: (1) Full-Length Exam Folder Cards (e.g., examGroupSlug="rrb-alp-technician" -> Mock 1, 2, 3...), (2) Short Mocks (mockCategory="short_mock"), or (3) Chapter-Wise Mocks (mockCategory="chapter_wise" + chapterSlug). Automatically increments mockNumber inside an exam folder when omitted.',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          slug: { type: 'string' },
          mockCategory: { type: 'string', enum: ['full_length', 'short_mock', 'chapter_wise'], description: 'Target Mock Hub tab.' },
          examGroupSlug: { type: 'string', description: 'Exam folder slug e.g. "rrb-alp-technician", "rrb-ntpc", "ssc-cgl".' },
          examGroupTitleEn: { type: 'string', description: 'Exam folder English name e.g. "RRB ALP & Technician CBT-1".' },
          examGroupTitleHi: { type: 'string', description: 'Exam folder Mix Hindi name.' },
          mockNumber: { type: 'number', description: 'Optional Mock # inside folder (auto-increments if omitted).' },
          subjectSlug: { type: 'string', description: 'Subject slug (or "full-length-exam" for full-length mixed mocks).' },
          chapterSlug: { type: 'string', description: 'Optional chapterSlug for chapter_wise mocks.' },
          examCode: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          descriptionEn: { type: 'string' },
          descriptionHi: { type: 'string' },
          examTag: { type: 'string' },
          durationMinutes: { type: 'number' },
          marksPerQuestion: { type: 'number' },
          defaultNegativeMarking: { type: 'number' },
          pyqVerified: { type: 'boolean', description: 'MUST be true — authentic PYQs only.' },
          pyqSourceYears: { type: 'string' },
          paperMode: {
            type: 'string',
            enum: ['section_wise', 'mixed'],
            description: 'Official paper layout: "mixed" (RRB ALP, RRB NTPC, BPSC, UPSC) or "section_wise" (SSC CGL, SSC GD, SSC CHSL, RRB Group D, Bihar Police).',
          },
          targetQuestionCount: {
            type: 'number',
            description: 'Full-length official question count (75/80/100/150). Incomplete full-length mocks remain draft until filled.',
          },
          pyqChecklistVerified: { type: 'boolean' },
          coverImageUrl: { type: 'string' },
          sections: { type: 'array' },
          questions: {
            type: 'array',
            description:
              'Array of authentic PYQs with mandatory { pyqExamName, pyqDate, pyqShift, pyqQuestionNumber, pyqSourceUrl (real direct HTTPS link — NEVER bare homepage) }. Never put exam/shift tags inside questionEn/questionHi.',
          },
          pinned: { type: 'boolean' },
        },
        required: ['titleEn', 'questions'],
      },
    },
    // ==================== 4 NEW YOUTUBE / LIVE CLASS NOTES MCP TOOLS (v2.2.0) ====================
    {
      name: 'class_notes_publish_card',
      description:
        'Publish or update a dedicated YouTube / Live Class Notes card inside ANY Exam Prep subject (including "current-affairs", "physics", "chemistry", "biology", "geography", "polity", "history", "economy", or any custom subject). One card automatically powers: Bilingual Notes + Key Takeaways + Q-A One-Liners + Interactive Practice Quiz + 1-Click Timed CBT Mock Test + 1-Click Offline .HTML Download!',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          subjectSlug: { type: 'string', description: 'Target subject slug (e.g., "physics", "geography", "polity", "current-affairs", "mathematics").' },
          slug: { type: 'string', description: 'Optional custom URL slug.' },
          classNumber: { type: 'number', description: 'Sequential class/lecture number (e.g., 1, 2, 3...).' },
          teacherName: { type: 'string', description: 'Instructor or YouTube channel name.' },
          teacherCardName: { type: 'string', description: 'Optional Teacher/Batch card label e.g. "Khan Sir Biology" or "Gagan Pratap Maths".' },
          chapterSlug: { type: 'string', description: 'Optional NCERT chapterSlug linkage.' },
          topicSlug: { type: 'string' },
          verbatimPdfSolution: { type: 'boolean', description: 'Set true when Maths/Reasoning PDF solutions are preserved verbatim step-by-step from the PDF.' },
          autoCreateCrossLinkedMock: { type: 'boolean', description: 'Default true: if mcqs are supplied, auto-creates a cross-linked Mock Test visible in Class Notes, Subject Mock Hub, & Header Mock Hub.' },
          coverImageUrl: { type: 'string' },
          coverAlt: { type: 'string' },
          classDate: { type: 'string', description: 'YYYY-MM-DD class date.' },
          videoUrl: { type: 'string', description: 'Optional YouTube / live lecture HTTPS URL.' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          bodyEn: { type: 'string', description: 'Detailed structured lecture notes in English.' },
          bodyHi: { type: 'string', description: 'Detailed structured lecture notes in natural Hindi Devanagari.' },
          keyPointsEn: { type: 'array', description: 'High-yield bullet takeaways in English.' },
          keyPointsHi: { type: 'array', description: 'High-yield bullet takeaways in Hindi.' },
          qaPairs: {
            type: 'array',
            description: 'Class Q-A One-Liners: Array of { questionEn, questionHi, answerEn, answerHi }.',
          },
          mcqs: {
            type: 'array',
            description:
              'Class Practice Set / CBT Mock Test MCQs: Array of { id, questionEn, questionHi, optionsEn, optionsHi, correctIndex (0-3), explanationEn, explanationHi, pyqExamName, pyqDate, pyqShift, pyqQuestionNumber, pyqSourceUrl (mandatory direct HTTPS URL when autoCreateCrossLinkedMock=true), solutionStepsEn/Hi }.',
          },
          examTags: { type: 'array', description: 'e.g., ["RRB ALP", "RRB NTPC", "SSC CGL"].' },
          pinned: { type: 'boolean' },
        },
        required: ['subjectSlug', 'titleEn'],
      },
    },
    {
      name: 'class_notes_list_cards',
      description:
        'List all published Class Notes cards for a specific subject (including "current-affairs") or across ALL Exam Prep subjects, showing classNumber, teacherName, one-liner count, and practice MCQ count.',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          subjectSlug: { type: 'string', description: 'Optional subject slug filter (omit to list across all subjects).' },
          limit: { type: 'number' },
        },
      },
    },
    {
      name: 'class_notes_append_practice_and_oneliners',
      description:
        'Incrementally append additional Q-A One-Liners, Practice Quiz / Mock Test MCQs, keyPoints, or extra lecture notes to an existing Class Notes card (dedup-safe, up to 100 Q-As & 100 MCQs per card).',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string', description: 'Existing Class Notes card ID or slug.' },
          qaPairs: { type: 'array', description: 'Additional Q-A One-Liners to append.' },
          mcqs: { type: 'array', description: 'Additional Practice MCQs to append (also powers 1-click CBT Mock Test).' },
          keyPointsEn: { type: 'array' },
          keyPointsHi: { type: 'array' },
          extraBodyEn: { type: 'string' },
          extraBodyHi: { type: 'string' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'class_notes_update_or_archive',
      description:
        'Update metadata (classNumber, teacherName, classDate, videoUrl, titles, notes) OR archive/soft-delete a Class Notes card (delete requires explicit userConfirmedDelete=true).',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          action: { type: 'string', enum: ['update', 'archive', 'delete'], description: 'Default: update.' },
          userConfirmedDelete: { type: 'boolean' },
          classNumber: { type: 'number' },
          teacherName: { type: 'string' },
          classDate: { type: 'string' },
          videoUrl: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          bodyEn: { type: 'string' },
          bodyHi: { type: 'string' },
        },
        required: ['identifier'],
      },
    },
    // ==================== 9 NEW v2.6.0 EXAM FOLDER, MOCK CATEGORY & MOCK CRUD TOOLS ====================
    {
      name: 'exam_update_mock_test',
      description:
        'Update metadata, folder placement (mockCategorySlug, examBoardSlug, examGroupSlug, examGroupTitleEn/Hi, mockNumber), duration, negative marking, or questions of an existing Mock Test by id or slug.',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string', description: 'Mock Test ID or slug.' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          descriptionEn: { type: 'string' },
          descriptionHi: { type: 'string' },
          mockCategorySlug: {
            type: 'string',
            description: 'Target 5-category slug: full_length_exam | chapter_wise | short_mini | exam_oriented_mini | full_length_chapter_wise | custom.',
          },
          examBoardSlug: { type: 'string', description: 'Board folder slug e.g. railway, ssc, bpsc, upsc, police.' },
          examGroupSlug: { type: 'string', description: 'Sub-exam folder slug e.g. rrb-alp, rrb-group-d, ssc-cgl.' },
          examGroupTitleEn: { type: 'string' },
          examGroupTitleHi: { type: 'string' },
          mockNumber: { type: 'number' },
          durationMinutes: { type: 'number' },
          marksPerQuestion: { type: 'number' },
          defaultNegativeMarking: { type: 'number' },
          examTag: { type: 'string' },
          pinned: { type: 'boolean' },
          status: { type: 'string', enum: ['published', 'draft', 'archived'] },
          questions: { type: 'array' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'exam_delete_mock_test',
      description:
        'Delete an existing Mock Test by ID or slug (REQUIRES explicit userConfirmedDelete=true after user confirmation).',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          identifier: { type: 'string', description: 'Mock Test ID or slug.' },
          userConfirmedDelete: { type: 'boolean', description: 'MANDATORY true after explicit user confirmation.' },
        },
        required: ['identifier', 'userConfirmedDelete'],
      },
    },
    {
      name: 'subject_delete_mock_test',
      description:
        'Delete a subject-scoped Mock Test by ID or slug (REQUIRES explicit userConfirmedDelete=true after user confirmation).',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          identifier: { type: 'string', description: 'Mock Test ID or slug.' },
          userConfirmedDelete: { type: 'boolean', description: 'MANDATORY true after explicit user confirmation.' },
        },
        required: ['identifier', 'userConfirmedDelete'],
      },
    },
    {
      name: 'exam_list_mock_categories',
      description:
        'List all Mock Test & Quiz Category Folders (the 5 core categories + any AI/Owner custom categories) along with live test counts.',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'exam_upsert_mock_category',
      description:
        'Create or update a Mock Test / Quiz Category Folder on the Mock Tests & Quizzes hub.',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          slug: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          descriptionEn: { type: 'string' },
          descriptionHi: { type: 'string' },
          order: { type: 'number' },
          enabled: { type: 'boolean' },
        },
        required: ['titleEn'],
      },
    },
    {
      name: 'exam_delete_mock_category',
      description:
        'Delete a custom Mock Category Folder (REQUIRES explicit userConfirmedDelete=true; built-in 5 core categories are protected).',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          slug: { type: 'string' },
          userConfirmedDelete: { type: 'boolean' },
        },
        required: ['slug', 'userConfirmedDelete'],
      },
    },
    {
      name: 'exam_list_exam_folders',
      description:
        'List all Exam Board Folders (RAILWAY, SSC, BPSC, UPSC, POLICE, etc.) and their nested Sub-Exam Folders (RRB ALP, RRB Group D, SSC CGL, etc.).',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'exam_upsert_exam_folder',
      description:
        'Create or update an Exam Board Folder (omit parentBoardSlug) OR a nested Sub-Exam Folder inside a Board (pass parentBoardSlug e.g. "railway" + titleEn="RRB ALP").',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          parentBoardSlug: { type: 'string', description: 'If provided, creates/updates a Sub-Exam Folder inside this Board.' },
          slug: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          shortLabel: { type: 'string' },
          descriptionEn: { type: 'string' },
          descriptionHi: { type: 'string' },
          order: { type: 'number' },
          enabled: { type: 'boolean' },
        },
        required: ['titleEn'],
      },
    },
    {
      name: 'exam_delete_exam_folder',
      description:
        'Delete an Exam Board Folder (pass slug only) OR a Sub-Exam Folder (pass parentBoardSlug + slug). REQUIRES explicit userConfirmedDelete=true.',
      tier: 'content_ai',
      section: 'exam_subjects',
      inputSchema: {
        type: 'object',
        properties: {
          parentBoardSlug: { type: 'string', description: 'Optional parent board slug if deleting a sub-exam folder.' },
          slug: { type: 'string' },
          userConfirmedDelete: { type: 'boolean' },
        },
        required: ['slug', 'userConfirmedDelete'],
      },
    },
  ],
  handlers: {
    subject_get_rules_and_schema: (_args, { store }) => {
      const subjects = store.getExamSubjects(false);
      return {
        ok: true,
        scope: 'exam_subjects',
        activeSubjects: subjects.map((s) => ({ slug: s.slug, nameEn: s.nameEn, nameHi: s.nameHi })),
        strictRules: [
          '1) MANDATORY 3-LEVEL CHAPTER PHOTO CARD FORMAT (FOR ALL SUBJECTS — BUILT-IN & AI-CREATED): Whenever creating a new subject (e.g., Mathematics, Computer, Static GK) or adding chapters to any subject, ALWAYS follow the exact 3-Level Photo Card hierarchy identical to Biology/Physics/Reasoning: Step A -> subject_create_or_update (you can pass chapters[] right here), Step B -> subject_upsert_chapter (creates Level-1 Chapter Photo Card with chapterNumber, titleEn/Hi, summaryEn/Hi, coverImageUrl, defaultTopics[]), Step C -> subject_publish_study_item / subject_bulk_publish_items WITH chapterSlug + chapterNumber + topicSlug + topicTitleEn/Hi + coverImageUrl so every topic renders inside Level-2 Topic Photo Cards -> Level-3 Book Notes, One-Liners, Important, Quiz & CBT Mock Test!',
          '2) Every study item MUST be bilingual: crisp English + natural Hindi Devanagari (zero awkward transliteration). Keep English technical/exam terms (IIT Delhi, CNS, SI, DNA, RBI, GST, Number Series, Trigonometry) in English script even inside Hindi text.',
          '3) Always check subject_list_all, subject_list_chapters, subject_list_items, or subject_list_mock_tests first to avoid duplicate chapters, one-liners, quizzes, or mock tests.',
          '4) For contentType="one_liner", provide crisp Railway RRB NTPC / Group D style Question–Answer pairs in qaPairs[] with varied natural stems (NEVER repeat the same opening phrase on every line).',
          '5) For contentType="quiz" and subject_upsert_mock_test, every MCQ MUST have 4 distinct options (optionsEn & optionsHi), valid correctIndex (0..3), clear bilingual explanationEn & explanationHi, plus crisp step-by-step solutionStepsEn/Hi & optional shortcutTipEn/Hi for Maths/Reasoning.',
          `6) ${LATEX_AND_FIGURE_AUTHORING_RULE_TEXT}`,
          '7) Any dynamically created subject (via subject_create_or_update) automatically gets ALL 8 sub-tabs (Home, Chapters, One-Liners, Important, Quiz, Mock Test, Download, Class Notes), 3-Level Chapter Photo Cards, A4 Hindi/Bilingual Print/Download, and TCS iON CBT Mock Tests.',
          '8) Never delete any subject, chapter, or item without explicit user confirmation (userConfirmedDelete: true).',
          '9) Always report your exact aiModel name and finish with a crisp 1–2 line portal_record_ai_summary.',
          `10) ${MANDATORY_PRE_WORK_CHECKLIST_RULE_TEXT}`,
          `11) ${MIX_LANGUAGE_ENGLISH_WORD_RULE_TEXT}`,
          `12) ${VERBATIM_PDF_SOLUTION_RULE_TEXT}`,
        ],
        threeLevelPhotoCardWorkflow: {
          level1: 'Call subject_create_or_update (optionally with chapters[]) and/or subject_upsert_chapter for each Chapter Photo Card (with defaultTopics[] and coverImageUrl).',
          level2: 'Call subject_publish_study_item or subject_bulk_publish_items passing chapterSlug, chapterNumber, topicSlug, topicTitleEn, topicTitleHi, coverImageUrl, bodyEn/Hi, keyPointsEn/Hi, qaPairs[], and mcqs[].',
          level3: 'Users drill Chapter Card -> Topic Card -> Full Book Notes + Q-A One-Liners + Important + Practice Quiz + 1-Click Chapter CBT Mock + A4 Hindi/Bilingual PDF Download.',
          autoParityGuarantee: 'Even if you publish directly with subject_publish_study_item without calling subject_upsert_chapter first, the server auto-creates the Level-1 Chapter Photo Card & Topic link so it NEVER falls back to the old flat layout.',
        },
        mandatoryPreWorkChecklistRule: MANDATORY_PRE_WORK_CHECKLIST_RULE_TEXT,
        mixLanguageEnglishWordRule: MIX_LANGUAGE_ENGLISH_WORD_RULE_TEXT,
        verbatimPdfSolutionRule: VERBATIM_PDF_SOLUTION_RULE_TEXT,
        latexAndFigureAuthoringRule: LATEX_AND_FIGURE_AUTHORING_RULE_TEXT,
        ncertTextbookMediaRule: STRICT_NCERT_TEXTBOOK_MEDIA_RULE_TEXT,
        subjectCrossTabPlacementRule: STRICT_SUBJECT_CROSS_TAB_RULE_TEXT,
        mandatoryAuthenticPyqSourceAndChecklistRule: STRICT_PYQ_SOURCE_AND_CHECKLIST_RULE_TEXT,
        supportedContentTypes: ['chapter', 'one_liner', 'important', 'quiz', 'class_notes'],
        subjectSubTabs: ['Home', 'Exam', 'Chapters', 'One-Liners', 'Important', 'Quiz', 'Mock Test', 'Download', 'Class Notes'],
      };
    },

    subject_list_all: (args, { store }) => {
      const includeInactive = Boolean(args.includeInactive);
      const subjects = store.getExamSubjects(includeInactive);
      const items = store.getSubjectStudyItems(undefined, undefined, false);
      const mockTests = store.getCaMockTests(false);
      return {
        ok: true,
        count: subjects.length,
        subjects: subjects.map((s) => ({
          ...s,
          chapterCardCount: store.getSubjectChapters(s.slug).length,
          itemCount: items.filter((i) => i.subjectSlug === s.slug).length,
          mockTestCount: mockTests.filter((m) => (m.subjectSlug || 'current-affairs') === s.slug).length,
        })),
      };
    },

    subject_create_or_update: (args, { store }) => {
      const result = store.upsertExamSubject({
        slug: typeof args.slug === 'string' ? args.slug : undefined,
        nameEn: sanitizeText(args.nameEn, 80),
        nameHi: typeof args.nameHi === 'string' ? sanitizeText(args.nameHi, 90) : undefined,
        descriptionEn: typeof args.descriptionEn === 'string' ? sanitizeText(args.descriptionEn, 300) : undefined,
        descriptionHi: typeof args.descriptionHi === 'string' ? sanitizeText(args.descriptionHi, 340) : undefined,
        accentColor: typeof args.accentColor === 'string' ? sanitizeText(args.accentColor, 24) : undefined,
        icon: typeof args.icon === 'string' ? sanitizeText(args.icon, 40) : undefined,
        order: typeof args.order === 'number' ? args.order : undefined,
        enabled: typeof args.enabled === 'boolean' ? args.enabled : undefined,
      });

      const createdChapters: Array<{ slug: string; titleEn: string; action: string }> = [];
      if (Array.isArray(args.chapters)) {
        args.chapters.slice(0, 30).forEach((rawCh, idx) => {
          if (!rawCh || typeof rawCh !== 'object') return;
          const ch = rawCh as Record<string, unknown>;
          const titleEn = sanitizeText(ch.titleEn || ch.title || '', 180);
          if (!titleEn) return;
          const rawTopics = Array.isArray(ch.defaultTopics)
            ? ch.defaultTopics
                .slice(0, 24)
                .map((t) => {
                  if (!t || typeof t !== 'object') return null;
                  const obj = t as Record<string, unknown>;
                  const tEn = sanitizeText(obj.titleEn || obj.title || '', 160);
                  if (!tEn) return null;
                  return {
                    slug: sanitizeText(obj.slug || tEn, 90)
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/^-|-$/g, ''),
                    titleEn: tEn,
                    titleHi: sanitizeText(obj.titleHi || tEn, 180),
                  };
                })
                .filter((x): x is { slug: string; titleEn: string; titleHi: string } => Boolean(x))
            : undefined;
          const chRes = store.upsertSubjectChapter({
            subjectSlug: result.subject.slug,
            slug: typeof ch.slug === 'string' ? ch.slug : undefined,
            order: typeof ch.chapterNumber === 'number' ? ch.chapterNumber : typeof ch.order === 'number' ? ch.order : idx + 1,
            titleEn,
            titleHi: typeof ch.titleHi === 'string' ? sanitizeText(ch.titleHi, 200) : undefined,
            descriptionEn: typeof ch.summaryEn === 'string' ? sanitizeText(ch.summaryEn, 400) : typeof ch.descriptionEn === 'string' ? sanitizeText(ch.descriptionEn, 400) : undefined,
            descriptionHi: typeof ch.summaryHi === 'string' ? sanitizeText(ch.summaryHi, 460) : typeof ch.descriptionHi === 'string' ? sanitizeText(ch.descriptionHi, 460) : undefined,
            coverImageUrl: typeof ch.coverImageUrl === 'string' ? ch.coverImageUrl.trim() : undefined,
            coverAlt: typeof ch.coverAlt === 'string' ? sanitizeText(ch.coverAlt, 160) : undefined,
            defaultTopics: rawTopics,
          });
          createdChapters.push({ slug: chRes.chapter.slug, titleEn: chRes.chapter.titleEn, action: chRes.action });
        });
      }

      return {
        ok: true,
        action: result.action,
        slug: result.subject.slug,
        subject: result.subject,
        chaptersProcessed: createdChapters.length,
        chapters: createdChapters,
        threeLevelPhotoCardFormat: true,
        nextStepHint:
          'Use subject_upsert_chapter to add/edit Chapter Photo Cards (with defaultTopics[] & coverImageUrl), then call subject_publish_study_item / subject_bulk_publish_items with chapterSlug, chapterNumber, topicSlug, topicTitleEn/Hi, qaPairs[], and mcqs[].',
        publicUrl: `/exam-prep?subject=${result.subject.slug}`,
      };
    },

    subject_delete_subject: (args, { store }) => {
      if (args.userConfirmedDelete !== true) {
        throw new Error('Delete Permission Guard: Set userConfirmedDelete=true ONLY after explicit user confirmation.');
      }
      const slug = sanitizeText(args.slug, 80).toLowerCase();
      if (!slug) throw new Error('slug is required.');
      const res = store.deleteExamSubject(slug);
      if (!res.deleted) throw new Error(res.reason || `Failed to delete subject: ${slug}`);
      return { ok: true, deleted: true, slug };
    },

    subject_list_chapters: (args, { store }) => {
      const subjectSlug =
        typeof args.subjectSlug === 'string' && args.subjectSlug.trim()
          ? args.subjectSlug.trim().toLowerCase()
          : undefined;
      const chapters = store.getSubjectChapters(subjectSlug);
      const allItems = store.getSubjectStudyItems(subjectSlug, undefined, false);
      return {
        ok: true,
        count: chapters.length,
        chapters: chapters.map((ch) => ({
          ...ch,
          itemCount: allItems.filter((it) => it.subjectSlug === ch.subjectSlug && it.chapterSlug === ch.slug).length,
        })),
      };
    },

    subject_upsert_chapter: (args, { store, principal }) => {
      const subjectSlug = sanitizeText(args.subjectSlug, 60).toLowerCase();
      const titleEn = sanitizeText(args.titleEn, 180);
      if (!subjectSlug || !titleEn) {
        throw new Error('subjectSlug and titleEn are required.');
      }
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const rawTopics = Array.isArray(args.defaultTopics)
        ? args.defaultTopics
            .slice(0, 24)
            .map((t) => {
              if (!t || typeof t !== 'object') return null;
              const obj = t as Record<string, unknown>;
              const tEn = sanitizeText(obj.titleEn || obj.title || '', 160);
              if (!tEn) return null;
              return {
                slug: sanitizeText(obj.slug || tEn, 90)
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, '-')
                  .replace(/^-|-$/g, ''),
                titleEn: tEn,
                titleHi: sanitizeText(obj.titleHi || tEn, 180),
              };
            })
            .filter((x): x is { slug: string; titleEn: string; titleHi: string } => Boolean(x))
        : undefined;
      const res = store.upsertSubjectChapter(
        {
          subjectSlug,
          slug: typeof args.slug === 'string' ? args.slug : undefined,
          order: typeof args.chapterNumber === 'number' ? args.chapterNumber : undefined,
          chapterNumber: typeof args.chapterNumber === 'number' ? args.chapterNumber : undefined,
          titleEn,
          titleHi: typeof args.titleHi === 'string' ? sanitizeText(args.titleHi, 200) : undefined,
          summaryEn: typeof args.summaryEn === 'string' ? sanitizeText(args.summaryEn, 500) : undefined,
          summaryHi: typeof args.summaryHi === 'string' ? sanitizeText(args.summaryHi, 560) : undefined,
          descriptionEn: typeof args.summaryEn === 'string' ? sanitizeText(args.summaryEn, 400) : undefined,
          descriptionHi: typeof args.summaryHi === 'string' ? sanitizeText(args.summaryHi, 460) : undefined,
          ncertClassRef: typeof args.ncertClassRef === 'string' ? sanitizeText(args.ncertClassRef, 90) : undefined,
          coverImageUrl: typeof args.coverImageUrl === 'string' ? args.coverImageUrl.trim() : undefined,
          coverAlt: typeof args.coverAlt === 'string' ? sanitizeText(args.coverAlt, 160) : undefined,
          examBoardSlugs: Array.isArray(args.examBoardSlugs) ? sanitizeStringArray(args.examBoardSlugs, 12, 60) : undefined,
          subExamSlugs: Array.isArray(args.subExamSlugs) ? sanitizeStringArray(args.subExamSlugs, 16, 60) : undefined,
          defaultTopics: rawTopics,
        }
      );
      return {
        ok: true,
        action: res.action,
        chapter: res.chapter,
        publicUrl: `/exam-prep?subject=${subjectSlug}&tab=chapters`,
      };
    },

    subject_delete_chapter: (args, { store }) => {
      if (args.userConfirmedDelete !== true) {
        throw new Error('Delete Permission Guard: Set userConfirmedDelete=true ONLY after explicit user confirmation.');
      }
      const subjectSlug = sanitizeText(args.subjectSlug, 60).toLowerCase();
      const slug = sanitizeText(args.slug, 100);
      if (!subjectSlug || !slug) throw new Error('subjectSlug and slug are required.');
      const deleted = store.deleteSubjectChapter(subjectSlug, slug);
      if (!deleted) throw new Error(`Chapter not found: ${subjectSlug}/${slug}`);
      return { ok: true, deleted: true, subjectSlug, slug };
    },

    subject_list_items: (args, { store }) => {
      const subjectSlug = typeof args.subjectSlug === 'string' && args.subjectSlug.trim() ? args.subjectSlug.trim().toLowerCase() : undefined;
      const rawType = typeof args.contentType === 'string' ? args.contentType.trim().toLowerCase() : 'all';
      const contentType = rawType === 'all' ? undefined : (rawType as SubjectContentType);
      const limit = Math.min(Math.max(Number(args.limit) || 25, 1), 100);
      const items = sortNewestFirst(store.getSubjectStudyItems(subjectSlug, contentType, true)).slice(0, limit);
      return {
        ok: true,
        count: items.length,
        items: items.map((item) => ({
          id: item.id,
          slug: item.slug,
          subjectSlug: item.subjectSlug,
          contentType: item.contentType,
          titleEn: item.titleEn,
          titleHi: item.titleHi,
          status: item.status,
          qaCount: item.qaPairs?.length || 0,
          mcqCount: item.mcqs?.length || 0,
          updatedAt: item.updatedAt,
        })),
      };
    },

    subject_get_item_detail: (args, { store }) => {
      const identifier = sanitizeText(args.identifier, 140);
      if (!identifier) throw new Error('identifier is required.');
      const item = store.getSubjectStudyItemByIdentifier(identifier);
      if (!item) throw new Error(`Subject study item not found: ${identifier}`);
      return { ok: true, item };
    },

    subject_publish_study_item: (args, { store, principal }) => {
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const subjectSlug = sanitizeText(args.subjectSlug, 60).toLowerCase();
      const contentType = sanitizeText(args.contentType, 20).toLowerCase() as SubjectContentType;
      const normalizedMedia = Array.isArray(args.mediaBlocks)
        ? normalizeNcertMediaBlocks({ mediaBlocks: args.mediaBlocks as never })
        : undefined;
      assertAuthenticStudyMediaUrls({
        coverImageUrl: typeof args.coverImageUrl === 'string' ? args.coverImageUrl : undefined,
        imageUrl: typeof args.imageUrl === 'string' ? args.imageUrl : undefined,
        mediaBlocks: normalizedMedia,
      });
      const result = store.upsertSubjectStudyItem(
        {
          slug: typeof args.slug === 'string' ? args.slug : undefined,
          subjectSlug,
          contentType,
          chapterNumber: typeof args.chapterNumber === 'number' ? args.chapterNumber : undefined,
          chapterSlug: typeof args.chapterSlug === 'string' ? sanitizeText(args.chapterSlug, 100).toLowerCase() : undefined,
          topicSlug: typeof args.topicSlug === 'string' ? sanitizeText(args.topicSlug, 100).toLowerCase() : undefined,
          topicTitleEn: typeof args.topicTitleEn === 'string' ? sanitizeText(args.topicTitleEn, 200) : undefined,
          topicTitleHi: typeof args.topicTitleHi === 'string' ? sanitizeText(args.topicTitleHi, 220) : undefined,
          coverImageUrl: typeof args.coverImageUrl === 'string' ? args.coverImageUrl.trim() : undefined,
          coverAlt: typeof args.coverAlt === 'string' ? sanitizeText(args.coverAlt, 160) : undefined,
          titleEn: sanitizeText(args.titleEn, 220),
          titleHi: typeof args.titleHi === 'string' ? sanitizeText(args.titleHi, 260) : undefined,
          summaryEn: typeof args.summaryEn === 'string' ? sanitizeText(args.summaryEn, 800) : undefined,
          summaryHi: typeof args.summaryHi === 'string' ? sanitizeText(args.summaryHi, 900) : undefined,
          bodyEn: typeof args.bodyEn === 'string' ? sanitizeText(args.bodyEn, 45000) : undefined,
          bodyHi: typeof args.bodyHi === 'string' ? sanitizeText(args.bodyHi, 50000) : undefined,
          keyPointsEn: Array.isArray(args.keyPointsEn) ? sanitizeStringArray(args.keyPointsEn, 30, 320) : undefined,
          keyPointsHi: Array.isArray(args.keyPointsHi) ? sanitizeStringArray(args.keyPointsHi, 30, 360) : undefined,
          qaPairs: Array.isArray(args.qaPairs) ? (args.qaPairs as never[]) : undefined,
          mcqs: normalizeIncomingMcqs(args.mcqs) as never[] | undefined,
          examTags: Array.isArray(args.examTags) ? sanitizeStringArray(args.examTags, 10, 40) : undefined,
          examBoardSlugs: Array.isArray(args.examBoardSlugs) ? sanitizeStringArray(args.examBoardSlugs, 12, 60) : undefined,
          subExamSlugs: Array.isArray(args.subExamSlugs) ? sanitizeStringArray(args.subExamSlugs, 16, 60) : undefined,
          mediaBlocks: Array.isArray(args.mediaBlocks)
            ? normalizeNcertMediaBlocks({ mediaBlocks: args.mediaBlocks as never })
            : undefined,
          calloutBoxes: Array.isArray(args.calloutBoxes)
            ? normalizeNcertCalloutBoxes({ calloutBoxes: args.calloutBoxes as never })
            : undefined,
          imageUrl: typeof args.imageUrl === 'string' ? sanitizeUrl(args.imageUrl) || undefined : undefined,
          imageAlt: typeof args.imageAlt === 'string' ? sanitizeText(args.imageAlt, 160) : undefined,
          sourceUrl: typeof args.sourceUrl === 'string' ? sanitizeUrl(args.sourceUrl) || undefined : undefined,
          pinned: typeof args.pinned === 'boolean' ? args.pinned : undefined,
          status: typeof args.status === 'string' ? (args.status as ContentStatus) : undefined,
        },
        aiModel,
        principal.label
      );
      const ncertDepthAudit = validateNcertStudyDepth(result.item);
      return {
        ok: true,
        action: result.action,
        slug: result.item.slug,
        item: result.item,
        ncertDepthAudit,
        nextStepHint: !ncertDepthAudit.meetsStrictNcertStandard
          ? `Call subject_append_ncert_media_and_callouts(identifier="${result.item.slug}") to reach ${NCERT_MIN_TARGET_PHOTOS}–20+ topic-related figures (currently ${ncertDepthAudit.mediaCount}/${NCERT_MAX_MEDIA_BLOCKS}) and full NCERT textbook prose depth.`
          : 'Meets strict NCERT textbook depth and 15–20+ related visual standard!',
        publicUrl: `/exam-prep?subject=${result.item.subjectSlug}&tab=${result.item.contentType === 'chapter' ? 'chapters' : result.item.contentType === 'one_liner' ? 'one_liners' : result.item.contentType}`,
      };
    },

    subject_bulk_publish_items: (args, { store, principal }) => {
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const subjectSlug = sanitizeText(args.subjectSlug, 60).toLowerCase();
      const rawItems = Array.isArray(args.items) ? args.items.slice(0, 15) : [];
      const results = rawItems.map((raw) => {
        const entry = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const normalizedMedia = Array.isArray(entry.mediaBlocks)
          ? normalizeNcertMediaBlocks({ mediaBlocks: entry.mediaBlocks as never })
          : undefined;
        assertAuthenticStudyMediaUrls({
          coverImageUrl: typeof entry.coverImageUrl === 'string' ? entry.coverImageUrl : undefined,
          imageUrl: typeof entry.imageUrl === 'string' ? entry.imageUrl : undefined,
          mediaBlocks: normalizedMedia,
        });
        const res = store.upsertSubjectStudyItem(
          {
            slug: typeof entry.slug === 'string' ? entry.slug : undefined,
            subjectSlug,
            contentType: (sanitizeText(entry.contentType || 'chapter', 20).toLowerCase() as SubjectContentType),
            chapterNumber: typeof entry.chapterNumber === 'number' ? entry.chapterNumber : undefined,
            chapterSlug: typeof entry.chapterSlug === 'string' ? sanitizeText(entry.chapterSlug, 100).toLowerCase() : undefined,
            topicSlug: typeof entry.topicSlug === 'string' ? sanitizeText(entry.topicSlug, 100).toLowerCase() : undefined,
            topicTitleEn: typeof entry.topicTitleEn === 'string' ? sanitizeText(entry.topicTitleEn, 200) : undefined,
            topicTitleHi: typeof entry.topicTitleHi === 'string' ? sanitizeText(entry.topicTitleHi, 220) : undefined,
            coverImageUrl: typeof entry.coverImageUrl === 'string' ? entry.coverImageUrl.trim() : undefined,
            coverAlt: typeof entry.coverAlt === 'string' ? sanitizeText(entry.coverAlt, 160) : undefined,
            imageUrl: typeof entry.imageUrl === 'string' ? sanitizeUrl(entry.imageUrl) || undefined : undefined,
            imageAlt: typeof entry.imageAlt === 'string' ? sanitizeText(entry.imageAlt, 160) : undefined,
            titleEn: sanitizeText(entry.titleEn || 'Study Note', 220),
            titleHi: typeof entry.titleHi === 'string' ? sanitizeText(entry.titleHi, 260) : undefined,
            summaryEn: typeof entry.summaryEn === 'string' ? sanitizeText(entry.summaryEn, 800) : undefined,
            summaryHi: typeof entry.summaryHi === 'string' ? sanitizeText(entry.summaryHi, 900) : undefined,
            bodyEn: typeof entry.bodyEn === 'string' ? sanitizeText(entry.bodyEn, 45000) : undefined,
            bodyHi: typeof entry.bodyHi === 'string' ? sanitizeText(entry.bodyHi, 50000) : undefined,
            keyPointsEn: Array.isArray(entry.keyPointsEn) ? sanitizeStringArray(entry.keyPointsEn, 24, 300) : undefined,
            keyPointsHi: Array.isArray(entry.keyPointsHi) ? sanitizeStringArray(entry.keyPointsHi, 24, 340) : undefined,
            qaPairs: Array.isArray(entry.qaPairs) ? (entry.qaPairs as never[]) : undefined,
            mcqs: normalizeIncomingMcqs(entry.mcqs) as never[] | undefined,
            examTags: Array.isArray(entry.examTags) ? sanitizeStringArray(entry.examTags, 10, 40) : undefined,
            examBoardSlugs: Array.isArray(entry.examBoardSlugs) ? sanitizeStringArray(entry.examBoardSlugs, 12, 60) : undefined,
            subExamSlugs: Array.isArray(entry.subExamSlugs) ? sanitizeStringArray(entry.subExamSlugs, 16, 60) : undefined,
            mediaBlocks: Array.isArray(entry.mediaBlocks)
              ? normalizeNcertMediaBlocks({ mediaBlocks: entry.mediaBlocks as never })
              : undefined,
            calloutBoxes: Array.isArray(entry.calloutBoxes)
              ? normalizeNcertCalloutBoxes({ calloutBoxes: entry.calloutBoxes as never })
              : undefined,
          },
          aiModel,
          principal.label
        );
        return {
          action: res.action,
          slug: res.item.slug,
          chapterSlug: res.item.chapterSlug,
          topicSlug: res.item.topicSlug,
          contentType: res.item.contentType,
        };
      });
      return {
        ok: true,
        subjectSlug,
        processed: results.length,
        results,
      };
    },

    subject_update_item_fields: (args, { store, principal }) => {
      const identifier = sanitizeText(args.identifier, 140);
      if (!identifier) throw new Error('identifier is required.');
      const existing = store.getSubjectStudyItemByIdentifier(identifier);
      if (!existing) throw new Error(`Subject study item not found: ${identifier}`);
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const normalizedMedia = Array.isArray(args.mediaBlocks)
        ? normalizeNcertMediaBlocks({ mediaBlocks: args.mediaBlocks as never })
        : undefined;
      assertAuthenticStudyMediaUrls({
        coverImageUrl: typeof args.coverImageUrl === 'string' ? args.coverImageUrl : undefined,
        imageUrl: typeof args.imageUrl === 'string' ? args.imageUrl : undefined,
        mediaBlocks: normalizedMedia,
      });
      const res = store.upsertSubjectStudyItem(
        {
          id: existing.id,
          slug: existing.slug,
          subjectSlug: existing.subjectSlug,
          contentType: existing.contentType,
          chapterNumber: typeof args.chapterNumber === 'number' ? args.chapterNumber : undefined,
          chapterSlug: typeof args.chapterSlug === 'string' ? sanitizeText(args.chapterSlug, 100).toLowerCase() : undefined,
          topicSlug: typeof args.topicSlug === 'string' ? sanitizeText(args.topicSlug, 100).toLowerCase() : undefined,
          topicTitleEn: typeof args.topicTitleEn === 'string' ? sanitizeText(args.topicTitleEn, 200) : undefined,
          topicTitleHi: typeof args.topicTitleHi === 'string' ? sanitizeText(args.topicTitleHi, 220) : undefined,
          coverImageUrl: typeof args.coverImageUrl === 'string' ? args.coverImageUrl.trim() : undefined,
          coverAlt: typeof args.coverAlt === 'string' ? sanitizeText(args.coverAlt, 160) : undefined,
          titleEn: typeof args.titleEn === 'string' ? sanitizeText(args.titleEn, 220) : existing.titleEn,
          titleHi: typeof args.titleHi === 'string' ? sanitizeText(args.titleHi, 260) : undefined,
          summaryEn: typeof args.summaryEn === 'string' ? sanitizeText(args.summaryEn, 800) : undefined,
          summaryHi: typeof args.summaryHi === 'string' ? sanitizeText(args.summaryHi, 900) : undefined,
          bodyEn: typeof args.bodyEn === 'string' ? sanitizeText(args.bodyEn, 45000) : undefined,
          bodyHi: typeof args.bodyHi === 'string' ? sanitizeText(args.bodyHi, 50000) : undefined,
          keyPointsEn: Array.isArray(args.keyPointsEn) ? sanitizeStringArray(args.keyPointsEn, 30, 320) : undefined,
          keyPointsHi: Array.isArray(args.keyPointsHi) ? sanitizeStringArray(args.keyPointsHi, 30, 360) : undefined,
          qaPairs: Array.isArray(args.qaPairs) ? (args.qaPairs as never[]) : undefined,
          mcqs: normalizeIncomingMcqs(args.mcqs) as never[] | undefined,
          examTags: Array.isArray(args.examTags) ? sanitizeStringArray(args.examTags, 10, 40) : undefined,
          examBoardSlugs: Array.isArray(args.examBoardSlugs) ? sanitizeStringArray(args.examBoardSlugs, 12, 60) : undefined,
          subExamSlugs: Array.isArray(args.subExamSlugs) ? sanitizeStringArray(args.subExamSlugs, 16, 60) : undefined,
          mediaBlocks: Array.isArray(args.mediaBlocks)
            ? normalizeNcertMediaBlocks({ mediaBlocks: args.mediaBlocks as never })
            : undefined,
          calloutBoxes: Array.isArray(args.calloutBoxes)
            ? normalizeNcertCalloutBoxes({ calloutBoxes: args.calloutBoxes as never })
            : undefined,
          imageUrl: typeof args.imageUrl === 'string' ? sanitizeUrl(args.imageUrl) || undefined : undefined,
          imageAlt: typeof args.imageAlt === 'string' ? sanitizeText(args.imageAlt, 160) : undefined,
          pinned: typeof args.pinned === 'boolean' ? args.pinned : undefined,
          status: typeof args.status === 'string' ? (args.status as ContentStatus) : undefined,
        },
        aiModel,
        principal.label
      );
      const ncertDepthAudit = validateNcertStudyDepth(res.item);
      return { ok: true, action: res.action, slug: res.item.slug, item: res.item, ncertDepthAudit };
    },

    subject_append_ncert_media_and_callouts: (args, { store, principal }) => {
      const identifier = sanitizeText(args.identifier, 140);
      if (!identifier) throw new Error('identifier is required.');
      const existing = store.getSubjectStudyItemByIdentifier(identifier);
      if (!existing) throw new Error(`Subject study item not found: ${identifier}`);
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);

      const existingMedia = normalizeNcertMediaBlocks(existing);
      const incomingMedia = Array.isArray(args.mediaBlocks)
        ? normalizeNcertMediaBlocks({ mediaBlocks: args.mediaBlocks as never, titleEn: existing.titleEn, titleHi: existing.titleHi })
        : [];
      assertAuthenticStudyMediaUrls({ mediaBlocks: incomingMedia });
      const seenUrls = new Set(existingMedia.map((m) => m.url.trim().toLowerCase()));
      const mergedMedia = [...existingMedia];
      for (const m of incomingMedia) {
        const key = m.url.trim().toLowerCase();
        if (!key || seenUrls.has(key)) continue;
        seenUrls.add(key);
        mergedMedia.push({
          ...m,
          id: m.id || `fig_${mergedMedia.length + 1}`,
          figureLabel: m.figureLabel || `Fig. ${mergedMedia.length + 1}`,
        });
        if (mergedMedia.length >= NCERT_MAX_MEDIA_BLOCKS) break;
      }

      const existingCallouts = normalizeNcertCalloutBoxes(existing);
      const incomingCallouts = Array.isArray(args.calloutBoxes)
        ? normalizeNcertCalloutBoxes({ calloutBoxes: args.calloutBoxes as never })
        : [];
      const seenCallouts = new Set(existingCallouts.map((c) => `${c.variant}:${c.titleEn.trim().toLowerCase()}`));
      const mergedCallouts = [...existingCallouts];
      for (const c of incomingCallouts) {
        const key = `${c.variant}:${c.titleEn.trim().toLowerCase()}`;
        if (seenCallouts.has(key)) continue;
        seenCallouts.add(key);
        mergedCallouts.push({ ...c, id: c.id || `box_${mergedCallouts.length + 1}` });
        if (mergedCallouts.length >= 20) break;
      }

      const extraEn = typeof args.extraBodyEn === 'string' && args.extraBodyEn.trim() ? `\n\n${args.extraBodyEn.trim()}` : '';
      const extraHi = typeof args.extraBodyHi === 'string' && args.extraBodyHi.trim() ? `\n\n${args.extraBodyHi.trim()}` : '';

      const res = store.upsertSubjectStudyItem(
        {
          id: existing.id,
          slug: existing.slug,
          subjectSlug: existing.subjectSlug,
          contentType: existing.contentType,
          titleEn: existing.titleEn,
          bodyEn: extraEn ? sanitizeText(`${existing.bodyEn || ''}${extraEn}`, 45000) : undefined,
          bodyHi: extraHi ? sanitizeText(`${existing.bodyHi || ''}${extraHi}`, 50000) : undefined,
          mediaBlocks: mergedMedia,
          calloutBoxes: mergedCallouts,
        },
        aiModel,
        principal.label
      );
      const ncertDepthAudit = validateNcertStudyDepth(res.item);
      return {
        ok: true,
        slug: res.item.slug,
        addedMediaCount: mergedMedia.length - existingMedia.length,
        totalMediaCount: mergedMedia.length,
        addedCalloutCount: mergedCallouts.length - existingCallouts.length,
        totalCalloutCount: mergedCallouts.length,
        ncertDepthAudit,
      };
    },

    subject_delete_or_archive_item: (args, { store, principal }) => {
      const identifier = sanitizeText(args.identifier, 140);
      if (!identifier) throw new Error('identifier is required.');
      const mode = args.mode === 'delete' ? 'delete' : 'archive';
      if (mode === 'delete' && args.userConfirmedDelete !== true) {
        throw new Error('Delete Permission Guard: Set userConfirmedDelete=true ONLY after explicit user confirmation.');
      }
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const updated = store.archiveOrDeleteSubjectStudyItem(identifier, mode, aiModel, principal.label);
      if (!updated) throw new Error(`Subject study item not found: ${identifier}`);
      return { ok: true, action: mode, slug: updated.slug, status: updated.status };
    },

    subject_list_mock_tests: (args, { store }) => {
      const subjectSlug = typeof args.subjectSlug === 'string' && args.subjectSlug.trim()
        ? args.subjectSlug.trim().toLowerCase()
        : undefined;
      const tests = store.getCaMockTests(true).filter((m) => {
        const sub = (m.subjectSlug || 'current-affairs').toLowerCase();
        if (subjectSlug) return sub === subjectSlug;
        return sub !== 'current-affairs';
      });
      return {
        ok: true,
        count: tests.length,
        mockTests: tests.map((m) => ({
          id: m.id,
          slug: m.slug,
          subjectSlug: m.subjectSlug || 'current-affairs',
          titleEn: m.titleEn,
          titleHi: m.titleHi,
          examTag: m.examTag,
          durationMinutes: m.durationMinutes,
          questionCount: m.questions.length,
          defaultNegativeMarking: m.defaultNegativeMarking,
          status: m.status,
          updatedAt: m.updatedAt,
        })),
      };
    },

    subject_upsert_mock_test: (args, { store, principal }) => {
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const subjectSlug = sanitizeText(args.subjectSlug, 60).toLowerCase() || 'current-affairs';
      const subjectMeta = store.getExamSubjects(true).find((s) => s.slug === subjectSlug);
      const normalizedQuestions = (normalizeIncomingMcqs(args.questions) || []) as Array<Partial<PracticeMcq>>;
      if (normalizedQuestions.length === 0) {
        throw new Error('At least 1 authentic PYQ question is required to create or update a mock test.');
      }
      const pyqAudit = validateAuthenticPyqBatch(normalizedQuestions);
      if (!pyqAudit.valid) {
        throw new Error(
          `MANDATORY AUTHENTIC PYQ PROVENANCE BLOCKED: Every mock test question MUST include real pyqExamName, pyqDate/pyqShift, pyqQuestionNumber (exact Q.No. on source paper), and a real direct https:// pyqSourceUrl (from any authentic PYQ platform or official paper — NEVER fabricated questions or bare homepages). Fix:\n- ${pyqAudit.errors.join('\n- ')}`
        );
      }
      const res = store.upsertCaMockTest(
        {
          slug: typeof args.slug === 'string' ? args.slug : undefined,
          subjectSlug,
          titleEn: sanitizeText(args.titleEn, 200),
          titleHi: typeof args.titleHi === 'string' ? sanitizeText(args.titleHi, 240) : undefined,
          descriptionEn: typeof args.descriptionEn === 'string' ? sanitizeText(args.descriptionEn, 600) : undefined,
          descriptionHi: typeof args.descriptionHi === 'string' ? sanitizeText(args.descriptionHi, 700) : undefined,
          category: subjectMeta?.nameEn || subjectSlug,
          examTag: typeof args.examTag === 'string' ? sanitizeText(args.examTag, 60) : 'RRB / SSC / UPSC',
          durationMinutes: typeof args.durationMinutes === 'number' ? args.durationMinutes : 15,
          defaultNegativeMarking:
            args.defaultNegativeMarking === 0 ||
            args.defaultNegativeMarking === 0.25 ||
            args.defaultNegativeMarking === 0.33 ||
            args.defaultNegativeMarking === 0.5 ||
            args.defaultNegativeMarking === 1
              ? args.defaultNegativeMarking
              : 0.33,
          marksPerQuestion: typeof args.marksPerQuestion === 'number' ? args.marksPerQuestion : 1,
          pyqVerified: true,
          pyqChecklistVerified: true,
          questions: normalizedQuestions as never[],
          pinned: typeof args.pinned === 'boolean' ? args.pinned : undefined,
        },
        aiModel,
        principal.label
      );
      return {
        ok: true,
        action: res.action,
        slug: res.mockTest.slug,
        subjectSlug: res.mockTest.subjectSlug,
        questionCount: res.mockTest.questions.length,
        publicUrl: `/exam-prep?subject=${subjectSlug}&tab=mock_test`,
      };
    },

    exam_get_full_length_pyq_rules: () => ({
      ok: true,
      strictZeroExcuseMandate: [
        '1) ZERO EXCUSES ON FULL-LENGTH QUESTION COUNTS (75 / 80 / 100 / 150 / 200 QUESTIONS): NEVER publish a half-baked 25 or 50-question full-length mock! Our server automatically holds incomplete full-length mocks as `status: "draft"` until you append authentic PYQ batches via `exam_append_mock_test_questions` and reach 100% of `targetQuestionCount`, at which point it auto-publishes.',
        '2) 100% AUTHENTIC PREVIOUS-YEAR QUESTIONS (PYQs) WITH MANDATORY DIRECT SOURCE URL & ORIGINAL QUESTION NUMBER: Every single question in EVERY mock test (Full-Length, Chapter-Wise, Mini, Exam-Oriented Mini, Subject, Current Affairs) MUST include: `pyqExamName`, `pyqDate`, `pyqShift`, `pyqQuestionNumber` (exact Q.No. from the source paper so clicking the link lets the student verify that exact question), AND `pyqSourceUrl` (real direct HTTPS URL from ANY genuine PYQ source — Testbook, Oliveboard, Adda247, Prepp, JagranJosh, official RRB/SSC/CSBC/BPSC/UPSC PDFs). Bare homepages, placeholders, or fabricated AI MCQs are HARD-REJECTED.',
        '3) NEVER PUT EXAM/SHIFT TAGS INSIDE QUESTION TEXT: Never write "(RRB NTPC Question Paper Shift 1)" inside `questionEn` or `questionHi`. Pass them strictly in `pyqExamName`, `pyqDate`, `pyqShift`, `pyqQuestionNumber`, `pyqSourceUrl` so the CBT header renders them cleanly in the designated top-right source slot.',
        '4) MANDATORY PRE-BUILD EXAM RESEARCH CHECKLIST (SECTION-WISE vs MIXED — STRICTLY ENFORCED BY BLUEPRINT): Before creating ANY mock test, web-search the latest official exam pattern and verify: (a) Exact Total Questions, (b) Exact Duration in Minutes, (c) Exact Marks per Question & Official Negative Marking (0 / 0.25 / 0.33 / 0.5 / 1), (d) Exact Real Paper Mode (`paperMode: "section_wise"` for tabbed TCS iON / NTA / NLU papers like RRB NTPC CBT-1 [100 Qs: GA 40, Maths 30, Reasoning 30], RRB Group D [100 Qs], SSC GD [80 Qs], SSC CGL [100 Qs], SSC CHSL [100 Qs], Bihar Police [100 Qs], IIT-JEE Main [75 Qs: Phy 25, Chem 25, Maths 25], NEET UG [180 Qs: Phy 45, Chem 45, Bio 90], CLAT UG [120 Qs]; `paperMode: "mixed"` ONLY for real single combined papers like RRB ALP CBT-1 [75 Qs], BPSC Prelims [150 Qs], UPSC Prelims [100 Qs]).',
        '5) STRICT BILINGUAL + LATEX + FIGURE QUALITY: Every PYQ MUST have crisp English + natural Hindi Devanagari (`questionEn`, `questionHi`, `optionsEn[4]`, `optionsHi[4]`, `correctIndex`, `explanationEn`, `explanationHi`, `solutionStepsEn`, `solutionStepsHi`, `shortcutTipEn`, `shortcutTipHi`, `topic`).',
        `6) ${LATEX_AND_FIGURE_AUTHORING_RULE_TEXT}`,
        `7) ${MANDATORY_PRE_WORK_CHECKLIST_RULE_TEXT}`,
        `8) ${MIX_LANGUAGE_ENGLISH_WORD_RULE_TEXT}`,
        `9) ${VERBATIM_PDF_SOLUTION_RULE_TEXT}`,
      ],
      preBuildExamResearchChecklist: [
        'Step 1: Search latest official exam pattern online — confirm total questions, durationMinutes, marksPerQuestion, negativeMarking, and whether the real exam is `mixed` or `section_wise`.',
        'Step 2: Locate real authentic PYQ question papers/pages from ANY verified source (Testbook, Oliveboard, Adda247, Prepp, official RRB/SSC/CSBC/BPSC/UPSC papers).',
        'Step 3: For EVERY question, record `pyqExamName`, `pyqDate`, `pyqShift`, exact original `pyqQuestionNumber`, and the direct HTTPS `pyqSourceUrl`.',
        'Step 4: Keep `questionEn` and `questionHi` 100% clean (ZERO inline "(RRB NTPC Shift 1)" text inside question stems).',
        'Step 5: For Full-Length mocks, call `exam_create_full_length_mock_test` with Batch 1 (25–35 PYQs) and immediately continue calling `exam_append_mock_test_questions` until `remainingQuestionsNeeded === 0` and `autoPublished === true`.',
      ],
      mandatoryAuthenticPyqSourceAndChecklistRule: STRICT_PYQ_SOURCE_AND_CHECKLIST_RULE_TEXT,
      mandatoryPreWorkChecklistRule: MANDATORY_PRE_WORK_CHECKLIST_RULE_TEXT,
      mixLanguageEnglishWordRule: MIX_LANGUAGE_ENGLISH_WORD_RULE_TEXT,
      verbatimPdfSolutionRule: VERBATIM_PDF_SOLUTION_RULE_TEXT,
      latexAndFigureAuthoringRule: LATEX_AND_FIGURE_AUTHORING_RULE_TEXT,
      officialExamBlueprintsReference: OFFICIAL_EXAM_BLUEPRINTS.map((bp) => ({
        examCode: bp.examCode,
        exam: bp.examName,
        paperMode: bp.paperMode,
        totalQuestions: bp.targetQuestionCount,
        durationMinutes: bp.durationMinutes,
        marksPerQuestion: bp.marksPerQuestion,
        defaultNegativeMarking: bp.defaultNegativeMarking,
        sections: bp.sectionSummary,
        patternNote: bp.patternNote,
      })),
    }),

    exam_create_full_length_mock_test: (args, { store, principal }) => {
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const normalizedQuestions = (normalizeIncomingMcqs(args.questions) || []) as Array<Partial<PracticeMcq>>;
      if (normalizedQuestions.length === 0) {
        throw new Error('At least 1 authentic PYQ question is required to create a full-length mock test.');
      }
      const pyqAudit = validateAuthenticPyqBatch(normalizedQuestions);
      if (!pyqAudit.valid) {
        throw new Error(
          `MANDATORY AUTHENTIC PYQ PROVENANCE BLOCKED: Every full-length mock question MUST include real pyqExamName, pyqDate/pyqShift, pyqQuestionNumber, and direct authentic https:// pyqSourceUrl (never homepages or fabricated questions). Fix:\n- ${pyqAudit.errors.join('\n- ')}`
        );
      }
      const examHint = [args.examCode, args.examTag, args.titleEn].filter(Boolean).join(' ');
      const blueprint = resolveOfficialExamBlueprint(examHint);
      const requestedPaperMode =
        args.paperMode === 'mixed' || args.paperMode === 'section_wise' ? args.paperMode : blueprint?.paperMode;
      const completeness = evaluateMockTestCompleteness({
        isFullLength: true,
        mockType: 'full_length_exam',
        examHint,
        questionsCount: normalizedQuestions.length,
        targetQuestionCount: typeof args.targetQuestionCount === 'number' ? args.targetQuestionCount : blueprint?.targetQuestionCount,
        requestedPaperMode,
      });
      const neg =
        args.defaultNegativeMarking === 0 ||
        args.defaultNegativeMarking === 0.25 ||
        args.defaultNegativeMarking === 0.33 ||
        args.defaultNegativeMarking === 0.5 ||
        args.defaultNegativeMarking === 1
          ? args.defaultNegativeMarking
          : blueprint?.defaultNegativeMarking ?? 0.33;
      const effectiveSections =
        completeness.paperMode === 'mixed'
          ? undefined
          : Array.isArray(args.sections) && args.sections.length > 0
            ? (args.sections as MockTestSection[])
            : blueprint
              ? buildDefaultSectionsForBlueprint(blueprint, normalizedQuestions.length)
              : undefined;
      const res = store.upsertCaMockTest(
        {
          slug: typeof args.slug === 'string' ? args.slug : undefined,
          subjectSlug: 'full-length-exam',
          mockType: 'full_length_exam',
          examCode: sanitizeText(args.examCode, 40).toUpperCase(),
          isFullLength: true,
          pyqVerified: true,
          pyqChecklistVerified: args.pyqChecklistVerified !== false,
          pyqSourceYears: sanitizeText(args.pyqSourceYears || 'Official Previous-Year Papers', 140),
          paperMode: completeness.paperMode,
          targetQuestionCount: completeness.requiredCount,
          sections: effectiveSections,
          titleEn: sanitizeText(args.titleEn, 200),
          titleHi: typeof args.titleHi === 'string' ? sanitizeText(args.titleHi, 240) : undefined,
          descriptionEn: typeof args.descriptionEn === 'string' ? sanitizeText(args.descriptionEn, 600) : undefined,
          descriptionHi: typeof args.descriptionHi === 'string' ? sanitizeText(args.descriptionHi, 700) : undefined,
          category: 'Full-Length Exam PYQ',
          examTag: typeof args.examTag === 'string' ? sanitizeText(args.examTag, 80) : sanitizeText(args.examCode, 40),
          durationMinutes: typeof args.durationMinutes === 'number' ? args.durationMinutes : blueprint?.durationMinutes ?? 60,
          defaultNegativeMarking: neg,
          marksPerQuestion: typeof args.marksPerQuestion === 'number' ? args.marksPerQuestion : blueprint?.marksPerQuestion ?? 1,
          questions: normalizedQuestions as never[],
          status: completeness.recommendedStatus,
          pinned: typeof args.pinned === 'boolean' ? args.pinned : true,
        },
        aiModel,
        principal.label
      );
      return {
        ok: true,
        action: res.action,
        id: res.mockTest.id,
        slug: res.mockTest.slug,
        examCode: res.mockTest.examCode,
        paperMode: res.mockTest.paperMode || completeness.paperMode,
        status: res.mockTest.status,
        questionCount: res.mockTest.questions.length,
        targetQuestionCount: completeness.requiredCount,
        incompleteDraft: !completeness.isComplete,
        remainingQuestionsNeeded: completeness.remainingQuestionsNeeded,
        durationMinutes: res.mockTest.durationMinutes,
        defaultNegativeMarking: res.mockTest.defaultNegativeMarking,
        pyqVerified: res.mockTest.pyqVerified,
        nextStepHint: completeness.isComplete
          ? 'Full-length mock test is 100% complete and PUBLISHED live!'
          : `HELD AS DRAFT (${res.mockTest.questions.length}/${completeness.requiredCount}): DO NOT STOP! Immediately search ${completeness.remainingQuestionsNeeded} more authentic PYQs and call exam_append_mock_test_questions with identifier="${res.mockTest.slug}" in batches of 25-35. It will AUTO-PUBLISH once ${completeness.requiredCount} questions are reached.`,
        publicUrl: '/exam-prep?view=mock_test',
      };
    },

    exam_append_mock_test_questions: (args, { store, principal }) => {
      const identifier = sanitizeText(args.identifier, 140);
      if (!identifier) throw new Error('identifier (mock test ID or slug) is required.');
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const normalizedQuestions = (normalizeIncomingMcqs(args.questions) || []) as Array<Partial<PracticeMcq>>;
      if (normalizedQuestions.length === 0) throw new Error('questions array with at least 1 question is required.');
      const pyqAudit = validateAuthenticPyqBatch(normalizedQuestions);
      if (!pyqAudit.valid) {
        throw new Error(
          `MANDATORY AUTHENTIC PYQ PROVENANCE BLOCKED: Every appended PYQ MUST include real pyqExamName, pyqDate/pyqShift, pyqQuestionNumber, and direct authentic https:// pyqSourceUrl. Fix:\n- ${pyqAudit.errors.join('\n- ')}`
        );
      }
      const res = store.appendMockTestQuestions(
        identifier,
        normalizedQuestions as never[],
        aiModel,
        principal.label,
        {
          sections: Array.isArray(args.sections) ? (args.sections as MockTestSection[]) : undefined,
          durationMinutes: typeof args.durationMinutes === 'number' ? args.durationMinutes : undefined,
          pyqSourceYears: typeof args.pyqSourceYears === 'string' ? args.pyqSourceYears : undefined,
          paperMode: args.paperMode === 'mixed' || args.paperMode === 'section_wise' ? args.paperMode : undefined,
        }
      );
      if (!res) {
        throw new Error(`Mock test not found: ${identifier}`);
      }
      return {
        ok: true,
        slug: res.mockTest.slug,
        status: res.mockTest.status,
        autoPublished: res.autoPublished,
        addedCount: res.addedCount,
        totalQuestions: res.totalQuestions,
        targetQuestionCount: res.targetQuestionCount,
        remainingQuestionsNeeded: res.remainingQuestionsNeeded,
        maxSupported: 200,
        sectionsCount: res.mockTest.sections?.length || 0,
        nextStepHint:
          res.remainingQuestionsNeeded > 0
            ? `STILL DRAFT (${res.totalQuestions}/${res.targetQuestionCount}): Append ${res.remainingQuestionsNeeded} more authentic PYQs via exam_append_mock_test_questions to auto-publish.`
            : 'Complete! Mock test is live & published.',
        publicUrl: '/exam-prep?view=mock_test',
      };
    },

    exam_list_full_length_mock_tests: (args, { store }) => {
      const examCodeFilter =
        typeof args.examCode === 'string' && args.examCode.trim()
          ? args.examCode.trim().toUpperCase()
          : '';
      const tests = store.getCaMockTests(true).filter((m) => {
        const isFull = m.mockType === 'full_length_exam' || Boolean(m.isFullLength) || m.subjectSlug === 'full-length-exam';
        if (!isFull) return false;
        if (examCodeFilter && (m.examCode || '').toUpperCase() !== examCodeFilter) return false;
        return true;
      });
      return {
        ok: true,
        count: tests.length,
        mockTests: tests.map((m) => ({
          id: m.id,
          slug: m.slug,
          status: m.status,
          examCode: m.examCode || null,
          paperMode: m.paperMode || 'section_wise',
          targetQuestionCount: m.targetQuestionCount || null,
          titleEn: m.titleEn,
          titleHi: m.titleHi,
          examTag: m.examTag,
          questionCount: m.questions.length,
          durationMinutes: m.durationMinutes,
          marksPerQuestion: m.marksPerQuestion,
          defaultNegativeMarking: m.defaultNegativeMarking,
          pyqVerified: Boolean(m.pyqVerified),
          pyqSourceYears: m.pyqSourceYears || null,
          sections: m.sections || [],
          updatedAt: m.updatedAt,
        })),
      };
    },

    exam_upsert_exam_folder_mock: (args, { store, principal }) => {
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const normalizedQuestions = (normalizeIncomingMcqs(args.questions) || []) as Array<Partial<PracticeMcq>>;
      if (normalizedQuestions.length === 0) {
        throw new Error('At least 1 authentic PYQ question is required.');
      }
      const pyqAudit = validateAuthenticPyqBatch(normalizedQuestions);
      if (!pyqAudit.valid) {
        throw new Error(
          `MANDATORY AUTHENTIC PYQ PROVENANCE BLOCKED: Every mock test question MUST include real pyqExamName, pyqDate/pyqShift, pyqQuestionNumber, and a real direct https:// pyqSourceUrl (from any authentic PYQ platform or official paper). Fix:\n- ${pyqAudit.errors.join('\n- ')}`
        );
      }
      const rawCat = String(args.mockCategory || 'full_length').trim().toLowerCase();
      const mockCategory: MockTestCategory =
        rawCat === 'short_mock' || rawCat === 'chapter_wise' ? rawCat : 'full_length';
      const isFull = mockCategory === 'full_length';
      const examHint = [args.examCode, args.examGroupSlug, args.examGroupTitleEn, args.examTag, args.titleEn]
        .filter(Boolean)
        .join(' ');
      const blueprint = resolveOfficialExamBlueprint(examHint);
      const completeness = evaluateMockTestCompleteness({
        isFullLength: isFull,
        mockCategory,
        examHint,
        questionsCount: normalizedQuestions.length,
        targetQuestionCount: typeof args.targetQuestionCount === 'number' ? args.targetQuestionCount : blueprint?.targetQuestionCount,
        requestedPaperMode:
          args.paperMode === 'mixed' || args.paperMode === 'section_wise' ? args.paperMode : blueprint?.paperMode,
      });
      const neg =
        args.defaultNegativeMarking === 0 ||
        args.defaultNegativeMarking === 0.25 ||
        args.defaultNegativeMarking === 0.33 ||
        args.defaultNegativeMarking === 0.5 ||
        args.defaultNegativeMarking === 1
          ? args.defaultNegativeMarking
          : blueprint?.defaultNegativeMarking ?? 0.33;
      const res = store.upsertCaMockTest(
        {
          slug: typeof args.slug === 'string' ? args.slug : undefined,
          subjectSlug:
            typeof args.subjectSlug === 'string' && args.subjectSlug.trim()
              ? args.subjectSlug.trim().toLowerCase()
              : isFull
                ? 'full-length-exam'
                : 'current-affairs',
          mockType: isFull ? 'full_length_exam' : 'subject',
          mockCategory,
          examGroupSlug: typeof args.examGroupSlug === 'string' ? sanitizeText(args.examGroupSlug, 80).toLowerCase() : undefined,
          examGroupTitleEn: typeof args.examGroupTitleEn === 'string' ? sanitizeText(args.examGroupTitleEn, 120) : undefined,
          examGroupTitleHi: typeof args.examGroupTitleHi === 'string' ? sanitizeText(args.examGroupTitleHi, 140) : undefined,
          mockNumber: typeof args.mockNumber === 'number' ? args.mockNumber : undefined,
          chapterSlug: typeof args.chapterSlug === 'string' ? sanitizeText(args.chapterSlug, 100).toLowerCase() : undefined,
          coverImageUrl: typeof args.coverImageUrl === 'string' ? args.coverImageUrl.trim() : undefined,
          examCode: typeof args.examCode === 'string' ? sanitizeText(args.examCode, 40).toUpperCase() : undefined,
          isFullLength: isFull,
          pyqVerified: true,
          pyqChecklistVerified: args.pyqChecklistVerified !== false,
          pyqSourceYears: typeof args.pyqSourceYears === 'string' ? sanitizeText(args.pyqSourceYears, 140) : undefined,
          paperMode: completeness.paperMode,
          targetQuestionCount: isFull ? completeness.requiredCount : undefined,
          sections:
            completeness.paperMode === 'mixed'
              ? undefined
              : Array.isArray(args.sections)
                ? (args.sections as MockTestSection[])
                : undefined,
          titleEn: sanitizeText(args.titleEn, 200),
          titleHi: typeof args.titleHi === 'string' ? sanitizeText(args.titleHi, 240) : undefined,
          descriptionEn: typeof args.descriptionEn === 'string' ? sanitizeText(args.descriptionEn, 600) : undefined,
          descriptionHi: typeof args.descriptionHi === 'string' ? sanitizeText(args.descriptionHi, 700) : undefined,
          category: isFull ? 'Full-Length Exam PYQ' : sanitizeText(args.examGroupTitleEn || 'Mock Test', 60),
          examTag: typeof args.examTag === 'string' ? sanitizeText(args.examTag, 80) : sanitizeText(args.examGroupTitleEn || 'RRB / SSC', 80),
          durationMinutes: typeof args.durationMinutes === 'number' ? args.durationMinutes : isFull ? blueprint?.durationMinutes ?? 60 : 15,
          defaultNegativeMarking: neg,
          marksPerQuestion: typeof args.marksPerQuestion === 'number' ? args.marksPerQuestion : blueprint?.marksPerQuestion ?? 1,
          questions: normalizedQuestions as never[],
          status: completeness.recommendedStatus,
          pinned: typeof args.pinned === 'boolean' ? args.pinned : isFull,
        },
        aiModel,
        principal.label
      );
      return {
        ok: true,
        action: res.action,
        slug: res.mockTest.slug,
        status: res.mockTest.status,
        paperMode: res.mockTest.paperMode || completeness.paperMode,
        mockCategory: res.mockTest.mockCategory,
        examGroupSlug: res.mockTest.examGroupSlug || null,
        mockNumber: res.mockTest.mockNumber ?? null,
        questionCount: res.mockTest.questions.length,
        targetQuestionCount: isFull ? completeness.requiredCount : res.mockTest.questions.length,
        incompleteDraft: !completeness.isComplete,
        remainingQuestionsNeeded: completeness.remainingQuestionsNeeded,
        nextStepHint: completeness.isComplete
          ? 'Mock test published live!'
          : `HELD AS DRAFT (${res.mockTest.questions.length}/${completeness.requiredCount}): Continue appending ${completeness.remainingQuestionsNeeded} authentic PYQs via exam_append_mock_test_questions until complete.`,
        publicUrl: '/exam-prep?view=mock_test',
      };
    },

    class_notes_publish_card: (args, { store, principal }) => {
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const subjectSlug = sanitizeText(args.subjectSlug, 60).toLowerCase() || 'current-affairs';
      const titleEn = sanitizeText(args.titleEn, 220);
      if (!titleEn) throw new Error('titleEn is required.');
      const normalizedMcqs = normalizeIncomingMcqs(args.mcqs) as never[] | undefined;
      const autoCrossLink = args.autoCreateCrossLinkedMock !== false && Array.isArray(normalizedMcqs) && normalizedMcqs.length > 0;
      let linkedMockSlug: string | undefined;

      if (autoCrossLink && normalizedMcqs) {
        const pyqAudit = validateAuthenticPyqBatch(normalizedMcqs as Array<Partial<PracticeMcq>>);
        if (!pyqAudit.valid) {
          throw new Error(
            `MANDATORY AUTHENTIC PYQ PROVENANCE BLOCKED: When publishing Class Notes with an auto-linked CBT Mock Test, every MCQ MUST include pyqExamName, pyqDate/pyqShift, pyqQuestionNumber, and direct authentic https:// pyqSourceUrl. Fix:\n- ${pyqAudit.errors.join('\n- ')}`
          );
        }
        const subjectMeta = store.getExamSubjects(true).find((s) => s.slug === subjectSlug);
        const mockSlugBase =
          typeof args.slug === 'string' && args.slug.trim()
            ? `class-mock-${args.slug.trim().toLowerCase()}`
            : `class-mock-${subjectSlug}-${titleEn.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}`;
        const crossMock = store.upsertCaMockTest(
          {
            slug: mockSlugBase,
            subjectSlug,
            mockType: 'subject',
            mockCategory: 'short_mock',
            chapterSlug: typeof args.chapterSlug === 'string' ? sanitizeText(args.chapterSlug, 100).toLowerCase() : undefined,
            titleEn: `${titleEn} — Class Mock Test`,
            titleHi: typeof args.titleHi === 'string' ? `${sanitizeText(args.titleHi, 220)} — Class Mock Test` : `${titleEn} — Class Mock Test`,
            descriptionEn: `Practice Mock Test linked from Class Notes (${sanitizeText(args.teacherCardName || args.teacherName || subjectMeta?.nameEn || subjectSlug, 80)}).`,
            descriptionHi: `Class Notes (${sanitizeText(args.teacherCardName || args.teacherName || subjectMeta?.nameEn || subjectSlug, 80)}) से जुड़ा अभ्यास Mock Test।`,
            category: subjectMeta?.nameEn || subjectSlug,
            examTag: Array.isArray(args.examTags) && args.examTags.length > 0 ? sanitizeText(args.examTags[0], 60) : 'Class Notes Mock',
            durationMinutes: Math.max(5, Math.min(60, Math.ceil(normalizedMcqs.length * 1))),
            defaultNegativeMarking: 0.33,
            marksPerQuestion: 1,
            questions: normalizedMcqs,
          },
          aiModel,
          principal.label
        );
        linkedMockSlug = crossMock.mockTest.slug;
      }

      const res = store.upsertSubjectStudyItem(
        {
          slug: typeof args.slug === 'string' ? args.slug : undefined,
          subjectSlug,
          contentType: 'class_notes',
          classNumber: typeof args.classNumber === 'number' ? args.classNumber : undefined,
          teacherName: typeof args.teacherName === 'string' ? sanitizeText(args.teacherName, 120) : undefined,
          teacherCardName: typeof args.teacherCardName === 'string' ? sanitizeText(args.teacherCardName, 120) : undefined,
          chapterSlug: typeof args.chapterSlug === 'string' ? sanitizeText(args.chapterSlug, 100).toLowerCase() : undefined,
          topicSlug: typeof args.topicSlug === 'string' ? sanitizeText(args.topicSlug, 100).toLowerCase() : undefined,
          verbatimPdfSolution: typeof args.verbatimPdfSolution === 'boolean' ? args.verbatimPdfSolution : undefined,
          linkedMockSlug,
          coverImageUrl: typeof args.coverImageUrl === 'string' ? args.coverImageUrl.trim() : undefined,
          coverAlt: typeof args.coverAlt === 'string' ? sanitizeText(args.coverAlt, 160) : undefined,
          classDate: typeof args.classDate === 'string' ? sanitizeText(args.classDate, 32) : undefined,
          videoUrl: typeof args.videoUrl === 'string' ? sanitizeUrl(args.videoUrl) || undefined : undefined,
          titleEn,
          titleHi: typeof args.titleHi === 'string' ? sanitizeText(args.titleHi, 260) : undefined,
          summaryEn: typeof args.summaryEn === 'string' ? sanitizeText(args.summaryEn, 800) : undefined,
          summaryHi: typeof args.summaryHi === 'string' ? sanitizeText(args.summaryHi, 900) : undefined,
          bodyEn: typeof args.bodyEn === 'string' ? sanitizeText(args.bodyEn, 14000) : undefined,
          bodyHi: typeof args.bodyHi === 'string' ? sanitizeText(args.bodyHi, 16000) : undefined,
          keyPointsEn: Array.isArray(args.keyPointsEn) ? sanitizeStringArray(args.keyPointsEn, 24, 300) : undefined,
          keyPointsHi: Array.isArray(args.keyPointsHi) ? sanitizeStringArray(args.keyPointsHi, 24, 340) : undefined,
          qaPairs: Array.isArray(args.qaPairs) ? (args.qaPairs as never[]) : undefined,
          mcqs: normalizedMcqs,
          examTags: Array.isArray(args.examTags) ? sanitizeStringArray(args.examTags, 10, 40) : undefined,
          pinned: typeof args.pinned === 'boolean' ? args.pinned : undefined,
          status: 'published',
        },
        aiModel,
        principal.label
      );
      return {
        ok: true,
        action: res.action,
        id: res.item.id,
        slug: res.item.slug,
        subjectSlug: res.item.subjectSlug,
        classNumber: res.item.classNumber ?? null,
        teacherCardName: res.item.teacherCardName || res.item.teacherName || null,
        verbatimPdfSolution: Boolean(res.item.verbatimPdfSolution),
        linkedMockSlug: res.item.linkedMockSlug || null,
        qaCount: res.item.qaPairs?.length || 0,
        mcqCount: res.item.mcqs?.length || 0,
        publicUrl: `/exam-prep?subject=${res.item.subjectSlug}&tab=class_notes`,
        offlineHtmlUrl: `/api/public/exam-prep/class-notes/${res.item.slug}/export.html?lang=hi`,
        offlineBilingualHtmlUrl: `/api/public/exam-prep/class-notes/${res.item.slug}/export.html?lang=bilingual`,
      };
    },

    class_notes_list_cards: (args, { store }) => {
      const subjectSlug =
        typeof args.subjectSlug === 'string' && args.subjectSlug.trim()
          ? args.subjectSlug.trim().toLowerCase()
          : undefined;
      const limit = Math.min(Math.max(Number(args.limit) || 30, 1), 100);
      const items = store
        .getSubjectStudyItems(subjectSlug, 'class_notes', true)
        .sort((a, b) => (a.classNumber ?? 999) - (b.classNumber ?? 999) || b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, limit);
      return {
        ok: true,
        count: items.length,
        cards: items.map((c) => ({
          id: c.id,
          slug: c.slug,
          subjectSlug: c.subjectSlug,
          classNumber: c.classNumber ?? null,
          teacherName: c.teacherName || null,
          classDate: c.classDate || null,
          videoUrl: c.videoUrl || null,
          titleEn: c.titleEn,
          titleHi: c.titleHi,
          qaCount: c.qaPairs?.length || 0,
          mcqCount: c.mcqs?.length || 0,
          status: c.status,
          updatedAt: c.updatedAt,
        })),
      };
    },

    class_notes_append_practice_and_oneliners: (args, { store, principal }) => {
      const identifier = sanitizeText(args.identifier, 140);
      if (!identifier) throw new Error('identifier is required.');
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const res = store.appendSubjectStudyItemContent(
        identifier,
        {
          qaPairs: Array.isArray(args.qaPairs) ? (args.qaPairs as never[]) : undefined,
          mcqs: normalizeIncomingMcqs(args.mcqs) as never[] | undefined,
          keyPointsEn: Array.isArray(args.keyPointsEn) ? sanitizeStringArray(args.keyPointsEn, 24, 300) : undefined,
          keyPointsHi: Array.isArray(args.keyPointsHi) ? sanitizeStringArray(args.keyPointsHi, 24, 340) : undefined,
          appendBodyEn: typeof args.extraBodyEn === 'string' ? sanitizeText(args.extraBodyEn, 8000) : undefined,
          appendBodyHi: typeof args.extraBodyHi === 'string' ? sanitizeText(args.extraBodyHi, 9000) : undefined,
        },
        aiModel,
        principal.label
      );
      if (!res) {
        throw new Error(`Class Note card not found: ${identifier}`);
      }
      return {
        ok: true,
        slug: res.item.slug,
        addedQa: res.addedQa,
        addedMcqs: res.addedMcqs,
        totalQa: res.item.qaPairs?.length || 0,
        totalMcqs: res.item.mcqs?.length || 0,
        publicUrl: `/exam-prep?subject=${res.item.subjectSlug}&tab=class_notes`,
      };
    },

    class_notes_update_or_archive: (args, { store, principal }) => {
      const identifier = sanitizeText(args.identifier, 140);
      if (!identifier) throw new Error('identifier is required.');
      const action = args.action === 'archive' || args.action === 'delete' ? args.action : 'update';
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      if (action === 'archive' || action === 'delete') {
        if (action === 'delete' && args.userConfirmedDelete !== true) {
          throw new Error('Delete Permission Guard: Set userConfirmedDelete=true ONLY after explicit user confirmation.');
        }
        const updated = store.archiveOrDeleteSubjectStudyItem(identifier, action, aiModel, principal.label);
        if (!updated) throw new Error(`Class Note card not found: ${identifier}`);
        return { ok: true, action, slug: updated.slug, status: updated.status };
      }
      const existing = store.getSubjectStudyItemByIdentifier(identifier);
      if (!existing) throw new Error(`Class Note card not found: ${identifier}`);
      const res = store.upsertSubjectStudyItem(
        {
          id: existing.id,
          slug: existing.slug,
          subjectSlug: existing.subjectSlug,
          contentType: 'class_notes',
          classNumber: typeof args.classNumber === 'number' ? args.classNumber : existing.classNumber,
          teacherName: typeof args.teacherName === 'string' ? sanitizeText(args.teacherName, 120) : existing.teacherName,
          classDate: typeof args.classDate === 'string' ? sanitizeText(args.classDate, 32) : existing.classDate,
          videoUrl: typeof args.videoUrl === 'string' ? sanitizeUrl(args.videoUrl) || undefined : existing.videoUrl,
          titleEn: typeof args.titleEn === 'string' ? sanitizeText(args.titleEn, 220) : existing.titleEn,
          titleHi: typeof args.titleHi === 'string' ? sanitizeText(args.titleHi, 260) : undefined,
          summaryEn: typeof args.summaryEn === 'string' ? sanitizeText(args.summaryEn, 800) : undefined,
          summaryHi: typeof args.summaryHi === 'string' ? sanitizeText(args.summaryHi, 900) : undefined,
          bodyEn: typeof args.bodyEn === 'string' ? sanitizeText(args.bodyEn, 14000) : undefined,
          bodyHi: typeof args.bodyHi === 'string' ? sanitizeText(args.bodyHi, 16000) : undefined,
        },
        aiModel,
        principal.label
      );
      return { ok: true, action: res.action, slug: res.item.slug, item: res.item };
    },

    exam_update_mock_test: (args, { store, principal }) => {
      const identifier = sanitizeText(args.identifier, 140);
      if (!identifier) throw new Error('identifier (mock test ID or slug) is required.');
      const existing = store.getCaMockTests(true).find((m) => m.id === identifier || m.slug === identifier);
      if (!existing) throw new Error(`Mock test not found: ${identifier}`);
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const neg =
        args.defaultNegativeMarking === 0 ||
        args.defaultNegativeMarking === 0.25 ||
        args.defaultNegativeMarking === 0.33 ||
        args.defaultNegativeMarking === 0.5 ||
        args.defaultNegativeMarking === 1
          ? args.defaultNegativeMarking
          : existing.defaultNegativeMarking;
      const res = store.upsertCaMockTest(
        {
          id: existing.id,
          slug: existing.slug,
          subjectSlug: existing.subjectSlug,
          mockType: existing.mockType,
          mockCategory: existing.mockCategory,
          mockCategorySlug:
            typeof args.mockCategorySlug === 'string' && args.mockCategorySlug.trim()
              ? sanitizeText(args.mockCategorySlug, 60).toLowerCase()
              : existing.mockCategorySlug,
          examBoardSlug:
            typeof args.examBoardSlug === 'string' && args.examBoardSlug.trim()
              ? sanitizeText(args.examBoardSlug, 60).toLowerCase()
              : existing.examBoardSlug,
          examGroupSlug:
            typeof args.examGroupSlug === 'string' && args.examGroupSlug.trim()
              ? sanitizeText(args.examGroupSlug, 80).toLowerCase()
              : existing.examGroupSlug,
          examGroupTitleEn:
            typeof args.examGroupTitleEn === 'string' ? sanitizeText(args.examGroupTitleEn, 120) : existing.examGroupTitleEn,
          examGroupTitleHi:
            typeof args.examGroupTitleHi === 'string' ? sanitizeText(args.examGroupTitleHi, 140) : existing.examGroupTitleHi,
          mockNumber: typeof args.mockNumber === 'number' ? args.mockNumber : existing.mockNumber,
          titleEn: typeof args.titleEn === 'string' ? sanitizeText(args.titleEn, 200) : existing.titleEn,
          titleHi: typeof args.titleHi === 'string' ? sanitizeText(args.titleHi, 240) : existing.titleHi,
          descriptionEn: typeof args.descriptionEn === 'string' ? sanitizeText(args.descriptionEn, 600) : existing.descriptionEn,
          descriptionHi: typeof args.descriptionHi === 'string' ? sanitizeText(args.descriptionHi, 700) : existing.descriptionHi,
          examTag: typeof args.examTag === 'string' ? sanitizeText(args.examTag, 80) : existing.examTag,
          durationMinutes: typeof args.durationMinutes === 'number' ? args.durationMinutes : existing.durationMinutes,
          marksPerQuestion: typeof args.marksPerQuestion === 'number' ? args.marksPerQuestion : existing.marksPerQuestion,
          defaultNegativeMarking: neg,
          pinned: typeof args.pinned === 'boolean' ? args.pinned : existing.pinned,
          status: typeof args.status === 'string' ? (args.status as ContentStatus) : existing.status,
          questions: Array.isArray(args.questions)
            ? (normalizeIncomingMcqs(args.questions) as never[])
            : (existing.questions as never[]),
        },
        aiModel,
        principal.label
      );
      return {
        ok: true,
        action: res.action,
        slug: res.mockTest.slug,
        mockCategorySlug: res.mockTest.mockCategorySlug,
        examBoardSlug: res.mockTest.examBoardSlug,
        examGroupSlug: res.mockTest.examGroupSlug,
        mockNumber: res.mockTest.mockNumber,
        questionCount: res.mockTest.questions.length,
      };
    },

    exam_delete_mock_test: (args, { store }) => {
      if (args.userConfirmedDelete !== true) {
        throw new Error('Delete Permission Guard: Set userConfirmedDelete=true ONLY after explicit user confirmation.');
      }
      const identifier = sanitizeText(args.identifier, 140);
      if (!identifier) throw new Error('identifier is required.');
      const deleted = store.deleteCaMockTest(identifier);
      if (!deleted) throw new Error(`Mock test not found: ${identifier}`);
      return { ok: true, deleted: true, identifier };
    },

    subject_delete_mock_test: (args, { store }) => {
      if (args.userConfirmedDelete !== true) {
        throw new Error('Delete Permission Guard: Set userConfirmedDelete=true ONLY after explicit user confirmation.');
      }
      const identifier = sanitizeText(args.identifier, 140);
      if (!identifier) throw new Error('identifier is required.');
      const deleted = store.deleteCaMockTest(identifier);
      if (!deleted) throw new Error(`Mock test not found: ${identifier}`);
      return { ok: true, deleted: true, identifier };
    },

    exam_list_mock_categories: (_args, { store }) => {
      const categories = store.getMockCategoryFolders();
      const mocks = store.getCaMockTests(false);
      return {
        ok: true,
        count: categories.length,
        categories: categories.map((cat) => ({
          ...cat,
          mockCount: mocks.filter((m) => (m.mockCategorySlug || 'short_mini') === cat.slug).length,
        })),
      };
    },

    exam_upsert_mock_category: (args, { store }) => {
      const titleEn = sanitizeText(args.titleEn, 120);
      if (!titleEn) throw new Error('titleEn is required.');
      const res = store.upsertMockCategoryFolder({
        slug: typeof args.slug === 'string' ? args.slug : undefined,
        titleEn,
        titleHi: typeof args.titleHi === 'string' ? sanitizeText(args.titleHi, 140) : undefined,
        descriptionEn: typeof args.descriptionEn === 'string' ? sanitizeText(args.descriptionEn, 300) : undefined,
        descriptionHi: typeof args.descriptionHi === 'string' ? sanitizeText(args.descriptionHi, 340) : undefined,
        order: typeof args.order === 'number' ? args.order : undefined,
      });
      return { ok: true, action: res.action, category: res.category };
    },

    exam_delete_mock_category: (args, { store }) => {
      if (args.userConfirmedDelete !== true) {
        throw new Error('Delete Permission Guard: Set userConfirmedDelete=true ONLY after explicit user confirmation.');
      }
      const slug = sanitizeText(args.slug, 80).toLowerCase();
      if (!slug) throw new Error('slug is required.');
      const res = store.deleteMockCategoryFolder(slug);
      if (!res.deleted) throw new Error(res.reason || `Failed to delete mock category: ${slug}`);
      return { ok: true, deleted: true, slug };
    },

    exam_list_exam_folders: (_args, { store }) => {
      const boards = store.getExamBoardFolders();
      return {
        ok: true,
        count: boards.length,
        boards,
      };
    },

    exam_upsert_exam_folder: (args, { store }) => {
      const titleEn = sanitizeText(args.titleEn, 120);
      if (!titleEn) throw new Error('titleEn is required.');
      const parentBoardSlug =
        typeof args.parentBoardSlug === 'string' && args.parentBoardSlug.trim()
          ? sanitizeText(args.parentBoardSlug, 60).toLowerCase()
          : '';
      const shortCodeVal =
        typeof args.shortCode === 'string'
          ? sanitizeText(args.shortCode, 40)
          : typeof args.shortLabel === 'string'
            ? sanitizeText(args.shortLabel, 40)
            : undefined;
      if (parentBoardSlug) {
        const res = store.upsertExamSubFolder(parentBoardSlug, {
          slug: typeof args.slug === 'string' ? args.slug : undefined,
          titleEn,
          titleHi: typeof args.titleHi === 'string' ? sanitizeText(args.titleHi, 140) : undefined,
          shortCode: shortCodeVal,
          order: typeof args.order === 'number' ? args.order : undefined,
        });
        if (!res) throw new Error(`Parent exam board folder not found: ${parentBoardSlug}`);
        return { ok: true, level: 'sub_exam', action: res.action, boardSlug: parentBoardSlug, subExam: res.subExam };
      }
      const res = store.upsertExamBoardFolder({
        slug: typeof args.slug === 'string' ? args.slug : undefined,
        titleEn,
        titleHi: typeof args.titleHi === 'string' ? sanitizeText(args.titleHi, 140) : undefined,
        shortCode: shortCodeVal,
        descriptionEn: typeof args.descriptionEn === 'string' ? sanitizeText(args.descriptionEn, 300) : undefined,
        descriptionHi: typeof args.descriptionHi === 'string' ? sanitizeText(args.descriptionHi, 340) : undefined,
        order: typeof args.order === 'number' ? args.order : undefined,
      });
      return { ok: true, level: 'board', action: res.action, board: res.board };
    },

    exam_delete_exam_folder: (args, { store }) => {
      if (args.userConfirmedDelete !== true) {
        throw new Error('Delete Permission Guard: Set userConfirmedDelete=true ONLY after explicit user confirmation.');
      }
      const slug = sanitizeText(args.slug, 80).toLowerCase();
      if (!slug) throw new Error('slug is required.');
      const parentBoardSlug =
        typeof args.parentBoardSlug === 'string' && args.parentBoardSlug.trim()
          ? sanitizeText(args.parentBoardSlug, 60).toLowerCase()
          : '';
      if (parentBoardSlug) {
        const deleted = store.deleteExamSubFolder(parentBoardSlug, slug);
        if (!deleted) throw new Error(`Sub-exam folder not found: ${parentBoardSlug}/${slug}`);
        return { ok: true, deleted: true, level: 'sub_exam', parentBoardSlug, slug };
      }
      const res = store.deleteExamBoardFolder(slug);
      if (!res.deleted) throw new Error(res.reason || `Failed to delete exam board: ${slug}`);
      return { ok: true, deleted: true, level: 'board', slug };
    },
  },
};
