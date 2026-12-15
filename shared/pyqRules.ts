import type { MockTestSection, PracticeMcq } from './types';

export type ExamPaperMode = 'section_wise' | 'mixed';

export interface BlueprintSectionSpec {
  nameEn: string;
  nameHi: string;
  count: number;
}

export interface OfficialExamBlueprint {
  examCode: string;
  aliases: string[];
  examName: string;
  paperMode: ExamPaperMode;
  targetQuestionCount: number;
  durationMinutes: number;
  marksPerQuestion: number;
  defaultNegativeMarking: 0 | 0.25 | 0.33 | 0.5 | 1;
  sectionSummary: string[];
  defaultSections?: BlueprintSectionSpec[];
  patternNote: string;
}

/**
 * Authoritative official exam blueprints verified against Indian competitive exam patterns.
 * - 'mixed': Real exam delivers all questions in one combined mixed paper (NO artificial section tabs).
 * - 'section_wise': Real exam presents distinct clickable section tabs in TCS iON / CBT interface.
 */
export const OFFICIAL_EXAM_BLUEPRINTS: OfficialExamBlueprint[] = [
  {
    examCode: 'RRB_ALP',
    aliases: ['rrb alp', 'alp cbt', 'rrb-alp', 'alp technician', 'assistant loco pilot', 'rrb_alp'],
    examName: 'RRB ALP & Technician CBT-1',
    paperMode: 'mixed',
    targetQuestionCount: 75,
    durationMinutes: 60,
    marksPerQuestion: 1,
    defaultNegativeMarking: 0.33,
    sectionSummary: ['Mixed Combined Paper (75 Qs: Maths 20, Reasoning 25, Science 20, GA/CA 10)'],
    patternNote: 'Real TCS iON RRB ALP CBT-1 is a single combined 75-question mixed paper (no separate section tabs).',
  },
  {
    examCode: 'RRB_NTPC',
    aliases: ['rrb ntpc', 'ntpc cbt', 'rrb-ntpc', 'rrb_ntpc'],
    examName: 'RRB NTPC CBT-1',
    paperMode: 'section_wise',
    targetQuestionCount: 100,
    durationMinutes: 90,
    marksPerQuestion: 1,
    defaultNegativeMarking: 0.33,
    sectionSummary: ['General Awareness (40)', 'Mathematics (30)', 'General Intelligence & Reasoning (30)'],
    defaultSections: [
      { nameEn: 'General Awareness', nameHi: 'सामान्य जागरूकता (GA / CA)', count: 40 },
      { nameEn: 'Mathematics', nameHi: 'गणित (Mathematics)', count: 30 },
      { nameEn: 'General Intelligence & Reasoning', nameHi: 'तर्कशक्ति (Reasoning)', count: 30 },
    ],
    patternNote: 'Real TCS iON RRB NTPC CBT-1 has 100 questions across 3 distinct clickable sections (GA 40, Maths 30, Reasoning 30) in 90 minutes with 1/3 negative marking.',
  },
  {
    examCode: 'RRB_GROUP_D',
    aliases: ['rrb group d', 'group d', 'rrb-group-d', 'rrc group d', 'level-1', 'rrb_group_d'],
    examName: 'RRB Group D (Level-1)',
    paperMode: 'section_wise',
    targetQuestionCount: 100,
    durationMinutes: 90,
    marksPerQuestion: 1,
    defaultNegativeMarking: 0.33,
    sectionSummary: ['General Science (25)', 'Mathematics (25)', 'General Intelligence & Reasoning (30)', 'General Awareness & CA (20)'],
    defaultSections: [
      { nameEn: 'General Science', nameHi: 'सामान्य विज्ञान (Science)', count: 25 },
      { nameEn: 'Mathematics', nameHi: 'गणित (Mathematics)', count: 25 },
      { nameEn: 'General Intelligence & Reasoning', nameHi: 'तर्कशक्ति (Reasoning)', count: 30 },
      { nameEn: 'General Awareness & CA', nameHi: 'सामान्य जागरूकता व CA', count: 20 },
    ],
    patternNote: 'RRB Group D has 100 questions across 4 clickable syllabus sections in 90 minutes with 1/3 negative marking.',
  },
  {
    examCode: 'SSC_GD',
    aliases: ['ssc gd', 'ssc-gd', 'gd constable', 'ssc_gd'],
    examName: 'SSC GD Constable',
    paperMode: 'section_wise',
    targetQuestionCount: 80,
    durationMinutes: 60,
    marksPerQuestion: 2,
    defaultNegativeMarking: 0.25,
    sectionSummary: ['General Intelligence & Reasoning (20)', 'General Knowledge & GA (20)', 'Elementary Mathematics (20)', 'English / Hindi (20)'],
    defaultSections: [
      { nameEn: 'General Intelligence & Reasoning', nameHi: 'तर्कशक्ति (Reasoning)', count: 20 },
      { nameEn: 'General Knowledge & GA', nameHi: 'सामान्य ज्ञान (GK / GA)', count: 20 },
      { nameEn: 'Elementary Mathematics', nameHi: 'प्रारंभिक गणित (Maths)', count: 20 },
      { nameEn: 'English / Hindi', nameHi: 'हिंदी / English', count: 20 },
    ],
    patternNote: 'SSC GD CBT has 80 questions (4 clickable sections of 20 Qs each) in 60 minutes, +2/-0.25.',
  },
  {
    examCode: 'SSC_CGL',
    aliases: ['ssc cgl', 'ssc-cgl', 'cgl tier', 'ssc_cgl'],
    examName: 'SSC CGL Tier-1',
    paperMode: 'section_wise',
    targetQuestionCount: 100,
    durationMinutes: 60,
    marksPerQuestion: 2,
    defaultNegativeMarking: 0.5,
    sectionSummary: ['General Intelligence & Reasoning (25)', 'General Awareness (25)', 'Quantitative Aptitude (25)', 'English Comprehension (25)'],
    defaultSections: [
      { nameEn: 'General Intelligence & Reasoning', nameHi: 'तर्कशक्ति (Reasoning)', count: 25 },
      { nameEn: 'General Awareness', nameHi: 'सामान्य जागरूकता (GA)', count: 25 },
      { nameEn: 'Quantitative Aptitude', nameHi: 'गणित (Quant)', count: 25 },
      { nameEn: 'English Comprehension', nameHi: 'English Comprehension', count: 25 },
    ],
    patternNote: 'SSC CGL Tier-1 has 100 questions (4 clickable sections of 25 Qs each) in 60 minutes, +2/-0.50.',
  },
  {
    examCode: 'SSC_CHSL',
    aliases: ['ssc chsl', 'ssc-chsl', 'chsl tier', 'ssc_chsl'],
    examName: 'SSC CHSL Tier-1',
    paperMode: 'section_wise',
    targetQuestionCount: 100,
    durationMinutes: 60,
    marksPerQuestion: 2,
    defaultNegativeMarking: 0.5,
    sectionSummary: ['English Language (25)', 'General Intelligence (25)', 'Quantitative Aptitude (25)', 'General Awareness (25)'],
    defaultSections: [
      { nameEn: 'English Language', nameHi: 'English Language', count: 25 },
      { nameEn: 'General Intelligence', nameHi: 'तर्कशक्ति (Reasoning)', count: 25 },
      { nameEn: 'Quantitative Aptitude', nameHi: 'गणित (Quant)', count: 25 },
      { nameEn: 'General Awareness', nameHi: 'सामान्य जागरूकता (GA)', count: 25 },
    ],
    patternNote: 'SSC CHSL Tier-1 has 100 questions (4 clickable sections of 25 Qs each) in 60 minutes, +2/-0.50.',
  },
  {
    examCode: 'SSC_MTS',
    aliases: ['ssc mts', 'ssc-mts', 'ssc_mts'],
    examName: 'SSC MTS',
    paperMode: 'section_wise',
    targetQuestionCount: 90,
    durationMinutes: 90,
    marksPerQuestion: 3,
    defaultNegativeMarking: 0.33,
    sectionSummary: ['Numerical & Mathematical Ability (20)', 'Reasoning Ability (20)', 'General Awareness (25)', 'English Language (25)'],
    defaultSections: [
      { nameEn: 'Numerical & Mathematical Ability', nameHi: 'गणित (Numerical)', count: 20 },
      { nameEn: 'Reasoning Ability', nameHi: 'तर्कशक्ति (Reasoning)', count: 20 },
      { nameEn: 'General Awareness', nameHi: 'सामान्य जागरूकता (GA)', count: 25 },
      { nameEn: 'English Language', nameHi: 'English Language', count: 25 },
    ],
    patternNote: 'SSC MTS has 90 questions across Session-1 & Session-2.',
  },
  {
    examCode: 'SSC_JE',
    aliases: ['ssc je', 'ssc-je', 'ssc_je'],
    examName: 'SSC JE Paper-1',
    paperMode: 'section_wise',
    targetQuestionCount: 200,
    durationMinutes: 120,
    marksPerQuestion: 1,
    defaultNegativeMarking: 0.25,
    sectionSummary: ['General Intelligence & Reasoning (50)', 'General Awareness (50)', 'General Engineering (100)'],
    defaultSections: [
      { nameEn: 'General Intelligence & Reasoning', nameHi: 'तर्कशक्ति (Reasoning)', count: 50 },
      { nameEn: 'General Awareness', nameHi: 'सामान्य जागरूकता (GA)', count: 50 },
      { nameEn: 'General Engineering', nameHi: 'जनरल इंजीनियरिंग', count: 100 },
    ],
    patternNote: 'SSC JE Paper-1 has 200 questions across 3 sections in 120 minutes.',
  },
  {
    examCode: 'BIHAR_POLICE',
    aliases: ['bihar police', 'csbc', 'bihar-police', 'bihar constable', 'bihar_police'],
    examName: 'Bihar Police Constable (CSBC)',
    paperMode: 'section_wise',
    targetQuestionCount: 100,
    durationMinutes: 120,
    marksPerQuestion: 1,
    defaultNegativeMarking: 0,
    sectionSummary: ['General Studies & CA (35)', 'General Science (30)', 'Mathematics (15)', 'Hindi & English (20)'],
    defaultSections: [
      { nameEn: 'General Studies & CA', nameHi: 'सामान्य अध्ययन व CA', count: 35 },
      { nameEn: 'General Science', nameHi: 'सामान्य विज्ञान', count: 30 },
      { nameEn: 'Mathematics', nameHi: 'गणित', count: 15 },
      { nameEn: 'Hindi & English', nameHi: 'हिंदी एवं English', count: 20 },
    ],
    patternNote: 'Bihar Police Constable (CSBC) has 100 questions in 120 minutes with zero negative marking.',
  },
  {
    examCode: 'BPSC_PRELIMS',
    aliases: ['bpsc', 'bpsc prelims', 'bpsc tre', '70th bpsc', '71st bpsc', 'bpsc_prelims'],
    examName: 'BPSC Combined Prelims',
    paperMode: 'mixed',
    targetQuestionCount: 150,
    durationMinutes: 120,
    marksPerQuestion: 1,
    defaultNegativeMarking: 0.33,
    sectionSummary: ['Single Unified Prelims Paper (150 Qs)'],
    patternNote: 'BPSC Prelims is a single unified 150-question paper in 120 minutes with 1/3 negative marking.',
  },
  {
    examCode: 'UPSC_PRELIMS',
    aliases: ['upsc', 'upsc cse', 'upsc prelims', 'ias prelims', 'upsc_prelims'],
    examName: 'UPSC CSE Prelims GS-1',
    paperMode: 'mixed',
    targetQuestionCount: 100,
    durationMinutes: 120,
    marksPerQuestion: 2,
    defaultNegativeMarking: 0.33,
    sectionSummary: ['Single Unified GS Paper-1 (100 Qs)'],
    patternNote: 'UPSC CSE Prelims GS-1 is a single unified 100-question paper in 120 minutes with 1/3 negative marking.',
  },
  {
    examCode: 'IBPS_PO',
    aliases: ['ibps po', 'ibps clerk', 'sbi po', 'sbi clerk', 'ibps_po', 'banking'],
    examName: 'IBPS / SBI Prelims',
    paperMode: 'section_wise',
    targetQuestionCount: 100,
    durationMinutes: 60,
    marksPerQuestion: 1,
    defaultNegativeMarking: 0.25,
    sectionSummary: ['English Language (30)', 'Quantitative Aptitude (35)', 'Reasoning Ability (35)'],
    defaultSections: [
      { nameEn: 'English Language', nameHi: 'English Language', count: 30 },
      { nameEn: 'Quantitative Aptitude', nameHi: 'गणित (Quant)', count: 35 },
      { nameEn: 'Reasoning Ability', nameHi: 'तर्कशक्ति (Reasoning)', count: 35 },
    ],
    patternNote: 'IBPS/SBI Prelims has 100 questions across 3 sections in 60 minutes with 0.25 negative marking.',
  },
  {
    examCode: 'IIT_JEE_MAIN',
    aliases: ['jee main', 'jee-main', 'iit jee main', 'iit-jee', 'jee paper 1', 'iit_jee_main'],
    examName: 'IIT-JEE Main (Paper-1)',
    paperMode: 'section_wise',
    targetQuestionCount: 75,
    durationMinutes: 180,
    marksPerQuestion: 4,
    defaultNegativeMarking: 1,
    sectionSummary: ['Physics (25)', 'Chemistry (25)', 'Mathematics (25)'],
    defaultSections: [
      { nameEn: 'Physics', nameHi: 'भौतिक विज्ञान (Physics)', count: 25 },
      { nameEn: 'Chemistry', nameHi: 'रसायन विज्ञान (Chemistry)', count: 25 },
      { nameEn: 'Mathematics', nameHi: 'गणित (Mathematics)', count: 25 },
    ],
    patternNote: 'NTA JEE Main Paper-1 CBT has 75 questions across 3 clickable sections (Physics 25, Chemistry 25, Mathematics 25) in 180 minutes, +4/-1.',
  },
  {
    examCode: 'IIT_JEE_ADVANCED',
    aliases: ['jee advanced', 'jee-advanced', 'iit jee advanced', 'iit_jee_advanced'],
    examName: 'IIT-JEE Advanced',
    paperMode: 'section_wise',
    targetQuestionCount: 54,
    durationMinutes: 180,
    marksPerQuestion: 4,
    defaultNegativeMarking: 1,
    sectionSummary: ['Physics (18)', 'Chemistry (18)', 'Mathematics (18)'],
    defaultSections: [
      { nameEn: 'Physics', nameHi: 'भौतिक विज्ञान (Physics)', count: 18 },
      { nameEn: 'Chemistry', nameHi: 'रसायन विज्ञान (Chemistry)', count: 18 },
      { nameEn: 'Mathematics', nameHi: 'गणित (Mathematics)', count: 18 },
    ],
    patternNote: 'IIT-JEE Advanced Paper has 3 clickable sections (Physics, Chemistry, Mathematics) in 180 minutes with deep conceptual MCQs & NAT.',
  },
  {
    examCode: 'NEET_UG',
    aliases: ['neet ug', 'neet-ug', 'neet medical', 'neet-ug-medical', 'aiims', 'neet_ug'],
    examName: 'NEET UG (Medical)',
    paperMode: 'section_wise',
    targetQuestionCount: 180,
    durationMinutes: 180,
    marksPerQuestion: 4,
    defaultNegativeMarking: 1,
    sectionSummary: ['Physics (45)', 'Chemistry (45)', 'Biology — Botany (45)', 'Biology — Zoology (45)'],
    defaultSections: [
      { nameEn: 'Physics', nameHi: 'भौतिक विज्ञान (Physics)', count: 45 },
      { nameEn: 'Chemistry', nameHi: 'रसायन विज्ञान (Chemistry)', count: 45 },
      { nameEn: 'Biology — Botany', nameHi: 'वनस्पति विज्ञान (Botany)', count: 45 },
      { nameEn: 'Biology — Zoology', nameHi: 'जन्तु विज्ञान (Zoology)', count: 45 },
    ],
    patternNote: 'NTA NEET UG has 180 mandatory questions across Physics (45), Chemistry (45), Botany (45), and Zoology (45) in 180 minutes, +4/-1 (720 marks).',
  },
  {
    examCode: 'CLAT_UG',
    aliases: ['clat', 'clat ug', 'clat-ug', 'clat-law', 'ailet', 'law entrance', 'clat_ug'],
    examName: 'CLAT UG (5-Year LLB)',
    paperMode: 'section_wise',
    targetQuestionCount: 120,
    durationMinutes: 120,
    marksPerQuestion: 1,
    defaultNegativeMarking: 0.25,
    sectionSummary: ['English Language (24)', 'Current Affairs & GK (28)', 'Legal Reasoning (32)', 'Logical Reasoning (24)', 'Quantitative Techniques (12)'],
    defaultSections: [
      { nameEn: 'English Language', nameHi: 'English Language', count: 24 },
      { nameEn: 'Current Affairs & GK', nameHi: 'करेंट अफेयर्स एवं GK', count: 28 },
      { nameEn: 'Legal Reasoning', nameHi: 'लीगल रीज़निंग (Legal)', count: 32 },
      { nameEn: 'Logical Reasoning', nameHi: 'लॉजिकल रीज़निंग (Logical)', count: 24 },
      { nameEn: 'Quantitative Techniques', nameHi: 'क्वांटिटेटिव टेक्निक्स (DI)', count: 12 },
    ],
    patternNote: 'Consortium of NLUs CLAT UG has 120 passage-based MCQs across 5 clickable sections in 120 minutes, +1/-0.25.',
  },
];

/**
 * Generates clean non-overlapping 0-based inclusive MockTestSection[] boundaries
 * for any section_wise exam blueprint based on actual available question count.
 */
export function buildDefaultSectionsForBlueprint(
  bp: OfficialExamBlueprint | null,
  questionCount: number
): MockTestSection[] | undefined {
  if (!bp || bp.paperMode === 'mixed' || !bp.defaultSections || bp.defaultSections.length === 0) {
    return undefined;
  }
  const total = Math.max(0, Math.floor(questionCount));
  if (total === 0) return undefined;

  const specTotal = bp.defaultSections.reduce((acc, s) => acc + s.count, 0) || total;
  const out: MockTestSection[] = [];
  let cursor = 0;

  bp.defaultSections.forEach((spec, idx) => {
    if (cursor >= total) return;
    const isLast = idx === bp.defaultSections!.length - 1;
    const proportional = Math.max(1, Math.round((spec.count / specTotal) * total));
    const endIndex = isLast ? total - 1 : Math.min(total - 1, cursor + proportional - 1);
    if (endIndex >= cursor) {
      out.push({
        nameEn: spec.nameEn,
        nameHi: spec.nameHi,
        startIndex: cursor,
        endIndex,
      });
      cursor = endIndex + 1;
    }
  });
  return out.length > 0 ? out : undefined;
}

export function resolveOfficialExamBlueprint(hint?: string | null): OfficialExamBlueprint | null {
  const norm = String(hint || '').trim().toLowerCase().replace(/[_-]+/g, ' ');
  if (!norm) return null;
  for (const bp of OFFICIAL_EXAM_BLUEPRINTS) {
    if (bp.examCode.toLowerCase().replace(/_/g, ' ') === norm) return bp;
    for (const alias of bp.aliases) {
      if (norm.includes(alias.replace(/[_-]+/g, ' '))) {
        return bp;
      }
    }
  }
  return null;
}

/** 5-minute inactivity auto-pause threshold for live Mock Test CBT mode */
export const INACTIVITY_PAUSE_MS = 5 * 60 * 1000;

export function shouldAutoPauseForInactivity(
  lastActivityTimestampMs: number,
  nowMs: number,
  thresholdMs = INACTIVITY_PAUSE_MS
): boolean {
  if (!Number.isFinite(lastActivityTimestampMs) || !Number.isFinite(nowMs)) return false;
  return nowMs - lastActivityTimestampMs >= thresholdMs;
}

const DISALLOWED_PYQ_HOSTS = new Set([
  'example.com',
  'www.example.com',
  'example.org',
  'example.net',
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  'placeholder.com',
  'dummy.com',
  'fake.com',
  'test.com',
  'none.com',
  'na.com',
]);

const PLACEHOLDER_URL_FRAGMENTS = [
  'placeholder',
  'example.com',
  'your-link',
  'insert-url',
  'fake-url',
  'dummy-link',
  'todo',
];

export function isAuthenticPyqSourceUrl(rawUrl?: string | null): { valid: boolean; reason?: string; host?: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, reason: 'Missing pyqSourceUrl — must provide a real direct HTTPS link to the source PYQ paper/question.' };
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    return { valid: false, reason: 'pyqSourceUrl must start with https:// (or http://).' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'pyqSourceUrl is not a valid URL.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || !host.includes('.') || DISALLOWED_PYQ_HOSTS.has(host)) {
    return { valid: false, reason: `pyqSourceUrl host "${host || 'unknown'}" is a placeholder or disallowed domain.` };
  }
  const lowered = trimmed.toLowerCase();
  for (const frag of PLACEHOLDER_URL_FRAGMENTS) {
    if (lowered.includes(frag)) {
      return { valid: false, reason: `pyqSourceUrl contains placeholder token "${frag}". Provide the actual authentic source page URL.` };
    }
  }
  // Reject bare homepages like https://testbook.com or https://ssc.nic.in/
  const cleanPath = parsed.pathname.replace(/\/+$/g, '');
  if ((!cleanPath || cleanPath === '') && !parsed.search) {
    return {
      valid: false,
      reason: `pyqSourceUrl ("${trimmed}") points only to a homepage. Provide the direct question/paper/PDF page URL so students can verify that exact PYQ.`,
    };
  }
  return { valid: true, host: host.replace(/^www\./, '') };
}

export interface InlinePyqExtraction {
  cleanedText: string;
  extractedExam?: string;
  extractedDate?: string;
  extractedShift?: string;
  extractedQuestionNumber?: string;
  extractedRaw?: string;
}

const EXAM_KEYWORD_PATTERN =
  '(?:RRB\\s*(?:NTPC|ALP|Group\\s*D|JE|RPF|Technician)|RRC\\s*Group\\s*D|SSC\\s*(?:CGL|CHSL|GD|MTS|CPO|JE|Stenographer)|UPSC\\s*(?:CSE|Prelims|CDS|NDA)?|BPSC|UPPSC|Bihar\\s*Police|CSBC|IBPS\\s*(?:PO|Clerk|RRB)|SBI\\s*(?:PO|Clerk)|CTET|Railway\\s*Exam|NTPC|Group\\s*D)';

// Matches bracketed or parenthesized inline PYQ tags anywhere in stem, e.g.
// "(RRB NTPC Question Paper Shift 1)", "[SSC GD 10 Jan 2023 Shift 2]", "(RRB ALP 14 Aug 2018 Shift 1 Q.42)"
const INLINE_BRACKETED_PYQ_RE = new RegExp(
  `\\s*[\\(\\[]\\s*(?:PYQ\\s*[:\\-·]?\\s*)?(?:Asked\\s+in\\s+)?(${EXAM_KEYWORD_PATTERN}[^\\)\\]]{0,95})[\\)\\]]`,
  'gi'
);

// Matches trailing dash/pipe PYQ suffix like " — RRB NTPC 18 Jan 2021 Shift 1"
const TRAILING_DASH_PYQ_RE = new RegExp(
  `\\s*[—\\-|]\\s*(?:PYQ\\s*[:\\-·]?\\s*)?(${EXAM_KEYWORD_PATTERN}[^\\n]{0,80})$`,
  'i'
);

const SHIFT_EXTRACT_RE = /\b(Shift\s*[-:]?\s*[1-4]|Morning\s*Shift|Evening\s*Shift|Afternoon\s*Shift|1st\s*Shift|2nd\s*Shift|3rd\s*Shift|शिफ्ट\s*[1-4])\b/i;
const DATE_EXTRACT_RE =
  /\b(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+\d{4}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|(?:19|20)\d{2})\b/i;
const QNUM_EXTRACT_RE = /\b(?:Q\.?\s*No\.?\s*|Q\.?\s*|Question\s*#?\s*)(\d{1,3})\b/i;

function parseRawPyqFragment(raw: string): Omit<InlinePyqExtraction, 'cleanedText'> {
  const compact = raw.replace(/\s+/g, ' ').trim();
  const shiftMatch = compact.match(SHIFT_EXTRACT_RE);
  const dateMatch = compact.match(DATE_EXTRACT_RE);
  const qNumMatch = compact.match(QNUM_EXTRACT_RE);

  let examPart = compact;
  if (shiftMatch) examPart = examPart.replace(shiftMatch[0], '');
  if (dateMatch) examPart = examPart.replace(dateMatch[0], '');
  if (qNumMatch) examPart = examPart.replace(qNumMatch[0], '');
  examPart = examPart
    .replace(/\b(Question\s*Paper|Official\s*Paper|Memory\s*Based|PYQ|Asked\s*in)\b/gi, '')
    .replace(/[\s,·|\-:]+$/g, '')
    .replace(/^[\s,·|\-:]+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return {
    extractedExam: examPart || undefined,
    extractedDate: dateMatch?.[1]?.trim(),
    extractedShift: shiftMatch?.[1]?.trim(),
    extractedQuestionNumber: qNumMatch?.[1]?.trim(),
    extractedRaw: compact,
  };
}

/**
 * Strips inline PYQ exam/shift/date citations accidentally embedded inside question text
 * (e.g., "Which is the state bird of Bihar? (RRB NTPC Question Paper Shift 1)")
 * and returns both the clean question stem and parsed PYQ provenance metadata.
 */
export function extractAndStripInlinePyqTag(rawText: string): InlinePyqExtraction {
  const input = String(rawText || '');
  if (!input.trim()) return { cleanedText: '' };

  let extracted: Omit<InlinePyqExtraction, 'cleanedText'> = {};
  let cleaned = input.replace(INLINE_BRACKETED_PYQ_RE, (_full, inner: string) => {
    if (!extracted.extractedRaw) {
      extracted = parseRawPyqFragment(inner);
    }
    return '';
  });

  if (!extracted.extractedRaw) {
    const dashMatch = cleaned.match(TRAILING_DASH_PYQ_RE);
    if (dashMatch && dashMatch[1]) {
      extracted = parseRawPyqFragment(dashMatch[1]);
      cleaned = cleaned.replace(TRAILING_DASH_PYQ_RE, '');
    }
  }

  cleaned = cleaned.replace(/\s{2,}/g, ' ').replace(/\s+([?।.!,:;])/g, '$1').trim();
  return {
    cleanedText: cleaned || input.trim(),
    ...extracted,
  };
}

export function normalizeQuestionPyqProvenance<T extends Partial<PracticeMcq>>(q: T): T {
  const enExt = extractAndStripInlinePyqTag(String(q.questionEn || ''));
  const hiExt = extractAndStripInlinePyqTag(String(q.questionHi || ''));

  const pyqExamName = (q.pyqExamName || enExt.extractedExam || hiExt.extractedExam || '').trim() || undefined;
  const pyqDate = (q.pyqDate || enExt.extractedDate || hiExt.extractedDate || '').trim() || undefined;
  const pyqShift = (q.pyqShift || enExt.extractedShift || hiExt.extractedShift || '').trim() || undefined;
  const rawQNum =
    q.pyqQuestionNumber !== undefined && q.pyqQuestionNumber !== null && String(q.pyqQuestionNumber).trim() !== ''
      ? String(q.pyqQuestionNumber).trim()
      : enExt.extractedQuestionNumber || hiExt.extractedQuestionNumber || undefined;

  return {
    ...q,
    ...(q.questionEn ? { questionEn: enExt.cleanedText } : {}),
    ...(q.questionHi ? { questionHi: hiExt.cleanedText } : {}),
    ...(pyqExamName ? { pyqExamName } : {}),
    ...(pyqDate ? { pyqDate } : {}),
    ...(pyqShift ? { pyqShift } : {}),
    ...(rawQNum ? { pyqQuestionNumber: rawQNum } : {}),
    ...(typeof q.pyqSourceUrl === 'string' && q.pyqSourceUrl.trim() ? { pyqSourceUrl: q.pyqSourceUrl.trim() } : {}),
    ...(typeof q.pyqSourceLabel === 'string' && q.pyqSourceLabel.trim() ? { pyqSourceLabel: q.pyqSourceLabel.trim() } : {}),
  };
}

export function validateAuthenticPyqQuestion(
  q: Partial<PracticeMcq>,
  index: number
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const label = `questions[${index}]`;
  const urlCheck = isAuthenticPyqSourceUrl(q.pyqSourceUrl);
  if (!urlCheck.valid) {
    errors.push(`${label}: ${urlCheck.reason}`);
  }
  if (!q.pyqExamName || String(q.pyqExamName).trim().length < 2) {
    errors.push(`${label}: Missing pyqExamName (e.g., "RRB NTPC CBT-1", "SSC GD Constable", "Bihar Police Constable").`);
  }
  const hasDateOrShift = Boolean(
    (q.pyqDate && String(q.pyqDate).trim().length >= 4) || (q.pyqShift && String(q.pyqShift).trim().length >= 2)
  );
  if (!hasDateOrShift) {
    errors.push(`${label}: Missing pyqDate / pyqShift (e.g., pyqDate: "18 Jan 2021", pyqShift: "Shift 1").`);
  }
  const qNumStr = q.pyqQuestionNumber !== undefined && q.pyqQuestionNumber !== null ? String(q.pyqQuestionNumber).trim() : '';
  if (!qNumStr) {
    errors.push(`${label}: Missing pyqQuestionNumber (exact original Q. No. from the source paper, e.g., "Q.42" or 42).`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateAuthenticPyqBatch(questions: Array<Partial<PracticeMcq>>): {
  valid: boolean;
  errors: string[];
} {
  const allErrors: string[] = [];
  for (let i = 0; i < questions.length; i += 1) {
    const res = validateAuthenticPyqQuestion(questions[i], i);
    if (!res.valid) {
      allErrors.push(...res.errors);
      if (allErrors.length >= 12) break;
    }
  }
  return { valid: allErrors.length === 0, errors: allErrors };
}

export interface FormattedPyqTag {
  hasTag: boolean;
  displayText: string;
  compactText: string;
  examName?: string;
  date?: string;
  shift?: string;
  questionNumberLabel?: string;
  sourceUrl?: string;
  sourceHost?: string;
}

export function formatPyqDisplayTag(
  q: Partial<PracticeMcq>,
  fallback?: { examTag?: string; pyqSourceYears?: string }
): FormattedPyqTag {
  const normalized = normalizeQuestionPyqProvenance(q);
  const examName = (normalized.pyqExamName || fallback?.examTag || '').trim() || undefined;
  const date = (normalized.pyqDate || '').trim() || undefined;
  const shift = (normalized.pyqShift || '').trim() || undefined;
  const rawQNum =
    normalized.pyqQuestionNumber !== undefined && normalized.pyqQuestionNumber !== null
      ? String(normalized.pyqQuestionNumber).trim()
      : '';
  const questionNumberLabel = rawQNum
    ? /^q\.?\s*/i.test(rawQNum)
      ? rawQNum.replace(/^q\.?\s*/i, 'Q.')
      : `Q.${rawQNum}`
    : undefined;

  const urlCheck = isAuthenticPyqSourceUrl(normalized.pyqSourceUrl);
  const sourceUrl = urlCheck.valid ? normalized.pyqSourceUrl : undefined;
  const sourceHost = urlCheck.valid ? normalized.pyqSourceLabel || urlCheck.host : undefined;

  const parts: string[] = [];
  if (examName) parts.push(examName);
  if (date) parts.push(date);
  if (shift) parts.push(shift);
  if (questionNumberLabel) parts.push(questionNumberLabel);

  const hasTag = parts.length > 0 || Boolean(sourceUrl);
  const displayText = parts.join(' · ') || (fallback?.pyqSourceYears ? String(fallback.pyqSourceYears).trim() : '');
  const compactParts = [examName, date || shift, questionNumberLabel].filter(Boolean);
  const compactText = compactParts.join(' · ') || displayText;

  return {
    hasTag,
    displayText,
    compactText,
    examName,
    date,
    shift,
    questionNumberLabel,
    sourceUrl,
    sourceHost,
  };
}

export interface MockCompletenessReport {
  isFullLengthTarget: boolean;
  requiredCount: number;
  currentCount: number;
  isComplete: boolean;
  remainingQuestionsNeeded: number;
  recommendedStatus: 'published' | 'draft';
  paperMode: ExamPaperMode;
  blueprint: OfficialExamBlueprint | null;
}

export function evaluateMockTestCompleteness(params: {
  isFullLength?: boolean;
  mockType?: string;
  mockCategory?: string;
  mockCategorySlug?: string;
  examHint?: string;
  questionsCount: number;
  targetQuestionCount?: number;
  requestedPaperMode?: ExamPaperMode;
}): MockCompletenessReport {
  const isFullLengthTarget = Boolean(
    params.isFullLength ||
      params.mockType === 'full_length_exam' ||
      params.mockCategory === 'full_length' ||
      params.mockCategorySlug === 'full_length_exam'
  );
  const bp = resolveOfficialExamBlueprint(params.examHint);
  // Authoritative blueprint paperMode ALWAYS wins for recognized official exams so AI cannot misclassify RRB NTPC as mixed or RRB ALP as section_wise
  const paperMode: ExamPaperMode = bp ? bp.paperMode : params.requestedPaperMode || 'section_wise';

  if (!isFullLengthTarget) {
    return {
      isFullLengthTarget: false,
      requiredCount: Math.max(1, params.questionsCount),
      currentCount: params.questionsCount,
      isComplete: params.questionsCount > 0,
      remainingQuestionsNeeded: 0,
      recommendedStatus: 'published',
      paperMode,
      blueprint: bp,
    };
  }

  const requiredCount = Math.max(
    1,
    typeof params.targetQuestionCount === 'number' && params.targetQuestionCount >= 10
      ? Math.floor(params.targetQuestionCount)
      : bp?.targetQuestionCount || 100
  );
  const remainingQuestionsNeeded = Math.max(0, requiredCount - params.questionsCount);
  const isComplete = remainingQuestionsNeeded === 0;

  return {
    isFullLengthTarget: true,
    requiredCount,
    currentCount: params.questionsCount,
    isComplete,
    remainingQuestionsNeeded,
    recommendedStatus: isComplete ? 'published' : 'draft',
    paperMode,
    blueprint: bp,
  };
}

export const STRICT_PYQ_SOURCE_AND_CHECKLIST_RULE_TEXT =
  'MANDATORY AUTHENTIC PYQ SOURCE & EXAM-PATTERN RESEARCH CHECKLIST (HARD SERVER-ENFORCED): ' +
  '(1) ZERO AI-FABRICATED QUESTIONS: Every question in EVERY mock test (Full-Length, Chapter-Wise, Mini, Exam-Oriented Mini, Current Affairs, Subject) MUST be a 100% authentic Previous-Year Question (PYQ) or verifiable real exam/news source from the internet — NEVER invent synthetic MCQs. ' +
  '(2) MANDATORY PER-QUESTION PROVENANCE FIELDS: Every question MUST pass `pyqExamName` (e.g., "RRB NTPC CBT-1"), `pyqDate` (e.g., "18 Jan 2021"), `pyqShift` (e.g., "Shift 1"), `pyqQuestionNumber` (exact original question number on the source paper, e.g., "Q.42"), AND `pyqSourceUrl` (real direct HTTPS page/PDF URL from ANY authentic platform — Testbook, Oliveboard, Adda247, Prepp, JagranJosh, official RRB/SSC/CSBC/BPSC/UPSC PDFs, etc.). Bare homepages and placeholder URLs are HARD-REJECTED. ' +
  '(3) NEVER WRITE EXAM/SHIFT TAGS INSIDE QUESTION TEXT: Never put "(RRB NTPC Shift 1)" inside `questionEn`/`questionHi`; always pass them in the structured PYQ fields so the CBT header renders them cleanly in the designated top-right source slot. ' +
  '(4) STRICT REAL EXAM PATTERN (SECTION-WISE vs MIXED — SERVER-ENFORCED): Before creating any mock test, verify exact official exam pattern — exact total questions, durationMinutes, marksPerQuestion, negative marking, and exact `paperMode`: "section_wise" for tabbed exams like RRB NTPC CBT-1 [100 Qs: GA 40 / Maths 30 / Reasoning 30], RRB Group D [100 Qs], SSC GD [80 Qs], SSC CGL/CHSL [100 Qs], Bihar Police [100 Qs], IIT-JEE Main [75 Qs], NEET UG [180 Qs], CLAT UG [120 Qs]; and "mixed" ONLY for unified single-stream papers like RRB ALP CBT-1 [75 Qs], BPSC Prelims [150 Qs], UPSC CSE Prelims [100 Qs]. Never put mixed questions into a section-wise exam or vice-versa! ' +
  '(5) ZERO-EXCUSE FULL-LENGTH COMPLETION: Incomplete full-length mocks (e.g., 25 or 50 Qs when the official exam has 75/80/100/120/150/180 Qs) are automatically held as `draft` and hidden from students until you finish appending authentic PYQ batches via `exam_append_mock_test_questions` to reach 100% `targetQuestionCount`, at which point they auto-publish.';
