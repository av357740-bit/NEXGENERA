import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CA_DAILY_HARD_CAP,
  CA_DAILY_TARGET,
  DAILY_CA_HARD_CAP,
  DAILY_CA_TARGET,
  evaluateDailyCaCap,
  injectA4PrintCssIfMissing,
  renderMathToStandaloneHtml,
  resolveActiveTeamMemberId,
  sanitizeFigureSvg,
  scanVerbatimHtmlForStaleYears,
  snapDateToFixedWeekBlock,
  snapWeeklyRangeToFixedBlock,
} from './v24Rules';
import { getToolsForTierAndScope } from '../server/mcp/tools';
import { NEXTGENERA_TEAM_DIRECTORY } from './teamDirectory';

test('sanitizeFigureSvg preserves safe geometry SVG and strips XSS payloads', () => {
  const safeSvg =
    '<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg"><polygon points="120,16 28,144 212,144" fill="none" stroke="#007DA8" stroke-width="2.5"/><text x="120" y="12">A</text></svg>';
  const cleanedSafe = sanitizeFigureSvg(safeSvg);
  assert.ok(cleanedSafe, 'Safe SVG should be preserved');
  assert.ok(cleanedSafe.includes('<polygon'));
  assert.ok(cleanedSafe.includes('<text'));

  const maliciousSvg =
    '<svg viewBox="0 0 100 100" onload="alert(1)"><script>alert(2)</script><foreignObject><div>evil</div></foreignObject><a href="javascript:alert(3)"><rect width="50" height="50"/></a></svg>';
  const cleanedMalicious = sanitizeFigureSvg(maliciousSvg);
  assert.ok(cleanedMalicious, 'Malicious SVG wrapper should be sanitized rather than executing');
  assert.ok(!/script/i.test(cleanedMalicious), 'Must strip <script>');
  assert.ok(!/onload=/i.test(cleanedMalicious), 'Must strip inline event handlers');
  assert.ok(!/foreignObject/i.test(cleanedMalicious), 'Must strip <foreignObject>');
  assert.ok(!/javascript:/i.test(cleanedMalicious), 'Must strip javascript: hrefs');

  assert.equal(sanitizeFigureSvg('<div>Not an SVG</div>'), '');
});

test('Fixed 4-Week Current Affairs system snaps every date cleanly to 1-7, 8-14, 15-21, 22-End', () => {
  const w1 = snapDateToFixedWeekBlock('2026-11-05')!;
  assert.equal(w1.weekNumber, 1);
  assert.equal(w1.startDate, '2026-11-01');
  assert.equal(w1.endDate, '2026-11-07');
  assert.equal(w1.slug, 'weekly-2026-11-w1');

  const w2 = snapDateToFixedWeekBlock('2026-11-12')!;
  assert.equal(w2.weekNumber, 2);
  assert.equal(w2.startDate, '2026-11-08');
  assert.equal(w2.endDate, '2026-11-14');

  const w3 = snapDateToFixedWeekBlock('2026-11-21')!;
  assert.equal(w3.weekNumber, 3);
  assert.equal(w3.startDate, '2026-11-15');
  assert.equal(w3.endDate, '2026-11-21');

  // Verify sliding windows (22-30 and 23-31) collapse to the EXACT same Week 4 block!
  const slidingA = snapWeeklyRangeToFixedBlock('2026-10-22', '2026-10-30')!;
  const slidingB = snapWeeklyRangeToFixedBlock('2026-10-23', '2026-10-31')!;
  assert.equal(slidingA.weekNumber, 4);
  assert.equal(slidingA.startDate, '2026-10-22');
  assert.equal(slidingA.endDate, '2026-10-31');
  assert.equal(slidingA.slug, slidingB.slug);

  // Verify leap-year February ends on 29
  const leapFeb = snapDateToFixedWeekBlock('2024-02-26')!;
  assert.equal(leapFeb.weekNumber, 4);
  assert.equal(leapFeb.startDate, '2024-02-22');
  assert.equal(leapFeb.endDate, '2024-02-29');
});

test('evaluateDailyCaCap enforces target 20, hard cap 22, filters by date, and sorts lowest-priority replace candidates', () => {
  assert.equal(CA_DAILY_TARGET, 20);
  assert.equal(CA_DAILY_HARD_CAP, 22);
  assert.equal(DAILY_CA_TARGET, 20);
  assert.equal(DAILY_CA_HARD_CAP, 22);

  const makePosts = (count: number) =>
    Array.from({ length: count }, (_, i) => ({
      slug: `ca-2026-11-27-item-${i + 1}`,
      date: '2026-11-27',
      headlineEn: `News Item ${i + 1}`,
      category: i % 3 === 0 ? 'National' : 'Miscellaneous',
      importanceRank: i === 4 ? 95 : i + 1,
      important: i !== 4,
      status: 'published' as const,
    }));

  const under = evaluateDailyCaCap(
    [
      ...makePosts(15),
      // Extra post on another date must NOT count towards 2026-11-27!
      {
        slug: 'ca-2026-11-26-other',
        date: '2026-11-26',
        headlineEn: 'Yesterday Item',
        category: 'National',
        importanceRank: 1,
        important: true,
        status: 'published',
      },
    ],
    '2026-11-27'
  );
  assert.equal(under.status, 'ok');
  assert.equal(under.existingCount, 15);
  assert.equal(under.hardCapReached, false);

  const warn = evaluateDailyCaCap(makePosts(20), '2026-11-27');
  assert.equal(warn.status, 'warning_near_cap');
  assert.equal(warn.hardCapReached, false);
  assert.equal(warn.remainingBeforeHardCap, 2);

  const blocked = evaluateDailyCaCap(makePosts(22), '2026-11-27');
  assert.equal(blocked.status, 'hard_cap_reached');
  assert.equal(blocked.hardCapReached, true);
  assert.equal(blocked.remainingBeforeHardCap, 0);
  assert.equal(blocked.priorityCandidatesToReplace[0].slug, 'ca-2026-11-27-item-5');
});

test('resolveActiveTeamMemberId accurately resolves single, explicit hint, and multi-team section auto-detection', () => {
  // Single member assigned
  assert.equal(
    resolveActiveTeamMemberId(['raghav-singh'], {
      toolName: 'job_publish_or_update',
      section: 'jobs',
    }),
    'raghav-singh'
  );

  // Explicit team code hint wins when in assigned list
  assert.equal(
    resolveActiveTeamMemberId(['owner-fpo', 'raghav-singh', 'aditya-rao'], {
      toolName: 'ca_publish_post',
      section: 'current_affairs',
      explicitTeamCode: 'GJM',
    }),
    'raghav-singh'
  );

  // Multi-team auto-detect picks CA member for ca_* tools and Maths/Reasoning member for maths subject
  assert.equal(
    resolveActiveTeamMemberId(['raghav-singh', 'aditya-rao', 'vivek-kumar'], {
      toolName: 'ca_publish_post',
      section: 'current_affairs',
    }),
    'aditya-rao'
  );

  assert.equal(
    resolveActiveTeamMemberId(['raghav-singh', 'aditya-rao', 'vivek-kumar'], {
      toolName: 'exam_create_full_length_mock_test',
      section: 'exam_subjects',
      subjectSlug: 'mathematics',
    }),
    'vivek-kumar'
  );

  // Founder portrait path points to user's uploaded asset
  const founder = NEXTGENERA_TEAM_DIRECTORY.find((m) => m.id === 'owner-fpo');
  assert.ok(founder);
  assert.equal(founder!.avatarPath, '/assets/aistudio/Screenshot_20261126_231600_3734c482.jpg');
});

test('7th MCP Scope owner_supervisor exposes audit & Group AI tools while blocking Master Dev destructive tools', () => {
  const supervisorTools = getToolsForTierAndScope('content_ai', 'owner_supervisor');
  const names = new Set(supervisorTools.map((t) => t.name));

  assert.ok(names.has('supervisor_run_quality_audit'), 'Must expose supervisor_run_quality_audit');
  assert.ok(names.has('portal_group_chat_read'), 'Must expose portal_group_chat_read');
  assert.ok(names.has('portal_group_chat_post'), 'Must expose portal_group_chat_post');
  assert.ok(names.has('portal_group_chat_resolve'), 'Must expose portal_group_chat_resolve');
  assert.ok(names.has('portal_mark_schedule_attendance'), 'Must expose portal_mark_schedule_attendance');
  assert.ok(names.has('job_list_posts'), 'Must expose job_list_posts for quality checks');
  assert.ok(names.has('ca_list_posts'), 'Must expose ca_list_posts for quality checks');
  assert.ok(!names.has('portal_rollback_revision'), 'Must block destructive Master Dev rollback tool');
});

test('renderMathToStandaloneHtml renders offline KaTeX MathML and safely escapes prose XSS', () => {
  const html = renderMathToStandaloneHtml('यदि $x + \\frac{1}{x} = 5$ और <script>alert(1)</script> तो $$x^2 + \\frac{1}{x^2} = 23$$');
  assert.ok(html.includes('<math'), 'Must render self-contained MathML for offline HTML & A4 print');
  assert.ok(!html.includes('<script>'), 'Must HTML-escape raw script tags in prose');
  assert.ok(html.includes('&lt;script&gt;'));
});

test('injectA4PrintCssIfMissing injects @page A4 print styles and scanVerbatimHtmlForStaleYears flags stale years', () => {
  const raw = '<!doctype html><html><head><title>CA</title></head><body><h1>IFFI 2025 Goa</h1><p>Award 2025 theme</p></body></html>';
  const enhanced = injectA4PrintCssIfMissing(raw);
  assert.ok(enhanced.includes('@page'), 'Must inject @page A4 print CSS into head');
  assert.equal(injectA4PrintCssIfMissing(enhanced), enhanced, 'Must not double-inject if @page already present');

  const scan = scanVerbatimHtmlForStaleYears(raw, 'date:2026-11-27');
  assert.equal(scan.targetYear, 2026);
  assert.equal(scan.staleYearsFound.length, 1);
  assert.equal(scan.staleYearsFound[0].year, 2025);
  assert.ok(scan.warnings.length > 0, 'Must warn about repeated 2025 references in a 2026 file');
});

