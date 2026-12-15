import type {
  CaPeriodType,
  CaTemplateTheme,
  CurrentAffairPost,
  JobPost,
  PracticeMcq,
} from './types';
import { getJobBoxMeta } from './jobCategories';
import { A4_PRINT_CSS_BLOCK, renderMathToStandaloneHtml, sanitizeFigureSvg } from './v24Rules';
import { BRAND_NAME, BRAND_TAGLINE_EN } from './version';

export type CaSubNavTabId =
  | 'home'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | '3_months'
  | '6_months'
  | '1_year'
  | '1_5_year'
  | '2_year'
  | 'important'
  | 'quiz'
  | 'mock_test'
  | 'download'
  | 'class_notes';

export interface CaSubNavTab {
  id: CaSubNavTabId;
  labelEn: string;
  labelHi: string;
  path: string;
  periodType?: CaPeriodType;
}

export const CA_SUB_NAV_TABS: readonly CaSubNavTab[] = [
  { id: 'home', labelEn: 'Home', labelHi: 'होम', path: '/current-affairs' },
  { id: 'daily', labelEn: 'Daily', labelHi: 'डेली', path: '/current-affairs?tab=daily' },
  {
    id: 'weekly',
    labelEn: 'Weekly',
    labelHi: 'वीकली',
    path: '/current-affairs?tab=weekly',
    periodType: 'weekly',
  },
  {
    id: 'monthly',
    labelEn: 'Monthly',
    labelHi: 'मंथली',
    path: '/current-affairs?tab=monthly',
    periodType: 'monthly',
  },
  {
    id: '3_months',
    labelEn: '3 Months',
    labelHi: '3 माह',
    path: '/current-affairs?tab=3_months',
    periodType: '3_months',
  },
  {
    id: '6_months',
    labelEn: '6 Months',
    labelHi: '6 माह',
    path: '/current-affairs?tab=6_months',
    periodType: '6_months',
  },
  {
    id: '1_year',
    labelEn: '1 Year',
    labelHi: '1 वर्ष',
    path: '/current-affairs?tab=1_year',
    periodType: '1_year',
  },
  {
    id: '1_5_year',
    labelEn: '1.5 Year',
    labelHi: '1.5 वर्ष',
    path: '/current-affairs?tab=1_5_year',
    periodType: '1_5_year',
  },
  {
    id: '2_year',
    labelEn: '2 Year',
    labelHi: '2 वर्ष',
    path: '/current-affairs?tab=2_year',
    periodType: '2_year',
  },
  {
    id: 'important',
    labelEn: 'Important CA',
    labelHi: 'इम्पोर्टेन्ट CA',
    path: '/current-affairs?tab=important',
  },
  { id: 'quiz', labelEn: 'Quiz', labelHi: 'क्विज़', path: '/current-affairs?tab=quiz' },
  {
    id: 'mock_test',
    labelEn: 'Mock Test',
    labelHi: 'मॉक टेस्ट',
    path: '/current-affairs?tab=mock_test',
  },
  {
    id: 'download',
    labelEn: 'Download',
    labelHi: 'डाउनलोड',
    path: '/current-affairs?tab=download',
  },
  {
    id: 'class_notes',
    labelEn: 'Class Notes',
    labelHi: 'क्लास नोट्स',
    path: '/current-affairs?tab=class_notes',
  },
];

export const CA_PERIOD_META: Record<
  CaPeriodType,
  {
    labelEn: string;
    labelHi: string;
    shortEn: string;
    daysBack: number;
    defaultTheme: CaTemplateTheme;
  }
> = {
  weekly: {
    labelEn: 'Weekly Current Affairs',
    labelHi: 'साप्ताहिक करंट अफेयर्स',
    shortEn: 'Weekly Digest',
    daysBack: 7,
    defaultTheme: 'cyan',
  },
  monthly: {
    labelEn: 'Monthly Current Affairs',
    labelHi: 'मासिक करंट अफेयर्स',
    shortEn: 'Monthly Magazine',
    daysBack: 30,
    defaultTheme: 'navy',
  },
  '3_months': {
    labelEn: '3 Months Current Affairs',
    labelHi: 'त्रैमासिक (3 माह) करंट अफेयर्स',
    shortEn: '3 Months Compilation',
    daysBack: 90,
    defaultTheme: 'indigo',
  },
  '6_months': {
    labelEn: '6 Months Current Affairs',
    labelHi: 'छमाही (6 माह) करंट अफेयर्स',
    shortEn: '6 Months Marathon',
    daysBack: 180,
    defaultTheme: 'emerald',
  },
  '1_year': {
    labelEn: '1 Year Current Affairs',
    labelHi: 'वार्षिक (1 वर्ष) करंट अफेयर्स',
    shortEn: '1 Year Annual',
    daysBack: 365,
    defaultTheme: 'amber',
  },
  '1_5_year': {
    labelEn: '1.5 Year Current Affairs',
    labelHi: '1.5 वर्ष करंट अफेयर्स संकलन',
    shortEn: '1.5 Year Master',
    daysBack: 548,
    defaultTheme: 'teal',
  },
  '2_year': {
    labelEn: '2 Year Current Affairs',
    labelHi: '2 वर्ष करंट अफेयर्स संकलन',
    shortEn: '2 Year Complete',
    daysBack: 730,
    defaultTheme: 'rose',
  },
};

export const CA_TOPIC_CATEGORIES: ReadonlyArray<{
  key: string;
  labelEn: string;
  labelHi: string;
}> = [
  { key: 'Polity & Governance', labelEn: 'Polity & Governance', labelHi: 'राजव्यवस्था व शासन' },
  { key: 'Economy & Banking', labelEn: 'Economy & Banking', labelHi: 'अर्थव्यवस्था व बैंकिंग' },
  { key: 'International Relations', labelEn: 'International Relations', labelHi: 'अंतरराष्ट्रीय संबंध' },
  { key: 'Environment & Ecology', labelEn: 'Environment & Ecology', labelHi: 'पर्यावरण व पारिस्थितिकी' },
  { key: 'Science & Technology', labelEn: 'Science & Technology', labelHi: 'विज्ञान एवं प्रौद्योगिकी' },
  { key: 'Art & Culture', labelEn: 'Art & Culture', labelHi: 'कला एवं संस्कृति' },
  { key: 'Geography', labelEn: 'Geography', labelHi: 'भूगोल' },
  { key: 'History', labelEn: 'History', labelHi: 'इतिहास' },
  { key: 'National', labelEn: 'National & Schemes', labelHi: 'राष्ट्रीय एवं योजनाएँ' },
  { key: 'Defence', labelEn: 'Defence & Security', labelHi: 'रक्षा एवं सुरक्षा' },
  { key: 'Sports & Awards', labelEn: 'Sports & Awards', labelHi: 'खेल एवं पुरस्कार' },
  { key: 'State PCS', labelEn: 'Prepare For State PCS', labelHi: 'राज्य PCS विशेष' },
];

export const CA_TEMPLATE_PALETTES: Record<
  CaTemplateTheme,
  { from: string; via: string; to: string; accent: string; badgeBg: string }
> = {
  cyan: {
    from: '#001B3A',
    via: '#004E7C',
    to: '#007DA8',
    accent: '#01E8FC',
    badgeBg: 'rgba(1, 232, 252, 0.16)',
  },
  navy: {
    from: '#061533',
    via: '#102A63',
    to: '#1D4ED8',
    accent: '#38BDF8',
    badgeBg: 'rgba(56, 189, 248, 0.16)',
  },
  emerald: {
    from: '#042F2E',
    via: '#065F46',
    to: '#0D9488',
    accent: '#34D399',
    badgeBg: 'rgba(52, 211, 153, 0.16)',
  },
  indigo: {
    from: '#1E1B4B',
    via: '#3730A3',
    to: '#4F46E5',
    accent: '#818CF8',
    badgeBg: 'rgba(129, 140, 248, 0.18)',
  },
  amber: {
    from: '#451A03',
    via: '#92400E',
    to: '#B45309',
    accent: '#FBBF24',
    badgeBg: 'rgba(251, 191, 36, 0.18)',
  },
  rose: {
    from: '#4C0519',
    via: '#9F1239',
    to: '#BE123C',
    accent: '#FB7185',
    badgeBg: 'rgba(251, 113, 133, 0.18)',
  },
  teal: {
    from: '#083344',
    via: '#155E75',
    to: '#0E7490',
    accent: '#22D3EE',
    badgeBg: 'rgba(34, 211, 238, 0.18)',
  },
};

export function pickThemeForDate(dateStr: string): CaTemplateTheme {
  const themes: CaTemplateTheme[] = ['cyan', 'navy', 'teal', 'indigo', 'emerald'];
  let sum = 0;
  for (let i = 0; i < dateStr.length; i += 1) {
    sum += dateStr.charCodeAt(i);
  }
  return themes[sum % themes.length];
}

export function formatReadableDigestDate(dateStr: string, lang: 'mix' | 'en' | 'hi' = 'en'): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim());
  if (!m) return dateStr || '';
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(dt.getTime())) return dateStr;
  return new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

/**
 * Website-Wide 100% Related Photo Validator & Batch Completion Auditor
 * (shared across Current Affairs, Jobs Hub, Compilations, Date Digests, and Videos MCP tools).
 */
export interface PhotoVerificationAudit {
  accepted: boolean;
  warnings: string[];
  blockedReason?: string;
  duplicateBlocked?: boolean;
  normalizedUrl?: string;
}

export interface BatchPhotoCompletionAudit {
  totalItems: number;
  withPhoto: number;
  missingPhotoCount: number;
  duplicatePhotoCount: number;
  completionPct: number;
  complete: boolean;
  missingSlugs: string[];
  duplicateSlugs: string[];
  actionRequired: string | null;
}

const BANNED_GENERIC_STOCK_HOSTS = [
  'unsplash.com',
  'images.unsplash.com',
  'picsum.photos',
  'placeholder.com',
  'via.placeholder.com',
  'placehold.co',
  'dummyimage.com',
  'lorempixel.com',
];

/**
 * Light ~2% extreme-watermark exception ONLY: blatant paid-agency watermarked preview hosts.
 * When matched, AI MUST skip ONLY that watermarked URL and IMMEDIATELY pick an alternate clean latest photo
 * from anywhere on the internet — NEVER leave any card photo-less or reuse another post's photo!
 */
const HEAVY_WATERMARK_AGENCY_HOSTS = [
  'shutterstock.com',
  'gettyimages.com',
  'gettyimages.in',
  'alamy.com',
  'istockphoto.com',
  'dreamstime.com',
  '123rf.com',
  'depositphotos.com',
];

const PHOTO_TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'fbclid',
  'gclid',
  'ref',
  'source',
  'w',
  'h',
  'width',
  'height',
  'quality',
  'q',
  'fit',
  'auto',
  'fm',
  'dpr',
  'resize',
]);

/**
 * Normalizes a photo URL so minor tracking/resize query params or http/https differences
 * cannot bypass our anti-duplicate photo shield.
 */
export function normalizePhotoUrlForDedup(rawUrl?: string | null): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    const pathname = u.pathname.replace(/\/+$/, '').toLowerCase();
    const keptParams: string[] = [];
    u.searchParams.forEach((val, key) => {
      if (!PHOTO_TRACKING_PARAMS.has(key.toLowerCase())) {
        keptParams.push(`${key.toLowerCase()}=${val.trim()}`);
      }
    });
    keptParams.sort();
    const query = keptParams.length > 0 ? `?${keptParams.join('&')}` : '';
    return `${host}${pathname}${query}`;
  } catch {
    return trimmed.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
  }
}

export function validatePhotoAccuracyMetadata(input: {
  imageUrl?: string;
  imageEventYear?: number;
  imageVerifiedRelevance?: boolean;
  targetDateOrYear?: string | number;
  existingNormalizedUrls?: Set<string>;
  requirePhoto?: boolean;
}): PhotoVerificationAudit {
  const url = String(input.imageUrl || '').trim();
  if (!url) {
    if (input.requirePhoto) {
      return {
        accepted: false,
        warnings: [],
        blockedReason:
          'STRICT MANDATORY PHOTO REQUIRED: Every job/recruitment MUST include a unique, real, latest, topic-related direct HTTPS imageUrl (official board/ministry/PIB/Wikimedia Commons/clean editorial photo). Do NOT omit imageUrl — fetch a verified related photo URL and pass it in `imageUrl`.',
      };
    }
    return {
      accepted: true,
      warnings: [
        'MISSING PHOTO: Every single card MUST include a unique, real, latest, topic-related HTTPS imageUrl (100% completion mandatory — zero copyright excuses!). Search the web (PIB, DD News, Ministry/Official sites, ISRO, RBI, UN/UNESCO, Wikimedia Commons, clean editorial news) and attach a unique photo immediately.',
      ],
    };
  }

  const warnings: string[] = [];
  if (url.startsWith('/assets/')) {
    if (!/\.(?:png|jpe?g|webp|svg|avif|gif)$/i.test(url.split('?')[0])) {
      return {
        accepted: false,
        warnings: [],
        blockedReason: 'Local /assets/ photo path must point to a valid image file (.png/.jpg/.webp/.svg).',
      };
    }
    if (input.existingNormalizedUrls) {
      const normalizedLocal = normalizePhotoUrlForDedup(url);
      if (normalizedLocal && input.existingNormalizedUrls.has(normalizedLocal)) {
        return {
          accepted: false,
          warnings: [],
          blockedReason:
            'DUPLICATE PHOTO REJECTED: This local asset URL is already used on another card. Every card must have a unique image.',
        };
      }
    }
    return { accepted: true, warnings };
  }

  let host = '';
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      return {
        accepted: false,
        warnings: [],
        blockedReason:
          'imageUrl must use https:// (non-HTTP schemes rejected). Supply a unique, latest, topic-related HTTPS photo URL.',
      };
    }
    host = parsedUrl.hostname.toLowerCase();
  } catch {
    return {
      accepted: false,
      warnings: [],
      blockedReason:
        'imageUrl is not a valid URL. Supply a valid direct HTTPS photo URL from an official, institutional, Wikimedia, or clean editorial news source.',
    };
  }

  // Block bare homepage URLs (e.g. https://pib.gov.in/) or obvious webpage/social links passed as imageUrl
  const cleanPathname = parsedUrl.pathname.replace(/\/+$/, '');
  if (!cleanPathname && !parsedUrl.search) {
    return {
      accepted: false,
      warnings: [],
      blockedReason:
        'BARE HOMEPAGE URL REJECTED AS PHOTO: imageUrl points to a website homepage instead of an actual image file. Pass a direct HTTPS photo URL (e.g., .jpg/.jpeg/.png/.webp or real image CDN URL) matching this exact topic.',
    };
  }
  if (/\.(?:html?|php|aspx?|jsp|pdf)$/i.test(cleanPathname)) {
    return {
      accepted: false,
      warnings: [],
      blockedReason:
        'WEBPAGE / PDF URL REJECTED AS PHOTO: imageUrl ends with an HTML/PDF page extension instead of a direct image URL. Pass a direct HTTPS photo URL matching this topic.',
    };
  }
  const NON_IMAGE_AGGREGATOR_HOSTS = [
    'sarkariresult.com',
    'freejobalert.com',
    'rojgarresult.com',
    'youtube.com',
    'youtu.be',
    't.me',
    'telegram.me',
    'whatsapp.com',
    'example.com',
    'example.org',
    'dummyimage.com',
    'placehold.co',
    'placehold.it',
    'via.placeholder.com',
  ];
  if (NON_IMAGE_AGGREGATOR_HOSTS.some((bad) => host === bad || host.endsWith(`.${bad}`))) {
    return {
      accepted: false,
      warnings: [],
      blockedReason:
        `UNAUTHENTIC / AGGREGATOR PHOTO HOST BLOCKED (${host}): Never use placeholder, social/video page, or third-party job aggregator URLs as photos. Supply a genuine, direct, topic-related HTTPS photo URL.`,
    };
  }

  if (BANNED_GENERIC_STOCK_HOSTS.some((bad) => host === bad || host.endsWith(`.${bad}`))) {
    return {
      accepted: false,
      warnings: [],
      blockedReason:
        'Generic stock/placeholder URLs (Unsplash/Picsum/Placeholder) are forbidden. Immediately replace with a unique, real, latest topic-related photo URL — DO NOT leave the card without a photo.',
    };
  }

  if (HEAVY_WATERMARK_AGENCY_HOSTS.some((wm) => host === wm || host.endsWith(`.${wm}`))) {
    return {
      accepted: false,
      warnings: [],
      blockedReason:
        'Paid-agency watermarked preview detected (e.g. Shutterstock/Getty/Alamy/iStock — ~2% exception). Skip ONLY this watermarked URL and IMMEDIATELY search an alternate clean unique photo from anywhere on the internet (PIB, official portals, ISRO/RBI/UN, Wikimedia Commons, or clean news thumbnails) — NEVER leave the card without a photo.',
    };
  }

  const normalizedUrl = normalizePhotoUrlForDedup(url);
  if (input.existingNormalizedUrls && normalizedUrl && input.existingNormalizedUrls.has(normalizedUrl)) {
    return {
      accepted: false,
      warnings: [],
      duplicateBlocked: true,
      normalizedUrl,
      blockedReason:
        'DUPLICATE PHOTO BLOCKED: This exact imageUrl is already used by another post! NEVER repeat or reuse the same photo across multiple cards. The internet has millions of topic-specific photos — immediately find a distinct, unique, topic-related HTTPS photo for THIS specific item.',
    };
  }

  const targetYearMatch = String(input.targetDateOrYear || '').match(/\b(20\d{2})\b/);
  const targetYear = targetYearMatch ? Number(targetYearMatch[1]) : new Date().getUTCFullYear();

  // Check explicit imageEventYear or 4-digit year embedded in URL path
  let detectedYear =
    typeof input.imageEventYear === 'number' && Number.isFinite(input.imageEventYear)
      ? input.imageEventYear
      : undefined;

  if (!detectedYear) {
    const urlYearMatches = Array.from(url.matchAll(/\/(20\d{2})(?:\/|-|_)/g)).map((m) => Number(m[1]));
    if (urlYearMatches.length > 0) {
      detectedYear = Math.max(...urlYearMatches);
    }
  }

  if (detectedYear && targetYear - detectedYear >= 2) {
    return {
      accepted: false,
      warnings: [],
      blockedReason: `Outdated event photo detected (photo year ${detectedYear} vs target ${targetYear}). NEVER attach old photos to a ${targetYear} event. Immediately find and attach a unique latest ${targetYear} topic-related photo.`,
    };
  }

  if (detectedYear && detectedYear !== targetYear) {
    warnings.push(
      `Photo Freshness Guard: photo event year (${detectedYear}) differs from article year (${targetYear}). Verify this is the latest authentic ${targetYear} event photo and not a previous edition.`
    );
  }

  if (input.imageVerifiedRelevance === false) {
    return {
      accepted: false,
      warnings: [],
      blockedReason:
        'imageVerifiedRelevance=false — mismatched photo rejected. Immediately search and attach a unique matching latest topic photo.',
    };
  }

  if (input.imageVerifiedRelevance !== true) {
    warnings.push(
      'Tip: Also pass imageOverlayText (short crisp headline/caption rendered cleanly over the photo) and imageVerifiedRelevance=true.'
    );
  }

  return { accepted: true, warnings, normalizedUrl };
}

/**
 * Audits 100% UNIQUE photo completion on single or bulk MCP publish operations.
 * Guarantees AI models never stop at 13/20 or 14/20 photos AND never repeat duplicate photos across cards.
 */
export function auditBatchPhotoCompletion(
  items: Array<{ slug: string; imageUrl?: string | null; duplicateBlocked?: boolean }>,
  patchToolHint: string
): BatchPhotoCompletionAudit {
  const totalItems = items.length;
  const missingSlugs: string[] = [];
  const duplicateSlugs: string[] = [];
  const seenNormalized = new Set<string>();

  for (const item of items) {
    if (item.duplicateBlocked) {
      duplicateSlugs.push(item.slug);
      continue;
    }
    const u = String(item.imageUrl || '').trim();
    if (!(u.startsWith('https://') || u.startsWith('http://'))) {
      missingSlugs.push(item.slug);
      continue;
    }
    const norm = normalizePhotoUrlForDedup(u);
    if (norm && seenNormalized.has(norm)) {
      duplicateSlugs.push(item.slug);
    } else if (norm) {
      seenNormalized.add(norm);
    }
  }

  const missingPhotoCount = missingSlugs.length;
  const duplicatePhotoCount = duplicateSlugs.length;
  const withPhoto = Math.max(0, totalItems - missingPhotoCount - duplicatePhotoCount);
  const completionPct = totalItems > 0 ? Math.round((withPhoto / totalItems) * 100) : 100;
  const complete = missingPhotoCount === 0 && duplicatePhotoCount === 0;

  const actionParts: string[] = [];
  if (missingPhotoCount > 0) {
    actionParts.push(
      `MISSING PHOTOS (${missingPhotoCount}/${totalItems}): [${missingSlugs.join(', ')}] — 100% of cards MUST have a unique latest topic-related HTTPS photo (ZERO copyright excuses; skip ONLY ~2% heavy paid-agency watermarks and pick another clean source from the internet).`
    );
  }
  if (duplicatePhotoCount > 0) {
    actionParts.push(
      `DUPLICATE PHOTOS BLOCKED (${duplicatePhotoCount}/${totalItems}): [${duplicateSlugs.join(', ')}] — NEVER reuse the same photo URL across multiple cards! Find a distinct, topic-specific photo for each item.`
    );
  }

  return {
    totalItems,
    withPhoto,
    missingPhotoCount,
    duplicatePhotoCount,
    completionPct,
    complete,
    missingSlugs,
    duplicateSlugs,
    actionRequired: complete
      ? null
      : `${actionParts.join(' ')} IMMEDIATELY patch every listed slug using ${patchToolHint} BEFORE finishing your response.`,
  };
}

/**
 * Strict Jobs MCP Minimum Content Depth Auditor (prevents short/lazy AI notices).
 */
export interface JobDepthAuditResult {
  score: number;
  meetsStrictStandard: boolean;
  warnings: string[];
}

export function auditJobContentDepth(job: Partial<JobPost>): JobDepthAuditResult {
  const warnings: string[] = [];
  let points = 0;

  const overviewWords = String(job.overviewEn || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  if (overviewWords >= 90) {
    points += 30;
  } else {
    warnings.push(
      `Detailed Overview is too short (${overviewWords} words). Write at least 90–150+ simple, professional words explaining background, key eligibility, important highlights, and process with zero shortcuts.`
    );
  }

  const salaryCount = Array.isArray(job.salaryStructure) ? job.salaryStructure.length : 0;
  if (salaryCount >= 1) {
    points += 20;
  } else {
    warnings.push(
      'Missing structured salaryStructure rows (post-wise Pay Level & monthly pay scale). Always populate post-wise salaryStructure.'
    );
  }

  const vacancyCount = Array.isArray(job.vacancyBreakdown) ? job.vacancyBreakdown.length : 0;
  if (vacancyCount >= 1) {
    points += 20;
  } else {
    warnings.push(
      'Missing post-wise vacancyBreakdown with eligibility per post. Always provide post-wise vacancy & qualification rows.'
    );
  }

  const datesCount = Array.isArray(job.importantDates) ? job.importantDates.length : 0;
  if (datesCount >= 3) {
    points += 15;
  } else {
    warnings.push('Provide at least 3 structured importantDates (Notification, Start Date, Last Date, Exam Date).');
  }

  const linksCount = Array.isArray(job.directLinks) ? job.directLinks.length : 0;
  if (linksCount >= 3 || (job.applyOnlineUrl && job.officialNotificationUrl && job.officialWebsiteUrl)) {
    points += 15;
  } else {
    warnings.push('Provide detailed directLinks rows (Apply Online, Official Notification PDF, Official Website).');
  }

  return {
    score: points,
    meetsStrictStandard: warnings.length === 0,
    warnings,
  };
}

/**
 * Hierarchical Nested TOC Builder for Job Detail Page.
 */
export interface NestedTocItem {
  id: string;
  label: string;
  children?: Array<{ id: string; label: string }>;
}

export function slugifyAnchorPart(text: string, idx: number): string {
  const clean = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return clean ? `${clean}-${idx}` : `item-${idx}`;
}

export function buildNestedJobToc(params: {
  job: JobPost;
  hasHighlights: boolean;
  salaryRowsCount: number;
  salaryPostNames: string[];
  hasDocuments: boolean;
  hasHowToApply: boolean;
  hasFaqs: boolean;
}): NestedTocItem[] {
  const { job, hasHighlights, salaryRowsCount, salaryPostNames, hasDocuments, hasHowToApply, hasFaqs } = params;
  const box = getJobBoxMeta(job.type);
  const items: NestedTocItem[] = [];

  if (hasHighlights) items.push({ id: 'toc-highlights', label: 'Key Highlights' });
  items.push({ id: 'toc-overview', label: 'Detailed Overview' });
  items.push({ id: 'toc-dates', label: 'Important Dates' });
  items.push({ id: 'toc-fees', label: 'Application Fees' });

  if (salaryRowsCount > 0) {
    const salaryChildren =
      salaryPostNames.length > 1
        ? salaryPostNames.slice(0, 8).map((name, idx) => ({
            id: `toc-salary-${slugifyAnchorPart(name, idx)}`,
            label: name,
          }))
        : undefined;
    items.push({
      id: 'toc-salary',
      label: 'Salary Structure & Pay Scale',
      children: salaryChildren,
    });
  }

  if (job.vacancyBreakdown && job.vacancyBreakdown.length > 0) {
    const postChildren =
      job.vacancyBreakdown.length > 1
        ? job.vacancyBreakdown.slice(0, 8).map((row, idx) => ({
            id: `toc-vacancy-${slugifyAnchorPart(row.postName, idx)}`,
            label: row.postName,
          }))
        : undefined;
    items.push({
      id: 'toc-vacancy',
      label: box.tableHeadingEn,
      children: postChildren,
    });
  }

  if (job.categoryVacancies && job.categoryVacancies.length > 0) {
    items.push({ id: 'toc-category-vacancy', label: 'Category Wise Vacancy' });
  }

  // Nested Age Limit & Qualification sub-headings (always includes Age Limit + Educational Qualification + Post-wise if multi-post)
  const eligibilityChildren: Array<{ id: string; label: string }> = [
    { id: 'toc-eligibility-age', label: 'Age Limit & Relaxation' },
    { id: 'toc-eligibility-qualification', label: 'Educational Qualification' },
  ];
  if (job.vacancyBreakdown && job.vacancyBreakdown.length > 1) {
    eligibilityChildren.push({
      id: 'toc-eligibility-postwise',
      label: 'Post-Wise Qualification Criteria',
    });
  }
  items.push({
    id: 'toc-eligibility',
    label: 'Age Limit & Qualification',
    children: eligibilityChildren,
  });

  if (job.basicRequirements && job.basicRequirements.length > 0) {
    items.push({ id: 'toc-basic-requirements', label: 'Basic Requirements' });
  }
  if (hasDocuments) items.push({ id: 'toc-documents', label: 'Required Documents Checklist' });
  if (job.physicalStandards && job.physicalStandards.length > 0) {
    items.push({ id: 'toc-physical', label: 'Physical Standards (PET / PST)' });
  }
  if (job.selectionProcess && job.selectionProcess.length > 0) {
    items.push({ id: 'toc-selection', label: box.stepsHeadingEn });
  }
  if (job.examPattern && job.examPattern.length > 0) {
    items.push({ id: 'toc-pattern', label: 'Exam Pattern & Syllabus' });
  }
  if (hasHowToApply) items.push({ id: 'toc-how-to-apply', label: 'How to Apply Online Step-by-Step' });
  items.push({ id: 'toc-summary', label: 'Important Summary' });
  items.push({ id: 'toc-direct-links', label: 'Important Official Direct Links' });
  if (hasFaqs) items.push({ id: 'toc-faqs', label: 'Frequently Asked Questions (FAQs)' });

  return items;
}

/**
 * Pure Mock Test Scoring Engine (deterministic & unit-tested).
 */
export interface MockTestScoreResult {
  totalQuestions: number;
  attempted: number;
  correct: number;
  wrong: number;
  unattempted: number;
  positiveMarks: number;
  negativeMarks: number;
  netScore: number;
  maxMarks: number;
  accuracyPct: number;
  percentage: number;
}

export function calculateMockTestScore(
  questions: PracticeMcq[],
  answers: Record<string, number>,
  marksPerQuestion = 2,
  negativeMarkingFraction: 0 | 0.25 | 0.33 = 0.25
): MockTestScoreResult {
  const totalQuestions = questions.length;
  let correct = 0;
  let wrong = 0;
  let unattempted = 0;

  for (const q of questions) {
    const picked = answers[q.id];
    if (typeof picked !== 'number' || picked < 0) {
      unattempted += 1;
    } else if (picked === q.correctIndex) {
      correct += 1;
    } else {
      wrong += 1;
    }
  }

  const attempted = correct + wrong;
  const positiveMarks = Number((correct * marksPerQuestion).toFixed(2));
  const penaltyPerWrong = marksPerQuestion * negativeMarkingFraction;
  const negativeMarks = Number((wrong * penaltyPerWrong).toFixed(2));
  const netScore = Number((positiveMarks - negativeMarks).toFixed(2));
  const maxMarks = Number((totalQuestions * marksPerQuestion).toFixed(2));
  const accuracyPct = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
  const percentage = maxMarks > 0 ? Number(((netScore / maxMarks) * 100).toFixed(1)) : 0;

  return {
    totalQuestions,
    attempted,
    correct,
    wrong,
    unattempted,
    positiveMarks,
    negativeMarks,
    netScore,
    maxMarks,
    accuracyPct,
    percentage,
  };
}

function escapeHtml(text: unknown): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates a clean, self-contained, offline-readable `.html` Current Affairs study digest
 * featuring:
 * - Responsive PC Split Layout (text left + photo right on desktop >= 820px; stacked on mobile)
 * - Clickable source photos (<a href="sourceUrl" target="_blank"><img ... onerror fallback /></a>)
 * - Readable dates ("9 November 2026" — never numeric "09.11.2026")
 * - Continuous sequential numbering across Weekly -> 2 Year compilations & split chunks
 * - Mandatory 2-3 line bottom digest summary ("संपूर्ण निचोड़")
 * - Subtle small-font "Ai-agent@Rayen" attribution in header & footer
 */
export function buildOfflineCurrentAffairsHtml(params: {
  title: string;
  subtitle: string;
  langMode: 'en' | 'hi' | 'bilingual';
  articles: CurrentAffairPost[];
  generatedDate?: string;
  startNumber?: number;
  includeMcqs?: boolean;
  bottomSummaryHi?: string;
  bottomSummaryEn?: string;
}): string {
  const { title, subtitle, langMode, articles } = params;
  const startNumber = Math.max(1, Number(params.startNumber || 1));
  const includeMcqs = params.includeMcqs !== false;

  const formatPrettyDate = (raw?: string): string => {
    const s = String(raw || '').trim();
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return s;
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];
    const mo = Number(m[2]) - 1;
    const dy = Number(m[3]);
    if (mo >= 0 && mo < 12) return `${dy} ${months[mo]} ${m[1]}`;
    return s;
  };

  const genDate = formatPrettyDate(params.generatedDate || new Date().toISOString().slice(0, 10));
  const allMcqs: Array<{ mcq: PracticeMcq; topic: string; headline: string }> = [];
  const uniqueSources = Array.from(
    new Set(articles.map((a) => String(a.sourceName || '').trim()).filter(Boolean))
  ).slice(0, 8);

  const articlesHtml = articles
    .map((art, idx) => {
      const seqNum = startNumber + idx;
      for (const m of art.mcqs || []) {
        allMcqs.push({ mcq: m, topic: art.category, headline: art.headlineEn });
      }
      const showEn = langMode === 'en' || langMode === 'bilingual';
      const showHi = langMode === 'hi' || langMode === 'bilingual';
      const readableArtDate = formatPrettyDate(art.date);

      const takeawaysEn = (art.keyTakeawaysEn || [])
        .map((t) => `<li>${escapeHtml(t)}</li>`)
        .join('');
      const takeawaysHi = (art.keyTakeawaysHi || [])
        .map((t) => `<li>${escapeHtml(t)}</li>`)
        .join('');
      const staticGkItems =
        langMode === 'hi' && art.staticGkHi?.length
          ? art.staticGkHi
          : art.staticGkEn?.length
            ? art.staticGkEn
            : [];

      const clickHref = art.sourceUrl && /^https?:\/\//i.test(art.sourceUrl)
        ? art.sourceUrl
        : art.imageSourcePage && /^https?:\/\//i.test(art.imageSourcePage)
          ? art.imageSourcePage
          : '';
      const photoAlt = art.imageAlt || art.headlineEn;
      const photoCaption = `Source: ${art.sourceName || 'Verified Official Source'} — ${readableArtDate}`;
      const photoHtml = art.imageUrl
        ? `<aside class="ca-media">
            <div class="photo-box">
              ${
                clickHref
                  ? `<a href="${escapeHtml(clickHref)}" target="_blank" rel="noopener noreferrer"><img src="${escapeHtml(art.imageUrl)}" alt="${escapeHtml(photoAlt)}" loading="lazy" onerror="this.style.display='none';this.parentElement.nextElementSibling&&(this.parentElement.nextElementSibling.style.display='block')" /></a>`
                  : `<img src="${escapeHtml(art.imageUrl)}" alt="${escapeHtml(photoAlt)}" loading="lazy" onerror="this.style.display='none'" />`
              }
              <div class="photo-fallback" style="display:none">${escapeHtml(photoAlt)}</div>
              <div class="photo-cap">${escapeHtml(photoCaption)}</div>
            </div>
          </aside>`
        : '';

      return `
      <article class="ca-article${photoHtml ? ' has-photo' : ''}">
        <div class="ca-content">
          <div class="ca-meta">
            <span class="ca-num">#${seqNum}</span>
            <span class="ca-cat">${escapeHtml(art.category)}</span>
            <span class="ca-sep">·</span>
            <span>${escapeHtml(readableArtDate)}</span>
            ${art.examTags?.length ? `<span class="ca-sep">·</span><span>${escapeHtml(art.examTags.join(', '))}</span>` : ''}
          </div>
          <h2>${escapeHtml(showHi && !showEn ? art.headlineHi || art.headlineEn : art.headlineEn)}</h2>
          ${showEn && showHi && art.headlineHi && art.headlineHi !== art.headlineEn ? `<h3 class="hi-title">${escapeHtml(art.headlineHi)}</h3>` : ''}
          ${showEn ? `<p class="lead">${escapeHtml(art.summaryEn)}</p>` : ''}
          ${showHi && art.summaryHi ? `<p class="lead hi">${escapeHtml(art.summaryHi)}</p>` : ''}
          ${showEn && art.analysisEn ? `<div class="analysis"><strong>Detailed Analysis:</strong> ${escapeHtml(art.analysisEn)}</div>` : ''}
          ${showHi && art.analysisHi ? `<div class="analysis hi"><strong>विस्तृत विश्लेषण:</strong> ${escapeHtml(art.analysisHi)}</div>` : ''}
          ${
            showEn && takeawaysEn
              ? `<div class="box"><h4>Key Exam Takeaways</h4><ul>${takeawaysEn}</ul></div>`
              : ''
          }
          ${
            showHi && takeawaysHi
              ? `<div class="box"><h4>प्रमुख परीक्षा बिंदु</h4><ul>${takeawaysHi}</ul></div>`
              : ''
          }
          ${
            staticGkItems.length > 0
              ? `<div class="box static-gk"><h4>Static GK &amp; Facts</h4><ul>${staticGkItems
                  .map((g) => `<li>${escapeHtml(g)}</li>`)
                  .join('')}</ul></div>`
              : ''
          }
          ${
            art.sourceName
              ? `<p class="source">Source: ${escapeHtml(art.sourceName)} — ${escapeHtml(readableArtDate)}</p>`
              : ''
          }
        </div>
        ${photoHtml}
      </article>`;
    })
    .join('\n');

  const topCategories = Array.from(new Set(articles.map((a) => a.category).filter(Boolean))).slice(0, 5);
  const topHiHeadlines = articles
    .slice(0, 3)
    .map((a) => a.headlineHi || a.headlineEn)
    .filter(Boolean);
  const topEnHeadlines = articles
    .slice(0, 3)
    .map((a) => a.headlineEn)
    .filter(Boolean);

  const resolvedSummaryHi =
    params.bottomSummaryHi ||
    `इस संकलन में कुल ${articles.length} परीक्षा-महत्वपूर्ण करंट अफेयर्स शामिल हैं (${topCategories.join(', ')})। प्रमुख विषयों में ${topHiHeadlines.join('; ')} शामिल हैं, जिन्हें Railway, SSC, Banking एवं State Exams के त्वरित रिवीजन के लिए Static GK सहित तैयार किया गया है।`;
  const resolvedSummaryEn =
    params.bottomSummaryEn ||
    `This study digest summarizes ${articles.length} verified exam-focused current affairs covering ${topCategories.join(', ')}. Core highlights include ${topEnHeadlines.join('; ')}, curated with Static GK facts for rapid Railway, SSC, Banking, and State PCS revision.`;

  const bottomDigestHtml =
    articles.length > 0
      ? `<section class="digest-summary">
          <h3>${langMode === 'en' ? 'Quick 2–3 Line Digest Summary' : 'संपूर्ण निचोड़ (2–3 लाइन क्विक रिवीजन)'}</h3>
          ${langMode !== 'en' ? `<p>${escapeHtml(resolvedSummaryHi)}</p>` : ''}
          ${langMode !== 'hi' ? `<p class="en-sub">${escapeHtml(resolvedSummaryEn)}</p>` : ''}
        </section>`
      : '';

  const mcqQuestionsHtml = allMcqs
    .map((entry, idx) => {
      const m = entry.mcq;
      const qText =
        langMode === 'hi'
          ? m.questionHi || m.questionEn
          : langMode === 'bilingual'
            ? `${m.questionEn}${m.questionHi && m.questionHi !== m.questionEn ? ` / ${m.questionHi}` : ''}`
            : m.questionEn;
      const opts = langMode === 'hi' && m.optionsHi?.length ? m.optionsHi : m.optionsEn;
      const optsHtml = (opts || [])
        .map((opt, oIdx) => `<li><strong>(${String.fromCharCode(65 + oIdx)})</strong> ${escapeHtml(opt)}</li>`)
        .join('');
      return `
      <div class="mcq-item">
        <p class="mcq-q"><strong>Q${idx + 1}.</strong> ${escapeHtml(qText)}</p>
        <ol class="mcq-opts">${optsHtml}</ol>
      </div>`;
    })
    .join('\n');

  const answerKeyHtml = allMcqs
    .map((entry, idx) => {
      const m = entry.mcq;
      const letter = String.fromCharCode(65 + Math.max(0, Math.min(3, m.correctIndex)));
      const exp =
        langMode === 'hi'
          ? m.explanationHi || m.explanationEn
          : langMode === 'bilingual'
            ? `${m.explanationEn}${m.explanationHi && m.explanationHi !== m.explanationEn ? ` | ${m.explanationHi}` : ''}`
            : m.explanationEn;
      return `<li><strong>Q${idx + 1}: (${letter})</strong> — ${escapeHtml(exp)}</li>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="${langMode === 'hi' ? 'hi' : 'en'}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)} — ${escapeHtml(BRAND_NAME)}</title>
  <style>
    :root { --brand: #007DA8; --dark: #00122E; --ink: #0F172A; --muted: #475569; --border: #E2E8F0; --bg: #F8FAFC; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans Devanagari", sans-serif; background: var(--bg); color: var(--ink); line-height: 1.65; }
    .wrap { max-width: 1120px; margin: 0 auto; padding: 20px 16px 48px; }
    .banner { background: linear-gradient(120deg, var(--dark) 0%, var(--brand) 100%); color: #fff; padding: 22px 24px; border-radius: 16px; margin-bottom: 22px; }
    .brand { font-size: 12px; font-weight: 800; letter-spacing: 0.04em; color: #01E8FC; text-transform: uppercase; display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
    .agent-mark { font-size: 10.5px; font-weight: 500; text-transform: none; letter-spacing: 0; color: rgba(255,255,255,0.72); }
    .banner h1 { margin: 8px 0 4px; font-size: 24px; line-height: 1.25; }
    .banner p { margin: 0; font-size: 13.5px; color: #E2E8F0; }
    .ca-article { background: #fff; border: 1px solid var(--border); border-radius: 14px; padding: 20px 22px; margin-bottom: 18px; display: block; }
    .ca-media { margin-top: 14px; }
    @media (min-width: 820px) {
      .ca-article.has-photo { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(260px, 0.95fr); gap: 22px; align-items: start; }
      .ca-media { margin-top: 0; position: sticky; top: 16px; }
    }
    .photo-box a { display: block; text-decoration: none; }
    .photo-box img { width: 100%; height: auto; aspect-ratio: 16 / 10; object-fit: cover; display: block; border-radius: 10px; border: 1px solid var(--border); background: #F1F5F9; }
    .photo-fallback { padding: 14px; border-radius: 10px; background: #F1F5F9; color: var(--muted); font-size: 12.5px; border: 1px dashed #CBD5E1; }
    .photo-cap { font-size: 11.5px; color: var(--muted); margin-top: 6px; }
    .ca-meta { font-size: 12px; color: var(--muted); font-weight: 600; margin-bottom: 8px; }
    .ca-num { color: var(--brand); font-weight: 800; margin-right: 6px; }
    .ca-cat { color: #0369A1; }
    .ca-sep { margin: 0 6px; color: #94A3B8; }
    .ca-article h2 { margin: 0 0 6px; font-size: 19px; color: var(--dark); line-height: 1.35; }
    .hi-title { margin: 0 0 10px; font-size: 16px; color: #1E293B; font-weight: 600; }
    .lead { margin: 8px 0; font-size: 14.5px; color: #1E293B; }
    .analysis { margin: 12px 0; padding: 12px 14px; background: #F8FAFC; border: 1px solid var(--border); border-radius: 8px; font-size: 14px; color: #334155; white-space: pre-line; }
    .box { margin: 12px 0; padding: 12px 16px; background: #F0F9FF; border: 1px solid #BAE6FD; border-radius: 8px; }
    .box.static-gk { background: #ECFDF5; border-color: #A7F3D0; }
    .box h4 { margin: 0 0 6px; font-size: 12.5px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--dark); }
    .box ul { margin: 0; padding-left: 18px; font-size: 13.5px; }
    .source { margin: 10px 0 0; font-size: 12px; color: var(--muted); }
    .digest-summary { margin-top: 22px; background: #FFFBEB; border: 1.5px solid #FDE68A; border-left: 5px solid #D97706; border-radius: 12px; padding: 16px 20px; }
    .digest-summary h3 { margin: 0 0 6px; font-size: 15px; color: #92400E; }
    .digest-summary p { margin: 4px 0 0; font-size: 13.5px; color: #451A03; }
    .digest-summary p.en-sub { color: #78350F; font-size: 13px; }
    .section-card { background: #fff; border: 1px solid var(--border); border-radius: 12px; padding: 20px 22px; margin-top: 24px; }
    .section-card h2 { margin: 0 0 14px; font-size: 20px; color: var(--dark); border-bottom: 2px solid var(--brand); padding-bottom: 8px; }
    .mcq-item { padding: 12px 0; border-bottom: 1px solid var(--border); }
    .mcq-item:last-child { border-bottom: none; }
    .mcq-q { margin: 0 0 8px; font-size: 14.5px; }
    .mcq-opts { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 6px 14px; font-size: 13.5px; color: #334155; }
    .ans-list { margin: 0; padding-left: 18px; font-size: 13.5px; }
    .ans-list li { margin-bottom: 8px; }
    footer { margin-top: 30px; text-align: center; font-size: 11.5px; color: var(--muted); border-top: 1px solid var(--border); padding-top: 14px; line-height: 1.7; }
    footer .agent-foot { font-size: 10.5px; color: #64748B; }
    ${A4_PRINT_CSS_BLOCK}
  </style>
</head>
<body>
  <div class="wrap">
    <header class="banner">
      <div class="brand">
        <span>${escapeHtml(BRAND_NAME)} · Subjects &amp; Current Affairs</span>
        <span class="agent-mark">Ai-agent@Rayen</span>
      </div>
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(subtitle)} · ${articles.length} Items (#${startNumber}–#${startNumber + Math.max(0, articles.length - 1)})${includeMcqs && allMcqs.length > 0 ? ` · ${allMcqs.length} Practice MCQs` : ''} · ${escapeHtml(genDate)}</p>
    </header>
    <main>
      ${articlesHtml || '<p>No articles available in this selection.</p>'}
      ${bottomDigestHtml}
      ${
        includeMcqs && allMcqs.length > 0
          ? `<section class="section-card">
              <h2>Practice MCQs (${allMcqs.length} Questions)</h2>
              ${mcqQuestionsHtml}
            </section>
            <section class="section-card">
              <h2>Answer Key &amp; Detailed Explanations</h2>
              <ol class="ans-list">${answerKeyHtml}</ol>
            </section>`
          : ''
      }
    </main>
    <footer>
      <div>${escapeHtml(BRAND_NAME)} — ${escapeHtml(BRAND_TAGLINE_EN)}${uniqueSources.length ? ` · Sources: ${escapeHtml(uniqueSources.join(', '))}` : ''}</div>
      <div class="agent-foot">Railway | SSC | Banking | Bihar State Exams के लिए तैयार — Ai-agent@Rayen</div>
    </footer>
  </div>
</body>
</html>`;
}

/**
 * Generates a standalone offline interactive `mock_test_DD-MM-YYYY.html` file
 * strictly adhering to Sarvam AI Section 7 & Section 12:
 * - Zero CA articles inside (Mock Test ONLY)
 * - Exact cream stylesheet + responsive mobile rules
 * - Interactive radio options, Submit करें button, #score-box with 5 Score Tiers
 * - Auto-opening "📌 पूरा रिवीजन" box per question after Submit
 * - Subtle small-font "Ai-agent@Rayen" attribution in header & footer
 */
export function buildStandaloneMockTestHtml(params: {
  title: string;
  dateLabel: string; // e.g. "24-11-2026" or "9 November 2026"
  langMode?: 'en' | 'hi' | 'bilingual';
  questions: PracticeMcq[];
  subtitleNote?: string;
}): string {
  const { title, dateLabel, questions, subtitleNote } = params;
  const langMode = params.langMode || 'bilingual';
  const safeQuestions = questions.slice(0, 100);
  const correctIndices = safeQuestions.map((q) =>
    Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < (q.optionsEn?.length || 4)
      ? q.correctIndex
      : 0
  );
  const optionLabels = ['(a)', '(b)', '(c)', '(d)'];

  const cardsHtml = safeQuestions
    .map((q, idx) => {
      const qText =
        langMode === 'hi'
          ? q.questionHi || q.questionEn
          : langMode === 'bilingual' && q.questionHi && q.questionHi !== q.questionEn
            ? `${q.questionHi} / ${q.questionEn}`
            : q.questionEn || q.questionHi;
      const opts =
        langMode === 'hi' && q.optionsHi?.length
          ? q.optionsHi
          : langMode === 'bilingual' && q.optionsHi?.length && q.optionsEn?.length
            ? q.optionsHi.map((hiOpt, oIdx) =>
                q.optionsEn[oIdx] && q.optionsEn[oIdx] !== hiOpt ? `${hiOpt} (${q.optionsEn[oIdx]})` : hiOpt
              )
            : q.optionsEn;
      const revisionText =
        langMode === 'hi'
          ? q.explanationHi || q.explanationEn
          : langMode === 'bilingual' && q.explanationHi && q.explanationHi !== q.explanationEn
            ? `${q.explanationHi}\n${q.explanationEn}`
            : q.explanationEn || q.explanationHi;

      const optsHtml = (opts || [])
        .slice(0, 4)
        .map(
          (opt, oIdx) =>
            `<li><label data-opt="${oIdx}"><input type="radio" name="q${idx}" value="${oIdx}" /> <span class="ol">${optionLabels[oIdx] || `(${oIdx + 1})`}</span> ${renderMathToStandaloneHtml(opt)}</label></li>`
        )
        .join('');

      const safeSvg = sanitizeFigureSvg(q.figureSvg);
      const figHtml = safeSvg
        ? `<div class="figure-box" style="margin:10px 0;padding:10px;background:#fff;border:1px solid #eadfce;border-radius:10px;text-align:center;">${safeSvg}</div>`
        : q.figureImageUrl && /^https?:\/\//i.test(q.figureImageUrl)
          ? `<div class="figure-box" style="margin:10px 0;text-align:center;"><img src="${escapeHtml(q.figureImageUrl)}" alt="${escapeHtml(q.figureAlt || 'Figure')}" style="max-width:100%;max-height:240px;border-radius:8px;border:1px solid #eadfce;" /></div>`
          : '';
      const tableHtml =
        q.figureTable?.headers?.length
          ? `<div class="figure-box" style="margin:10px 0;overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:0.86em;background:#fff;"><thead><tr>${q.figureTable.headers.map((h) => `<th style="border:1px solid #d6cbb8;padding:6px 8px;background:#f5efe4;text-align:left;">${renderMathToStandaloneHtml(h)}</th>`).join('')}</tr></thead><tbody>${(q.figureTable.rows || []).map((r) => `<tr>${r.map((c) => `<td style="border:1px solid #eadfce;padding:5px 8px;">${renderMathToStandaloneHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
          : '';
      const stepsList = (langMode === 'hi' ? q.solutionStepsHi : q.solutionStepsEn) || q.solutionStepsHi || q.solutionStepsEn || [];
      const stepsHtml = stepsList.length
        ? `<ol style="margin:6px 0 4px 18px;padding:0;">${stepsList.map((s) => `<li style="margin-bottom:3px;">${renderMathToStandaloneHtml(s)}</li>`).join('')}</ol>`
        : '';
      const shortcutText = (langMode === 'hi' ? q.shortcutTipHi || q.shortcutTipEn : q.shortcutTipEn || q.shortcutTipHi) || '';
      const shortcutHtml = shortcutText
        ? `<p style="margin-top:6px;padding:6px 8px;background:#fef3c7;border-radius:6px;font-size:0.88em;"><strong>⚡ शॉर्टकट ट्रिक:</strong> ${renderMathToStandaloneHtml(shortcutText)}</p>`
        : '';

      return `
      <div class="item" data-q="${idx}">
        <div class="q-head">
          <div class="q-num">${idx + 1}</div>
          <div class="q-text">${renderMathToStandaloneHtml(qText)}</div>
        </div>
        ${figHtml}${tableHtml}
        <ul class="mopts">${optsHtml}</ul>
        <div class="revision" id="rev-${idx}">
          <p><strong>📌 पूरा रिवीजन:</strong></p>
          ${stepsHtml}
          <p>${renderMathToStandaloneHtml(revisionText || 'सही उत्तर एवं संबंधित परीक्षा तथ्य ऊपर विकल्प में देखें।')}</p>
          ${shortcutHtml}
        </div>
      </div>`;
    })
    .join('\n');

  const safeTitle = title || '🎯 आज का Mock Test';
  const safeSub =
    subtitleNote || `CA-Mock+Revision ${dateLabel} • ${safeQuestions.length} प्रश्न • Railway | SSC | Banking | Bihar State Exams`;

  return `<!doctype html>
<html lang="${langMode === 'en' ? 'en' : 'hi'}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(safeTitle)} — ${escapeHtml(dateLabel)}</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box;}
    body{
      background:linear-gradient(180deg,#f5efe4 0%,#faf6ee 100%);
      font-family:'Noto Sans Devanagari','Inter',system-ui,sans-serif;
      color:#2d2a26;
      line-height:1.7;
      padding:14px;
      -webkit-text-size-adjust:100%;
    }
    .wrap{max-width:780px;margin:0 auto;}
    .mock-header{
      background:linear-gradient(135deg,#1e7e34,#43a047);
      border-radius:18px;
      padding:22px 16px;
      text-align:center;
      margin:8px 0 20px;
      box-shadow:0 4px 16px rgba(30,126,52,.25);
    }
    .mock-header h1{color:#fff8ef;font-size:1.35em;font-weight:700;letter-spacing:.4px;}
    .mock-header .sub{color:#d7f0dc;font-size:0.84em;margin-top:6px;}
    .mock-header .sub b{color:#ffffff;}
    .mock-header .agent-mark{color:rgba(255,255,255,.78);font-size:0.72em;margin-top:4px;font-weight:500;}
    .item{
      background:#fffdf8;
      border:1px solid #eadfce;
      border-radius:16px;
      padding:16px 14px;
      margin-bottom:18px;
      box-shadow:0 2px 8px rgba(120,90,40,.06);
      overflow:hidden;
    }
    .q-head{display:flex;gap:12px;align-items:flex-start;}
    .q-num{
      flex:0 0 auto;
      width:36px;height:36px;border-radius:50%;
      background:#ffd54f;color:#5d4014;
      font-weight:700;font-size:0.85em;
      display:flex;align-items:center;justify-content:center;
      font-family:'Inter',sans-serif;
      box-shadow:0 2px 5px rgba(150,110,20,.3);
    }
    .q-text{font-size:0.96em;font-weight:700;padding-top:4px;color:#3a2f22;}
    ul.mopts{list-style:none;margin:12px 0 4px 2px;}
    ul.mopts li{display:block;font-size:0.90em;padding:0;margin-bottom:7px;}
    ul.mopts li label{
      display:block;
      padding:7px 10px 7px 12px;
      border:1.5px solid #eadfce;
      border-radius:10px;
      cursor:pointer;
      background:#fffdf8;
      transition:border-color .15s ease;
    }
    ul.mopts li label:hover{border-color:#d97b3f;}
    ul.mopts li label.correct{background:#e6f4ea;border-color:#1e7e34;color:#1e7e34;font-weight:700;}
    ul.mopts li label.incorrect{background:#fdecea;border-color:#c0392b;color:#c0392b;}
    ul.mopts input{margin-right:7px;transform:translateY(1px);}
    .ol{font-weight:700;color:#b3541e;margin-right:5px;font-family:'Inter',sans-serif;}
    #score-box{
      max-width:780px;
      margin:18px auto;
      padding:16px;
      border-radius:14px;
      background:#fffdf8;
      border:2px solid #1e7e34;
      text-align:center;
      font-size:1.05em;
      display:none;
    }
    #score-box b{color:#1e7e34;}
    .revision{
      display:none;
      margin-top:12px;
      font-size:0.88em;background:#fbf4e6;
      border-left:4px solid #1e7e34;
      border-radius:0 10px 10px 0;
      padding:9px 12px;
      white-space:pre-line;
    }
    .revision p{margin-bottom:4px;}
    .revision.show{display:block;}
    #submit-btn{
      display:block;
      margin:26px auto;
      padding:13px 46px;
      border:none;
      border-radius:999px;
      background:linear-gradient(135deg,#1e7e34,#43a047);
      color:#fff;
      font-size:1.02em;
      font-weight:700;
      cursor:pointer;
      font-family:'Noto Sans Devanagari','Inter',sans-serif;
      box-shadow:0 4px 12px rgba(30,126,52,.3);
    }
    #submit-btn:hover{filter:brightness(1.08);}
    #submit-btn:disabled{opacity:.65;cursor:default;}
    footer{
      text-align:center;font-size:0.78em;color:#9a8a72;
      padding:16px 6px 26px;
    }
    footer b{color:#b3541e;}
    @media (max-width:520px){
      body{padding:8px;}
      .item{padding:13px 10px;border-radius:14px;}
      .q-head{gap:9px;}
      .q-num{width:31px;height:31px;font-size:0.76em;}
      .q-text{font-size:0.92em;padding-top:2px;}
      .mock-header h1{font-size:1.18em;}
    }
    ${A4_PRINT_CSS_BLOCK}
  </style>
</head>
<body>
  <div class="wrap">
    <header class="mock-header">
      <h1>${escapeHtml(safeTitle)}</h1>
      <div class="sub"><b>${escapeHtml(safeSub)}</b></div>
      <div class="agent-mark">Ai-agent@Rayen</div>
    </header>
    <main>
      ${cardsHtml || '<div class="item"><p>No questions available in this mock test.</p></div>'}
      <button id="submit-btn" type="button" onclick="submitQuiz()">Submit करें</button>
      <div id="score-box"></div>
    </main>
    <footer>
      <div>Railway | SSC | Banking | Bihar State Exams के लिए तैयार — <span style="font-size:0.92em;">Ai-agent@Rayen</span></div>
    </footer>
  </div>
  <script>
    var CORRECT = ${JSON.stringify(correctIndices)};
    function submitQuiz() {
      var total = CORRECT.length;
      if (!total) return;
      var score = 0;
      for (var i = 0; i < total; i++) {
        var card = document.querySelector('.item[data-q="' + i + '"]');
        if (!card) continue;
        var chosen = card.querySelector('input[type="radio"]:checked');
        var labels = card.querySelectorAll('ul.mopts li label');
        for (var j = 0; j < labels.length; j++) {
          var optIdx = Number(labels[j].getAttribute('data-opt'));
          if (optIdx === CORRECT[i]) labels[j].classList.add('correct');
        }
        if (chosen) {
          var picked = Number(chosen.value);
          if (picked === CORRECT[i]) {
            score++;
          } else {
            var badLbl = chosen.closest('label');
            if (badLbl) badLbl.classList.add('incorrect');
          }
        }
        var rev = document.getElementById('rev-' + i);
        if (rev) rev.classList.add('show');
      }
      var pct = Math.round((score / total) * 100);
      var msg = '🔄 Revise everything! आज का CA दोबारा पढ़ें।';
      if (pct >= 90) msg = '🏆 Excellent! आप बिल्कुल तैयार हैं!';
      else if (pct >= 75) msg = '👍 Very Good! थोड़ा और revision करें।';
      else if (pct >= 60) msg = '📚 Good! कुछ topics दोबारा देखें।';
      else if (pct >= 40) msg = '✏️ Practice की ज़रूरत है। आज का CA दोबारा पढ़ें।';
      var box = document.getElementById('score-box');
      if (box) {
        box.innerHTML = '<b>स्कोर: ' + score + ' / ' + total + ' (' + pct + '%)</b><div style="margin-top:6px;">' + msg + '</div>';
        box.style.display = 'block';
        box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      var btn = document.getElementById('submit-btn');
      if (btn) btn.disabled = true;
    }
  </script>
</body>
</html>`;
}


