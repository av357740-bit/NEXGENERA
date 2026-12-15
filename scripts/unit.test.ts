import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import type { CurrentAffairPost, ExplainerVideo, JobAiUpdate, JobPost } from '../shared/types';
import {
  capJobAiUpdates,
  formatSafeDate,
  generateSlug,
  getDeadlineInfo,
  normalizeAiModelName,
  parseSafeDate,
  parseVideoUrl,
  resolveMonotonicConflict,
  sanitizeText,
  sanitizeUrl,
} from '../shared/utils';
import {
  findDuplicateCurrentAffair,
  findDuplicateJob,
  findDuplicateVideo,
} from '../server/services/dedupService';
import { QuotaService } from '../server/services/quotaService';
import { ZeroDiffGuard } from '../server/services/zeroDiffGuard';
import { AuthService } from '../server/services/authService';
import { MCP_TOOL_DEFINITIONS, MCP_TOOL_HANDLERS } from '../server/mcp/tools';

describe('Shared Utilities & Sanitization', () => {
  it('safely parses valid dates and gracefully handles non-date labels without Invalid Date', () => {
    assert.ok(parseSafeDate('2026-12-15') instanceof Date);
    assert.equal(parseSafeDate('TBD'), null);
    assert.equal(parseSafeDate('Soon'), null);
    assert.equal(parseSafeDate('Notification अनुसार'), null);
    assert.equal(parseSafeDate('2026-02-31'), null);

    const formattedValid = formatSafeDate('2026-12-15', 'en');
    assert.ok(!formattedValid.includes('Invalid Date'));
    assert.ok(formattedValid.includes('2026'));

    assert.equal(formatSafeDate('TBD', 'en'), 'TBD');
    assert.equal(formatSafeDate('Notification अनुसार', 'hi'), 'Notification अनुसार');
    assert.equal(formatSafeDate('', 'en'), 'As per Notification');
    assert.equal(formatSafeDate('', 'hi'), 'नोटिफिकेशन अनुसार');

    const unknownDeadline = getDeadlineInfo('TBD');
    assert.equal(unknownDeadline.urgency, 'unknown');
    assert.equal(unknownDeadline.daysLeft, null);
  });

  it('generates clean SEO slugs', () => {
    assert.equal(generateSlug('SSC CGL 2026 Recruitment!'), 'ssc-cgl-2026-recruitment');
    assert.equal(generateSlug('UPSC CSE', '2026'), 'upsc-cse-2026');
    assert.equal(generateSlug('   '), 'post');
  });

  it('blocks XSS and dangerous URL schemes', () => {
    assert.equal(sanitizeUrl('javascript:alert(1)'), '');
    assert.equal(sanitizeUrl('data:text/html,<script>alert(1)</script>'), '');
    assert.equal(sanitizeUrl('vbscript:msgbox(1)'), '');
    assert.equal(sanitizeUrl('https://ssc.gov.in/notice.pdf'), 'https://ssc.gov.in/notice.pdf');

    const clean = sanitizeText('Hello <script>alert("xss")</script><b>World</b>');
    assert.equal(clean, 'Hello World');
  });

  it('parses YouTube & Vimeo URLs accurately', () => {
    const yt1 = parseVideoUrl('https://youtu.be/dQw4w9WgXcQ?t=42');
    assert.equal(yt1.provider, 'youtube');
    assert.equal(yt1.videoId, 'dQw4w9WgXcQ');
    assert.ok(yt1.embedUrl.includes('youtube-nocookie.com/embed/dQw4w9WgXcQ'));

    const yt2 = parseVideoUrl('https://www.youtube.com/watch?v=abcDEF12345');
    assert.equal(yt2.provider, 'youtube');
    assert.equal(yt2.videoId, 'abcDEF12345');

    const vim = parseVideoUrl('https://vimeo.com/123456789');
    assert.equal(vim.provider, 'vimeo');
    assert.equal(vim.videoId, '123456789');
  });

  it('enforces Max-5 Job AI Updates cap (keeping 5 newest)', () => {
    const updates: JobAiUpdate[] = Array.from({ length: 8 }, (_, idx) => ({
      id: `upd_${idx}`,
      date: `2026-11-0${idx + 1}`,
      titleEn: `Update ${idx + 1}`,
      titleHi: `अपडेट ${idx + 1}`,
      summaryEn: `Summary ${idx + 1}`,
      summaryHi: `सारांश ${idx + 1}`,
      aiModel: 'ChatGPT',
      createdAt: new Date(Date.UTC(2026, 10, idx + 1, 10, 0, 0)).toISOString(),
    }));
    const capped = capJobAiUpdates(updates);
    assert.equal(capped.length, 5);
    assert.equal(capped[0].id, 'upd_7');
    assert.equal(capped[4].id, 'upd_3');
  });

  it('normalizes bare Google labels to Gemini AI and respects locked custom labels', () => {
    assert.equal(normalizeAiModelName('Google'), 'Gemini AI');
    assert.equal(normalizeAiModelName('google ai'), 'Gemini AI');
    assert.equal(normalizeAiModelName('google-mcp/1.0'), 'Gemini AI');
    assert.equal(normalizeAiModelName('google-agent'), 'Gemini 2.5 Pro');
    assert.equal(normalizeAiModelName('Google', 'Mistral Vibe'), 'Mistral Vibe');
    assert.equal(normalizeAiModelName('Claude Sonnet 4.5'), 'Claude Sonnet 4.5');
  });
});

describe('Deduplication Engines', () => {
  it('deduplicates jobs by advtNo, official URL, or title+org', () => {
    const existing: JobPost[] = [
      {
        id: 'job_1',
        slug: 'ssc-cgl-2026',
        type: 'latest_job',
        advtNo: 'ADVT-2026/01',
        titleEn: 'SSC Combined Graduate Level Examination 2026',
        titleHi: 'एसएससी सीजीएल 2026',
        organizationEn: 'Staff Selection Commission',
        organizationHi: 'कर्मचारी चयन आयोग',
        summaryEn: '',
        summaryHi: '',
        category: 'SSC',
        state: 'All India',
        qualification: 'Graduate',
        totalVacancies: '12000',
        salaryRange: '',
        ageLimit: '',
        applicationFeeSummary: '',
        applicationMode: 'online',
        startDate: '2026-11-01',
        lastDate: '2026-12-01',
        examDate: 'TBD',
        importantDates: [],
        feeDetails: [],
        vacancyBreakdown: [],
        selectionProcess: [],
        officialWebsiteUrl: 'https://ssc.gov.in',
        officialNotificationUrl: 'https://ssc.gov.in/cgl-2026.pdf',
        applyOnlineUrl: 'https://ssc.gov.in/apply',
        sourceVerified: true,
        aiUpdates: [],
        status: 'published',
        aiModel: 'ChatGPT',
        createdAt: '2026-11-01T00:00:00Z',
        updatedAt: '2026-11-01T00:00:00Z',
        version: 1,
      },
    ];

    assert.equal(findDuplicateJob(existing, { advtNo: 'advt 2026 01' })?.id, 'job_1');
    assert.equal(
      findDuplicateJob(existing, { officialNotificationUrl: 'https://ssc.gov.in/cgl-2026.pdf' })?.id,
      'job_1'
    );
    assert.equal(
      findDuplicateJob(existing, {
        titleEn: 'SSC Combined Graduate Level Examination 2026',
        organizationEn: 'Staff Selection Commission',
        startDate: '2026-11-10',
      })?.id,
      'job_1'
    );
    assert.equal(findDuplicateJob(existing, { titleEn: 'RRB NTPC 2026', advtNo: 'RRB/99' }), null);
  });

  it('deduplicates Current Affairs & Videos cleanly', () => {
    const caList: CurrentAffairPost[] = [
      {
        id: 'ca_1',
        slug: 'rbi-repo-rate-nov-2026',
        date: '2026-11-21',
        category: 'Economy',
        headlineEn: 'RBI Keeps Repo Rate Steady at 6.25%',
        headlineHi: '',
        summaryEn: '',
        summaryHi: '',
        analysisEn: '',
        analysisHi: '',
        keyTakeawaysEn: [],
        keyTakeawaysHi: [],
        examTags: [],
        mcqs: [],
        sourceName: 'PIB',
        sourceUrl: 'https://pib.gov.in/press/123',
        sourceVerified: true,
        status: 'published',
        aiModel: 'Claude',
        createdAt: '2026-11-21T00:00:00Z',
        updatedAt: '2026-11-21T00:00:00Z',
        version: 1,
      },
    ];
    assert.equal(
      findDuplicateCurrentAffair(caList, {
        date: '2026-11-21',
        sourceUrl: 'https://pib.gov.in/press/123',
      })?.id,
      'ca_1'
    );

    const videos: ExplainerVideo[] = [
      {
        id: 'vid_1',
        slug: 'ssc-syllabus-guide',
        videoUrl: 'https://www.youtube.com/watch?v=abcDEF12345',
        videoId: 'abcDEF12345',
        provider: 'youtube',
        thumbnailUrl: '',
        duration: '12:00',
        topic: 'SSC',
        titleEn: 'SSC Guide',
        titleHi: '',
        summaryEn: '',
        summaryHi: '',
        writtenNotesEn: [],
        writtenNotesHi: [],
        chapters: [],
        relatedJobSlugs: [],
        relatedCurrentAffairSlugs: [],
        status: 'published',
        aiModel: 'Gemini 2.5 Pro',
        createdAt: '2026-11-21T00:00:00Z',
        updatedAt: '2026-11-21T00:00:00Z',
        version: 1,
      },
    ];
    assert.equal(findDuplicateVideo(videos, { videoUrl: 'https://youtu.be/abcDEF12345' })?.id, 'vid_1');
  });
});

describe('Quota Shield, Zero-Diff Guard & Conflict Resolver', () => {
  it('persists SHA-1 Zero-Diff hashes across server restarts and ignores volatile timestamps', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexgen-zdiff-'));
    try {
      const g1 = new ZeroDiffGuard(tmpDir);
      const check1 = g1.check('store', { count: 5, updatedAt: '2026-11-21T01:00:00Z' });
      assert.equal(check1.changed, true);
      g1.commit('store', check1.sha1);

      // Simulate restart with a new instance pointing to same directory
      const g2 = new ZeroDiffGuard(tmpDir);
      const check2 = g2.check('store', { count: 5, updatedAt: '2026-11-21T09:00:00Z' });
      assert.equal(check2.changed, false);

      const check3 = g2.check('store', { count: 6, updatedAt: '2026-11-21T09:05:00Z' });
      assert.equal(check3.changed, true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('enforces 429 cooldown, WAL queue, and once-per-IST-day backup guard', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexgen-quota-'));
    try {
      const q = new QuotaService(tmpDir);
      assert.equal(q.canRunDailyBackup(), true);
      q.markDailyBackupCompleted();
      assert.equal(q.canRunDailyBackup(), false);

      q.trigger429Cooldown('Simulated 429');
      assert.equal(q.isInCooldown(), true);
      assert.equal(q.shouldFlushTelemetry(), false);
      assert.equal(q.getSnapshot().pendingWalCount, 1);
      assert.equal(q.drainWalQueue(), 1);
      assert.equal(q.getSnapshot().pendingWalCount, 0);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('prevents tombstone/unpublished resurrection during backup merge', () => {
    const deletedLocal: import('../shared/utils').VersionedRecord = {
      id: 'item_1',
      status: 'deleted',
      updatedAt: '2026-11-21T10:00:00Z',
      publishedAt: '2026-11-20T10:00:00Z',
      deletedAt: '2026-11-21T10:00:00Z',
    };
    const stalePublished: import('../shared/utils').VersionedRecord = {
      id: 'item_1',
      status: 'published',
      updatedAt: '2026-11-20T12:00:00Z',
      publishedAt: '2026-11-20T12:00:00Z',
    };
    const resolved = resolveMonotonicConflict(deletedLocal, stalePublished);
    assert.equal(resolved.status, 'deleted');

    const unpublishedLocal: import('../shared/utils').VersionedRecord = {
      id: 'item_2',
      status: 'draft',
      updatedAt: '2026-11-21T11:00:00Z',
      publishedAt: '2026-11-20T10:00:00Z',
      unpublishedAt: '2026-11-21T11:00:00Z',
    };
    const stalePublished2: import('../shared/utils').VersionedRecord = {
      id: 'item_2',
      status: 'published',
      updatedAt: '2026-11-20T15:00:00Z',
      publishedAt: '2026-11-20T15:00:00Z',
    };
    const resolved2 = resolveMonotonicConflict(unpublishedLocal, stalePublished2);
    assert.notEqual(resolved2.status, 'published');
  });
});

describe('MCP Tools Schema-to-Handler Parity (124 Tools) & Permanent Revocation Auth Service', () => {
  it('guarantees 100% 1:1 parity across all 124 modular MCP tool schemas and handlers', () => {
    assert.equal(MCP_TOOL_DEFINITIONS.length, 124, `Expected 124 tools, got ${MCP_TOOL_DEFINITIONS.length}`);
    const defNames = new Set(MCP_TOOL_DEFINITIONS.map((d) => d.name));
    const handlerNames = new Set(Object.keys(MCP_TOOL_HANDLERS));
    assert.equal(defNames.size, 124);
    assert.equal(defNames.size, handlerNames.size);

    // Verify per-domain modular counts: 37 CA, 25 Jobs, 20 Videos, 20 Modules, 22 Portal/Legacy
    const caTools = MCP_TOOL_DEFINITIONS.filter((d) => d.name.startsWith('ca_'));
    const jobTools = MCP_TOOL_DEFINITIONS.filter((d) => d.name.startsWith('job_'));
    const vidTools = MCP_TOOL_DEFINITIONS.filter((d) => d.name.startsWith('video_'));
    const modTools = MCP_TOOL_DEFINITIONS.filter((d) => d.name.startsWith('module_'));
    assert.equal(caTools.length, 37, `Expected 37 ca_* tools, got ${caTools.length}`);
    assert.equal(jobTools.length, 25, `Expected 25 job_* tools, got ${jobTools.length}`);
    assert.equal(vidTools.length, 20, `Expected 20 video_* tools, got ${vidTools.length}`);
    assert.equal(modTools.length, 20, `Expected 20 module_* tools, got ${modTools.length}`);
    assert.equal(124 - caTools.length - jobTools.length - vidTools.length - modTools.length, 22);

    // Explicitly verify all Current Affairs + Sarvam Schedule Automation MCP tools are registered
    for (const expectedNewTool of [
      'ca_upsert_date_digest_banner',
      'ca_list_date_digests',
      'ca_upsert_period_compilation',
      'ca_list_period_compilations',
      'ca_set_important_curated',
      'ca_upsert_mock_test',
      'ca_manage_static_gk_and_media',
      'ca_get_daily_schedule_context',
      'ca_get_sarvam_rules',
      'ca_save_daily_memory',
    ]) {
      assert.ok(defNames.has(expectedNewTool), `Missing CA tool: ${expectedNewTool}`);
      assert.ok(handlerNames.has(expectedNewTool), `Missing CA handler: ${expectedNewTool}`);
    }

    for (const name of defNames) {
      assert.ok(handlerNames.has(name), `Missing handler for tool ${name}`);
    }
    for (const name of handlerNames) {
      assert.ok(defNames.has(name), `Extra handler with no schema: ${name}`);
    }
  });

  it('enforces scrypt Owner PIN, connectedAt tracking, and permanent blacklist across restart', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexgen-auth-'));
    try {
      const auth = new AuthService(tmpDir);
      assert.equal(auth.isOwnerPinConfigured().configured, false);

      const claim = auth.claimInitialOwnerPin('SecretPin123!');
      assert.equal(claim.ok, true);
      assert.ok(claim.token);
      assert.equal(auth.verifyOwnerSession(`Bearer ${claim.token}`), true);

      // Second claim must be blocked
      assert.equal(auth.claimInitialOwnerPin('AnotherPin999').ok, false);

      // Create key -> connectedAt must start as null (awaiting first connection)
      const created = auth.createApiKey({
        label: 'Google', // should be normalized to Gemini AI
        tier: 'content_ai',
        baseUrl: 'https://nexgenera.ai.studio',
      });
      assert.equal(created.record.label, 'Gemini AI');
      assert.equal(created.record.connectedAt, null, 'Unconnected key must have connectedAt === null');
      assert.equal(created.connector.remoteMcpUrl, 'https://nexgenera.ai.studio/api/mcp');
      assert.equal(created.connector.remoteMcpUrlAlias, 'https://nexgenera.ai.studio/mcp');

      // First verified MCP auth marks connectedAt
      const verified = auth.verifyMcpAuth({
        authHeader: `Bearer ${created.connector.bearerToken}`,
      });
      assert.ok(verified);
      assert.equal(verified?.tier, 'content_ai');
      const listed = auth.listApiKeys().find((k) => k.id === created.record.id);
      assert.ok(listed?.connectedAt, 'connectedAt must be populated after first verified MCP auth');

      // Issue OAuth session via client_credentials, then permanently terminate
      const cc = auth.exchangeOAuthToken({
        grant_type: 'client_credentials',
        client_id: created.connector.oauthClientId,
        client_secret: created.connector.oauthClientSecret,
      });
      assert.equal(cc.status, 200);
      const ccToken = String(cc.payload.access_token || '');
      assert.ok(ccToken.length > 10);

      let revokedCallbackId = '';
      auth.onKeyRevoked((id) => {
        revokedCallbackId = id;
      });
      assert.equal(auth.revokeApiKey(created.record.id, true), true);
      assert.equal(revokedCallbackId, created.record.id);

      // ALL credentials (Bearer, OAuth access token, client_credentials) must fail immediately
      assert.equal(
        auth.verifyMcpAuth({ authHeader: `Bearer ${created.connector.bearerToken}` }),
        null
      );
      assert.equal(
        auth.verifyMcpAuth({ authHeader: `Bearer ${ccToken}` }),
        null
      );
      const ccAfter = auth.exchangeOAuthToken({
        grant_type: 'client_credentials',
        client_id: created.connector.oauthClientId,
        client_secret: created.connector.oauthClientSecret,
      });
      assert.equal(ccAfter.status, 401);

      // Reload AuthService from disk to verify permanent blacklist persistence
      const authReloaded = new AuthService(tmpDir);
      assert.equal(
        authReloaded.verifyMcpAuth({ authHeader: `Bearer ${created.connector.bearerToken}` }),
        null
      );
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Inline Edit + Rollback, Module Reorder & Dynamic SEO', () => {
  it('supports inline entry edit with revision snapshot, module reorder, and dynamic module SEO + og:image', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexgen-store-'));
    try {
      const { PortalDataStore } = await import('../server/services/dataStore');
      const { injectDynamicSeoIntoHtml } = await import('../server/services/seoService');
      const store = new PortalDataStore(tmpDir);

      const firstJob = store.getAllJobs(true)[0];
      assert.ok(firstJob, 'Seeded job should exist');
      const prevVersion = firstJob.version;

      const edited = store.editEntry({
        entityType: 'job',
        identifier: firstJob.id,
        patch: { totalVacancies: '9,999 Posts', applicationFeeSummary: '₹0 (Free)' },
        actor: 'Owner',
      });
      assert.equal(edited.ok, true);
      const updatedJob = store.getAllJobs(true).find((j) => j.id === firstJob.id);
      assert.equal(updatedJob?.version, prevVersion + 1);
      assert.equal(updatedJob?.totalVacancies, '9,999 Posts');
      assert.ok(store.getRevisions().some((r) => r.entityId === firstJob.id));

      // Register second module and test reorder
      store.upsertModule({ key: 'scholarships', titleEn: 'Scholarships', titleHi: 'छात्रवृत्ति' });
      const reordered = store.reorderModules(['scholarships', 'govt-schemes']);
      assert.equal(reordered[0].key, 'scholarships');
      assert.equal(store.getModules()[0].key, 'scholarships');

      // Verify SEO dynamic module + og:image injection
      const baseHtml = '<html><head><title>Old</title><meta name="description" content="Old" /></head><body></body></html>';
      const modHtml = injectDynamicSeoIntoHtml(baseHtml, '/m/govt-schemes', 'https://nexgen.test', store);
      assert.ok(modHtml.includes('og:image'), 'Must inject og:image');
      assert.ok(modHtml.includes('twitter:image'), 'Must inject twitter:image');
      assert.ok(modHtml.includes('CollectionPage'), 'Must inject dynamic module JSON-LD');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('11-Box Jobs Hub Metadata, Editorial Fields, Social Links & Verified Seeds (v1.4.1)', () => {
  it('provides all 11 hub boxes + Latest Update aggregation + >= 11 verified latest entries per box', async () => {
    const {
      JOB_HUB_BOXES,
      JOB_BOX_TYPES,
      JOB_SUBNAV_ORDER,
      LATEST_UPDATE_AGGREGATE_TYPES,
      getJobBoxMeta,
      getLiveStatusTag,
      getSubNavBoxes,
      DEFAULT_AUTHOR_NAME_EN,
    } = await import('../shared/jobCategories');
    const { createSeedJobs } = await import('../server/services/seedData');

    assert.equal(DEFAULT_AUTHOR_NAME_EN, 'Pravej Ahmad');
    assert.equal(JOB_HUB_BOXES.length, 11);
    assert.equal(getJobBoxMeta('latest_job').titleEn, 'Latest Update');
    assert.equal(getJobBoxMeta('latest_job').shortEn, 'Latest Update');
    assert.equal(LATEST_UPDATE_AGGREGATE_TYPES.length, 10);
    assert.ok(!LATEST_UPDATE_AGGREGATE_TYPES.includes('latest_blog'), 'Latest Update must exclude latest_blog');

    assert.deepEqual(JOB_BOX_TYPES, [
      'latest_job',
      'upcoming_recruitment',
      'result',
      'admit_card',
      'answer_key',
      'syllabus',
      'admission',
      'sarkari_yojana',
      'scholarship',
      'certificate',
      'latest_blog',
    ]);
    assert.deepEqual(JOB_SUBNAV_ORDER, [
      'latest_job',
      'upcoming_recruitment',
      'result',
      'sarkari_yojana',
      'admit_card',
      'answer_key',
      'syllabus',
      'admission',
      'scholarship',
      'certificate',
      'latest_blog',
    ]);
    assert.equal(getSubNavBoxes().length, 11);
    assert.equal(getSubNavBoxes()[0].shortEn, 'Latest Update');
    assert.equal(getSubNavBoxes()[1].type, 'upcoming_recruitment');
    assert.equal(getSubNavBoxes()[10].type, 'latest_blog');

    const seeds = createSeedJobs();
    for (const boxType of JOB_BOX_TYPES) {
      const meta = getJobBoxMeta(boxType);
      assert.ok(meta.titleEn.length > 0 && meta.titleHi.length > 0);
      assert.ok(meta.hubDefaultCount >= 11 && meta.hubDefaultCount <= 15, `hubDefaultCount for ${boxType} must be 11-15`);
      const matching = seeds.filter((j) => j.type === boxType && j.status === 'published');
      assert.ok(
        matching.length >= 11,
        `Expected >= 11 verified seed entries for box "${boxType}", got ${matching.length}`
      );
      for (const item of matching) {
        assert.equal(item.sourceVerified, true, `Seed item ${item.slug} must be sourceVerified`);
        assert.ok(item.officialWebsiteUrl.startsWith('https://'), `Seed item ${item.slug} must have https:// official URL`);
        assert.ok(item.titleHi.length > 0, `Seed item ${item.slug} must have Hindi title`);
      }
    }

    // Verify flagship SSC GD enrichment
    const sscGd = seeds.find((j) => j.id === 'job_ssc_gd_2027');
    assert.ok(sscGd, 'Flagship job_ssc_gd_2027 seed must exist');
    assert.ok((sscGd.highlights?.length || 0) >= 6, 'SSC GD must have detailed highlights');
    assert.ok((sscGd.salaryStructure?.length || 0) >= 1, 'SSC GD must have salary structure');
    assert.ok((sscGd.categoryVacancies?.length || 0) >= 4, 'SSC GD must have category vacancies');
    assert.ok((sscGd.requiredDocuments?.length || 0) >= 4, 'SSC GD must have required documents');
    assert.ok((sscGd.examPattern?.length || 0) >= 4, 'SSC GD must have exam pattern');
    assert.ok((sscGd.howToApplySteps?.length || 0) >= 5, 'SSC GD must have howToApplySteps');
    assert.ok((sscGd.directLinks?.length || 0) >= 5, 'SSC GD must have expanded directLinks');
    assert.ok((sscGd.faqs?.length || 0) >= 3, 'SSC GD must have FAQs');

    // Verify getLiveStatusTag
    const tagRes = getLiveStatusTag({ type: 'result' });
    assert.equal(tagRes.label, 'Result');
    assert.equal(tagRes.className, 'live-tag-violet');
    const tagCustom = getLiveStatusTag({ type: 'admit_card', badgeTag: 'Exam City Out' });
    assert.equal(tagCustom.label, 'Exam City Out');
  });

  it('persists v1.4.1 rich editorial fields, badgeTag, directLinks, Pravej Ahmad default author, and configurable socialLinks', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexgen-v14-'));
    try {
      const { PortalDataStore } = await import('../server/services/dataStore');
      const { injectDynamicSeoIntoHtml } = await import('../server/services/seoService');
      const store = new PortalDataStore(tmpDir);
      store.updateSettings({ publishingMode: 'auto_publish' });

      // Upsert upcoming_recruitment post with rich editorial fields + badgeTag + directLinks + dangerous URLs
      const res = store.upsertJob(
        {
          type: 'upcoming_recruitment',
          badgeTag: 'Upcoming Recruitment',
          titleEn: 'Test Upcoming Constable Recruitment 2027',
          titleHi: 'टेस्ट आगामी कांस्टेबल भर्ती 2027',
          organizationEn: 'State Police Recruitment Board',
          organizationHi: 'राज्य पुलिस भर्ती बोर्ड',
          summaryEn: 'Expected notification overview.',
          summaryHi: 'संभावित अधिसूचना विवरण।',
          imageUrl: 'javascript:alert(1)',
          highlights: [{ labelEn: 'Expected Posts', labelHi: 'संभावित पद', value: '5,000+' }],
          salaryStructure: [{ postName: 'Constable', payLevel: 'Level-3', salary: '₹21,700 - ₹69,100' }],
          requiredDocuments: ['Aadhaar Card', '12th Marksheet'],
          howToApplySteps: ['Visit official portal', 'Complete OTR registration'],
          directLinks: [
            {
              label: 'Official Notice PDF',
              linkText: 'Download PDF',
              url: 'https://police.gov.in/constable-2027-notice.pdf',
              note: 'Verified official PDF',
            },
            {
              label: 'Malicious Link',
              linkText: 'Click Here',
              url: 'javascript:alert(1)',
            },
          ],
          faqs: [{ questionEn: 'When will form open?', questionHi: 'फॉर्म कब खुलेंगे?', answerEn: 'Expected Q2 2027.', answerHi: 'Q2 2027 में संभावित।' }],
          officialWebsiteUrl: 'https://police.gov.in',
          officialNotificationUrl: 'https://police.gov.in/constable-2027-notice.pdf',
          sourceVerified: true,
          status: 'published',
        },
        'TestAI'
      );

      assert.equal(res.job.authorName, 'Pravej Ahmad');
      assert.equal(res.job.badgeTag, 'Upcoming Recruitment');
      assert.ok(!res.job.imageUrl, 'Dangerous javascript: imageUrl must be stripped');
      assert.equal(res.job.directLinks?.length, 2);
      assert.equal(res.job.directLinks?.[0].url, 'https://police.gov.in/constable-2027-notice.pdf');
      assert.equal(res.job.directLinks?.[1].url, undefined, 'Dangerous directLink URL must be stripped to undefined');
      assert.equal(res.job.highlights?.length, 1);
      assert.equal(res.job.salaryStructure?.length, 1);
      assert.equal(res.job.requiredDocuments?.length, 2);
      assert.equal(res.job.howToApplySteps?.length, 2);
      assert.equal(res.job.faqs?.length, 1);

      // Update configurable socialLinks (including rejecting javascript: URL)
      const updatedSettings = store.updateSettings({
        socialLinks: {
          youtube: 'https://youtube.com/@nexgenera',
          telegram: 'https://t.me/nexgenera',
          instagram: 'javascript:alert(1)',
        },
      });
      assert.equal(updatedSettings.socialLinks?.youtube, 'https://youtube.com/@nexgenera');
      assert.equal(updatedSettings.socialLinks?.telegram, 'https://t.me/nexgenera');
      assert.equal(updatedSettings.socialLinks?.instagram, '');

      // Verify SEO injects /og-brand.png and Pravej Ahmad author
      const baseHtml = '<html><head><title>Old</title><meta name="description" content="Old" /></head><body></body></html>';
      const detailHtml = injectDynamicSeoIntoHtml(baseHtml, `/jobs/${res.job.slug}`, 'https://nexgenera.ai.studio', store);
      assert.ok(detailHtml.includes('/og-brand.png'), 'Must default og:image to /og-brand.png');
      assert.ok(detailHtml.includes('Pravej Ahmad'), 'Must include Pravej Ahmad in JSON-LD author');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('v1.5.0 Current Affairs Hub, Strict Photo Guard, Job Depth Audit, Nested TOC & Offline HTML Export', () => {
  it('blocks generic stock URLs and outdated event photos while accepting verified latest event photos', async () => {
    const { validatePhotoAccuracyMetadata } = await import('../shared/currentAffairs');

    // Empty imageUrl is allowed (falls back cleanly to pre-built template)
    assert.equal(validatePhotoAccuracyMetadata({ targetDateOrYear: '2026-11-22' }).accepted, true);

    // Generic stock placeholders must be blocked
    const unsplash = validatePhotoAccuracyMetadata({
      imageUrl: 'https://images.unsplash.com/photo-1234567',
      imageEventYear: 2026,
      imageVerifiedRelevance: true,
      targetDateOrYear: '2026-11-22',
    });
    assert.equal(unsplash.accepted, false);
    assert.ok(unsplash.blockedReason?.toLowerCase().includes('stock'));

    const picsum = validatePhotoAccuracyMetadata({
      imageUrl: 'https://picsum.photos/800/450',
      imageEventYear: 2026,
      imageVerifiedRelevance: true,
      targetDateOrYear: '2026-11-22',
    });
    assert.equal(picsum.accepted, false);

    // Outdated 2016 photo on a 2026 event must be blocked
    const staleYear = validatePhotoAccuracyMetadata({
      imageUrl: 'https://pib.gov.in/images/summit-photo.jpg',
      imageEventYear: 2016,
      imageVerifiedRelevance: true,
      targetDateOrYear: '2026-11-22',
    });
    assert.equal(staleYear.accepted, false);
    assert.ok(staleYear.blockedReason?.includes('2016'));

    // Outdated year embedded in URL path must be blocked
    const staleUrlYear = validatePhotoAccuracyMetadata({
      imageUrl: 'https://example.gov.in/uploads/2018/05/event.jpg',
      imageVerifiedRelevance: true,
      targetDateOrYear: '2026-11-22',
    });
    assert.equal(staleUrlYear.accepted, false);

    // Verified 2026 HTTPS official photo must pass cleanly
    const valid = validatePhotoAccuracyMetadata({
      imageUrl: 'https://pib.gov.in/uploads/2026/11/sco-dialogue-2026.jpg',
      imageEventYear: 2026,
      imageVerifiedRelevance: true,
      targetDateOrYear: '2026-11-22',
    });
    assert.equal(valid.accepted, true);
    assert.equal(valid.warnings.length, 0);
  });

  it('audits Jobs MCP minimum content depth accurately', async () => {
    const { auditJobContentDepth } = await import('../shared/currentAffairs');

    const weak = auditJobContentDepth({
      overviewEn: 'Short notice only.',
      salaryStructure: [],
      vacancyBreakdown: [],
      importantDates: [{ labelEn: 'Last Date', labelHi: 'अंतिम तिथि', value: '2026-12-30' }],
    });
    assert.equal(weak.meetsStrictStandard, false);
    assert.ok(weak.warnings.length >= 4);

    const richOverview = Array.from({ length: 100 }, (_, i) => `word${i}`).join(' ');
    const strong = auditJobContentDepth({
      overviewEn: richOverview,
      salaryStructure: [{ postName: 'Inspector', payLevel: 'Level-7', salary: '₹44,900 - ₹1,42,400' }],
      vacancyBreakdown: [{ postName: 'Inspector', totalPosts: '1200', eligibility: 'Graduate' }],
      importantDates: [
        { labelEn: 'Notification', labelHi: 'अधिसूचना', value: '2026-11-01' },
        { labelEn: 'Start Date', labelHi: 'प्रारंभ', value: '2026-11-05' },
        { labelEn: 'Last Date', labelHi: 'अंतिम तिथि', value: '2026-12-05' },
      ],
      directLinks: [
        { label: 'Apply Online', linkText: 'Click Here', url: 'https://ssc.gov.in/apply' },
        { label: 'Notification PDF', linkText: 'Download', url: 'https://ssc.gov.in/notice.pdf' },
        { label: 'Official Website', linkText: 'Visit', url: 'https://ssc.gov.in' },
      ],
    });
    assert.equal(strong.meetsStrictStandard, true);
    assert.equal(strong.score, 100);
    assert.equal(strong.warnings.length, 0);
  });

  it('calculates Mock Test scores accurately across 0, -0.25, and -0.33 negative marking modes', async () => {
    const { calculateMockTestScore } = await import('../shared/currentAffairs');
    const questions = [
      { id: 'q1', questionEn: 'Q1', questionHi: 'Q1', optionsEn: ['A', 'B', 'C', 'D'], optionsHi: ['A', 'B', 'C', 'D'], correctIndex: 0, explanationEn: '', explanationHi: '' },
      { id: 'q2', questionEn: 'Q2', questionHi: 'Q2', optionsEn: ['A', 'B', 'C', 'D'], optionsHi: ['A', 'B', 'C', 'D'], correctIndex: 1, explanationEn: '', explanationHi: '' },
      { id: 'q3', questionEn: 'Q3', questionHi: 'Q3', optionsEn: ['A', 'B', 'C', 'D'], optionsHi: ['A', 'B', 'C', 'D'], correctIndex: 2, explanationEn: '', explanationHi: '' },
      { id: 'q4', questionEn: 'Q4', questionHi: 'Q4', optionsEn: ['A', 'B', 'C', 'D'], optionsHi: ['A', 'B', 'C', 'D'], correctIndex: 3, explanationEn: '', explanationHi: '' },
    ];
    // 2 correct (q1, q2), 1 wrong (q3), 1 unattempted (q4)
    const answers = { q1: 0, q2: 1, q3: 0 };

    const res0 = calculateMockTestScore(questions, answers, 2, 0);
    assert.equal(res0.correct, 2);
    assert.equal(res0.wrong, 1);
    assert.equal(res0.unattempted, 1);
    assert.equal(res0.netScore, 4);
    assert.equal(res0.maxMarks, 8);
    assert.equal(res0.accuracyPct, 67);

    const res25 = calculateMockTestScore(questions, answers, 2, 0.25);
    assert.equal(res25.negativeMarks, 0.5);
    assert.equal(res25.netScore, 3.5);

    const res33 = calculateMockTestScore(questions, answers, 2, 0.33);
    assert.equal(res33.negativeMarks, 0.66);
    assert.equal(res33.netScore, 3.34);
  });

  it('generates safe offline standalone .html with notes, Static GK, MCQs, Answer Key, and XSS escaping', async () => {
    const { buildOfflineCurrentAffairsHtml } = await import('../shared/currentAffairs');
    const html = buildOfflineCurrentAffairsHtml({
      title: 'Daily CA 22 Nov <script>alert(1)</script>',
      subtitle: 'NextGenEra AI Cyber Offline Pack',
      langMode: 'bilingual',
      generatedDate: '2026-11-22',
      articles: [
        {
          id: 'ca_x',
          slug: 'ca-x',
          date: '2026-11-22',
          category: 'Polity & Governance',
          headlineEn: 'Constitutional Bench Ruling 2026',
          headlineHi: 'संविधान पीठ निर्णय 2026',
          summaryEn: 'Summary text.',
          summaryHi: 'सारांश पाठ।',
          analysisEn: 'Detailed analysis.',
          analysisHi: 'विस्तृत विश्लेषण।',
          keyTakeawaysEn: ['Key Point 1'],
          keyTakeawaysHi: ['मुख्य बिंदु 1'],
          staticGkEn: ['Article 145(3) Constitution Bench'],
          staticGkHi: ['अनुच्छेद 145(3) संविधान पीठ'],
          examTags: ['UPSC'],
          mcqs: [
            {
              id: 'm1',
              questionEn: 'Which Article covers Constitution Bench?',
              questionHi: 'संविधान पीठ किस अनुच्छेद में है?',
              optionsEn: ['Art 145(3)', 'Art 32', 'Art 226', 'Art 356'],
              optionsHi: ['अनुच्छेद 145(3)', 'अनुच्छेद 32', 'अनुच्छेद 226', 'अनुच्छेद 356'],
              correctIndex: 0,
              explanationEn: 'Article 145(3) mandates minimum 5 judges.',
              explanationHi: 'अनुच्छेद 145(3) न्यूनतम 5 न्यायाधीश निर्धारित करता है।',
            },
          ],
          sourceName: 'PIB',
          sourceUrl: 'https://pib.gov.in',
          sourceVerified: true,
          status: 'published',
          aiModel: 'Gemini 2.5 Pro',
          createdAt: '2026-11-22T00:00:00Z',
          updatedAt: '2026-11-22T00:00:00Z',
          version: 1,
        },
      ],
    });

    assert.ok(html.toLowerCase().startsWith('<!doctype html>'));
    assert.ok(!html.includes('<script>alert(1)</script>'), 'Must escape injected script tags');
    assert.ok(html.includes('Article 145(3) Constitution Bench'));
    assert.ok(html.includes('Practice MCQs'));
    assert.ok(html.includes('Answer Key'));
  });

  it('builds hierarchical nested Job Detail TOC and emits sanitized per-box live hint without AI names', async () => {
    const { buildNestedJobToc } = await import('../shared/currentAffairs');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexgen-v15-'));
    try {
      const { PortalDataStore } = await import('../server/services/dataStore');
      const store = new PortalDataStore(tmpDir);

      // Verify 24 daily dates + 7 compilations + 3 mock tests seeded
      const allCa = store.getAllCurrentAffairs(false);
      const uniqueDates = new Set(allCa.map((p) => p.date));
      assert.ok(uniqueDates.size >= 24, `Expected >= 24 CA dates, got ${uniqueDates.size}`);
      assert.ok(store.getCaCompilations(false).length >= 7);
      assert.ok(store.getCaMockTests(false).length >= 3);

      // Verify nested TOC for multi-post job
      const multiPostJob: JobPost = {
        ...store.getAllJobs(false)[0],
        salaryStructure: [
          { postName: 'Assistant Section Officer', payLevel: 'Level-7', salary: '₹44,900 - ₹1,42,400' },
          { postName: 'Junior Statistical Officer', payLevel: 'Level-6', salary: '₹35,400 - ₹1,12,400' },
        ],
        vacancyBreakdown: [
          { postName: 'Assistant Section Officer', totalPosts: '800', eligibility: 'Graduate' },
          { postName: 'Junior Statistical Officer', totalPosts: '400', eligibility: 'Graduate with Maths/Stats' },
        ],
      };

      const nested = buildNestedJobToc({
        job: multiPostJob,
        hasHighlights: true,
        salaryRowsCount: 2,
        salaryPostNames: multiPostJob.salaryStructure!.map((s) => s.postName),
        hasDocuments: true,
        hasHowToApply: true,
        hasFaqs: true,
      });

      const salarySection = nested.find((i) => i.id === 'toc-salary');
      assert.equal(salarySection?.children?.length, 2);
      const vacancySection = nested.find((i) => i.id === 'toc-vacancy');
      assert.equal(vacancySection?.children?.length, 2);
      const eligSection = nested.find((i) => i.id === 'toc-eligibility');
      assert.equal(eligSection?.children?.length, 3);
      assert.equal(eligSection?.children?.[0].id, 'toc-eligibility-age');
      assert.equal(eligSection?.children?.[1].id, 'toc-eligibility-qualification');
      assert.equal(eligSection?.children?.[2].id, 'toc-eligibility-postwise');

      // Verify per-box live hint never leaks AI model name
      store.emitAiActivity('Claude Sonnet 4.5', 'Claude Key', 'job_publish_or_update', 'Publishing admit card', {
        phase: 'working',
        section: 'jobs',
        jobBoxType: 'admit_card',
        jobBoxHintEn: 'Adding new admit card',
        jobBoxHintHi: 'नया एडमिट कार्ड जुड़ रहा है',
      });
      const liveStatus = store.getPublicLiveStatus();
      assert.equal(liveStatus.jobBoxActivity?.boxType, 'admit_card');
      assert.equal(liveStatus.jobBoxActivity?.hintEn, 'Adding new admit card');
      const serialized = JSON.stringify(liveStatus).toLowerCase();
      assert.ok(!serialized.includes('claude'), 'Public live status must NEVER expose AI model names');
      assert.ok(!serialized.includes('gemini'), 'Public live status must NEVER expose AI model names');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('v1.5.1 Persistent OAuth 2.1 Sessions, Encrypted 6. Bearer Token Vault & Unconditional Termination', () => {
  it('persists hashed OAuth access & refresh tokens across restarts (365d TTL) with ZERO plaintext tokens on disk', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexgen-oauth-persist-'));
    try {
      const auth1 = new AuthService(tmpDir);
      const claim = auth1.claimInitialOwnerPin('OwnerMaster#2026');
      assert.equal(claim.ok, true);

      const created = auth1.createApiKey({
        label: 'ChatGPT Persistent Desk',
        tier: 'master_dev',
        expiryHours: null,
        baseUrl: 'https://nexgenera.ai.studio',
      });
      const rawBearer = created.connector.bearerToken;
      assert.ok(rawBearer.startsWith('cp_dev_'));
      assert.equal(created.record.hasStoredBearerToken, true);
      assert.ok(!('encryptedBearerToken' in created.record), 'Safe key view must never expose encryptedBearerToken');

      // Dynamic Client Registration + PKCE Authorization Code -> OAuth Access + Refresh Tokens
      const dcr = auth1.registerDynamicOAuthClient({
        client_name: 'ChatGPT Connector',
        redirect_uris: ['https://chatgpt.com/connector_platform_oauth_redirect'],
      });
      const verifier = 'pkce_verifier_secret_string_1234567890';
      const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
      const authCodeRes = auth1.createAuthorizationCode({
        clientId: dcr.client_id,
        redirectUri: 'https://chatgpt.com/connector_platform_oauth_redirect',
        codeChallenge: challenge,
        codeChallengeMethod: 'S256',
        apiKeyRaw: rawBearer,
      });
      assert.equal(authCodeRes.ok, true);
      assert.ok(authCodeRes.code);

      const tokRes = auth1.exchangeOAuthToken({
        grant_type: 'authorization_code',
        code: authCodeRes.code,
        redirect_uri: 'https://chatgpt.com/connector_platform_oauth_redirect',
        code_verifier: verifier,
      });
      assert.equal(tokRes.status, 200);
      const accessToken = String(tokRes.payload.access_token || '');
      const refreshToken = String(tokRes.payload.refresh_token || '');
      const expiresIn = Number(tokRes.payload.expires_in || 0);
      assert.ok(accessToken.startsWith('oat_'));
      assert.ok(refreshToken.startsWith('ort_'));
      assert.ok(expiresIn >= 360 * 24 * 60 * 60, `Expected ~365d persistent OAuth TTL, got ${expiresIn}s`);

      // Inspect raw file on disk: MUST contain ZERO plaintext tokens!
      const rawDisk = fs.readFileSync(path.join(tmpDir, 'v1_auth_registry.json'), 'utf8');
      assert.ok(!rawDisk.includes(rawBearer), 'Plaintext Bearer token must NEVER be written to disk');
      assert.ok(!rawDisk.includes(accessToken), 'Plaintext OAuth access_token must NEVER be written to disk');
      assert.ok(!rawDisk.includes(refreshToken), 'Plaintext OAuth refresh_token must NEVER be written to disk');

      // SIMULATE SERVER RESTART / COLD START (new AuthService reading same disk dir)
      const authAfterRestart = new AuthService(tmpDir);
      const verifiedAfterRestart = authAfterRestart.verifyMcpAuth({
        authHeader: `Bearer ${accessToken}`,
        reportedModel: 'ChatGPT',
      });
      assert.ok(verifiedAfterRestart, 'OAuth access_token MUST stay valid after server restart');
      assert.equal(verifiedAfterRestart?.authMethod, 'oauth');
      assert.equal(verifiedAfterRestart?.keyId, created.record.id);

      // Refresh token MUST ALSO work seamlessly after server restart
      const refreshedAfterRestart = authAfterRestart.exchangeOAuthToken({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      });
      assert.equal(refreshedAfterRestart.status, 200);
      const accessToken2 = String(refreshedAfterRestart.payload.access_token || '');
      const refreshToken2 = String(refreshedAfterRestart.payload.refresh_token || '');
      assert.ok(accessToken2.startsWith('oat_') && accessToken2 !== accessToken);

      // Both old in-flight access token and newly refreshed access token work without race-condition disconnects
      assert.ok(authAfterRestart.verifyMcpAuth({ authHeader: `Bearer ${accessToken}` }));
      assert.ok(authAfterRestart.verifyMcpAuth({ authHeader: `Bearer ${accessToken2}` }));

      // Reveal `6. Bearer Token` works across restart AND survives Owner PIN change!
      const revealed1 = authAfterRestart.revealApiKeyBearerToken(created.record.id, 'https://nexgenera.ai.studio');
      assert.equal(revealed1.ok, true);
      assert.equal(revealed1.bearerToken, rawBearer);

      const pinChange = authAfterRestart.changeOwnerPin('OwnerMaster#2026', 'NewStrongPin#2027');
      assert.equal(pinChange.ok, true);
      const authAfterPinChange = new AuthService(tmpDir);
      const revealed2 = authAfterPinChange.revealApiKeyBearerToken(created.record.id);
      assert.equal(revealed2.ok, true);
      assert.equal(revealed2.bearerToken, rawBearer, '6. Bearer Token must survive Owner PIN change re-encryption');

      // PERMANENT TERMINATION: must kill ALL tokens, ALL refresh tokens, DCR client, and vault entry forever!
      assert.equal(authAfterPinChange.revokeApiKey(created.record.id, false), true);
      assert.equal(authAfterPinChange.revealApiKeyBearerToken(created.record.id).ok, false);
      assert.equal(authAfterPinChange.verifyMcpAuth({ authHeader: `Bearer ${rawBearer}` }), null);
      assert.equal(authAfterPinChange.verifyMcpAuth({ queryKey: rawBearer }), null);
      assert.equal(authAfterPinChange.verifyMcpAuth({ authHeader: `Bearer ${accessToken}` }), null);
      assert.equal(authAfterPinChange.verifyMcpAuth({ authHeader: `Bearer ${accessToken2}` }), null);
      assert.equal(
        authAfterPinChange.exchangeOAuthToken({ grant_type: 'refresh_token', refresh_token: refreshToken }).status,
        401
      );
      assert.equal(
        authAfterPinChange.exchangeOAuthToken({ grant_type: 'refresh_token', refresh_token: refreshToken2 }).status,
        401
      );
      assert.equal(authAfterPinChange.isClientRevoked(dcr.client_id), true);
      assert.equal(authAfterPinChange.isClientRevoked(created.connector.oauthClientId), true);
      assert.equal(
        authAfterPinChange.createAuthorizationCode({
          clientId: dcr.client_id,
          redirectUri: 'https://chatgpt.com/connector_platform_oauth_redirect',
          codeChallenge: challenge,
          apiKeyRaw: rawBearer,
        }).ok,
        false
      );

      // Even after ANOTHER server restart, terminated AI can NEVER reconnect
      const authFinal = new AuthService(tmpDir);
      assert.equal(authFinal.verifyMcpAuth({ authHeader: `Bearer ${rawBearer}` }), null);
      assert.equal(authFinal.verifyMcpAuth({ authHeader: `Bearer ${accessToken}` }), null);
      assert.equal(authFinal.verifyMcpAuth({ authHeader: `Bearer ${accessToken2}` }), null);
      assert.equal(authFinal.isClientRevoked(dcr.client_id), true);
      assert.equal(authFinal.revealApiKeyBearerToken(created.record.id).ok, false);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('rotates legacy key into encrypted 6. Bearer Token vault while blacklisting old keyHash', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexgen-rotate-'));
    try {
      const auth = new AuthService(tmpDir);
      auth.claimInitialOwnerPin('RotatePin#2026');
      const created = auth.createApiKey({
        label: 'Claude Desk',
        tier: 'content_ai',
        baseUrl: 'https://nexgenera.ai.studio',
      });
      const oldBearer = created.connector.bearerToken;

      const rotated = auth.rotateApiKeyBearerToken(created.record.id, 'https://nexgenera.ai.studio');
      assert.equal(rotated.ok, true);
      assert.ok(rotated.bearerToken && rotated.bearerToken !== oldBearer);

      // Old token permanently dead, new token active & revealable
      assert.equal(auth.verifyMcpAuth({ authHeader: `Bearer ${oldBearer}` }), null);
      assert.ok(auth.verifyMcpAuth({ authHeader: `Bearer ${rotated.bearerToken}` }));
      assert.equal(auth.revealApiKeyBearerToken(created.record.id).bearerToken, rotated.bearerToken);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('v1.5.2 Website-Wide 100% Photo Mandate, ~3% Heavy-Watermark Guard & Level-1 Cover Photos', () => {
  it('blocks only heavy paid-agency watermarked hosts with alternate-source guidance while accepting clean news/PIB/Wikimedia photos', async () => {
    const { validatePhotoAccuracyMetadata } = await import('../shared/currentAffairs');

    // Heavy watermarked stock hosts (~3% extreme cases) must be rejected with alternate-source instruction (never "omit imageUrl")
    for (const badUrl of [
      'https://www.shutterstock.com/image-photo/india-parliament-2026-12345.jpg',
      'https://media.gettyimages.com/id/999999/photo/summit-2026.jpg',
      'https://c8.alamy.com/comp/2026/news-photo.jpg',
      'https://media.istockphoto.com/id/11111/photo/test.jpg',
    ]) {
      const res = validatePhotoAccuracyMetadata({
        imageUrl: badUrl,
        imageEventYear: 2026,
        imageVerifiedRelevance: true,
        targetDateOrYear: '2026-11-22',
      });
      assert.equal(res.accepted, false, `Expected watermark host to be rejected: ${badUrl}`);
      assert.ok(res.blockedReason?.toLowerCase().includes('alternate clean unique photo'));
      assert.ok(!res.blockedReason?.toLowerCase().includes('omit imageurl'));
    }

    // Duplicate photo URLs across posts must be blocked
    const dupCheck = validatePhotoAccuracyMetadata({
      imageUrl: 'https://static.pib.gov.in/WriteReadData/userfiles/image/2026/Nov/summit.jpeg?w=800',
      imageEventYear: 2026,
      imageVerifiedRelevance: true,
      targetDateOrYear: '2026-11-22',
      existingNormalizedUrls: new Set(['static.pib.gov.in/writereaddata/userfiles/image/2026/nov/summit.jpeg']),
    });
    assert.equal(dupCheck.accepted, false);
    assert.equal(dupCheck.duplicateBlocked, true);

    // Clean editorial news, Wikimedia Commons, ISRO, PIB, and institutional HTTPS photos MUST pass 100%
    for (const goodUrl of [
      'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/ISRO_Gaganyaan_2026.jpg/800px-ISRO_Gaganyaan_2026.jpg',
      'https://static.pib.gov.in/WriteReadData/userfiles/image/2026/Nov/summit.jpeg',
      'https://www.isro.gov.in/media_isro/image/2026/rlv_landing.webp',
      'https://ddnews.gov.in/wp-content/uploads/2026/11/economic-brief.jpg',
    ]) {
      const res = validatePhotoAccuracyMetadata({
        imageUrl: goodUrl,
        imageEventYear: 2026,
        imageVerifiedRelevance: true,
        targetDateOrYear: '2026-11-22',
      });
      assert.equal(res.accepted, true, `Expected clean source to pass: ${goodUrl}`);
      assert.equal(res.warnings.length, 0);
    }

    // Missing photo emits an explicit MISSING PHOTO warning (never silently okay)
    const missing = validatePhotoAccuracyMetadata({ targetDateOrYear: '2026-11-22' });
    assert.equal(missing.accepted, true);
    assert.ok(missing.warnings.some((w) => w.includes('MISSING PHOTO')));
  });

  it('audits 100% batch photo completion and flags partial 14/20 batches with missingSlugs & actionRequired', async () => {
    const { auditBatchPhotoCompletion } = await import('../shared/currentAffairs');

    const partialBatch = Array.from({ length: 20 }, (_, idx) => ({
      slug: `ca-item-${idx + 1}`,
      imageUrl: idx < 14 ? `https://pib.gov.in/uploads/2026/11/img-${idx + 1}.jpg` : undefined,
    }));
    const partialAudit = auditBatchPhotoCompletion(partialBatch, 'ca_update_post_fields');
    assert.equal(partialAudit.totalItems, 20);
    assert.equal(partialAudit.withPhoto, 14);
    assert.equal(partialAudit.missingPhotoCount, 6);
    assert.equal(partialAudit.completionPct, 70);
    assert.equal(partialAudit.complete, false);
    assert.equal(partialAudit.missingSlugs.length, 6);
    assert.ok(partialAudit.actionRequired?.includes('MISSING PHOTOS (6/20)'));
    assert.ok(partialAudit.actionRequired?.includes('ca-item-15'));

    const fullBatch = Array.from({ length: 20 }, (_, idx) => ({
      slug: `ca-item-${idx + 1}`,
      imageUrl: `https://pib.gov.in/uploads/2026/11/img-${idx + 1}.jpg`,
    }));
    const fullAudit = auditBatchPhotoCompletion(fullBatch, 'ca_update_post_fields');
    assert.equal(fullAudit.complete, true);
    assert.equal(fullAudit.completionPct, 100);
    assert.equal(fullAudit.missingPhotoCount, 0);
    assert.equal(fullAudit.actionRequired, null);
  });

  it('persists Level-1 digest & compilation cover photos and returns photoCompletionAudit across MCP CA/Jobs/Portal tools', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexgen-v152-photo-'));
    try {
      const { PortalDataStore } = await import('../server/services/dataStore');
      const { MCP_TOOL_HANDLERS } = await import('../server/mcp/tools');
      const store = new PortalDataStore(tmpDir);
      const auth = new AuthService(tmpDir);
      const ctx = {
        store,
        principal: {
          keyId: 'k_test',
          label: 'GPT-5 Desk',
          tier: 'master_dev' as const,
          tabScope: 'all' as const,
          authMethod: 'bearer' as const,
        },
      };

      // 1. portal_whoami_and_rules exposes websiteWidePhotoPolicy
      const rules = MCP_TOOL_HANDLERS.portal_whoami_and_rules({ aiModel: 'GPT-5' }, ctx) as Record<string, any>;
      assert.ok(rules.websiteWidePhotoPolicy);
      assert.ok(String(rules.websiteWidePhotoPolicy.completionTarget).includes('100%'));
      assert.ok(String(rules.websiteWidePhotoPolicy.heavyWatermarkExceptionOnly2Pct).includes('2%'));

      // 2. ca_bulk_publish_posts flags missing photos and ca_update_post_fields patches them
      const bulkCa = MCP_TOOL_HANDLERS.ca_bulk_publish_posts(
        {
          aiModel: 'GPT-5',
          posts: [
            {
              date: '2026-11-25',
              category: 'Science & Tech',
              headlineEn: 'ISRO Quantum Satellite Link 2026',
              sourceUrl: 'https://www.isro.gov.in/quantum-2026',
              imageUrl: 'https://www.isro.gov.in/media_isro/image/2026/quantum.jpg',
              imageEventYear: 2026,
              imageVerifiedRelevance: true,
            },
            {
              date: '2026-11-25',
              category: 'Economy',
              headlineEn: 'RBI Digital Rupee Expansion 2026',
              sourceUrl: 'https://www.rbi.org.in/cbdc-2026',
            },
          ],
        },
        ctx
      ) as Record<string, any>;
      assert.equal(bulkCa.photoCompletionAudit.totalItems, 2);
      assert.equal(bulkCa.photoCompletionAudit.withPhoto, 1);
      assert.equal(bulkCa.photoCompletionAudit.missingPhotoCount, 1);
      assert.equal(bulkCa.photoCompletionAudit.complete, false);
      const missingSlug = bulkCa.photoCompletionAudit.missingSlugs[0];

      const patchedCa = MCP_TOOL_HANDLERS.ca_update_post_fields(
        {
          aiModel: 'GPT-5',
          identifier: missingSlug,
          imageUrl: 'https://rbi.org.in/images/2026/cbdc-launch.jpg',
          imageAlt: 'RBI Digital Rupee 2026',
          imageEventYear: 2026,
          imageVerifiedRelevance: true,
        },
        ctx
      ) as Record<string, any>;
      assert.equal(patchedCa.ok, true);
      assert.equal(patchedCa.hasPhoto, true);

      // 3. Level-1 Daily Date Digest & Period Compilation persist imageUrl & imageAlt
      const digestRes = MCP_TOOL_HANDLERS.ca_upsert_date_digest_banner(
        {
          date: '2026-11-25',
          titleEn: 'Daily Current Affairs — 25 November 2026',
          imageUrl: 'https://www.isro.gov.in/media_isro/image/2026/quantum.jpg',
          imageAlt: 'ISRO Quantum Satellite Link Cover',
          imageEventYear: 2026,
          imageVerifiedRelevance: true,
        },
        ctx
      ) as Record<string, any>;
      assert.equal(digestRes.ok, true);
      assert.equal(digestRes.digest.imageUrl, 'https://www.isro.gov.in/media_isro/image/2026/quantum.jpg');
      assert.equal(digestRes.photoCompletionAudit.complete, true);

      const compRes = MCP_TOOL_HANDLERS.ca_upsert_period_compilation(
        {
          aiModel: 'GPT-5',
          periodType: 'weekly',
          titleEn: 'Weekly Current Affairs — Week 4 Nov 2026',
          startDate: '2026-11-20',
          endDate: '2026-11-25',
          imageUrl: 'https://pib.gov.in/uploads/2026/11/weekly-cover.jpg',
          imageAlt: 'Weekly Cover',
          imageEventYear: 2026,
          imageVerifiedRelevance: true,
        },
        ctx
      ) as Record<string, any>;
      assert.equal(compRes.ok, true);
      assert.equal(compRes.hasCoverPhoto, true);
      assert.equal(compRes.photoCompletionAudit.complete, true);

      // 4. job_bulk_publish flags missing photo and job_update_fields patches it
      const bulkJob = MCP_TOOL_HANDLERS.job_bulk_publish(
        {
          aiModel: 'GPT-5',
          jobs: [
            {
              type: 'latest_job',
              titleEn: 'ISRO Scientist Engineer Recruitment 2026',
              organizationEn: 'ISRO',
              officialNotificationUrl: 'https://www.isro.gov.in/careers-2026',
            },
          ],
        },
        ctx
      ) as Record<string, any>;
      assert.equal(bulkJob.photoCompletionAudit.complete, false);
      assert.equal(bulkJob.photoCompletionAudit.missingPhotoCount, 1);
      const patchedJob = MCP_TOOL_HANDLERS.job_update_fields(
        {
          aiModel: 'GPT-5',
          identifier: bulkJob.photoCompletionAudit.missingSlugs[0],
          imageUrl: 'https://www.isro.gov.in/media_isro/image/2026/campus.jpg',
          imageAlt: 'ISRO Campus 2026',
          imageEventYear: 2026,
          imageVerifiedRelevance: true,
        },
        ctx
      ) as Record<string, any>;
      assert.equal(patchedJob.ok, true);
      assert.equal(patchedJob.hasPhoto, true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('enforces 5-tab MCP scoping, Gemini schema array items sanitization, and duplicate photo rejection (v1.6.0)', async () => {
    const {
      MCP_TOOL_DEFINITIONS,
      getMcpPathForScope,
      getToolCountsByScope,
      getToolsForTierAndScope,
      parseMcpTabScope,
      sanitizeGeminiMcpSchema,
    } = await import('../server/mcp/tools');

    // Every MCP tool schema must satisfy Gemini strict validation (no array without items)
    for (const def of MCP_TOOL_DEFINITIONS) {
      const props = def.inputSchema.properties || {};
      for (const [k, prop] of Object.entries(props)) {
        if (prop.type === 'array') {
          assert.ok(prop.items, `Tool ${def.name} array property "${k}" must define items for Gemini MCP`);
        }
      }
    }

    const sanitized = sanitizeGeminiMcpSchema({
      type: 'object',
      properties: {
        tags: { type: 'array' },
        posts: { type: 'array' },
      },
    });
    assert.deepEqual((sanitized.properties.tags as Record<string, unknown>).items, { type: 'string' });
    assert.deepEqual((sanitized.properties.posts as Record<string, unknown>).items, {
      type: 'object',
      additionalProperties: true,
    });

    assert.equal(parseMcpTabScope('current-affairs'), 'current_affairs');
    assert.equal(parseMcpTabScope('more'), 'modules');
    assert.equal(getMcpPathForScope('jobs'), '/api/mcp/jobs');
    assert.equal(getMcpPathForScope('current_affairs', true), '/mcp/current-affairs');

    const counts = getToolCountsByScope('content_ai');
    assert.ok(counts.all > counts.jobs && counts.jobs > 0);
    assert.ok(counts.current_affairs > 0 && counts.videos > 0 && counts.modules > 0);
    assert.ok(getToolsForTierAndScope('content_ai', 'jobs').some((t) => t.name === 'job_publish_or_update'));
    assert.ok(!getToolsForTierAndScope('content_ai', 'jobs').some((t) => t.name === 'ca_publish_post'));
  });
});

describe('v1.6.1 Permanent Zero-Re-Auth Cloud Run Cold-Start Survival & Non-Rotating Refresh', () => {
  it('survives complete ephemeral disk wipe (Cloud Run 25-min cold start) for oat_v2, ort_v2, cp_ai_v2, ac_v2, and own_v2 when OWNER_SESSION_SECRET is set', async () => {
    const { extractBearerToken, normalizeApiKeyInput } = await import('../server/services/authService');
    const prevSecret = process.env.OWNER_SESSION_SECRET;
    process.env.OWNER_SESSION_SECRET = 'nexgenera_test_cloudrun_secret_2026_strong_key';
    const dirA = fs.mkdtempSync(path.join(os.tmpdir(), 'nexgen-v161-a-'));
    const dirB = fs.mkdtempSync(path.join(os.tmpdir(), 'nexgen-v161-b-'));
    const dirC = fs.mkdtempSync(path.join(os.tmpdir(), 'nexgen-v161-c-'));

    try {
      const authInstanceA = new AuthService(dirA);
      assert.equal(authInstanceA.getAuthPersistenceHealth().coldStartProof, true);
      assert.equal(authInstanceA.getAuthPersistenceHealth().signingSource, 'env_session_secret');

      const claim = authInstanceA.claimInitialOwnerPin('MasterPin#2026');
      assert.equal(claim.ok, true);
      const ownerToken = claim.token!;
      assert.ok(ownerToken.startsWith('own_v2.'));

      const created = authInstanceA.createApiKey({
        label: 'Gemini Persistent CA',
        tier: 'master_dev',
        tabScope: 'current_affairs',
        expiryHours: null,
        baseUrl: 'https://nexgenera.ai.studio',
      });
      const rawKey = created.connector.bearerToken;
      assert.ok(rawKey.startsWith('cp_dev_v2.'));

      // Case-insensitive Bearer header & pasted URL/Bearer normalization
      assert.equal(extractBearerToken(`bearer ${rawKey}`), rawKey);
      assert.equal(extractBearerToken(`BEARER   ${rawKey} `), rawKey);
      assert.equal(normalizeApiKeyInput(`Bearer ${rawKey}`), rawKey);
      assert.equal(
        normalizeApiKeyInput(`https://nexgenera.ai.studio/api/mcp/current-affairs?key=${encodeURIComponent(rawKey)}`),
        rawKey
      );

      // Issue PKCE Auth Code on Instance A using pasted Bearer string
      const verifier = 'v161_pkce_verifier_secret_string_abcdef123456';
      const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
      const codeRes = authInstanceA.createAuthorizationCode({
        clientId: 'dcr_gemini_cross_instance',
        redirectUri: 'https://gemini.google.com/oauth/callback',
        codeChallenge: challenge,
        codeChallengeMethod: 'S256',
        apiKeyRaw: `Bearer ${rawKey}`,
      });
      assert.equal(codeRes.ok, true);
      assert.ok(codeRes.code?.startsWith('ac_v2.'));

      // EXCHANGE AUTH CODE ON COMPLETELY EMPTY INSTANCE B (Multi-instance Cloud Run!)
      const authInstanceB = new AuthService(dirB);
      assert.equal(authInstanceB.verifyOwnerSession(`bearer ${ownerToken}`), true, 'Owner session must survive cold start');

      const tokRes = authInstanceB.exchangeOAuthToken({
        grant_type: 'authorization_code',
        code: codeRes.code,
        redirect_uri: 'https://gemini.google.com/oauth/callback',
        code_verifier: verifier,
      });
      assert.equal(tokRes.status, 200);
      const accessToken = String(tokRes.payload.access_token || '');
      const refreshToken = String(tokRes.payload.refresh_token || '');
      assert.ok(accessToken.startsWith('oat_v2.'));
      assert.ok(refreshToken.startsWith('ort_v2.'));

      // Replaying same auth code must be rejected (single-use JTI)
      const replayRes = authInstanceB.exchangeOAuthToken({
        grant_type: 'authorization_code',
        code: codeRes.code,
        redirect_uri: 'https://gemini.google.com/oauth/callback',
        code_verifier: verifier,
      });
      assert.equal(replayRes.status, 400);

      // SIMULATE 25-MIN CLOUD RUN SCALE-TO-ZERO COLD START ON COMPLETELY EMPTY INSTANCE C!
      const authColdC = new AuthService(dirC);
      const verifiedOAuth = authColdC.verifyMcpAuth({
        authHeader: `bearer ${accessToken}`,
        reportedModel: 'Gemini 2.5 Pro',
      });
      assert.ok(verifiedOAuth, 'oat_v2 access_token MUST authenticate after total disk wipe');
      assert.equal(verifiedOAuth?.keyId, created.record.id);
      assert.equal(verifiedOAuth?.tabScope, 'current_affairs');
      assert.equal(verifiedOAuth?.authMethod, 'oauth');

      // Direct cp_dev_v2 key MUST ALSO work on cold container
      const verifiedKey = authColdC.verifyMcpAuth({ authHeader: `Bearer ${rawKey}` });
      assert.ok(verifiedKey, 'cp_dev_v2 API key MUST authenticate after total disk wipe');

      // Perpetual Non-Rotating Refresh Token MUST work on cold container & across 15+ consecutive refreshes!
      let lastAccess = accessToken;
      for (let i = 0; i < 15; i++) {
        // Fresh cold container on each refresh simulates expired 15m grace window / cold restarts
        const refDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexgen-v161-ref-'));
        const coldRef = new AuthService(refDir);
        try {
          const refOut = coldRef.exchangeOAuthToken({
            grant_type: 'refresh_token',
            refresh_token: refreshToken,
          });
          assert.equal(refOut.status, 200, `Refresh #${i + 1} must succeed`);
          assert.equal(
            refOut.payload.refresh_token,
            refreshToken,
            'Non-rotating perpetual refresh_token MUST stay identical'
          );
          const nextAccess = String(refOut.payload.access_token || '');
          assert.ok(nextAccess.startsWith('oat_v2.') && nextAccess !== lastAccess);
          lastAccess = nextAccess;
        } finally {
          fs.rmSync(refDir, { recursive: true, force: true });
        }
      }

      // Permanent Terminate MUST instantly block ALL v2 tokens AND export/import revocations safely!
      assert.equal(authColdC.revokeApiKey(created.record.id, false), true);
      assert.equal(authColdC.verifyMcpAuth({ authHeader: `Bearer ${rawKey}` }), null);
      assert.equal(authColdC.verifyMcpAuth({ authHeader: `Bearer ${accessToken}` }), null);
      assert.equal(authColdC.verifyMcpAuth({ authHeader: `Bearer ${lastAccess}` }), null);
      assert.equal(
        authColdC.exchangeOAuthToken({ grant_type: 'refresh_token', refresh_token: refreshToken }).status,
        401
      );

      // Safe auth backup snapshot carries revocation blocklists without any plaintext tokens
      const backupSnap = authColdC.exportSafeAuthSnapshot();
      const rawSnapStr = JSON.stringify(backupSnap);
      assert.ok(!rawSnapStr.includes(rawKey), 'Backup snapshot must never include plaintext Bearer token');
      assert.ok(!rawSnapStr.includes(accessToken), 'Backup snapshot must never include plaintext access token');
      assert.ok(!rawSnapStr.includes(refreshToken), 'Backup snapshot must never include plaintext refresh token');
      assert.ok(backupSnap.revokedKeyIds.includes(created.record.id));

      // Merging backup snapshot onto a brand new cold container enforces Permanent Terminate forever
      const dirD = fs.mkdtempSync(path.join(os.tmpdir(), 'nexgen-v161-d-'));
      try {
        const authColdD = new AuthService(dirD);
        authColdD.mergeSafeAuthSnapshot(backupSnap);
        assert.equal(authColdD.verifyMcpAuth({ authHeader: `Bearer ${rawKey}` }), null);
        assert.equal(authColdD.verifyMcpAuth({ authHeader: `Bearer ${accessToken}` }), null);
        assert.equal(
          authColdD.exchangeOAuthToken({ grant_type: 'refresh_token', refresh_token: refreshToken }).status,
          401
        );
      } finally {
        fs.rmSync(dirD, { recursive: true, force: true });
      }
    } finally {
      if (prevSecret === undefined) delete process.env.OWNER_SESSION_SECRET;
      else process.env.OWNER_SESSION_SECRET = prevSecret;
      fs.rmSync(dirA, { recursive: true, force: true });
      fs.rmSync(dirB, { recursive: true, force: true });
      fs.rmSync(dirC, { recursive: true, force: true });
    }
  });
});

describe('v2.0.0 Master Upgrade Tests', () => {
  it('runPortalSearch handles multi-word queries, exposes dynamicEntries, and returns 2-5 Google-style suggestions with valid URLs', async () => {
    const { runPortalSearch } = await import('../shared/searchEngine');
    const now = new Date().toISOString();
    const jobs = [
      {
        id: 'j_bp',
        slug: 'bihar-police-constable-2026',
        type: 'latest_job',
        titleEn: 'Bihar Police Constable Recruitment 2026',
        titleHi: 'बिहार पुलिस कांस्टेबल भर्ती 2026',
        organizationEn: 'CSBC Bihar',
        organizationHi: 'CSBC बिहार',
        state: 'Bihar',
        category: 'Police',
        summaryEn: 'Apply online for Bihar Police Constable posts.',
        summaryHi: 'बिहार पुलिस कांस्टेबल पदों के लिए ऑनलाइन आवेदन करें।',
        status: 'published',
        createdAt: now,
        updatedAt: now,
        version: 1,
      },
      {
        id: 'j_ssc',
        slug: 'ssc-cgl-admit-card-2026',
        type: 'admit_card',
        titleEn: 'SSC CGL Tier 1 Admit Card 2026',
        titleHi: 'SSC CGL टियर 1 एडमिट कार्ड 2026',
        organizationEn: 'Staff Selection Commission',
        organizationHi: 'कर्मचारी चयन आयोग',
        state: 'All India',
        category: 'SSC',
        summaryEn: 'Download SSC CGL admit card.',
        summaryHi: 'SSC CGL एडमिट कार्ड डाउनलोड करें।',
        status: 'published',
        createdAt: now,
        updatedAt: now,
        version: 1,
      },
    ] as unknown as JobPost[];
    const ca = [
      {
        id: 'ca_ssc',
        slug: 'ssc-exam-calendar-current-affair',
        date: '2026-11-20',
        category: 'National',
        headlineEn: 'SSC Announces Unified Digital Exam Reforms 2026',
        headlineHi: 'SSC ने 2026 के लिए एकीकृत डिजिटल परीक्षा सुधारों की घोषणा की',
        summaryEn: 'Key updates for SSC aspirants.',
        summaryHi: 'SSC अभ्यर्थियों के लिए प्रमुख अपडेट।',
        status: 'published',
        createdAt: now,
        updatedAt: now,
        version: 1,
      },
    ] as unknown as CurrentAffairPost[];
    const dynamicEntries = [
      {
        id: 'de_1',
        moduleId: 'mod_notes',
        moduleKey: 'exam-notes',
        slug: 'ssc-gk-capsule',
        titleEn: 'SSC GK Capsule 2026',
        titleHi: 'SSC GK कैप्सूल 2026',
        summaryEn: 'Quick SSC static GK revision.',
        summaryHi: 'त्वरित SSC GK रिवीजन।',
        status: 'published',
        createdAt: now,
        updatedAt: now,
        version: 1,
      },
    ] as unknown as import('../shared/types').DynamicEntry[];

    const resBihar = runPortalSearch({
      query: 'bihar police',
      jobs,
      currentAffairs: ca,
      videos: [],
      dynamicEntries,
    });
    assert.ok(Array.isArray(resBihar.dynamicEntries), 'dynamicEntries MUST always be an array');
    assert.equal(resBihar.jobs[0]?.slug, 'bihar-police-constable-2026');

    const resSsc = runPortalSearch({
      query: 'ssc',
      jobs,
      currentAffairs: ca,
      videos: [],
      dynamicEntries,
    });
    assert.ok(Array.isArray(resSsc.dynamicEntries));
    assert.equal(resSsc.dynamicEntries.length, 1);
    assert.ok(resSsc.suggestions.length >= 2 && resSsc.suggestions.length <= 5, 'Should return 2-5 suggestions');
    const modSuggestion = resSsc.suggestions.find((s) => s.category === 'module');
    assert.ok(modSuggestion?.url.startsWith('/m/exam-notes/ssc-gk-capsule'), 'Module suggestion URL must use /m/:moduleKey/:slug');
  });

  it('buildAutoRolledUpCompilations builds Weekly/Monthly/Multi-month roll-ups with articles, chunkRanges, monthSlices, and zero duplicates', async () => {
    const { buildAutoRolledUpCompilations, SARVAM_AI_CA_RULES } = await import('../shared/caRollup');
    assert.equal(SARVAM_AI_CA_RULES.dailyHardMergedCap, 25);

    const now = new Date().toISOString();
    const articles: CurrentAffairPost[] = [];
    // Generate 125 unique articles across Oct & Nov 2026 (tests >100 chunk splitting & multi-month slices)
    for (let i = 0; i < 125; i++) {
      const isOct = i >= 65;
      const day = isOct ? String((i % 28) + 1).padStart(2, '0') : String((i % 20) + 1).padStart(2, '0');
      const month = isOct ? '10' : '11';
      articles.push({
        id: `ca_roll_${i}`,
        slug: `ca-roll-item-${i}`,
        date: `2026-${month}-${day}`,
        category: i % 2 === 0 ? 'National' : 'Economy',
        headlineEn: `Verified Brief #${i + 1} for Exam Prep`,
        headlineHi: `परीक्षा तैयारी समाचार #${i + 1}`,
        summaryEn: `Summary detail ${i + 1}`,
        summaryHi: `सारांश विवरण ${i + 1}`,
        mcqs: [
          {
            id: `mcq_${i}`,
            questionEn: `Q${i + 1}?`,
            questionHi: `प्रश्न ${i + 1}?`,
            optionsEn: ['A', 'B', 'C', 'D'],
            optionsHi: ['अ', 'ब', 'स', 'द'],
            correctIndex: 0,
            explanationEn: 'Exp',
            explanationHi: 'व्याख्या',
          },
        ],
        status: 'published',
        createdAt: now,
        updatedAt: now,
        version: 1,
      } as unknown as CurrentAffairPost);
    }

    const allRollups = buildAutoRolledUpCompilations(articles);
    const weekly = allRollups.filter((r) => r.periodType === 'weekly');
    assert.ok(weekly.length >= 1);
    assert.ok(Array.isArray(weekly[0].articles) && weekly[0].articles.length > 0, 'Weekly rollup MUST populate articles array');
    assert.equal(weekly[0].resolvedArticleCount, weekly[0].articles.length);

    const threeMonth = allRollups.filter((r) => r.periodType === '3_months');
    assert.ok(threeMonth.length >= 1);
    const top3m = threeMonth[0];
    assert.equal(top3m.articles.length, 125, 'All 125 unique articles included without duplicates');
    assert.ok(top3m.chunkRanges.some((r) => r.startIndex === 1 && r.endIndex === 50), 'Should include 1-50 chunk');
    assert.ok(top3m.chunkRanges.some((r) => r.startIndex === 1 && r.endIndex === 100), 'Should include 1-100 chunk');
    assert.ok(top3m.chunkRanges.some((r) => r.startIndex === 101 && r.endIndex === 125), 'Should include 101-125 chunk');
    assert.ok(top3m.monthSlices.length >= 2, 'Multi-month rollup should expose monthSlices for Oct & Nov');
  });

  it('sanitizeVerbatimUserHtml strips XSS while preserving styles and clickable photo links; formatSarvamReadableDate formats cleanly', async () => {
    const { sanitizeVerbatimUserHtml, formatSarvamReadableDate } = await import('../shared/caRollup');
    const raw = `<style>.card{color:#111}</style><div onclick="alert(1)"><a href="https://pib.gov.in/news" target="_blank"><img src="https://pib.gov.in/img.jpg" /></a><script>evil()</script></div>`;
    const clean = sanitizeVerbatimUserHtml(raw);
    assert.ok(clean.includes('<style>.card{color:#111}</style>'), 'Preserves safe style block');
    assert.ok(clean.includes('href="https://pib.gov.in/news"'), 'Preserves https anchor');
    assert.ok(clean.includes('<img src="https://pib.gov.in/img.jpg"'), 'Preserves img');
    assert.ok(!clean.includes('<script'), 'Strips script tag');
    assert.ok(!clean.includes('onclick='), 'Strips inline onclick');

    assert.equal(formatSarvamReadableDate('2026-11-09'), '9 November 2026');
    assert.equal(formatSarvamReadableDate('09.11.2026'), '9 November 2026');
  });

  it('validatePhotoAccuracyMetadata blocks >=2 year old photos, warns on 1-year mismatch, and blocks duplicate URLs', async () => {
    const { validatePhotoAccuracyMetadata, normalizePhotoUrlForDedup } = await import('../shared/currentAffairs');

    const oldPhoto = validatePhotoAccuracyMetadata({
      imageUrl: 'https://pib.gov.in/photos/2023/event.jpg',
      imageEventYear: 2023,
      targetDateOrYear: '2026-11-20',
    });
    assert.equal(oldPhoto.accepted, false, '>=2 year old photo must be blocked');

    const oneYearPhoto = validatePhotoAccuracyMetadata({
      imageUrl: 'https://pib.gov.in/photos/2025/event.jpg',
      imageEventYear: 2025,
      targetDateOrYear: '2026-11-20',
    });
    assert.equal(oneYearPhoto.accepted, true, '1-year gap should warn rather than hard-block');
    assert.ok(oneYearPhoto.warnings.some((w) => /year|fresh/i.test(w)), 'Should include 1-year freshness warning');

    const existing = new Set<string>([normalizePhotoUrlForDedup('https://pib.gov.in/photos/2026/unique.jpg')]);
    const dupPhoto = validatePhotoAccuracyMetadata({
      imageUrl: 'https://pib.gov.in/photos/2026/unique.jpg?utm_source=test',
      imageEventYear: 2026,
      targetDateOrYear: '2026-11-20',
      existingNormalizedUrls: existing,
    });
    assert.equal(dupPhoto.accepted, false);
    assert.equal(dupPhoto.duplicateBlocked, true);
  });

  it('PortalDataStore supports 15-day Trash soft-delete/restore, newest-first AI summaries, and Playbook Privacy Shield', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexgen-v200-store-'));
    try {
      const { PortalDataStore } = await import('../server/services/dataStore');
      const store = new PortalDataStore(tmpDir);

      // Soft-delete an existing published job -> enters 15-day Trash -> hidden from public -> 1-click restore
      const initialJobs = store.getAllJobs(false);
      assert.ok(initialJobs.length > 0, 'Seed should contain published jobs');
      const targetJob = initialJobs[0];

      const delRes = store.moderateEntry({
        entityType: 'job',
        identifier: targetJob.id,
        action: 'delete',
        actor: 'Owner',
      });
      assert.equal(delRes.ok, true);
      assert.ok(!store.getAllJobs(false).some((j) => j.id === targetJob.id), 'Soft-deleted job must be hidden from public');

      const trash = store.getTrashItems();
      const trashEntry = trash.find((t) => t.entityId === targetJob.id);
      assert.ok(trashEntry, 'Deleted item must appear in 15-day Trash');
      assert.ok((trashEntry.daysRemaining || 0) >= 14 && (trashEntry.daysRemaining || 0) <= 15);

      const restoreRes = store.restoreFromTrash(trashEntry.id, 'Owner');
      assert.equal(restoreRes.ok, true);
      assert.ok(store.getAllJobs(false).some((j) => j.id === targetJob.id), 'Restored job must return to public list');

      // Record AI Activity Summaries -> newest first
      store.recordAiActivitySummary({
        aiModel: 'ChatGPT',
        keyLabel: 'Jobs Key',
        section: 'jobs',
        summaryText: 'Added 2 SSC jobs',
      });
      store.recordAiActivitySummary({
        aiModel: 'Claude',
        keyLabel: 'Subjects Key',
        section: 'current_affairs',
        summaryText: 'Uploaded 15 daily current affairs briefs',
      });
      const summaries = store.getAiActivitySummaries(10);
      assert.ok(summaries.length >= 2);
      assert.ok(summaries[0].summaryText.includes('15 daily current affairs'));

      // AI Playbook Privacy Shield must reject developer PINs / tokens
      const blocked = store.appendAiPlaybookNote({
        category: 'workflow',
        note: 'Owner login pin: 123456 and token cp_dev_secret',
        aiModel: 'ChatGPT',
      });
      assert.equal(blocked.ok, false);
      assert.ok((blocked.error || '').includes('Privacy Shield'));

      const allowed = store.appendAiPlaybookNote({
        category: 'workflow',
        note: 'Always write readable dates like 9 November 2026 in Current Affairs HTML.',
        aiModel: 'ChatGPT',
      });
      assert.equal(allowed.ok, true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('pingCloudSqlHealth returns structured telemetry and buildOfflineCurrentAffairsHtml obeys all Sarvam AI layout & numbering rules', async () => {
    const { pingCloudSqlHealth } = await import('../src/db/repository');
    const { buildOfflineCurrentAffairsHtml } = await import('../shared/currentAffairs');

    const health = await pingCloudSqlHealth();
    assert.equal(typeof health.configured, 'boolean');
    assert.equal(typeof health.connected, 'boolean');
    assert.equal(typeof health.latencyMs, 'number');

    const html = buildOfflineCurrentAffairsHtml({
      title: 'Weekly Roll-Up Digest',
      subtitle: 'Part 2 (#101–#200)',
      langMode: 'bilingual',
      generatedDate: '2026-11-09',
      startNumber: 101,
      articles: [
        {
          id: 'ca_sarvam_1',
          slug: 'ca-sarvam-1',
          date: '2026-11-09',
          category: 'Science & Tech',
          headlineEn: 'ISRO Launches Next-Gen Navigation Satellite',
          headlineHi: 'इसरो ने अगली पीढ़ी का नेविगेशन उपग्रह लॉन्च किया',
          summaryEn: 'ISRO successfully placed the navigation payload into geostationary transfer orbit.',
          summaryHi: 'इसरो ने नेविगेशन उपग्रह को सफलतापूर्वक कक्षा में स्थापित किया।',
          analysisEn: 'Detailed mission analysis.',
          analysisHi: 'विस्तृत मिशन विश्लेषण।',
          keyTakeawaysEn: ['Indigenous atomic clock onboard'],
          keyTakeawaysHi: ['स्वदेशी परमाणु घड़ी शामिल'],
          staticGkEn: ['ISRO HQ: Bengaluru'],
          staticGkHi: ['इसरो मुख्यालय: बेंगलुरु'],
          examTags: ['UPSC', 'SSC'],
          mcqs: [],
          imageUrl: 'https://pib.gov.in/photos/2026/isro-nav.jpg',
          imageAlt: 'ISRO Launch',
          sourceName: 'PIB',
          sourceUrl: 'https://pib.gov.in/PressReleasePage.aspx?PRID=20261109',
          sourceVerified: true,
          status: 'published',
          aiModel: 'Sarvam AI',
          createdAt: '2026-11-09T00:00:00Z',
          updatedAt: '2026-11-09T00:00:00Z',
          version: 1,
        },
      ],
    });

    assert.ok(html.includes('9 November 2026'), 'Must render Sarvam readable date format');
    assert.ok(html.includes('@media (min-width: 820px)'), 'Must include PC split layout CSS');
    assert.ok(html.includes('href="https://pib.gov.in/PressReleasePage.aspx?PRID=20261109"'), 'Photo must link to official sourceUrl');
    assert.ok(html.includes('loading="lazy"'), 'Photo must be lazy-loaded');
    assert.ok(html.includes('#101'), 'Must preserve continuous startNumber #101 across split parts');
    assert.ok(html.includes('संपूर्ण निचोड़'), 'Must include 2-3 line bottom summary section');
    assert.ok(html.includes('Ai-agent@Rayen'), 'Must include subtle Ai-agent@Rayen credit');
  });

  it('Sarvam Schedule Automation: getIstDateStrings, 5 score tiers, buildStandaloneMockTestHtml, includeMcqs=false separation, and CA daily memory + MCP tools work end-to-end', async () => {
    const {
      getIstDateStrings,
      formatMockScoreTierFeedback,
      SARVAM_AI_CA_RULES,
    } = await import('../shared/caRollup');
    const {
      buildOfflineCurrentAffairsHtml,
      buildStandaloneMockTestHtml,
    } = await import('../shared/currentAffairs');
    const { PortalDataStore } = await import('../server/services/dataStore');
    const { currentAffairsToolsBundle } = await import('../server/mcp/tools/currentAffairsTools');

    // 1) IST Date computation (2026-11-24T20:00:00Z = 2026-11-25 01:30 IST)
    const ist = getIstDateStrings(new Date('2026-11-24T20:00:00Z'));
    assert.equal(ist.todayIso, '2026-11-25');
    assert.equal(ist.yesterdayIso, '2026-11-24');
    assert.equal(ist.todayDdmmyyyy, '25-11-2026');
    assert.equal(ist.yesterdayDdmmyyyy, '24-11-2026');
    assert.equal(ist.todayReadableEn, '25 November 2026');
    assert.equal(ist.last7DaysIso.length, 7);

    // 2) All 5 Score Tiers
    assert.ok(formatMockScoreTierFeedback(95).includes('🏆 Excellent'));
    assert.ok(formatMockScoreTierFeedback(80).includes('👍 Very Good'));
    assert.ok(formatMockScoreTierFeedback(65).includes('📚 Good'));
    assert.ok(formatMockScoreTierFeedback(45).includes('✏️ Practice'));
    assert.ok(formatMockScoreTierFeedback(25).includes('🔄 Revise everything'));

    // 3) Full Sarvam Rulebook sections encoded
    assert.ok(SARVAM_AI_CA_RULES.crossVerificationRounds.startsWith('5-6x'));
    assert.ok(SARVAM_AI_CA_RULES.threeSeparateFilesRule.files.includes('mock_test_DD-MM-YYYY.html'));
    assert.ok(SARVAM_AI_CA_RULES.scheduleAutomationRules.autonomousExecution.includes('NEVER pause to ask clarifying questions'));
    assert.ok(Array.isArray(SARVAM_AI_CA_RULES.faltuBanList) && SARVAM_AI_CA_RULES.faltuBanList.length >= 6);
    assert.ok(SARVAM_AI_CA_RULES.ttsChatRules.rules.length >= 3);

    // 4) Standalone Mock Test HTML (zero CA articles inside, cream CSS, 📌 पूरा रिवीजन, 5 score tiers, Ai-agent@Rayen)
    const mockHtml = buildStandaloneMockTestHtml({
      title: '🎯 आज का Mock Test',
      dateLabel: '25-11-2026',
      langMode: 'bilingual',
      questions: [
        {
          id: 'mq1',
          questionEn: 'Which institution launched the Unified Payments Rail upgrade?',
          questionHi: 'किस संस्थान ने यूनिफाइड पेमेंट्स रेल अपग्रेड लॉन्च किया?',
          optionsEn: ['RBI', 'SEBI', 'NABARD', 'SIDBI'],
          optionsHi: ['RBI', 'SEBI', 'NABARD', 'SIDBI'],
          correctIndex: 0,
          explanationEn: 'RBI launched the upgrade in November 2026.',
          explanationHi: 'RBI ने नवंबर 2026 में यह अपग्रेड लॉन्च किया।',
        },
      ],
    });
    assert.ok(mockHtml.includes('#f5efe4'), 'Mock Test HTML must include cream background');
    assert.ok(mockHtml.includes('@media (max-width:520px)'), 'Mock Test HTML must include mobile media query');
    assert.ok(mockHtml.includes('Submit करें'), 'Mock Test HTML must include Submit करें button');
    assert.ok(mockHtml.includes('📌 पूरा रिवीजन:'), 'Mock Test HTML must include पूरा रिवीजन box');
    assert.ok(mockHtml.includes('🏆 Excellent! आप बिल्कुल तैयार हैं!'), 'Mock Test HTML must embed 5 score tiers');
    assert.ok(mockHtml.includes('Ai-agent@Rayen'), 'Mock Test HTML must include Ai-agent@Rayen credit');
    assert.ok(!mockHtml.includes('ca-article'), 'Standalone Mock Test HTML must contain ZERO CA digest articles');

    // 5) Pure CA Notes HTML with includeMcqs: false (zero Practice MCQs section)
    const caOnlyHtml = buildOfflineCurrentAffairsHtml({
      title: 'Daily Current Affairs — 25 November 2026',
      subtitle: 'Notes Only',
      langMode: 'bilingual',
      includeMcqs: false,
      articles: [
        {
          id: 'ca_only_1',
          slug: 'ca-only-1',
          date: '2026-11-25',
          category: 'Economy',
          headlineEn: 'RBI Launches Rail Upgrade',
          headlineHi: 'RBI ने रेल अपग्रेड लॉन्च किया',
          summaryEn: 'Summary text.',
          summaryHi: 'सारांश टेक्स्ट।',
          mcqs: [
            {
              id: 'm1',
              questionEn: 'Who?',
              questionHi: 'कौन?',
              optionsEn: ['RBI', 'SEBI', 'SIDBI', 'IRDAI'],
              optionsHi: ['RBI', 'SEBI', 'SIDBI', 'IRDAI'],
              correctIndex: 0,
              explanationEn: 'RBI',
              explanationHi: 'RBI',
            },
          ],
          status: 'published',
          aiModel: 'Sarvam AI',
          createdAt: '2026-11-25T00:00:00Z',
          updatedAt: '2026-11-25T00:00:00Z',
          version: 1,
        } as unknown as CurrentAffairPost,
      ],
    });
    assert.ok(!caOnlyHtml.includes('Practice MCQs ('), 'Pure CA HTML with includeMcqs=false must exclude Practice MCQs section');

    // 6) Daily Memory persistence + MCP tools (ca_save_daily_memory, ca_get_daily_schedule_context, ca_get_sarvam_rules)
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexgen-sarvam-mem-'));
    try {
      const store = new PortalDataStore(tmpDir);
      const fakeCtx = {
        store,
        principal: { tier: 'content_ai' as const, label: 'Sarvam Test Agent', keyId: 'k_test', scopes: [] },
      } as unknown as Parameters<typeof currentAffairsToolsBundle.handlers.ca_save_daily_memory>[1];

      const rulesRes = await currentAffairsToolsBundle.handlers.ca_get_sarvam_rules({}, fakeCtx) as { ok: boolean; standard: typeof SARVAM_AI_CA_RULES };
      assert.equal(rulesRes.ok, true);
      assert.ok(rulesRes.standard.crossVerificationRounds.startsWith('5-6x'));

      const saveRes = await currentAffairsToolsBundle.handlers.ca_save_daily_memory(
        {
          date: '2026-11-24',
          markdownContent: '# Memory 24-11-2026\n- RBI launched Unified Payments Rail upgrade.',
          aiModel: 'Sarvam AI',
        },
        fakeCtx
      ) as { ok: boolean; fileName: string; date: string };
      assert.equal(saveRes.ok, true);
      assert.equal(saveRes.fileName, 'memory_24-11-2026.md');
      assert.equal(store.getCaMemoryByDate('2026-11-24')?.fileName, 'memory_24-11-2026.md');

      const ctxRes = await currentAffairsToolsBundle.handlers.ca_get_daily_schedule_context(
        { date: '2026-11-25' },
        fakeCtx
      ) as {
        ok: boolean;
        istDates: { todayIso: string; yesterdayIso: string; expectedFilesToday: string[] };
        previousDayMemory: { found: boolean; fileName?: string; markdownContent?: string };
      };
      assert.equal(ctxRes.ok, true);
      assert.equal(ctxRes.istDates.todayIso, '2026-11-25');
      assert.equal(ctxRes.istDates.yesterdayIso, '2026-11-24');
      assert.ok(ctxRes.istDates.expectedFilesToday.includes('mock_test_25-11-2026.html'));
      assert.equal(ctxRes.previousDayMemory.found, true);
      assert.equal(ctxRes.previousDayMemory.fileName, 'memory_24-11-2026.md');
      assert.ok((ctxRes.previousDayMemory.markdownContent || '').includes('Unified Payments Rail'));
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});



