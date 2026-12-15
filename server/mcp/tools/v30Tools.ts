import type {
  AiHubModel,
  WeeklyAuditPromptEntry,
} from '../../../shared/types';
import { AI_HUB_SUBJECTS } from '../../../shared/v30AiHubCatalog';
import {
  STRICT_UPCOMING_TO_NEW_RECRUITMENT_RULE,
  STRICT_WEEKLY_AUDIT_PROMPT_RULE,
} from '../../../shared/v30Rules';
import { normalizeAiModelName } from '../../../shared/utils';
import type { McpToolBundle } from './types';

export const v30ToolsBundle: McpToolBundle = {
  definitions: [
    {
      name: 'portal_submit_weekly_audit_prompt',
      description:
        'WEEKLY AI AUDIT CONSOLE: Submit a structured weekly portal audit report + copyable developer master prompt into Owner Portal (shows latest 5 active weekly blocks). Always call portal_list_weekly_audit_prompts first so resolved items are not repeated.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string', description: 'Exact AI model version name (e.g., Claude Sonnet 4.5, Gemini 2.5 Pro).' },
          submittedByAgent: { type: 'string', description: 'Agent or team member name (e.g., Vikram Nair · QA Supervisor).' },
          weekLabel: { type: 'string', description: 'Optional week label (e.g., Week 2 · Dec 2026).' },
          category: {
            type: 'string',
            enum: ['bug_fix', 'performance', 'seo_growth', 'content_gap', 'portal_upgrade'],
            description: 'Primary category of this weekly audit prompt.',
          },
          priority: {
            type: 'string',
            enum: ['critical', 'high', 'medium'],
            description: 'Urgency level for the owner.',
          },
          titleEn: { type: 'string', description: 'Concise English title for the weekly audit block.' },
          titleHi: { type: 'string', description: 'Simple Hindi-English mix title.' },
          summaryHi: { type: 'string', description: 'Short Hindi-English mix summary of what was audited and why this prompt matters.' },
          summaryEn: { type: 'string', description: 'Short English summary.' },
          issuesFound: {
            type: 'array',
            items: { type: 'string' },
            description: 'Up to 12 concrete bugs, UX gaps, or missing-photo/broken-link findings discovered.',
          },
          suggestions: {
            type: 'array',
            items: { type: 'string' },
            description: 'Up to 12 strictly portal-relevant, high-impact upgrade suggestions (zero off-topic fluff).',
          },
          agentMistakes: {
            type: 'array',
            description:
              'Structured list of AI agent mistakes/rule violations caught this week so the developer & owner can eliminate recurring errors permanently.',
            items: {
              type: 'object',
              properties: {
                agentName: { type: 'string', description: 'e.g., Aditya Rao (CA), Raghav Singh (Jobs), Meera Rajput (Mocks)' },
                mistakeSummary: { type: 'string', description: 'Exact mistake observed.' },
                repeatCount: { type: 'number', description: 'How many times this mistake repeated (1, 2, 3...).' },
                affectedArea: { type: 'string', description: 'e.g., Current Affairs, Mock Tests, Govt Jobs, AI Hub' },
              },
              required: ['agentName', 'mistakeSummary'],
            },
          },
          relevanceSummary: {
            type: 'string',
            description: '1-sentence confirmation explaining why these upgrades are directly relevant to NextGenEra AI Cyber users.',
          },
          readyPromptText: {
            type: 'string',
            description:
              'Complete, self-contained, 1-click copyable master prompt the owner can directly paste into the developer AI to fix all listed agent mistakes & bugs and implement upgrades. Auto-synthesized if omitted when agentMistakes/issuesFound/suggestions are supplied.',
          },
        },
        required: ['titleEn'],
      },
    },
    {
      name: 'portal_list_weekly_audit_prompts',
      description:
        'Read the Owner Portal Weekly AI Audit & Copyable Prompt Console (both active latest-5 blocks and resolved history) so Supervisor AI knows what the owner already copied or resolved.',
      tier: 'content_ai',
      section: 'portal',
      inputSchema: {
        type: 'object',
        properties: {
          includeResolved: {
            type: 'boolean',
            description: 'Default true: includes resolved history so AI does not repeat already-fixed prompts.',
          },
          limit: { type: 'number', description: 'Max active items (default 5).' },
        },
      },
    },
    {
      name: 'job_promote_upcoming_to_new_recruitment',
      description:
        'AUTOMATIC UPCOMING -> NEW RECRUITMENT PROMOTION: When an official notification drops for a previously listed Upcoming Recruitment post, promote it seamlessly into New Recruitment (which also mirrors automatically into Latest Updates across all 4 sectors with a fresh 48-hour NEW tag).',
      tier: 'content_ai',
      section: 'jobs',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string', description: 'Existing job id or slug currently in upcoming_recruitment.' },
          advtNo: { type: 'string', description: 'Official Advertisement / Notification Number.' },
          startDate: { type: 'string', description: 'Application start date (YYYY-MM-DD).' },
          lastDate: { type: 'string', description: 'Application last date (YYYY-MM-DD).' },
          examDate: { type: 'string', description: 'Official exam date or schedule.' },
          officialNotificationUrl: { type: 'string', description: 'Verified official notification PDF/page HTTPS URL.' },
          applyOnlineUrl: { type: 'string', description: 'Verified official online apply portal HTTPS URL.' },
          officialWebsiteUrl: { type: 'string', description: 'Official board/department HTTPS URL.' },
          imageUrl: { type: 'string', description: 'Optional updated verified HTTPS cover photo URL (required if the upcoming entry lacked one).' },
          totalVacancies: { type: 'string', description: 'Confirmed total vacancy count.' },
          department: { type: 'string', description: 'Expanded department key (e.g., ssc, railway, banking, defence, teaching, state_psc, engineering_psu, it_private).' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'ai_hub_upsert_model',
      description:
        'FREE AI HUB DIRECTORY: Add or update an Indian or Global Free AI Model/Tool inside the dedicated /ai-hub tab (keeps 100% free tier guide, Hindi support, MCP/Connector support, and Quick-Start steps accurate).',
      tier: 'content_ai',
      section: 'ai_hub',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          slug: { type: 'string' },
          name: { type: 'string', description: 'Official AI model or tool name (e.g., Sarvam AI · Indus).' },
          maker: { type: 'string', description: 'Organization or creator name.' },
          country: { type: 'string', description: 'Country (e.g., India, USA, France, China).' },
          region: { type: 'string', enum: ['india', 'global'] },
          category: {
            type: 'string',
            enum: [
              'chat_assistant',
              'coding_dev',
              'image_design',
              'video_audio',
              'research_search',
              'indian_sovereign',
              'automation_agents',
              'open_weights_local',
            ],
          },
          taglineEn: { type: 'string' },
          taglineHi: { type: 'string' },
          freeTierEn: { type: 'string', description: 'Exact free plan details and limits.' },
          freeTierHi: { type: 'string', description: 'Simple Hindi-English mix free tier details.' },
          bestForEn: { type: 'array', items: { type: 'string' } },
          bestForHi: { type: 'array', items: { type: 'string' } },
          supportsMcpOrConnectors: { type: 'boolean' },
          supportsSkillsOrAgents: { type: 'boolean' },
          supportsHindiIndianLang: { type: 'boolean' },
          officialUrl: { type: 'string', description: 'Verified official HTTPS URL.' },
          quickStartStepsHi: { type: 'array', items: { type: 'string' } },
          quickStartStepsEn: { type: 'array', items: { type: 'string' } },
          isFeatured: { type: 'boolean' },
        },
        required: ['name', 'officialUrl'],
      },
    },
    {
      name: 'ai_hub_publish_topic_lesson',
      description:
        'FREE AI HUB 500+ ROADMAP AUTO-FILL: Publish or expand a full beginner-friendly Hindi-English mix tutorial, copyable Prompt Template, and step-by-step free workflow for any topic in the 10-subject 520-topic Free AI Learning Hub (/ai-hub).',
      tier: 'content_ai',
      section: 'ai_hub',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          slugOrId: { type: 'string', description: 'Existing roadmap topic slug or id from ai_hub_list_pending_topics.' },
          subjectSlug: {
            type: 'string',
            enum: AI_HUB_SUBJECTS.map((s) => s.slug),
            description: 'One of the 10 AI Hub subject slugs.',
          },
          topicNumber: { type: 'number', description: 'Topic number (1–52) within the subject.' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          fullGuideHi: {
            type: 'string',
            description: 'Full beginner-friendly Hindi-English mix tutorial explaining how to master this topic 100% free.',
          },
          fullGuideEn: { type: 'string' },
          promptTemplate: { type: 'string', description: 'Ready-to-copy practical AI prompt template.' },
          practicalStepsHi: { type: 'array', items: { type: 'string' } },
          practicalStepsEn: { type: 'array', items: { type: 'string' } },
          freeToolsUsed: { type: 'array', items: { type: 'string' } },
          difficulty: { type: 'string', enum: ['beginner', 'intermediate', 'advanced'] },
        },
        required: ['fullGuideHi'],
      },
    },
    {
      name: 'ai_hub_list_pending_topics',
      description:
        'List roadmap-queued topics in the 520-topic Free AI Hub that still need full Hindi-English mix tutorials published via ai_hub_publish_topic_lesson.',
      tier: 'content_ai',
      section: 'ai_hub',
      inputSchema: {
        type: 'object',
        properties: {
          subjectSlug: { type: 'string', description: 'Optional subjectSlug filter or "all".' },
          limit: { type: 'number', description: 'Max pending topics to return (default 20, max 100).' },
        },
      },
    },
  ],
  handlers: {
    portal_submit_weekly_audit_prompt(args, { store, principal }) {
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const titleEn = String(args.titleEn || '').trim();
      const readyPromptText = String(args.readyPromptText || '').trim();
      const agentMistakes = Array.isArray(args.agentMistakes)
        ? (args.agentMistakes as Array<{
            agentName?: string;
            mistakeSummary?: string;
            repeatCount?: number;
            affectedArea?: string;
          }>)
        : [];
      const issuesFound = Array.isArray(args.issuesFound) ? args.issuesFound.map(String) : [];
      const suggestions = Array.isArray(args.suggestions) ? args.suggestions.map(String) : [];
      if (!titleEn || (!readyPromptText && agentMistakes.length === 0 && issuesFound.length === 0 && suggestions.length === 0)) {
        return {
          success: false,
          error: 'titleEn and either readyPromptText or structured agentMistakes/issuesFound/suggestions are required.',
          rule: STRICT_WEEKLY_AUDIT_PROMPT_RULE,
        };
      }
      const res = store.submitWeeklyAuditPrompt(
        {
          weekLabel: args.weekLabel ? String(args.weekLabel) : undefined,
          submittedByAgent: args.submittedByAgent ? String(args.submittedByAgent) : principal.label,
          category: (args.category as WeeklyAuditPromptEntry['category']) || 'portal_upgrade',
          priority: (args.priority as WeeklyAuditPromptEntry['priority']) || 'high',
          titleEn,
          titleHi: args.titleHi ? String(args.titleHi) : undefined,
          summaryHi: args.summaryHi ? String(args.summaryHi) : undefined,
          summaryEn: args.summaryEn ? String(args.summaryEn) : undefined,
          issuesFound,
          suggestions,
          agentMistakes,
          relevanceSummary: args.relevanceSummary ? String(args.relevanceSummary) : undefined,
          readyPromptText: readyPromptText || undefined,
        },
        aiModel
      );
      return {
        success: true,
        entry: res.entry,
        totalActive: res.totalActive,
        note: 'Published to Owner Portal Weekly AI Audit & Copyable Prompt Console (latest 5 active blocks displayed).',
      };
    },

    portal_list_weekly_audit_prompts(args, { store }) {
      const includeResolved = args.includeResolved !== false;
      const limit = typeof args.limit === 'number' && Number.isFinite(args.limit) ? args.limit : 5;
      const data = store.listWeeklyAuditPrompts({ includeResolved, limit });
      return {
        success: true,
        activeTop5: data.active,
        resolvedHistory: includeResolved ? data.resolved.slice(0, 20) : [],
        totalActive: data.totalActive,
        totalResolved: data.totalResolved,
        rule: STRICT_WEEKLY_AUDIT_PROMPT_RULE,
      };
    },

    job_promote_upcoming_to_new_recruitment(args, { store, principal }) {
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const identifier = String(args.identifier || '').trim();
      if (!identifier) {
        return {
          success: false,
          error: 'identifier (job id or slug) is required.',
          rule: STRICT_UPCOMING_TO_NEW_RECRUITMENT_RULE,
        };
      }
      const result = store.promoteUpcomingJobToNewRecruitment(
        identifier,
        {
          advtNo: args.advtNo ? String(args.advtNo) : undefined,
          startDate: args.startDate ? String(args.startDate) : undefined,
          lastDate: args.lastDate ? String(args.lastDate) : undefined,
          examDate: args.examDate ? String(args.examDate) : undefined,
          officialNotificationUrl: args.officialNotificationUrl ? String(args.officialNotificationUrl) : undefined,
          applyOnlineUrl: args.applyOnlineUrl ? String(args.applyOnlineUrl) : undefined,
          officialWebsiteUrl: args.officialWebsiteUrl ? String(args.officialWebsiteUrl) : undefined,
          imageUrl: args.imageUrl ? String(args.imageUrl) : undefined,
          totalVacancies: args.totalVacancies ? String(args.totalVacancies) : undefined,
          department: args.department ? String(args.department) : undefined,
          summaryEn: args.summaryEn ? String(args.summaryEn) : undefined,
          summaryHi: args.summaryHi ? String(args.summaryHi) : undefined,
        },
        aiModel
      );
      if (!result.promoted) {
        return { success: false, error: result.error };
      }
      return {
        success: true,
        promoted: true,
        job: result.job,
        note: 'Job promoted from Upcoming Recruitment -> New Recruitment and automatically mirrored into Latest Updates with a 48-hour NEW badge.',
      };
    },

    ai_hub_upsert_model(args, { store, principal }) {
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const name = String(args.name || '').trim();
      const officialUrl = String(args.officialUrl || '').trim();
      if (!name || !officialUrl) {
        return { success: false, error: 'name and officialUrl are required.' };
      }
      const res = store.upsertAiHubModel(
        {
          slug: args.slug ? String(args.slug) : undefined,
          name,
          maker: args.maker ? String(args.maker) : undefined,
          country: args.country ? String(args.country) : undefined,
          region: args.region === 'india' ? 'india' : 'global',
          category: (args.category as AiHubModel['category']) || undefined,
          taglineEn: args.taglineEn ? String(args.taglineEn) : undefined,
          taglineHi: args.taglineHi ? String(args.taglineHi) : undefined,
          freeTierEn: args.freeTierEn ? String(args.freeTierEn) : undefined,
          freeTierHi: args.freeTierHi ? String(args.freeTierHi) : undefined,
          bestForEn: Array.isArray(args.bestForEn) ? args.bestForEn.map(String) : undefined,
          bestForHi: Array.isArray(args.bestForHi) ? args.bestForHi.map(String) : undefined,
          supportsMcpOrConnectors:
            typeof args.supportsMcpOrConnectors === 'boolean' ? args.supportsMcpOrConnectors : undefined,
          supportsSkillsOrAgents:
            typeof args.supportsSkillsOrAgents === 'boolean' ? args.supportsSkillsOrAgents : undefined,
          supportsHindiIndianLang:
            typeof args.supportsHindiIndianLang === 'boolean' ? args.supportsHindiIndianLang : undefined,
          officialUrl,
          quickStartStepsHi: Array.isArray(args.quickStartStepsHi) ? args.quickStartStepsHi.map(String) : undefined,
          quickStartStepsEn: Array.isArray(args.quickStartStepsEn) ? args.quickStartStepsEn.map(String) : undefined,
          isFeatured: typeof args.isFeatured === 'boolean' ? args.isFeatured : undefined,
        },
        aiModel
      );
      return {
        success: true,
        action: res.action,
        model: res.model,
      };
    },

    ai_hub_publish_topic_lesson(args, { store, principal }) {
      const aiModel = normalizeAiModelName(String(args.aiModel || ''), principal.label);
      const fullGuideHi = String(args.fullGuideHi || '').trim();
      if (!fullGuideHi) {
        return { success: false, error: 'fullGuideHi is required.' };
      }
      const res = store.publishAiHubTopicLesson(
        {
          slugOrId: args.slugOrId ? String(args.slugOrId) : undefined,
          subjectSlug: args.subjectSlug ? String(args.subjectSlug) : undefined,
          topicNumber: typeof args.topicNumber === 'number' ? args.topicNumber : undefined,
          titleEn: args.titleEn ? String(args.titleEn) : undefined,
          titleHi: args.titleHi ? String(args.titleHi) : undefined,
          summaryEn: args.summaryEn ? String(args.summaryEn) : undefined,
          summaryHi: args.summaryHi ? String(args.summaryHi) : undefined,
          fullGuideHi,
          fullGuideEn: args.fullGuideEn ? String(args.fullGuideEn) : undefined,
          promptTemplate: args.promptTemplate ? String(args.promptTemplate) : undefined,
          practicalStepsHi: Array.isArray(args.practicalStepsHi) ? args.practicalStepsHi.map(String) : undefined,
          practicalStepsEn: Array.isArray(args.practicalStepsEn) ? args.practicalStepsEn.map(String) : undefined,
          freeToolsUsed: Array.isArray(args.freeToolsUsed) ? args.freeToolsUsed.map(String) : undefined,
          difficulty: (args.difficulty as 'beginner' | 'intermediate' | 'advanced') || undefined,
        },
        aiModel
      );
      return {
        success: true,
        action: res.action,
        topic: res.topic,
      };
    },

    ai_hub_list_pending_topics(args, { store }) {
      const subjectSlug = args.subjectSlug ? String(args.subjectSlug) : 'all';
      const limit = typeof args.limit === 'number' && Number.isFinite(args.limit) ? args.limit : 20;
      const pending = store.listPendingAiHubTopics(subjectSlug, limit);
      return {
        success: true,
        subjectSlug,
        pendingCountReturned: pending.length,
        subjects: AI_HUB_SUBJECTS.map((s) => ({ slug: s.slug, titleEn: s.titleEn, titleHi: s.titleHi })),
        pendingTopics: pending.map((t) => ({
          id: t.id,
          slug: t.slug,
          subjectSlug: t.subjectSlug,
          topicNumber: t.topicNumber,
          titleEn: t.titleEn,
          titleHi: t.titleHi,
          difficulty: t.difficulty,
          freeToolsUsed: t.freeToolsUsed,
        })),
      };
    },
  },
};
