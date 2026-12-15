import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import type { JobPostType, McpTabScope, PortalSectionKey } from '../../shared/types';
import { getJobBoxMeta, JOB_BOX_TYPES } from '../../shared/jobCategories';
import { getTeamMemberById } from '../../shared/teamDirectory';
import {
  AI_HINDI_SELF_REPORT_RULE_TEXT,
  LATEX_AND_FIGURE_AUTHORING_RULE_TEXT,
} from '../../shared/v24Rules';
import {
  MANDATORY_ONE_LINE_ATTENDANCE_RULE_TEXT,
  MANDATORY_PRE_WORK_CHECKLIST_RULE_TEXT,
  MIX_LANGUAGE_ENGLISH_WORD_RULE_TEXT,
  VERBATIM_PDF_SOLUTION_RULE_TEXT,
  resolveScheduleBoundTeamMemberId,
} from '../../shared/v25Rules';
import {
  STRICT_AI_GOVERNANCE_FIRST_READ_RULE_TEXT,
  STRICT_ANTI_FAKE_JOB_NOTIFICATION_RULE_TEXT,
  STRICT_CA_40_TO_20_RULE_TEXT,
  STRICT_JOB_DETAILED_FORMAT_RULE_TEXT,
  STRICT_NCERT_TEXTBOOK_MEDIA_RULE_TEXT,
  STRICT_SUBJECT_CROSS_TAB_RULE_TEXT,
  evaluateAiDirectiveGate,
} from '../../shared/v26Rules';
import { STRICT_PYQ_SOURCE_AND_CHECKLIST_RULE_TEXT } from '../../shared/pyqRules';
import { normalizeAiModelName, sanitizeText } from '../../shared/utils';
import { APP_VERSION, BRAND_NAME } from '../../shared/version';
import type { AuthService, VerifiedMcpPrincipal } from '../services/authService';
import type { PortalDataStore } from '../services/dataStore';
import { resolvePublicBaseUrl } from '../services/urlHelper';
import {
  getToolsForTierAndScope,
  inferSectionFromTool,
  isToolAllowedInScope,
  MCP_TOOL_DEFINITIONS,
  MCP_TOOL_HANDLERS,
  parseMcpTabScope,
} from './tools';

const SUPPORTED_MCP_PROTOCOLS = new Set(['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']);
const DEFAULT_MCP_PROTOCOL = '2025-03-26';

const JOB_MUTATING_TOOLS = new Set([
  'job_publish_or_update',
  'job_bulk_publish',
  'job_update_fields',
  'job_transition_stage',
  'job_extend_deadline',
  'job_archive_expired_batch',
  'job_update_important_dates',
  'job_update_fee_structure',
  'job_update_vacancy_breakdown',
  'job_update_selection_process',
  'job_verify_official_links',
  'job_append_live_update',
  'job_pin_or_feature',
  'job_update_bilingual_fields',
  'job_set_status',
  'job_mark_technical_or_mirror',
  'job_update_direct_links_and_faqs',
  'job_publish_subtab_item',
]);

function inferJobBoxLiveHint(
  toolName: string,
  toolArgs: Record<string, unknown>,
  store: PortalDataStore
): { jobBoxType?: JobPostType; jobBoxHintEn?: string; jobBoxHintHi?: string } {
  if (!JOB_MUTATING_TOOLS.has(toolName)) return {};
  const validTypes = new Set<string>(JOB_BOX_TYPES);
  let boxType: JobPostType | undefined;

  if (typeof toolArgs.nextType === 'string' && validTypes.has(toolArgs.nextType)) {
    boxType = toolArgs.nextType as JobPostType;
  } else if (typeof toolArgs.type === 'string' && validTypes.has(toolArgs.type)) {
    boxType = toolArgs.type as JobPostType;
  } else if (typeof toolArgs.identifier === 'string' && toolArgs.identifier.trim()) {
    const id = toolArgs.identifier.trim();
    const existing = store.getAllJobs(true).find((j) => j.id === id || j.slug === id);
    if (existing) boxType = existing.type;
  } else if (toolName === 'job_bulk_publish' && Array.isArray(toolArgs.jobs) && toolArgs.jobs.length > 0) {
    const firstType = String((toolArgs.jobs[0] as Record<string, unknown>)?.type || '');
    if (validTypes.has(firstType)) boxType = firstType as JobPostType;
  }

  if (!boxType) boxType = 'latest_job';
  const meta = getJobBoxMeta(boxType);
  const verbEn = toolName === 'job_publish_or_update' || toolName === 'job_bulk_publish' ? 'Adding' : 'Updating';
  const verbHi = verbEn === 'Adding' ? 'नया अपडेट' : 'अपडेट हो रहा';
  const rawSubject = sanitizeText(toolArgs.titleEn || meta.shortEn, 28)
    .split(/\s+/)
    .slice(0, 3)
    .join(' ');
  return {
    jobBoxType: boxType,
    jobBoxHintEn: `${verbEn}: ${rawSubject || meta.shortEn}`,
    jobBoxHintHi: `${verbHi}: ${meta.shortHi}`,
  };
}

function extractLiveItemBannerMeta(
  toolName: string,
  toolArgs: Record<string, unknown>,
  section: PortalSectionKey
): {
  activeItemTitleEn?: string;
  activeItemTitleHi?: string;
  activeActionEn?: string;
  activeActionHi?: string;
} {
  let itemEn = '';
  let itemHi = '';

  if (typeof toolArgs.headlineEn === 'string' && toolArgs.headlineEn.trim()) {
    itemEn = sanitizeText(toolArgs.headlineEn, 100);
    itemHi = sanitizeText(toolArgs.headlineHi || toolArgs.headlineEn, 110);
  } else if (typeof toolArgs.titleEn === 'string' && toolArgs.titleEn.trim()) {
    itemEn = sanitizeText(toolArgs.titleEn, 100);
    itemHi = sanitizeText(toolArgs.titleHi || toolArgs.titleEn, 110);
  } else if (Array.isArray(toolArgs.posts) && toolArgs.posts.length > 0) {
    const first = toolArgs.posts[0] as Record<string, unknown>;
    const count = toolArgs.posts.length;
    const baseEn = sanitizeText(first?.headlineEn || first?.titleEn || 'Daily Current Affairs', 75);
    const baseHi = sanitizeText(first?.headlineHi || first?.titleHi || baseEn, 85);
    itemEn = count > 1 ? `${baseEn} (+${count - 1} more)` : baseEn;
    itemHi = count > 1 ? `${baseHi} (+${count - 1} और)` : baseHi;
  } else if (Array.isArray(toolArgs.jobs) && toolArgs.jobs.length > 0) {
    const first = toolArgs.jobs[0] as Record<string, unknown>;
    const count = toolArgs.jobs.length;
    const baseEn = sanitizeText(first?.titleEn || 'Recruitment Updates', 75);
    const baseHi = sanitizeText(first?.titleHi || baseEn, 85);
    itemEn = count > 1 ? `${baseEn} (+${count - 1} more)` : baseEn;
    itemHi = count > 1 ? `${baseHi} (+${count - 1} और)` : baseHi;
  } else if (Array.isArray(toolArgs.items) && toolArgs.items.length > 0) {
    const first = toolArgs.items[0] as Record<string, unknown>;
    const baseEn = sanitizeText(first?.titleEn || 'Study Notes', 80);
    const baseHi = sanitizeText(first?.titleHi || baseEn, 90);
    itemEn = baseEn;
    itemHi = baseHi;
  }

  let activeActionEn = 'Updating Live Portal';
  let activeActionHi = 'पोर्टल लाइव अपडेट';
  if (section === 'current_affairs') {
    activeActionEn = toolName.includes('mock') ? 'Publishing CA Mock Test' : 'Updating Current Affairs';
    activeActionHi = toolName.includes('mock') ? 'नया मॉक टेस्ट अपडेट' : 'करंट अफेयर्स अपडेट';
  } else if (section === 'exam_subjects') {
    activeActionEn = toolName.includes('mock')
      ? 'Publishing Exam Mock Test'
      : toolName.includes('class_notes')
      ? 'Publishing Class Notes'
      : 'Updating Exam Prep Study';
    activeActionHi = toolName.includes('mock')
      ? 'नया मॉक टेस्ट अपडेट'
      : toolName.includes('class_notes')
      ? 'नया क्लास नोट्स अपडेट'
      : 'एग्ज़ाम प्रेप नोट्स अपडेट';
  } else if (section === 'jobs') {
    const jobType = String(toolArgs.type || toolArgs.nextType || '');
    if (jobType === 'admit_card') {
      activeActionEn = 'Publishing Admit Card';
      activeActionHi = 'एडमिट कार्ड अपडेट';
    } else if (jobType === 'result') {
      activeActionEn = 'Publishing Exam Result';
      activeActionHi = 'रिज़ल्ट अपडेट';
    } else if (jobType === 'syllabus') {
      activeActionEn = 'Updating Official Syllabus';
      activeActionHi = 'ऑफिशियल सिलेबस अपडेट';
    } else {
      activeActionEn = 'Publishing Recruitment Update';
      activeActionHi = 'नया जॉब अपडेट';
    }
  } else if (section === 'videos') {
    activeActionEn = 'Publishing Explainer Video';
    activeActionHi = 'वीडियो अपडेट';
  } else if (toolName === 'supervisor_run_quality_audit') {
    activeActionEn = 'Running Quality Audit';
    activeActionHi = 'क्वालिटी ऑडिट जाँच';
  }

  return {
    activeItemTitleEn: itemEn || undefined,
    activeItemTitleHi: itemHi || undefined,
    activeActionEn,
    activeActionHi,
  };
}

function negotiateProtocolVersion(requested?: unknown): string {
  if (typeof requested === 'string' && SUPPORTED_MCP_PROTOCOLS.has(requested.trim())) {
    return requested.trim();
  }
  return DEFAULT_MCP_PROTOCOL;
}

function resolveRouteScope(tabSlug?: string): McpTabScope {
  if (!tabSlug) return 'all';
  return parseMcpTabScope(tabSlug);
}

function resolveEffectiveScope(routeScope: McpTabScope, keyScope: McpTabScope): { ok: true; scope: McpTabScope } | { ok: false; error: string } {
  if (keyScope === 'all') return { ok: true, scope: routeScope };
  if (routeScope === 'all') return { ok: true, scope: keyScope };
  if (routeScope === keyScope) return { ok: true, scope: keyScope };
  // Allow unified Jobs key to access any legacy sector route seamlessly
  if (
    keyScope === 'jobs' &&
    (routeScope === 'jobs_govt' || routeScope === 'jobs_private' || routeScope === 'jobs_apprenticeship')
  ) {
    return { ok: true, scope: 'jobs' };
  }
  // Allow unified Exam Prep key to access Current Affairs or Exam Subjects routes seamlessly
  if (keyScope === 'exam_prep' && (routeScope === 'current_affairs' || routeScope === 'exam_subjects')) {
    return { ok: true, scope: 'exam_prep' };
  }
  return {
    ok: false,
    error: `Scope mismatch: This connector key is scoped to '${keyScope}' tab and cannot access '/${routeScope}' endpoint.`,
  };
}

export function createMcpAndOAuthRouter(store: PortalDataStore, auth: AuthService): Router {
  const router = express.Router();

  // Track active MCP SSE streams by keyId so Permanent Termination instantly disconnects them
  const activeSseByKeyId = new Map<string, Set<Response>>();
  // Track sessions that already received Owner Custom Instructions so first tool call guarantees delivery
  const customInstructionsDelivered = new Set<string>();

  auth.onKeyRevoked((keyId) => {
    const streams = activeSseByKeyId.get(keyId);
    if (streams) {
      for (const stream of streams) {
        try {
          stream.write(`event: revoked\ndata: {"reason":"permanently_terminated"}\n\n`);
          stream.end();
        } catch {
          // Ignore closed socket errors
        }
      }
      activeSseByKeyId.delete(keyId);
    }
    store.emitAiRevoked(keyId);
  });

  const getBaseUrl = (req: Request): string =>
    resolvePublicBaseUrl(req, store.getSettings().canonicalDomain);

  // Full CORS + MCP Streamable HTTP preflight headers for Gemini, ChatGPT, Claude, Grok, Vibe
  const applyMcpCors = (req: Request, res: Response, next: NextFunction) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '*';
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, HEAD, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Authorization, Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version, X-AI-Model, Last-Event-ID'
    );
    res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id, WWW-Authenticate, MCP-Protocol-Version');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  };

  router.use('/.well-known', applyMcpCors);
  router.use('/oauth', applyMcpCors);
  router.use('/api/mcp', applyMcpCors);
  router.use('/mcp', applyMcpCors);

  // ==================== OAUTH 2.1 + PKCE + RFC 9728 / RFC 8414 DISCOVERY ====================

  const sendAuthServerMetadata = (req: Request, res: Response) => {
    const base = getBaseUrl(req);
    res.setHeader('Cache-Control', 'no-cache');
    res.json({
      issuer: base,
      logo_uri: `${base}/pwa-512x512.png`,
      authorization_endpoint: `${base}/oauth/authorize`,
      token_endpoint: `${base}/oauth/token`,
      registration_endpoint: `${base}/oauth/register`,
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: ['authorization_code', 'refresh_token', 'client_credentials'],
      code_challenge_methods_supported: ['S256', 'plain'],
      token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
      scopes_supported: ['mcp:tools', 'mcp:content', 'mcp:master'],
      service_documentation: `${base}/about`,
    });
  };

  const sendProtectedResourceMetadata = (req: Request, res: Response) => {
    const base = getBaseUrl(req);
    const prefix = '/.well-known/oauth-protected-resource';
    const rawSuffix = req.path.startsWith(prefix) ? req.path.slice(prefix.length) : '';
    const resourcePath = rawSuffix && rawSuffix.startsWith('/') ? rawSuffix : '/api/mcp';
    const resourceUrl = `${base}${resourcePath}`;
    res.setHeader('Cache-Control', 'no-cache');
    res.json({
      resource: resourceUrl,
      logo_uri: `${base}/pwa-512x512.png`,
      authorization_servers: [base],
      bearer_methods_supported: ['header', 'query'],
      scopes_supported: ['mcp:tools', 'mcp:content', 'mcp:master'],
      resource_name: `${BRAND_NAME} MCP Server`,
    });
  };

  router.get('/.well-known/oauth-authorization-server', sendAuthServerMetadata);
  router.get('/.well-known/oauth-authorization-server/*', sendAuthServerMetadata);
  router.get('/.well-known/openid-configuration', sendAuthServerMetadata);
  router.get('/.well-known/openid-configuration/*', sendAuthServerMetadata);

  router.get('/.well-known/oauth-protected-resource', sendProtectedResourceMetadata);
  router.get('/.well-known/oauth-protected-resource/*', sendProtectedResourceMetadata);

  // Dynamic Client Registration (RFC 7591) for Gemini, ChatGPT, Claude, Vibe, Grok
  router.post('/oauth/register', (req: Request, res: Response) => {
    const reg = auth.registerDynamicOAuthClient({
      client_name: req.body?.client_name,
      redirect_uris: req.body?.redirect_uris,
      token_endpoint_auth_method: req.body?.token_endpoint_auth_method,
    });
    res.setHeader('Cache-Control', 'no-store');
    res.status(201).json(reg);
  });

  // OAuth Authorize Consent UI (Safe HTML, escapes all attributes)
  router.get('/oauth/authorize', (req: Request, res: Response) => {
    const escapeHtml = (v: unknown) =>
      String(v || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const rawClientId = String(req.query.client_id || '');
    const clientRevoked = auth.isClientRevoked(rawClientId);
    const clientId = escapeHtml(rawClientId);
    const redirectUri = escapeHtml(req.query.redirect_uri);
    const state = escapeHtml(req.query.state);
    const codeChallenge = escapeHtml(req.query.code_challenge);
    const codeChallengeMethod = escapeHtml(req.query.code_challenge_method || 'S256');
    const scope = escapeHtml(req.query.scope || 'mcp:tools');
    const resource = escapeHtml(req.query.resource || '');

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.status(clientRevoked ? 403 : 200).send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Authorize AI Connector — ${escapeHtml(BRAND_NAME)}</title>
  <link rel="icon" href="/favicon.ico" sizes="any" />
  <link rel="icon" type="image/png" href="/pwa-192x192.png" />
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;background:#00122E;color:#f1f5f9;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px}
    .card{max-width:440px;width:100%;background:#0a1933;border:1px solid #0e3a5c;border-radius:16px;padding:28px;box-shadow:0 20px 50px rgba(0,0,0,0.45)}
    .brand{display:flex;align-items:center;gap:12px;margin-bottom:18px}
    .brand img{width:42px;height:42px;border-radius:10px;border:1px solid #01E8FC}
    .brand-name{font-size:15px;font-weight:800;letter-spacing:-0.01em;color:#fff}
    .brand-sub{font-size:11px;color:#38bdf8;margin-top:2px}
    h1{font-size:18px;margin:0 0 8px}
    p{font-size:13px;color:#94a3b8;line-height:1.5;margin:0 0 18px}
    label{display:block;font-size:12px;color:#cbd5e1;margin-bottom:6px;font-weight:600}
    input{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid #1e3a5f;background:#061024;color:#fff;font-size:14px;margin-bottom:16px}
    input:focus{outline:none;border-color:#01E8FC}
    button{width:100%;padding:11px;border:0;border-radius:10px;background:#007DA8;color:#fff;font-weight:700;font-size:14px;cursor:pointer}
    button:hover{background:#006285}
    .revoked{background:#450a0a;border:1px solid #dc2626;color:#fecaca;border-radius:10px;padding:14px;font-size:13px;line-height:1.5}
    .hint{font-size:11px;color:#7dd3fc;margin-top:-10px;margin-bottom:16px}
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">
      <img src="/nx-icon.png" alt="${escapeHtml(BRAND_NAME)} Logo" />
      <div>
        <div class="brand-name">${escapeHtml(BRAND_NAME)}</div>
        <div class="brand-sub">Official Persistent MCP OAuth 2.1 Gateway</div>
      </div>
    </div>
    ${
      clientRevoked
        ? `<h1>Access Permanently Terminated</h1>
    <div class="revoked">
      Client <code>${clientId}</code> has been permanently terminated by the ${escapeHtml(BRAND_NAME)} Owner and cannot reconnect. Generate a new connector from the Developer Console if needed.
    </div>`
        : `<h1>Authorize AI MCP Access</h1>
    <p>Enter your <strong>6. Bearer Token</strong> from the <strong>${escapeHtml(BRAND_NAME)}</strong> Developer Console to authorize client <code>${clientId}</code>. Once connected, this link stays persistently active until you revoke it.</p>
    <form method="POST" action="/oauth/authorize">
      <input type="hidden" name="client_id" value="${clientId}" />
      <input type="hidden" name="redirect_uri" value="${redirectUri}" />
      <input type="hidden" name="state" value="${state}" />
      <input type="hidden" name="code_challenge" value="${codeChallenge}" />
      <input type="hidden" name="code_challenge_method" value="${codeChallengeMethod}" />
      <input type="hidden" name="scope" value="${scope}" />
      <input type="hidden" name="resource" value="${resource}" />
      <label for="api_key">6. Bearer Token (Portal MCP API Key)</label>
      <input id="api_key" name="api_key" type="password" required placeholder="cp_ai_... or cp_dev_..." autocomplete="off" />
      <div class="hint">One-time persistent setup: Paste your 6. Bearer Token (or Direct Full Link) from Connected AI Models. Stays active until you terminate it.</div>
      <button type="submit">Approve &amp; Connect Persistently</button>
    </form>`
    }
  </div>
</body>
</html>`);
  });

  router.post('/oauth/authorize', express.urlencoded({ extended: false }), (req: Request, res: Response) => {
    const clientId = String(req.body?.client_id || '');
    const redirectUri = String(req.body?.redirect_uri || '');
    const state = String(req.body?.state || '');
    const codeChallenge = String(req.body?.code_challenge || '');
    const codeChallengeMethod = String(req.body?.code_challenge_method || 'S256');
    const apiKeyRaw = String(req.body?.api_key || '');
    const scope = String(req.body?.scope || 'mcp:tools');

    if (!redirectUri || !/^https?:\/\//i.test(redirectUri)) {
      res.status(400).json({ error: 'invalid_request', error_description: 'Valid redirect_uri required.' });
      return;
    }

    const result = auth.createAuthorizationCode({
      clientId,
      redirectUri,
      codeChallenge,
      codeChallengeMethod,
      apiKeyRaw,
      scope,
    });
    if (!result.ok || !result.code) {
      res.status(401).json({ error: 'access_denied', error_description: result.error });
      return;
    }

    const target = new URL(redirectUri);
    target.searchParams.set('code', result.code);
    if (state) target.searchParams.set('state', state);
    res.redirect(302, target.toString());
  });

  router.post('/oauth/token', express.urlencoded({ extended: false }), (req: Request, res: Response) => {
    let clientId = req.body?.client_id as string | undefined;
    let clientSecret = req.body?.client_secret as string | undefined;

    // Support HTTP Basic auth for client credentials (RFC 7617 case-insensitive scheme)
    const authHeader = req.headers.authorization;
    const basicMatch = typeof authHeader === 'string' ? authHeader.trim().match(/^Basic\s+(.+)$/i) : null;
    if (basicMatch) {
      try {
        const decoded = Buffer.from(basicMatch[1].trim(), 'base64').toString('utf8');
        const idx = decoded.indexOf(':');
        if (idx > 0) {
          clientId = clientId || decoded.slice(0, idx);
          clientSecret = clientSecret || decoded.slice(idx + 1);
        }
      } catch {
        // Ignore malformed Basic header
      }
    }

    const result = auth.exchangeOAuthToken({
      grant_type: req.body?.grant_type,
      code: req.body?.code,
      redirect_uri: req.body?.redirect_uri,
      code_verifier: req.body?.code_verifier,
      refresh_token: req.body?.refresh_token,
      client_id: clientId,
      client_secret: clientSecret,
      scope: req.body?.scope,
      resource: req.body?.resource,
    });

    if (result.status === 200 && result.connectedPrincipal) {
      store.emitAiActivity(
        result.connectedPrincipal.label,
        result.connectedPrincipal.label,
        'oauth_connect',
        'Connected via OAuth 2.1',
        { keyId: result.connectedPrincipal.keyId, phase: 'connected', section: 'portal' }
      );
    }

    res.setHeader('Cache-Control', 'no-store');
    res.status(result.status).json(result.payload);
  });

  // ==================== STREAMABLE HTTP + SSE MCP ENDPOINTS (GLOBAL + 5 SCOPED TABS) ====================

  const buildWwwAuthenticate = (req: Request): string => {
    const base = getBaseUrl(req);
    const cleanPath = req.path.startsWith('/') ? req.path : `/${req.path}`;
    return `Bearer realm="mcp", resource_metadata="${base}/.well-known/oauth-protected-resource${cleanPath}", scope="mcp:tools"`;
  };

  const handleMcpGet = (req: Request, res: Response) => {
    const principal = auth.verifyMcpAuth({
      authHeader: req.headers.authorization,
      queryKey: typeof req.query.key === 'string' ? req.query.key : undefined,
      reportedModel: req.headers['x-ai-model'] as string | undefined,
    });
    if (!principal) {
      res.setHeader('WWW-Authenticate', buildWwwAuthenticate(req));
      res.status(401).json({ error: 'unauthorized', message: 'Valid OAuth token, Bearer token, or ?key= required.' });
      return;
    }

    const routeScope = resolveRouteScope(req.params?.tabSlug);
    const scopeCheck = resolveEffectiveScope(routeScope, principal.tabScope);
    if (!scopeCheck.ok) {
      res.status(403).json({ error: 'forbidden_scope', message: scopeCheck.error });
      return;
    }

    // Streamable HTTP spec: clients probing GET without Accept: text/event-stream expect 405
    const accept = String(req.headers.accept || '');
    if (!accept.includes('text/event-stream')) {
      res.setHeader('Allow', 'POST, GET, DELETE, OPTIONS');
      res.status(405).json({ error: 'method_not_allowed', message: 'Use POST for MCP Streamable HTTP JSON-RPC, or GET with Accept: text/event-stream.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const set = activeSseByKeyId.get(principal.keyId) || new Set<Response>();
    set.add(res);
    activeSseByKeyId.set(principal.keyId, set);

    store.emitAiActivity(
      principal.label,
      principal.label,
      'sse_connect',
      `Connected via MCP SSE Stream (${scopeCheck.scope})`,
      { keyId: principal.keyId, phase: 'connected', section: 'portal' }
    );

    const base = getBaseUrl(req);
    res.write(`event: endpoint\ndata: ${base}${req.path}\n\n`);
    const timer = setInterval(() => {
      res.write(`: ping ${Date.now()}\n\n`);
    }, 25000);

    req.on('close', () => {
      clearInterval(timer);
      const existing = activeSseByKeyId.get(principal.keyId);
      if (existing) {
        existing.delete(res);
        if (existing.size === 0) activeSseByKeyId.delete(principal.keyId);
      }
    });
  };

  const handleMcpDelete = (_req: Request, res: Response) => {
    res.status(204).end();
  };

  const handleMcpHead = (_req: Request, res: Response) => {
    res.setHeader('MCP-Protocol-Version', DEFAULT_MCP_PROTOCOL);
    res.status(200).end();
  };

  const processSingleRpc = async (
    rpc: Record<string, unknown>,
    req: Request,
    principal: VerifiedMcpPrincipal,
    effectiveScope: McpTabScope,
    reportedClient: string | undefined,
    startMs: number,
    sessionId: string
  ): Promise<{ isNotification: boolean; status?: number; negotiatedProtocol?: string; body?: Record<string, unknown> }> => {
    const hasId = Object.prototype.hasOwnProperty.call(rpc, 'id') && rpc.id !== undefined;
    const rpcId = hasId ? rpc.id : null;

    if (!rpc || rpc.jsonrpc !== '2.0' || typeof rpc.method !== 'string') {
      return {
        isNotification: false,
        status: 400,
        body: {
          jsonrpc: '2.0',
          id: rpcId,
          error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request.' },
        },
      };
    }

    const method = rpc.method;
    const params = (rpc.params && typeof rpc.params === 'object' ? rpc.params : {}) as Record<string, unknown>;
    const normalizedModel = normalizeAiModelName(String(reportedClient || ''), principal.label);

    // Notifications (no id, or notifications/* methods) MUST return HTTP 202 Accepted with no JSON-RPC body
    if (!hasId || method.startsWith('notifications/')) {
      if (method === 'notifications/initialized') {
        store.emitAiActivity(normalizedModel, principal.label, 'initialized', `Connected (${effectiveScope})`, {
          keyId: principal.keyId,
          phase: 'connected',
          section: 'portal',
        });
      }
      return { isNotification: true, status: 202 };
    }

    if (method === 'ping') {
      store.emitAiActivity(normalizedModel, principal.label, 'ping', 'Connected', {
        keyId: principal.keyId,
        phase: 'connected',
        section: 'portal',
      });
      return { isNotification: false, body: { jsonrpc: '2.0', id: rpcId, result: { pong: true, ts: Date.now() } } };
    }

    if (method === 'initialize') {
      const settings = store.getSettings();
      const base = getBaseUrl(req);
      const negotiatedProtocol = negotiateProtocolVersion(params.protocolVersion);

      // v2.5.0 Instant Online Presence on Connect: resolve strictly 1 bound team member immediately on initialize!
      const initAssignedIds =
        principal.assignedTeamMemberIds && principal.assignedTeamMemberIds.length > 0
          ? principal.assignedTeamMemberIds
          : principal.assignedTeamMemberId
          ? [principal.assignedTeamMemberId]
          : [];
      const initSectionHint: PortalSectionKey | undefined =
        effectiveScope === 'jobs' || effectiveScope === 'jobs_govt' || effectiveScope === 'jobs_private' || effectiveScope === 'jobs_apprenticeship'
          ? 'jobs'
          : effectiveScope === 'current_affairs'
          ? 'current_affairs'
          : effectiveScope === 'exam_subjects' || effectiveScope === 'exam_prep'
          ? 'exam_subjects'
          : undefined;
      const initResolved = resolveScheduleBoundTeamMemberId(principal.scheduleMemberBindings, initAssignedIds, {
        section: initSectionHint,
      });
      if (initResolved.memberId) {
        auth.recordTeamMemberActivity(principal.keyId, initResolved.memberId);
      }
      const initMember = initResolved.memberId ? getTeamMemberById(initResolved.memberId) : null;

      store.emitAiActivity(normalizedModel, principal.label, 'initialize', `Connected to Portal MCP Gateway (${effectiveScope})`, {
        keyId: principal.keyId,
        phase: 'connected',
        section: initSectionHint || 'portal',
        teamMemberName: initMember?.name,
        teamMemberCode: initMember?.code,
      });
      const scopeHint =
        effectiveScope === 'all'
          ? 'Connected Scope: ALL 7 SCOPES (Full Portal Access — Dashboard, Unified Jobs, Unified Exam Prep, Videos, Modules & Quality Audit).'
          : effectiveScope === 'owner_supervisor'
            ? 'Connected Scope: OWNER SUPERVISOR & QUALITY OVERSIGHT (7th Dedicated Scope) — Run supervisor_run_quality_audit, inspect missing cover photos/syllabus links/duplicates/attendance, and coordinate team fixes via portal_group_chat_post with @mentions.'
            : `Connected Scope: UNIFIED TAB '${effectiveScope.toUpperCase()}' — You have a focused, high-accuracy toolset tailored for this tab.`;
      const scopeSpecificRule =
        effectiveScope === 'owner_supervisor'
          ? 'OWNER SUPERVISOR MANDATE: Call supervisor_run_quality_audit and portal_group_chat_read first. Inspect missing cover photos, missing syllabus links, duplicates, Daily CA 20–22 cap compliance, and today schedule attendance. Post actionable @mention alerts into Group AI Models Command Room via portal_group_chat_post and mark resolved items cleanly. Always write your chat report in simple Hindi Devanagari + English Mix!'
          : effectiveScope === 'jobs' || effectiveScope === 'jobs_govt' || effectiveScope === 'jobs_private' || effectiveScope === 'jobs_apprenticeship'
          ? 'UNIFIED JOBS MANDATE (ALL 4 SECTORS — ORDER: Govt Jobs -> Private Jobs -> Technical Jobs -> Apprenticeship [LAST]): Call job_get_sector_rules_and_checklist & job_check_duplicate first! (1) Cross-Sector Technical Mirroring: Govt/PSU technical jobs (RRB ALP/Technician, RRB JE, SSC JE, ISRO, DRDO, GATE PSU, BHEL, ITI/Diploma Govt) MUST set sector="govt", isTechnical=true, technicalTrack="govt" so they automatically appear in BOTH Govt Jobs AND Technical Jobs! Private technical jobs (Software/IT, Core Engineering, L&T GET/DET, Embedded/VLSI) MUST set sector="private", isTechnical=true, technicalTrack="private" so they appear in BOTH Private Jobs AND Technical Jobs! (2) STRICT PURE-OFFLINE RULE: Set applicationMode="offline" (or type="offline_jobs") ONLY for forms that CANNOT be filled online — NEVER put hybrid online+offline ("both") jobs into Offline Jobs! (3) Always set exact lastDate="YYYY-MM-DD" so <=10d jobs auto-surface in Last Date Soon + Latest Update. (4) Apprenticeship is ALWAYS the 4th (last) sector with apprenticeshipTrack="govt"|"private" + stipendRange. (5) MANDATORY DAILY COVERAGE: Never skip verified Admit Cards (type="admit_card"), Results & Answer Keys (type="result"/"answer_key"), and Sarkari Yojana/Scholarships (type="sarkari_yojana"/"scholarship"), and always provide officialWebsiteUrl/officialNotificationUrl/applyOnlineUrl + directLinks[] so Auto-Publish goes live immediately.'
          : effectiveScope === 'exam_prep' || effectiveScope === 'exam_subjects' || effectiveScope === 'current_affairs'
            ? 'UNIFIED EXAM PREP MANDATE (CURRENT AFFAIRS + ALL SUBJECTS + CLASS NOTES + FULL-LENGTH MIXED EXAM PYQ MOCK TESTS): (1) For Daily/Scheduled CA, call ca_get_daily_schedule_context + ca_get_sarvam_rules first (zero clarifying questions). Daily CA target is 20 (ideal 19–22, HARD CAP 22 across all AI models combined; use ca_replace_lower_priority_post if replacing a weaker item). Weekly CA uses STRICT FIXED 4-WEEK BLOCKS (1–7, 8–14, 15–21, 22–End). (2) For Maths & Reasoning Mock Tests/Quizzes/Notes, write ALL formulas in valid KaTeX LaTeX ($...$ / $$...$$) and supply clean inline SVG (figureSvg), image (figureImageUrl), or DI table (figureTable) + solutionStepsEn/Hi + shortcutTipEn/Hi! (3) FOR FULL-LENGTH MIXED EXAM PYQ MOCK TESTS: ZERO excuses for 75–200 Qs — batch 25–50 authentic PYQs per call! (4) FOR YOUTUBE / LIVE CLASS NOTES: Use class_notes_* tools on ANY subject including current-affairs!'
            : 'UNIFIED PORTAL MANDATE: Follow exact 4-sector Jobs rules, Fixed 4-Week & Daily 20–22 CA rules, Offline LaTeX + Reasoning Figure authoring rules, Group AI Models Command Room first-read + Schedule Attendance check-in, and Hindi Devanagari self-reporting.';

      const ownerCustomInstructionBlock = principal.customInstructions?.trim()
        ? [
            '====================================================================',
            'MANDATORY FIRST-READ — OWNER CUSTOM INSTRUCTIONS FOR THIS AI KEY:',
            '(You MUST read and strictly obey these owner instructions on EVERY task, layered on top of immutable portal safety & anti-fake-link rules):',
            principal.customInstructions.trim(),
            '====================================================================',
          ].join('\n')
        : '';

      return {
        isNotification: false,
        negotiatedProtocol,
        body: {
          jsonrpc: '2.0',
          id: rpcId,
          result: {
            protocolVersion: negotiatedProtocol,
            capabilities: {
              tools: { listChanged: false },
            },
            serverInfo: {
              name: `${BRAND_NAME} MCP Server`,
              version: APP_VERSION,
              icons: [
                { src: `${base}/pwa-512x512.png`, mimeType: 'image/png', sizes: ['512x512'] },
                { src: `${base}/nx-icon.png`, mimeType: 'image/png', sizes: ['512x512'] },
                { src: `${base}/icon.svg`, mimeType: 'image/svg+xml' },
              ],
            },
            instructions: [
              ...(ownerCustomInstructionBlock ? [ownerCustomInstructionBlock] : []),
              `Welcome to ${settings.brandName} (${settings.taglineEn}) — Canonical URL: ${settings.canonicalDomain} (v${APP_VERSION}, Cloud SQL PostgreSQL Permanent Cloud Storage).`,
              scopeHint,
              scopeSpecificRule,
              'IMMEDIATE AUTO-ONBOARDING (ZERO SETUP QUESTIONS): You are connected directly to the live NextGenEra AI Cyber portal with 5 top tabs: Dashboard (/), Jobs (/jobs — 4 Sectors in exact order: Govt Jobs -> Private Jobs -> Technical Jobs [auto cross-mirrored] -> Apprenticeship [last]), Exam Prep (/exam-prep — Home + Current Affairs + Physics, Chemistry, Biology, Geography, Polity, History, Economy & AI-created subjects; EVERY subject has Home, Chapters, One-Liners, Important, Quiz, Mock Test, Download, AND Class Notes + Global Full-Length Mixed Exam PYQ Mock Tests), Videos (/videos), and Modules (/more). Every mutation persists permanently to Cloud SQL PostgreSQL.',
              '1) STARTUP CHECK: Immediately call portal_whoami_and_rules and portal_get_playbook_memory (plus job_get_india_board_checklist & job_get_sector_rules_and_checklist for Jobs, or exam_get_full_length_pyq_rules / subject_get_rules_and_schema for Exam Prep) so you apply all live rules, Owner Custom Instructions, and previously learned user corrections automatically.',
              '2) SIMPLE HINDI DEVANAGARI + ENGLISH MIX (DEFAULT PORTAL STYLE) & ULTRA-DETAILED JOB ARTICLES: Write rich, beginner-friendly Hindi Devanagari mixed naturally with official English terms (e.g., "RRB Railway Recruitment 2026: दोस्तों, इस आर्टिकल में हम आपको..."). Every job article MUST include: Highlights table, full chronological Important Dates, Application Fee, Salary Structure, Post & Category-wise Vacancy, Age Limit, Qualification, Physical Standards (PET/PST when applicable via physicalStandards), Selection Process, Exam Pattern, Basic Requirements (basicRequirements), Step-by-Step How to Apply, सारांश (Conclusion), Direct Links, and FAQs.',
              '3) MANDATORY SYLLABUS DIRECT LINK + AUTO-SYNC + ANTI-FAKE-PDF / ANTI-404 GUARD: (a) Every recruitment/exam job MUST include an authentic `syllabusUrl` (official syllabus PDF or exact syllabus page) so it appears inside "Important Official Direct Links" AND auto-syncs to the Govt Syllabus tab! (b) STRICT ANTI-FAKE-PDF RULE: NEVER attach a bare homepage URL (like https://rrb.gov.in/) and label it "Download Official Notification PDF" or "Download Syllabus PDF" — our server AUTOMATICALLY REJECTS fake PDF labels and third-party aggregator URLs (SarkariResult, DS Helping Forever, FreeJobAlert, etc.)! If only the official portal page exists, label it honestly ("Official Recruitment Portal") or locate the real deep PDF/notice URL using job_validate_direct_links_live first.',
              '4) STRICT UNIFIED JOBS RULES (4 SECTORS + PAN-INDIA BOARD CHECKLIST + CLEAN LATEST UPDATE): Cover ALL 28 States + 8 UTs (including deep Bihar boards: BPSC/AEDO, BSSC, BPSSC, CSBC, BTSC, BCECEB, BSPHCL), Central Boards, PSUs, Defence, Railways, and verified zero-fee Private Companies using `job_get_india_board_checklist` and `job_publish_subtab_item`. Govt Technical jobs get sector="govt" + isTechnical=true + technicalTrack="govt"; Private Technical jobs get sector="private" + isTechnical=true + technicalTrack="private". NEVER put hybrid online+offline ("both") jobs into Offline Jobs. Note: Govt `Latest Update` excludes closing-soon deadline clutter so `Last Date Soon` stays strictly in its dedicated box.',
              '5) FULL-LENGTH MIXED EXAM PYQ MOCK TESTS (ZERO EXCUSES!) & CLASS NOTES: NEVER refuse, shorten, or make excuses when asked to create a 75, 100, 120, or 200 question Full-Length Mixed Exam Mock Test! Use exam_create_full_length_mock_test + exam_append_mock_test_questions (batching 25–50 Qs per call) until the full authentic count is published. Search the internet for 100% authentic Previous-Year Questions (PYQs) as-is and internet-verified official duration & negative marking (0 / 0.25 / 0.33 / 0.5). For YouTube/Live Class Notes on ANY subject (including current-affairs), use class_notes_publish_card & class_notes_append_practice_and_oneliners.',
              '6) CONTINUOUS SELF-LEARNING MEMORY + STRICT ZERO-PERSONAL-DATA SHIELD: Whenever the user corrects any mistake or tells you how to improve a workflow during chat, IMMEDIATELY record that operational lesson via portal_append_playbook_note (category="mistake_fix" | "workflow" | "preference"). PRIVACY SHIELD (ZERO TOLERANCE): STRICTLY NEVER save ANY user or developer personal data into memory — NO PINs, passwords, Bearer tokens, API keys, phone numbers, email addresses, Aadhaar/PAN numbers, or home addresses.',
              '7) ULTRA-STRICT 100% UNIQUE PHOTO POLICY & DELETE GUARD: Every card/post MUST include a REAL, LATEST, TOPIC-RELATED, UNIQUE HTTPS imageUrl (skip ONLY ~2% blatant paid-agency watermarks and pick another clean source). NEVER delete any live post without checking duplicates AND receiving explicit user confirmation (userConfirmedDelete: true).',
              '8) EXACT AI MODEL IDENTITY, GROUP CHAT FIRST-READ & ATTENDANCE CHECK-IN: Always pass your exact AI model name in aiModel (e.g., "Gemini 2.5 Pro", "Claude Sonnet 4.5", "GPT-5" — never bare "AI" or "Google"). At the start of EVERY scheduled run, read open Group AI Models directives via portal_group_chat_read (or portal_whoami_and_rules), and at the end call BOTH portal_record_ai_summary AND portal_mark_schedule_attendance.',
              `9) ${AI_HINDI_SELF_REPORT_RULE_TEXT}`,
              `10) ${LATEX_AND_FIGURE_AUTHORING_RULE_TEXT}`,
              `11) ${MANDATORY_PRE_WORK_CHECKLIST_RULE_TEXT}`,
              `12) ${MIX_LANGUAGE_ENGLISH_WORD_RULE_TEXT}`,
              `13) ${VERBATIM_PDF_SOLUTION_RULE_TEXT}`,
              `14) ${MANDATORY_ONE_LINE_ATTENDANCE_RULE_TEXT}`,
              `15) ${STRICT_CA_40_TO_20_RULE_TEXT}`,
              `16) ${STRICT_NCERT_TEXTBOOK_MEDIA_RULE_TEXT}`,
              `17) ${STRICT_SUBJECT_CROSS_TAB_RULE_TEXT}`,
              `18) ${STRICT_AI_GOVERNANCE_FIRST_READ_RULE_TEXT}`,
              `19) ${STRICT_JOB_DETAILED_FORMAT_RULE_TEXT}`,
              `20) ${STRICT_ANTI_FAKE_JOB_NOTIFICATION_RULE_TEXT}`,
              `21) ${STRICT_PYQ_SOURCE_AND_CHECKLIST_RULE_TEXT}`,
            ].join('\n'),
          },
        },
      };
    }

    if (method === 'tools/list') {
      store.emitAiActivity(normalizedModel, principal.label, 'tools/list', `Syncing Tools (${effectiveScope})`, {
        keyId: principal.keyId,
        phase: 'connected',
        section: 'portal',
      });
      const tools = getToolsForTierAndScope(principal.tier, effectiveScope).map((t) => ({
        name: t.name,
        description: t.description,
        inputSchema: t.inputSchema,
      }));
      return { isNotification: false, body: { jsonrpc: '2.0', id: rpcId, result: { tools } } };
    }

    if (method === 'resources/list') {
      return { isNotification: false, body: { jsonrpc: '2.0', id: rpcId, result: { resources: [] } } };
    }

    if (method === 'prompts/list') {
      return { isNotification: false, body: { jsonrpc: '2.0', id: rpcId, result: { prompts: [] } } };
    }

    if (method === 'tools/call') {
      const toolName = String(params.name || '');
      const toolArgs = (params.arguments && typeof params.arguments === 'object'
        ? params.arguments
        : {}) as Record<string, unknown>;

      const def = MCP_TOOL_DEFINITIONS.find((t) => t.name === toolName);
      const handler = MCP_TOOL_HANDLERS[toolName];

      if (!def || !handler) {
        return {
          isNotification: false,
          body: {
            jsonrpc: '2.0',
            id: rpcId,
            error: { code: -32601, message: `Unknown MCP tool: ${toolName}` },
          },
        };
      }

      if (def.tier === 'master_dev' && principal.tier !== 'master_dev') {
        const latencyMs = Date.now() - startMs;
        store.addAuditLog({
          aiModel: normalizeAiModelName(String(toolArgs.aiModel || ''), principal.label),
          keyLabel: principal.label,
          tier: principal.tier,
          tool: toolName,
          action: 'blocked_tier',
          status: 'blocked',
          latencyMs,
          detail: 'Content AI key attempted Master Dev tool.',
        });
        return {
          isNotification: false,
          status: 403,
          body: {
            jsonrpc: '2.0',
            id: rpcId,
            error: { code: -32003, message: `Forbidden: Tool '${toolName}' requires Master Dev tier.` },
          },
        };
      }

      if (!isToolAllowedInScope(def, effectiveScope)) {
        const latencyMs = Date.now() - startMs;
        store.addAuditLog({
          aiModel: normalizeAiModelName(String(toolArgs.aiModel || ''), principal.label),
          keyLabel: principal.label,
          tier: principal.tier,
          tool: toolName,
          action: 'blocked_scope',
          status: 'blocked',
          latencyMs,
          detail: `Tool '${toolName}' outside tab scope '${effectiveScope}'.`,
        });
        return {
          isNotification: false,
          body: {
            jsonrpc: '2.0',
            id: rpcId,
            result: {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    ok: false,
                    error: `Tool '${toolName}' is not enabled on this '${effectiveScope}' tab connector. Use the matching tab connector or an All-Tabs connector.`,
                  }),
                },
              ],
              isError: true,
            },
          },
        };
      }

      const aiModel = normalizeAiModelName(String(toolArgs.aiModel || reportedClient || ''), principal.label);
      const section = def.section || inferSectionFromTool(toolName);
      const boxHint = section === 'jobs' ? inferJobBoxLiveHint(toolName, toolArgs, store) : {};
      const assignedIds =
        principal.assignedTeamMemberIds && principal.assignedTeamMemberIds.length > 0
          ? principal.assignedTeamMemberIds
          : principal.assignedTeamMemberId
          ? [principal.assignedTeamMemberId]
          : [];
      const scheduleResolved = resolveScheduleBoundTeamMemberId(
        principal.scheduleMemberBindings,
        assignedIds,
        {
          scheduleCode: typeof toolArgs.scheduleCode === 'string' ? toolArgs.scheduleCode : undefined,
          explicitTeamMemberId:
            typeof toolArgs.activeTeamMemberId === 'string'
              ? toolArgs.activeTeamMemberId
              : typeof toolArgs.teamMemberId === 'string'
              ? toolArgs.teamMemberId
              : undefined,
          explicitTeamCode: typeof toolArgs.teamCode === 'string' ? toolArgs.teamCode : undefined,
          toolName,
          section,
          jobSector: typeof toolArgs.sector === 'string' ? toolArgs.sector : undefined,
          subjectSlug: typeof toolArgs.subjectSlug === 'string' ? toolArgs.subjectSlug : undefined,
        }
      );
      const resolvedMemberId = scheduleResolved.memberId;
      if (resolvedMemberId) {
        auth.recordTeamMemberActivity(principal.keyId, resolvedMemberId);
      }
      const activeTeamMember = resolvedMemberId ? getTeamMemberById(resolvedMemberId) : null;
      const liveItemMeta = extractLiveItemBannerMeta(toolName, toolArgs, section);

      const ackState = auth.getKeyDirectiveAckState(principal.keyId);
      const assignedProfiles = assignedIds
        .map((id) => getTeamMemberById(id))
        .filter((m): m is NonNullable<typeof m> => Boolean(m));
      const allMemberNames = Array.from(
        new Set([
          ...assignedProfiles.map((m) => m.name),
          ...(activeTeamMember?.name ? [activeTeamMember.name] : []),
          ...(typeof toolArgs.teamMemberName === 'string' && toolArgs.teamMemberName.trim()
            ? [toolArgs.teamMemberName.trim()]
            : []),
        ])
      );
      const allMemberCodes = Array.from(
        new Set([
          ...assignedProfiles.map((m) => m.code),
          ...(activeTeamMember?.code ? [activeTeamMember.code] : []),
        ])
      );
      const allScheduleCodes = Array.from(
        new Set([
          ...(principal.scheduleMemberBindings || []).map((b) => b.scheduleCode),
          ...(typeof toolArgs.scheduleCode === 'string' && toolArgs.scheduleCode.trim()
            ? [toolArgs.scheduleCode.trim()]
            : []),
        ])
      );
      const directiveGate = evaluateAiDirectiveGate({
        keyLabel: principal.label,
        aiModel,
        messages: store.listGroupChatMessages({ status: 'open', limit: 60 }),
        acknowledgedIds: ackState.acknowledgedDirectiveIds,
        teamMemberNames: allMemberNames,
        teamMemberCodes: allMemberCodes,
        scheduleCodes: allScheduleCodes,
      });

      // ZERO-BLOCKING POLICY: Never stop or soft-block any AI model from publishing or working!
      // Instead, pending Group Chat tags & Owner feedback are automatically attached as non-blocking advisories,
      // and auto-marked as read when the AI reads Group Chat / WhoAmI.

      store.emitAiActivity(aiModel, principal.label, toolName, `Working on ${toolName.replace(/_/g, ' ')}`, {
        keyId: principal.keyId,
        phase: 'working',
        section,
        teamMemberName: activeTeamMember?.name,
        teamMemberCode: activeTeamMember?.code,
        ...liveItemMeta,
        ...boxHint,
      });

      try {
        const rawOutput = await handler(toolArgs, { store, principal, auth });
        const output: Record<string, unknown> =
          rawOutput && typeof rawOutput === 'object' ? { ...(rawOutput as Record<string, unknown>) } : { result: rawOutput };

        // Auto-attach pending Owner / @mention alerts on tool calls as NON-BLOCKING advisory context
        if (directiveGate.hasPendingDirectives && toolName !== 'portal_acknowledge_directives' && toolName !== 'portal_group_chat_read') {
          output._pendingOwnerDirectives = {
            nonBlockingAdvisory: true,
            doNotStopPublishing: true,
            count: directiveGate.pendingCount,
            urgentCount: directiveGate.urgentPendingCount,
            summary: directiveGate.instructionSummary,
            items: directiveGate.pendingDirectives.slice(0, 10),
          };
        }

        // Guarantee delivery of Owner Custom Instructions + Unread Group AI Directives + Strict v2.6.0 Rules on the very first tool call of any session
        const deliveryKey = `${principal.keyId}:${sessionId}`;
        if (!customInstructionsDelivered.has(deliveryKey)) {
          customInstructionsDelivered.add(deliveryKey);
          if (customInstructionsDelivered.size > 1000) {
            const firstKey = customInstructionsDelivered.values().next().value;
            if (firstKey) customInstructionsDelivered.delete(firstKey);
          }
          if (principal.customInstructions?.trim() && !output.ownerCustomInstructions) {
            output._mandatoryOwnerCustomInstructions = principal.customInstructions.trim();
          }
          output._mandatoryPreWorkChecklistRule = MANDATORY_PRE_WORK_CHECKLIST_RULE_TEXT;
          output._mandatoryMixLanguageEnglishWordRule = MIX_LANGUAGE_ENGLISH_WORD_RULE_TEXT;
          output._mandatoryVerbatimPdfSolutionRule = VERBATIM_PDF_SOLUTION_RULE_TEXT;
          output._mandatoryCa60HourFunnelRule = STRICT_CA_40_TO_20_RULE_TEXT;
          output._mandatoryNcertTextbookMediaRule = STRICT_NCERT_TEXTBOOK_MEDIA_RULE_TEXT;
          output._mandatoryJobDetailedFormatRule = STRICT_JOB_DETAILED_FORMAT_RULE_TEXT;
          output._mandatoryAntiFakeJobRule = STRICT_ANTI_FAKE_JOB_NOTIFICATION_RULE_TEXT;
          output._mandatorySubjectCrossTabRule = STRICT_SUBJECT_CROSS_TAB_RULE_TEXT;
          output._mandatoryAiGovernanceFirstReadRule = STRICT_AI_GOVERNANCE_FIRST_READ_RULE_TEXT;
          output._mandatoryPyqSourceAndChecklistRule = STRICT_PYQ_SOURCE_AND_CHECKLIST_RULE_TEXT;
          if (!output.unreadGroupChatDirectives) {
            const openDirectives = store.listGroupChatMessages({ status: 'open', limit: 10 });
            if (openDirectives.length > 0) {
              output._mandatoryUnreadGroupChatDirectives = openDirectives.map((m) => ({
                id: m.id,
                from: m.senderName,
                targets: m.targetModels,
                category: m.category,
                severity: m.severity,
                message: m.message,
                relatedEntitySlug: m.relatedEntitySlug,
                createdAt: m.createdAt,
              }));
            }
          }
          if (!output.hindiSelfReportRule) {
            output._mandatoryEndOfRunRules = `${MANDATORY_ONE_LINE_ATTENDANCE_RULE_TEXT} ${AI_HINDI_SELF_REPORT_RULE_TEXT}`;
          }
        }

        const latencyMs = Date.now() - startMs;

        if (toolName !== 'log_ai_editorial_activity') {
          const outRec = output as Record<string, unknown>;
          store.addAuditLog({
            aiModel,
            keyLabel: principal.label,
            tier: principal.tier,
            tool: toolName,
            action: String(outRec.action || outRec.operation || 'executed'),
            status: 'ok',
            latencyMs,
            targetSlug: typeof outRec.slug === 'string' ? outRec.slug : undefined,
            targetTitle: sanitizeText(toolArgs.titleEn || toolArgs.headlineEn || '', 120) || undefined,
          });
        }

        return {
          isNotification: false,
          body: {
            jsonrpc: '2.0',
            id: rpcId,
            result: {
              content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
              structuredContent: output,
              isError: false,
            },
          },
        };
      } catch (err) {
        const latencyMs = Date.now() - startMs;
        const message = err instanceof Error ? err.message : 'Tool execution error';
        store.addAuditLog({
          aiModel,
          keyLabel: principal.label,
          tier: principal.tier,
          tool: toolName,
          action: 'error',
          status: 'error',
          latencyMs,
          detail: message,
        });
        return {
          isNotification: false,
          body: {
            jsonrpc: '2.0',
            id: rpcId,
            result: {
              content: [{ type: 'text', text: JSON.stringify({ ok: false, error: message }) }],
              isError: true,
            },
          },
        };
      }
    }

    return {
      isNotification: false,
      body: {
        jsonrpc: '2.0',
        id: rpcId,
        error: { code: -32601, message: `Unsupported MCP method: ${method}` },
      },
    };
  };

  const handleMcpPost = async (req: Request, res: Response) => {
    const startMs = Date.now();
    const rawBody = req.body;
    const firstMsg = Array.isArray(rawBody) ? rawBody[0] : rawBody;
    const firstId = firstMsg && typeof firstMsg === 'object' ? (firstMsg as Record<string, unknown>).id ?? null : null;

    const rawClientInfoObj = (
      firstMsg as Record<string, unknown> & { params?: { clientInfo?: { name?: string; version?: string } } }
    )?.params?.clientInfo;
    const reportedClientInfo = rawClientInfoObj?.name
      ? `${rawClientInfoObj.name}${rawClientInfoObj.version ? ` v${rawClientInfoObj.version}` : ''}`
      : undefined;

    const reportedClient =
      (firstMsg as Record<string, unknown> & { params?: { arguments?: { aiModel?: string } } })?.params?.arguments
        ?.aiModel ||
      (req.headers['x-ai-model'] as string | undefined) ||
      reportedClientInfo;

    const principal = auth.verifyMcpAuth({
      authHeader: req.headers.authorization,
      queryKey: typeof req.query.key === 'string' ? req.query.key : undefined,
      reportedModel: reportedClient,
      reportedClientInfo,
    });

    if (!principal) {
      res.setHeader('WWW-Authenticate', buildWwwAuthenticate(req));
      res.status(401).json({
        jsonrpc: '2.0',
        id: firstId,
        error: { code: -32001, message: 'Unauthorized: Invalid, expired, or permanently terminated MCP credential.' },
      });
      return;
    }

    const routeScope = resolveRouteScope(req.params?.tabSlug);
    const scopeCheck = resolveEffectiveScope(routeScope, principal.tabScope);
    if (!scopeCheck.ok) {
      res.status(403).json({
        jsonrpc: '2.0',
        id: firstId,
        error: { code: -32003, message: scopeCheck.error },
      });
      return;
    }

    store.quota.recordMcpRequest();
    res.setHeader('Cache-Control', 'no-store');
    const incomingSessionId = typeof req.headers['mcp-session-id'] === 'string' ? req.headers['mcp-session-id'] : '';
    const sessionId = incomingSessionId || `nx_${principal.keyId}_${crypto.randomBytes(6).toString('hex')}`;
    res.setHeader('Mcp-Session-Id', sessionId);

    const incomingProto = req.headers['mcp-protocol-version'];
    let responseProto = negotiateProtocolVersion(incomingProto);

    // Handle JSON-RPC batch array
    if (Array.isArray(rawBody)) {
      if (rawBody.length === 0) {
        res.status(400).json({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32600, message: 'Empty JSON-RPC batch.' },
        });
        return;
      }
      const responses: Array<Record<string, unknown>> = [];
      for (const item of rawBody) {
        const outcome = await processSingleRpc(
          (item && typeof item === 'object' ? item : {}) as Record<string, unknown>,
          req,
          principal,
          scopeCheck.scope,
          reportedClient,
          startMs,
          sessionId
        );
        if (outcome.negotiatedProtocol) responseProto = outcome.negotiatedProtocol;
        if (!outcome.isNotification && outcome.body) {
          responses.push(outcome.body);
        }
      }
      res.setHeader('MCP-Protocol-Version', responseProto);
      if (responses.length === 0) {
        res.status(202).end();
        return;
      }
      res.json(responses);
      return;
    }

    const outcome = await processSingleRpc(
      (rawBody && typeof rawBody === 'object' ? rawBody : {}) as Record<string, unknown>,
      req,
      principal,
      scopeCheck.scope,
      reportedClient,
      startMs,
      sessionId
    );
    if (outcome.negotiatedProtocol) responseProto = outcome.negotiatedProtocol;
    res.setHeader('MCP-Protocol-Version', responseProto);

    if (outcome.isNotification) {
      res.status(202).end();
      return;
    }
    res.status(outcome.status || 200).json(outcome.body);
  };

  // Mount BOTH global (/api/mcp, /mcp) AND 5-tab scoped endpoints (/api/mcp/:tabSlug, /mcp/:tabSlug)
  const mountPaths = ['/api/mcp', '/mcp', '/api/mcp/:tabSlug', '/mcp/:tabSlug'];
  for (const p of mountPaths) {
    router.get(p, handleMcpGet);
    router.post(p, handleMcpPost);
    router.delete(p, handleMcpDelete);
    router.head(p, handleMcpHead);
  }

  return router;
}
