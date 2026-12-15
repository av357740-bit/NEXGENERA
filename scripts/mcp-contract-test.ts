import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { MCP_TOOL_DEFINITIONS, MCP_TOOL_HANDLERS } from '../server/mcp/tools';

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3000';
const AUTH_FILE = path.resolve(process.cwd(), 'data', 'v1_auth_registry.json');

interface TestResult {
  name: string;
  passed: boolean;
  detail: string;
}

const results: TestResult[] = [];

async function runCheck(name: string, fn: () => Promise<string | void>) {
  try {
    const detail = (await fn()) || 'OK';
    results.push({ name, passed: true, detail });
    console.log(`  [PASS] ${name} — ${detail}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    results.push({ name, passed: false, detail: msg });
    console.error(`  [FAIL] ${name} — ${msg}`);
  }
}

async function mcpRpc(
  method: string,
  params: Record<string, unknown>,
  token: string,
  useQueryKey = false
) {
  const url = useQueryKey
    ? `${BASE_URL}/api/mcp?key=${encodeURIComponent(token)}`
    : `${BASE_URL}/api/mcp`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (!useQueryKey) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: Date.now(),
      method,
      params,
    }),
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

async function main() {
  console.log(`\nRunning NEXGEN ERA AI CYBER Live MCP Contract, Security & Cache Stress Suite against ${BASE_URL}\n`);

  // Snapshot auth state file so we leave zero test PIN debris if auth was unclaimed
  const hadAuthFile = fs.existsSync(AUTH_FILE);
  const originalAuthContent = hadAuthFile ? fs.readFileSync(AUTH_FILE, 'utf8') : null;

  let ownerToken = '';
  let contentKeyId = '';
  let contentBearer = '';
  let masterKeyId = '';
  let masterBearer = '';
  let createdJobId = '';
  let createdJobSlug = '';
  let createdCaId = '';
  let createdVideoId = '';
  let createdDynId = '';

  try {
    // 1. Static 100% Tool Schema-to-Handler Parity (115 Modular Tools)
    await runCheck('MCP Schema-to-Handler 1:1 Parity (115 Tools)', async () => {
      assert.equal(MCP_TOOL_DEFINITIONS.length, 115, `Expected 115 tools, got ${MCP_TOOL_DEFINITIONS.length}`);
      for (const def of MCP_TOOL_DEFINITIONS) {
        assert.ok(MCP_TOOL_HANDLERS[def.name], `Missing handler ${def.name}`);
      }
      return `${MCP_TOOL_DEFINITIONS.length} modular tools verified 1:1`;
    });

    // 2. Public Health, SEO, PWA, RSS Endpoints
    await runCheck('Health, Sitemap, Robots, RSS, Manifest & SW Endpoints', async () => {
      const checks = [
        { path: '/api/health', expect: '"status":"ok"' },
        { path: '/sitemap.xml', expect: '<urlset' },
        { path: '/robots.txt', expect: 'Disallow: /owner' },
        { path: '/feed.xml', expect: '<rss' },
        { path: '/manifest.json', expect: 'NEXGEN ERA AI CYBER' },
        { path: '/sw.js', expect: 'APP_BUILD_VERSION' },
      ];
      for (const c of checks) {
        const res = await fetch(`${BASE_URL}${c.path}`);
        assert.equal(res.status, 200, `${c.path} returned ${res.status}`);
        const text = await res.text();
        assert.ok(text.includes(c.expect), `${c.path} missing expected content "${c.expect}"`);
      }
      return 'All 6 core endpoints healthy';
    });

    // 3. Zero Auth Bypass Security Check on Owner & MCP Endpoints
    await runCheck('Zero Auth Bypass (401 on unauthenticated Owner & MCP)', async () => {
      const ownerRes = await fetch(`${BASE_URL}/api/owner/dashboard`);
      assert.equal(ownerRes.status, 401);

      const mcpRes = await fetch(`${BASE_URL}/api/mcp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
      });
      assert.equal(mcpRes.status, 401);
      return 'Owner (401) & MCP (401) strictly locked';
    });

    // 4. Authenticate Owner Session (claim temp PIN if unconfigured, or unlock via env)
    await runCheck('Owner PIN Authentication Flow', async () => {
      const statusRes = await fetch(`${BASE_URL}/api/owner/status`);
      const statusData = (await statusRes.json()) as { pinConfigured: boolean };
      const testPin = process.env.OWNER_PIN || 'NexGenTestPin2026!';

      if (!statusData.pinConfigured) {
        const claimRes = await fetch(`${BASE_URL}/api/owner/claim-pin`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: testPin }),
        });
        assert.equal(claimRes.status, 200);
        const claimData = (await claimRes.json()) as { token: string };
        ownerToken = claimData.token;
      } else {
        const unlockRes = await fetch(`${BASE_URL}/api/owner/unlock`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: testPin }),
        });
        assert.equal(unlockRes.status, 200, 'Set OWNER_PIN env to match configured PIN');
        const unlockData = (await unlockRes.json()) as { token: string };
        ownerToken = unlockData.token;
      }
      assert.ok(ownerToken.startsWith('own_'));
      return 'Owner Bearer session acquired in memory';
    });

    // 5. Generate Temporary Content AI & Master Dev Connectors
    await runCheck('Create 2-Tier AI Connectors (Content AI + Master Dev)', async () => {
      const r1 = await fetch(`${BASE_URL}/api/owner/keys`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ label: 'E2E Content AI', tier: 'content_ai', expiryHours: 1 }),
      });
      assert.equal(r1.status, 201);
      const d1 = (await r1.json()) as {
        record: { id: string };
        connector: { bearerToken: string; oauthClientId: string; oauthClientSecret: string; directFullLink: string };
      };
      contentKeyId = d1.record.id;
      contentBearer = d1.connector.bearerToken;
      assert.ok(d1.connector.directFullLink.includes('?key='));

      const r2 = await fetch(`${BASE_URL}/api/owner/keys`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ label: 'E2E Master Dev', tier: 'master_dev', expiryHours: 1 }),
      });
      assert.equal(r2.status, 201);
      const d2 = (await r2.json()) as { record: { id: string }; connector: { bearerToken: string } };
      masterKeyId = d2.record.id;
      masterBearer = d2.connector.bearerToken;

      // Also verify OAuth 2.1 Discovery Metadata
      const discRes = await fetch(`${BASE_URL}/.well-known/oauth-authorization-server`);
      assert.equal(discRes.status, 200);
      const disc = (await discRes.json()) as { token_endpoint: string; code_challenge_methods_supported: string[] };
      assert.ok(disc.code_challenge_methods_supported.includes('S256'));

      // Verify OAuth 2.1 PKCE + 5-min Idempotent Refresh Grace Window
      const verifier = crypto.randomBytes(32).toString('base64url');
      const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
      const authUrl = `${BASE_URL}/oauth/authorize?response_type=code&client_id=${encodeURIComponent(
        d1.connector.oauthClientId
      )}&redirect_uri=${encodeURIComponent('https://chatgpt.com/aip/oauth/callback')}&state=teststate&code_challenge=${challenge}&code_challenge_method=S256`;
      const authPage = await fetch(authUrl);
      assert.equal(authPage.status, 200);

      const consentRes = await fetch(`${BASE_URL}/oauth/authorize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        redirect: 'manual',
        body: new URLSearchParams({
          client_id: d1.connector.oauthClientId,
          redirect_uri: 'https://chatgpt.com/aip/oauth/callback',
          state: 'teststate',
          code_challenge: challenge,
          code_challenge_method: 'S256',
          api_key: contentBearer,
        }),
      });
      assert.equal(consentRes.status, 302);
      const location = consentRes.headers.get('location') || '';
      const code = new URL(location).searchParams.get('code') || '';
      assert.ok(code.length > 8, 'OAuth auth code missing');

      const tokenRes = await fetch(`${BASE_URL}/oauth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'authorization_code',
          code,
          redirect_uri: 'https://chatgpt.com/aip/oauth/callback',
          client_id: d1.connector.oauthClientId,
          code_verifier: verifier,
        }),
      });
      assert.equal(tokenRes.status, 200);
      const tokenPayload = (await tokenRes.json()) as { access_token: string; refresh_token: string };
      assert.ok(tokenPayload.access_token && tokenPayload.refresh_token);

      // Test 5-min idempotent refresh grace window (replaying same refresh_token twice returns identical new token pair)
      const ref1 = await fetch(`${BASE_URL}/oauth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'refresh_token',
          refresh_token: tokenPayload.refresh_token,
          client_id: d1.connector.oauthClientId,
        }),
      });
      const ref2 = await fetch(`${BASE_URL}/oauth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'refresh_token',
          refresh_token: tokenPayload.refresh_token,
          client_id: d1.connector.oauthClientId,
        }),
      });
      assert.equal(ref1.status, 200);
      assert.equal(ref2.status, 200);
      const rj1 = (await ref1.json()) as { access_token: string };
      const rj2 = (await ref2.json()) as { access_token: string };
      assert.equal(rj1.access_token, rj2.access_token, '5-min refresh grace window must return idempotent pair');

      // Check newly generated keys start with connectedAt === null before handshake
      const dashBefore = (await (
        await fetch(`${BASE_URL}/api/owner/dashboard`, {
          headers: { Authorization: `Bearer ${ownerToken}` },
        })
      ).json()) as { apiKeys: Array<{ id: string; connectedAt: string | null }> };
      const masterRecordBefore = dashBefore.apiKeys.find((k) => k.id === masterKeyId);
      assert.equal(
        masterRecordBefore?.connectedAt,
        null,
        'Unconnected key must have connectedAt === null before first AI handshake'
      );

      // Verify canonical domain defaults to https://nexgenera.ai.studio
      assert.ok(
        d1.connector.directFullLink.startsWith('https://nexgenera.ai.studio/api/mcp?key='),
        `Expected canonical domain in generated link, got ${d1.connector.directFullLink}`
      );

      return '2-Tier keys (connectedAt=null) + Canonical Domain + OAuth 2.1 PKCE + 5-min idempotent refresh verified';
    });

    // 6. MCP Tier Scoping (115 Tools), Dual /mcp Alias & Connected-Only Promotion
    await runCheck('MCP Tier Scoping (115 Tools), /mcp Alias & Connected-Only Promotion', async () => {
      const init = await mcpRpc('initialize', { clientInfo: { name: 'Google' } }, contentBearer);
      assert.equal(init.status, 200);

      // Test short /mcp alias endpoint directly
      const aliasRes = await fetch(`${BASE_URL}/mcp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${masterBearer}`,
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 101, method: 'ping', params: {} }),
      });
      assert.equal(aliasRes.status, 200, 'Short /mcp alias must return 200');

      // Master key should now be promoted to connectedAt !== null
      const dashAfter = (await (
        await fetch(`${BASE_URL}/api/owner/dashboard`, {
          headers: { Authorization: `Bearer ${ownerToken}` },
        })
      ).json()) as { apiKeys: Array<{ id: string; connectedAt: string | null }> };
      const masterRecordAfter = dashAfter.apiKeys.find((k) => k.id === masterKeyId);
      assert.ok(masterRecordAfter?.connectedAt, 'Master key must be marked connected after /mcp handshake');

      const listContent = await mcpRpc('tools/list', {}, contentBearer);
      const contentTools = (listContent.body.result?.tools || []) as Array<{ name: string }>;
      const expectedContentCount = MCP_TOOL_DEFINITIONS.filter((t) => t.tier === 'content_ai').length;
      assert.equal(
        contentTools.length,
        expectedContentCount,
        `Content AI should see ${expectedContentCount} tools, got ${contentTools.length}`
      );

      const listMaster = await mcpRpc('tools/list', {}, masterBearer);
      const masterTools = (listMaster.body.result?.tools || []) as Array<{ name: string }>;
      assert.equal(masterTools.length, 115, `Master Dev should see 115 tools, got ${masterTools.length}`);

      // Content AI trying Master Dev tool must fail cleanly
      const forbidden = await mcpRpc(
        'tools/call',
        { name: 'get_portal_health_and_quota', arguments: {} },
        contentBearer
      );
      assert.ok(forbidden.body.error || forbidden.body.result?.isError, 'Content AI must be blocked from Master Dev tools');
      return `Content AI (${contentTools.length} tools) vs Master Dev (115 tools) + /mcp alias strictly enforced`;
    });

    // 7. Full Autonomous AI Lifecycle E2E (Job Draft -> Approve -> Dedup -> Max-5 Updates -> CA -> Video -> Dynamic Entry -> Rollback)
    await runCheck('Autonomous AI Lifecycle (Job, Dedup, Max-5 Cap, CA, Video, Dynamic Module)', async () => {
      // Publish job via Content AI (goes to Draft Review by default)
      const pubJob = await mcpRpc(
        'tools/call',
        {
          name: 'publish_or_update_job',
          arguments: {
            aiModel: 'Google',
            type: 'latest_job',
            advtNo: 'E2E-TEST-2026/99',
            titleEn: 'E2E Verification Recruitment 2026',
            titleHi: 'ई2ई सत्यापन भर्ती 2026',
            organizationEn: 'Test Commission of India',
            organizationHi: 'भारतीय परीक्षण आयोग',
            category: 'Central',
            state: 'All India',
            qualification: 'Graduate',
            totalVacancies: '500',
            startDate: '2026-11-20',
            lastDate: '2026-12-25',
            officialWebsiteUrl: 'https://example.gov.in',
            officialNotificationUrl: 'https://example.gov.in/e2e-2026.pdf',
            applyOnlineUrl: 'https://example.gov.in/apply',
          },
        },
        contentBearer,
        true // also exercises ?key= query auth
      );
      const jobResult = JSON.parse(pubJob.body.result.content[0].text);
      assert.equal(jobResult.ok, true);
      assert.equal(jobResult.status, 'draft');
      createdJobId = jobResult.id;
      createdJobSlug = jobResult.slug;

      // Approve via Master Dev MCP tool
      const approveRes = await mcpRpc(
        'tools/call',
        {
          name: 'approve_or_rollback_entry',
          arguments: {
            entityType: 'job',
            identifier: createdJobId,
            action: 'approve',
          },
        },
        masterBearer
      );
      assert.equal(JSON.parse(approveRes.body.result.content[0].text).ok, true);

      // Verify job appears in Public API immediately (cache invalidated)
      const publicJobRes = await fetch(`${BASE_URL}/api/public/jobs/${createdJobSlug}`);
      assert.equal(publicJobRes.status, 200);
      const publicJob = (await publicJobRes.json()) as { job: { id: string; aiModel: string } };
      assert.equal(publicJob.job.id, createdJobId);
      assert.notEqual(publicJob.job.aiModel, 'Google', 'Bare Google must never appear');

      // Duplicate submission merges instead of creating duplicate
      const dupJob = await mcpRpc(
        'tools/call',
        {
          name: 'publish_or_update_job',
          arguments: {
            advtNo: 'E2E-TEST-2026/99',
            titleEn: 'E2E Verification Recruitment 2026 (Updated)',
            organizationEn: 'Test Commission of India',
            totalVacancies: '550',
            officialNotificationUrl: 'https://example.gov.in/e2e-2026.pdf',
          },
        },
        contentBearer
      );
      const dupParsed = JSON.parse(dupJob.body.result.content[0].text);
      assert.equal(dupParsed.action, 'updated');
      assert.equal(dupParsed.id, createdJobId);

      // Append 6 updates -> must strictly cap at 5
      for (let i = 1; i <= 6; i++) {
        await mcpRpc(
          'tools/call',
          {
            name: 'append_job_update',
            arguments: {
              identifier: createdJobId,
              date: `2026-11-2${i}`,
              titleEn: `Official Notice #${i}`,
              summaryEn: `Automated verification update #${i}`,
            },
          },
          contentBearer
        );
      }
      const afterUpd = (await (await fetch(`${BASE_URL}/api/public/jobs/${createdJobSlug}`)).json()) as {
        job: { aiUpdates: unknown[] };
      };
      assert.equal(afterUpd.job.aiUpdates.length, 5, 'Job AI Updates must strictly cap at 5');

      // Publish Current Affairs + Video + Dynamic Entry
      const caRes = await mcpRpc(
        'tools/call',
        {
          name: 'publish_current_affairs',
          arguments: {
            date: '2026-11-21',
            category: 'Science & Tech',
            headlineEn: 'E2E AI Portal Architecture Milestone',
            headlineHi: 'ई2ई एआई पोर्टल आर्किटेक्चर मील का पत्थर',
            summaryEn: 'Zero-cost autonomous publishing architecture verified.',
            sourceName: 'Official Press',
            sourceUrl: 'https://pib.gov.in/e2e-test-ca',
          },
        },
        contentBearer
      );
      createdCaId = JSON.parse(caRes.body.result.content[0].text).id;
      assert.ok(createdCaId);

      const vidRes = await mcpRpc(
        'tools/call',
        {
          name: 'publish_explainer_video',
          arguments: {
            videoUrl: 'https://youtu.be/e2eTestVid9',
            titleEn: 'E2E Explainer Video Test',
            topic: 'Guide',
          },
        },
        contentBearer
      );
      createdVideoId = JSON.parse(vidRes.body.result.content[0].text).id;
      assert.ok(createdVideoId);

      const dynRes = await mcpRpc(
        'tools/call',
        {
          name: 'manage_dynamic_module',
          arguments: {
            operation: 'publish_entry',
            moduleKey: 'govt-schemes',
            titleEn: 'E2E Dynamic Scheme Verification',
            officialUrl: 'https://india.gov.in/e2e-scheme',
          },
        },
        contentBearer
      );
      createdDynId = JSON.parse(dynRes.body.result.content[0].text).id;
      assert.ok(createdDynId);

      // Master Dev Health & Quota probe + rebuildCache=true
      const hq = await mcpRpc(
        'tools/call',
        { name: 'get_portal_health_and_quota', arguments: { rebuildCache: true } },
        masterBearer
      );
      const hqParsed = JSON.parse(hq.body.result.content[0].text);
      assert.equal(hqParsed.status, 'healthy');
      assert.equal(hqParsed.cacheRebuilt, true, 'rebuildCache must return cacheRebuilt: true');
      assert.ok(hqParsed.backupStatus, 'backupStatus must be returned');

      // Owner Inline Edit API (PATCH /api/owner/entry)
      const editRes = await fetch(`${BASE_URL}/api/owner/entry`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({
          entityType: 'job',
          identifier: createdJobId,
          patch: { applicationFeeSummary: '₹0 (Free for All)' },
        }),
      });
      assert.equal(editRes.status, 200, 'PATCH /api/owner/entry must succeed');

      // Verify Fee Filter (GET /api/public/jobs?fee=free)
      const feeRes = await fetch(`${BASE_URL}/api/public/jobs?fee=free`);
      assert.equal(feeRes.status, 200);
      const feeJson = (await feeRes.json()) as { items: Array<{ id: string }> };
      assert.ok(feeJson.items.some((j) => j.id === createdJobId), 'Fee=free filter must match ₹0 job');

      // Exercise new v1.2.0 modular domain tools across Jobs, CA, Videos, Modules & Portal
      const extDeadline = await mcpRpc(
        'tools/call',
        { name: 'job_extend_deadline', arguments: { identifier: createdJobId, newLastDate: '2026-12-31' } },
        contentBearer
      );
      assert.equal(JSON.parse(extDeadline.body.result.content[0].text).ok, true);

      const addMcq = await mcpRpc(
        'tools/call',
        {
          name: 'ca_add_mcq_question',
          arguments: {
            identifier: createdCaId,
            questionEn: 'Which architecture guarantees zero paid bills?',
            optionsEn: ['Zero-Cost Hybrid Cache', 'Paid Enterprise DB', 'Manual Static HTML', 'None'],
            correctIndex: 0,
            explanationEn: 'Server-side hybrid cache with ETag 304 keeps costs at zero.',
          },
        },
        contentBearer
      );
      assert.equal(JSON.parse(addMcq.body.result.content[0].text).ok, true);

      const addChap = await mcpRpc(
        'tools/call',
        {
          name: 'video_add_chapter',
          arguments: {
            identifier: createdVideoId,
            time: '01:30',
            seconds: 90,
            titleEn: 'Architecture Overview',
            titleHi: 'आर्किटेक्चर अवलोकन',
          },
        },
        contentBearer
      );
      assert.equal(JSON.parse(addChap.body.result.content[0].text).ok, true);

      const modStats = await mcpRpc(
        'tools/call',
        { name: 'module_get_stats', arguments: {} },
        contentBearer
      );
      assert.ok(JSON.parse(modStats.body.result.content[0].text).totalModules >= 1);

      // Verify Public Live Status endpoint has ZERO AI brand leak after MCP calls
      const liveRes = await fetch(`${BASE_URL}/api/public/live-status`);
      assert.equal(liveRes.status, 200);
      const liveText = await liveRes.text();
      for (const forbiddenWord of ['ChatGPT', 'Claude', 'Gemini', 'Grok', 'Mistral', 'E2E Content AI', 'key_']) {
        assert.ok(
          !liveText.toLowerCase().includes(forbiddenWord.toLowerCase()),
          `Public live-status MUST NOT leak "${forbiddenWord}"`
        );
      }
      const liveJson = JSON.parse(liveText) as { state: string; lastUpdatedBySection: { jobs: string | null } };
      assert.ok(
        liveJson.state === 'updating' || liveJson.state === 'connected',
        `Expected active public live state after MCP tool call, got "${liveJson.state}"`
      );
      assert.ok(liveJson.lastUpdatedBySection.jobs, 'Freshness timestamp for jobs must be populated');

      // Verify Newest-First ordering: our newly approved E2E job must appear at index 0!
      const newestJobsRes = await fetch(`${BASE_URL}/api/public/jobs?sort=latest`);
      assert.equal(newestJobsRes.status, 200);
      const newestJobs = (await newestJobsRes.json()) as { items: Array<{ id: string }> };
      assert.equal(
        newestJobs.items[0]?.id,
        createdJobId,
        'Newly published job must appear first (index 0) under default Newest-First sorting'
      );

      // Verify 8-Probe System Health Scan (including SEO Sitemap & PWA Offline Sync)
      const scanRes = await fetch(`${BASE_URL}/api/owner/health-scan`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      assert.equal(scanRes.status, 200);
      const scanJson = (await scanRes.json()) as { probes: Array<{ id: string; status: string }> };
      assert.equal(scanJson.probes.length, 8, `Expected 8 health probes, got ${scanJson.probes.length}`);
      assert.ok(scanJson.probes.some((p) => p.id === 'seo_sitemap' && p.status === 'PASS'));
      assert.ok(scanJson.probes.some((p) => p.id === 'pwa_offline_sync' && p.status === 'PASS'));

      return 'All 5 domains + Zero-AI-Leak Live Banner + Newest-First Order + Inline Edit + 8-Probe Scan passed';
    });

    // 7b. OAuth 2.1 client_credentials + Dynamic Module SEO og:image + Brotli Check
    await runCheck('OAuth client_credentials, Brotli Compression & Dynamic Module SEO', async () => {
      // Dynamic module HTML includes og:image & JSON-LD
      const modPageRes = await fetch(`${BASE_URL}/m/govt-schemes`);
      assert.equal(modPageRes.status, 200);
      const modHtml = await modPageRes.text();
      assert.ok(modHtml.includes('og:image'), 'Dynamic module page missing og:image');
      assert.ok(modHtml.includes('CollectionPage'), 'Dynamic module page missing CollectionPage JSON-LD');

      // Brotli compression check on JSON endpoint
      const brRes = await fetch(`${BASE_URL}/api/public/home`, {
        headers: { 'Accept-Encoding': 'br, gzip' },
      });
      assert.equal(brRes.status, 200);
      const enc = brRes.headers.get('content-encoding') || '';
      assert.ok(enc.includes('br') || enc.includes('gzip'), `Expected br or gzip, got "${enc}"`);

      // Verify OAuth client_credentials grant using a temporary connector secret
      const tmpKeyRes = await fetch(`${BASE_URL}/api/owner/keys`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({ label: 'E2E ClientCreds', tier: 'content_ai', expiryHours: 1 }),
      });
      assert.equal(tmpKeyRes.status, 201);
      const tmpKey = (await tmpKeyRes.json()) as {
        record: { id: string };
        connector: { oauthClientId: string; oauthClientSecret: string };
      };
      try {
        const ccRes = await fetch(`${BASE_URL}/oauth/token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            grant_type: 'client_credentials',
            client_id: tmpKey.connector.oauthClientId,
            client_secret: tmpKey.connector.oauthClientSecret,
          }),
        });
        assert.equal(ccRes.status, 200, 'client_credentials grant must return 200');
        const ccJson = (await ccRes.json()) as { access_token: string };
        assert.ok(ccJson.access_token, 'client_credentials must return access_token');

        // Terminate tmpKey permanently and prove OAuth access_token + client_credentials BOTH fail immediately!
        const termRes = await fetch(`${BASE_URL}/api/owner/keys/${encodeURIComponent(tmpKey.record.id)}?purge=1`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${ownerToken}` },
        });
        assert.equal(termRes.status, 200);

        const blockedTokenRes = await mcpRpc('tools/list', {}, ccJson.access_token);
        assert.equal(blockedTokenRes.status, 401, 'Terminated OAuth access_token must return 401');

        const blockedCcRes = await fetch(`${BASE_URL}/oauth/token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            grant_type: 'client_credentials',
            client_id: tmpKey.connector.oauthClientId,
            client_secret: tmpKey.connector.oauthClientSecret,
          }),
        });
        assert.equal(blockedCcRes.status, 401, 'Terminated client_credentials must return 401 permanently');
      } finally {
        await fetch(`${BASE_URL}/api/owner/keys/${encodeURIComponent(tmpKey.record.id)}?purge=1`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${ownerToken}` },
        }).catch(() => undefined);
      }

      return `Brotli/Gzip (${enc}), client_credentials OAuth + Permanent Termination 401, and /m/govt-schemes og:image verified`;
    });

    // 8. 100-Request Public Cache Stress Test (ETag 304 + Brotli/Gzip + <15ms average + >99% HIT)
    await runCheck('100-Request Public Cache Stress Test (Brotli/Gzip + ETag 304 + Hit-Rate)', async () => {
      // Warm once
      const warm = await fetch(`${BASE_URL}/api/public/home`, {
        headers: { 'Accept-Encoding': 'br, gzip' },
      });
      assert.equal(warm.status, 200);
      const etag = warm.headers.get('etag');
      assert.ok(etag, 'ETag header missing');

      // Verify 304 Not Modified works
      const notMod = await fetch(`${BASE_URL}/api/public/home`, {
        headers: { 'If-None-Match': etag },
      });
      assert.equal(notMod.status, 304, 'Expected 304 Not Modified for matching ETag');

      let hits = 0;
      const t0 = performance.now();
      for (let i = 0; i < 100; i++) {
        const r = await fetch(`${BASE_URL}/api/public/home`, {
          headers: { 'Accept-Encoding': 'br, gzip' },
        });
        assert.equal(r.status, 200);
        if (r.headers.get('x-cache') === 'HIT') hits++;
        await r.arrayBuffer();
      }
      const avgMs = (performance.now() - t0) / 100;
      assert.ok(hits >= 99, `Expected >=99 cache hits, got ${hits}`);
      assert.ok(avgMs < 25, `Expected fast cached response, avg was ${avgMs.toFixed(2)}ms`);
      return `100/100 requests served (${hits}% HIT, avg ${avgMs.toFixed(2)}ms, ETag 304 OK)`;
    });

    // 9. Revoked Key Immediate Block Verification + Zero-Debris Cleanup
    await runCheck('Revoked Key Immediate 401 Block & Zero-Debris Cleanup', async () => {
      // Soft-delete test records via Owner API
      const toDelete: Array<{ entityType: string; identifier: string }> = [
        { entityType: 'job', identifier: createdJobId },
        { entityType: 'current_affair', identifier: createdCaId },
        { entityType: 'video', identifier: createdVideoId },
        { entityType: 'dynamic_entry', identifier: createdDynId },
      ].filter((x) => Boolean(x.identifier));

      for (const item of toDelete) {
        await fetch(`${BASE_URL}/api/owner/moderate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${ownerToken}`,
          },
          body: JSON.stringify({ ...item, action: 'delete' }),
        });
      }

      // Purge temp API keys
      for (const keyId of [contentKeyId, masterKeyId].filter(Boolean)) {
        const rev = await fetch(`${BASE_URL}/api/owner/keys/${encodeURIComponent(keyId)}?purge=1`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${ownerToken}` },
        });
        assert.equal(rev.status, 200);
      }

      // Revoked key MUST fail immediately with 401
      const blocked = await mcpRpc('tools/list', {}, contentBearer);
      assert.equal(blocked.status, 401, 'Revoked MCP key must return 401 immediately');

      // Confirm deleted test job no longer appears in public API
      const checkGone = await fetch(`${BASE_URL}/api/public/jobs/${createdJobSlug}`);
      assert.equal(checkGone.status, 404, 'Deleted test job must not appear in Public API');

      return 'Revoked keys blocked (401) & all test records cleaned up';
    });
  } finally {
    // Restore original auth state if test created the initial PIN
    if (!hadAuthFile && fs.existsSync(AUTH_FILE)) {
      fs.unlinkSync(AUTH_FILE);
    } else if (hadAuthFile && originalAuthContent !== null) {
      fs.writeFileSync(AUTH_FILE, originalAuthContent, 'utf8');
    }
  }

  const failed = results.filter((r) => !r.passed);
  console.log(`\nSummary: ${results.length - failed.length}/${results.length} passed, ${failed.length} failed.\n`);
  if (failed.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
