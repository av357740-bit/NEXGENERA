import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  ClipboardCheck,
  Edit3,
  FolderOpen,
  Play,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  CurrentAffairMockTest,
  ExamBoardFolder,
  MockCategoryFolder,
} from '../../shared/types';
import {
  classifyMockTestCategorySlug,
  formatNumberedMockLabel,
  inferMockBoardAndExam,
  sortMocksSmartly,
  type MockSortMode,
} from '../../shared/v26Rules';
import { isHindiLike, useApp } from '../context/AppContext';
import { useOwnerLiveEdit } from '../context/OwnerLiveEditContext';
import { fetchPublicJson } from '../lib/api';
import {
  CaMockTestRunner,
  loadMockAttempts,
  type MockAttemptRecord,
  type MockTestSummaryItem,
} from './CaMockTestRunner';
import { DynamicDiscoverySidebar } from './DynamicDiscoverySidebar';
import { MicroDateCaption } from './MicroDateCaption';

interface HierarchyResponse {
  examBoardFolders: ExamBoardFolder[];
  mockCategoryFolders: MockCategoryFolder[];
}

export const MockTestsFolderHub: React.FC<{
  mode?: 'mock_test' | 'quiz';
}> = ({ mode = 'mock_test' }) => {
  const { lang, searchParams, showToast } = useApp();
  const isHi = isHindiLike(lang);
  const { liveEditMode, refreshNonce, ownerRequest, requestSafeDelete, requestQuickEdit } = useOwnerLiveEdit();

  const [categories, setCategories] = useState<MockCategoryFolder[]>([]);
  const [boards, setBoards] = useState<ExamBoardFolder[]>([]);
  const [mocks, setMocks] = useState<MockTestSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string | null>(null);
  const [selectedBoardSlug, setSelectedBoardSlug] = useState<string | null>(null);
  const [selectedExamSlug, setSelectedExamSlug] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [activeFullMock, setActiveFullMock] = useState<CurrentAffairMockTest | null>(null);
  const [loadingMockSlug, setLoadingMockSlug] = useState<string | null>(null);
  const [attemptHistory, setAttemptHistory] = useState<Record<string, MockAttemptRecord>>(() => loadMockAttempts());
  const [sortMode, setSortMode] = useState<MockSortMode>('smart');

  useEffect(() => {
    const syncAttempts = () => setAttemptHistory(loadMockAttempts());
    window.addEventListener('nexgen:mock-attempted', syncAttempts);
    window.addEventListener('storage', syncAttempts);
    return () => {
      window.removeEventListener('nexgen:mock-attempted', syncAttempts);
      window.removeEventListener('storage', syncAttempts);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    Promise.all([
      fetchPublicJson<HierarchyResponse>('/api/public/exam-prep/hierarchy', controller.signal),
      fetchPublicJson<{ items?: MockTestSummaryItem[]; mockTests?: MockTestSummaryItem[] }>(
        '/api/public/current-affairs/mock-tests?subject=all',
        controller.signal
      ),
    ])
      .then(([hierRes, mockRes]) => {
        if (hierRes?.mockCategoryFolders) setCategories(hierRes.mockCategoryFolders);
        if (hierRes?.examBoardFolders) setBoards(hierRes.examBoardFolders);
        const list = mockRes?.items || mockRes?.mockTests || [];
        setMocks(list);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [refreshNonce]);

  // Support deep link ?mock=<slug>
  useEffect(() => {
    const deepSlug = searchParams.get('mock');
    if (!deepSlug) return;
    openMockTest(deepSlug);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const openMockTest = async (slug: string) => {
    setLoadingMockSlug(slug);
    try {
      const res = await fetchPublicJson<{ mockTest: CurrentAffairMockTest }>(
        `/api/public/current-affairs/mock-tests/${encodeURIComponent(slug)}`
      );
      if (res?.mockTest) {
        setActiveFullMock(res.mockTest);
      }
    } catch {
      showToast(isHi ? 'Mock Test लोड नहीं हो सका।' : 'Could not load mock test.', 'error');
    } finally {
      setLoadingMockSlug(null);
    }
  };

  // Enrich mocks with guaranteed category + board + exam slugs
  const enrichedMocks = useMemo(() => {
    return mocks.map((m) => {
      const catSlug = m.mockCategorySlug || classifyMockTestCategorySlug(m);
      const inferred = inferMockBoardAndExam(m, boards);
      return {
        ...m,
        resolvedCategorySlug: catSlug,
        resolvedBoardSlug: m.examBoardSlug || inferred.boardSlug,
        resolvedExamSlug: m.examGroupSlug || inferred.examSlug,
        resolvedExamTitleEn: m.examGroupTitleEn || inferred.examTitleEn,
      };
    });
  }, [mocks, boards]);

  const activeCategory = useMemo(
    () => categories.find((c) => c.slug === selectedCategorySlug) || null,
    [categories, selectedCategorySlug]
  );

  const activeBoard = useMemo(
    () => boards.find((b) => b.slug === selectedBoardSlug) || null,
    [boards, selectedBoardSlug]
  );

  // Count mocks per category
  const countByCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    enrichedMocks.forEach((m) => {
      counts[m.resolvedCategorySlug] = (counts[m.resolvedCategorySlug] || 0) + 1;
    });
    return counts;
  }, [enrichedMocks]);

  // Mocks inside selected category
  const categoryMocks = useMemo(() => {
    if (!selectedCategorySlug) return enrichedMocks;
    return enrichedMocks.filter((m) => m.resolvedCategorySlug === selectedCategorySlug);
  }, [enrichedMocks, selectedCategorySlug]);

  // Count mocks per board inside selected category
  const countByBoard = useMemo(() => {
    const counts: Record<string, number> = {};
    categoryMocks.forEach((m) => {
      counts[m.resolvedBoardSlug] = (counts[m.resolvedBoardSlug] || 0) + 1;
    });
    return counts;
  }, [categoryMocks]);

  // Sub-exams inside selected board (union of canonical subExams + any dynamic mock exam groups)
  const subExamsInBoard = useMemo(() => {
    if (!selectedBoardSlug) return [];
    const boardMocks = categoryMocks.filter((m) => m.resolvedBoardSlug === selectedBoardSlug);
    const map = new Map<string, { slug: string; titleEn: string; titleHi: string; count: number }>();

    if (activeBoard) {
      activeBoard.subExams.forEach((se) => {
        map.set(se.slug, { slug: se.slug, titleEn: se.titleEn, titleHi: se.titleHi, count: 0 });
      });
    }
    boardMocks.forEach((m) => {
      const existing = map.get(m.resolvedExamSlug);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(m.resolvedExamSlug, {
          slug: m.resolvedExamSlug,
          titleEn: m.resolvedExamTitleEn,
          titleHi: m.examGroupTitleHi || m.resolvedExamTitleEn,
          count: 1,
        });
      }
    });
    return Array.from(map.values());
  }, [activeBoard, categoryMocks, selectedBoardSlug]);

  // Smart-sorted mocks inside selected sub-exam (New unattempted at TOP -> Submitted move to 1..N series below)
  const mocksInExamGrouped = useMemo(() => {
    if (!selectedBoardSlug || !selectedExamSlug) {
      return { sorted: [] as typeof categoryMocks, unattempted: [] as typeof categoryMocks, attempted: [] as typeof categoryMocks };
    }
    const matching = categoryMocks.filter(
      (m) => m.resolvedBoardSlug === selectedBoardSlug && m.resolvedExamSlug === selectedExamSlug
    );
    return sortMocksSmartly(matching, attemptHistory, sortMode);
  }, [categoryMocks, selectedBoardSlug, selectedExamSlug, attemptHistory, sortMode]);

  const mocksInExam = mocksInExamGrouped.sorted;

  // Direct search results across all mocks when searchQuery is non-empty (Smart sorted too!)
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const matched = enrichedMocks.filter((m) =>
      `${m.titleEn} ${m.titleHi} ${m.examTag} ${m.resolvedExamTitleEn} ${m.resolvedBoardSlug}`.toLowerCase().includes(q)
    );
    return sortMocksSmartly(matched, attemptHistory, sortMode).sorted;
  }, [enrichedMocks, searchQuery, attemptHistory, sortMode]);

  // Owner Live Edit handlers
  const handleAddCategory = () => {
    requestQuickEdit({
      title: 'Add New Mock Category Folder',
      fields: [
        { key: 'titleEn', label: 'Category Title (English)', required: true, placeholder: 'e.g. PYQ Sectional Mocks' },
        { key: 'titleHi', label: 'Category Title (Hindi / Mix)' },
        { key: 'descriptionEn', label: 'Short Description', multiline: true },
      ],
      initialValues: { titleEn: '', titleHi: '', descriptionEn: '' },
      onSubmit: async (vals) => {
        await ownerRequest('/api/owner/mock-categories', {
          method: 'POST',
          body: JSON.stringify(vals),
        });
        showToast('Category folder added.', 'success');
      },
    });
  };

  const handleRenameCategory = (cat: MockCategoryFolder) => {
    requestQuickEdit({
      title: 'Rename Category Folder',
      fields: [
        { key: 'titleEn', label: 'Title (English)', required: true },
        { key: 'titleHi', label: 'Title (Hindi / Mix)' },
        { key: 'descriptionEn', label: 'Description', multiline: true },
      ],
      initialValues: {
        titleEn: cat.titleEn,
        titleHi: cat.titleHi,
        descriptionEn: cat.descriptionEn,
      },
      onSubmit: async (vals) => {
        await ownerRequest('/api/owner/mock-categories', {
          method: 'POST',
          body: JSON.stringify({ slug: cat.slug, ...vals }),
        });
        showToast('Category updated.', 'success');
      },
    });
  };

  const handleDeleteCategory = (cat: MockCategoryFolder) => {
    requestSafeDelete({
      title: `Delete "${cat.titleEn}"?`,
      description: 'Only custom category folders can be deleted. Built-in 5 core categories remain protected.',
      onConfirm: async () => {
        await ownerRequest(`/api/owner/mock-categories/${encodeURIComponent(cat.slug)}`, { method: 'DELETE' });
        if (selectedCategorySlug === cat.slug) setSelectedCategorySlug(null);
        showToast('Category folder deleted.', 'success');
      },
    });
  };

  const handleAddSubExam = (board: ExamBoardFolder) => {
    requestQuickEdit({
      title: `Add Exam Folder inside ${board.shortCode || board.titleEn}`,
      fields: [
        { key: 'titleEn', label: 'Exam Name (English)', required: true, placeholder: 'e.g. RRB RPF Constable' },
        { key: 'titleHi', label: 'Exam Name (Hindi / Mix)' },
      ],
      initialValues: { titleEn: '', titleHi: '' },
      onSubmit: async (vals) => {
        await ownerRequest(`/api/owner/exam-boards/${encodeURIComponent(board.slug)}/sub-exams`, {
          method: 'POST',
          body: JSON.stringify(vals),
        });
        showToast('Exam folder created.', 'success');
      },
    });
  };

  const handleRenameMock = (m: MockTestSummaryItem) => {
    requestQuickEdit({
      title: 'Edit Mock Test Name & Folder',
      subtitle: m.slug,
      fields: [
        { key: 'titleEn', label: 'Title (English)', required: true },
        { key: 'titleHi', label: 'Title (Hindi / Mix)' },
        { key: 'mockNumber', label: 'Mock Number (1, 2, 3...)', type: 'number' },
        { key: 'durationMinutes', label: 'Duration (Minutes)', type: 'number' },
      ],
      initialValues: {
        titleEn: m.titleEn,
        titleHi: m.titleHi || '',
        mockNumber: m.mockNumber ? String(m.mockNumber) : '',
        durationMinutes: String(m.durationMinutes),
      },
      onSubmit: async (vals) => {
        await ownerRequest(`/api/owner/mock-tests/${encodeURIComponent(m.slug)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            titleEn: vals.titleEn,
            titleHi: vals.titleHi,
            mockNumber: vals.mockNumber ? Number(vals.mockNumber) : undefined,
            durationMinutes: vals.durationMinutes ? Number(vals.durationMinutes) : undefined,
          }),
        });
        showToast('Mock Test updated.', 'success');
      },
    });
  };

  const handleDeleteMock = (m: MockTestSummaryItem) => {
    requestSafeDelete({
      title: 'Delete Mock Test?',
      description: `Are you sure you want to delete "${m.titleEn}"?`,
      confirmLabel: 'Delete Mock Test',
      onConfirm: async () => {
        await ownerRequest(`/api/owner/mock-tests/${encodeURIComponent(m.slug)}`, { method: 'DELETE' });
        showToast('Mock Test deleted.', 'success');
      },
    });
  };

  if (activeFullMock) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        <CaMockTestRunner
          inlineMockTest={activeFullMock}
          initialRunMode={mode === 'quiz' ? 'quiz' : 'mock'}
          onCloseInline={() => {
            setAttemptHistory(loadMockAttempts());
            setActiveFullMock(null);
          }}
        />
      </div>
    );
  }

  const hubHeading =
    mode === 'quiz'
      ? isHi
        ? 'Quizzes Folder Hub'
        : 'Quizzes Folder Hub'
      : isHi
        ? 'Mock Tests Folder Hub'
        : 'Mock Tests Folder Hub';

  return (
    <section data-testid={`mock-folder-hub-${mode}`} className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Header + Search */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#007DA8] dark:text-[#01E8FC]">
            <ClipboardCheck className="h-4 w-4" />
            <span>{mode === 'quiz' ? 'Instant-Feedback Practice Quizzes' : 'TCS iON CBT Mock Test Folders'}</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {hubHeading}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {mode === 'quiz'
              ? isHi
                ? 'Category चुनें → Board Folder (Railway, SSC, BPSC, UPSC...) → Exam Folder → बिना टाइमर Instant Green/Red Quiz अभ्यास।'
                : 'Pick a Category → Exam Board Folder → Exam Folder → Untimed Instant-Feedback Practice Quizzes.'
              : isHi
                ? 'Category चुनें → Board Folder (Railway, SSC, BPSC, UPSC...) → Exam Folder → क्रमबद्ध Mock Test - 01, 02, 03।'
                : 'Pick a Category → Exam Board Folder (Railway, SSC, BPSC, UPSC...) → Exam Folder → Sequentially numbered Mock Tests.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                mode === 'quiz'
                  ? isHi
                    ? 'Quiz खोजें (RRB ALP, SSC)...'
                    : 'Search Quizzes...'
                  : isHi
                    ? 'Mock Test खोजें (RRB ALP, SSC)...'
                    : 'Search Mock Tests...'
              }
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-[#007DA8] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
          {liveEditMode && !selectedCategorySlug && (
            <button
              type="button"
              onClick={handleAddCategory}
              className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Category
            </button>
          )}
        </div>
      </div>

      {/* Breadcrumb Address Bar */}
      <nav
        aria-label="Mock Folder Breadcrumb"
        data-testid="mock-folder-breadcrumb"
        className="mb-5 flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-[#0F172A] dark:text-slate-300"
      >
        <button
          type="button"
          onClick={() => {
            setSelectedCategorySlug(null);
            setSelectedBoardSlug(null);
            setSelectedExamSlug(null);
          }}
          className="hover:text-[#007DA8] dark:hover:text-[#01E8FC] cursor-pointer"
        >
          {mode === 'quiz' ? 'All Quiz Categories' : 'All Mock Categories'}
        </button>
        {activeCategory && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <button
              type="button"
              onClick={() => {
                setSelectedBoardSlug(null);
                setSelectedExamSlug(null);
              }}
              className="hover:text-[#007DA8] dark:hover:text-[#01E8FC] cursor-pointer"
            >
              {isHi ? activeCategory.titleHi || activeCategory.titleEn : activeCategory.titleEn}
            </button>
          </>
        )}
        {activeBoard && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <button
              type="button"
              onClick={() => setSelectedExamSlug(null)}
              className="hover:text-[#007DA8] dark:hover:text-[#01E8FC] cursor-pointer"
            >
              {activeBoard.shortCode || activeBoard.titleEn}
            </button>
          </>
        )}
        {selectedExamSlug && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-bold text-[#007DA8] dark:text-[#01E8FC]">
              {subExamsInBoard.find((s) => s.slug === selectedExamSlug)?.titleEn || selectedExamSlug}
            </span>
          </>
        )}
      </nav>

      {/* Main Layout: 70% Folders + 30% Dynamic Discovery Sidebar */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {loading ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                />
              ))}
            </div>
          ) : searchQuery.trim() ? (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-slate-500">
                {searchResults.length} matching {mode === 'quiz' ? 'quizzes' : 'mock tests'}
              </p>
              {searchResults.map((m, idx) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0F172A]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-900 dark:text-white">
                      {formatNumberedMockLabel(m.resolvedExamTitleEn, m.mockNumber ?? idx + 1)}
                    </p>
                    <p className="mt-1 font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                      {m.questionCount} Qs · {m.durationMinutes} min · -{m.defaultNegativeMarking}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={loadingMockSlug === m.slug}
                    onClick={() => openMockTest(m.slug)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#007DA8] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#006589] cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {loadingMockSlug === m.slug ? 'Loading...' : mode === 'quiz' ? 'Start Quiz' : 'Start CBT'}
                  </button>
                </div>
              ))}
            </div>
          ) : !selectedCategorySlug ? (
            /* LEVEL 1: 5 Core + Custom Category Folder Cards */
            <div className="grid gap-3.5 sm:grid-cols-2">
              {categories.map((cat) => {
                const count = countByCategory[cat.slug] || 0;
                return (
                  <div
                    key={cat.slug}
                    data-testid={`mock-category-card-${cat.slug}`}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:border-[#007DA8] hover:shadow-md dark:border-slate-800 dark:bg-[#0F172A]"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedCategorySlug(cat.slug)}
                      className="text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <FolderOpen className="h-5 w-5 text-[#007DA8] dark:text-[#01E8FC]" />
                        <span className="font-mono-tabular text-xs font-bold text-slate-500 dark:text-slate-400">
                          {count} {count === 1 ? 'Test' : 'Tests'}
                        </span>
                      </div>
                      <h2 className="mt-3 font-display text-lg font-bold text-slate-900 group-hover:text-[#007DA8] dark:text-white dark:group-hover:text-[#01E8FC]">
                        {isHi ? cat.titleHi || cat.titleEn : cat.titleEn}
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {isHi ? cat.descriptionHi || cat.descriptionEn : cat.descriptionEn}
                      </p>
                    </button>

                    {liveEditMode && (
                      <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => handleRenameCategory(cat)}
                          className="inline-flex items-center gap-1 rounded-md border border-amber-400/70 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-900 cursor-pointer"
                        >
                          <Edit3 className="h-3 w-3" /> Rename
                        </button>
                        {!cat.isSystem && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat)}
                            className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" /> Delete
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : !selectedBoardSlug ? (
            /* LEVEL 2: Large Clear-Typography Board Folder Cards (RAILWAY, SSC, BPSC, UPSC, POLICE...) */
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
              {boards.map((board) => {
                const count = countByBoard[board.slug] || 0;
                return (
                  <button
                    key={board.slug}
                    type="button"
                    data-testid={`mock-board-folder-${board.slug}`}
                    onClick={() => setSelectedBoardSlug(board.slug)}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left transition-all hover:border-[#007DA8] hover:shadow-md dark:border-slate-800 dark:bg-[#0F172A] cursor-pointer"
                  >
                    <span className="font-display text-xl font-extrabold tracking-tight text-slate-900 group-hover:text-[#007DA8] dark:text-white dark:group-hover:text-[#01E8FC]">
                      {board.shortCode || board.titleEn}
                    </span>
                    <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {isHi ? board.titleHi || board.titleEn : board.titleEn}
                    </span>
                    <span className="mt-3 font-mono-tabular text-xs font-bold text-[#007DA8] dark:text-[#01E8FC]">
                      {board.subExams.length} Exams · {count} Tests
                    </span>
                  </button>
                );
              })}
            </div>
          ) : !selectedExamSlug ? (
            /* LEVEL 3: Specific Exam Folders inside Board (RRB ALP, RRB Group D, SSC CGL...) */
            <div className="space-y-3">
              {liveEditMode && activeBoard && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleAddSubExam(activeBoard)}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Exam Folder in {activeBoard.shortCode || activeBoard.titleEn}
                  </button>
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {subExamsInBoard.map((se) => (
                  <button
                    key={se.slug}
                    type="button"
                    data-testid={`mock-exam-folder-${se.slug}`}
                    onClick={() => setSelectedExamSlug(se.slug)}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-[#007DA8] dark:border-slate-800 dark:bg-[#0F172A] cursor-pointer"
                  >
                    <div>
                      <p className="font-display text-base font-bold text-slate-900 group-hover:text-[#007DA8] dark:text-white dark:group-hover:text-[#01E8FC]">
                        {se.titleEn}
                      </p>
                      <p className="mt-0.5 font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                        {se.count} {se.count === 1 ? 'Mock Test' : 'Mock Tests'}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-[#007DA8]" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* LEVEL 4: Smart-Sorted Mock Test Cards (New Unattempted TOP -> Attempted Series 1..N BELOW) */
            <div className="space-y-3">
              {/* Manual 3-Way Sort Toggle Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-[#0F172A]">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {isHi ? 'नए मॉक टेस्ट ऊपर, हल करने के बाद 1→N क्रम में' : 'New unattempted on top · completed in 1→N series'}
                </span>
                <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Mock sort mode">
                  {(
                    [
                      { id: 'smart', label: 'Smart: New Top', testId: 'mock-sort-smart' },
                      { id: 'newest', label: 'Newest First', testId: 'mock-sort-newest' },
                      { id: 'series', label: 'Series 1→N', testId: 'mock-sort-series' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={opt.testId}
                      onClick={() => setSortMode(opt.id)}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                        sortMode === opt.id
                          ? 'bg-[#007DA8] text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {mocksInExam.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#0F172A]">
                  <ClipboardCheck className="mx-auto h-8 w-8 text-slate-400" />
                  <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {isHi
                      ? 'इस Exam Folder में अभी कोई Mock Test अपलोड नहीं हुआ है।'
                      : 'No Mock Tests uploaded in this Exam Folder yet.'}
                  </p>
                </div>
              ) : (
                (() => {
                  const renderRow = (m: (typeof mocksInExam)[number], idx: number) => {
                    const seqNum = m.mockNumber ?? idx + 1;
                    const numberedTitle = formatNumberedMockLabel(m.resolvedExamTitleEn, seqNum);
                    const attempt = attemptHistory[m.slug];
                    return (
                      <div
                        key={m.id}
                        data-testid={`numbered-mock-card-${seqNum}`}
                        className={`flex flex-col justify-between gap-3 rounded-xl border bg-white p-4 transition-colors hover:border-[#007DA8]/60 dark:bg-[#0F172A] sm:flex-row sm:items-center ${
                          attempt
                            ? 'border-emerald-300/80 dark:border-emerald-800/70'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-tabular text-sm font-extrabold text-[#007DA8] dark:text-[#01E8FC]">
                              {String(seqNum).padStart(2, '0')}.
                            </span>
                            <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white sm:text-base">
                              {numberedTitle}
                            </h3>
                            {attempt ? (
                              <span className="font-mono-tabular rounded bg-emerald-100 px-1.5 py-0.5 text-[10.5px] font-extrabold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                                Done · {attempt.netScore}/{attempt.maxMarks} ({attempt.accuracyPct}%)
                              </span>
                            ) : (
                              <span className="rounded bg-cyan-100 px-1.5 py-0.5 text-[10.5px] font-extrabold text-[#007DA8] dark:bg-cyan-950/70 dark:text-[#01E8FC]">
                                {isHi ? 'New' : 'New'}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 pl-7 font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                            {m.questionCount} Qs · {m.durationMinutes} min · +{m.marksPerQuestion || 1}/-{m.defaultNegativeMarking}
                            {m.paperMode
                              ? ` · ${m.paperMode === 'section_wise' ? 'Section-Wise CBT' : 'Mixed Paper'}`
                              : ''}
                            {m.pyqSourceYears ? ` · ${m.pyqSourceYears}` : ''}
                          </p>
                          <div className="pl-7">
                            <MicroDateCaption date={m.updatedAt} lang={lang} />
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 pl-7 sm:pl-0">
                          <button
                            type="button"
                            disabled={loadingMockSlug === m.slug}
                            onClick={() => openMockTest(m.slug)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#007DA8] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#006589] cursor-pointer"
                          >
                            <Play className="h-3.5 w-3.5" />
                            {loadingMockSlug === m.slug
                              ? 'Loading...'
                              : attempt
                                ? 'Re-Attempt'
                                : mode === 'quiz'
                                  ? 'Start Quiz'
                                  : 'Start Test'}
                          </button>
                          {liveEditMode && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleRenameMock(m)}
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-400/70 bg-amber-50 px-2.5 py-2 text-xs font-bold text-amber-900 cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMock(m)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-2 text-xs font-bold text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  };

                  if (
                    sortMode === 'smart' &&
                    mocksInExamGrouped.unattempted.length > 0 &&
                    mocksInExamGrouped.attempted.length > 0
                  ) {
                    return (
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#007DA8] dark:text-[#01E8FC]">
                            {isHi
                              ? `नए / अन-अटेम्प्टेड मॉक टेस्ट (${mocksInExamGrouped.unattempted.length})`
                              : `New & Unattempted (${mocksInExamGrouped.unattempted.length})`}
                          </p>
                          {mocksInExamGrouped.unattempted.map((m, idx) => renderRow(m, idx))}
                        </div>
                        <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                          <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                            {isHi
                              ? `पूर्ण मॉक टेस्ट सीरीज़ · 1 → N (${mocksInExamGrouped.attempted.length})`
                              : `Completed Series · 1 → N (${mocksInExamGrouped.attempted.length})`}
                          </p>
                          {mocksInExamGrouped.attempted.map((m, idx) => renderRow(m, idx))}
                        </div>
                      </div>
                    );
                  }

                  return <div className="space-y-2.5">{mocksInExam.map((m, idx) => renderRow(m, idx))}</div>;
                })()
              )}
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
