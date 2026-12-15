import type { ContentStatus, JobPost, PortalSettings } from './types';
import { isValidExternalUrl, sanitizeUrl } from './utils';

export interface TimestampedEntry {
  publishedAt?: string;
  updatedAt?: string;
  createdAt?: string;
}

export interface FreshnessBucketsInput {
  jobs: Array<TimestampedEntry & Pick<JobPost, 'type'>>;
  currentAffairs: TimestampedEntry[];
  caDateDigests?: TimestampedEntry[];
  caCompilations?: TimestampedEntry[];
  caMockTests?: TimestampedEntry[];
  subjectStudyItems?: TimestampedEntry[];
  videos: TimestampedEntry[];
  dynamicEntries: TimestampedEntry[];
}

export interface ComputedDashboardFreshness {
  latestJobs: string | null;
  admitCards: string | null;
  results: string | null;
  currentAffairs: string | null;
  videos: string | null;
  modules: string | null;
}

const LATEST_JOB_TYPES = new Set([
  'latest_job',
  'upcoming_recruitment',
  'offline_jobs',
  'private_it',
  'private_banking',
  'private_remote',
  'private_walkin',
  'private_fresher',
  'private_core',
  'private_sales',
  'tech_govt',
  'tech_private',
  'tech_iti',
  'tech_diploma',
  'tech_btech',
  'govt_apprenticeship',
  'private_apprenticeship',
]);

const RESULT_JOB_TYPES = new Set(['result', 'apprenticeship_result', 'answer_key']);
const SCHEME_JOB_TYPES = new Set(['sarkari_yojana', 'scholarship', 'certificate']);

export function pickFreshestTimestamp(items: TimestampedEntry[]): string | null {
  let bestMs = 0;
  let bestIso: string | null = null;
  for (const item of items) {
    const iso = item.updatedAt || item.publishedAt || item.createdAt;
    if (!iso) continue;
    const ms = Date.parse(iso);
    if (Number.isFinite(ms) && ms > bestMs) {
      bestMs = ms;
      bestIso = iso;
    }
  }
  return bestIso;
}

/**
 * Computes accurate freshest ISO timestamp per Dashboard Quick Access tile:
 * - latestJobs: Latest jobs & recruitments across sectors
 * - admitCards: Admit Cards
 * - results: Exam Results, Apprenticeship Results & Answer Keys
 * - currentAffairs: Exam Prep & CA (daily CA posts, date digests, compilations, mocks, subject study items)
 * - videos: Explainer Videos
 * - modules ("सरकारी योजनाएँ"): Dynamic Module entries + Sarkari Yojana / Scholarship / Certificate jobs
 */
export function computeDashboardCategoryFreshness(input: FreshnessBucketsInput): ComputedDashboardFreshness {
  const allJobs = input.jobs || [];

  const latestJobs =
    pickFreshestTimestamp(allJobs.filter((j) => j.type === 'latest_job')) ||
    pickFreshestTimestamp(allJobs.filter((j) => LATEST_JOB_TYPES.has(j.type))) ||
    pickFreshestTimestamp(allJobs);

  const admitCards = pickFreshestTimestamp(allJobs.filter((j) => j.type === 'admit_card'));

  const results = pickFreshestTimestamp(allJobs.filter((j) => RESULT_JOB_TYPES.has(j.type)));

  const currentAffairs = pickFreshestTimestamp([
    ...(input.currentAffairs || []),
    ...(input.caDateDigests || []),
    ...(input.caCompilations || []),
    ...(input.caMockTests || []),
    ...(input.subjectStudyItems || []),
  ]);

  const videos = pickFreshestTimestamp(input.videos || []);

  const modules = pickFreshestTimestamp([
    ...(input.dynamicEntries || []),
    ...allJobs.filter((j) => SCHEME_JOB_TYPES.has(j.type)),
  ]);

  return {
    latestJobs,
    admitCards,
    results,
    currentAffairs,
    videos,
    modules,
  };
}

export interface JobUrlHydrationInput {
  officialWebsiteUrl?: string;
  officialNotificationUrl?: string;
  applyOnlineUrl?: string;
  syllabusUrl?: string;
  directLinks?: Array<{ label?: string; url?: string }>;
  existing?: {
    officialWebsiteUrl?: string;
    officialNotificationUrl?: string;
    applyOnlineUrl?: string;
    syllabusUrl?: string;
    directLinks?: Array<{ label?: string; url?: string }>;
  } | null;
}

/**
 * Checks ALL official URL fields on a job (including syllabusUrl, directLinks[].url, and existing duplicate URLs)
 * and auto-hydrates missing top-level officialWebsiteUrl from verified directLinks so Auto-Publish never
 * mistakenly traps valid AI-published jobs into Draft Review.
 */
export function resolveJobOfficialUrls(input: JobUrlHydrationInput): {
  officialWebsiteUrl: string;
  officialNotificationUrl: string;
  applyOnlineUrl: string;
  syllabusUrl: string;
  hasVerifiedUrl: boolean;
} {
  let officialWebsiteUrl = sanitizeUrl(input.officialWebsiteUrl);
  let officialNotificationUrl = sanitizeUrl(input.officialNotificationUrl);
  let applyOnlineUrl = sanitizeUrl(input.applyOnlineUrl);
  const syllabusUrl = sanitizeUrl(input.syllabusUrl);

  const directUrls = [
    ...(Array.isArray(input.directLinks) ? input.directLinks : []),
    ...(Array.isArray(input.existing?.directLinks) ? input.existing.directLinks : []),
  ]
    .map((d) => ({
      label: String(d?.label || '').toLowerCase(),
      url: sanitizeUrl(d?.url),
    }))
    .filter((d) => isValidExternalUrl(d.url));

  if (!officialWebsiteUrl && directUrls.length > 0) {
    const websiteMatch =
      directUrls.find((d) => /website/i.test(d.label)) ||
      directUrls.find((d) => /official/i.test(d.label) && !/notification|pdf|advt/i.test(d.label)) ||
      directUrls.find((d) => /portal/i.test(d.label)) ||
      directUrls[0];
    if (websiteMatch) officialWebsiteUrl = websiteMatch.url;
  }
  if (!applyOnlineUrl && directUrls.length > 0) {
    const applyMatch = directUrls.find((d) => /apply|registration|form|online|download|admit|result/i.test(d.label));
    if (applyMatch) applyOnlineUrl = applyMatch.url;
  }
  if (!officialNotificationUrl && directUrls.length > 0) {
    const notifMatch = directUrls.find((d) => /notification|advt|pdf|notice/i.test(d.label));
    if (notifMatch) officialNotificationUrl = notifMatch.url;
  }

  const existingValid =
    isValidExternalUrl(sanitizeUrl(input.existing?.officialWebsiteUrl)) ||
    isValidExternalUrl(sanitizeUrl(input.existing?.officialNotificationUrl)) ||
    isValidExternalUrl(sanitizeUrl(input.existing?.applyOnlineUrl)) ||
    isValidExternalUrl(sanitizeUrl(input.existing?.syllabusUrl));

  const hasVerifiedUrl =
    isValidExternalUrl(officialNotificationUrl) ||
    isValidExternalUrl(officialWebsiteUrl) ||
    isValidExternalUrl(applyOnlineUrl) ||
    isValidExternalUrl(syllabusUrl) ||
    directUrls.length > 0 ||
    existingValid;

  return {
    officialWebsiteUrl,
    officialNotificationUrl,
    applyOnlineUrl,
    syllabusUrl,
    hasVerifiedUrl,
  };
}

/**
 * Resolves publication status cleanly:
 * - Always honors explicit 'archived'
 * - In 'auto_publish' mode, verified AI entries go straight to 'published' (never stuck in Draft Queue even if an AI omitted or defaulted status to 'draft' unless allowExplicitDraftInAutoPublish is true)
 * - In 'draft_review' mode, routes to 'draft' for Owner review
 */
export function resolvePublishingStatus(params: {
  settings: Pick<PortalSettings, 'publishingMode' | 'requireOfficialUrl'>;
  hasOfficialUrl: boolean;
  requestedStatus?: ContentStatus;
  allowExplicitDraftInAutoPublish?: boolean;
}): { status: ContentStatus; routedToDraftReason?: string } {
  const { settings, hasOfficialUrl, requestedStatus, allowExplicitDraftInAutoPublish = false } = params;

  if (requestedStatus === 'archived') {
    return { status: 'archived' };
  }

  if (requestedStatus === 'draft' && (settings.publishingMode !== 'auto_publish' || allowExplicitDraftInAutoPublish)) {
    return {
      status: 'draft',
      routedToDraftReason: 'Requested draft status — placed in Draft Review Queue.',
    };
  }

  if (settings.requireOfficialUrl && !hasOfficialUrl) {
    return {
      status: 'draft',
      routedToDraftReason: 'Missing verified official source URL — routed to Draft Review Queue.',
    };
  }

  if (settings.publishingMode === 'draft_review') {
    return {
      status: 'draft',
      routedToDraftReason: 'Portal is in Draft Review Mode — awaiting Owner approval.',
    };
  }

  return { status: 'published' };
}
