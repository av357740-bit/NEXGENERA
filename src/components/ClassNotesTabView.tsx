import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Download,
  Edit3,
  ExternalLink,
  FileCheck2,
  HelpCircle,
  ListChecks,
  NotebookPen,
  Play,
  Printer,
  RotateCcw,
  Timer,
  Trash2,
  User,
  Youtube,
} from 'lucide-react';
import type { CurrentAffairMockTest, SubjectStudyItem } from '../../shared/types';
import { sanitizeUrl } from '../../shared/utils';
import { formatCompactIstLastUpdated } from '../../shared/v25Rules';
import { isHindiLike, useApp } from '../context/AppContext';
import { useOwnerLiveEdit } from '../context/OwnerLiveEditContext';
import { fetchPublicJson } from '../lib/api';
import { printExportUrl } from '../lib/printHtml';
import { CaMockTestRunner } from './CaMockTestRunner';
import { MathRichText, QuestionFigureRenderer } from './MathRichText';
import { NcertTextbookReader } from './NcertTextbookReader';

interface ClassNotesTabViewProps {
  subjectSlug: string;
  subjectNameEn: string;
  subjectNameHi: string;
  initialItems?: SubjectStudyItem[];
}

type CardSubMode = 'notes' | 'one_liners' | 'quiz';

export const ClassNotesTabView: React.FC<ClassNotesTabViewProps> = ({
  subjectSlug,
  subjectNameEn,
  subjectNameHi,
  initialItems,
}) => {
  const { lang, showToast, liveDataVersion } = useApp();
  const { liveEditMode, refreshNonce, ownerRequest, requestQuickEdit, requestSafeDelete } = useOwnerLiveEdit();
  const [items, setItems] = useState<SubjectStudyItem[]>(initialItems || []);
  const [loading, setLoading] = useState(!initialItems);
  const [search, setSearch] = useState('');
  const [selectedTeacher, setSelectedTeacher] = useState<string>('all');
  const [cardMode, setCardMode] = useState<Record<string, CardSubMode>>({});
  const [hideAnswersMap, setHideAnswersMap] = useState<Record<string, boolean>>({});
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [activeInlineMock, setActiveInlineMock] = useState<CurrentAffairMockTest | null>(null);

  useEffect(() => {
    setSelectedTeacher('all');
  }, [subjectSlug]);

  useEffect(() => {
    if (initialItems && refreshNonce === 0 && liveDataVersion === 0) {
      setItems(initialItems);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    if (items.length === 0) setLoading(true);
    fetchPublicJson<{ classNotes?: SubjectStudyItem[] }>(
      `/api/public/exam-prep/subjects/${encodeURIComponent(subjectSlug)}`,
      controller.signal
    )
      .then((res) => {
        setItems(Array.isArray(res?.classNotes) ? res.classNotes : []);
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [subjectSlug, initialItems, refreshNonce, liveDataVersion]);

  const teacherCards = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      const label = (item.teacherCardName || item.teacherName || '').trim();
      if (!label) continue;
      counts.set(label, (counts.get(label) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedTeacher !== 'all') {
        const label = (item.teacherCardName || item.teacherName || '').trim();
        if (label !== selectedTeacher) return false;
      }
      if (!q) return true;
      const hay = `${item.titleEn} ${item.titleHi} ${item.teacherCardName || ''} ${item.teacherName || ''} ${item.summaryEn} ${item.summaryHi} ${(item.examTags || []).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, search, selectedTeacher]);

  const launchCardMockTest = (item: SubjectStudyItem) => {
    const mcqs = item.mcqs || [];
    if (mcqs.length === 0) return;
    const mock: CurrentAffairMockTest = {
      id: `cn_mock_${item.id}`,
      slug: `class-note-${item.slug}`,
      subjectSlug: item.subjectSlug,
      mockType: 'subject',
      titleEn: `${item.classNumber ? `Class #${item.classNumber}: ` : ''}${item.titleEn} — Practice CBT Mock Test`,
      titleHi: `${item.classNumber ? `Class #${item.classNumber}: ` : ''}${item.titleHi} — Practice CBT Mock Test`,
      descriptionEn: `Timed CBT Mock Test generated from Class Notes${item.teacherCardName || item.teacherName ? ` (${item.teacherCardName || item.teacherName})` : ''} · ${mcqs.length} Questions`,
      descriptionHi: `Class Notes से तैयार Timed CBT Mock Test${item.teacherCardName || item.teacherName ? ` (${item.teacherCardName || item.teacherName})` : ''} · ${mcqs.length} प्रश्न`,
      category: subjectNameEn,
      examTag: (item.examTags || []).join(' / ') || 'RRB / SSC / State Exams',
      durationMinutes: Math.max(5, Math.ceil(mcqs.length * 1.2)),
      defaultNegativeMarking: 0.25,
      marksPerQuestion: 1,
      questions: mcqs.map((q, idx) => ({
        id: q.id || `${item.id}_q_${idx + 1}`,
        questionEn: q.questionEn,
        questionHi: q.questionHi || q.questionEn,
        optionsEn: q.optionsEn,
        optionsHi: q.optionsHi && q.optionsHi.length === q.optionsEn.length ? q.optionsHi : q.optionsEn,
        correctIndex: q.correctIndex ?? 0,
        explanationEn: q.explanationEn || '',
        explanationHi: q.explanationHi || q.explanationEn || '',
        figureSvg: q.figureSvg,
        figureImageUrl: q.figureImageUrl,
        figureAlt: q.figureAlt,
        figureCaptionEn: q.figureCaptionEn,
        figureCaptionHi: q.figureCaptionHi,
        figureTable: q.figureTable,
        solutionStepsEn: q.solutionStepsEn,
        solutionStepsHi: q.solutionStepsHi,
        shortcutTipEn: q.shortcutTipEn,
        shortcutTipHi: q.shortcutTipHi,
        topic: q.topic || item.titleEn,
        pyqExamName: q.pyqExamName || item.examTags?.[0] || subjectNameEn,
        pyqDate: q.pyqDate || item.classDate,
        pyqShift: q.pyqShift || item.teacherCardName || item.teacherName,
        pyqQuestionNumber: q.pyqQuestionNumber || `Q.${idx + 1}`,
        pyqSourceUrl: q.pyqSourceUrl || item.sourceUrl || item.videoUrl,
      })),
      status: 'published',
      aiModel: item.aiModel || 'AI',
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      version: 1,
    };
    setActiveInlineMock(mock);
  };

  if (activeInlineMock) {
    return (
      <div className="space-y-4" data-testid="class-notes-inline-cbt">
        <CaMockTestRunner
          subjectSlug={subjectSlug}
          inlineMockTest={activeInlineMock}
          onCloseInline={() => setActiveInlineMock(null)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid={`class-notes-view-${subjectSlug}`}>
      {/* Clean Header Bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#007DA8] text-white dark:bg-[#014F6E]">
                <NotebookPen className="h-4 w-4" />
              </span>
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white sm:text-xl">
                {isHindiLike(lang)
                  ? `${subjectNameEn} — Class Notes (YouTube / Live Class)`
                  : `${subjectNameEn} — Class Notes (YouTube & Live Classes)`}
              </h2>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {isHindiLike(lang)
                ? 'हर YouTube / Live Class व Teacher का अलग कार्ड — पूरा Revision Notes, Q-A One-Liners, Practice Quiz, 1-Click CBT Mock Test और Compact A4 .HTML डाउनलोड।'
                : 'Dedicated revision card for every YouTube / live class & teacher — structured bilingual notes, Q-A one-liners, interactive practice quiz, 1-click CBT Mock Test, and compact A4 .HTML download.'}
            </p>
          </div>
          {items.length > 0 && (
            <div className="w-full sm:w-64 shrink-0">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isHindiLike(lang) ? 'Class, Topic या Teacher खोजें...' : 'Search class, topic, or teacher...'}
                aria-label="Filter class notes"
                className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-medium text-slate-900 focus:border-[#007DA8] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          )}
        </div>

        {/* Clickable Teacher / Batch Card Filter Strip */}
        {teacherCards.length > 0 && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800" data-testid="class-notes-teacher-filter">
            <button
              type="button"
              onClick={() => setSelectedTeacher('all')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                selectedTeacher === 'all'
                  ? 'border-[#007DA8] bg-[#007DA8] text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
              }`}
            >
              <span>{isHindiLike(lang) ? 'सभी Teachers / Classes' : 'All Teachers / Classes'}</span>
              <span className="font-mono-tabular opacity-80">({items.length})</span>
            </button>
            {teacherCards.map((tc) => (
              <button
                key={tc.name}
                type="button"
                onClick={() => setSelectedTeacher(tc.name)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                  selectedTeacher === tc.name
                    ? 'border-[#007DA8] bg-[#007DA8] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                <User className="h-3 w-3" />
                <span>{tc.name}</span>
                <span className="font-mono-tabular opacity-80">({tc.count})</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-52 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <NotebookPen className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 text-sm font-bold text-slate-800 dark:text-white">
            {isHindiLike(lang)
              ? `${subjectNameHi} के लिए अभी कोई क्लास नोट्स कार्ड नहीं मिला`
              : `No Class Notes cards found for ${subjectNameEn} yet`}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {isHindiLike(lang)
              ? 'कनेक्टेड AI मॉडल MCP टूल (class_notes_publish_card) के ज़रिए तुरंत किसी भी YouTube क्लास का पूरा नोट्स, वन-लाइनर्स व प्रैक्टिस सेट जोड़ सकता है।'
              : 'Connected AI models can publish complete YouTube class notes with Q-A One-Liners, Practice Quiz & Mock Test directly via MCP.'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredItems.map((item) => {
            const activeMode: CardSubMode = cardMode[item.id] || 'notes';
            const qaPairs = item.qaPairs || [];
            const mcqs = item.mcqs || [];
            const safeVideoUrl = sanitizeUrl(item.videoUrl);
            const hideAnswers = Boolean(hideAnswersMap[item.id]);

            return (
              <article
                key={item.id}
                data-testid={`class-note-card-${item.slug}`}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                {/* Optional Class Cover Banner (Natural Uncropped Aspect) */}
                {item.coverImageUrl && (
                  <div className="flex w-full justify-center border-b border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-950">
                    <img
                      src={item.coverImageUrl}
                      alt={item.coverAlt || item.titleEn}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-auto max-h-64 w-auto max-w-full rounded-lg object-contain"
                    />
                  </div>
                )}

                {/* Uniform Cyan-Blue Class Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#007DA8] px-4 py-3 text-white dark:bg-[#014F6E] sm:px-5">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    {typeof item.classNumber === 'number' && (
                      <span className="font-mono-tabular shrink-0 rounded-md bg-white/20 px-2 py-0.5 text-xs font-extrabold text-white">
                        {isHindiLike(lang) ? `Class #${item.classNumber}` : `Class #${item.classNumber}`}
                      </span>
                    )}
                    {item.teacherCardName && (
                      <span className="shrink-0 rounded-md bg-amber-400/25 px-2 py-0.5 text-[11px] font-extrabold text-amber-100">
                        {item.teacherCardName}
                      </span>
                    )}
                    <h3 className="min-w-0 break-words font-display text-sm font-extrabold leading-snug text-white sm:text-base">
                      {isHindiLike(lang) ? item.titleHi || item.titleEn : item.titleEn || item.titleHi}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-cyan-50">
                    {item.teacherName && (
                      <span className="inline-flex items-center gap-1 rounded bg-white/15 px-2 py-0.5">
                        <User className="h-3 w-3 shrink-0" />
                        <span>{item.teacherName}</span>
                      </span>
                    )}
                    {item.classDate && (
                      <span className="font-mono-tabular inline-flex items-center gap-1 rounded bg-white/15 px-2 py-0.5">
                        <Calendar className="h-3 w-3 shrink-0" />
                        <span>{item.classDate}</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="min-w-0 p-4 sm:p-5">
                  {/* Tags + Quick Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.verbatimPdfSolution && (
                        <span
                          data-testid={`verbatim-pdf-badge-${item.slug}`}
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-extrabold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                        >
                          <FileCheck2 className="h-3 w-3 shrink-0" />
                          <span>{isHindiLike(lang) ? 'PDF Exact Solution' : 'Verbatim PDF Solution'}</span>
                        </span>
                      )}
                      {(item.examTags || []).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-cyan-50 px-2 py-0.5 text-[11px] font-bold text-[#007DA8] dark:bg-cyan-950/60 dark:text-[#01E8FC]"
                        >
                          {tag}
                        </span>
                      ))}
                      {safeVideoUrl && (
                        <a
                          href={safeVideoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                        >
                          <Youtube className="h-3.5 w-3.5 shrink-0" />
                          <span>{isHindiLike(lang) ? 'YouTube Class देखें' : 'Watch Class'}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      )}
                      {item.updatedAt && (
                        <span className="font-mono-tabular text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                          Updated · {formatCompactIstLastUpdated(item.updatedAt)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {mcqs.length > 0 && (
                        <button
                          type="button"
                          data-testid={`class-note-mock-${item.slug}`}
                          onClick={() => launchCardMockTest(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#007DA8] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#006285] cursor-pointer"
                        >
                          <Timer className="h-3.5 w-3.5" />
                          <span>
                            {isHindiLike(lang)
                              ? `CBT Mock Test (${mcqs.length} Qs)`
                              : `CBT Mock Test (${mcqs.length} Qs)`}
                          </span>
                        </button>
                      )}
                      <a
                        href={`/api/public/exam-prep/class-notes/${encodeURIComponent(item.slug)}/export.html?lang=hi`}
                        download
                        data-testid={`class-note-download-${item.slug}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Download className="h-3.5 w-3.5 shrink-0" />
                        <span>Hindi A4</span>
                      </a>
                      <a
                        href={`/api/public/exam-prep/class-notes/${encodeURIComponent(item.slug)}/export.html?lang=bilingual`}
                        download
                        data-testid={`class-note-download-bilingual-${item.slug}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-cyan-200 bg-cyan-50/60 px-2.5 py-1.5 text-[11px] font-bold text-[#007DA8] hover:bg-cyan-100/70 dark:border-cyan-900/60 dark:bg-cyan-950/40 dark:text-[#01E8FC]"
                      >
                        <Download className="h-3.5 w-3.5 shrink-0" />
                        <span>Bilingual A4</span>
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          printExportUrl(
                            `/api/public/exam-prep/class-notes/${encodeURIComponent(item.slug)}/export.html?lang=${
                              isHindiLike(lang) ? 'hi' : 'bilingual'
                            }`
                          )
                        }
                        title={isHindiLike(lang) ? 'A4 Print करें' : 'Print A4 Sheet'}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5 shrink-0" />
                        <span>Print</span>
                      </button>
                    </div>
                  </div>

                  {/* Per-Card Sub-Mode Switcher: Notes | One-Liners | Practice Quiz */}
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCardMode((prev) => ({ ...prev, [item.id]: 'notes' }))}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        activeMode === 'notes'
                          ? 'bg-[#00122E] text-white dark:bg-[#01E8FC] dark:text-[#00122E]'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>{isHindiLike(lang) ? 'क्लास नोट्स' : 'Class Notes'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCardMode((prev) => ({ ...prev, [item.id]: 'one_liners' }))}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        activeMode === 'one_liners'
                          ? 'bg-[#00122E] text-white dark:bg-[#01E8FC] dark:text-[#00122E]'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <ListChecks className="h-3.5 w-3.5" />
                      <span>
                        {isHindiLike(lang) ? `वन-लाइनर्स (${qaPairs.length})` : `One-Liners (${qaPairs.length})`}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCardMode((prev) => ({ ...prev, [item.id]: 'quiz' }))}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        activeMode === 'quiz'
                          ? 'bg-[#00122E] text-white dark:bg-[#01E8FC] dark:text-[#00122E]'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      <span>
                        {isHindiLike(lang)
                          ? `प्रैक्टिस सेट / क्विज़ (${mcqs.length})`
                          : `Practice Set / Quiz (${mcqs.length})`}
                      </span>
                    </button>
                  </div>

                  {/* MODE 1: AUTHENTIC NCERT TEXTBOOK FORMAT & FULL-SCREEN READING MODE */}
                  {activeMode === 'notes' && (
                    <div className="mt-4">
                      <NcertTextbookReader
                        item={item}
                        subjectLabel={`${subjectNameEn} · Class Notes`}
                        onLaunchMock={mcqs.length > 0 ? launchCardMockTest : undefined}
                        exportHtmlUrl={`/api/public/exam-prep/class-notes/${encodeURIComponent(item.slug)}/export.html?lang=${
                          isHindiLike(lang) ? 'hi' : 'bilingual'
                        }`}
                        ownerActions={
                          liveEditMode ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  requestQuickEdit({
                                    title: `Edit Class Note: ${item.titleEn}`,
                                    submitLabel: 'Save Class Note',
                                    fields: [
                                      { key: 'titleEn', label: 'Title (English)', required: true },
                                      { key: 'titleHi', label: 'Title (Hindi / Mix)' },
                                      { key: 'teacherName', label: 'Teacher Name' },
                                      { key: 'summaryEn', label: 'Summary', multiline: true },
                                    ],
                                    initialValues: {
                                      titleEn: item.titleEn || '',
                                      titleHi: item.titleHi || '',
                                      teacherName: item.teacherName || '',
                                      summaryEn: item.summaryEn || '',
                                    },
                                    onSubmit: async (vals) => {
                                      await ownerRequest(
                                        `/api/owner/subjects/${encodeURIComponent(item.subjectSlug)}/items/${encodeURIComponent(item.id)}`,
                                        {
                                          method: 'PATCH',
                                          body: JSON.stringify({
                                            titleEn: vals.titleEn.trim(),
                                            titleHi: vals.titleHi.trim() || vals.titleEn.trim(),
                                            teacherName: vals.teacherName.trim(),
                                            summaryEn: vals.summaryEn.trim(),
                                          }),
                                        }
                                      );
                                      showToast('Class Note updated live', 'success');
                                    },
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-amber-400/60 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-900 dark:bg-amber-950/50 dark:text-amber-200 cursor-pointer"
                              >
                                <Edit3 className="h-3 w-3" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  requestSafeDelete({
                                    title: `Delete Class Note "${item.titleEn}"?`,
                                    description: 'This permanently deletes this class note card.',
                                    confirmLabel: 'Delete Note',
                                    onConfirm: async () => {
                                      await ownerRequest(
                                        `/api/owner/subjects/${encodeURIComponent(item.subjectSlug)}/items/${encodeURIComponent(item.id)}`,
                                        { method: 'DELETE' }
                                      );
                                      showToast('Class Note deleted', 'success');
                                    },
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-rose-400/60 bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700 dark:bg-rose-950/50 dark:text-rose-200 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                                Delete
                              </button>
                            </div>
                          ) : undefined
                        }
                      />
                    </div>
                  )}

                  {/* MODE 2: CLASS Q-A ONE-LINERS */}
                  {activeMode === 'one_liners' && (
                    <div className="mt-4">
                      {qaPairs.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-slate-700">
                          {isHindiLike(lang) ? 'इस क्लास के लिए वन-लाइनर्स जल्द जुड़ेंगे।' : 'Q-A One-Liners for this class coming soon.'}
                        </p>
                      ) : (
                        <>
                          <div className="mb-2 flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                              {isHindiLike(lang) ? 'त्वरित प्रश्न–उत्तर अभ्यास' : 'Quick Q-A Revision Drill'}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setHideAnswersMap((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                              }
                              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                            >
                              {hideAnswers
                                ? isHindiLike(lang)
                                  ? 'उत्तर दिखाएँ'
                                  : 'Show Answers'
                                : isHindiLike(lang)
                                  ? 'उत्तर छिपाएँ'
                                  : 'Hide Answers'}
                            </button>
                          </div>
                          <ol className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/50 px-4 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/40">
                            {qaPairs.map((qa, idx) => (
                              <li key={idx} className="py-3 text-sm leading-relaxed">
                                <span className="font-mono-tabular mr-2 inline-block rounded bg-slate-200/80 px-1.5 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  #{idx + 1}
                                </span>
                                <span className="font-semibold text-slate-900 dark:text-slate-100">
                                  <MathRichText
                                    text={isHindiLike(lang) ? qa.questionHi || qa.questionEn : qa.questionEn || qa.questionHi}
                                  />
                                </span>
                                <span className="mx-1.5 font-bold text-slate-400">—</span>
                                <span
                                  className={`font-bold ${
                                    hideAnswers
                                      ? 'select-none rounded bg-slate-300 px-2 text-transparent dark:bg-slate-700'
                                      : 'text-emerald-700 dark:text-emerald-400'
                                  }`}
                                >
                                  <MathRichText
                                    text={isHindiLike(lang) ? qa.answerHi || qa.answerEn : qa.answerEn || qa.answerHi}
                                  />
                                </span>
                              </li>
                            ))}
                          </ol>
                        </>
                      )}
                    </div>
                  )}

                  {/* MODE 3: INTERACTIVE PRACTICE QUIZ */}
                  {activeMode === 'quiz' && (
                    <div className="mt-4 space-y-3">
                      {mcqs.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-slate-700">
                          {isHindiLike(lang) ? 'इस क्लास के लिए प्रैक्टिस प्रश्न जल्द जुड़ेंगे।' : 'Practice MCQs for this class coming soon.'}
                        </p>
                      ) : (
                        <>
                          {(() => {
                            const attemptedCount = mcqs.reduce((acc, q, qIdx) => {
                              const k = `${item.id}_${q.id || qIdx}`;
                              return acc + (quizAnswers[k] !== undefined ? 1 : 0);
                            }, 0);
                            const correctCount = mcqs.reduce((acc, q, qIdx) => {
                              const k = `${item.id}_${q.id || qIdx}`;
                              return acc + (quizAnswers[k] === (q.correctIndex ?? 0) ? 1 : 0);
                            }, 0);
                            return (
                              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
                                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                                  <span>
                                    {isHindiLike(lang)
                                      ? 'प्रैक्टिस सेट — विकल्प चुनकर तुरंत उत्तर व व्याख्या जाँचें'
                                      : 'Practice Set — Click any option for instant verification'}
                                  </span>
                                  {attemptedCount > 0 && (
                                    <span className="font-mono-tabular rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-extrabold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                                      {isHindiLike(lang)
                                        ? `स्कोर: ${correctCount}/${attemptedCount}`
                                        : `Score: ${correctCount}/${attemptedCount}`}
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  {attemptedCount > 0 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setQuizAnswers((prev) => {
                                          const next = { ...prev };
                                          mcqs.forEach((q, qIdx) => {
                                            delete next[`${item.id}_${q.id || qIdx}`];
                                          });
                                          return next;
                                        })
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                                    >
                                      <RotateCcw className="h-3 w-3" />
                                      <span>{isHindiLike(lang) ? 'रीसेट' : 'Reset'}</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => launchCardMockTest(item)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                                  >
                                    <Play className="h-3 w-3" />
                                    <span>{isHindiLike(lang) ? 'टाइमर के साथ CBT टेस्ट दें' : 'Take as Timed CBT Test'}</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })()}

                          {mcqs.map((q, qIdx) => {
                            const key = `${item.id}_${q.id || qIdx}`;
                            const picked = quizAnswers[key];
                            const opts =
                              isHindiLike(lang) && q.optionsHi && q.optionsHi.length === q.optionsEn.length
                                ? q.optionsHi
                                : q.optionsEn;
                            const correctIdx = q.correctIndex ?? 0;

                            return (
                              <div
                                key={key}
                                className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-950/50"
                              >
                                <div className="text-sm font-bold text-slate-900 dark:text-white">
                                  <span className="font-mono-tabular mr-2 text-[#007DA8] dark:text-[#01E8FC]">
                                    Q{qIdx + 1}.
                                  </span>
                                  <MathRichText
                                    text={isHindiLike(lang) ? q.questionHi || q.questionEn : q.questionEn || q.questionHi}
                                  />
                                </div>
                                <QuestionFigureRenderer question={q} isHi={isHindiLike(lang)} />
                                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                                  {opts.map((opt, oIdx) => {
                                    const isPicked = picked === oIdx;
                                    const isCorrect = oIdx === correctIdx;
                                    const cls =
                                      picked !== undefined
                                        ? isCorrect
                                          ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                          : isPicked
                                            ? 'border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                            : 'border-slate-200 bg-white/60 text-slate-500 dark:border-slate-800 dark:bg-slate-900'
                                        : 'border-slate-200 bg-white text-slate-800 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
                                    return (
                                      <button
                                        key={oIdx}
                                        type="button"
                                        onClick={() =>
                                          setQuizAnswers((prev) => ({ ...prev, [key]: oIdx }))
                                        }
                                        className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${cls}`}
                                      >
                                        <span className="mr-1 font-extrabold">{String.fromCharCode(65 + oIdx)}.</span>
                                        <MathRichText text={opt} />
                                      </button>
                                    );
                                  })}
                                </div>
                                {picked !== undefined &&
                                  ((isHindiLike(lang) ? q.solutionStepsHi : q.solutionStepsEn) || q.solutionStepsEn || q.solutionStepsHi)
                                    ?.length ? (
                                  <div className="mt-2.5 rounded-lg border border-cyan-100 bg-cyan-50/40 p-2.5 text-xs leading-relaxed text-slate-800 dark:border-cyan-900/50 dark:bg-cyan-950/20 dark:text-slate-200">
                                    <p className="mb-1 text-[11px] font-extrabold uppercase tracking-wider text-[#007DA8] dark:text-[#01E8FC]">
                                      {isHindiLike(lang) ? 'स्टेप-बाय-स्टेप हल' : 'Step-by-Step Solution'}
                                    </p>
                                    <ol className="list-decimal space-y-1 pl-4">
                                      {((isHindiLike(lang) ? q.solutionStepsHi : q.solutionStepsEn) ||
                                        q.solutionStepsEn ||
                                        q.solutionStepsHi ||
                                        []).map((step, sIdx) => (
                                        <li key={sIdx}>
                                          <MathRichText text={step} />
                                        </li>
                                      ))}
                                    </ol>
                                  </div>
                                ) : null}
                                {picked !== undefined && (q.explanationHi || q.explanationEn) && (
                                  <div className="mt-2.5 rounded-lg bg-white p-2.5 text-xs leading-relaxed text-slate-700 dark:bg-slate-900 dark:text-slate-300">
                                    <strong className="text-emerald-700 dark:text-emerald-400">
                                      {isHindiLike(lang) ? 'व्याख्या: ' : 'Explanation: '}
                                    </strong>
                                    <MathRichText
                                      text={
                                        isHindiLike(lang)
                                          ? q.explanationHi || q.explanationEn
                                          : q.explanationEn || q.explanationHi
                                      }
                                    />
                                  </div>
                                )}
                                {picked !== undefined && (q.shortcutTipHi || q.shortcutTipEn) && (
                                  <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50/80 p-2 text-xs text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/35 dark:text-amber-200">
                                    <strong className="mr-1">{isHindiLike(lang) ? 'शॉर्टकट ट्रिक:' : 'Shortcut Tip:'}</strong>
                                    <MathRichText
                                      text={
                                        isHindiLike(lang)
                                          ? q.shortcutTipHi || q.shortcutTipEn || ''
                                          : q.shortcutTipEn || q.shortcutTipHi || ''
                                      }
                                    />
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
