import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PortalDataStore } from './services/dataStore';
import {
  buildDynamicSeoHead,
  injectDynamicSeoIntoHtml,
  generateSitemapXml,
  generateRobotsTxt,
  generateLlmsTxt,
} from './services/seoService';

test('v3.0 dataStore handles 30 concurrent AI writes safely with coalesced async atomic disk flush', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-v30-concurrency-'));
  const dbPath = path.join(tmpDir, 'v1_portal_store.json');
  const store = new PortalDataStore(tmpDir);

  try {
    const initialCount = store.listWeeklyAuditPrompts({ includeResolved: true, limit: 50 }).totalActive;
    const ops = Array.from({ length: 30 }, (_, i) =>
      Promise.resolve().then(() => {
        store.submitWeeklyAuditPrompt(
          {
            titleEn: `Concurrent Audit #${i + 1}`,
            category: 'portal_upgrade',
            priority: 'high',
            readyPromptText: `Fix audit item #${i + 1}`,
          },
          `Agent-${i + 1}`
        );
      })
    );
    await Promise.all(ops);
    await store.flushPersistenceAsync();

    assert.equal(fs.existsSync(dbPath), true, 'Atomic disk snapshot should exist');
    const persisted = JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
    assert.ok(Array.isArray(persisted.weeklyAuditPrompts));
    assert.equal(persisted.weeklyAuditPrompts.length, initialCount + 30);

    // Latest 5 active limit
    const listed = store.listWeeklyAuditPrompts({ includeResolved: true, limit: 5 });
    assert.equal(listed.active.length, 5);
    assert.equal(listed.totalActive, initialCount + 30);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v3.0 Weekly Audit Prompt lifecycle (open -> copied -> resolved) archives cleanly', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-v30-audit-'));
  const store = new PortalDataStore(tmpDir);

  try {
    const { entry } = store.submitWeeklyAuditPrompt(
      {
        titleEn: 'Fix JB-2 MCP Binding',
        issuesFound: ['JB-2 only had Web Search bound'],
        suggestions: ['Attach NextGenEra Jobs MCP endpoint'],
        readyPromptText: 'Audit JB-2 schedule connector bindings.',
      },
      'Vikram Nair'
    );
    assert.equal(entry.status, 'open');

    const copied = store.markWeeklyAuditPromptStatus(entry.id, 'copied');
    assert.equal(copied?.status, 'copied');
    assert.ok(copied?.copiedAt);

    const resolved = store.markWeeklyAuditPromptStatus(entry.id, 'resolved', 'Applied in v3.0');
    assert.equal(resolved?.status, 'resolved');
    assert.ok(resolved?.resolvedAt);

    const after = store.listWeeklyAuditPrompts({ includeResolved: true, limit: 5 });
    assert.equal(after.active.some((p) => p.id === entry.id), false);
    assert.equal(after.resolved.some((p) => p.id === entry.id), true);
    await store.flushPersistenceAsync();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v3.0 Upcoming -> New Recruitment automatic lifecycle promotion works cleanly', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-v30-promote-'));
  const store = new PortalDataStore(tmpDir);

  try {
    const created = store.upsertJob(
      {
        type: 'upcoming_recruitment',
        sector: 'govt',
        titleEn: 'SSC GD Constable 2026 Expected Recruitment',
        titleHi: 'एसएससी जीडी कांस्टेबल 2026 संभावित भर्ती',
        organizationEn: 'Staff Selection Commission (SSC)',
        summaryEn: 'Expected pre-notification recruitment notice.',
        summaryHi: 'संभावित भर्ती सूचना।',
        officialWebsiteUrl: 'https://ssc.gov.in',
        expectedPreNotification: true,
      },
      'Gemini 2.5 Pro'
    );
    assert.equal(created.job.type, 'upcoming_recruitment');

    const promoted = store.promoteUpcomingJobToNewRecruitment(
      created.job.slug,
      {
        advtNo: 'SSC-GD-2026-01',
        totalVacancies: '45,000 Posts',
        lastDate: '2027-01-31',
        officialNotificationUrl: 'https://ssc.gov.in/api/attachment/uploads/gd2026.pdf',
      },
      'Claude Sonnet 4.5'
    );
    assert.equal(promoted.promoted, true);
    assert.equal(promoted.job?.type, 'new_recruitment');
    assert.equal(promoted.job?.expectedPreNotification, false);
    assert.ok(promoted.job?.promotedFromUpcomingAt);
    assert.equal(promoted.job?.sourceCategoryTag, 'New Recruitment');
    await store.flushPersistenceAsync();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v3.0.1 pre-notification upcoming_recruitment publishes directly and auto-promotes to new_recruitment when official PDF/Apply URL arrives', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-v301-autopromote-'));
  const store = new PortalDataStore(tmpDir);
  store.updateSettings({ publishingMode: 'auto_publish', requireOfficialUrl: true });

  try {
    const preNotif = store.upsertJob(
      {
        type: 'upcoming_recruitment',
        sector: 'govt',
        department: 'Railway',
        titleEn: 'RRB NTPC Graduate Level 2027 Expected Recruitment',
        titleHi: 'आरआरबी एनटीपीसी 2027 संभावित भर्ती',
        organizationEn: 'Railway Recruitment Board (RRB)',
        summaryEn: 'Expected annual railway calendar notification.',
        summaryHi: 'संभावित रेलवे भर्ती कैलेंडर।',
        officialWebsiteUrl: 'https://www.rrbcdg.gov.in',
        expectedPreNotification: true,
      },
      'Gemini 2.5 Pro'
    );
    assert.equal(preNotif.job.type, 'upcoming_recruitment');
    assert.equal(preNotif.job.status, 'published', 'Expected pre-notification upcoming job should publish directly');
    assert.equal(preNotif.job.expectedPreNotification, true);
    assert.equal(preNotif.job.department, 'Railway');

    // Now simulate an AI agent updating the same slug when the official notification PDF drops
    const officialUpdate = store.upsertJob(
      {
        slug: preNotif.job.slug,
        type: 'upcoming_recruitment',
        sector: 'govt',
        titleEn: preNotif.job.titleEn,
        organizationEn: preNotif.job.organizationEn,
        officialNotificationUrl: 'https://www.rrbcdg.gov.in/uploads/cen-ntpc-2027.pdf',
        applyOnlineUrl: 'https://www.rrbapply.gov.in/',
        totalVacancies: '12,000 Posts',
        lastDate: '2027-06-30',
      },
      'Claude Sonnet 4.5'
    );
    assert.equal(officialUpdate.job.type, 'new_recruitment', 'Should auto-promote upcoming_recruitment -> new_recruitment');
    assert.equal(officialUpdate.job.expectedPreNotification, false);
    assert.ok(officialUpdate.job.promotedFromUpcomingAt);
    assert.equal(officialUpdate.job.sourceCategoryTag, 'New Recruitment');
    await store.flushPersistenceAsync();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v3.0.1 SEO service emits @graph JSON-LD, noscript crawler HTML, multi-sector sitemap, AI-friendly robots.txt & /llms.txt', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-v301-seo-'));
  const store = new PortalDataStore(tmpDir);
  const origin = 'https://nexgenera.ai.studio';

  try {
    const homeSeo = buildDynamicSeoHead('/', origin, store);
    assert.ok(homeSeo.headHtml.includes('"@graph"'), 'Home head should contain @graph JSON-LD');
    assert.ok(homeSeo.headHtml.includes('"SearchAction"'), 'Home head should include SearchAction');
    assert.ok(homeSeo.headHtml.includes('"FAQPage"'), 'Home head should include FAQPage schema');
    assert.ok(homeSeo.crawlerFallbackHtml.includes('<noscript>'), 'Home should emit semantic <noscript> crawler fallback');

    const recipesSeo = buildDynamicSeoHead('/ai-hub', origin, store, { tab: 'recipes' });
    assert.ok(recipesSeo.headHtml.includes('"Course"'), 'AI Hub head should include Course schema');
    assert.ok(recipesSeo.headHtml.includes('tab=recipes'), 'AI Hub recipes canonical should preserve tab=recipes');

    const baseHtml =
      '<!doctype html><html><head><title>Old</title><meta name="description" content="Old" /><meta property="og:title" content="Old" /><meta property="og:description" content="Old" /><meta name="twitter:title" content="Old" /><meta name="twitter:description" content="Old" /><!--DYNAMIC_SEO_HEAD--></head><body><div id="root"><!--SSR_SEO_FALLBACK--></div></body></html>';
    const injected = injectDynamicSeoIntoHtml(baseHtml, '/', origin, store);
    assert.ok(injected.includes('<script type="application/ld+json">'));
    assert.ok(injected.includes('<noscript>'));
    assert.equal(injected.includes('<!--SSR_SEO_FALLBACK-->'), false);

    const sitemap = generateSitemapXml(origin, store);
    assert.ok(sitemap.includes('/jobs?sector=govt'));
    assert.ok(sitemap.includes('/jobs?sector=private'));
    assert.ok(sitemap.includes('/jobs?sector=technical'));
    assert.ok(sitemap.includes('/jobs?sector=apprenticeship'));
    assert.ok(sitemap.includes('/ai-hub?tab=recipes'));

    const robots = generateRobotsTxt(origin);
    assert.ok(robots.includes('User-agent: Googlebot'));
    assert.ok(robots.includes('User-agent: OAI-SearchBot'));
    assert.ok(robots.includes('User-agent: PerplexityBot'));
    assert.ok(robots.includes('User-agent: ClaudeBot'));
    assert.ok(robots.includes(`Sitemap: ${origin}/sitemap.xml`));

    const llms = generateLlmsTxt(origin, store);
    assert.ok(llms.includes('# NextGenEra AI Cyber'));
    assert.ok(llms.includes('/ai-hub?tab=recipes'));
    assert.ok(llms.includes('/sitemap.xml'));
    await store.flushPersistenceAsync();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v3.1.0 dataStore enforces RRB NTPC section_wise + default sections, auto-heals legacy mixed NTPC mocks, and synthesizes Weekly Audit agentMistakes prompt', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-v310-core-'));
  const store = new PortalDataStore(tmpDir);

  try {
    // 1. All 15 Exam Boards including IIT-JEE, NEET UG, CLAT hydrate automatically
    const boards = store.getExamBoardFolders();
    assert.ok(boards.some((b) => b.slug === 'iit-jee'));
    assert.ok(boards.some((b) => b.slug === 'neet-ug'));
    assert.ok(boards.some((b) => b.slug === 'clat-law'));

    // 2. Creating RRB NTPC with wrong paperMode='mixed' MUST be enforced to 'section_wise' + 3 official sections
    const sampleQs = Array.from({ length: 10 }, (_, idx) => ({
      id: `q_ntpc_${idx + 1}`,
      questionEn: `NTPC Sample Question ${idx + 1}`,
      questionHi: `NTPC नमूना प्रश्न ${idx + 1}`,
      optionsEn: ['A', 'B', 'C', 'D'],
      optionsHi: ['A', 'B', 'C', 'D'],
      correctIndex: 0,
      explanationEn: 'Exp',
      explanationHi: 'व्याख्या',
    }));
    const createdNtpc = store.upsertCaMockTest(
      {
        titleEn: 'RRB NTPC CBT-1 Official Mock Test 1',
        examCode: 'RRB_NTPC',
        examTag: 'RRB NTPC',
        isFullLength: true,
        mockType: 'full_length_exam',
        paperMode: 'mixed',
        questions: sampleQs,
      },
      'Test AI'
    );
    assert.equal(createdNtpc.mockTest.paperMode, 'section_wise');
    assert.ok(createdNtpc.mockTest.sections && createdNtpc.mockTest.sections.length === 3);

    // 3. Weekly Audit structured agentMistakes + auto-synthesized Master Prompt
    const auditRes = store.submitWeeklyAuditPrompt(
      {
        titleEn: 'Weekly Audit: Mock PaperMode & Photo Quality',
        agentMistakes: [
          {
            agentName: 'Meera Rajput',
            mistakeSummary: 'Uploaded RRB NTPC mock as mixed instead of section_wise',
            repeatCount: 2,
            affectedArea: 'Mock Tests',
          },
        ],
        issuesFound: ['Mobile view zoomed in slightly on HomePage'],
        suggestions: ['Add IIT-JEE, NEET UG, and CLAT boards'],
        relevanceSummary: 'Directly improves competitive exam coverage & CBT accuracy for NextGenEra students.',
      },
      'Owner Supervisor AI'
    );
    assert.equal(auditRes.entry.agentMistakes?.length, 1);
    assert.equal(auditRes.entry.agentMistakes?.[0].repeatCount, 2);
    assert.ok(auditRes.entry.readyPromptText.includes('Meera Rajput'));
    assert.ok(auditRes.entry.readyPromptText.includes('IIT-JEE, NEET UG, and CLAT'));
    await store.flushPersistenceAsync();

    // 4. Simulate legacy corrupted disk state where NTPC mock was saved with paperMode='mixed' and no sections -> verify hydration auto-heals!
    const dbPath = path.join(tmpDir, 'v1_portal_store.json');
    const raw = JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
    const persistedNtpc = raw.caMockTests.find((m: { slug: string }) => m.slug === createdNtpc.mockTest.slug);
    assert.ok(persistedNtpc);
    persistedNtpc.paperMode = 'mixed';
    delete persistedNtpc.sections;
    fs.writeFileSync(dbPath, JSON.stringify(raw));

    const reloadedStore = new PortalDataStore(tmpDir);
    const healed = reloadedStore.getCaMockTests(true).find((m) => m.slug === createdNtpc.mockTest.slug);
    assert.ok(healed);
    assert.equal(healed!.paperMode, 'section_wise');
    assert.ok(healed!.sections && healed!.sections.length === 3);
    await reloadedStore.flushPersistenceAsync();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

