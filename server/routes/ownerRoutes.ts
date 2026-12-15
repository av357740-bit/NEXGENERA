import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { ApiKeyTier, LiveAiActivityEvent, PortalSectionKey } from '../../shared/types';
import { NEXTGENERA_TEAM_DIRECTORY } from '../../shared/teamDirectory';
import { APP_BUILD_ID, APP_VERSION } from '../../shared/version';
import {
  getToolCountsByScope,
  MCP_TAB_SCOPE_OPTIONS,
  MCP_TOOL_DEFINITIONS,
  MCP_TOOL_HANDLERS,
  parseMcpTabScope,
} from '../mcp/tools';
import type { AuthService } from '../services/authService';
import type { PortalDataStore } from '../services/dataStore';
import { generateSitemapXml } from '../services/seoService';
import { getIncomingRequestOrigin, resolvePublicBaseUrl } from '../services/urlHelper';
import { isCloudSqlConfigured, pingCloudSqlHealth } from '../../src/db/repository';

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) return fwd.split(',')[0].trim();
  return req.ip || 'unknown';
}

export function createOwnerRouter(store: PortalDataStore, auth: AuthService): Router {
  const router = express.Router();

  // Always no-store on Owner routes
  router.use('/api/owner', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Public bootstrap check: tells Owner UI whether PIN needs first-run claim or unlock
  router.get('/api/owner/status', (req: Request, res: Response) => {
    const pinState = auth.isOwnerPinConfigured();
    const authenticated = auth.verifyOwnerSession(req.headers.authorization);
    res.json({
      pinConfigured: pinState.configured,
      pinManagedByEnv: pinState.viaEnv,
      authenticated,
    });
  });

  // One-time first-run Owner PIN claim (locks itself immediately once claimed)
  router.post('/api/owner/claim-pin', (req: Request, res: Response) => {
    const result = auth.claimInitialOwnerPin(String(req.body?.pin || ''));
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true, token: result.token });
  });

  // Owner Unlock
  router.post('/api/owner/unlock', (req: Request, res: Response) => {
    const result = auth.unlockOwner(String(req.body?.pin || ''), getClientIp(req));
    if (!result.ok) {
      res.status(result.retryAfterSec ? 429 : 401).json({
        error: result.error,
        retryAfterSec: result.retryAfterSec,
      });
      return;
    }
    res.json({ ok: true, token: result.token });
  });

  // Auth guard middleware for ALL remaining /api/owner/* endpoints
  const requireOwner = (req: Request, res: Response, next: NextFunction) => {
    const header =
      req.headers.authorization ||
      (typeof req.query.token === 'string' ? `Bearer ${req.query.token}` : undefined);
    if (!auth.verifyOwnerSession(header)) {
      res.status(401).json({ error: 'Unauthorized: Owner session required.' });
      return;
    }
    next();
  };

  router.post('/api/owner/logout', requireOwner, (req: Request, res: Response) => {
    auth.revokeOwnerSession(req.headers.authorization);
    res.json({ ok: true });
  });

  router.post('/api/owner/change-pin', requireOwner, (req: Request, res: Response) => {
    const result = auth.changeOwnerPin(String(req.body?.currentPin || ''), String(req.body?.newPin || ''));
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  // Full Owner Dashboard payload
  router.get('/api/owner/dashboard', requireOwner, (req: Request, res: Response) => {
    res.json({
      version: APP_VERSION,
      buildId: APP_BUILD_ID,
      currentOrigin: getIncomingRequestOrigin(req),
      mcpToolCount: MCP_TOOL_DEFINITIONS.length,
      mcpTabScopeOptions: MCP_TAB_SCOPE_OPTIONS,
      mcpToolCountsByScope: {
        content_ai: getToolCountsByScope('content_ai'),
        master_dev: getToolCountsByScope('master_dev'),
      },
      settings: store.getSettings(),
      stats: store.getStatsSummary(),
      quota: store.quota.getSnapshot(),
      jobs: store.getAllJobs(true),
      currentAffairs: store.getAllCurrentAffairs(true),
      videos: store.getAllVideos(true),
      modules: store.getModules(false),
      dynamicEntries: store.getDynamicEntries(undefined, true),
      revisions: store.getRevisions(60),
      auditLogs: store.getAuditLogs(100),
      trashItems: store.getTrashItems(),
      aiActivitySummaries: store.getAiActivitySummaries(30),
      caVerbatimHtmls: store.listCaVerbatimHtmls(),
      aiPlaybookNotes: store.getAiPlaybookNotes(30),
      weeklyAuditPrompts: store.listWeeklyAuditPrompts({ status: 'all', includeResolved: true, limit: 5 }),
      aiGroupChatMessages: store.listGroupChatMessages({ limit: 80 }),
      aiScheduleAttendance: store.listScheduleAttendance(undefined, 60),
      scheduleTimeliness: store.runManagerScheduleTimelinessAudit(auth.getAllScheduleMemberBindings(), {
        autoPostMentions: false,
      }),
      apiKeys: auth.listApiKeys(),
      teamDirectory: NEXTGENERA_TEAM_DIRECTORY,
      authPersistence: auth.getAuthPersistenceHealth(),
      cloudHealth: (() => {
        const trash = store.getTrashItems();
        const minDays =
          trash.length > 0
            ? Math.min(...trash.map((t) => Math.max(0, Number(t.daysRemaining ?? 15))))
            : null;
        return {
          configured: isCloudSqlConfigured(),
          antiResetGuardActive: true,
          trashPendingCount: trash.length,
          nextAutoPurgeDays: minDays,
          verbatimHtmlCount: store.listCaVerbatimHtmls().length,
          playbookNotesCount: store.getAiPlaybookNotes(100).length,
          aiSummaryCount: store.getAiActivitySummaries(100).length,
        };
      })(),
    });
  });

  // Live 1-Click Cloud SQL Health Verification (Owner-only)
  router.get('/api/owner/cloud-health', requireOwner, async (_req: Request, res: Response) => {
    const ping = await pingCloudSqlHealth();
    const trash = store.getTrashItems();
    const minDays =
      trash.length > 0
        ? Math.min(...trash.map((t) => Math.max(0, Number(t.daysRemaining ?? 15))))
        : null;
    res.json({
      ...ping,
      checkedAt: new Date().toISOString(),
      antiResetGuardActive: true,
      trashPendingCount: trash.length,
      nextAutoPurgeDays: minDays,
      verbatimHtmlCount: store.listCaVerbatimHtmls().length,
      playbookNotesCount: store.getAiPlaybookNotes(100).length,
    });
  });

  // 15-Day Developer Trash (Owner-only — never public)
  router.get('/api/owner/trash', requireOwner, (_req: Request, res: Response) => {
    res.json({ items: store.getTrashItems() });
  });

  router.post('/api/owner/trash/:id/restore', requireOwner, (req: Request, res: Response) => {
    const trashId = String(req.params.id || '');
    const result = store.restoreFromTrash(trashId, 'Owner');
    if (!result.ok) {
      res.status(404).json(result);
      return;
    }
    store.addAuditLog({
      aiModel: 'Owner Control Center',
      keyLabel: 'Owner',
      tier: 'owner',
      tool: 'owner_trash_restore',
      action: 'restore',
      status: 'ok',
      latencyMs: 1,
      targetSlug: trashId,
      detail: result.message,
    });
    res.json(result);
  });

  router.delete('/api/owner/trash/:id', requireOwner, (req: Request, res: Response) => {
    const trashId = String(req.params.id || '');
    const result = store.permanentDeleteTrashItem(trashId);
    if (!result.ok) {
      res.status(404).json(result);
      return;
    }
    store.addAuditLog({
      aiModel: 'Owner Control Center',
      keyLabel: 'Owner',
      tier: 'owner',
      tool: 'owner_trash_permanent_delete',
      action: 'permanent_delete',
      status: 'ok',
      latencyMs: 1,
      targetSlug: trashId,
      detail: result.message,
    });
    res.json(result);
  });

  // Private Owner-only Last AI Activity Summary Feed (strictly non-public)
  router.get('/api/owner/ai-summaries', requireOwner, (req: Request, res: Response) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
    res.json({ items: store.getAiActivitySummaries(limit) });
  });

  // Group AI Models Command Room & Daily Schedule Attendance (Owner-only private coordination hub)
  router.get('/api/owner/group-chat', requireOwner, (req: Request, res: Response) => {
    const statusRaw = String(req.query.status || 'all');
    const status = statusRaw === 'open' || statusRaw === 'resolved' ? statusRaw : 'all';
    const limit = Math.min(Math.max(Number(req.query.limit) || 80, 1), 200);
    res.json({
      messages: store.listGroupChatMessages({ status, limit }),
      attendance: store.listScheduleAttendance(undefined, 60),
      scheduleTimeliness: store.runManagerScheduleTimelinessAudit(auth.getAllScheduleMemberBindings(), {
        autoPostMentions: false,
      }),
    });
  });

  router.post('/api/owner/group-chat', requireOwner, (req: Request, res: Response) => {
    const message = String(req.body?.message || '').trim();
    if (!message) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }
    const created = store.postGroupChatMessage({
      senderRole: 'owner',
      senderName: 'Owner (Pravej Ahmad)',
      targetModels: Array.isArray(req.body?.targetModels) ? req.body.targetModels.map(String) : [],
      category: req.body?.category || 'directive',
      severity: req.body?.severity || 'info',
      message,
      relatedEntitySlug: typeof req.body?.relatedEntitySlug === 'string' ? req.body.relatedEntitySlug : undefined,
    });
    res.status(201).json({ ok: true, message: created });
  });

  router.post('/api/owner/group-chat/:id/resolve', requireOwner, (req: Request, res: Response) => {
    const updated = store.resolveGroupChatMessage(String(req.params.id || ''), 'Owner (Pravej Ahmad)');
    if (!updated) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    res.json({ ok: true, message: updated });
  });

  router.delete('/api/owner/group-chat/:id', requireOwner, (req: Request, res: Response) => {
    const ok = store.deleteGroupChatMessage(String(req.params.id || ''));
    if (!ok) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    res.json({ ok: true });
  });

  router.get('/api/owner/attendance', requireOwner, (req: Request, res: Response) => {
    const dateIst = typeof req.query.dateIst === 'string' ? req.query.dateIst : undefined;
    res.json({ items: store.listScheduleAttendance(dateIst, 80) });
  });

  router.get('/api/owner/supervisor-audit', requireOwner, (req: Request, res: Response) => {
    const dateIst = typeof req.query.dateIst === 'string' ? req.query.dateIst : undefined;
    res.json(store.runSupervisorQualityAudit(dateIst));
  });

  // Company-Manager Style Schedule Timeliness Audit (On-Time / Late / Missed / Upcoming + optional @mention auto-post)
  router.post('/api/owner/supervisor-timeliness-audit', requireOwner, (req: Request, res: Response) => {
    const autoPostMentions = Boolean(req.body?.autoPostMentions);
    const result = store.runManagerScheduleTimelinessAudit(auth.getAllScheduleMemberBindings(), {
      autoPostMentions,
      auditorName: 'Owner (Pravej Ahmad)',
      auditorRole: 'owner',
    });
    res.json({ ok: true, ...result });
  });

  // Owner direct Verbatim HTML upload for Current Affairs Download
  router.post('/api/owner/ca/verbatim-html', requireOwner, (req: Request, res: Response) => {
    const scopeKey = String(req.body?.scopeKey || '').trim();
    const title = String(req.body?.title || '').trim();
    const htmlContent = String(req.body?.htmlContent || '');
    if (!scopeKey || !htmlContent.trim()) {
      res.status(400).json({ error: 'scopeKey and htmlContent are required.' });
      return;
    }
    try {
      const record = store.upsertCaVerbatimHtml({
        scopeKey,
        dateOrPeriod: scopeKey.includes(':') ? scopeKey.split(':').slice(1).join(':') : scopeKey,
        fileName: title || scopeKey,
        rawHtml: htmlContent,
        uploadedBy: 'Owner',
      });
      res.json({ ok: true, record: { scopeKey: record.scopeKey, fileName: record.fileName, updatedAt: record.updatedAt } });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to store HTML' });
    }
  });

  // Settings update (Auto-Publish vs Draft Review, Require Official URL, Canonical Domain, Public Live Banner)
  router.patch('/api/owner/settings', requireOwner, (req: Request, res: Response) => {
    const updated = store.updateSettings({
      publishingMode:
        req.body?.publishingMode === 'auto_publish' || req.body?.publishingMode === 'draft_review'
          ? req.body.publishingMode
          : undefined,
      requireOfficialUrl:
        typeof req.body?.requireOfficialUrl === 'boolean' ? req.body.requireOfficialUrl : undefined,
      taglineEn: typeof req.body?.taglineEn === 'string' ? req.body.taglineEn : undefined,
      taglineHi: typeof req.body?.taglineHi === 'string' ? req.body.taglineHi : undefined,
      canonicalDomain: typeof req.body?.canonicalDomain === 'string' ? req.body.canonicalDomain : undefined,
      publicLiveBanner:
        req.body?.publicLiveBanner && typeof req.body.publicLiveBanner === 'object'
          ? req.body.publicLiveBanner
          : undefined,
      socialLinks:
        req.body?.socialLinks && typeof req.body.socialLinks === 'object'
          ? req.body.socialLinks
          : undefined,
    });
    res.json({ ok: true, settings: updated });
  });

  // 1-click Live Banner Preview (fires 7-second Developer + Sanitized Public Overlay Banner)
  router.post('/api/owner/test-live-banner', requireOwner, (req: Request, res: Response) => {
    const phase = req.body?.phase === 'connected' ? 'connected' : 'working';
    const validSections: PortalSectionKey[] = ['portal', 'jobs', 'current_affairs', 'exam_subjects', 'videos', 'modules'];
    const section: PortalSectionKey = validSections.includes(req.body?.section) ? req.body.section : 'current_affairs';
    store.emitAiActivity(
      'Preview Connector',
      'Preview Connector',
      'preview_live_banner',
      phase === 'connected' ? 'Connected (7s Preview)' : 'Updating Live Content (7s Preview)',
      { phase, section }
    );
    res.json({ ok: true, publicLiveStatus: store.getPublicLiveStatus() });
  });

  // Moderation: Approve Draft / Unpublish / Archive / Soft-Delete / 1-Click Rollback
  router.post('/api/owner/moderate', requireOwner, (req: Request, res: Response) => {
    const entityType = req.body?.entityType as 'job' | 'current_affair' | 'video' | 'dynamic_entry';
    const identifier = String(req.body?.identifier || '');
    const action = req.body?.action as 'approve' | 'unpublish' | 'archive' | 'delete' | 'rollback';
    const revisionId = req.body?.revisionId ? String(req.body.revisionId) : undefined;

    if (!['job', 'current_affair', 'video', 'dynamic_entry'].includes(entityType)) {
      res.status(400).json({ error: 'Invalid entityType' });
      return;
    }
    if (!['approve', 'unpublish', 'archive', 'delete', 'rollback'].includes(action)) {
      res.status(400).json({ error: 'Invalid action' });
      return;
    }

    const result = store.moderateEntry({ entityType, identifier, action, revisionId, actor: 'Owner' });
    if (!result.ok) {
      res.status(404).json(result);
      return;
    }

    store.addAuditLog({
      aiModel: 'Owner Control Center',
      keyLabel: 'Owner',
      tier: 'owner',
      tool: `owner_${action}`,
      action,
      status: 'ok',
      latencyMs: 1,
      targetSlug: identifier,
      detail: result.message,
    });

    res.json(result);
  });

  // Bulk Approve All Pending Drafts in 1 Click (Owner-only)
  router.post('/api/owner/bulk-approve', requireOwner, (req: Request, res: Response) => {
    const allowed: Array<'job' | 'current_affair' | 'video' | 'dynamic_entry'> = [
      'job',
      'current_affair',
      'video',
      'dynamic_entry',
    ];
    const requested = Array.isArray(req.body?.entityTypes)
      ? req.body.entityTypes.filter((t: unknown): t is 'job' | 'current_affair' | 'video' | 'dynamic_entry' =>
          allowed.includes(t as 'job' | 'current_affair' | 'video' | 'dynamic_entry')
        )
      : [];
    const entityTypes = requested.length > 0 ? requested : allowed;
    const includeUnverified = req.body?.includeUnverified !== false;

    const result = store.bulkApproveDrafts(entityTypes, 'Owner', !includeUnverified);

    store.addAuditLog({
      aiModel: 'Owner Control Center',
      keyLabel: 'Owner',
      tier: 'owner',
      tool: 'owner_bulk_approve',
      action: 'bulk_approve',
      status: 'ok',
      latencyMs: 1,
      detail: `Bulk approved ${result.approved} draft(s)${result.skippedUnverified ? ` (${result.skippedUnverified} unverified skipped)` : ''}.`,
    });

    res.json({
      ok: true,
      ...result,
      message:
        result.approved > 0
          ? `Approved and published ${result.approved} pending item${result.approved === 1 ? '' : 's'} live.`
          : 'No pending drafts to approve.',
    });
  });

  // Owner Inline Edit before approving (creates revision snapshot for 1-click Rollback)
  router.patch('/api/owner/entry', requireOwner, (req: Request, res: Response) => {
    const entityType = req.body?.entityType as 'job' | 'current_affair' | 'video' | 'dynamic_entry';
    const identifier = String(req.body?.identifier || '');
    const patch = (req.body?.patch && typeof req.body.patch === 'object' ? req.body.patch : {}) as Record<string, unknown>;

    if (!['job', 'current_affair', 'video', 'dynamic_entry'].includes(entityType) || !identifier) {
      res.status(400).json({ error: 'Valid entityType and identifier are required.' });
      return;
    }

    const result = store.editEntry({ entityType, identifier, patch, actor: 'Owner' });
    if (!result.ok) {
      res.status(404).json(result);
      return;
    }

    store.addAuditLog({
      aiModel: 'Owner Control Center',
      keyLabel: 'Owner',
      tier: 'owner',
      tool: 'owner_inline_edit',
      action: 'edit',
      status: 'ok',
      latencyMs: 1,
      targetSlug: identifier,
      detail: result.message,
    });

    res.json(result);
  });

  // 2-Tier AI Connector Key Management (6-Option Generator)
  router.post('/api/owner/keys', requireOwner, (req: Request, res: Response) => {
    const label = String(req.body?.label || 'Connected AI');
    const tier: ApiKeyTier = req.body?.tier === 'master_dev' ? 'master_dev' : 'content_ai';
    const tabScope = parseMcpTabScope(req.body?.tabScope);
    const expiryHours = req.body?.expiryHours ? Number(req.body.expiryHours) : null;
    const preferCanonical = req.body?.useCanonicalDomain !== false;
    const overrideUrl = typeof req.body?.baseUrlOverride === 'string' ? req.body.baseUrlOverride : undefined;
    const baseUrl = resolvePublicBaseUrl(req, store.getSettings().canonicalDomain, {
      preferCanonical,
      overrideUrl,
    });

    const created = auth.createApiKey({
      label,
      tier,
      tabScope,
      expiryHours,
      baseUrl,
    });
    res.status(201).json(created);
  });

  router.get('/api/owner/keys/:id/token', requireOwner, (req: Request, res: Response) => {
    const keyId = String(req.params.id);
    const baseUrl = resolvePublicBaseUrl(req, store.getSettings().canonicalDomain, {
      preferCanonical: true,
    });
    const revealed = auth.revealApiKeyBearerToken(keyId, baseUrl);
    if (!revealed.ok) {
      res.status(404).json({ error: revealed.error });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json(revealed);
  });

  router.post('/api/owner/keys/:id/rotate', requireOwner, (req: Request, res: Response) => {
    const keyId = String(req.params.id);
    const preferCanonical = req.body?.useCanonicalDomain !== false;
    const baseUrl = resolvePublicBaseUrl(req, store.getSettings().canonicalDomain, {
      preferCanonical,
    });
    const rotated = auth.rotateApiKeyBearerToken(keyId, baseUrl);
    if (!rotated.ok) {
      res.status(404).json({ error: rotated.error });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json(rotated);
  });

  router.patch('/api/owner/keys/:id', requireOwner, (req: Request, res: Response) => {
    const updated = auth.renameApiKeyLabel(String(req.params.id), String(req.body?.label || ''));
    if (!updated) {
      res.status(404).json({ error: 'API Key not found' });
      return;
    }
    res.json({ ok: true, key: updated });
  });

  // Per-key Custom Instructions (layered ON TOP of immutable portal safety rules; mandatory first-read by connected AI)
  router.put('/api/owner/keys/:id/custom-instructions', requireOwner, (req: Request, res: Response) => {
    const rawInstructions = typeof req.body?.customInstructions === 'string' ? req.body.customInstructions : '';
    if (rawInstructions.length > 6000) {
      res.status(400).json({ error: 'Custom instructions must be 6000 characters or fewer.' });
      return;
    }
    const updated = auth.updateKeyCustomInstructions(String(req.params.id), rawInstructions);
    if (!updated) {
      res.status(404).json({ error: 'API Key not found' });
      return;
    }
    store.addAuditLog({
      aiModel: 'Owner Control Center',
      keyLabel: updated.label,
      tier: 'owner',
      tool: 'owner_update_custom_instructions',
      action: rawInstructions.trim() ? 'saved' : 'cleared',
      status: 'ok',
      latencyMs: 1,
      detail: rawInstructions.trim()
        ? `Updated custom instructions (${rawInstructions.trim().length} chars) for ${updated.label}.`
        : `Cleared custom instructions for ${updated.label}.`,
    });
    res.json({ ok: true, key: updated });
  });

  // Assign API Key to one or multiple NextGenEra Team members (drives smart per-member 30-min Online/Offline presence)
  router.put('/api/owner/keys/:id/team-member', requireOwner, (req: Request, res: Response) => {
    let teamMemberIds: string[] = [];
    if (Array.isArray(req.body?.teamMemberIds)) {
      teamMemberIds = req.body.teamMemberIds.map((x: unknown) => String(x || '').trim()).filter(Boolean);
    } else if (typeof req.body?.teamMemberId === 'string' && req.body.teamMemberId.trim()) {
      teamMemberIds = [req.body.teamMemberId.trim()];
    }
    const updated = auth.assignKeyTeamMembers(String(req.params.id), teamMemberIds);
    if (!updated) {
      res.status(404).json({ error: 'API Key not found.' });
      return;
    }
    res.json({ ok: true, key: updated });
  });

  // v2.5.0: Bind each individual AI Schedule 1-to-1 to a single NextGenEra Team Member + expected IST time
  router.patch('/api/owner/keys/:id/schedule-bindings', requireOwner, (req: Request, res: Response) => {
    const rawBindings = Array.isArray(req.body?.bindings) ? req.body.bindings : [];
    const updated = auth.updateKeyScheduleBindings(String(req.params.id), rawBindings);
    if (!updated) {
      res.status(404).json({ error: 'API Key not found.' });
      return;
    }
    res.json({ ok: true, key: updated });
  });

  router.delete('/api/owner/keys/:id', requireOwner, (req: Request, res: Response) => {
    const keyId = String(req.params.id);
    const purge = req.query.purge === '1';
    const ok = auth.revokeApiKey(keyId, purge);
    if (!ok) {
      res.status(404).json({ error: 'API Key not found' });
      return;
    }
    store.emitAiRevoked(keyId);
    res.json({ ok: true, permanentlyTerminated: true });
  });

  // Dynamic Modules Manager
  router.post('/api/owner/modules', requireOwner, (req: Request, res: Response) => {
    const mod = store.upsertModule({
      key: String(req.body?.key || ''),
      titleEn: String(req.body?.titleEn || ''),
      titleHi: req.body?.titleHi,
      descriptionEn: req.body?.descriptionEn,
      descriptionHi: req.body?.descriptionHi,
      icon: req.body?.icon,
      accentColor: req.body?.accentColor,
      enabled: typeof req.body?.enabled === 'boolean' ? req.body.enabled : true,
      order: typeof req.body?.order === 'number' ? req.body.order : undefined,
    });
    res.json({ ok: true, module: mod });
  });

  router.post('/api/owner/modules/reorder', requireOwner, (req: Request, res: Response) => {
    const keys = Array.isArray(req.body?.keys) ? req.body.keys.map(String) : [];
    if (keys.length === 0) {
      res.status(400).json({ error: 'Ordered keys array required.' });
      return;
    }
    const modules = store.reorderModules(keys);
    res.json({ ok: true, modules });
  });

  // 1-Click Full 8-Probe System Health Scan (Owner Diagnostics)
  router.post('/api/owner/health-scan', requireOwner, (req: Request, res: Response) => {
    const t0 = Date.now();
    const probes: Array<{ id: string; name: string; status: 'PASS' | 'WARN' | 'FAIL'; latencyMs: number; detail: string }> = [];

    // 1. Store Read Probe
    const r0 = Date.now();
    const stats = store.getStatsSummary();
    probes.push({
      id: 'store_read',
      name: 'Canonical Store Read Probe',
      status: 'PASS',
      latencyMs: Date.now() - r0,
      detail: `${stats.published.jobs} live jobs, ${stats.published.currentAffairs} CA, ${stats.published.videos} videos, ${stats.drafts.total} drafts.`,
    });

    // 2. Zero-Diff Write Probe
    const z0 = Date.now();
    const zeroCheck = store.zeroDiff.check('portal_store', store.exportCanonicalSnapshot().payload);
    probes.push({
      id: 'zero_diff',
      name: 'SHA-1 Zero-Diff Guard Probe',
      status: 'PASS',
      latencyMs: Date.now() - z0,
      detail: `SHA-1 active (${zeroCheck.sha1.slice(0, 10)}...). Redundant writes saved today: ${store.quota.getSnapshot().redundantWritesSaved}.`,
    });

    // 3. Public Cache Hit Probe
    const c0 = Date.now();
    const quotaSnap = store.quota.getSnapshot();
    probes.push({
      id: 'public_cache',
      name: 'Public RAM Cache Engine Probe',
      status: 'PASS',
      latencyMs: Date.now() - c0,
      detail: `Hit-rate ${quotaSnap.publicCacheHitRate}% (${quotaSnap.publicCacheHits} hits / ${quotaSnap.publicCacheMisses} misses).`,
    });

    // 4. MCP Tools Parity Probe
    const m0 = Date.now();
    const missingHandlers = MCP_TOOL_DEFINITIONS.filter((d) => !MCP_TOOL_HANDLERS[d.name]);
    probes.push({
      id: 'mcp_parity',
      name: 'MCP Tools Schema-to-Handler Parity Probe',
      status: missingHandlers.length === 0 ? 'PASS' : 'FAIL',
      latencyMs: Date.now() - m0,
      detail:
        missingHandlers.length === 0
          ? `All ${MCP_TOOL_DEFINITIONS.length} MCP tools matched 1:1 with handlers.`
          : `Missing handlers: ${missingHandlers.map((m) => m.name).join(', ')}`,
    });

    // 5. Quota & 429 Shield Probe
    probes.push({
      id: 'quota_shield',
      name: 'Firestore Free-Tier Quota & 429 Shield',
      status: quotaSnap.quotaExhausted ? 'WARN' : 'PASS',
      latencyMs: 0,
      detail: quotaSnap.quotaExhausted
        ? `Cooldown active until ${quotaSnap.countdownText}. Local WAL queued: ${quotaSnap.pendingWalCount}.`
        : `Healthy (${quotaSnap.writesUsed}/${quotaSnap.writesLimit} cloud writes today; resets in ${quotaSnap.countdownText}).`,
    });

    // 6. Security Isolation & Persistent Auth Cold-Start Probe
    const authHealth = auth.getAuthPersistenceHealth();
    probes.push({
      id: 'security_isolation',
      name: 'Public/Private Isolation & Zero-Re-Auth Persistence Probe',
      status: authHealth.coldStartProof ? 'PASS' : 'WARN',
      latencyMs: 0,
      detail: authHealth.coldStartProof
        ? `Owner routes locked by scrypt PIN + stateless v2 HMAC (${authHealth.signingSource}). Cloud Run cold-start proof active with non-rotating perpetual refresh.`
        : 'Owner routes locked + stateless v2 active, but OWNER_SESSION_SECRET is not set yet in Settings -> Secrets (set it free to survive Cloud Run 25-min idle cold starts without re-auth).',
    });

    // 7. SEO Sitemap & Indexing Probe
    const s0 = Date.now();
    const sitemapXml = generateSitemapXml(
      resolvePublicBaseUrl(req, store.getSettings().canonicalDomain, { preferCanonical: true }),
      store
    );
    const urlCount = (sitemapXml.match(/<url>/g) || []).length;
    probes.push({
      id: 'seo_sitemap',
      name: 'SEO Sitemap & Structured Data Probe',
      status: sitemapXml.includes('<urlset') && urlCount >= 4 ? 'PASS' : 'WARN',
      latencyMs: Date.now() - s0,
      detail: `Dynamic /sitemap.xml valid with ${urlCount} indexed public routes + JobPosting/NewsArticle/VideoObject JSON-LD.`,
    });

    // 8. Offline PWA Manifest & SW Version Sync Probe
    const p0 = Date.now();
    const publicDir = path.resolve(process.cwd(), 'public');
    const manifestPath = path.join(publicDir, 'manifest.json');
    const swPath = path.join(publicDir, 'sw.js');
    let pwaStatus: 'PASS' | 'WARN' | 'FAIL' = 'PASS';
    let pwaDetail = '';
    try {
      const manifestRaw = fs.readFileSync(manifestPath, 'utf8');
      const swRaw = fs.readFileSync(swPath, 'utf8');
      const manifest = JSON.parse(manifestRaw) as { icons?: Array<{ sizes?: string }>; display?: string };
      const hasIcons =
        Array.isArray(manifest.icons) &&
        manifest.icons.some((i) => i.sizes === '192x192') &&
        manifest.icons.some((i) => i.sizes === '512x512');
      const swMatches = swRaw.includes(APP_BUILD_ID);
      if (!hasIcons || !swMatches) {
        pwaStatus = 'WARN';
      }
      pwaDetail = `Manifest (${manifest.display || 'unknown'}, icons=${hasIcons ? 'OK' : 'missing'}), SW synced with ${APP_BUILD_ID}: ${swMatches ? 'YES' : 'MISMATCH'}.`;
    } catch {
      pwaStatus = 'FAIL';
      pwaDetail = 'public/manifest.json or public/sw.js unreadable.';
    }
    probes.push({
      id: 'pwa_offline_sync',
      name: 'Offline PWA Manifest & SW Sync Probe',
      status: pwaStatus,
      latencyMs: Date.now() - p0,
      detail: pwaDetail,
    });

    res.json({
      scannedAt: new Date().toISOString(),
      totalDurationMs: Date.now() - t0,
      overall: probes.every((p) => p.status === 'PASS') ? 'PASS' : 'WARN',
      probes,
    });
  });

  // Backup Export & Safe Merge Import (includes safe hashed authSnapshot — ZERO plaintext tokens)
  router.get('/api/owner/backup/export', requireOwner, (_req: Request, res: Response) => {
    const snap = store.exportCanonicalSnapshot();
    res.json({
      exportedAt: new Date().toISOString(),
      appVersion: APP_VERSION,
      ...snap,
      authSnapshot: auth.exportSafeAuthSnapshot(),
    });
  });

  router.post('/api/owner/backup/import', requireOwner, (req: Request, res: Response) => {
    const payload = req.body?.payload || req.body;
    if (!payload || typeof payload !== 'object') {
      res.status(400).json({ error: 'Invalid backup JSON payload.' });
      return;
    }
    const result = store.safeMergeImport(payload);
    const authRestore =
      req.body?.authSnapshot || payload?.authSnapshot
        ? auth.mergeSafeAuthSnapshot(req.body?.authSnapshot || payload?.authSnapshot)
        : { restoredKeys: 0, restoredRevocations: 0 };
    res.json({ ok: true, ...result, authRestore });
  });

  // Record cloud Firestore sync telemetry from Owner client SDK
  router.post('/api/owner/quota/cloud-sync', requireOwner, (req: Request, res: Response) => {
    const event = String(req.body?.event || '');
    if (event === 'backup_written') {
      store.quota.recordCloudWrite('portal_backup', 1);
      store.quota.markDailyBackupCompleted();
      store.quota.drainWalQueue();
    } else if (event === 'backup_skipped_zero_diff') {
      store.quota.recordRedundantWriteSaved();
    } else if (event === 'cloud_read') {
      store.quota.recordCloudRead(Number(req.body?.count) || 1);
    } else if (event === 'quota_429') {
      store.quota.trigger429Cooldown(String(req.body?.reason || 'Firestore 429'));
    }
    res.json({ ok: true, quota: store.quota.getSnapshot() });
  });

  // Owner-only SSE stream for live Floating Animated "Working..." Banner
  router.get('/api/owner/events', requireOwner, (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const onActivity = (evt: LiveAiActivityEvent) => {
      res.write(`event: ai_activity\ndata: ${JSON.stringify(evt)}\n\n`);
    };
    const onRevoked = (payload: { keyId: string; ts: number }) => {
      res.write(`event: ai_revoked\ndata: ${JSON.stringify(payload)}\n\n`);
    };
    const onAudit = (entry: unknown) => {
      res.write(`event: audit\ndata: ${JSON.stringify(entry)}\n\n`);
    };

    store.events.on('ai_activity', onActivity);
    store.events.on('ai_revoked', onRevoked);
    store.events.on('audit', onAudit);

    const heartbeat = setInterval(() => {
      res.write(`: heartbeat ${Date.now()}\n\n`);
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      store.events.off('ai_activity', onActivity);
      store.events.off('ai_revoked', onRevoked);
      store.events.off('audit', onAudit);
    });
  });

  // ==================== v2.6.0 5% MANUAL OWNER CONTROL (LIVE EDIT MODE + QUICK MANAGER) ====================

  router.get('/api/owner/quick-content', requireOwner, (_req: Request, res: Response) => {
    const jobs = store.getAllJobs(true).map((j) => ({
      id: j.id,
      slug: j.slug,
      titleEn: j.titleEn,
      titleHi: j.titleHi,
      organizationEn: j.organizationEn,
      type: j.type,
      sector: j.sector || 'govt',
      status: j.status,
      updatedAt: j.updatedAt,
    }));
    const currentAffairs = store.getAllCurrentAffairs(true).slice(0, 120).map((c) => ({
      id: c.id,
      slug: c.slug,
      date: c.date,
      headlineEn: c.headlineEn,
      headlineHi: c.headlineHi,
      category: c.category,
      status: c.status,
      updatedAt: c.updatedAt,
    }));
    const subjects = store.getExamSubjects(true);
    const examBoards = store.getExamBoardFolders();
    const mockCategories = store.getMockCategoryFolders();
    const mockTests = store.getCaMockTests(true).map((m) => ({
      id: m.id,
      slug: m.slug,
      titleEn: m.titleEn,
      titleHi: m.titleHi,
      subjectSlug: m.subjectSlug || 'current-affairs',
      mockCategorySlug: m.mockCategorySlug || 'short_mini',
      examBoardSlug: m.examBoardSlug || '',
      examGroupSlug: m.examGroupSlug || '',
      examGroupTitleEn: m.examGroupTitleEn || '',
      mockNumber: m.mockNumber ?? null,
      questionCount: m.questions?.length || 0,
      durationMinutes: m.durationMinutes,
      status: m.status,
      updatedAt: m.updatedAt,
    }));
    const chapters = store.getSubjectChapters();
    const studyItems = store.getSubjectStudyItems(undefined, undefined, true).map((it) => ({
      id: it.id,
      slug: it.slug,
      subjectSlug: it.subjectSlug,
      contentType: it.contentType,
      chapterSlug: it.chapterSlug || '',
      titleEn: it.titleEn,
      titleHi: it.titleHi,
      teacherName: it.teacherCardName || it.teacherName || '',
      status: it.status,
      updatedAt: it.updatedAt,
    }));
    res.json({
      jobs,
      currentAffairs,
      subjects,
      examBoards,
      mockCategories,
      mockTests,
      chapters,
      studyItems,
    });
  });

  // Exam Board & Sub-Exam Folders CRUD
  router.post('/api/owner/exam-boards', requireOwner, (req: Request, res: Response) => {
    const titleEn = String(req.body?.titleEn || '').trim();
    if (!titleEn) {
      res.status(400).json({ error: 'titleEn is required.' });
      return;
    }
    const result = store.upsertExamBoardFolder(req.body, 'Owner');
    res.json({ ok: true, ...result });
  });

  router.delete('/api/owner/exam-boards/:slug', requireOwner, (req: Request, res: Response) => {
    const result = store.deleteExamBoardFolder(String(req.params.slug));
    if (!result.deleted) {
      res.status(404).json({ error: result.reason || 'Board folder not found.' });
      return;
    }
    res.json({ ok: true, deleted: true });
  });

  router.post('/api/owner/exam-boards/:boardSlug/sub-exams', requireOwner, (req: Request, res: Response) => {
    const titleEn = String(req.body?.titleEn || '').trim();
    if (!titleEn) {
      res.status(400).json({ error: 'titleEn is required.' });
      return;
    }
    const result = store.upsertExamSubFolder(String(req.params.boardSlug), req.body, 'Owner');
    if (!result) {
      res.status(404).json({ error: 'Parent exam board folder not found.' });
      return;
    }
    res.json({ ok: true, ...result });
  });

  router.delete('/api/owner/exam-boards/:boardSlug/sub-exams/:subSlug', requireOwner, (req: Request, res: Response) => {
    const result = store.deleteExamSubFolder(String(req.params.boardSlug), String(req.params.subSlug));
    if (!result.deleted) {
      res.status(404).json({ error: result.reason || 'Sub-exam folder not found.' });
      return;
    }
    res.json({ ok: true, deleted: true });
  });

  // Mock Test & Quiz Category Folders CRUD
  router.post('/api/owner/mock-categories', requireOwner, (req: Request, res: Response) => {
    const titleEn = String(req.body?.titleEn || '').trim();
    if (!titleEn) {
      res.status(400).json({ error: 'titleEn is required.' });
      return;
    }
    const result = store.upsertMockCategoryFolder(req.body, 'Owner');
    res.json({ ok: true, ...result });
  });

  router.delete('/api/owner/mock-categories/:slug', requireOwner, (req: Request, res: Response) => {
    const result = store.deleteMockCategoryFolder(String(req.params.slug));
    if (!result.deleted) {
      res.status(404).json({ error: result.reason || 'Mock category not found.' });
      return;
    }
    res.json({ ok: true, deleted: true });
  });

  // Mock Test Quick Rename / Move Folder / Delete
  router.patch('/api/owner/mock-tests/:slug', requireOwner, (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').trim();
    const existing = store.getCaMockTests(true).find((m) => m.slug === slug || m.id === slug);
    if (!existing) {
      res.status(404).json({ error: 'Mock test not found.' });
      return;
    }
    const result = store.upsertCaMockTest(
      {
        ...existing,
        ...req.body,
        id: existing.id,
        slug: existing.slug,
        titleEn: String(req.body?.titleEn || existing.titleEn),
      },
      'Owner Control Center'
    );
    res.json({ ok: true, ...result });
  });

  router.delete('/api/owner/mock-tests/:slug', requireOwner, (req: Request, res: Response) => {
    const result = store.deleteCaMockTest(String(req.params.slug), 'Owner');
    if (!result.deleted) {
      res.status(404).json({ error: result.reason || 'Mock test not found.' });
      return;
    }
    res.json({ ok: true, deleted: true });
  });

  // Subjects, Chapters & Study Items (Theory / One-Liner / Important / Class Notes / Quiz) Quick CRUD
  router.post('/api/owner/subjects', requireOwner, (req: Request, res: Response) => {
    const nameEn = String(req.body?.nameEn || '').trim();
    if (!nameEn) {
      res.status(400).json({ error: 'nameEn is required.' });
      return;
    }
    const result = store.upsertExamSubject(req.body);
    res.json({ ok: true, ...result });
  });

  router.delete('/api/owner/subjects/:slug', requireOwner, (req: Request, res: Response) => {
    const result = store.deleteExamSubject(String(req.params.slug));
    if (!result.deleted) {
      res.status(400).json({ error: result.reason || 'Subject could not be deleted.' });
      return;
    }
    res.json({ ok: true, deleted: true });
  });

  router.post('/api/owner/subjects/:subjectSlug/chapters', requireOwner, (req: Request, res: Response) => {
    const titleEn = String(req.body?.titleEn || '').trim();
    if (!titleEn) {
      res.status(400).json({ error: 'titleEn is required.' });
      return;
    }
    const result = store.upsertSubjectChapter({
      ...req.body,
      subjectSlug: String(req.params.subjectSlug),
      titleEn,
    });
    res.json({ ok: true, ...result });
  });

  router.delete('/api/owner/subjects/:subjectSlug/chapters/:chapterSlug', requireOwner, (req: Request, res: Response) => {
    const ok = store.deleteSubjectChapter(String(req.params.subjectSlug), String(req.params.chapterSlug));
    if (!ok) {
      res.status(404).json({ error: 'Chapter not found.' });
      return;
    }
    res.json({ ok: true, deleted: true });
  });

  router.patch('/api/owner/subjects/:subjectSlug/items/:idOrSlug', requireOwner, (req: Request, res: Response) => {
    const existing = store.getSubjectStudyItemByIdentifier(String(req.params.idOrSlug));
    if (!existing) {
      res.status(404).json({ error: 'Study item not found.' });
      return;
    }
    const result = store.upsertSubjectStudyItem(
      {
        ...existing,
        ...req.body,
        id: existing.id,
        slug: existing.slug,
        subjectSlug: existing.subjectSlug,
        contentType: req.body?.contentType || existing.contentType,
        titleEn: String(req.body?.titleEn || existing.titleEn),
      },
      'Owner Control Center'
    );
    res.json({ ok: true, ...result });
  });

  router.delete('/api/owner/subjects/:subjectSlug/items/:idOrSlug', requireOwner, (req: Request, res: Response) => {
    const result = store.deleteSubjectStudyItem(String(req.params.subjectSlug), String(req.params.idOrSlug));
    if (!result.deleted) {
      res.status(404).json({ error: result.reason || 'Study item not found.' });
      return;
    }
    res.json({ ok: true, deleted: true });
  });

  // ============================================================================
  // v3.0.0 WEEKLY AI AUDIT & COPYABLE MASTER PROMPT CONSOLE + SCHEDULE DIAGNOSTICS
  // ============================================================================

  router.get('/api/owner/weekly-audit-prompts', requireOwner, (req: Request, res: Response) => {
    const status = String(req.query.status || 'all') as 'all' | 'active' | 'open' | 'copied' | 'resolved';
    const limit = Number(req.query.limit) || 5;
    const includeResolved = req.query.includeResolved !== 'false';
    res.json(store.listWeeklyAuditPrompts({ status, includeResolved, limit }));
  });

  router.post('/api/owner/weekly-audit-prompts', requireOwner, (req: Request, res: Response) => {
    const titleEn = String(req.body?.titleEn || req.body?.titleHi || '').trim();
    const readyPromptText = String(req.body?.readyPromptText || '').trim();
    const hasStructured =
      (Array.isArray(req.body?.agentMistakes) && req.body.agentMistakes.length > 0) ||
      (Array.isArray(req.body?.issuesFound) && req.body.issuesFound.length > 0) ||
      (Array.isArray(req.body?.suggestions) && req.body.suggestions.length > 0);
    if (!titleEn || (!readyPromptText && !hasStructured)) {
      res.status(400).json({ error: 'titleEn and either readyPromptText or structured mistakes/suggestions are required.' });
      return;
    }
    const result = store.submitWeeklyAuditPrompt(req.body, String(req.body?.submittedByAgent || 'Owner Manual'));
    res.json({ ok: true, ...result });
  });

  router.patch('/api/owner/weekly-audit-prompts/:id/status', requireOwner, (req: Request, res: Response) => {
    const status = String(req.body?.status || '').trim() as 'open' | 'copied' | 'resolved';
    if (!['open', 'copied', 'resolved'].includes(status)) {
      res.status(400).json({ error: 'status must be open, copied, or resolved.' });
      return;
    }
    const updated = store.markWeeklyAuditPromptStatus(
      String(req.params.id),
      status,
      typeof req.body?.resolvedNote === 'string' ? req.body.resolvedNote : undefined
    );
    if (!updated) {
      res.status(404).json({ error: 'Weekly audit prompt not found.' });
      return;
    }
    res.json({ ok: true, entry: updated });
  });

  router.delete('/api/owner/weekly-audit-prompts/:id', requireOwner, (req: Request, res: Response) => {
    const deleted = store.deleteWeeklyAuditPrompt(String(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: 'Weekly audit prompt not found.' });
      return;
    }
    res.json({ ok: true, deleted: true });
  });

  router.get('/api/owner/schedule-diagnostics', requireOwner, (req: Request, res: Response) => {
    const origin = resolvePublicBaseUrl(req, store.getSettings().canonicalDomain);
    const keys = auth.listApiKeys();
    const nowMs = Date.now();
    const diagnostics = keys.map((k) => {
      const scope = parseMcpTabScope(k.tabScope || 'all');
      const scopeMeta = MCP_TAB_SCOPE_OPTIONS.find((o) => o.scope === scope);
      const pathSuffix = scopeMeta?.pathSlug ? `/api/mcp/${scopeMeta.pathSlug}` : '/api/mcp';
      const mcpEndpointUrl = `${origin}${pathSuffix}`;
      const isRevoked = Boolean(k.revokedAt);
      const connected = Boolean(k.connectedAt);
      const lastUsedMs = k.lastUsedAt ? Date.parse(k.lastUsedAt) : 0;
      const hoursSinceUse = lastUsedMs ? (nowMs - lastUsedMs) / (1000 * 60 * 60) : null;

      let status: 'healthy' | 'never_connected' | 'stale_24h' | 'revoked' = 'healthy';
      let diagnosisHi = 'MCP कनेक्टर सक्रिय है और टूल्स सही से कॉल हो रहे हैं।';
      let fixHintHi = 'कोई बदलाव आवश्यक नहीं — शेड्यूल सामान्य रूप से चल रहा है।';

      if (isRevoked) {
        status = 'revoked';
        diagnosisHi = 'यह API Key रिवोक (बंद) कर दी गई है।';
        fixHintHi = 'यदि यह शेड्यूल अभी भी चल रहा है तो नई Key बनाकर वर्कस्पेस में अपडेट करें।';
      } else if (!connected) {
        status = 'never_connected';
        diagnosisHi = 'यह Key बनी है, लेकिन अभी तक किसी AI वर्कस्पेस/शेड्यूल (जैसे JB-2) में MCP के रूप में बाइंड होकर कनेक्ट नहीं हुई है!';
        fixHintHi = `शेड्यूल सेटिंग्स → Connectors/MCP में जाएँ, Custom MCP जोड़ें: ${mcpEndpointUrl} और Bearer Token या OAuth से बाइंड करें (सिर्फ Web Search बाइंड होने पर टूल्स नहीं दिखते)।`;
      } else if (hoursSinceUse !== null && hoursSinceUse > 24) {
        status = 'stale_24h';
        diagnosisHi = `पिछले ${Math.round(hoursSinceUse)} घंटों से इस कनेक्शन पर कोई MCP कॉल नहीं आई है (शेड्यूल अनबाउंड या पॉज़ हो सकता है)।`;
        fixHintHi = `वर्कस्पेस में चेक करें कि "${mcpEndpointUrl}" अभी भी Attached Connectors में ON है।`;
      }

      return {
        keyId: k.id,
        keyLabel: k.label,
        tier: k.tier,
        tabScope: scope,
        connected,
        lastUsedAt: k.lastUsedAt,
        dailyCalls: k.dailyCalls || 0,
        boundSchedulesCount: (k.scheduleMemberBindings || []).length,
        mcpEndpointUrl,
        status,
        diagnosisHi,
        fixHintHi,
      };
    });

    const healthyCount = diagnostics.filter((d) => d.status === 'healthy').length;
    const warningCount = diagnostics.filter((d) => d.status === 'stale_24h').length;
    const unmappedCount = diagnostics.filter((d) => d.status === 'never_connected' || d.status === 'revoked').length;
    const jb2QuickFixStepsHi = [
      'ChatGPT / AI वर्कस्पेस में JB-2 (या जिस शेड्यूल में "MCP not bound" आए) की Settings → Apps / Connectors खोलें।',
      'चेक करें कि वहां सिर्फ "Web Search" की जगह NextGenEra AI Cyber Custom MCP भी ON/Checked है।',
      'नीचे दिए गए स्कोप के अनुसार सही MCP Endpoint URL + Bearer Token (या OAuth Client ID/Secret) सेव करें और 1 बार "portal_whoami_and_rules" टेस्ट चलाएँ।',
    ];

    res.json({
      checkedAt: new Date().toISOString(),
      origin,
      totalKeys: diagnostics.length,
      totalSchedules: diagnostics.length,
      healthyCount,
      warningCount,
      unmappedCount,
      attentionCount: warningCount + unmappedCount,
      diagnostics,
      jb2QuickFixStepsHi,
      jb2BindingGuide: jb2QuickFixStepsHi,
    });
  });

  return router;
}
