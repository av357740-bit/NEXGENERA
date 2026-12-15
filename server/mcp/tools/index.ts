import type { ApiKeyTier, McpTabScope } from '../../../shared/types';
import { currentAffairsToolsBundle } from './currentAffairsTools';
import { examSubjectsToolsBundle } from './examSubjectsTools';
import { jobsToolsBundle } from './jobsTools';
import { modulesToolsBundle } from './modulesTools';
import { portalToolsBundle } from './portalTools';
import {
  inferSectionFromTool,
  type McpToolDefinition,
  type McpToolHandler,
} from './types';
import { videosToolsBundle } from './videosTools';
import { v30ToolsBundle } from './v30Tools';

export type { McpToolDefinition, McpToolHandler };
export { inferSectionFromTool };

export interface McpTabScopeMeta {
  scope: McpTabScope;
  pathSlug: string;
  labelEn: string;
  shortEn: string;
  descriptionEn: string;
}

export const MCP_TAB_SCOPE_OPTIONS: readonly McpTabScopeMeta[] = [
  {
    scope: 'all',
    pathSlug: '',
    labelEn: 'All Portal Tabs (Full Access)',
    shortEn: 'All Tabs',
    descriptionEn: 'All tools across Dashboard, Unified Jobs (Govt/Private/Technical/Apprenticeship), Unified Exam Prep (CA + Subjects + Class Notes + Full-Length PYQ Mocks), Videos & Modules.',
  },
  {
    scope: 'home',
    pathSlug: 'home',
    labelEn: 'Dashboard & Portal Settings',
    shortEn: 'Dashboard',
    descriptionEn: 'Portal rules, global search, publishing queue, live banner, SEO, self-learning playbook memory & summaries.',
  },
  {
    scope: 'jobs',
    pathSlug: 'jobs',
    labelEn: 'All Jobs Unified (Govt + Private + Technical + Apprenticeship)',
    shortEn: 'All Jobs',
    descriptionEn: 'One unified Jobs endpoint covering Govt Jobs (incl. Pure-Offline & Last Date Soon), Private Jobs, Technical Jobs (auto cross-mirrored with Govt/Private), and Apprenticeship.',
  },
  {
    scope: 'exam_prep',
    pathSlug: 'exam-prep',
    labelEn: 'All Exam Prep Unified (CA + Subjects + Class Notes + Full-Length PYQ Mocks)',
    shortEn: 'Exam Prep',
    descriptionEn: 'One unified Exam Prep endpoint covering Current Affairs (Sarvam Standard), All Subjects (Physics, Geography, Polity, etc. + Custom), YouTube Class Notes cards, and Full-Length Mixed Exam PYQ Mock Tests.',
  },
  {
    scope: 'videos',
    pathSlug: 'videos',
    labelEn: 'Explainer Videos',
    shortEn: 'Videos',
    descriptionEn: 'Focused Videos tools: YouTube/Vimeo explainers, chapters & bilingual study notes.',
  },
  {
    scope: 'modules',
    pathSlug: 'more',
    labelEn: 'Modules / More',
    shortEn: 'Modules',
    descriptionEn: 'Focused Dynamic Modules tools: Government Schemes, Scholarships & custom sections.',
  },
  {
    scope: 'ai_hub',
    pathSlug: 'ai-hub',
    labelEn: 'Free AI Hub (42+ AI Models & 520+ Topics)',
    shortEn: 'AI Hub',
    descriptionEn: 'Dedicated Free AI Hub endpoint: update Indian/Global free AI models and publish full Hindi-English mix tutorials for the 520-topic AI learning roadmap.',
  },
  {
    scope: 'owner_supervisor',
    pathSlug: 'owner-supervisor',
    labelEn: 'Owner Supervisor & Quality Oversight (Dedicated Scope)',
    shortEn: 'Owner Supervisor',
    descriptionEn: 'Dedicated QA Supervisor AI endpoint: portal quality audit, weekly copyable audit prompts, missing cover photo & 404/duplicate scan, schedule attendance monitoring, Group AI Models @mention directives, and safe cross-desk fixes.',
  },
];

const LEGACY_SCOPE_PATH_MAP: Partial<Record<McpTabScope, string>> = {
  jobs_govt: 'jobs-govt',
  jobs_private: 'jobs-private',
  jobs_apprenticeship: 'jobs-apprenticeship',
  current_affairs: 'current-affairs',
  exam_subjects: 'exam-subjects',
};

export function parseMcpTabScope(raw?: string | null): McpTabScope {
  const clean = String(raw || '').trim().toLowerCase();
  if (clean === 'home' || clean === 'dashboard' || clean === 'portal') return 'home';
  if (clean === 'jobs_govt' || clean === 'jobs-govt' || clean === 'govt_jobs' || clean === 'govt-jobs') return 'jobs_govt';
  if (clean === 'jobs_private' || clean === 'jobs-private' || clean === 'private_jobs' || clean === 'private-jobs') return 'jobs_private';
  if (clean === 'jobs_apprenticeship' || clean === 'jobs-apprenticeship' || clean === 'apprenticeship') return 'jobs_apprenticeship';
  if (clean === 'jobs' || clean === 'job' || clean === 'technical' || clean === 'jobs-technical') return 'jobs';
  if (clean === 'exam_prep' || clean === 'exam-prep' || clean === 'examprep') return 'exam_prep';
  if (
    clean === 'exam_subjects' ||
    clean === 'exam-subjects' ||
    clean === 'other_subjects' ||
    clean === 'other-subjects' ||
    clean === 'exam-prep-subjects'
  ) {
    return 'exam_subjects';
  }
  if (
    clean === 'current_affairs' ||
    clean === 'current-affairs' ||
    clean === 'affairs' ||
    clean === 'subjects' ||
    clean === 'subject' ||
    clean === 'ca'
  ) {
    return 'current_affairs';
  }
  if (clean === 'ai_hub' || clean === 'ai-hub' || clean === 'aihub' || clean === 'free-ai') return 'ai_hub';
  if (clean === 'videos' || clean === 'video') return 'videos';
  if (clean === 'modules' || clean === 'more' || clean === 'module') return 'modules';
  if (
    clean === 'owner_supervisor' ||
    clean === 'owner-supervisor' ||
    clean === 'supervisor' ||
    clean === 'oversight' ||
    clean === 'audit'
  ) {
    return 'owner_supervisor';
  }
  return 'all';
}

export function getMcpPathForScope(scope: McpTabScope = 'all', shortAlias = false): string {
  const meta = MCP_TAB_SCOPE_OPTIONS.find((o) => o.scope === scope);
  const slug = meta ? meta.pathSlug : LEGACY_SCOPE_PATH_MAP[scope] || '';
  const base = shortAlias ? '/mcp' : '/api/mcp';
  return slug ? `${base}/${slug}` : base;
}

const SHARED_HELPER_TOOLS = new Set([
  'portal_whoami_and_rules',
  'search_existing_content',
  'log_ai_editorial_activity',
  'portal_record_ai_summary',
  'portal_get_playbook_memory',
  'portal_append_playbook_note',
  'portal_soft_delete_entry',
  'portal_group_chat_read',
  'portal_group_chat_post',
  'portal_group_chat_resolve',
  'portal_acknowledge_directives',
  'portal_mark_schedule_attendance',
]);

const OWNER_SUPERVISOR_TOOL_NAMES = new Set([
  ...SHARED_HELPER_TOOLS,
  'portal_group_chat_auto_resolve',
  'supervisor_run_quality_audit',
  'supervisor_audit_schedule_timeliness',
  'owner_audit_and_tag_overdue_schedules',
  'portal_get_live_status_banner',
  'get_publishing_queue_and_stats',
  'portal_get_seo_and_sitemap_preview',
  'job_list_posts',
  'job_get_detail',
  'job_publish_or_update',
  'job_audit_quality_gaps',
  'job_audit_and_quarantine_fake_jobs',
  'job_validate_direct_links_live',
  'job_get_india_board_checklist',
  'ca_list_posts',
  'ca_publish_post',
  'ca_replace_lower_priority_post',
  'ca_upsert_period_compilation',
  'ca_audit_missing_fields',
  'subject_list_all',
  'subject_list_chapters',
  'subject_upsert_chapter',
  'subject_delete_chapter',
  'subject_list_items',
  'subject_append_ncert_media_and_callouts',
  'subject_list_mock_tests',
  'subject_delete_mock_test',
  'exam_upsert_exam_folder_mock',
  'exam_update_mock_test',
  'exam_delete_mock_test',
  'exam_list_mock_categories',
  'exam_upsert_mock_category',
  'exam_delete_mock_category',
  'exam_list_exam_folders',
  'exam_upsert_exam_folder',
  'exam_delete_exam_folder',
  'video_list_all',
  'video_audit_missing_assets',
  'module_list_entries',
  'module_audit_quality_gaps',
  'portal_submit_weekly_audit_prompt',
  'portal_list_weekly_audit_prompts',
  'job_promote_upcoming_to_new_recruitment',
  'job_mark_process_completed',
  'ai_hub_upsert_model',
  'ai_hub_publish_topic_lesson',
  'ai_hub_list_pending_topics',
]);

export function isToolAllowedInScope(tool: McpToolDefinition, scope: McpTabScope): boolean {
  if (scope === 'all') return true;
  if (scope === 'owner_supervisor') return OWNER_SUPERVISOR_TOOL_NAMES.has(tool.name);
  if (scope === 'home') return tool.section === 'portal';
  if (SHARED_HELPER_TOOLS.has(tool.name)) return true;
  if (scope === 'jobs' || scope === 'jobs_govt' || scope === 'jobs_private' || scope === 'jobs_apprenticeship') {
    return tool.section === 'jobs';
  }
  if (scope === 'exam_prep') {
    return tool.section === 'current_affairs' || tool.section === 'exam_subjects';
  }
  return tool.section === scope;
}

/**
 * Infers a strict JSON Schema `items` definition for any `type: 'array'` property that omitted it.
 * Required by Google Gemini Custom MCP Connectors (strict OpenAPI/JSON Schema validation).
 */
const OBJECT_ARRAY_PROP_HINTS = new Set([
  'posts',
  'jobs',
  'videos',
  'entries',
  'items',
  'mcqs',
  'questions',
  'qaPairs',
  'sections',
  'faqs',
  'chapters',
  'importantDates',
  'feeDetails',
  'vacancyBreakdown',
  'highlights',
  'salaryStructure',
  'categoryVacancies',
  'examPattern',
  'directLinks',
  'defaultTopics',
  'mediaBlocks',
  'calloutBoxes',
  'subExams',
]);

function sanitizeSchemaNode(node: unknown, propName = ''): Record<string, unknown> {
  if (!node || typeof node !== 'object' || Array.isArray(node)) {
    return { type: 'object', properties: {} };
  }
  const src = node as Record<string, unknown>;
  const out: Record<string, unknown> = {};

  for (const [k, v] of Object.entries(src)) {
    if (k === 'properties' && v && typeof v === 'object' && !Array.isArray(v)) {
      const nextProps: Record<string, unknown> = {};
      for (const [pk, pv] of Object.entries(v as Record<string, unknown>)) {
        nextProps[pk] = sanitizeSchemaNode(pv, pk);
      }
      out.properties = nextProps;
    } else if (k === 'items' && v && typeof v === 'object' && !Array.isArray(v)) {
      out.items = sanitizeSchemaNode(v, propName);
    } else {
      out[k] = v;
    }
  }

  // Gemini strictly requires `items` on EVERY `type: 'array'` node
  if (out.type === 'array' && !out.items) {
    out.items = OBJECT_ARRAY_PROP_HINTS.has(propName)
      ? { type: 'object', additionalProperties: true }
      : { type: 'string' };
  }

  // Gemini OpenAPI/FunctionDeclaration only allows `enum` on `type: 'string'`
  if (Array.isArray(out.enum) && out.type !== 'string') {
    const allowedText = out.enum.join(', ');
    const prevDesc = typeof out.description === 'string' ? out.description.trim() : '';
    out.description = prevDesc
      ? `${prevDesc} (Allowed values: ${allowedText})`
      : `Allowed values: ${allowedText}`;
    delete out.enum;
  }

  // Ensure root/object schemas have a valid `properties` map if not open-ended additionalProperties
  if (out.type === 'object' && !out.properties && out.additionalProperties === undefined) {
    out.additionalProperties = true;
  }

  return out;
}

export function sanitizeGeminiMcpSchema(
  schema: McpToolDefinition['inputSchema'] | Record<string, unknown>
): McpToolDefinition['inputSchema'] {
  const sanitized = sanitizeSchemaNode(schema);
  const properties =
    sanitized.properties && typeof sanitized.properties === 'object' && !Array.isArray(sanitized.properties)
      ? (sanitized.properties as Record<string, Record<string, unknown>>)
      : {};
  const required = Array.isArray(sanitized.required)
    ? sanitized.required.filter((item): item is string => typeof item === 'string')
    : undefined;
  return {
    type: 'object',
    properties,
    ...(required && required.length > 0 ? { required } : {}),
  };
}

const ALL_BUNDLES = [
  portalToolsBundle,
  currentAffairsToolsBundle,
  examSubjectsToolsBundle,
  jobsToolsBundle,
  videosToolsBundle,
  modulesToolsBundle,
  v30ToolsBundle,
];

export const MCP_TOOL_DEFINITIONS: McpToolDefinition[] = ALL_BUNDLES.flatMap((b) =>
  b.definitions.map((d) => ({
    ...d,
    inputSchema: sanitizeGeminiMcpSchema(d.inputSchema),
  }))
);

export const MCP_TOOL_HANDLERS: Record<string, McpToolHandler> = Object.assign(
  {},
  ...ALL_BUNDLES.map((b) => b.handlers)
);

export function getToolsForTier(tier: ApiKeyTier): McpToolDefinition[] {
  if (tier === 'master_dev') return MCP_TOOL_DEFINITIONS;
  return MCP_TOOL_DEFINITIONS.filter((t) => t.tier === 'content_ai');
}

export function getToolsForTierAndScope(
  tier: ApiKeyTier,
  scope: McpTabScope = 'all'
): McpToolDefinition[] {
  return getToolsForTier(tier).filter((t) => isToolAllowedInScope(t, scope));
}

export function getToolCountsByScope(tier: ApiKeyTier = 'content_ai'): Record<McpTabScope, number> {
  return {
    all: getToolsForTierAndScope(tier, 'all').length,
    home: getToolsForTierAndScope(tier, 'home').length,
    jobs: getToolsForTierAndScope(tier, 'jobs').length,
    jobs_govt: getToolsForTierAndScope(tier, 'jobs_govt').length,
    jobs_private: getToolsForTierAndScope(tier, 'jobs_private').length,
    jobs_apprenticeship: getToolsForTierAndScope(tier, 'jobs_apprenticeship').length,
    exam_prep: getToolsForTierAndScope(tier, 'exam_prep').length,
    current_affairs: getToolsForTierAndScope(tier, 'current_affairs').length,
    exam_subjects: getToolsForTierAndScope(tier, 'exam_subjects').length,
    ai_hub: getToolsForTierAndScope(tier, 'ai_hub').length,
    videos: getToolsForTierAndScope(tier, 'videos').length,
    modules: getToolsForTierAndScope(tier, 'modules').length,
    owner_supervisor: getToolsForTierAndScope(tier, 'owner_supervisor').length,
  };
}
