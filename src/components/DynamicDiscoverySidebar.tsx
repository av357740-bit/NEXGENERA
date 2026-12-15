import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, BookOpen, Briefcase, ClipboardCheck, Flame, Layers, RefreshCw } from 'lucide-react';
import { isHindiLike, useApp } from '../context/AppContext';
import { fetchPublicJson } from '../lib/api';

interface DiscoveryResponse {
  jobs?: Array<{ id?: string; slug: string; titleEn: string; titleHi?: string; type: string; sector?: string; lastDate?: string }>;
  currentAffairs?: Array<{ id?: string; slug: string; headlineEn: string; headlineHi?: string; date: string; category: string }>;
  mockTests?: Array<{ id?: string; slug: string; titleEn: string; titleHi?: string; questionCount: number; durationMinutes: number; examGroupTitleEn?: string }>;
  classNotes?: Array<{ id?: string; slug: string; subjectSlug: string; titleEn: string; titleHi?: string; teacherName?: string }>;
  otherSubjects?: Array<{ slug: string; nameEn: string; nameHi: string }>;
  subjects?: Array<{ slug: string; nameEn: string; nameHi: string }>;
}

export const DynamicDiscoverySidebar: React.FC<{
  excludeSubject?: string;
}> = ({ excludeSubject }) => {
  const { lang, navigate } = useApp();
  const isHi = isHindiLike(lang);
  const [data, setData] = useState<DiscoveryResponse | null>(null);
  const [seed, setSeed] = useState<number>(() => Math.floor(Date.now() / 1000) % 997);

  useEffect(() => {
    const controller = new AbortController();
    const qs = new URLSearchParams();
    if (excludeSubject) qs.set('excludeSubject', excludeSubject);
    qs.set('seed', String(seed));
    fetchPublicJson<DiscoveryResponse>(`/api/public/discovery-highlights?${qs.toString()}`, controller.signal)
      .then((res) => {
        if (res) setData(res);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [excludeSubject, seed]);

  const jobs = data?.jobs || [];
  const currentAffairs = data?.currentAffairs || [];
  const mockTests = data?.mockTests || [];
  const classNotes = data?.classNotes || [];
  const subjects = data?.otherSubjects || data?.subjects || [];

  const hasContent = useMemo(() => {
    return (
      jobs.length > 0 ||
      currentAffairs.length > 0 ||
      mockTests.length > 0 ||
      classNotes.length > 0 ||
      subjects.length > 0
    );
  }, [jobs.length, currentAffairs.length, mockTests.length, classNotes.length, subjects.length]);

  if (!hasContent || !data) {
    return (
      <aside
        aria-label="Portal Discovery Highlights"
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0F172A]"
      >
        <div className="h-4 w-36 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="space-y-2.5">
          <div className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
          <div className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
          <div className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
        </div>
      </aside>
    );
  }

  return (
    <aside
      data-testid="dynamic-discovery-sidebar"
      aria-label="Portal Discovery Highlights"
      className="space-y-4"
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#0F172A]">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
          <div className="flex items-center gap-1.5">
            <Flame className="h-4 w-4 text-amber-500" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {isHi ? 'ताज़ा Explore करें' : 'Fresh Across Portal'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setSeed((s) => s + 13)}
            title={isHi ? 'नए सुझाव दिखाएं' : 'Shuffle suggestions'}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-[#007DA8] dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            {isHi ? 'Refresh' : 'Shuffle'}
          </button>
        </div>

        {/* Latest Jobs */}
        {jobs.length > 0 && (
          <div className="mt-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#007DA8] dark:text-[#01E8FC]">
              <Briefcase className="h-3.5 w-3.5" />
              Latest Jobs
            </p>
            <ul className="mt-2 space-y-2">
              {jobs.slice(0, 3).map((job) => (
                <li key={job.id || job.slug}>
                  <button
                    type="button"
                    onClick={() => navigate(`/jobs/${job.slug}`)}
                    className="group flex w-full items-start justify-between gap-2 rounded-lg border border-slate-100 px-2.5 py-2 text-left transition-colors hover:border-[#007DA8]/40 hover:bg-slate-50 dark:border-slate-800/80 dark:hover:bg-slate-800/60 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-xs font-semibold text-slate-800 group-hover:text-[#007DA8] dark:text-slate-100 dark:group-hover:text-[#01E8FC]">
                        {isHi ? job.titleHi || job.titleEn : job.titleEn}
                      </p>
                      {job.lastDate && (
                        <p className="mt-0.5 font-mono-tabular text-[10.5px] text-slate-500 dark:text-slate-400">
                          Last Date: {job.lastDate}
                        </p>
                      )}
                    </div>
                    <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-[#007DA8]" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Current Affairs */}
        {currentAffairs.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              <BookOpen className="h-3.5 w-3.5" />
              Current Affairs
            </p>
            <ul className="mt-2 space-y-2">
              {currentAffairs.slice(0, 3).map((ca) => (
                <li key={ca.id || ca.slug}>
                  <button
                    type="button"
                    onClick={() => navigate(`/current-affairs/${ca.slug}`)}
                    className="group block w-full rounded-lg border border-slate-100 px-2.5 py-2 text-left transition-colors hover:border-emerald-500/40 hover:bg-slate-50 dark:border-slate-800/80 dark:hover:bg-slate-800/60 cursor-pointer"
                  >
                    <p className="line-clamp-2 text-xs font-semibold text-slate-800 group-hover:text-emerald-700 dark:text-slate-100 dark:group-hover:text-emerald-300">
                      {isHi ? ca.headlineHi || ca.headlineEn : ca.headlineEn}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">
                      {ca.category} · <span className="font-mono-tabular">{ca.date}</span>
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Mock Tests */}
        {mockTests.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
              <ClipboardCheck className="h-3.5 w-3.5" />
              Popular Mock Tests
            </p>
            <ul className="mt-2 space-y-2">
              {mockTests.slice(0, 3).map((m) => (
                <li key={m.id || m.slug}>
                  <button
                    type="button"
                    onClick={() => navigate(`/exam-prep?view=mock_test&mock=${encodeURIComponent(m.slug)}`)}
                    className="group block w-full rounded-lg border border-slate-100 px-2.5 py-2 text-left transition-colors hover:border-indigo-500/40 hover:bg-slate-50 dark:border-slate-800/80 dark:hover:bg-slate-800/60 cursor-pointer"
                  >
                    <p className="line-clamp-2 text-xs font-semibold text-slate-800 group-hover:text-indigo-700 dark:text-slate-100 dark:group-hover:text-indigo-300">
                      {isHi ? m.titleHi || m.titleEn : m.titleEn}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-[10.5px] text-slate-500 dark:text-slate-400">
                      {m.questionCount} Qs · {m.durationMinutes} min
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Other Subjects Quick Jump */}
        {subjects.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              <Layers className="h-3.5 w-3.5" />
              {isHi ? 'अन्य Subjects' : 'Explore Subjects'}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {subjects.slice(0, 6).map((sub) => (
                <button
                  key={sub.slug}
                  type="button"
                  onClick={() => navigate(`/exam-prep?subject=${encodeURIComponent(sub.slug)}`)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 cursor-pointer"
                >
                  {sub.nameEn}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
