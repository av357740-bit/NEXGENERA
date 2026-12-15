import type { CurrentAffairPost, DynamicEntry, ExplainerVideo, JobPost } from '../../shared/types';
import { normalizeForDedup, parseVideoUrl, sanitizeUrl } from '../../shared/utils';

/**
 * Job Deduplication Engine:
 * Matches existing jobs by:
 * 1. Advertisement Number (advtNo) when non-empty
 * 2. Exact official notification or apply URL
 * 3. Normalized title + organization + year
 */
export function findDuplicateJob(
  existingJobs: JobPost[],
  candidate: {
    id?: string;
    slug?: string;
    advtNo?: string;
    titleEn?: string;
    organizationEn?: string;
    officialNotificationUrl?: string;
    applyOnlineUrl?: string;
    startDate?: string;
  }
): JobPost | null {
  const active = existingJobs.filter((j) => j.status !== 'deleted');

  if (candidate.id) {
    const byId = active.find((j) => j.id === candidate.id);
    if (byId) return byId;
  }

  if (candidate.slug) {
    const bySlug = active.find((j) => j.slug === candidate.slug);
    if (bySlug) return bySlug;
  }

  const candAdvt = normalizeForDedup(candidate.advtNo || '');
  if (candAdvt && candAdvt.length >= 3) {
    const byAdvt = active.find((j) => normalizeForDedup(j.advtNo) === candAdvt);
    if (byAdvt) return byAdvt;
  }

  const candNotifUrl = sanitizeUrl(candidate.officialNotificationUrl).toLowerCase();
  if (candNotifUrl) {
    const byNotif = active.find(
      (j) => sanitizeUrl(j.officialNotificationUrl).toLowerCase() === candNotifUrl
    );
    if (byNotif) return byNotif;
  }

  const candTitle = normalizeForDedup(candidate.titleEn || '');
  const candOrg = normalizeForDedup(candidate.organizationEn || '');
  const candYear = (candidate.startDate || '').slice(0, 4);

  if (candTitle) {
    const byTitleOrg = active.find((j) => {
      const sameTitle = normalizeForDedup(j.titleEn) === candTitle;
      if (!sameTitle) return false;
      if (candOrg && normalizeForDedup(j.organizationEn) !== candOrg) return false;
      if (candYear && /^\d{4}$/.test(candYear) && j.startDate && /^\d{4}/.test(j.startDate)) {
        return j.startDate.slice(0, 4) === candYear;
      }
      return true;
    });
    if (byTitleOrg) return byTitleOrg;
  }

  return null;
}

/**
 * Current Affairs Deduplication Engine:
 * Matches by date + normalizedHeadline OR exact sourceUrl + date.
 */
export function findDuplicateCurrentAffair(
  existingPosts: CurrentAffairPost[],
  candidate: {
    id?: string;
    slug?: string;
    date?: string;
    headlineEn?: string;
    sourceUrl?: string;
  }
): CurrentAffairPost | null {
  const active = existingPosts.filter((p) => p.status !== 'deleted');
  if (candidate.id) {
    const byId = active.find((p) => p.id === candidate.id);
    if (byId) return byId;
  }
  if (candidate.slug) {
    const bySlug = active.find((p) => p.slug === candidate.slug);
    if (bySlug) return bySlug;
  }

  const candDate = (candidate.date || '').trim();
  const candHeadline = normalizeForDedup(candidate.headlineEn || '');
  const candUrl = sanitizeUrl(candidate.sourceUrl).toLowerCase();

  for (const post of active) {
    if (candHeadline && normalizeForDedup(post.headlineEn) === candHeadline) {
      if (!candDate || post.date === candDate) return post;
    }
    if (candUrl && sanitizeUrl(post.sourceUrl).toLowerCase() === candUrl) {
      if (!candDate || post.date === candDate) return post;
    }
  }
  return null;
}

/**
 * Explainer Video Deduplication Engine:
 * Matches by normalized videoId (YouTube/Vimeo ID) OR slug.
 */
export function findDuplicateVideo(
  existingVideos: ExplainerVideo[],
  candidate: {
    id?: string;
    slug?: string;
    videoUrl?: string;
    videoId?: string;
  }
): ExplainerVideo | null {
  const active = existingVideos.filter((v) => v.status !== 'deleted');
  if (candidate.id) {
    const byId = active.find((v) => v.id === candidate.id);
    if (byId) return byId;
  }
  if (candidate.slug) {
    const bySlug = active.find((v) => v.slug === candidate.slug);
    if (bySlug) return bySlug;
  }
  const parsed = candidate.videoUrl ? parseVideoUrl(candidate.videoUrl) : null;
  const candVideoId = (candidate.videoId || parsed?.videoId || '').trim();
  if (candVideoId) {
    const byVid = active.find((v) => v.videoId === candVideoId);
    if (byVid) return byVid;
  }
  return null;
}

/**
 * Dynamic Module Entry Deduplication Engine.
 */
export function findDuplicateDynamicEntry(
  existingEntries: DynamicEntry[],
  candidate: { id?: string; moduleKey: string; slug?: string; titleEn?: string; officialUrl?: string }
): DynamicEntry | null {
  const active = existingEntries.filter(
    (e) => e.status !== 'deleted' && e.moduleKey === candidate.moduleKey
  );
  if (candidate.id) {
    const byId = active.find((e) => e.id === candidate.id);
    if (byId) return byId;
  }
  if (candidate.slug) {
    const bySlug = active.find((e) => e.slug === candidate.slug);
    if (bySlug) return bySlug;
  }
  const normTitle = normalizeForDedup(candidate.titleEn || '');
  if (normTitle) {
    const byTitle = active.find((e) => normalizeForDedup(e.titleEn) === normTitle);
    if (byTitle) return byTitle;
  }
  const candUrl = sanitizeUrl(candidate.officialUrl).toLowerCase();
  if (candUrl) {
    const byUrl = active.find((e) => sanitizeUrl(e.officialUrl).toLowerCase() === candUrl);
    if (byUrl) return byUrl;
  }
  return null;
}
