import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDashboardCategoryFreshness,
  pickFreshestTimestamp,
  resolveJobOfficialUrls,
  resolvePublishingStatus,
} from './portalFreshness';
import { getSubjectVisualMeta } from '../src/lib/subjectVisuals';

test('v2.6.2 computeDashboardCategoryFreshness aggregates sarkari_yojana/scholarship into modules, answer_key into results, and subjectStudyItems/mocks into currentAffairs', () => {
  const freshness = computeDashboardCategoryFreshness({
    jobs: [
      {
        type: 'latest_job',
        publishedAt: '2026-12-10T06:00:00.000Z',
        updatedAt: '2026-12-10T06:30:00.000Z',
      },
      {
        type: 'admit_card',
        publishedAt: '2026-12-09T11:00:00.000Z',
        updatedAt: '2026-12-09T11:00:00.000Z',
      },
      {
        type: 'result',
        publishedAt: '2026-11-29T10:00:00.000Z',
        updatedAt: '2026-11-29T10:00:00.000Z',
      },
      {
        type: 'answer_key',
        publishedAt: '2026-12-10T05:15:00.000Z',
        updatedAt: '2026-12-10T05:15:00.000Z',
      },
      {
        type: 'sarkari_yojana',
        publishedAt: '2026-12-10T04:45:00.000Z',
        updatedAt: '2026-12-10T04:45:00.000Z',
      },
    ],
    currentAffairs: [
      { publishedAt: '2026-12-09T09:00:00.000Z', updatedAt: '2026-12-09T09:00:00.000Z' },
    ],
    caMockTests: [
      { updatedAt: '2026-12-10T07:10:00.000Z' },
    ],
    subjectStudyItems: [
      { updatedAt: '2026-12-10T05:00:00.000Z' },
    ],
    videos: [],
    dynamicEntries: [
      { updatedAt: '2026-11-21T08:00:00.000Z' },
    ],
  });

  assert.equal(freshness.latestJobs, '2026-12-10T06:30:00.000Z');
  assert.equal(freshness.admitCards, '2026-12-09T11:00:00.000Z');
  assert.equal(freshness.results, '2026-12-10T05:15:00.000Z');
  assert.equal(freshness.currentAffairs, '2026-12-10T07:10:00.000Z');
  assert.equal(freshness.modules, '2026-12-10T04:45:00.000Z');
  assert.equal(freshness.videos, null);
});

test('v2.6.2 computeDashboardCategoryFreshness falls back to multi-sector jobs when latest_job bucket is empty', () => {
  const freshness = computeDashboardCategoryFreshness({
    jobs: [
      {
        type: 'govt_apprenticeship',
        publishedAt: '2026-12-10T08:00:00.000Z',
        updatedAt: '2026-12-10T08:00:00.000Z',
      },
    ],
    currentAffairs: [],
    videos: [],
    dynamicEntries: [],
  });
  assert.equal(freshness.latestJobs, '2026-12-10T08:00:00.000Z');
  assert.equal(pickFreshestTimestamp([]), null);
});

test('v2.6.2 resolveJobOfficialUrls hydrates top-level URLs from directLinks[], syllabusUrl, and existing duplicate records', () => {
  const fromDirectLinks = resolveJobOfficialUrls({
    directLinks: [
      { label: 'Apply Online Portal', url: 'https://www.rrbapply.gov.in/' },
      { label: 'Official Notification PDF', url: 'https://www.rrbcdg.gov.in/cen-2026.pdf' },
      { label: 'Official Website', url: 'https://www.rrbcdg.gov.in/' },
    ],
  });
  assert.equal(fromDirectLinks.hasVerifiedUrl, true);
  assert.equal(fromDirectLinks.officialWebsiteUrl, 'https://www.rrbcdg.gov.in/');
  assert.equal(fromDirectLinks.applyOnlineUrl, 'https://www.rrbapply.gov.in/');
  assert.equal(fromDirectLinks.officialNotificationUrl, 'https://www.rrbcdg.gov.in/cen-2026.pdf');

  const fromSyllabusOnly = resolveJobOfficialUrls({
    syllabusUrl: 'https://ssc.gov.in/syllabus/cgl-2026.pdf',
  });
  assert.equal(fromSyllabusOnly.hasVerifiedUrl, true);

  const fromExistingDuplicate = resolveJobOfficialUrls({
    existing: {
      officialWebsiteUrl: 'https://bpsc.bih.nic.in/',
    },
  });
  assert.equal(fromExistingDuplicate.hasVerifiedUrl, true);

  const missingAll = resolveJobOfficialUrls({
    officialWebsiteUrl: 'javascript:alert(1)',
    directLinks: [{ label: 'Bad', url: 'not-a-url' }],
  });
  assert.equal(missingAll.hasVerifiedUrl, false);
});

test('v2.6.2 resolvePublishingStatus never traps verified AI posts in draft when auto_publish is ON', () => {
  const autoPublishedDespiteAiDraft = resolvePublishingStatus({
    settings: { publishingMode: 'auto_publish', requireOfficialUrl: true },
    hasOfficialUrl: true,
    requestedStatus: 'draft',
  });
  assert.equal(autoPublishedDespiteAiDraft.status, 'published');

  const explicitOwnerDraftStillHonored = resolvePublishingStatus({
    settings: { publishingMode: 'auto_publish', requireOfficialUrl: true },
    hasOfficialUrl: true,
    requestedStatus: 'draft',
    allowExplicitDraftInAutoPublish: true,
  });
  assert.equal(explicitOwnerDraftStillHonored.status, 'draft');

  const missingUrlRoutedToDraft = resolvePublishingStatus({
    settings: { publishingMode: 'auto_publish', requireOfficialUrl: true },
    hasOfficialUrl: false,
    requestedStatus: 'published',
  });
  assert.equal(missingUrlRoutedToDraft.status, 'draft');
  assert.ok(missingUrlRoutedToDraft.routedToDraftReason?.includes('official source URL'));

  const draftReviewMode = resolvePublishingStatus({
    settings: { publishingMode: 'draft_review', requireOfficialUrl: false },
    hasOfficialUrl: true,
    requestedStatus: 'published',
  });
  assert.equal(draftReviewMode.status, 'draft');

  const archivedAlwaysRespected = resolvePublishingStatus({
    settings: { publishingMode: 'auto_publish', requireOfficialUrl: false },
    hasOfficialUrl: true,
    requestedStatus: 'archived',
  });
  assert.equal(archivedAlwaysRespected.status, 'archived');
});

test('v2.6.2 subjectVisuals returns human-readable badges and topics with zero raw MOD:: or SYS:: code prefixes', () => {
  const slugs = ['physics', 'chemistry', 'biology', 'geography', 'polity', 'history', 'economy', 'reasoning', 'mathematics', 'current-affairs', 'custom-topic'];
  for (const slug of slugs) {
    const meta = getSubjectVisualMeta(slug);
    assert.ok(meta.badgeEn.length > 0 && meta.badgeHi.length > 0);
    assert.equal(meta.badgeEn.includes('MOD::'), false, `${slug} badgeEn must not include MOD::`);
    assert.equal(meta.badgeEn.includes('SYS::'), false, `${slug} badgeEn must not include SYS::`);
    assert.equal(meta.disciplineEn.includes('MOD::'), false);
    assert.ok(meta.focusTopicsEn.length >= 2);
    assert.ok(meta.focusTopicsHi.length >= 2);
  }
});
