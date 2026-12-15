// shared/v24Rules.ts
import katex from 'katex';
import type { CurrentAffairPost, PortalSectionKey } from './types';

export const CA_DAILY_TARGET = 20;
export const CA_DAILY_MIN_IDEAL = 19;
export const CA_DAILY_HARD_CAP = 22;
export const DAILY_CA_TARGET = CA_DAILY_TARGET;
export const DAILY_CA_HARD_CAP = CA_DAILY_HARD_CAP;

/**
 * Mandatory rule embedded in MCP server instructions & tool responses:
 * Every connected AI model (Mistral Vibe, ChatGPT, Claude, Gemini, etc.) must write its
 * chat/schedule completion report primarily in simple Hindi Devanagari (70-80%) + 20-30% everyday English.
 */
export const AI_HINDI_SELF_REPORT_RULE_TEXT =
  'MANDATORY SELF-REPORT LANGUAGE RULE: When writing your final schedule/task completion report to the user in your own chat interface, ALWAYS write primarily in simple Hindi Devanagari (70-80%) with 20-30% everyday English words (e.g., Job, Admit Card, Mock Test, Current Affairs, Cover Photo, Syllabus, Attendance). NEVER reply in heavy or pure English.';

/**
 * Mandatory rule for Maths & Reasoning LaTeX formatting and figure-based CBT questions.
 */
export const LATEX_AND_FIGURE_AUTHORING_RULE_TEXT =
  'MATHS & REASONING LATEX + FIGURE STANDARD: (1) Always format Maths formulas, fractions, powers, roots, percentages, algebra, and geometry equations using clean LaTeX delimiters: inline `$...$` (e.g., `$\\frac{a+b}{2}$`, `$\\sqrt{x^2 + y^2}$`, `$\\sin^2\\theta + \\cos^2\\theta = 1$`) and display blocks `$$...$$` — NEVER write messy raw computer notation or jumbled one-line khichdi. (2) Always provide crisp step-by-step `solutionStepsEn` / `solutionStepsHi` (exam-oriented, concise, zero fluff) and optional `shortcutTipEn` / `shortcutTipHi`. (3) For Reasoning (mirror/water image, paper folding, Venn diagram, dice, number/figure series, direction, blood relation) and Maths DI/Geometry questions, include a clean `figureSvg` (inline vector SVG, zero scripts), `figureImageUrl` (verified image), or `figureTable` (`{ headers, rows }`) so CBT figure-based questions display sharply offline.';

/**
 * Strict whitelist sanitizer for Reasoning/Maths inline SVG diagrams.
 * Allows ONLY safe geometric/text SVG tags and presentation attributes; strips <script>, <iframe>,
 * <foreignObject>, external <use>, event handlers (on*), and javascript:/data:text/html URIs.
 */
const ALLOWED_SVG_TAGS = new Set([
  'svg',
  'g',
  'path',
  'circle',
  'ellipse',
  'rect',
  'line',
  'polyline',
  'polygon',
  'text',
  'tspan',
  'defs',
  'marker',
  'title',
  'desc',
  'lineargradient',
  'radialgradient',
  'stop',
  'clippath',
]);

const ALLOWED_SVG_ATTRS = new Set([
  'xmlns',
  'viewbox',
  'width',
  'height',
  'preserveaspectratio',
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-dasharray',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-opacity',
  'opacity',
  'transform',
  'd',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'points',
  'dx',
  'dy',
  'text-anchor',
  'dominant-baseline',
  'font-size',
  'font-weight',
  'font-family',
  'font-style',
  'letter-spacing',
  'id',
  'class',
  'role',
  'aria-label',
  'markerwidth',
  'markerheight',
  'refx',
  'refy',
  'orient',
  'marker-end',
  'marker-start',
  'offset',
  'stop-color',
  'stop-opacity',
  'clip-path',
]);

export function sanitizeFigureSvg(rawSvg?: string | null): string {
  const input = String(rawSvg || '').trim();
  if (!input) return '';

  // Extract the first <svg ...>...</svg> block if surrounded by noise
  const match = /<svg\b[\s\S]*?<\/svg>/i.exec(input);
  if (!match) return '';

  let svg = match[0];

  // Strip dangerous container elements completely
  svg = svg.replace(/<(script|style|iframe|object|embed|foreignobject|link|meta|animate|set)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  svg = svg.replace(/<(script|style|iframe|object|embed|foreignobject|link|meta|use|image|a)\b[^>]*\/?>/gi, '');

  // Strip comments and CDATA
  svg = svg.replace(/<!--[\s\S]*?-->/g, '');
  svg = svg.replace(/<!\[CDATA\[[\s\S]*?\]\]>/gi, '');

  // Sanitize every opening/self-closing/closing tag against strict whitelist
  svg = svg.replace(/<(\/?)([a-zA-Z0-9:-]+)([^>]*)>/g, (_whole, slash: string, rawTag: string, rawAttrs: string) => {
    const tagLower = rawTag.toLowerCase();
    if (!ALLOWED_SVG_TAGS.has(tagLower)) {
      return '';
    }
    if (slash === '/') {
      return `</${rawTag}>`;
    }

    const selfClosing = /\/\s*$/.test(rawAttrs);
    const attrSource = rawAttrs.replace(/\/\s*$/, '');
    const safeAttrs: string[] = [];
    const attrRegex = /([a-zA-Z0-9:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let m: RegExpExecArray | null;
    while ((m = attrRegex.exec(attrSource)) !== null) {
      const attrName = m[1];
      const attrLower = attrName.toLowerCase();
      const attrVal = (m[2] ?? m[3] ?? '').trim();
      if (attrLower.startsWith('on')) continue;
      if (!ALLOWED_SVG_ATTRS.has(attrLower)) continue;
      if (/javascript:|vbscript:|data:|expression\s*\(|url\s*\(\s*['"]?https?:/i.test(attrVal)) continue;
      const escapedVal = attrVal.replace(/"/g, '&quot;');
      safeAttrs.push(`${attrName}="${escapedVal}"`);
    }

    const attrsStr = safeAttrs.length > 0 ? ` ${safeAttrs.join(' ')}` : '';
    return `<${rawTag}${attrsStr}${selfClosing ? ' />' : '>'}`;
  });

  if (!/^<svg\b/i.test(svg) || !/<\/svg>$/i.test(svg)) return '';
  return svg;
}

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

export interface FixedWeekBlock {
  key: string; // YYYY-MM-w1..w4
  weekNumber: 1 | 2 | 3 | 4;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  slug: string; // weekly-YYYY-MM-w1..w4
  blockLabel: string; // Week 1 (1–7 November 2026)
  dateRangeLabel: string; // 1 November 2026 – 7 November 2026
}

/**
 * Confirmed Decision 1: Fixed 4-week monthly calendar blocks ONLY:
 * - Week 1: 1–7
 * - Week 2: 8–14
 * - Week 3: 15–21
 * - Week 4: 22–End of Month (28/29/30/31)
 * Guarantees strictly 4 weekly compilations per month with ZERO sliding/overlapping duplicates.
 */
export function snapDateToFixedWeekBlock(isoDate: string): FixedWeekBlock | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || '').trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const ym = `${m[1]}-${m[2]}`;
  const monthName = ENGLISH_MONTHS[month - 1];

  let weekNumber: 1 | 2 | 3 | 4 = 4;
  let startDay = 22;
  let endDay = daysInMonth;

  if (day <= 7) {
    weekNumber = 1;
    startDay = 1;
    endDay = 7;
  } else if (day <= 14) {
    weekNumber = 2;
    startDay = 8;
    endDay = 14;
  } else if (day <= 21) {
    weekNumber = 3;
    startDay = 15;
    endDay = 21;
  }

  const key = `${ym}-w${weekNumber}`;
  const startDate = `${ym}-${String(startDay).padStart(2, '0')}`;
  const endDate = `${ym}-${String(endDay).padStart(2, '0')}`;
  return {
    key,
    weekNumber,
    startDate,
    endDate,
    slug: `weekly-${key}`,
    blockLabel: `Week ${weekNumber} (${startDay}–${endDay} ${monthName} ${year})`,
    dateRangeLabel: `${startDay} ${monthName} ${year} – ${endDay} ${monthName} ${year}`,
  };
}

/**
 * Snaps an arbitrary weekly startDate/endDate range (including sliding windows like 22–30 or 23–31)
 * to its canonical Fixed 4-Week block based on the primary anchor date.
 */
export function snapWeeklyRangeToFixedBlock(startDate: string, endDate?: string): FixedWeekBlock | null {
  const anchor = /^\d{4}-\d{2}-\d{2}$/.test(String(startDate || '').trim())
    ? String(startDate).trim()
    : String(endDate || '').trim();
  return snapDateToFixedWeekBlock(anchor);
}

export interface DailyCaCapEvaluation {
  date: string;
  existingCount: number;
  currentCount: number;
  target: number;
  hardCap: number;
  remainingSlots: number;
  remainingBeforeHardCap: number;
  hardCapReached: boolean;
  status: 'ok' | 'warning_near_cap' | 'hard_cap_reached';
  canInsertDirectly: boolean;
  canReplaceLowerPriority: boolean;
  warningMessage: string | null;
  lowestPriorityCandidates: Array<{
    slug: string;
    headlineEn: string;
    category: string;
    importanceRank: number;
    important: boolean;
  }>;
  priorityCandidatesToReplace: Array<{
    slug: string;
    headlineEn: string;
    category: string;
    importanceRank: number;
    important: boolean;
  }>;
}

/**
 * Confirmed Decision 3: Server-side daily Current Affairs 20–22 cap evaluator.
 * - Target: 20 (ideal range 19–22)
 * - Warning triggered when existingCount >= 20
 * - Hard Cap enforced at 22 across ALL connected AI models combined for the same IST date
 * - When cap is reached, returns lowest-priority candidates so AI can call `ca_replace_lower_priority_post`
 */
export function evaluateDailyCaCap(
  existingPosts: Array<
    Pick<CurrentAffairPost, 'slug' | 'headlineEn' | 'category' | 'importanceRank' | 'important' | 'status'> & {
      date?: string;
    }
  >,
  date: string,
  hasReplaceSlug = false
): DailyCaCapEvaluation {
  const active = existingPosts.filter(
    (p) => p.status !== 'deleted' && (!p.date || p.date === date)
  );
  const existingCount = active.length;
  const remainingSlots = Math.max(0, CA_DAILY_HARD_CAP - existingCount);

  const lowestPriorityCandidates = [...active]
    .sort((a, b) => {
      // Non-important first, then higher numeric rank (e.g. rank 20 is lower priority than rank 1)
      const impDiff = (a.important ? 1 : 0) - (b.important ? 1 : 0);
      if (impDiff !== 0) return impDiff;
      const rankA = typeof a.importanceRank === 'number' ? a.importanceRank : 99;
      const rankB = typeof b.importanceRank === 'number' ? b.importanceRank : 99;
      return rankB - rankA;
    })
    .slice(0, 5)
    .map((p) => ({
      slug: p.slug,
      headlineEn: p.headlineEn,
      category: p.category,
      importanceRank: typeof p.importanceRank === 'number' ? p.importanceRank : 99,
      important: Boolean(p.important),
    }));

  if (existingCount >= CA_DAILY_HARD_CAP && !hasReplaceSlug) {
    return {
      date,
      existingCount,
      currentCount: existingCount,
      target: CA_DAILY_TARGET,
      hardCap: CA_DAILY_HARD_CAP,
      remainingSlots: 0,
      remainingBeforeHardCap: 0,
      hardCapReached: true,
      status: 'hard_cap_reached',
      canInsertDirectly: false,
      canReplaceLowerPriority: true,
      warningMessage: `Daily CA Hard Cap (${CA_DAILY_HARD_CAP}/${CA_DAILY_HARD_CAP}) reached for ${date}. Do NOT add extra items. Only if your item has higher exam priority (Sarvam AI priority rules), call ca_replace_lower_priority_post (or pass replaceSlug) to swap out one of lowestPriorityCandidates.`,
      lowestPriorityCandidates,
      priorityCandidatesToReplace: lowestPriorityCandidates,
    };
  }

  if (existingCount >= CA_DAILY_TARGET) {
    return {
      date,
      existingCount,
      currentCount: existingCount,
      target: CA_DAILY_TARGET,
      hardCap: CA_DAILY_HARD_CAP,
      remainingSlots,
      remainingBeforeHardCap: remainingSlots,
      hardCapReached: false,
      status: 'warning_near_cap',
      canInsertDirectly: true,
      canReplaceLowerPriority: true,
      warningMessage: `Daily CA target reached (${existingCount}/${CA_DAILY_TARGET}; hard cap ${CA_DAILY_HARD_CAP}). Add at most ${remainingSlots} ultra-high-priority exam item(s) only, or use replaceSlug to swap lower-priority posts.`,
      lowestPriorityCandidates,
      priorityCandidatesToReplace: lowestPriorityCandidates,
    };
  }

  return {
    date,
    existingCount,
    currentCount: existingCount,
    target: CA_DAILY_TARGET,
    hardCap: CA_DAILY_HARD_CAP,
    remainingSlots,
    remainingBeforeHardCap: remainingSlots,
    hardCapReached: false,
    status: 'ok',
    canInsertDirectly: true,
    canReplaceLowerPriority: false,
    warningMessage: null,
    lowestPriorityCandidates: [],
    priorityCandidatesToReplace: [],
  };
}

/**
 * Confirmed Decision 2: Smart Active-Member Auto-Detection for Multi-Team AI Connections.
 * Resolves the single active NextGenEra Team member when 1 connected AI key runs multiple schedules.
 */
export function resolveActiveTeamMemberId(
  assignedIds: string[],
  context: {
    explicitTeamMemberId?: string | null;
    explicitTeamCode?: string | null;
    toolName?: string;
    section?: PortalSectionKey | string;
    subjectSlug?: string;
    jobSector?: string;
    jobType?: string;
  },
  codeToIdMap: Record<string, string> = {
    FPO: 'owner-fpo',
    OTC: 'meera-rajput',
    GJM: 'raghav-singh',
    CGSM: 'naina-verma',
    CAM: 'aditya-rao',
    GSCM: 'shubham-tiwari',
    SCCM: 'neeraj-das',
    MRCM: 'vivek-kumar',
    LSMM: 'simran-kaur',
    TAM: 'ananya-bose',
    CPPM: 'sana-sheikh',
  }
): string | null {
  const uniqueAssigned = Array.from(new Set((assignedIds || []).filter(Boolean)));
  if (uniqueAssigned.length === 0) return null;

  // 1) Explicit team member ID or code from schedule prompt (highest precision)
  const explicitId = (context.explicitTeamMemberId || '').trim().toLowerCase();
  if (explicitId && uniqueAssigned.includes(explicitId)) {
    return explicitId;
  }
  const explicitCode = (context.explicitTeamCode || '').trim().toUpperCase();
  if (explicitCode && codeToIdMap[explicitCode] && uniqueAssigned.includes(codeToIdMap[explicitCode])) {
    return codeToIdMap[explicitCode];
  }

  // If only 1 member is assigned, return directly
  if (uniqueAssigned.length === 1) {
    return uniqueAssigned[0];
  }

  // 2) Section / Tool / Subject / Sector affinity matching intersected with assignedIds
  const tool = (context.toolName || '').toLowerCase();
  const sec = (context.section || '').toLowerCase();
  const sub = (context.subjectSlug || '').toLowerCase();
  const sector = (context.jobSector || '').toLowerCase();
  const jType = (context.jobType || '').toLowerCase();

  const preferredOrder: string[] = [];

  if (tool.includes('supervisor') || tool.includes('audit') || tool.includes('group_chat')) {
    preferredOrder.push('owner-fpo', 'meera-rajput');
  } else if (tool.includes('mock_test') || tool.includes('full_length')) {
    if (sub.includes('math') || sub.includes('reason')) {
      preferredOrder.push('vivek-kumar', 'ananya-bose');
    } else {
      preferredOrder.push('ananya-bose', 'vivek-kumar', 'aditya-rao');
    }
  } else if (tool.includes('class_note') || sub.includes('hindi') || sub.includes('english')) {
    preferredOrder.push('simran-kaur', 'ananya-bose');
  } else if (sub.includes('math') || sub.includes('reason')) {
    preferredOrder.push('vivek-kumar', 'ananya-bose');
  } else if (
    sub.includes('physic') ||
    sub.includes('chem') ||
    sub.includes('bio') ||
    sub.includes('science') ||
    sub.includes('computer') ||
    sector === 'technical'
  ) {
    preferredOrder.push('neeraj-das', 'raghav-singh');
  } else if (
    sub.includes('hist') ||
    sub.includes('polit') ||
    sub.includes('geo') ||
    sub.includes('econ') ||
    sub.includes('gk')
  ) {
    preferredOrder.push('shubham-tiwari', 'aditya-rao');
  } else if (tool.startsWith('ca_') || sec === 'current_affairs' || sub === 'current-affairs') {
    preferredOrder.push('aditya-rao', 'ananya-bose');
  } else if (
    sector === 'private' ||
    sector === 'apprenticeship' ||
    jType.includes('yojana') ||
    jType.includes('scholarship') ||
    jType.includes('admission') ||
    sec === 'modules'
  ) {
    preferredOrder.push('naina-verma', 'raghav-singh');
  } else if (jType === 'syllabus' || tool.includes('syllabus') || tool.includes('seo')) {
    preferredOrder.push('sana-sheikh', 'raghav-singh');
  } else if (tool.startsWith('job_') || sec === 'jobs') {
    preferredOrder.push('raghav-singh', 'naina-verma', 'sana-sheikh');
  } else {
    preferredOrder.push('meera-rajput', 'owner-fpo', 'sana-sheikh');
  }

  for (const candidate of preferredOrder) {
    if (uniqueAssigned.includes(candidate)) {
      return candidate;
    }
  }

  return uniqueAssigned[0];
}

/**
 * Shared Print-Ready A4 CSS block injected into all downloadable & previewable HTML files
 * so Ctrl+P -> Save as PDF renders crisp, properly paginated A4 pages without cutting cards/tables.
 */
export const A4_PRINT_CSS_BLOCK = `
    @page {
      size: A4 portrait;
      margin: 10mm 9mm 11mm 9mm;
    }
    @media print {
      html, body {
        background: #ffffff !important;
        color: #0F172A !important;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
        font-size: 10pt !important;
        line-height: 1.4 !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      .wrap, .container {
        max-width: 100% !important;
        width: 100% !important;
        padding: 0 !important;
        margin: 0 !important;
      }
      .no-print, .submit-bar, button.print-hide, .action-bar {
        display: none !important;
      }
      .banner, .hdr {
        border-radius: 6px !important;
        padding: 9px 12px !important;
        margin-bottom: 8px !important;
        page-break-after: avoid;
        break-after: avoid;
      }
      .banner h1, .hdr h1 {
        font-size: 13.5pt !important;
        line-height: 1.25 !important;
        margin: 0 0 3px !important;
      }
      .banner p, .hdr p, .meta {
        font-size: 8.8pt !important;
        margin: 2px 0 !important;
      }
      .ca-article, .section-card, .item, .mcq-item, .digest-summary, .box, .card, table, .figure-box {
        page-break-inside: avoid !important;
        break-inside: avoid !important;
        margin-bottom: 6px !important;
        padding: 7px 9px !important;
        border-radius: 5px !important;
      }
      .ca-article p, .item p, .mcq-item p, .box p, .card p, li {
        margin: 2px 0 !important;
        font-size: 9.6pt !important;
        line-height: 1.38 !important;
      }
      .ca-article.has-photo {
        display: grid !important;
        grid-template-columns: minmax(0, 1.7fr) minmax(140px, 0.75fr) !important;
        gap: 9px !important;
      }
      .ca-media {
        position: static !important;
      }
      .ca-media img {
        max-height: 115px !important;
        object-fit: cover !important;
      }
      h1, h2, h3, h4 {
        page-break-after: avoid !important;
        break-after: avoid !important;
        margin-top: 6px !important;
        margin-bottom: 4px !important;
      }
      h2 { font-size: 11.5pt !important; }
      h3 { font-size: 10.4pt !important; }
      table {
        border-collapse: collapse !important;
        width: 100% !important;
        font-size: 9pt !important;
      }
      th, td {
        padding: 4px 6px !important;
      }
      img, svg {
        max-width: 100% !important;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      footer {
        margin-top: 10px !important;
        padding-top: 6px !important;
        font-size: 8.2pt !important;
      }
    }
`;

function escapeStandaloneHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Renders prose + inline `$...$` / display `$$...$$` LaTeX into self-contained HTML using KaTeX MathML
 * so downloaded standalone .HTML files work 100% offline & print sharply on A4 with ZERO external font files.
 */
export function renderMathToStandaloneHtml(rawText?: string | null): string {
  const input = String(rawText ?? '');
  if (!input) return '';
  if (!input.includes('$') && !input.includes('\\(') && !input.includes('\\[')) {
    return escapeStandaloneHtml(input);
  }
  const tokenRegex = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?:\\.|[^$\\])+\$)/g;
  let out = '';
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(input)) !== null) {
    if (match.index > lastIdx) {
      out += escapeStandaloneHtml(input.slice(lastIdx, match.index));
    }
    const token = match[0];
    let displayMode = false;
    let expr = token;
    if (token.startsWith('$$') && token.endsWith('$$')) {
      displayMode = true;
      expr = token.slice(2, -2).trim();
    } else if (token.startsWith('\\[') && token.endsWith('\\]')) {
      displayMode = true;
      expr = token.slice(2, -2).trim();
    } else if (token.startsWith('\\(') && token.endsWith('\\)')) {
      expr = token.slice(2, -2).trim();
    } else if (token.startsWith('$') && token.endsWith('$')) {
      expr = token.slice(1, -1).trim();
    }
    if (!expr) {
      out += escapeStandaloneHtml(token);
    } else {
      try {
        const rendered = katex.renderToString(expr, {
          displayMode,
          output: 'mathml',
          throwOnError: false,
          strict: false,
        });
        out += displayMode
          ? `<div style="margin:6px 0;overflow-x:auto;text-align:center;">${rendered}</div>`
          : `<span style="display:inline-block;vertical-align:middle;">${rendered}</span>`;
      } catch {
        out += escapeStandaloneHtml(token);
      }
    }
    lastIdx = match.index + token.length;
  }
  if (lastIdx < input.length) {
    out += escapeStandaloneHtml(input.slice(lastIdx));
  }
  return out;
}

/**
 * Ensures even user-uploaded verbatim HTML files print cleanly on A4 via Ctrl+P without cutting cards/tables.
 */
export function injectA4PrintCssIfMissing(rawHtml: string): string {
  const html = String(rawHtml || '');
  if (!html.trim()) return html;
  if (/@page\s*\{/i.test(html)) return html;
  const styleTag = `<style data-nexgenera-a4-print="true">${A4_PRINT_CSS_BLOCK}</style>`;
  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `${styleTag}\n</head>`);
  }
  return `${styleTag}\n${html}`;
}

/**
 * Fact-check helper for user-provided verbatim Current Affairs HTML files:
 * Detects potential stale-year data (e.g., 2024/2025 event theme inside a 2026 daily CA file)
 * so AI models cross-verify authenticity before publishing.
 */
export function scanVerbatimHtmlForStaleYears(
  htmlContent: string,
  scopeKey: string
): { targetYear: number | null; staleYearsFound: Array<{ year: number; count: number }>; warnings: string[] } {
  const yearMatch = /\b(20\d{2})\b/.exec(scopeKey);
  const targetYear = yearMatch ? Number(yearMatch[1]) : new Date().getUTCFullYear();
  const plainText = String(htmlContent || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  const counts = new Map<number, number>();
  const matches = plainText.match(/\b(202[0-9])\b/g) || [];
  for (const m of matches) {
    const yr = Number(m);
    if (yr < targetYear && yr >= targetYear - 2) {
      counts.set(yr, (counts.get(yr) || 0) + 1);
    }
  }
  const staleYearsFound = Array.from(counts.entries())
    .filter(([, count]) => count >= 2)
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => b.count - a.count);
  const warnings: string[] = [];
  if (staleYearsFound.length > 0) {
    const summary = staleYearsFound.map((s) => `${s.year} (${s.count}x)`).join(', ');
    warnings.push(
      `FACT-CHECK ALERT: Target scope is ${targetYear}, but this HTML references older year(s) ${summary}. Verify every event edition/theme/winner (e.g., IFFI, Awards, Summits) is genuinely from ${targetYear} and not accidentally copied from ${targetYear - 1}!`
    );
  }
  return { targetYear, staleYearsFound, warnings };
}

