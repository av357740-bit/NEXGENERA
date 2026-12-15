import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Download,
  Edit3,
  NotebookPen,
  Search,
  Trash2,
} from 'lucide-react';
import type { CurrentAffairMockTest, ExamSubject, SubjectStudyItem } from '../../shared/types';
import { isHindiLike, useApp } from '../context/AppContext';
import { useOwnerLiveEdit } from '../context/OwnerLiveEditContext';
import { fetchPublicJson } from '../lib/api';
import { CaMockTestRunner } from './CaMockTestRunner';
import { DynamicDiscoverySidebar } from './DynamicDiscoverySidebar';
import { MicroDateCaption } from './MicroDateCaption';
import { NcertTextbookReader } from './NcertTextbookReader';

interface GlobalClassNotesResponse {
  total: number;
  items: SubjectStudyItem[];
  subjectCounts: Record<string, number>;
}

export const GlobalClassNotesHub: React.FC = () => {
  const { lang, showToast } = useApp();
  const isHi = isHindiLike(lang);
  const { liveEditMode, refreshNonce, ownerRequest, requestSafeDelete, requestQuickEdit } = useOwnerLiveEdit();

  const [items, setItems] = useState<SubjectStudyItem[]>([]);
  const [subjects, setSubjects] = useState<ExamSubject[]>([]);
  const [subjectCounts, setSubjectCounts] = useState<Record<string, number>>({});
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeNote, setActiveNote] = useState<SubjectStudyItem | null>(null);
  const [activeInlineMock, setActiveInlineMock] = useState<CurrentAffairMockTest | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    Promise.all([
      fetchPublicJson<GlobalClassNotesResponse>('/api/public/exam-prep/class-notes', controller.signal),
      fetchPublicJson<{ subjects: ExamSubject[] }>('/api/public/exam-prep/subjects', controller.signal),
    ])
      .then(([notesRes, subjRes]) => {
        if (notesRes?.items) {
          setItems(notesRes.items);
          const computedCounts: Record<string, number> = notesRes.subjectCounts ? { ...notesRes.subjectCounts } : {};
          if (!notesRes.subjectCounts) {
            notesRes.items.forEach((it) => {
              computedCounts[it.subjectSlug] = (computedCounts[it.subjectSlug] || 0) + 1;
            });
          }
          setSubjectCounts(computedCounts);
        }
        if (subjRes?.subjects) {
          setSubjects(subjRes.subjects);
        }
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [refreshNonce]);

  const subjectMap = useMemo(() => {
    const m = new Map<string, ExamSubject>();
    subjects.forEach((s) => m.set(s.slug, s));
    return m;
  }, [subjects]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedSubject !== 'all' && item.subjectSlug !== selectedSubject) return false;
      if (!q) return true;
      const hay = `${item.titleEn} ${item.titleHi} ${item.summaryEn} ${item.teacherName || ''} ${item.subjectSlug}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, selectedSubject, query]);

  const handleLaunchMockFromNote = (note: SubjectStudyItem) => {
    if (!note.mcqs || note.mcqs.length === 0) return;
    const inlineTest: CurrentAffairMockTest = {
      id: `cn-mock-${note.id}`,
      slug: note.linkedMockSlug || `cn-mock-${note.slug}`,
      subjectSlug: note.subjectSlug,
      titleEn: `${note.titleEn} — Practice CBT`,
      titleHi: `${note.titleHi || note.titleEn} — अभ्यास CBT`,
      descriptionEn: note.summaryEn || 'Class Notes Practice Test',
      descriptionHi: note.summaryHi || note.summaryEn || 'Class Notes अभ्यास टेस्ट',
      category: subjectMap.get(note.subjectSlug)?.nameEn || note.subjectSlug,
      examTag: note.examTags?.[0] || 'Class Notes CBT',
      durationMinutes: Math.max(5, Math.min(45, note.mcqs.length)),
      defaultNegativeMarking: 0.33,
      marksPerQuestion: 1,
      questions: note.mcqs.map((q, idx) => ({
        ...q,
        topic: q.topic || note.titleEn,
        pyqExamName: q.pyqExamName || note.examTags?.[0] || subjectMap.get(note.subjectSlug)?.nameEn || note.subjectSlug,
        pyqDate: q.pyqDate || note.classDate,
        pyqShift: q.pyqShift || note.teacherCardName || note.teacherName,
        pyqQuestionNumber: q.pyqQuestionNumber || `Q.${idx + 1}`,
        pyqSourceUrl: q.pyqSourceUrl || note.sourceUrl || note.videoUrl,
      })),
      status: 'published',
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
      aiModel: note.aiModel,
      version: 1,
    };
    setActiveInlineMock(inlineTest);
  };

  const handleOwnerRenameNote = (note: SubjectStudyItem) => {
    requestQuickEdit({
      title: 'Edit Class Note Title & Metadata',
      subtitle: `${note.subjectSlug} · ${note.slug}`,
      fields: [
        { key: 'titleEn', label: 'Title (English)', required: true },
        { key: 'titleHi', label: 'Title (Hindi / Mix)' },
        { key: 'teacherName', label: 'Teacher / Batch Name' },
        { key: 'summaryHi', label: 'Short Summary (Hindi / Mix)', multiline: true },
      ],
      initialValues: {
        titleEn: note.titleEn || '',
        titleHi: note.titleHi || '',
        teacherName: note.teacherName || '',
        summaryHi: note.summaryHi || '',
      },
      onSubmit: async (vals) => {
        await ownerRequest(
          `/api/owner/subjects/${encodeURIComponent(note.subjectSlug)}/items/${encodeURIComponent(note.slug)}`,
          {
            method: 'PATCH',
            body: JSON.stringify(vals),
          }
        );
        showToast('Class Note updated successfully.', 'success');
      },
    });
  };

  const handleOwnerDeleteNote = (note: SubjectStudyItem) => {
    requestSafeDelete({
      title: 'Delete Class Note?',
      description: `Are you sure you want to delete "${note.titleEn}"? This removes it from Class Notes immediately.`,
      confirmLabel: 'Delete Note',
      onConfirm: async () => {
        await ownerRequest(
          `/api/owner/subjects/${encodeURIComponent(note.subjectSlug)}/items/${encodeURIComponent(note.slug)}`,
          { method: 'DELETE' }
        );
        if (activeNote?.slug === note.slug) setActiveNote(null);
        showToast('Class Note deleted.', 'success');
      },
    });
  };

  if (activeInlineMock) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        <CaMockTestRunner inlineMockTest={activeInlineMock} onCloseInline={() => setActiveInlineMock(null)} />
      </div>
    );
  }

  return (
    <section data-testid="global-class-notes-hub" className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#007DA8] dark:text-[#01E8FC]">
            <NotebookPen className="h-4 w-4" />
            <span>Unified Class Notes Library</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {isHi ? 'सभी Subjects के Class Notes एक जगह' : 'All Subjects Class Notes'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {isHi
              ? 'Physics, Chemistry, Biology, History, Polity, Economy, Reasoning और Current Affairs के सभी Class Notes — NCERT Reading Mode व Offline Download के साथ।'
              : 'Browse structured Class Notes across every Exam Prep subject with NCERT Reading Mode, Practice MCQs, and Offline HTML download.'}
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isHi ? 'Class Notes खोजें...' : 'Search Class Notes...'}
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-[#007DA8] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Subject Filter Strip */}
      <div className="mb-5 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            setSelectedSubject('all');
            setActiveNote(null);
          }}
          className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
            selectedSubject === 'all'
              ? 'border-[#007DA8] bg-[#007DA8] text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
          }`}
        >
          All Subjects ({items.length})
        </button>
        {subjects.map((sub) => {
          const count = subjectCounts[sub.slug] || 0;
          return (
            <button
              key={sub.slug}
              type="button"
              onClick={() => {
                setSelectedSubject(sub.slug);
                setActiveNote(null);
              }}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                selectedSubject === sub.slug
                  ? 'border-[#007DA8] bg-[#007DA8] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              {sub.nameEn}
              {count > 0 ? ` (${count})` : ''}
            </button>
          );
        })}
      </div>

      {/* 70% Left Main + 30% Right Dynamic Discovery Sidebar */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {activeNote ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setActiveNote(null)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {isHi ? 'सभी Class Notes पर वापस जाएं' : 'Back to Class Notes List'}
              </button>
              <NcertTextbookReader
                item={activeNote}
                subjectLabel={subjectMap.get(activeNote.subjectSlug)?.nameEn || activeNote.subjectSlug}
                onLaunchMock={activeNote.mcqs?.length ? handleLaunchMockFromNote : undefined}
                exportHtmlUrl={`/api/public/exam-prep/class-notes/${encodeURIComponent(activeNote.slug)}/export.html?lang=hi`}
                ownerActions={
                  liveEditMode ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOwnerRenameNote(activeNote)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-400/70 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOwnerDeleteNote(activeNote)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </>
                  ) : undefined
                }
              />
            </div>
          ) : loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                />
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#0F172A]">
              <BookOpen className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                {isHi ? 'इस फ़िल्टर में अभी कोई Class Notes नहीं है।' : 'No Class Notes found for this filter yet.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredItems.map((note, idx) => {
                const subName = subjectMap.get(note.subjectSlug)?.nameEn || note.subjectSlug;
                return (
                  <div
                    key={note.id}
                    className="group flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-[#007DA8]/60 dark:border-slate-800 dark:bg-[#0F172A] sm:flex-row sm:items-center"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveNote(note)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono-tabular font-bold text-[#007DA8] dark:text-[#01E8FC]">
                          {idx + 1}.
                        </span>
                        <span className="font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                          {subName}
                        </span>
                        {note.classNumber && (
                          <>
                            <span>·</span>
                            <span className="font-mono-tabular">Class {note.classNumber}</span>
                          </>
                        )}
                        {note.teacherName && (
                          <>
                            <span>·</span>
                            <span>{note.teacherName}</span>
                          </>
                        )}
                        {note.classDate && (
                          <>
                            <span>·</span>
                            <span className="font-mono-tabular">{note.classDate}</span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1 text-sm font-bold text-slate-900 group-hover:text-[#007DA8] dark:text-white dark:group-hover:text-[#01E8FC] sm:text-base">
                        {isHi ? note.titleHi || note.titleEn : note.titleEn}
                      </h3>
                      {(note.summaryHi || note.summaryEn) && (
                        <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                          {isHi ? note.summaryHi || note.summaryEn : note.summaryEn}
                        </p>
                      )}
                      <p className="mt-1.5 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                        {note.qaPairs?.length || 0} Q-A · {note.mcqs?.length || 0} Practice MCQs
                      </p>
                      <MicroDateCaption date={note.publishedAt || note.classDate} fallbackDate={note.updatedAt} lang={lang} />
                    </button>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveNote(note)}
                        className="rounded-lg bg-[#007DA8] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#006589] cursor-pointer"
                      >
                        {isHi ? 'पढ़ें' : 'Read'}
                      </button>
                      <a
                        href={`/api/public/exam-prep/class-notes/${encodeURIComponent(note.slug)}/export.html?lang=hi`}
                        download
                        title="Download Offline HTML"
                        className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:text-slate-300"
                      >
                        <Download className="h-4 w-4" />
                      </a>
                      {liveEditMode && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOwnerRenameNote(note)}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-400/70 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOwnerDeleteNote(note)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-4">
          <DynamicDiscoverySidebar />
        </div>
      </div>
    </section>
  );
};
