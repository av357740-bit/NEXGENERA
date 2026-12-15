import type { ApiKeyTier, PortalSectionKey } from '../../../shared/types';
import type { AuthService, VerifiedMcpPrincipal } from '../../services/authService';
import type { PortalDataStore } from '../../services/dataStore';

export interface McpToolDefinition {
  name: string;
  description: string;
  tier: ApiKeyTier; // 'content_ai' accessible to both; 'master_dev' only to Master Dev
  section?: PortalSectionKey;
  inputSchema: {
    type: 'object';
    properties: Record<string, Record<string, unknown>>;
    required?: string[];
  };
}

export type McpToolHandler = (
  args: Record<string, unknown>,
  ctx: { store: PortalDataStore; principal: VerifiedMcpPrincipal; auth?: AuthService }
) => Record<string, unknown> | Promise<Record<string, unknown>>;

export interface McpToolBundle {
  definitions: McpToolDefinition[];
  handlers: Record<string, McpToolHandler>;
}

export function inferSectionFromTool(toolName: string): PortalSectionKey {
  if (
    toolName.startsWith('job_') ||
    toolName === 'publish_or_update_job' ||
    toolName === 'append_job_update' ||
    toolName === 'archive_or_expire_job'
  ) {
    return 'jobs';
  }
  if (toolName.startsWith('ca_') || toolName === 'publish_current_affairs') {
    return 'current_affairs';
  }
  if (toolName.startsWith('subject_')) {
    return 'exam_subjects';
  }
  if (toolName.startsWith('video_') || toolName === 'publish_explainer_video') {
    return 'videos';
  }
  if (toolName.startsWith('ai_hub_')) {
    return 'ai_hub';
  }
  if (toolName.startsWith('module_') || toolName === 'manage_dynamic_module') {
    return 'modules';
  }
  return 'portal';
}

export function requireMasterDev(principal: VerifiedMcpPrincipal, toolName: string): void {
  if (principal.tier !== 'master_dev') {
    throw new Error(`Forbidden: Master Dev Key required for ${toolName}.`);
  }
}

export function sortNewestFirst<T extends { pinned?: boolean; publishedAt?: string; createdAt?: string; updatedAt?: string }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
    if (pinDiff !== 0) return pinDiff;
    const tb = Date.parse(b.publishedAt || b.createdAt || b.updatedAt || '') || 0;
    const ta = Date.parse(a.publishedAt || a.createdAt || a.updatedAt || '') || 0;
    return tb - ta;
  });
}
