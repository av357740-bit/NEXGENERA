// shared/caRollup.ts
import type {
  CaChunkRange,
  CaMonthSlice,
  CaPeriodType,
  CurrentAffairCompilation,
  CurrentAffairPost,
} from './types';
import { CA_PERIOD_META } from './currentAffairs';
import { buildRrbQaOneLiner, type RrbQaOneLiner } from './examPrep';
import { snapDateToFixedWeekBlock, snapWeeklyRangeToFixedBlock } from './v24Rules';

const ENGLISH_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * Formats YYYY-MM-DD or DD.MM.YYYY into readable "9 November 2026" format
 * (per user Sarvam AI instruction: NEVER render numeric "09.11.2026" in HTML output).
 */
export function formatSarvamReadableDate(dateStr?: string | null): string {
  const raw = String(dateStr || '').trim();
  if (!raw) return '';

  let year = 0;
  let month = 0;
  let day = 0;

  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else {
    const dotted = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(raw);
    if (dotted) {
      day = Number(dotted[1]);
      month = Number(dotted[2]);
      year = Number(dotted[3]);
    }
  }

  if (year >= 1900 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
    return `${day} ${ENGLISH_MONTHS[month - 1]} ${year}`;
  }
  return raw;
}

/**
 * Formats YYYY-MM into "November 2026".
 */
export function formatMonthKeyLabel(monthKey: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(String(monthKey || '').trim());
  if (!m) return monthKey;
  const monthIdx = Number(m[2]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return monthKey;
  return `${ENGLISH_MONTHS[monthIdx]} ${m[1]}`;
}

/**
 * Safely sanitizes verbatim user-provided HTML files before storage/download:
 * - Preserves styles (<style>), responsive layout, tables, cards, and <img> photos
 * - Preserves clickable source links (<a href="https://..." target="_blank">)
 * - Strips executable <script>, <iframe>, <object>, <embed>, inline on* handlers, and javascript: URIs
 *   (Note: preserves safe static study HTML; if a standalone interactive mock test uses safe markup it stays clean)
 */
export function sanitizeVerbatimUserHtml(rawHtml: string): string {
  let html = String(rawHtml || '').trim();
  if (!html) return '';

  // Remove dangerous active tags
  html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  html = html.replace(/<(iframe|object|embed|applet|base|meta\s+http-equiv=["']?refresh)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  html = html.replace(/<(iframe|object|embed|applet|base)\b[^>]*\/?>/gi, '');

  // Strip inline event handlers except safe img onerror fallback
  html = html.replace(/\s+on(?!error\s*=)[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // Neutralize javascript: / vbscript: / data:text/html URIs inside href/src
  html = html.replace(/(href|src)\s*=\s*(['"])\s*(?:javascript|vbscript|data:text\/html)[^'"]*\2/gi, '$1=$2#$2');

  return html;
}

/**
 * Generates a concise 2–3 line bottom digest summary ("संपूर्ण निचोड़") covering the selection.
 */
export function buildDailyBottomSummary(
  articles: CurrentAffairPost[],
  langMode: 'en' | 'hi' | 'bilingual' = 'bilingual'
): { summaryHi: string; summaryEn: string } {
  if (!articles.length) {
    return {
      summaryHi: 'इस चयन में कोई करंट अफेयर्स आइटम उपलब्ध नहीं है।',
      summaryEn: 'No current affairs items available in this selection.',
    };
  }

  const categories = Array.from(new Set(articles.map((a) => a.category).filter(Boolean))).slice(0, 5);
  const topHi = articles
    .slice(0, 4)
    .map((a) => (a.headlineHi || a.headlineEn || '').trim())
    .filter(Boolean);
  const topEn = articles
    .slice(0, 4)
    .map((a) => (a.headlineEn || '').trim())
    .filter(Boolean);

  const summaryHi = `इस संकलन में कुल ${articles.length} परीक्षा-उपयोगी करंट अफेयर्स शामिल हैं, जिनमें मुख्य रूप से ${categories.join(', ')} से जुड़े सत्यापित तथ्य दिए गए हैं। प्रमुख सुर्खियों में ${topHi.slice(0, 3).join('; ')} शामिल हैं। सभी तथ्यों के साथ Static GK व अभ्यास प्रश्न Railway, SSC, Banking एवं State Exams के त्वरित रिवीजन हेतु व्यवस्थित हैं।`;
  const summaryEn = `This digest covers ${articles.length} exam-focused verified current affairs updates spanning ${categories.join(', ')}. Key highlights include ${topEn.slice(0, 3).join('; ')}. Every entry is paired with Static GK facts and exam-oriented recall points for rapid Railway, SSC, Banking, and State PCS revision.`;

  if (langMode === 'hi') return { summaryHi, summaryEn };
  return { summaryHi, summaryEn };
}

/**
 * Computes selectable chunk ranges for large periods (1–50, 1–100, 101–200, ...).
 */
export function buildChunkRanges(totalCount: number): CaChunkRange[] {
  if (totalCount <= 0) return [];
  const ranges: CaChunkRange[] = [];

  if (totalCount > 50 && totalCount <= 100) {
    ranges.push({ id: '1-50', label: '1–50', startIndex: 1, endIndex: 50, count: 50 });
    ranges.push({
      id: `51-${totalCount}`,
      label: `51–${totalCount}`,
      startIndex: 51,
      endIndex: totalCount,
      count: totalCount - 50,
    });
    return ranges;
  }

  if (totalCount > 100) {
    ranges.push({ id: '1-50', label: 'Quick Set 1–50', startIndex: 1, endIndex: 50, count: 50 });
    for (let start = 1; start <= totalCount; start += 100) {
      const end = Math.min(totalCount, start + 99);
      ranges.push({
        id: `${start}-${end}`,
        label: `${start}–${end}`,
        startIndex: start,
        endIndex: end,
        count: end - start + 1,
      });
    }
    return ranges;
  }

  ranges.push({
    id: `1-${totalCount}`,
    label: `1–${totalCount}`,
    startIndex: 1,
    endIndex: totalCount,
    count: totalCount,
  });
  return ranges;
}

/**
 * Computes month-wise sequential slices (with continuous numbering across the compilation).
 */
export function buildMonthSlices(orderedArticles: CurrentAffairPost[]): CaMonthSlice[] {
  const byMonth = new Map<string, { startIndex: number; endIndex: number; count: number }>();
  orderedArticles.forEach((art, idx) => {
    const monthKey = String(art.date || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(monthKey)) return;
    const seq = idx + 1;
    const cur = byMonth.get(monthKey);
    if (!cur) {
      byMonth.set(monthKey, { startIndex: seq, endIndex: seq, count: 1 });
    } else {
      cur.endIndex = seq;
      cur.count += 1;
    }
  });

  return Array.from(byMonth.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([monthKey, meta]) => ({
      monthKey,
      labelEn: formatMonthKeyLabel(monthKey),
      count: meta.count,
      startIndex: meta.startIndex,
      endIndex: meta.endIndex,
    }));
}

export interface AutoRolledUpCompilation extends CurrentAffairCompilation {
  autoRolledUp: boolean;
  isAutoGenerated: boolean;
  isLiveOngoing: boolean;
  periodStatusLabelEn: string;
  periodStatusLabelHi: string;
  sequentialCount: number;
  resolvedArticleCount: number;
  totalMcqCount: number;
  coverImageUrl?: string;
  articles: CurrentAffairPost[];
  rrbBriefs: RrbQaOneLiner[];
  chunkRanges: CaChunkRange[];
  monthSlices: CaMonthSlice[];
  hasVerbatimHtml?: boolean;
}

function getWeekBlockForDate(dateStr: string): {
  key: string;
  startDate: string;
  endDate: string;
  blockLabel: string;
} | null {
  const blk = snapDateToFixedWeekBlock(dateStr);
  if (!blk) return null;
  return {
    key: blk.key,
    startDate: blk.startDate,
    endDate: blk.endDate,
    blockLabel: blk.blockLabel,
  };
}

function shiftDateDays(isoDate: string, deltaDays: number): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

/**
 * Automated Server-Side Roll-Up Engine:
 * Automatically builds Weekly (7-day blocks), Monthly, 3 Months, 6 Months, 1 Year, 1.5 Year, and 2 Year
 * compilations directly from Daily Current Affairs articles — with continuous sequential numbering (1..N),
 * chunked Quiz/Mock Test ranges, month-wise download slices, strict newest-first order, and ZERO duplicates.
 */
export function buildAutoRolledUpCompilations(
  publishedArticles: CurrentAffairPost[],
  manualCompilations: CurrentAffairCompilation[] = [],
  verbatimScopeKeys?: Set<string>
): AutoRolledUpCompilation[] {
  const sortedArticles = [...publishedArticles]
    .filter((a) => a.status === 'published' && /^\d{4}-\d{2}-\d{2}$/.test(a.date))
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));

  const results: AutoRolledUpCompilation[] = [];
  const seenKeys = new Set<string>();

  const manualByKey = new Map<string, CurrentAffairCompilation>();
  for (const mc of manualCompilations) {
    if (mc.status !== 'published') continue;
    if (mc.periodType === 'weekly') {
      // Snap manual weekly compilations to canonical 4-week blocks (1-7, 8-14, 15-21, 22-End)
      const snapped = snapWeeklyRangeToFixedBlock(mc.startDate, mc.endDate);
      if (snapped) {
        const canonicalKey = `weekly:${snapped.startDate}:${snapped.endDate}`;
        if (!manualByKey.has(canonicalKey)) manualByKey.set(canonicalKey, mc);
        manualByKey.set(`weekly:${snapped.slug}`, mc);
      }
    }
    const key = `${mc.periodType}:${mc.startDate}:${mc.endDate}`;
    if (!manualByKey.has(key)) manualByKey.set(key, mc);
    manualByKey.set(`${mc.periodType}:${mc.slug}`, mc);
  }

  const pushUnique = (
    periodType: CaPeriodType,
    slug: string,
    titleEn: string,
    titleHi: string,
    dateRangeLabel: string,
    startDate: string,
    endDate: string,
    arts: CurrentAffairPost[],
    manual?: CurrentAffairCompilation
  ) => {
    const dedupKey = `${periodType}:${startDate}:${endDate}`;
    if (seenKeys.has(dedupKey) || seenKeys.has(`${periodType}:${slug}`)) return;
    seenKeys.add(dedupKey);
    seenKeys.add(`${periodType}:${slug}`);

    const leadPhoto = manual?.imageUrl || arts.find((a) => a.imageUrl)?.imageUrl;
    const summary = buildDailyBottomSummary(arts, 'bilingual');
    const latestTs =
      manual?.updatedAt ||
      arts[0]?.updatedAt ||
      `${endDate}T12:00:00.000Z`;
    const scopeKey = `period:${periodType}:${slug}`;

    const todayIso = getIstDateStrings().todayIso;
    const isLiveOngoing = endDate >= todayIso;
    const actualEarliest = arts[arts.length - 1]?.date || startDate;
    const actualLatest = arts[0]?.date || endDate;
    const periodStatusLabelEn = isLiveOngoing
      ? `Live Ongoing • ${formatSarvamReadableDate(actualEarliest)} – ${formatSarvamReadableDate(actualLatest)}`
      : `Completed Period • ${formatSarvamReadableDate(startDate)} – ${formatSarvamReadableDate(endDate)}`;
    const periodStatusLabelHi = isLiveOngoing
      ? `लाइव संकलन • ${formatSarvamReadableDate(actualEarliest)} – ${formatSarvamReadableDate(actualLatest)}`
      : `पूर्ण अवधि • ${formatSarvamReadableDate(startDate)} – ${formatSarvamReadableDate(endDate)}`;
    const rrbBriefs = arts.map((art, idx) => buildRrbQaOneLiner(art, idx + 1));

    results.push({
      id: manual?.id || `auto_comp_${periodType}_${slug}`,
      slug: manual?.slug || slug,
      periodType,
      titleEn: manual?.titleEn || titleEn,
      titleHi: manual?.titleHi || titleHi,
      dateRangeLabel: manual?.dateRangeLabel || dateRangeLabel,
      startDate,
      endDate,
      summaryEn: manual?.summaryEn || summary.summaryEn,
      summaryHi: manual?.summaryHi || summary.summaryHi,
      highlightsEn:
        manual?.highlightsEn?.length
          ? manual.highlightsEn
          : rrbBriefs.slice(0, 5).map((b) => `#${b.sequenceNumber} ${b.questionEn} — ${b.answerEn}`),
      highlightsHi:
        manual?.highlightsHi?.length
          ? manual.highlightsHi
          : rrbBriefs.slice(0, 5).map((b) => `#${b.sequenceNumber} ${b.questionHi} — ${b.answerHi}`),
      articleSlugs: arts.map((a) => a.slug),
      theme: manual?.theme || CA_PERIOD_META[periodType].defaultTheme,
      imageUrl: leadPhoto,
      imageAlt: manual?.imageAlt || titleEn,
      imageOverlayText: manual?.imageOverlayText || dateRangeLabel,
      imageEventYear: manual?.imageEventYear || Number(endDate.slice(0, 4)) || undefined,
      imageSourcePage: manual?.imageSourcePage,
      status: 'published',
      pinned: manual?.pinned,
      aiModel: manual?.aiModel || 'Auto Roll-Up Engine',
      createdAt: manual?.createdAt || latestTs,
      updatedAt: latestTs,
      publishedAt: manual?.publishedAt || latestTs,
      version: manual?.version || 1,
      autoRolledUp: !manual,
      isAutoGenerated: !manual,
      isLiveOngoing,
      periodStatusLabelEn,
      periodStatusLabelHi,
      sequentialCount: arts.length,
      resolvedArticleCount: arts.length,
      totalMcqCount: arts.reduce((acc, a) => acc + (a.mcqs?.length || 0), 0),
      coverImageUrl: leadPhoto,
      articles: arts,
      rrbBriefs,
      chunkRanges: buildChunkRanges(arts.length),
      monthSlices: buildMonthSlices(arts),
      hasVerbatimHtml: Boolean(
        verbatimScopeKeys?.has(scopeKey) || verbatimScopeKeys?.has(`period:${periodType}:${endDate.slice(0, 7)}`)
      ),
    });
  };

  if (sortedArticles.length > 0) {
    // 1. Weekly Roll-ups (7-day blocks: 1-7, 8-14, 15-21, 22-End)
    const weeklyGroups = new Map<
      string,
      { startDate: string; endDate: string; blockLabel: string; arts: CurrentAffairPost[] }
    >();
    for (const art of sortedArticles) {
      const blk = getWeekBlockForDate(art.date);
      if (!blk) continue;
      const g = weeklyGroups.get(blk.key);
      if (!g) {
        weeklyGroups.set(blk.key, {
          startDate: blk.startDate,
          endDate: blk.endDate,
          blockLabel: blk.blockLabel,
          arts: [art],
        });
      } else {
        g.arts.push(art);
      }
    }
    Array.from(weeklyGroups.entries())
      .sort((a, b) => b[1].endDate.localeCompare(a[1].endDate))
      .slice(0, 12)
      .forEach(([key, g]) => {
        const manual = manualByKey.get(`weekly:${g.startDate}:${g.endDate}`);
        pushUnique(
          'weekly',
          `weekly-${key}`,
          `Weekly Current Affairs — ${g.blockLabel}`,
          `साप्ताहिक करंट अफेयर्स — ${g.blockLabel}`,
          `${formatSarvamReadableDate(g.startDate)} – ${formatSarvamReadableDate(g.endDate)}`,
          g.startDate,
          g.endDate,
          g.arts,
          manual
        );
      });

    // 2. Monthly Roll-ups (by YYYY-MM)
    const monthlyGroups = new Map<string, CurrentAffairPost[]>();
    for (const art of sortedArticles) {
      const ym = art.date.slice(0, 7);
      const list = monthlyGroups.get(ym) || [];
      list.push(art);
      monthlyGroups.set(ym, list);
    }
    Array.from(monthlyGroups.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 18)
      .forEach(([ym, arts]) => {
        const [yStr, mStr] = ym.split('-');
        const daysInMonth = new Date(Date.UTC(Number(yStr), Number(mStr), 0)).getUTCDate();
        const startDate = `${ym}-01`;
        const endDate = `${ym}-${String(daysInMonth).padStart(2, '0')}`;
        const label = formatMonthKeyLabel(ym);
        const manual = manualByKey.get(`monthly:${startDate}:${endDate}`);
        pushUnique(
          'monthly',
          `monthly-${ym}`,
          `${label} Monthly Current Affairs Compilation`,
          `${label} मासिक करंट अफेयर्स संकलन`,
          label,
          startDate,
          endDate,
          arts,
          manual
        );
      });

    // 3. Long-Horizon Rolling Compilations (3M, 6M, 1Y, 1.5Y, 2Y)
    const latestDate = sortedArticles[0].date;
    const longPeriods: CaPeriodType[] = ['3_months', '6_months', '1_year', '1_5_year', '2_year'];
    for (const periodType of longPeriods) {
      const meta = CA_PERIOD_META[periodType];
      const startDate = shiftDateDays(latestDate, -meta.daysBack);
      const inWindow = sortedArticles.filter((a) => a.date >= startDate && a.date <= latestDate);
      if (inWindow.length === 0) continue;
      const existingManual = manualCompilations.find(
        (mc) => mc.status === 'published' && mc.periodType === periodType
      );
      pushUnique(
        periodType,
        `${periodType.replace(/_/g, '-')}-${latestDate.slice(0, 7)}`,
        `${meta.labelEn} (Up to ${formatSarvamReadableDate(latestDate)})`,
        `${meta.labelHi} (${formatSarvamReadableDate(latestDate)} तक)`,
        `${formatSarvamReadableDate(inWindow[inWindow.length - 1].date)} – ${formatSarvamReadableDate(latestDate)}`,
        inWindow[inWindow.length - 1].date,
        latestDate,
        inWindow,
        existingManual
      );
    }
  }

  // Merge any remaining manual compilations that did not collide with auto roll-ups
  for (const mc of manualCompilations) {
    if (mc.status !== 'published') continue;
    let effectiveSlug = mc.slug;
    let effectiveStart = mc.startDate;
    let effectiveEnd = mc.endDate;
    let effectiveRangeLabel = mc.dateRangeLabel;

    // Enforce strictly 4 fixed weekly blocks per month — never emit sliding-window duplicate weekly cards
    if (mc.periodType === 'weekly') {
      const snapped = snapWeeklyRangeToFixedBlock(mc.startDate, mc.endDate);
      if (snapped) {
        effectiveSlug = snapped.slug;
        effectiveStart = snapped.startDate;
        effectiveEnd = snapped.endDate;
        effectiveRangeLabel = snapped.dateRangeLabel;
      }
    }

    const dedupKey = `${mc.periodType}:${effectiveStart}:${effectiveEnd}`;
    if (seenKeys.has(dedupKey) || seenKeys.has(`${mc.periodType}:${effectiveSlug}`)) continue;
    const matched = sortedArticles.filter(
      (a) =>
        (mc.articleSlugs?.length && mc.articleSlugs.includes(a.slug)) ||
        (a.date >= effectiveStart && a.date <= effectiveEnd)
    );
    pushUnique(
      mc.periodType,
      effectiveSlug,
      mc.titleEn,
      mc.titleHi,
      effectiveRangeLabel,
      effectiveStart,
      effectiveEnd,
      matched,
      mc
    );
  }

  // Strict Newest-First ordering
  return results.sort(
    (a, b) => b.endDate.localeCompare(a.endDate) || b.updatedAt.localeCompare(a.updatedAt)
  );
}

/**
 * Computes IST (Asia/Kolkata, UTC+05:30) date strings needed for Daily Schedule runs,
 * Yesterday Mock Test lookup, and 7-day rolling duplicate-prevention memory.
 */
export function getIstDateStrings(referenceDate = new Date()): {
  todayIso: string;
  yesterdayIso: string;
  todayDdmmyyyy: string;
  yesterdayDdmmyyyy: string;
  todayReadableEn: string;
  yesterdayReadableEn: string;
  last7DaysIso: string[];
} {
  const istMs = referenceDate.getTime() + 330 * 60 * 1000;
  const istToday = new Date(istMs);
  const toIso = (dt: Date) => dt.toISOString().slice(0, 10);
  const toDdmmyyyy = (iso: string) => {
    const [y, m, d] = iso.split('-');
    return `${d}-${m}-${y}`;
  };
  const todayIso = toIso(istToday);
  const istYesterday = new Date(istMs - 24 * 60 * 60 * 1000);
  const yesterdayIso = toIso(istYesterday);
  const last7DaysIso: string[] = [];
  for (let i = 1; i <= 7; i += 1) {
    last7DaysIso.push(toIso(new Date(istMs - i * 24 * 60 * 60 * 1000)));
  }
  return {
    todayIso,
    yesterdayIso,
    todayDdmmyyyy: toDdmmyyyy(todayIso),
    yesterdayDdmmyyyy: toDdmmyyyy(yesterdayIso),
    todayReadableEn: formatSarvamReadableDate(todayIso),
    yesterdayReadableEn: formatSarvamReadableDate(yesterdayIso),
    last7DaysIso,
  };
}

/**
 * Returns the exact Sarvam AI 5-tier motivational feedback line for a given percentage score.
 */
export function formatMockScoreTierFeedback(accuracyPct: number): string {
  const pct = Number(accuracyPct) || 0;
  if (pct >= 90) return '🏆 Excellent! आप बिल्कुल तैयार हैं!';
  if (pct >= 75) return '👍 Very Good! थोड़ा और revision करें।';
  if (pct >= 60) return '📚 Good! कुछ topics दोबारा देखें।';
  if (pct >= 40) return '✏️ Practice की ज़रूरत है। आज का CA दोबारा पढ़ें।';
  return '🔄 Revise everything! आज का CA दोबारा पढ़ें।';
}

/**
 * Embedded User-Authored Sarvam AI Current Affairs Standard & Daily Schedule Workflow
 * (Applies strictly to Current Affairs discovery, verification, HTML, Memory & Mock Test generation).
 */
export const SARVAM_AI_CA_RULES = {
  editorialNorthStar:
    'Teacher-level monthly CA magazine standard (e.g., Shivam Tiwari Sir / KGS Magazine). Before including ANY news item ask: "क्या यह खबर शिक्षक की मासिक CA मैगज़ीन में छप सकती है? क्या इस खबर में से प्रतियोगी परीक्षा में सीधा सवाल बनता है?" If not clear YES, drop it regardless of headline size.',
  targetExams: ['Railway RRB NTPC', 'Railway Group D', 'SSC', 'Banking', 'Defence', 'UPSC', 'PCS', 'Teaching', 'Bihar State Exams'],
  dailyHardMergedCap: 25,
  dailyTargetCount: { min: 15, idealMax: 20, hardMergedCap: 25, qualityOverPadding: 'Never pad with weak/old items; 8 pure items > 15 padded items.' },
  researchMultiplier: 4, // Search 4x candidates (50-68) to curate top 15-20 truly exam-relevant items
  crossVerificationRounds: '5-6x self-cross-verification across independent sources before publishing any item',
  freshnessWindowHours: {
    ideal: '24-30h IST',
    thinDayMax: '36h IST (must disclose which items are 30-36h old; older news may only serve as 1-line context inside facts)',
    searchDiscipline: 'ALWAYS include exact IST date in search queries (e.g. "current affairs 9 November 2026 India"), NEVER vague "today"; use Apify / Firecrawl / web connectors and ensure 3-4+ distinct sources per day.',
  },
  threeSeparateFilesRule: {
    strictSeparation:
      'Daily output comprises 3 strictly separate artifacts: (1) mock_test_DD-MM-YYYY.html (ONLY Mock Test built from yesterday memory — ZERO CA items), (2) current_affairs_DD-MM-YYYY.html (ONLY today 15-20 CA items — ZERO Mock Test section), and (3) memory_DD-MM-YYYY.md (full Markdown CA record saved via ca_save_daily_memory for tomorrow). Never mix mock test into CA HTML or CA items into Mock Test HTML.',
    files: ['mock_test_DD-MM-YYYY.html', 'current_affairs_DD-MM-YYYY.html', 'memory_DD-MM-YYYY.md'],
  },
  sourceTiers: [
    'Tier 1 (Official): PIB, RBI, ISRO, DRDO, ECI, MEA, Finance Ministry, Parliament, Supreme Court, NITI Aayog, SEBI, TRAI, NPCI, UN, WHO, World Bank, IMF, UNESCO, UNICEF, ILO, IAEA, WEF, ADB, AIIB, ESA, NASA, FIFA, ICC, IOC, Nobel',
    'Tier 2 (Newspapers): The Hindu, Indian Express, BusinessLine, Business Standard, Mint, Economic Times, Reuters, AP, BBC, The Guardian, Bloomberg',
    'Tier 3 (Agencies): PTI, UNI, ANI, IANS',
    'Tier 4 (Broadcast): NDTV, WION, DW, Al Jazeera',
    'Tier 5 (CA Platforms): GKToday (fallback only when higher tiers do not cover)',
  ],
  topics27: [
    '1 Operation', '2 Appointments', '3 Awards & Honors', '4 Sports', '5 Index & Reports',
    '6 Changed Name', '7 Defence', '8 Environment', '9 Portal & Apps', '10 National',
    '11 International', '12 Books & Authors', '13 Science & Technology', '14 Schemes', '15 Obituaries',
    '16 Economy', '17 Summits', '18 Important Days', '19 Fair & Festivals', '20 Miscellaneous',
    '21 First-Time Achievements', '22 Art & Culture', '23 Polity & Governance', '24 Banking & Financial Awareness',
    '25 Space & Missions', '26 International Relations & Agreements', '27 MoU & Agreements',
  ],
  orderingPriority: [
    '1. National/International major events, Government Schemes, Constitutional events',
    '2. Appointments, Awards, Defence, Space, Economy',
    '3. Sports, Index & Reports, Summits, Science & Technology',
    '4. Books & Authors, Obituaries, Portals & Apps, Important Days, Fairs & Festivals',
  ],
  faltuBanList: [
    'Political statements, allegations, campaign speeches (Exception: Election result winner + margin)',
    'Celebrity/Film gossip, trailers, box office (Exception: National Film Awards / international festival wins)',
    'Accident/tragedy death tolls (Exception: Exam-relevant rescue Operation + aircraft name)',
    'Crime, FIR, arrests, ongoing hearings (Exception: Final landmark court verdict)',
    'Daily share/crypto/gold price moves (Exception: Structural SEBI/RBI rule or index inclusion)',
    'Unrelated foreign news with zero India/exam connection (Exception: True global firsts)',
    'Routine weather forecasts (Exception: Named cyclone + naming country)',
    'Private company PR / commercial product launches (Exception: Country-first indigenous or defence tech)',
    'Sports transfers/auctions/gossip (Exception: Titles, records, awards, debut firsts)',
    'Any headline whose askable fact cannot be stated in one crisp exam question line',
  ],
  mandatoryFactRules: [
    'Foreign country mentioned -> ALWAYS include 3 facts: (1) Capital, (2) Currency, (3) Current Head of State/Govt freshly verified via search (NEVER from memory).',
    'Military exercise mentioned -> ALWAYS include 3 facts: (1) Host country, (2) Exact city/base location, (3) Current-year official edition & theme freshly verified.',
    'Large awards/medals (Arjuna, Padma, CWG, Asian Games, Olympics) -> Include COMPLETE winner/medal table with player, sport/event, flag bearers — NEVER summarize.',
    'Indian figures in Lakh/Crore consistently; international figures in Million/Billion; large sums in both scales e.g. "₹84,084 करोड़ (~$10 बिलियन)"; growth/rates ALWAYS with base period e.g. "GDP 7.2% (YoY, Q1 FY27)". Cross-check numbers across 2 independent sources.',
    'Duplicate Prevention (Rolling 5-7 Day Memory): Read memory_DD-MM-YYYY.md for past 5-7 days via ca_get_daily_schedule_context. NEVER repeat the same story unless there is a genuine new development, in which case tag "(पहले भी साझा किया गया)" + 1 line explaining what is new.',
    'Tag discipline: Use "(प्रथम उपलब्धि)" / p-first ONLY for verified national/international firsts (never small/local firsts).',
    'Language & Script: Pure Hindi Devanagari for Hindi fields while keeping technical terms, acronyms & institution names in English (e.g. "repo rate", "Ministry of Education", "DRDO" — NEVER Hinglish transliteration like "रिपो रेट"). First mention of an organization: full name + short form e.g. "राष्ट्रीय सुरक्षा गार्ड (NSG)". Use proper fractions ("¾" not "3/4").',
    'Readable date format ALWAYS "9 November 2026" (NEVER numeric "09.11.2026" in HTML/UI).',
    'Photo & HTML Rules: Every CA item MUST have an event-specific, latest, unique HTTPS photo from the actual news story (ZERO stock/old/duplicate photos) with caption "Source: <name> — DD Month YYYY", clickable back to official sourceUrl (<a href="sourceUrl" target="_blank"><img .../></a>), responsive PC split layout (text left + photo right) & stacked mobile layout, 2-3 line bottom digest summary ("संपूर्ण निचोड़"), and small subtle "Ai-agent@Rayen" attribution in header & footer.',
  ],
  scheduleAutomationRules: {
    autonomousExecution:
      'In scheduled/automated runs, the user CANNOT answer questions — NEVER pause to ask clarifying questions. Always use locked defaults (Railway RRB NTPC/Group D difficulty, Hindi Devanagari + Bilingual portal fields, locked HTML format).',
    missingYesterdayMemoryFallback:
      'If yesterday memory (memory_DD-MM-YYYY.md) is missing, proceed silently without asking the user, generate today Mock Test from today CA items, and append a 1-line note at the end.',
    zeroInnerChatter: 'Never print internal chain-of-thought or working logs in public files or final deliverables — output clean finished results only.',
    workflowOrder: [
      '1. Call portal_whoami_and_rules, portal_get_playbook_memory, and ca_get_daily_schedule_context (gets IST today/yesterday dates, 7-day blocklist, yesterday memory, and current daily count).',
      '2. Build today Mock Test from yesterday memory via ca_upsert_mock_test (and optional mock_test_DD-MM-YYYY.html via ca_upload_verbatim_html scopeKey="mock_test:YYYY-MM-DD").',
      '3. Run 4x deep search (50-68 candidates across 3-4+ sources with exact IST date queries & Apify/Firecrawl/search connectors), apply Faltu Ban-List, and 5-6x cross-verify facts/numbers/office-holders/winners.',
      '4. Publish top 15-20 (hard cap 25) items in decreasing exam-importance order via ca_bulk_publish_posts / ca_publish_post with 100% unique latest topic photos + ca_upsert_date_digest_banner.',
      '5. Save today complete memory via ca_save_daily_memory (memory_DD-MM-YYYY.md) and record Owner-only summary via portal_record_ai_summary.',
    ],
  },
  ttsChatRules: {
    scope: 'Applies ONLY to spoken chat TTS responses when requested — NEVER apply to HTML files, Mock Tests, Memory files, or Portal DB.',
    rules: [
      'Pure Devanagari spoken sentences (max 15-18 words per sentence); zero digits (0-9 — write all numbers, dates, years in Hindi words like "दो हज़ार छब्बीस"); zero brackets () — join with "यानी"; write "बट्टे" instead of "/".',
      'Start directly with today date & day in words -> "सवाल एक:" -> "उत्तर: ... ..." (pause marker) -> "विश्लेषण:" -> "स्टैटिक जीके:"; no intro/outro.',
      'Chat TTS length is 30% shorter than files (Static GK 15% shorter), keeping 100% of items.',
    ],
  },
  mockTestRules: {
    source: 'Built from yesterday memory_DD-MM-YYYY.md (fallback to today CA if yesterday memory is missing, with 1-line note). Question count MUST equal item count in yesterday memory.',
    difficulty: 'Railway RRB NTPC / Group D level (direct, single-fact recall — What/Who/When/Where; no analytical stems unless user requests another exam).',
    rephrasing: 'NEVER copy CA question verbatim; rephrase from another fact/angle of the same item and shuffle both question order and option order.',
    revisionBox: 'Every submitted question MUST open full "📌 पूरा रिवीजन" box with CA facts + Static GK.',
    scoreTiers: [
      { minPct: 90, label: '🏆 Excellent! आप बिल्कुल तैयार हैं!' },
      { minPct: 75, label: '👍 Very Good! थोड़ा और revision करें।' },
      { minPct: 60, label: '📚 Good! कुछ topics दोबारा देखें।' },
      { minPct: 40, label: '✏️ Practice की ज़रूरत है। आज का CA दोबारा पढ़ें।' },
      { minPct: 0, label: '🔄 Revise everything! आज का CA दोबारा पढ़ें।' },
    ],
  },
  preDeliveryChecklist: [
    '2x self-check: No office-holder, theme, or edition written from memory.',
    'All ₹/$/percentages cross-checked across 2 independent sources.',
    'Every MCQ has exactly ONE unambiguously correct option (no duplicates/overlaps).',
    'Sports winner vs runner-up and gold-silver-bronze order re-verified (zero silent swap).',
    'Ban-list rescan: Every item yields a crisp 1-line exam question.',
    '3-file separation verified: CA file has ZERO mock test; Mock Test file has ZERO CA items.',
    '100% latest event-specific unique photos with "Source: <name> — DD Month YYYY" caption and clickable sourceUrl.',
    'Subtle "Ai-agent@Rayen" present in header & footer of both HTML files, readable dates "9 November 2026", and bottom 2-3 line "संपूर्ण निचोड़".',
  ],
} as const;

