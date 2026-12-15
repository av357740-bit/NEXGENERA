import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  ClipboardCheck,
  Edit3,
  FolderOpen,
  Layers,
  Newspaper,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import type { ExamBoardFolder, ExamSubject, MockCategoryFolder, SubjectChapter } from '../../shared/types';
import { useOwnerLiveEdit } from '../context/OwnerLiveEditContext';
import { fetchOwnerJson } from '../lib/api';

interface QuickJobRow {
  id: string;
  slug: string;
  titleEn: string;
  titleHi?: string;
  organizationEn?: string;
  type: string;
  sector: string;
  status: string;
  updatedAt: string;
}

interface QuickCaRow {
  id: string;
  slug: string;
  date: string;
  headlineEn: string;
  headlineHi?: string;
  category: string;
  status: string;
  updatedAt: string;
}

interface QuickMockRow {
  id: string;
  slug: string;
  titleEn: string;
  titleHi?: string;
  subjectSlug: string;
  mockCategorySlug: string;
  examBoardSlug: string;
  examGroupSlug: string;
  examGroupTitleEn: string;
  mockNumber: number | null;
  questionCount: number;
  durationMinutes: number;
  status: string;
  updatedAt: string;
}

interface QuickStudyItemRow {
  id: string;
  slug: string;
  subjectSlug: string;
  contentType: string;
  chapterSlug: string;
  titleEn: string;
  titleHi?: string;
  teacherName?: string;
  status: string;
  updatedAt: string;
}

interface QuickContentPayload {
  jobs: QuickJobRow[];
  currentAffairs: QuickCaRow[];
  subjects: ExamSubject[];
  examBoards: ExamBoardFolder[];
  mockCategories: MockCategoryFolder[];
  mockTests: QuickMockRow[];
  chapters: SubjectChapter[];
  studyItems: QuickStudyItemRow[];
}

type ManagerSubTab = 'jobs' | 'current_affairs' | 'subjects' | 'exam_boards' | 'mocks' | 'class_notes';

export const OwnerQuickContentManager: React.FC<{
  token: string;
  onChanged: () => Promise<void> | void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}> = ({ token, onChanged, onToast }) => {
  const { requestQuickEdit, requestSafeDelete, triggerPortalRefresh } = useOwnerLiveEdit();
  const [subTab, setSubTab] = useState<ManagerSubTab>('jobs');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<QuickContentPayload | null>(null);
  const [selectedSubjectForChapters, setSelectedSubjectForChapters] = useState<string>('physics');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchOwnerJson<QuickContentPayload>('/api/owner/quick-content', token);
      setData(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load Quick Content Manager', 'error');
    } finally {
      setLoading(false);
    }
  }, [token, onToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const afterMutate = useCallback(
    async (msg: string) => {
      onToast(msg, 'success');
      triggerPortalRefresh();
      await Promise.all([loadData(), Promise.resolve(onChanged())]);
    },
    [loadData, onChanged, onToast, triggerPortalRefresh]
  );

  const q = search.trim().toLowerCase();

  const filteredJobs = useMemo(
    () =>
      (data?.jobs || []).filter(
        (j) =>
          j.status !== 'deleted' &&
          (!q || `${j.titleEn} ${j.titleHi || ''} ${j.organizationEn || ''} ${j.type}`.toLowerCase().includes(q))
      ),
    [data, q]
  );

  const filteredCa = useMemo(
    () =>
      (data?.currentAffairs || []).filter(
        (c) =>
          c.status !== 'deleted' &&
          (!q || `${c.headlineEn} ${c.headlineHi || ''} ${c.category} ${c.date}`.toLowerCase().includes(q))
      ),
    [data, q]
  );

  const filteredMocks = useMemo(
    () =>
      (data?.mockTests || []).filter(
        (m) =>
          !q ||
          `${m.titleEn} ${m.titleHi || ''} ${m.examGroupTitleEn || ''} ${m.subjectSlug} ${m.mockCategorySlug}`
            .toLowerCase()
            .includes(q)
      ),
    [data, q]
  );

  const filteredClassNotes = useMemo(
    () =>
      (data?.studyItems || []).filter(
        (it) =>
          it.contentType === 'class_notes' &&
          (!q || `${it.titleEn} ${it.titleHi || ''} ${it.subjectSlug} ${it.teacherName || ''}`.toLowerCase().includes(q))
      ),
    [data, q]
  );

  const subjectChapters = useMemo(
    () =>
      (data?.chapters || [])
        .filter((ch) => ch.subjectSlug === selectedSubjectForChapters)
        .filter((ch) => !q || `${ch.titleEn} ${ch.titleHi || ''}`.toLowerCase().includes(q))
        .sort((a, b) => (a.order ?? 99) - (b.order ?? 99)),
    [data, selectedSubjectForChapters, q]
  );

  const subTabs: Array<{ id: ManagerSubTab; label: string; count: number; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'jobs', label: 'Jobs', count: filteredJobs.length, icon: Briefcase },
    { id: 'current_affairs', label: 'Current Affairs', count: filteredCa.length, icon: Newspaper },
    { id: 'subjects', label: 'Subjects & Chapters', count: data?.subjects.length || 0, icon: Layers },
    { id: 'exam_boards', label: 'Exam Boards', count: data?.examBoards.length || 0, icon: FolderOpen },
    { id: 'mocks', label: 'Mock Categories & Mocks', count: data?.mockTests.length || 0, icon: ClipboardCheck },
    { id: 'class_notes', label: 'Class Notes', count: filteredClassNotes.length, icon: BookOpen },
  ];

  return (
    <section
      data-testid="owner-quick-content-manager"
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#111827]"
    >
      {/* Header & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-base font-bold text-slate-900 dark:text-white sm:text-lg">
            Quick Content Manager (5% Manual Owner Control)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            बिना कोडिंग के Jobs, Current Affairs, Subjects, Exam Folders, Mock Categories व Class Notes तुरंत Edit, Rename, Add या Delete करें।
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items..."
              className="h-9 w-52 rounded-lg border border-slate-300 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-3 dark:border-slate-800">
        {subTabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#007DA8] text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
              <span className="font-mono text-[10px] opacity-80">({t.count})</span>
            </button>
          );
        })}
      </div>

      {loading && !data ? (
        <div className="py-10 text-center text-xs text-slate-500">Loading portal content...</div>
      ) : !data ? (
        <div className="py-10 text-center text-xs text-rose-500">Unable to load quick content manager.</div>
      ) : (
        <>
          {/* 1. JOBS */}
          {subTab === 'jobs' && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredJobs.slice(0, 80).map((job) => (
                <div key={job.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">{job.titleEn}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {job.organizationEn || job.sector} · {job.type} · {job.status}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        requestQuickEdit({
                          title: 'Quick Edit Job',
                          submitLabel: 'Save Job',
                          fields: [
                            { key: 'titleEn', label: 'Title (English)', required: true },
                            { key: 'titleHi', label: 'Title (Hindi)' },
                          ],
                          initialValues: { titleEn: job.titleEn, titleHi: job.titleHi || '' },
                          onSubmit: async (vals) => {
                            await fetchOwnerJson('/api/owner/entry', token, {
                              method: 'PATCH',
                              body: JSON.stringify({
                                entityType: 'job',
                                identifier: job.id,
                                patch: {
                                  titleEn: vals.titleEn.trim(),
                                  titleHi: vals.titleHi.trim() || vals.titleEn.trim(),
                                },
                              }),
                            });
                            await afterMutate('Job updated');
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Edit3 className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        requestSafeDelete({
                          title: `Move "${job.titleEn}" to Trash?`,
                          description: 'Job will be removed from public site and held in 15-day recovery Trash.',
                          confirmLabel: 'Move to Trash',
                          onConfirm: async () => {
                            await fetchOwnerJson('/api/owner/moderate', token, {
                              method: 'POST',
                              body: JSON.stringify({ entityType: 'job', identifier: job.id, action: 'delete' }),
                            });
                            await afterMutate('Job moved to Trash');
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-rose-300 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 2. CURRENT AFFAIRS */}
          {subTab === 'current_affairs' && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredCa.slice(0, 80).map((ca) => (
                <div key={ca.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">{ca.headlineEn}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {ca.date} · {ca.category} · {ca.status}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        requestQuickEdit({
                          title: 'Quick Edit Current Affair',
                          submitLabel: 'Save',
                          fields: [
                            { key: 'headlineEn', label: 'Headline (English)', required: true },
                            { key: 'headlineHi', label: 'Headline (Hindi)' },
                          ],
                          initialValues: { headlineEn: ca.headlineEn, headlineHi: ca.headlineHi || '' },
                          onSubmit: async (vals) => {
                            await fetchOwnerJson('/api/owner/entry', token, {
                              method: 'PATCH',
                              body: JSON.stringify({
                                entityType: 'current_affair',
                                identifier: ca.id,
                                patch: {
                                  headlineEn: vals.headlineEn.trim(),
                                  headlineHi: vals.headlineHi.trim() || vals.headlineEn.trim(),
                                },
                              }),
                            });
                            await afterMutate('Current Affair updated');
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Edit3 className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        requestSafeDelete({
                          title: `Move "${ca.headlineEn}" to Trash?`,
                          description: 'Article will be hidden from Current Affairs and held in 15-day Trash.',
                          confirmLabel: 'Move to Trash',
                          onConfirm: async () => {
                            await fetchOwnerJson('/api/owner/moderate', token, {
                              method: 'POST',
                              body: JSON.stringify({ entityType: 'current_affair', identifier: ca.id, action: 'delete' }),
                            });
                            await afterMutate('Article moved to Trash');
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-rose-300 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 3. SUBJECTS & CHAPTERS */}
          {subTab === 'subjects' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Exam Prep Subjects ({data.subjects.length})
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    requestQuickEdit({
                      title: 'Add New Subject',
                      submitLabel: 'Add Subject',
                      fields: [
                        { key: 'nameEn', label: 'Subject Name (English)', placeholder: 'e.g. Computer Awareness', required: true },
                        { key: 'nameHi', label: 'Subject Name (Hindi)', placeholder: 'जैसे: कंप्यूटर जागरूकता' },
                        { key: 'descriptionEn', label: 'Short Description' },
                      ],
                      initialValues: { nameEn: '', nameHi: '', descriptionEn: '' },
                      onSubmit: async (vals) => {
                        await fetchOwnerJson('/api/owner/subjects', token, {
                          method: 'POST',
                          body: JSON.stringify({
                            nameEn: vals.nameEn.trim(),
                            nameHi: vals.nameHi.trim() || vals.nameEn.trim(),
                            descriptionEn: vals.descriptionEn.trim(),
                          }),
                        });
                        await afterMutate('Subject created');
                      },
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-[#007DA8] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#006285] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Subject
                </button>
              </div>

              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {data.subjects.map((sub) => (
                  <div
                    key={sub.slug}
                    className={`flex items-center justify-between gap-2 rounded-lg border p-3 ${
                      selectedSubjectForChapters === sub.slug
                        ? 'border-[#007DA8] bg-cyan-50/50 dark:bg-cyan-950/20'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedSubjectForChapters(sub.slug)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{sub.nameEn}</p>
                      <p className="truncate text-[11px] text-slate-500">{sub.nameHi}</p>
                    </button>
                    {sub.slug !== 'current-affairs' && (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            requestQuickEdit({
                              title: `Rename Subject: ${sub.nameEn}`,
                              submitLabel: 'Save',
                              fields: [
                                { key: 'nameEn', label: 'Name (English)', required: true },
                                { key: 'nameHi', label: 'Name (Hindi)' },
                              ],
                              initialValues: { nameEn: sub.nameEn, nameHi: sub.nameHi || '' },
                              onSubmit: async (vals) => {
                                await fetchOwnerJson('/api/owner/subjects', token, {
                                  method: 'POST',
                                  body: JSON.stringify({
                                    slug: sub.slug,
                                    nameEn: vals.nameEn.trim(),
                                    nameHi: vals.nameHi.trim() || vals.nameEn.trim(),
                                  }),
                                });
                                await afterMutate('Subject renamed');
                              },
                            })
                          }
                          className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            requestSafeDelete({
                              title: `Delete Subject "${sub.nameEn}"?`,
                              description: 'Removes this subject from the Exam Prep top navigation bar.',
                              confirmLabel: 'Delete Subject',
                              onConfirm: async () => {
                                await fetchOwnerJson(`/api/owner/subjects/${encodeURIComponent(sub.slug)}`, token, {
                                  method: 'DELETE',
                                });
                                await afterMutate('Subject deleted');
                              },
                            })
                          }
                          className="rounded p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Chapters of selected Subject */}
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Chapters in "{selectedSubjectForChapters}" ({subjectChapters.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      requestQuickEdit({
                        title: `Add Chapter to ${selectedSubjectForChapters}`,
                        submitLabel: 'Add Chapter',
                        fields: [
                          { key: 'titleEn', label: 'Chapter Title (English)', required: true },
                          { key: 'titleHi', label: 'Chapter Title (Hindi)' },
                        ],
                        initialValues: { titleEn: '', titleHi: '' },
                        onSubmit: async (vals) => {
                          await fetchOwnerJson(
                            `/api/owner/subjects/${encodeURIComponent(selectedSubjectForChapters)}/chapters`,
                            token,
                            {
                              method: 'POST',
                              body: JSON.stringify({
                                titleEn: vals.titleEn.trim(),
                                titleHi: vals.titleHi.trim() || vals.titleEn.trim(),
                                order: subjectChapters.length + 1,
                              }),
                            }
                          );
                          await afterMutate('Chapter added');
                        },
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-[#007DA8] px-2.5 py-1 text-[11px] font-bold text-[#007DA8] dark:text-[#01E8FC] cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    Add Chapter
                  </button>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {subjectChapters.map((ch) => (
                    <div key={ch.id} className="flex items-center justify-between gap-2 py-2">
                      <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {ch.order}. {ch.titleHi} ({ch.titleEn})
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            requestQuickEdit({
                              title: `Edit Chapter ${ch.order}`,
                              submitLabel: 'Save',
                              fields: [
                                { key: 'titleEn', label: 'Title (English)', required: true },
                                { key: 'titleHi', label: 'Title (Hindi)' },
                              ],
                              initialValues: { titleEn: ch.titleEn, titleHi: ch.titleHi || '' },
                              onSubmit: async (vals) => {
                                await fetchOwnerJson(
                                  `/api/owner/subjects/${encodeURIComponent(selectedSubjectForChapters)}/chapters`,
                                  token,
                                  {
                                    method: 'POST',
                                    body: JSON.stringify({
                                      slug: ch.slug,
                                      order: ch.order,
                                      titleEn: vals.titleEn.trim(),
                                      titleHi: vals.titleHi.trim() || vals.titleEn.trim(),
                                    }),
                                  }
                                );
                                await afterMutate('Chapter updated');
                              },
                            })
                          }
                          className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            requestSafeDelete({
                              title: `Delete Chapter "${ch.titleEn}"?`,
                              description: 'Removes this chapter from the subject list.',
                              confirmLabel: 'Delete Chapter',
                              onConfirm: async () => {
                                await fetchOwnerJson(
                                  `/api/owner/subjects/${encodeURIComponent(selectedSubjectForChapters)}/chapters/${encodeURIComponent(ch.slug)}`,
                                  token,
                                  { method: 'DELETE' }
                                );
                                await afterMutate('Chapter deleted');
                              },
                            })
                          }
                          className="rounded p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 4. EXAM BOARDS & SUB-EXAMS */}
          {subTab === 'exam_boards' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Exam Board Folders ({data.examBoards.length})
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    requestQuickEdit({
                      title: 'Add Exam Board Folder',
                      submitLabel: 'Add Board',
                      fields: [
                        { key: 'titleEn', label: 'Board Name (English)', placeholder: 'e.g. RAILWAY', required: true },
                        { key: 'titleHi', label: 'Board Name (Hindi)', placeholder: 'जैसे: रेलवे' },
                      ],
                      initialValues: { titleEn: '', titleHi: '' },
                      onSubmit: async (vals) => {
                        await fetchOwnerJson('/api/owner/exam-boards', token, {
                          method: 'POST',
                          body: JSON.stringify({
                            titleEn: vals.titleEn.trim(),
                            titleHi: vals.titleHi.trim() || vals.titleEn.trim(),
                          }),
                        });
                        await afterMutate('Exam Board created');
                      },
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-[#007DA8] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Board
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {data.examBoards.map((board) => (
                  <div key={board.slug} className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white">{board.titleEn}</p>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            requestQuickEdit({
                              title: `Add Sub-Exam to ${board.titleEn}`,
                              submitLabel: 'Add Sub-Exam',
                              fields: [
                                { key: 'titleEn', label: 'Exam Name', placeholder: 'e.g. RRB ALP', required: true },
                                { key: 'titleHi', label: 'Exam Name (Hindi)' },
                              ],
                              initialValues: { titleEn: '', titleHi: '' },
                              onSubmit: async (vals) => {
                                await fetchOwnerJson(
                                  `/api/owner/exam-boards/${encodeURIComponent(board.slug)}/sub-exams`,
                                  token,
                                  {
                                    method: 'POST',
                                    body: JSON.stringify({
                                      titleEn: vals.titleEn.trim(),
                                      titleHi: vals.titleHi.trim() || vals.titleEn.trim(),
                                    }),
                                  }
                                );
                                await afterMutate('Sub-Exam added');
                              },
                            })
                          }
                          className="rounded border border-slate-300 px-2 py-0.5 text-[10px] font-bold text-[#007DA8] dark:border-slate-700 dark:text-[#01E8FC] cursor-pointer"
                        >
                          + Exam
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            requestSafeDelete({
                              title: `Delete Board "${board.titleEn}"?`,
                              description: 'Removes this Exam Board and its sub-exam folders.',
                              confirmLabel: 'Delete Board',
                              onConfirm: async () => {
                                await fetchOwnerJson(`/api/owner/exam-boards/${encodeURIComponent(board.slug)}`, token, {
                                  method: 'DELETE',
                                });
                                await afterMutate('Exam Board deleted');
                              },
                            })
                          }
                          className="rounded p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {board.subExams.map((se) => (
                        <span
                          key={se.slug}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        >
                          {se.titleEn}
                          <button
                            type="button"
                            title="Delete Sub-Exam"
                            onClick={() =>
                              requestSafeDelete({
                                title: `Delete "${se.titleEn}"?`,
                                description: `Removes ${se.titleEn} from ${board.titleEn}.`,
                                confirmLabel: 'Delete',
                                onConfirm: async () => {
                                  await fetchOwnerJson(
                                    `/api/owner/exam-boards/${encodeURIComponent(board.slug)}/sub-exams/${encodeURIComponent(se.slug)}`,
                                    token,
                                    { method: 'DELETE' }
                                  );
                                  await afterMutate('Sub-Exam removed');
                                },
                              })
                            }
                            className="text-rose-500 hover:text-rose-700 cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. MOCK CATEGORIES & MOCKS */}
          {subTab === 'mocks' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Mock Categories ({data.mockCategories.length})
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    requestQuickEdit({
                      title: 'Add Mock Category Folder',
                      submitLabel: 'Add Category',
                      fields: [
                        { key: 'titleEn', label: 'Category Title (English)', required: true },
                        { key: 'titleHi', label: 'Category Title (Hindi)' },
                      ],
                      initialValues: { titleEn: '', titleHi: '' },
                      onSubmit: async (vals) => {
                        await fetchOwnerJson('/api/owner/mock-categories', token, {
                          method: 'POST',
                          body: JSON.stringify({
                            titleEn: vals.titleEn.trim(),
                            titleHi: vals.titleHi.trim() || vals.titleEn.trim(),
                          }),
                        });
                        await afterMutate('Mock Category created');
                      },
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-[#007DA8] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Category
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {data.mockCategories.map((cat) => (
                  <div key={cat.slug} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{cat.titleEn}</p>
                      <p className="truncate text-[11px] text-slate-500">{cat.slug}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        requestSafeDelete({
                          title: `Delete Category "${cat.titleEn}"?`,
                          description: 'Removes this Mock Category folder from Mock Tests & Quizzes.',
                          confirmLabel: 'Delete Category',
                          onConfirm: async () => {
                            await fetchOwnerJson(`/api/owner/mock-categories/${encodeURIComponent(cat.slug)}`, token, {
                              method: 'DELETE',
                            });
                            await afterMutate('Mock Category deleted');
                          },
                        })
                      }
                      className="rounded p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Published Mock Tests ({filteredMocks.length})
                </h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredMocks.slice(0, 80).map((mock) => (
                    <div key={mock.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">{mock.titleEn}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {mock.mockCategorySlug} · {mock.examGroupTitleEn || mock.subjectSlug} · {mock.questionCount} Qs · {mock.durationMinutes} min
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            requestQuickEdit({
                              title: 'Edit Mock Test',
                              submitLabel: 'Save Mock',
                              fields: [
                                { key: 'titleEn', label: 'Title (English)', required: true },
                                { key: 'titleHi', label: 'Title (Hindi)' },
                                { key: 'examGroupTitleEn', label: 'Exam Folder Name (e.g. RRB ALP)' },
                                { key: 'mockNumber', label: 'Mock Number', type: 'number' },
                              ],
                              initialValues: {
                                titleEn: mock.titleEn,
                                titleHi: mock.titleHi || '',
                                examGroupTitleEn: mock.examGroupTitleEn || '',
                                mockNumber: mock.mockNumber ? String(mock.mockNumber) : '',
                              },
                              onSubmit: async (vals) => {
                                await fetchOwnerJson(`/api/owner/mock-tests/${encodeURIComponent(mock.slug)}`, token, {
                                  method: 'PATCH',
                                  body: JSON.stringify({
                                    titleEn: vals.titleEn.trim(),
                                    titleHi: vals.titleHi.trim() || vals.titleEn.trim(),
                                    examGroupTitleEn: vals.examGroupTitleEn.trim() || undefined,
                                    mockNumber: vals.mockNumber ? Number(vals.mockNumber) : undefined,
                                  }),
                                });
                                await afterMutate('Mock test updated');
                              },
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <Edit3 className="h-3 w-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            requestSafeDelete({
                              title: `Delete Mock "${mock.titleEn}"?`,
                              description: 'Permanently removes this CBT Mock Test from the portal.',
                              confirmLabel: 'Delete Mock',
                              onConfirm: async () => {
                                await fetchOwnerJson(`/api/owner/mock-tests/${encodeURIComponent(mock.slug)}`, token, {
                                  method: 'DELETE',
                                });
                                await afterMutate('Mock test deleted');
                              },
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-rose-300 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 6. CLASS NOTES */}
          {subTab === 'class_notes' && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredClassNotes.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">No Class Notes found.</p>
              ) : (
                filteredClassNotes.map((cn) => (
                  <div key={cn.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">{cn.titleEn}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {cn.subjectSlug}
                        {cn.teacherName ? ` · ${cn.teacherName}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          requestQuickEdit({
                            title: 'Edit Class Note',
                            submitLabel: 'Save',
                            fields: [
                              { key: 'titleEn', label: 'Title (English)', required: true },
                              { key: 'titleHi', label: 'Title (Hindi)' },
                              { key: 'teacherCardName', label: 'Teacher / Batch Label' },
                            ],
                            initialValues: {
                              titleEn: cn.titleEn,
                              titleHi: cn.titleHi || '',
                              teacherCardName: cn.teacherName || '',
                            },
                            onSubmit: async (vals) => {
                              await fetchOwnerJson(
                                `/api/owner/subjects/${encodeURIComponent(cn.subjectSlug)}/items/${encodeURIComponent(cn.id)}`,
                                token,
                                {
                                  method: 'PATCH',
                                  body: JSON.stringify({
                                    titleEn: vals.titleEn.trim(),
                                    titleHi: vals.titleHi.trim() || vals.titleEn.trim(),
                                    teacherCardName: vals.teacherCardName.trim() || undefined,
                                  }),
                                }
                              );
                              await afterMutate('Class Note updated');
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          requestSafeDelete({
                            title: `Delete Class Note "${cn.titleEn}"?`,
                            description: 'Removes this Class Note from the subject and global Class Notes hub.',
                            confirmLabel: 'Delete Note',
                            onConfirm: async () => {
                              await fetchOwnerJson(
                                `/api/owner/subjects/${encodeURIComponent(cn.subjectSlug)}/items/${encodeURIComponent(cn.id)}`,
                                token,
                                { method: 'DELETE' }
                              );
                              await afterMutate('Class Note deleted');
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-rose-300 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
};
