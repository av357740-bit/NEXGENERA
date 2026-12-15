import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXPANDED_DEPARTMENT_CATALOG,
  formatMicroDateCaption,
  getJobSourceCategoryTag,
  getSectorDepartments,
  isJobNewWithin48Hours,
  isMirroredIntoLatestUpdates,
  matchJobDepartment,
} from './v30Rules';
import {
  DEFAULT_AI_HUB_MODELS,
  AI_HUB_SUBJECTS,
  DEFAULT_AI_HUB_TOPICS,
  filterAiModels,
  filterAiTopics,
  getAiHubStats,
} from './v30AiHubCatalog';
import { CA_FUNNEL_PUBLISH_MAX, CA_FUNNEL_PUBLISH_MIN } from './v26Rules';

test('v3.0 CA daily funnel rule strictly enforces 15 to 20 high-value items', () => {
  assert.equal(CA_FUNNEL_PUBLISH_MIN, 15);
  assert.equal(CA_FUNNEL_PUBLISH_MAX, 20);
});

test('v3.0 48-hour NEW badge expires automatically after 48 hours', () => {
  const now = Date.parse('2026-12-14T12:00:00Z');
  assert.equal(isJobNewWithin48Hours({ publishedAt: '2026-12-13T12:00:00Z' }, now), true);
  assert.equal(isJobNewWithin48Hours({ publishedAt: '2026-12-12T12:00:01Z' }, now), true);
  assert.equal(isJobNewWithin48Hours({ publishedAt: '2026-12-12T11:59:59Z' }, now), false);
  assert.equal(isJobNewWithin48Hours({ publishedAt: '2026-12-01T00:00:00Z' }, now), false);
});

test('v3.0 4-sector Latest Updates mirroring includes every sub-tab EXCEPT last_date_soon', () => {
  assert.equal(isMirroredIntoLatestUpdates('new_recruitment'), true);
  assert.equal(isMirroredIntoLatestUpdates('upcoming_recruitment'), true);
  assert.equal(isMirroredIntoLatestUpdates('admit_card'), true);
  assert.equal(isMirroredIntoLatestUpdates('result'), true);
  assert.equal(isMirroredIntoLatestUpdates('private_it'), true);
  assert.equal(isMirroredIntoLatestUpdates('tech_govt'), true);
  assert.equal(isMirroredIntoLatestUpdates('govt_apprenticeship'), true);
  assert.equal(isMirroredIntoLatestUpdates('last_date_soon'), false);

  assert.equal(getJobSourceCategoryTag({ type: 'admit_card' }).label, 'Admit Card');
  assert.equal(getJobSourceCategoryTag({ type: 'new_recruitment' }).label, 'New Recruitment');
});

test('v3.0 Expanded Pan-India Department catalog matches Railway, SSC, Banking, IT, PSU across sectors', () => {
  assert.ok(EXPANDED_DEPARTMENT_CATALOG.length >= 18);
  assert.equal(matchJobDepartment({ titleEn: 'RRB NTPC Graduate Level 2026', organizationEn: 'Railway Recruitment Board' }, 'railway'), true);
  assert.equal(matchJobDepartment({ titleEn: 'SSC CGL Tier-1 Notification', organizationEn: 'Staff Selection Commission' }, 'ssc'), true);
  assert.equal(matchJobDepartment({ titleEn: 'TCS Ninja Software Engineer Walk-in', organizationEn: 'TCS', sector: 'private' }, 'it_software_ai'), true);
  assert.equal(getSectorDepartments('govt').length >= 10, true);
  assert.equal(getSectorDepartments('private').length >= 3, true);
});

test('v3.0 Micro-date caption formats clean unboxed Hindi & English dates', () => {
  const hi = formatMicroDateCaption('2026-12-14T10:00:00Z', 'mix');
  const en = formatMicroDateCaption('2026-12-14T10:00:00Z', 'en');
  assert.ok(hi && hi.includes('2026'));
  assert.ok(en && en.includes('2026'));
  assert.equal(formatMicroDateCaption(null, 'en'), null);
});

test('v3.0 Free AI Hub catalog ships 42+ Indian & Global models and 10 subjects x 520 topics', () => {
  const stats = getAiHubStats(DEFAULT_AI_HUB_MODELS, DEFAULT_AI_HUB_TOPICS);
  assert.ok(stats.totalModels >= 42, `Expected >=42 models, got ${stats.totalModels}`);
  assert.ok(stats.indiaModels >= 6, `Expected >=6 Indian models, got ${stats.indiaModels}`);
  assert.equal(AI_HUB_SUBJECTS.length, 10);
  assert.equal(stats.totalTopics, 520);
  assert.ok(stats.readyLessons >= 10, 'Every subject has at least 1 pre-authored starter guide');

  const sarvam = filterAiModels(DEFAULT_AI_HUB_MODELS, { region: 'india', q: 'Sarvam' });
  assert.ok(sarvam.length >= 1);
  const mcpTopics = filterAiTopics(DEFAULT_AI_HUB_TOPICS, { q: 'MCP' });
  assert.ok(mcpTopics.length >= 1);
});
