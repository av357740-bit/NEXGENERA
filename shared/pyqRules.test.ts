import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INACTIVITY_PAUSE_MS,
  buildDefaultSectionsForBlueprint,
  evaluateMockTestCompleteness,
  extractAndStripInlinePyqTag,
  formatPyqDisplayTag,
  isAuthenticPyqSourceUrl,
  normalizeQuestionPyqProvenance,
  resolveOfficialExamBlueprint,
  shouldAutoPauseForInactivity,
  validateAuthenticPyqBatch,
  validateAuthenticPyqQuestion,
} from './pyqRules';

test('resolveOfficialExamBlueprint distinguishes mixed vs section_wise real exam patterns', () => {
  const alp = resolveOfficialExamBlueprint('RRB_ALP');
  assert.ok(alp);
  assert.equal(alp.paperMode, 'mixed');
  assert.equal(alp.targetQuestionCount, 75);
  assert.equal(alp.durationMinutes, 60);
  assert.equal(alp.defaultNegativeMarking, 0.33);

  const ntpc = resolveOfficialExamBlueprint('Railway RRB NTPC CBT-1 Full Mock');
  assert.ok(ntpc);
  assert.equal(ntpc.paperMode, 'section_wise');
  assert.equal(ntpc.targetQuestionCount, 100);
  assert.equal(ntpc.defaultSections?.length, 3);

  const gd = resolveOfficialExamBlueprint('SSC GD Constable 2025');
  assert.ok(gd);
  assert.equal(gd.paperMode, 'section_wise');
  assert.equal(gd.targetQuestionCount, 80);
  assert.equal(gd.defaultNegativeMarking, 0.25);

  const groupD = resolveOfficialExamBlueprint('RRB Group D Level-1');
  assert.ok(groupD);
  assert.equal(groupD.paperMode, 'section_wise');
  assert.equal(groupD.targetQuestionCount, 100);

  const biharPolice = resolveOfficialExamBlueprint('Bihar Police Constable (CSBC)');
  assert.ok(biharPolice);
  assert.equal(biharPolice.paperMode, 'section_wise');
  assert.equal(biharPolice.targetQuestionCount, 100);
  assert.equal(biharPolice.defaultNegativeMarking, 0);
});

test('extractAndStripInlinePyqTag strips embedded exam/shift strings from question stems', () => {
  const res = extractAndStripInlinePyqTag(
    'Which is the state bird of Bihar? (RRB NTPC Question Paper 18 Jan 2021 Shift 1 Q.42)'
  );
  assert.equal(res.cleanedText, 'Which is the state bird of Bihar?');
  assert.equal(res.extractedExam, 'RRB NTPC');
  assert.equal(res.extractedDate, '18 Jan 2021');
  assert.equal(res.extractedShift, 'Shift 1');
  assert.equal(res.extractedQuestionNumber, '42');

  const bracketed = extractAndStripInlinePyqTag(
    'What is the SI unit of electric current? [SSC GD 10 Jan 2023 Shift 2]'
  );
  assert.equal(bracketed.cleanedText, 'What is the SI unit of electric current?');
  assert.equal(bracketed.extractedExam, 'SSC GD');
  assert.equal(bracketed.extractedDate, '10 Jan 2023');
  assert.equal(bracketed.extractedShift, 'Shift 2');

  const clean = extractAndStripInlinePyqTag('Who wrote the Indian National Anthem?');
  assert.equal(clean.cleanedText, 'Who wrote the Indian National Anthem?');
  assert.equal(clean.extractedRaw, undefined);
});

test('isAuthenticPyqSourceUrl rejects missing, homepage, and placeholder URLs while allowing real PYQ links', () => {
  assert.equal(isAuthenticPyqSourceUrl('').valid, false);
  assert.equal(isAuthenticPyqSourceUrl('https://example.com/rrb-ntpc-paper').valid, false);
  assert.equal(isAuthenticPyqSourceUrl('https://testbook.com/').valid, false);
  assert.equal(isAuthenticPyqSourceUrl('https://testbook.com').valid, false);
  assert.equal(isAuthenticPyqSourceUrl('https://ssc.nic.in/placeholder-paper').valid, false);
  assert.equal(isAuthenticPyqSourceUrl('ftp://testbook.com/paper').valid, false);

  const ok1 = isAuthenticPyqSourceUrl('https://testbook.com/question-answer/which-is-the-state-bird-of-bihar--5f8a21');
  assert.equal(ok1.valid, true);
  assert.equal(ok1.host, 'testbook.com');

  const ok2 = isAuthenticPyqSourceUrl('https://www.oliveboard.in/blog/rrb-ntpc-previous-year-question-paper-pdf/');
  assert.equal(ok2.valid, true);
  assert.equal(ok2.host, 'oliveboard.in');

  const ok3 = isAuthenticPyqSourceUrl('https://prepp.in/news/e-492-ssc-gd-constable-question-paper-10-jan-2023-shift-1');
  assert.equal(ok3.valid, true);
});

test('validateAuthenticPyqQuestion enforces examName, date/shift, questionNumber, and real URL', () => {
  const bad = validateAuthenticPyqQuestion(
    {
      questionEn: 'What is Newton second law?',
      pyqExamName: 'RRB ALP',
      pyqSourceUrl: 'https://testbook.com/',
    },
    0
  );
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.length >= 3);

  const good = validateAuthenticPyqQuestion(
    {
      questionEn: 'What is Newton second law?',
      pyqExamName: 'RRB ALP CBT-1',
      pyqDate: '14 Aug 2018',
      pyqShift: 'Shift 2',
      pyqQuestionNumber: 'Q.19',
      pyqSourceUrl: 'https://testbook.com/question-answer/rrb-alp-14-aug-2018-shift-2-q19',
    },
    0
  );
  assert.equal(good.valid, true);
  assert.equal(good.errors.length, 0);

  const batchRes = validateAuthenticPyqBatch([
    {
      pyqExamName: 'RRB NTPC',
      pyqDate: '28 Dec 2020',
      pyqShift: 'Shift 1',
      pyqQuestionNumber: 12,
      pyqSourceUrl: 'https://prepp.in/rrb-ntpc-28-dec-2020-shift-1-paper',
    },
  ]);
  assert.equal(batchRes.valid, true);
});

test('formatPyqDisplayTag formats neutral Testbook-style provenance string and normalizes inline stem tags', () => {
  const normalized = normalizeQuestionPyqProvenance({
    questionEn: 'Which river is known as Sorrow of Bihar? (Bihar Police Constable 14 Mar 2021 Shift 1 Q.15)',
    pyqSourceUrl: 'https://testbook.com/question-answer/bihar-police-constable-14-mar-2021-shift-1-q15',
  });
  assert.equal(normalized.questionEn, 'Which river is known as Sorrow of Bihar?');
  const tag = formatPyqDisplayTag(normalized);
  assert.equal(tag.hasTag, true);
  assert.equal(tag.displayText, 'Bihar Police Constable · 14 Mar 2021 · Shift 1 · Q.15');
  assert.equal(tag.sourceUrl, 'https://testbook.com/question-answer/bihar-police-constable-14-mar-2021-shift-1-q15');
  assert.equal(tag.sourceHost, 'testbook.com');
});

test('evaluateMockTestCompleteness holds incomplete full-length mocks as draft until full official count', () => {
  const partial = evaluateMockTestCompleteness({
    isFullLength: true,
    examHint: 'RRB_GROUP_D',
    questionsCount: 25,
  });
  assert.equal(partial.requiredCount, 100);
  assert.equal(partial.isComplete, false);
  assert.equal(partial.remainingQuestionsNeeded, 75);
  assert.equal(partial.recommendedStatus, 'draft');
  assert.equal(partial.paperMode, 'section_wise');

  const fullAlp = evaluateMockTestCompleteness({
    isFullLength: true,
    examHint: 'RRB_ALP',
    questionsCount: 75,
  });
  assert.equal(fullAlp.requiredCount, 75);
  assert.equal(fullAlp.isComplete, true);
  assert.equal(fullAlp.remainingQuestionsNeeded, 0);
  assert.equal(fullAlp.recommendedStatus, 'published');
  assert.equal(fullAlp.paperMode, 'mixed');

  const shortMini = evaluateMockTestCompleteness({
    isFullLength: false,
    mockCategory: 'short_mock',
    questionsCount: 15,
  });
  assert.equal(shortMini.isComplete, true);
  assert.equal(shortMini.recommendedStatus, 'published');
});

test('shouldAutoPauseForInactivity triggers cleanly at 5 minutes (300,000ms)', () => {
  const t0 = 1_700_000_000_000;
  assert.equal(shouldAutoPauseForInactivity(t0, t0 + INACTIVITY_PAUSE_MS - 1), false);
  assert.equal(shouldAutoPauseForInactivity(t0, t0 + INACTIVITY_PAUSE_MS), true);
  assert.equal(shouldAutoPauseForInactivity(t0, t0 + INACTIVITY_PAUSE_MS + 10_000), true);
});

test('covers SSC CGL, UPSC Prelims blueprints, bracketed PYQ prefix cleanup, and bare gov homepage rejections', () => {
  const sscCgl = resolveOfficialExamBlueprint('SSC_CGL');
  assert.ok(sscCgl);
  assert.equal(sscCgl.paperMode, 'section_wise');
  assert.equal(sscCgl.targetQuestionCount, 100);
  assert.equal(sscCgl.marksPerQuestion, 2);
  assert.equal(sscCgl.defaultNegativeMarking, 0.5);

  const upsc = resolveOfficialExamBlueprint('UPSC Civil Services Prelims GS Paper 1');
  assert.ok(upsc);
  assert.equal(upsc.paperMode, 'mixed');
  assert.equal(upsc.targetQuestionCount, 100);

  const bracketPrefix = extractAndStripInlinePyqTag(
    '[SSC CGL Tier-1 PYQ] What is the SI unit of electrical resistance?'
  );
  assert.equal(bracketPrefix.cleanedText, 'What is the SI unit of electrical resistance?');
  assert.equal(bracketPrefix.extractedExam, 'SSC CGL Tier-1');

  assert.equal(isAuthenticPyqSourceUrl('https://pib.gov.in/').valid, false);
  assert.equal(isAuthenticPyqSourceUrl('https://www.rbi.org.in').valid, false);
  assert.equal(isAuthenticPyqSourceUrl('https://www.isro.gov.in/RLVTD_Mission.html').valid, true);
});

test('v3.1.0 IIT-JEE, NEET UG, CLAT blueprints, default section builder, and authoritative blueprint override', () => {
  const jee = resolveOfficialExamBlueprint('IIT JEE Main Paper 1');
  assert.ok(jee);
  assert.equal(jee.paperMode, 'section_wise');
  assert.equal(jee.targetQuestionCount, 75);
  assert.equal(jee.marksPerQuestion, 4);
  assert.equal(jee.defaultNegativeMarking, 1);

  const neet = resolveOfficialExamBlueprint('NEET UG Medical 2026');
  assert.ok(neet);
  assert.equal(neet.paperMode, 'section_wise');
  assert.equal(neet.targetQuestionCount, 180);
  assert.equal(neet.marksPerQuestion, 4);
  assert.equal(neet.defaultNegativeMarking, 1);

  const clat = resolveOfficialExamBlueprint('CLAT UG NLU Law Entrance');
  assert.ok(clat);
  assert.equal(clat.paperMode, 'section_wise');
  assert.equal(clat.targetQuestionCount, 120);
  assert.equal(clat.marksPerQuestion, 1);
  assert.equal(clat.defaultNegativeMarking, 0.25);

  const ntpc = resolveOfficialExamBlueprint('RRB_NTPC')!;
  const ntpcSections = buildDefaultSectionsForBlueprint(ntpc, 100);
  assert.ok(ntpcSections);
  assert.equal(ntpcSections.length, 3);
  assert.equal(ntpcSections[0].startIndex, 0);
  assert.equal(ntpcSections[0].endIndex, 39);
  assert.equal(ntpcSections[1].startIndex, 40);
  assert.equal(ntpcSections[1].endIndex, 69);
  assert.equal(ntpcSections[2].startIndex, 70);
  assert.equal(ntpcSections[2].endIndex, 99);

  // Authoritative blueprint MUST override erroneous requestedPaperMode
  const forcedNtpc = evaluateMockTestCompleteness({
    isFullLength: true,
    examHint: 'RRB_NTPC',
    questionsCount: 100,
    requestedPaperMode: 'mixed',
  });
  assert.equal(forcedNtpc.paperMode, 'section_wise');

  const forcedAlp = evaluateMockTestCompleteness({
    isFullLength: true,
    examHint: 'RRB_ALP',
    questionsCount: 75,
    requestedPaperMode: 'section_wise',
  });
  assert.equal(forcedAlp.paperMode, 'mixed');
});


