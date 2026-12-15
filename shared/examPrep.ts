// shared/examPrep.ts
// Pure, framework-free domain engine for:
// 1. Exam Prep Two-Tier Subjects & Sub-Tabs
// 2. Railway RRB NTPC / Group D Q-A One-Liner Generator (varied stems, zero repetitive "हाल ही में...")
// 3. Authentic TCS iON 5-State CBT Question Palette & Evaluation Engine
// 4. Offline Standalone .HTML Generator for Non-CA Subjects

import type { CurrentAffairPost, ExamSubject, PracticeMcq, SubjectStudyItem } from './types';
import { A4_PRINT_CSS_BLOCK, renderMathToStandaloneHtml, sanitizeFigureSvg } from './v24Rules';
import { BRAND_NAME, BRAND_TAGLINE_EN } from './version';

export type SubjectSubTabId =
  | 'home'
  | 'exam'
  | 'chapters'
  | 'one_liners'
  | 'important'
  | 'quiz'
  | 'mock_test'
  | 'download'
  | 'class_notes';

export interface SubjectSubTabMeta {
  id: SubjectSubTabId;
  labelEn: string;
  labelHi: string;
}

export const SUBJECT_SUB_NAV_TABS: readonly SubjectSubTabMeta[] = [
  { id: 'home', labelEn: 'Home', labelHi: 'Home' },
  { id: 'exam', labelEn: 'Exam', labelHi: 'Exam' },
  { id: 'chapters', labelEn: 'Chapters', labelHi: 'अध्याय' },
  { id: 'one_liners', labelEn: 'One-Liners', labelHi: 'One-Liners' },
  { id: 'important', labelEn: 'Important', labelHi: 'महत्वपूर्ण' },
  { id: 'quiz', labelEn: 'Quiz', labelHi: 'Quiz' },
  { id: 'mock_test', labelEn: 'Mock Test', labelHi: 'Mock Test' },
  { id: 'download', labelEn: 'Download', labelHi: 'Download' },
  { id: 'class_notes', labelEn: 'Class Notes', labelHi: 'Class Notes' },
] as const;

export type ExamPrepGlobalHubId = 'quiz' | 'mock_test' | 'download' | 'class_notes';

export const DEFAULT_EXAM_SUBJECTS: readonly Omit<ExamSubject, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'subj_current_affairs',
    slug: 'current-affairs',
    nameEn: 'Current Affairs',
    nameHi: 'करंट अफेयर्स',
    descriptionEn: 'Daily, Weekly, Monthly to 2-Year verified exam current affairs, Static GK & RRB mock tests.',
    descriptionHi: 'दैनिक, साप्ताहिक, मासिक से 2 वर्ष तक के सत्यापित करंट अफेयर्स, स्टैटिक जीके व मॉक टेस्ट।',
    icon: 'newspaper',
    accentColor: '#007DA8',
    displayOrder: 1,
    isSystem: true,
    isActive: true,
    createdBy: 'system',
  },
  {
    id: 'subj_physics',
    slug: 'physics',
    nameEn: 'Physics',
    nameHi: 'भौतिक विज्ञान',
    descriptionEn: 'Mechanics, Optics, Electricity, Magnetism, Sound, Units & SI formulas for RRB, SSC & Defence.',
    descriptionHi: 'यांत्रिकी, प्रकाशिकी, विद्युत, चुंबकत्व, ध्वनि व SI मात्रक — RRB व SSC के लिए।',
    icon: 'atom',
    accentColor: '#2563EB',
    displayOrder: 2,
    isSystem: true,
    isActive: true,
    createdBy: 'system',
  },
  {
    id: 'subj_chemistry',
    slug: 'chemistry',
    nameEn: 'Chemistry',
    nameHi: 'रसायन विज्ञान',
    descriptionEn: 'Periodic Table, Acids & Bases, Metals, Alloys, Chemical Formulas & Everyday Chemistry.',
    descriptionHi: 'आवर्त सारणी, अम्ल-क्षार, धातु-मिश्रधातु, रासायनिक सूत्र एवं दैनिक जीवन में रसायन।',
    icon: 'flask',
    accentColor: '#7C3AED',
    displayOrder: 3,
    isSystem: true,
    isActive: true,
    createdBy: 'system',
  },
  {
    id: 'subj_biology',
    slug: 'biology',
    nameEn: 'Biology',
    nameHi: 'जीव विज्ञान',
    descriptionEn: 'Human Body Systems, Vitamins, Diseases, Cell Biology, Plant Kingdom & Genetics.',
    descriptionHi: 'मानव शरीर तंत्र, विटामिन, रोग, कोशिका विज्ञान, पादप जगत एवं आनुवंशिकी।',
    icon: 'dna',
    accentColor: '#059669',
    displayOrder: 4,
    isSystem: true,
    isActive: true,
    createdBy: 'system',
  },
  {
    id: 'subj_geography',
    slug: 'geography',
    nameEn: 'Geography',
    nameHi: 'भूगोल',
    descriptionEn: 'Indian Rivers, Passes, National Parks, Soils, Climate, Minerals & World Geography.',
    descriptionHi: 'भारतीय नदियाँ, दर्रे, राष्ट्रीय उद्यान, मिट्टियाँ, जलवायु, खनिज एवं विश्व भूगोल।',
    icon: 'globe',
    accentColor: '#0D9488',
    displayOrder: 5,
    isSystem: true,
    isActive: true,
    createdBy: 'system',
  },
  {
    id: 'subj_polity',
    slug: 'polity',
    nameEn: 'Polity',
    nameHi: 'राजव्यवस्था',
    descriptionEn: 'Indian Constitution, Articles, Amendments, Fundamental Rights, Parliament & Panchayati Raj.',
    descriptionHi: 'भारतीय संविधान, अनुच्छेद, संशोधन, मौलिक अधिकार, संसद एवं पंचायती राज।',
    icon: 'landmark',
    accentColor: '#D97706',
    displayOrder: 6,
    isSystem: true,
    isActive: true,
    createdBy: 'system',
  },
  {
    id: 'subj_history',
    slug: 'history',
    nameEn: 'History',
    nameHi: 'इतिहास',
    descriptionEn: 'Ancient, Medieval & Modern Indian History, Freedom Struggle, Dynasties & Battles.',
    descriptionHi: 'प्राचीन, मध्यकालीन व आधुनिक भारत का इतिहास, स्वतंत्रता संग्राम एवं प्रमुख युद्ध।',
    icon: 'scroll',
    accentColor: '#B45309',
    displayOrder: 7,
    isSystem: true,
    isActive: true,
    createdBy: 'system',
  },
  {
    id: 'subj_economy',
    slug: 'economy',
    nameEn: 'Economy',
    nameHi: 'अर्थव्यवस्था',
    descriptionEn: 'RBI Monetary Policy, Five-Year Plans, Union Budget, GST, Banking Terms & NITI Aayog.',
    descriptionHi: 'RBI मौद्रिक नीति, पंचवर्षीय योजनाएँ, बजट, GST, बैंकिंग शब्दावली एवं नीति आयोग।',
    icon: 'trending-up',
    accentColor: '#0284C7',
    displayOrder: 8,
    isSystem: true,
    isActive: true,
    createdBy: 'system',
  },
  {
    id: 'subj_reasoning',
    slug: 'reasoning',
    nameEn: 'Reasoning',
    nameHi: 'रीजनिंग',
    descriptionEn: 'Series, Coding-Decoding, Blood Relations, Direction Sense, Syllogism, Puzzles, Mirror/Water Image & Dice for RRB & SSC.',
    descriptionHi: 'Number Series, Coding-Decoding, Blood Relations, Direction Sense, Syllogism, Puzzles व Non-Verbal Reasoning — RRB व SSC के लिए।',
    icon: 'brain',
    accentColor: '#4F46E5',
    displayOrder: 9,
    isSystem: true,
    isActive: true,
    createdBy: 'system',
  },
];

// ============================================================================
// RAILWAY RRB NTPC / GROUP D EXAM-STYLE Q-A ONE-LINER FORMATTER
// ============================================================================

export interface RrbQaOneLiner {
  sequenceNumber: number;
  articleSlug: string;
  date: string;
  category: string;
  questionHi: string;
  answerHi: string;
  questionEn: string;
  answerEn: string;
  styleTag: string;
}

function stripRepetitiveOpening(text: string): string {
  return String(text || '')
    .replace(/^(?:हाल ही में|ताजा खबर[:：]?|ब्रेकिंग[:：]?|Recently,?\s*|Latest:?\s*)/i, '')
    .trim();
}

function extractCompactAnswer(text: string, maxLen = 78): string {
  const clean = stripRepetitiveOpening(text)
    .replace(/^[-•*]\s*/, '')
    .replace(/\.$/, '')
    .trim();
  if (!clean) return '';
  // If formatted like "Key: Value", prefer Value when informative
  const colonIdx = clean.indexOf(':');
  if (colonIdx > 2 && colonIdx < 32 && clean.length - colonIdx > 8) {
    const rhs = clean.slice(colonIdx + 1).trim();
    if (rhs.length >= 4) {
      return rhs.length > maxLen ? `${rhs.slice(0, maxLen - 1).trim()}…` : rhs;
    }
  }
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1).trim()}…` : clean;
}

/**
 * Generates an authentic Railway RRB NTPC / Group D exam-style Question–Answer one-liner
 * from a Current Affairs article — using varied natural question stems (NEVER repeating "हाल ही में..."
 * on every line!) and pairing each crisp question with a direct answer separated by an em-dash.
 */
export function buildRrbQaOneLiner(
  article: CurrentAffairPost,
  sequenceNumber: number
): RrbQaOneLiner {
  const cat = String(article.category || 'Current Affairs').trim();
  const catLower = cat.toLowerCase();
  const firstMcq = Array.isArray(article.mcqs) && article.mcqs.length > 0 ? article.mcqs[0] : null;

  // Prefer the article's verified MCQ question + exact correct answer when present (highest exam fidelity!)
  if (
    firstMcq &&
    firstMcq.questionEn &&
    Array.isArray(firstMcq.optionsEn) &&
    firstMcq.optionsEn[firstMcq.correctIndex]
  ) {
    const qEn = stripRepetitiveOpening(firstMcq.questionEn);
    const qHi = stripRepetitiveOpening(firstMcq.questionHi || firstMcq.questionEn);
    const ansEn = String(firstMcq.optionsEn[firstMcq.correctIndex] || '').trim();
    const ansHi = String(
      (firstMcq.optionsHi && firstMcq.optionsHi[firstMcq.correctIndex]) || ansEn
    ).trim();

    return {
      sequenceNumber,
      articleSlug: article.slug,
      date: article.date,
      category: cat,
      questionHi: qHi.endsWith('?') ? qHi : `${qHi}?`,
      answerHi: ansHi,
      questionEn: qEn.endsWith('?') ? qEn : `${qEn}?`,
      answerEn: ansEn,
      styleTag: cat,
    };
  }

  // Otherwise craft varied RRB exam-style Q-A stems based on category + deterministic index rotation
  const headHi = stripRepetitiveOpening(article.headlineHi || article.headlineEn);
  const headEn = stripRepetitiveOpening(article.headlineEn);
  const takeawayHi =
    article.keyTakeawaysHi?.[0] ||
    article.staticGkHi?.[0] ||
    article.summaryHi ||
    headHi;
  const takeawayEn =
    article.keyTakeawaysEn?.[0] ||
    article.staticGkEn?.[0] ||
    article.summaryEn ||
    headEn;

  const ansHi = extractCompactAnswer(takeawayHi, 90) || headHi;
  const ansEn = extractCompactAnswer(takeawayEn, 90) || headEn;

  const variant = sequenceNumber % 5;

  if (catLower.includes('sport') || catLower.includes('award')) {
    return {
      sequenceNumber,
      articleSlug: article.slug,
      date: article.date,
      category: cat,
      questionHi: `खेल एवं पुरस्कार संदर्भ में '${headHi}' से जुड़ा प्रमुख परीक्षा तथ्य क्या है?`,
      answerHi: ansHi,
      questionEn: `In Sports & Awards, what is the key exam fact regarding "${headEn}"?`,
      answerEn: ansEn,
      styleTag: 'Sports & Awards',
    };
  }

  if (catLower.includes('science') || catLower.includes('defence') || catLower.includes('space')) {
    return {
      sequenceNumber,
      articleSlug: article.slug,
      date: article.date,
      category: cat,
      questionHi: `विज्ञान एवं रक्षा क्षेत्र में '${headHi}' की मुख्य विशेषता क्या है?`,
      answerHi: ansHi,
      questionEn: `In Science & Defence, what is the core highlight of "${headEn}"?`,
      answerEn: ansEn,
      styleTag: 'Science & Defence',
    };
  }

  if (catLower.includes('econom') || catLower.includes('bank')) {
    return {
      sequenceNumber,
      articleSlug: article.slug,
      date: article.date,
      category: cat,
      questionHi: `आर्थिक एवं बैंकिंग परिदृश्य में '${headHi}' के अंतर्गत मुख्य बिंदु क्या निर्धारित किया गया है?`,
      answerHi: ansHi,
      questionEn: `Under Economy & Banking, what key figure or decision was announced in "${headEn}"?`,
      answerEn: ansEn,
      styleTag: 'Economy & Banking',
    };
  }

  const hiStems = [
    `'${headHi}' के संबंध में प्रतियोगी परीक्षा हेतु सबसे महत्वपूर्ण तथ्य कौन-सा है?`,
    `चर्चा में रहे '${headHi}' का प्रमुख निष्कर्ष या लक्ष्य क्या है?`,
    `'${headHi}' किस प्रमुख निर्णय अथवा उपलब्धि से संबंधित है?`,
    `परीक्षा की दृष्टि से '${headHi}' के बारे में प्रमुख बिंदु क्या है?`,
    `'${headHi}' के तहत कौन-सा मुख्य प्रावधान या तथ्य दर्ज किया गया है?`,
  ];
  const enStems = [
    `What is the key exam-oriented fact associated with "${headEn}"?`,
    `Which major milestone or target is highlighted under "${headEn}"?`,
    `What primary decision or outcome defines "${headEn}"?`,
    `From an RRB/SSC exam perspective, what is the core takeaway of "${headEn}"?`,
    `Which notable provision or achievement is linked to "${headEn}"?`,
  ];

  return {
    sequenceNumber,
    articleSlug: article.slug,
    date: article.date,
    category: cat,
    questionHi: hiStems[variant],
    answerHi: ansHi,
    questionEn: enStems[variant],
    answerEn: ansEn,
    styleTag: cat,
  };
}

// ============================================================================
// AUTHENTIC RAILWAY RRB CBT (TCS iON) 5-STATE PALETTE & EVALUATION ENGINE
// ============================================================================

export type CbtPaletteState =
  | 'not_visited'
  | 'not_answered'
  | 'answered'
  | 'marked_review'
  | 'answered_marked';

export interface CbtPaletteSummary {
  total: number;
  notVisited: number;
  notAnswered: number;
  answered: number;
  markedReview: number;
  answeredMarked: number;
  evaluatedCount: number; // answered + answeredMarked (official TCS iON rule)
}

/**
 * Computes exact TCS iON 5-state classification for a single question.
 */
export function getCbtQuestionState(params: {
  questionId: string;
  visitedIds: Record<string, boolean>;
  answers: Record<string, number>;
  markedReview: Record<string, boolean>;
}): CbtPaletteState {
  const { questionId, visitedIds, answers, markedReview } = params;
  const hasAnswer = typeof answers[questionId] === 'number';
  const isMarked = Boolean(markedReview[questionId]);
  const isVisited = Boolean(visitedIds[questionId]);

  if (hasAnswer && isMarked) return 'answered_marked';
  if (hasAnswer) return 'answered';
  if (isMarked) return 'marked_review';
  if (isVisited) return 'not_answered';
  return 'not_visited';
}

/**
 * Aggregates live 5-state counters for the TCS iON Question Palette panel.
 */
export function computeCbtPaletteSummary(params: {
  questionIds: string[];
  visitedIds: Record<string, boolean>;
  answers: Record<string, number>;
  markedReview: Record<string, boolean>;
}): CbtPaletteSummary {
  let notVisited = 0;
  let notAnswered = 0;
  let answered = 0;
  let markedReview = 0;
  let answeredMarked = 0;

  for (const questionId of params.questionIds) {
    const st = getCbtQuestionState({
      questionId,
      visitedIds: params.visitedIds,
      answers: params.answers,
      markedReview: params.markedReview,
    });
    if (st === 'not_visited') notVisited += 1;
    else if (st === 'not_answered') notAnswered += 1;
    else if (st === 'answered') answered += 1;
    else if (st === 'marked_review') markedReview += 1;
    else if (st === 'answered_marked') answeredMarked += 1;
  }

  return {
    total: params.questionIds.length,
    notVisited,
    notAnswered,
    answered,
    markedReview,
    answeredMarked,
    evaluatedCount: answered + answeredMarked,
  };
}

export interface CbtEvaluationResult {
  totalQuestions: number;
  attempted: number;
  evaluatedMarkedCount: number;
  correct: number;
  wrong: number;
  unattempted: number;
  positiveMarks: number;
  negativeDeduction: number;
  netScore: number;
  maxMarks: number;
  accuracyPct: number;
}

/**
 * Evaluates a completed CBT submission strictly following official Railway RRB / TCS iON rules:
 * Both 'answered' AND 'answered_marked' questions are evaluated toward final score.
 */
export function evaluateCbtSubmission(
  questions: PracticeMcq[],
  answers: Record<string, number>,
  markedReview: Record<string, boolean>,
  marksPerQuestion = 1,
  negativeMarking: 0 | 0.25 | 0.33 | 0.5 | 1 = 0.33
): CbtEvaluationResult {
  let correct = 0;
  let wrong = 0;
  let unattempted = 0;
  let evaluatedMarkedCount = 0;

  for (const q of questions) {
    const chosen = answers[q.id];
    if (typeof chosen !== 'number') {
      unattempted += 1;
      continue;
    }
    if (markedReview[q.id]) {
      evaluatedMarkedCount += 1;
    }
    if (chosen === q.correctIndex) {
      correct += 1;
    } else {
      wrong += 1;
    }
  }

  const attempted = correct + wrong;
  const positiveMarks = Number((correct * marksPerQuestion).toFixed(2));
  const negativeDeduction = Number((wrong * negativeMarking).toFixed(2));
  const netScore = Number((positiveMarks - negativeDeduction).toFixed(2));
  const maxMarks = Number((questions.length * marksPerQuestion).toFixed(2));
  const accuracyPct = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;

  return {
    totalQuestions: questions.length,
    attempted,
    evaluatedMarkedCount,
    correct,
    wrong,
    unattempted,
    positiveMarks,
    negativeDeduction,
    netScore,
    maxMarks,
    accuracyPct,
  };
}

// ============================================================================
// STANDALONE OFFLINE .HTML STUDY SHEET GENERATOR FOR NON-CA SUBJECTS
// ============================================================================

function escapeHtmlSafe(v: unknown): string {
  return String(v || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildOfflineSubjectHtml(params: {
  subject: ExamSubject;
  items: SubjectStudyItem[];
  langMode: 'en' | 'hi' | 'bilingual';
  sectionFilter?: 'all' | 'chapter' | 'one_liner' | 'important' | 'class_notes';
}): string {
  const { subject, items, langMode, sectionFilter = 'all' } = params;
  const filtered = sectionFilter === 'all' ? items : items.filter((i) => i.contentType === sectionFilter);
  const showHi = langMode === 'hi' || langMode === 'bilingual';
  const showEn = langMode === 'en' || langMode === 'bilingual';

  const allMcqs: Array<PracticeMcq & { sourceTitle: string }> = [];

  const cardsHtml = filtered
    .map((item, idx) => {
      for (const m of item.mcqs || []) {
        allMcqs.push({ ...m, sourceTitle: showHi ? item.titleHi || item.titleEn : item.titleEn });
      }
      const qaHtml =
        item.qaPairs && item.qaPairs.length > 0
          ? `<div class="qa-list">${item.qaPairs
              .map(
                (qa, qi) =>
                  `<div class="qa-row"><span class="q-num">${qi + 1}.</span> <span class="q-text">${renderMathToStandaloneHtml(
                    showHi ? qa.questionHi || qa.questionEn : qa.questionEn
                  )}</span> <span class="q-dash">—</span> <strong class="q-ans">${renderMathToStandaloneHtml(
                    showHi ? qa.answerHi || qa.answerEn : qa.answerEn
                  )}</strong></div>`
              )
              .join('')}</div>`
          : '';

      const points = (showHi && item.keyPointsHi?.length ? item.keyPointsHi : item.keyPointsEn) || [];
      const pointsHtml = points.length
        ? `<ul>${points.map((pt) => `<li>${renderMathToStandaloneHtml(pt)}</li>`).join('')}</ul>`
        : '';

      return `<section class="card">
        <div class="meta">#${idx + 1} · ${escapeHtmlSafe(item.contentType.toUpperCase())} · ${escapeHtmlSafe(
          item.examTags.join(', ')
        )}</div>
        ${showHi ? `<h2>${renderMathToStandaloneHtml(item.titleHi || item.titleEn)}</h2>` : ''}
        ${showEn && (!showHi || item.titleEn !== item.titleHi) ? `<h3 class="sub">${renderMathToStandaloneHtml(item.titleEn)}</h3>` : ''}
        ${showHi ? `<p>${renderMathToStandaloneHtml(item.bodyHi || item.summaryHi || item.bodyEn)}</p>` : ''}
        ${showEn && (!showHi || item.bodyEn !== item.bodyHi) ? `<p class="en">${renderMathToStandaloneHtml(item.bodyEn || item.summaryEn)}</p>` : ''}
        ${qaHtml}
        ${pointsHtml}
      </section>`;
    })
    .join('\n');

  const renderMcqBlock = (m: PracticeMcq, i: number) => {
    const opts = showHi && m.optionsHi?.length ? m.optionsHi : m.optionsEn;
    const correctOpt = opts[m.correctIndex] || '';
    const safeSvg = sanitizeFigureSvg(m.figureSvg);
    const figHtml = safeSvg
      ? `<div class="figure-box" style="margin:8px 0;padding:8px;border:1px solid #cbd5e1;border-radius:8px;text-align:center;">${safeSvg}</div>`
      : m.figureImageUrl && /^https?:\/\//i.test(m.figureImageUrl)
        ? `<div class="figure-box" style="margin:8px 0;text-align:center;"><img src="${escapeHtmlSafe(m.figureImageUrl)}" alt="${escapeHtmlSafe(m.figureAlt || 'Figure')}" style="max-width:100%;max-height:220px;border-radius:8px;" /></div>`
        : '';
    const tableHtml = m.figureTable?.headers?.length
      ? `<div class="figure-box" style="margin:8px 0;overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:12.5px;"><thead><tr>${m.figureTable.headers.map((h) => `<th style="border:1px solid #cbd5e1;padding:5px 8px;background:#f1f5f9;text-align:left;">${renderMathToStandaloneHtml(h)}</th>`).join('')}</tr></thead><tbody>${(m.figureTable.rows || []).map((r) => `<tr>${r.map((c) => `<td style="border:1px solid #e2e8f0;padding:4px 8px;">${renderMathToStandaloneHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
      : '';
    const steps = (showHi ? m.solutionStepsHi : m.solutionStepsEn) || m.solutionStepsHi || m.solutionStepsEn || [];
    const stepsHtml = steps.length
      ? `<ol style="margin:6px 0 4px 18px;padding:0;font-size:13px;">${steps.map((s) => `<li>${renderMathToStandaloneHtml(s)}</li>`).join('')}</ol>`
      : '';
    const tip = (showHi ? m.shortcutTipHi || m.shortcutTipEn : m.shortcutTipEn || m.shortcutTipHi) || '';
    const tipHtml = tip ? `<p style="margin:4px 0 0;font-size:12.5px;color:#92400e;"><strong>⚡ Shortcut:</strong> ${renderMathToStandaloneHtml(tip)}</p>` : '';
    return `<div class="mcq">
      <p><strong>Q${i + 1}.</strong> ${renderMathToStandaloneHtml(showHi ? m.questionHi || m.questionEn : m.questionEn)}</p>
      ${figHtml}${tableHtml}
      <ol type="A">${opts.map((o) => `<li>${renderMathToStandaloneHtml(o)}</li>`).join('')}</ol>
      <div class="ans"><strong>${showHi ? 'सही उत्तर:' : 'Answer:'}</strong> ${renderMathToStandaloneHtml(correctOpt)}${
        m.explanationHi || m.explanationEn
          ? ` — ${renderMathToStandaloneHtml(showHi ? m.explanationHi || m.explanationEn : m.explanationEn)}`
          : ''
      }${stepsHtml}${tipHtml}</div>
    </div>`;
  };

  const mcqHtml = allMcqs.length
    ? `<section class="mcq-sec">
        <h2>Practice MCQs (${allMcqs.length} Questions)</h2>
        ${allMcqs.map((m, i) => renderMcqBlock(m, i)).join('')}
      </section>`
    : '';

  return `<!doctype html>
<html lang="${langMode === 'en' ? 'en' : 'hi'}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtmlSafe(subject.nameEn)} Study Digest — ${escapeHtmlSafe(BRAND_NAME)}</title>
  <style>
    body{font-family:system-ui,-apple-system,'Noto Sans Devanagari',sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:18px;line-height:1.65}
    .wrap{max-width:920px;margin:0 auto}
    header{background:#00122E;color:#fff;padding:22px;border-radius:14px;margin-bottom:20px}
    header h1{margin:0;font-size:22px}
    header p{margin:6px 0 0;font-size:13px;color:#cbd5e1}
    .card,.mcq-sec{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:18px;margin-bottom:14px}
    .meta{font-size:11px;font-weight:700;color:#007DA8;letter-spacing:.04em;margin-bottom:6px}
    h2{margin:4px 0 8px;font-size:17px;color:#0f172a}
    .sub{margin:0 0 8px;font-size:14px;color:#475569;font-weight:600}
    .en{color:#334155;font-size:13.5px}
    .qa-list{background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px;margin:10px 0}
    .qa-row{padding:6px 0;border-bottom:1px solid #e2e8f0;font-size:14px}
    .qa-row:last-child{border-bottom:0}
    .q-num{font-weight:700;color:#007DA8}
    .q-ans{color:#059669}
    .mcq{padding:10px 0;border-bottom:1px solid #e2e8f0}
    .mcq:last-child{border-bottom:0}
    .ans{color:#047857;font-size:13px;background:#ecfdf5;padding:8px 10px;border-radius:8px}
    footer{text-align:center;font-size:12px;color:#64748b;margin-top:20px}
    ${A4_PRINT_CSS_BLOCK}
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <h1>${escapeHtmlSafe(subject.nameEn)} (${escapeHtmlSafe(subject.nameHi)}) — Exam Prep Digest</h1>
      <p>${escapeHtmlSafe(BRAND_NAME)} · ${escapeHtmlSafe(BRAND_TAGLINE_EN)} · 100% Offline Ready</p>
    </header>
    ${cardsHtml || '<p>No study notes published yet.</p>'}
    ${mcqHtml}
    <footer>Generated offline-ready by ${escapeHtmlSafe(BRAND_NAME)}</footer>
  </div>
</body>
</html>`;
}

/**
 * Generates a standalone 100% offline-ready .HTML sheet for an individual Class Notes card
 * (YouTube/live class summary, structured notes, key takeaways, Q-A One-Liners, Practice MCQs & Answer Key).
 */
export function buildOfflineClassNoteHtml(params: {
  item: SubjectStudyItem;
  subjectNameEn: string;
  subjectNameHi: string;
  langMode: 'en' | 'hi' | 'bilingual';
}): string {
  const { item, subjectNameEn, subjectNameHi, langMode } = params;
  const showHi = langMode === 'hi' || langMode === 'bilingual';
  const showEn = langMode === 'en' || langMode === 'bilingual';

  const metaParts: string[] = [];
  if (typeof item.classNumber === 'number') metaParts.push(`Class #${item.classNumber}`);
  if (item.teacherName) metaParts.push(item.teacherName);
  if (item.classDate) metaParts.push(item.classDate);
  if (item.examTags?.length) metaParts.push(item.examTags.join(' · '));

  const pointsHi = item.keyPointsHi || [];
  const pointsEn = item.keyPointsEn || [];
  const points = showHi && pointsHi.length ? pointsHi : pointsEn;
  const pointsHtml = points.length
    ? `<section class="card"><h2>${showHi ? 'प्रमुख परीक्षा बिंदु (Key Takeaways)' : 'Key Takeaways'}</h2><ul>${points
        .map((p) => `<li>${renderMathToStandaloneHtml(p)}</li>`)
        .join('')}</ul></section>`
    : '';

  const qaHtml =
    item.qaPairs && item.qaPairs.length > 0
      ? `<section class="card"><h2>${showHi ? `Class One-Liner प्रश्न–उत्तर (${item.qaPairs.length})` : `Class Q-A One-Liners (${item.qaPairs.length})`}</h2><div class="qa-list">${item.qaPairs
          .map(
            (qa, i) =>
              `<div class="qa-row"><span class="q-num">${i + 1}.</span> <span class="q-text">${renderMathToStandaloneHtml(
                showHi ? qa.questionHi || qa.questionEn : qa.questionEn
              )}</span> <span class="q-dash">—</span> <strong class="q-ans">${renderMathToStandaloneHtml(
                showHi ? qa.answerHi || qa.answerEn : qa.answerEn
              )}</strong></div>`
          )
          .join('')}</div></section>`
      : '';

  const mcqHtml =
    item.mcqs && item.mcqs.length > 0
      ? `<section class="mcq-sec"><h2>${showHi ? `Practice Set / Quiz (${item.mcqs.length} प्रश्न)` : `Practice Set / Quiz (${item.mcqs.length} Questions)`}</h2>${item.mcqs
          .map((m, i) => {
            const opts = showHi && m.optionsHi?.length ? m.optionsHi : m.optionsEn;
            const correctOpt = opts[m.correctIndex] || '';
            const safeSvg = sanitizeFigureSvg(m.figureSvg);
            const figHtml = safeSvg
              ? `<div class="figure-box" style="margin:8px 0;padding:8px;border:1px solid #cbd5e1;border-radius:8px;text-align:center;">${safeSvg}</div>`
              : m.figureImageUrl && /^https?:\/\//i.test(m.figureImageUrl)
                ? `<div class="figure-box" style="margin:8px 0;text-align:center;"><img src="${escapeHtmlSafe(m.figureImageUrl)}" alt="${escapeHtmlSafe(m.figureAlt || 'Figure')}" style="max-width:100%;max-height:220px;border-radius:8px;" /></div>`
                : '';
            const tableHtml = m.figureTable?.headers?.length
              ? `<div class="figure-box" style="margin:8px 0;overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:12.5px;"><thead><tr>${m.figureTable.headers.map((h) => `<th style="border:1px solid #cbd5e1;padding:5px 8px;background:#f1f5f9;text-align:left;">${renderMathToStandaloneHtml(h)}</th>`).join('')}</tr></thead><tbody>${(m.figureTable.rows || []).map((r) => `<tr>${r.map((c) => `<td style="border:1px solid #e2e8f0;padding:4px 8px;">${renderMathToStandaloneHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
              : '';
            const steps = (showHi ? m.solutionStepsHi : m.solutionStepsEn) || m.solutionStepsHi || m.solutionStepsEn || [];
            const stepsHtml = steps.length
              ? `<ol style="margin:6px 0 4px 18px;padding:0;font-size:13px;">${steps.map((s) => `<li>${renderMathToStandaloneHtml(s)}</li>`).join('')}</ol>`
              : '';
            return `<div class="mcq">
              <p><strong>Q${i + 1}.</strong> ${renderMathToStandaloneHtml(showHi ? m.questionHi || m.questionEn : m.questionEn)}</p>
              ${figHtml}${tableHtml}
              <ol type="A">${opts.map((o) => `<li>${renderMathToStandaloneHtml(o)}</li>`).join('')}</ol>
              <div class="ans"><strong>${showHi ? 'सही उत्तर:' : 'Answer:'}</strong> ${renderMathToStandaloneHtml(correctOpt)}${
                m.explanationHi || m.explanationEn
                  ? ` — ${renderMathToStandaloneHtml(showHi ? m.explanationHi || m.explanationEn : m.explanationEn)}`
                  : ''
              }${stepsHtml}</div>
            </div>`;
          })
          .join('')}</section>`
      : '';

  return `<!doctype html>
<html lang="${langMode === 'en' ? 'en' : 'hi'}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtmlSafe(item.titleEn)} — Class Notes | ${escapeHtmlSafe(BRAND_NAME)}</title>
  <style>
    body{font-family:system-ui,-apple-system,'Noto Sans Devanagari',sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:18px;line-height:1.7}
    .wrap{max-width:920px;margin:0 auto}
    header{background:#00122E;color:#fff;padding:22px;border-radius:14px;margin-bottom:18px}
    header .badge{display:inline-block;background:#007DA8;color:#fff;font-size:11px;font-weight:700;padding:3px 10px;border-radius:6px;margin-bottom:8px}
    header h1{margin:0;font-size:21px;line-height:1.35}
    header p{margin:6px 0 0;font-size:13px;color:#cbd5e1}
    header a{color:#01E8FC;text-decoration:underline}
    .card,.mcq-sec{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:18px;margin-bottom:14px}
    h2{margin:0 0 10px;font-size:16px;color:#00122E;border-bottom:1px solid #e2e8f0;padding-bottom:6px}
    .notes-body{white-space:pre-line;font-size:14.5px;color:#1e293b}
    .en{color:#475569;font-size:13.5px;margin-top:10px}
    .qa-list{background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px}
    .qa-row{padding:7px 0;border-bottom:1px solid #e2e8f0;font-size:14px}
    .qa-row:last-child{border-bottom:0}
    .q-num{font-weight:700;color:#007DA8}
    .q-ans{color:#059669}
    .mcq{padding:10px 0;border-bottom:1px solid #e2e8f0}
    .mcq:last-child{border-bottom:0}
    .ans{color:#047857;font-size:13px;background:#ecfdf5;padding:8px 10px;border-radius:8px}
    footer{text-align:center;font-size:12px;color:#64748b;margin-top:20px}
    ${A4_PRINT_CSS_BLOCK}
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div class="badge">CLASS NOTES · ${escapeHtmlSafe(subjectNameEn)} (${escapeHtmlSafe(subjectNameHi)})</div>
      <h1>${escapeHtmlSafe(showHi ? item.titleHi || item.titleEn : item.titleEn)}</h1>
      ${metaParts.length ? `<p>${escapeHtmlSafe(metaParts.join(' · '))}</p>` : ''}
      ${item.videoUrl ? `<p>Class Video: <a href="${escapeHtmlSafe(item.videoUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtmlSafe(item.videoUrl)}</a></p>` : ''}
    </header>
    <section class="card">
      <h2>${showHi ? 'विस्तृत क्लास नोट्स (Detailed Class Notes)' : 'Detailed Class Notes'}</h2>
      ${showHi ? `<div class="notes-body">${renderMathToStandaloneHtml(item.bodyHi || item.summaryHi || item.bodyEn || item.summaryEn)}</div>` : ''}
      ${showEn && (!showHi || (item.bodyEn && item.bodyEn !== item.bodyHi)) ? `<div class="notes-body en">${renderMathToStandaloneHtml(item.bodyEn || item.summaryEn)}</div>` : ''}
    </section>
    ${pointsHtml}
    ${qaHtml}
    ${mcqHtml}
    <footer>Offline Class Notes Sheet · ${escapeHtmlSafe(BRAND_NAME)} · ${escapeHtmlSafe(BRAND_TAGLINE_EN)}</footer>
  </div>
</body>
</html>`;
}
