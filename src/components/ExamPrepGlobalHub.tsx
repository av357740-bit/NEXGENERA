import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Download,
  Edit3,
  FileCheck2,
  HelpCircle,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { DEFAULT_EXAM_SUBJECTS } from '../../shared/examPrep';
import type { ExamSubject } from '../../shared/types';
import { isHindiLike, useApp } from '../context/AppContext';
import { useOwnerLiveEdit } from '../context/OwnerLiveEditContext';
import { fetchPublicJson } from '../lib/api';
import { getSubjectVisualMeta } from '../lib/subjectVisuals';
import { CyberSchematicVisual } from './CyberSchematicVisual';
import { GlobalClassNotesHub } from './GlobalClassNotesHub';
import { MockTestsFolderHub } from './MockTestsFolderHub';

export type ExamPrepGlobalView = 'home' | 'class_notes' | 'quiz' | 'mock_test' | 'download';

interface EnrichedExamSubject extends ExamSubject {
  itemCount?: number;
  mockTestCount?: number;
}

interface ExamPrepGlobalHubProps {
  mode: ExamPrepGlobalView;
}

const EXAM_TARGETS = [
  { id: 'all', labelEn: 'All Exams', labelHi: 'सभी परीक्षाएँ' },
  { id: 'rrb', labelEn: 'Railway RRB (NTPC / Group D)', labelHi: 'रेलवे RRB (NTPC / Group D)' },
  { id: 'ssc', labelEn: 'SSC (CGL / CHSL / GD)', labelHi: 'SSC (CGL / CHSL / GD)' },
  { id: 'upsc', labelEn: 'UPSC / CDS', labelHi: 'UPSC / CDS' },
  { id: 'state', labelEn: 'State PSC / Police', labelHi: 'राज्य PSC / पुलिस' },
];

export const ExamPrepGlobalHub: React.FC<ExamPrepGlobalHubProps> = ({ mode }) => {
  const { lang, navigate, showToast, liveDataVersion } = useApp();
  const { liveEditMode, refreshNonce, ownerRequest, requestQuickEdit, requestSafeDelete } = useOwnerLiveEdit();
  const isHi = isHindiLike(lang);
  const [subjects, setSubjects] = useState<EnrichedExamSubject[]>(() =>
    DEFAULT_EXAM_SUBJECTS.map((s) => ({
      ...s,
      createdAt: '',
      updatedAt: '',
    }))
  );
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [examTarget, setExamTarget] = useState('all');
  const [sortOrder, setSortOrder] = useState<'order' | 'latest' | 'oldest'>('order');

  useEffect(() => {
    if (mode === 'class_notes') return;
    const controller = new AbortController();
    if (subjects.length === 0) setLoading(true);
    fetchPublicJson<{ subjects: EnrichedExamSubject[] }>(
      '/api/public/exam-prep/subjects',
      controller.signal
    )
      .then((res) => {
        if (Array.isArray(res?.subjects) && res.subjects.length > 0) {
          setSubjects(res.subjects);
        }
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [mode, refreshNonce, liveDataVersion]);

  const filteredSubjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = subjects.filter((s) => {
      if (!q) return true;
      const hay = `${s.nameEn} ${s.nameHi} ${s.descriptionEn || ''} ${s.descriptionHi || ''} ${s.slug}`.toLowerCase();
      return hay.includes(q);
    });

    if (sortOrder === 'latest') {
      list = [...list].sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    } else if (sortOrder === 'oldest') {
      list = [...list].sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    } else {
      list = [...list].sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
    }
    return list;
  }, [subjects, searchQuery, sortOrder]);

  // Unified Global Class Notes Tab
  if (mode === 'class_notes') {
    return <GlobalClassNotesHub />;
  }

  // Dedicated 5-Category -> 12-Board -> Exam Folder -> Numbered Mock Tests Hub
  if (mode === 'mock_test') {
    return (
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6" data-testid="examprep-global-mock_test">
        <MockTestsFolderHub mode="mock_test" />
      </div>
    );
  }

  const openSubject = (slug: string, tab?: string) => {
    if (slug === 'current-affairs') {
      if (!tab || tab === 'home') {
        navigate('/exam-prep?subject=current-affairs');
      } else {
        navigate(`/exam-prep?subject=current-affairs&tab=${encodeURIComponent(tab)}`);
      }
      return;
    }
    if (!tab || tab === 'home') {
      navigate(`/exam-prep?subject=${encodeURIComponent(slug)}`);
    } else {
      navigate(`/exam-prep?subject=${encodeURIComponent(slug)}&tab=${encodeURIComponent(tab)}`);
    }
  };

  const handleAddSubject = () => {
    requestQuickEdit({
      title: isHi ? 'नया Subject जोड़ें' : 'Add New Subject',
      subtitle: isHi ? 'नया Subject तुरंत Exam Prep बार में जुड़ जाएगा' : 'Instantly adds a new subject to Exam Prep',
      submitLabel: isHi ? 'Subject जोड़ें' : 'Create Subject',
      fields: [
        { key: 'nameEn', label: 'Subject Name (English)', placeholder: 'e.g. Computer Awareness', required: true },
        { key: 'nameHi', label: 'Subject Name (Hindi)', placeholder: 'जैसे: कंप्यूटर जागरूकता' },
        { key: 'descriptionEn', label: 'Short Description (English)', placeholder: 'NCERT chapters, MCQs & Mock Tests', multiline: true },
      ],
      initialValues: { nameEn: '', nameHi: '', descriptionEn: '' },
      onSubmit: async (values) => {
        await ownerRequest('/api/owner/subjects', {
          method: 'POST',
          body: JSON.stringify({
            nameEn: values.nameEn.trim(),
            nameHi: values.nameHi.trim() || values.nameEn.trim(),
            descriptionEn: values.descriptionEn.trim() || `${values.nameEn.trim()} study notes, chapters & practice quizzes.`,
            descriptionHi: values.descriptionEn.trim() || `${values.nameHi.trim() || values.nameEn.trim()} अध्याय नोट्स व अभ्यास क्विज़।`,
          }),
        });
        showToast('Subject added successfully', 'success');
      },
    });
  };

  const handleEditSubject = (sub: EnrichedExamSubject) => {
    requestQuickEdit({
      title: `Edit Subject: ${sub.nameEn}`,
      submitLabel: 'Save Changes',
      fields: [
        { key: 'nameEn', label: 'Subject Name (English)', required: true },
        { key: 'nameHi', label: 'Subject Name (Hindi)' },
        { key: 'descriptionEn', label: 'Description (English)', multiline: true },
      ],
      initialValues: {
        nameEn: sub.nameEn || '',
        nameHi: sub.nameHi || '',
        descriptionEn: sub.descriptionEn || '',
      },
      onSubmit: async (values) => {
        await ownerRequest('/api/owner/subjects', {
          method: 'POST',
          body: JSON.stringify({
            slug: sub.slug,
            nameEn: values.nameEn.trim(),
            nameHi: values.nameHi.trim() || values.nameEn.trim(),
            descriptionEn: values.descriptionEn.trim(),
          }),
        });
        showToast('Subject updated', 'success');
      },
    });
  };

  const handleDeleteSubject = (sub: EnrichedExamSubject) => {
    requestSafeDelete({
      title: `Delete Subject "${sub.nameEn}"?`,
      description: 'This removes the subject from Exam Prep navigation. Existing study records under this slug can be restored only by recreating it.',
      confirmLabel: 'Delete Subject',
      onConfirm: async () => {
        await ownerRequest(`/api/owner/subjects/${encodeURIComponent(sub.slug)}`, { method: 'DELETE' });
        showToast(`Subject "${sub.nameEn}" removed`, 'success');
      },
    });
  };

  const headingConfig = {
    home: {
      icon: BookOpen,
      titleEn: 'Exam Prep — Competitive Study Hub',
      titleHi: 'Exam Prep — प्रतियोगी परीक्षा Study Hub',
      descEn:
        'Select Current Affairs, Class Notes, or any core subject (Physics, Chemistry, Biology, Geography, Polity, History, Economy, Reasoning) for NCERT textbook notes, Exam-wise folders, Q-A one-liners, quizzes & CBT Mock Tests.',
      descHi:
        'Current Affairs, Class Notes या किसी भी Subject (Physics, Chemistry, Biology, Geography, Polity, History, Economy, Reasoning) को चुनें — NCERT Textbook Notes, Exam-wise फ़ोल्डर, Q-A One-Liners, Quiz व CBT Mock Test।',
      ctaEn: 'Open Study Desk',
      ctaHi: 'Study Desk खोलें',
      targetTab: 'home',
    },
    quiz: {
      icon: HelpCircle,
      titleEn: 'Exam Prep — Practice Quizzes & Mock Folders',
      titleHi: 'Exam Prep — Practice Quiz और Mock Folders',
      descEn:
        'Explore Quizzes by Category & Exam Board below, or pick any subject directly for interactive bilingual MCQs with instant explanations.',
      descHi:
        'नीचे Category व Exam Board के अनुसार Quiz खेलें या किसी भी Subject के Bilingual MCQs तुरंत हल करें।',
      ctaEn: 'Start Quiz',
      ctaHi: 'Quiz शुरू करें',
      targetTab: 'quiz',
    },
    download: {
      icon: Download,
      titleEn: 'Exam Prep — Offline A4 .HTML Study Sheets & Revision Packs',
      titleHi: 'Exam Prep — Offline A4 .HTML Study Sheets व Revision Packs',
      descEn:
        'Select any subject to download compact book-grade Hindi Only or Bilingual A4 .HTML notes, RRB Q-A one-liners, and practice papers.',
      descHi:
        'मोबाइल व PC में बिना इंटरनेट खुलने वाले कॉम्पैक्ट Hindi Only और Bilingual A4 .HTML Notes डाउनलोड करने के लिए Subject चुनें।',
      ctaEn: 'Open Downloads',
      ctaHi: 'Download Center खोलें',
      targetTab: 'download',
    },
  }[mode];

  const HeadingIcon = headingConfig.icon;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6" data-testid={`examprep-global-${mode}`}>
      {/* Modern Editorial Study Hub Masthead (Zero Extra Firebase Reads) */}
      <header
        data-testid="examprep-editorial-hero"
        className="mb-5 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm sm:mb-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid items-stretch lg:grid-cols-12">
          {/* Left Content Column */}
          <div className="flex flex-col justify-between p-3.5 sm:p-6 lg:col-span-7">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#007DA8] text-white sm:h-8 sm:w-8 dark:bg-[#014F6E]">
                  <HeadingIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </span>
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#007DA8] sm:text-[11px] sm:tracking-[0.14em] dark:text-[#01E8FC]">
                  {isHi ? 'NCERT · PYQ CBT · द्विभाषी तैयारी' : 'NCERT · Authentic PYQ CBT · Bilingual'}
                </span>
              </div>

              <h1 className="mt-2 font-display text-lg font-extrabold tracking-tight text-[#00122E] sm:mt-3 sm:text-3xl dark:text-white">
                {isHi ? headingConfig.titleHi : headingConfig.titleEn}
              </h1>
              <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-600 sm:mt-2 sm:text-sm dark:text-slate-300">
                {isHi ? headingConfig.descHi : headingConfig.descEn}
              </p>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center gap-2 sm:mt-5 sm:gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/exam-prep?view=mock_test')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#007DA8] px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition-transform hover:-translate-y-0.5 hover:bg-[#006285] sm:px-4 sm:py-2.5 cursor-pointer"
              >
                <FileCheck2 className="h-3.5 w-3.5" />
                <span>{isHi ? 'Full-Length PYQ Mock Tests' : 'Full-Length PYQ Mocks'}</span>
              </button>
              <button
                type="button"
                onClick={() => openSubject('current-affairs', mode === 'home' ? 'daily' : headingConfig.targetTab)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 transition-colors hover:border-[#007DA8] hover:text-[#007DA8] sm:px-3.5 sm:py-2.5 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#007DA8] dark:text-[#01E8FC]" />
                <span>
                  {mode === 'home'
                    ? isHi
                      ? 'आज के Current Affairs'
                      : "Today's Current Affairs"
                    : isHi
                      ? `Current Affairs ${headingConfig.ctaHi}`
                      : `Current Affairs ${headingConfig.ctaEn}`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/exam-prep?view=class_notes')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition-colors hover:border-[#007DA8] hover:text-[#007DA8] sm:px-3.5 sm:py-2.5 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Class Notes</span>
              </button>
              {liveEditMode && mode === 'home' && (
                <button
                  type="button"
                  onClick={handleAddSubject}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/60 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-200 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Subject</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Animated Coded Storyline Visual */}
          <div className="relative min-h-[168px] overflow-hidden bg-[#030D22] sm:min-h-[196px] lg:col-span-5 lg:min-h-[235px]">
            <CyberSchematicVisual
              variant="examprep"
              examprepHighlights={{
                isHi,
                subjectsCount: subjects.length,
                featuredSubjects: subjects.slice(0, 4).map((s) => s.nameEn),
              }}
            />
          </div>
        </div>

        {/* Discovery Filters on Home */}
        {mode === 'home' && (
          <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-950/50">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isHi
                    ? 'विषय खोजें (जैसे Physics, Geography, Polity)...'
                    : 'Filter subjects (e.g., Physics, Geography, Polity)...'
                }
                aria-label="Filter Exam Prep subjects"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-900 focus:border-[#007DA8] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={examTarget}
                onChange={(e) => setExamTarget(e.target.value)}
                aria-label="Filter by target exam"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-[#007DA8] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {EXAM_TARGETS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {isHi ? t.labelHi : t.labelEn}
                  </option>
                ))}
              </select>

              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as 'order' | 'latest' | 'oldest')}
                aria-label="Sort subjects"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-[#007DA8] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value="order">{isHi ? 'क्रम: मुख्य विषय' : 'Sort: Recommended'}</option>
                <option value="latest">{isHi ? 'क्रम: नवीनतम अपडेट' : 'Sort: Latest Updated'}</option>
                <option value="oldest">{isHi ? 'क्रम: पुराना पहले' : 'Sort: Oldest First'}</option>
              </select>
            </div>
          </div>
        )}
      </header>

      {/* Quiz Mode: Interactive Folder Hub + Subject-Wise Quiz Directory below */}
      {mode === 'quiz' && (
        <section className="mb-8">
          <MockTestsFolderHub mode="quiz" />
        </section>
      )}

      {mode === 'quiz' && (
        <h2 className="mb-3 font-display text-base font-extrabold text-slate-900 dark:text-white">
          {isHi ? 'Subject-Wise Practice Quizzes' : 'Subject-Wise Practice Quizzes'}
        </h2>
      )}

      {/* Subject Cards Grid */}
      {loading && subjects.length === 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-52 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-900" />
          ))}
        </div>
      ) : filteredSubjects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
          {isHi ? 'इस खोज से मेल खाने वाला कोई विषय नहीं मिला।' : 'No subjects matched your filter.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSubjects.map((sub) => {
            const isCA = sub.slug === 'current-affairs';
            const visual = getSubjectVisualMeta(sub.slug);
            return (
              <article
                key={sub.slug}
                data-testid={`examprep-dir-card-${sub.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:border-[#007DA8]/70 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-[#01E8FC]/50"
              >
                {/* Coded Subject Schematic Visual Header */}
                <div className="relative h-28 overflow-hidden bg-[#041226]">
                  <CyberSchematicVisual variant="subject" subjectSlug={sub.slug} compact />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#00122E]/90 via-[#00122E]/35 to-transparent" />
                  <div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-2 text-white">
                    <div className="min-w-0">
                      <p className="truncate text-[10px] font-bold uppercase tracking-[0.12em] text-cyan-200/90">
                        {isHi ? visual.disciplineHi : visual.disciplineEn}
                      </p>
                      <h2 className="mt-0.5 truncate font-display text-lg font-extrabold tracking-tight text-white">
                        {sub.nameEn}
                        {isHi && sub.nameHi && sub.nameHi !== sub.nameEn ? (
                          <span className="ml-1.5 text-xs font-semibold text-cyan-100/90">({sub.nameHi})</span>
                        ) : null}
                      </h2>
                    </div>
                    {liveEditMode && !isCA && (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleEditSubject(sub)}
                          title="Edit Subject"
                          className="rounded bg-slate-950/50 p-1 text-white/90 hover:bg-white/25 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSubject(sub)}
                          title="Delete Subject"
                          className="rounded bg-slate-950/50 p-1 text-rose-200 hover:bg-rose-500/50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {isHi
                        ? sub.descriptionHi || sub.descriptionEn || 'अध्याय, RRB Q-A One-Liners, Quiz, CBT Mock Test और Offline .HTML Sheets।'
                        : sub.descriptionEn || 'Structured chapters, Railway RRB Q-A one-liners, quizzes, CBT mock tests & offline .HTML sheets.'}
                    </p>
                    <div className="mt-3 flex items-center gap-4 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {typeof sub.itemCount === 'number' && (
                        <span>
                          <strong className="font-mono-tabular text-slate-800 dark:text-slate-200">{sub.itemCount}</strong>{' '}
                          {isHi ? 'नोट्स' : 'Notes'}
                        </span>
                      )}
                      {typeof sub.mockTestCount === 'number' && (
                        <span>
                          <strong className="font-mono-tabular text-slate-800 dark:text-slate-200">{sub.mockTestCount}</strong>{' '}
                          {isHi ? 'CBT मॉक' : 'CBT Mocks'}
                        </span>
                      )}
                      {examTarget !== 'all' && (
                        <span className="truncate text-[#007DA8] dark:text-[#01E8FC]">
                          {EXAM_TARGETS.find((e) => e.id === examTarget)?.[isHi ? 'labelHi' : 'labelEn']}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action Row */}
                  {mode === 'home' ? (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openSubject(sub.slug, isCA ? 'daily' : 'chapters')}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-700 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                        >
                          {isCA ? 'Daily' : 'Chapters'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openSubject(sub.slug, 'quiz')}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-700 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                        >
                          Quiz
                        </button>
                        <button
                          type="button"
                          onClick={() => openSubject(sub.slug, 'mock_test')}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-700 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                        >
                          Mock Test
                        </button>
                        <button
                          type="button"
                          onClick={() => openSubject(sub.slug, 'class_notes')}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-700 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                        >
                          Class Notes
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => openSubject(sub.slug, 'home')}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer"
                      >
                        <span>{isHi ? 'खोलें' : 'Open'}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => openSubject(sub.slug, headingConfig.targetTab)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#007DA8] px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[#006285] cursor-pointer"
                      >
                        <span>{isHi ? headingConfig.ctaHi : headingConfig.ctaEn}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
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
