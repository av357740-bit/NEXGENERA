import React, { useEffect, useState } from 'react';
import { Bookmark, Briefcase, FileText, Layers, PlayCircle, Sparkles, Trash2 } from 'lucide-react';
import type { SavedBookmark } from '../../shared/types';
import { isHindiLike, useApp } from '../context/AppContext';
import { applyRouteSeo } from '../utils/seo';

export const SavedPage: React.FC = () => {
  const { bookmarks, toggleBookmark, navigate, lang } = useApp();
  const [filter, setFilter] = useState<'all' | SavedBookmark['type']>('all');

  useEffect(() => {
    applyRouteSeo({
      title: 'Saved & Offline Reading List — Bookmarks',
      description:
        'Access your saved Sarkari Jobs, Daily Current Affairs, Explainer Videos, and Free AI Hub models & topics 100% offline without login.',
      canonicalPath: '/saved',
    });
  }, []);

  const filtered = filter === 'all' ? bookmarks : bookmarks.filter((b) => b.type === filter);

  const openBookmark = (b: SavedBookmark) => {
    if (b.type === 'job') navigate(`/jobs/${b.slug}`);
    else if (b.type === 'current_affair') navigate(`/current-affairs/${b.slug}`);
    else if (b.type === 'video') navigate(`/videos/${b.slug}`);
    else if (b.type === 'ai_model') navigate('/ai-hub?tab=models');
    else if (b.type === 'ai_topic') navigate(`/ai-hub?tab=topics&q=${encodeURIComponent(b.titleEn)}`);
    else if (b.type === 'dynamic_entry' && b.moduleKey) navigate(`/m/${b.moduleKey}/${b.slug}`);
  };

  const getIcon = (type: SavedBookmark['type']) => {
    if (type === 'job') return <Briefcase className="h-4 w-4 text-blue-600" />;
    if (type === 'current_affair') return <FileText className="h-4 w-4 text-teal-600" />;
    if (type === 'video') return <PlayCircle className="h-4 w-4 text-violet-600" />;
    if (type === 'ai_model' || type === 'ai_topic') return <Sparkles className="h-4 w-4 text-cyan-600" />;
    return <Layers className="h-4 w-4 text-indigo-600" />;
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:py-8">
      <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          {isHindiLike(lang) ? 'सेव्ड व ऑफ़लाइन रीडिंग सूची' : 'Saved & Offline Reading List'}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {isHindiLike(lang)
            ? 'बिना लॉगिन के आपके ब्राउज़र में सुरक्षित — इंटरनेट बंद होने पर भी पढ़ें'
            : 'Stored directly on your device without login — available even in offline mode.'}
        </p>

        <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {[
            { id: 'all', labelEn: 'All Saved', labelHi: 'सभी सेव्ड' },
            { id: 'job', labelEn: 'Jobs', labelHi: 'नौकरियाँ' },
            { id: 'current_affair', labelEn: 'Current Affairs', labelHi: 'समसामयिकी' },
            { id: 'ai_topic', labelEn: 'AI Topics', labelHi: 'AI टॉपिक्स' },
            { id: 'ai_model', labelEn: 'AI Models', labelHi: 'AI मॉडल्स' },
            { id: 'video', labelEn: 'Videos', labelHi: 'वीडियो' },
            { id: 'dynamic_entry', labelEn: 'Modules', labelHi: 'अन्य सेवाएँ' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as typeof filter)}
              className={`h-9 rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#0F172A] text-white dark:bg-blue-600'
                  : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {isHindiLike(lang) ? tab.labelHi : tab.labelEn}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
            <Bookmark className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-700" />
            <p className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
              {isHindiLike(lang) ? 'अभी कुछ भी सेव नहीं किया गया है' : 'No saved items yet'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {isHindiLike(lang)
                ? 'किसी भी जॉब, करंट अफेयर या वीडियो पर सेव आइकन दबाएँ।'
                : 'Tap the bookmark icon on any Job, Current Affair, or Explainer Video to keep it offline.'}
            </p>
            <button
              type="button"
              onClick={() => navigate('/jobs')}
              className="mt-5 rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              {isHindiLike(lang) ? 'नौकरियाँ देखें' : 'Explore Jobs'}
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {filtered.map((item) => (
              <div key={`${item.type}:${item.id}`} className="flex items-center justify-between gap-4 p-4">
                <button
                  type="button"
                  onClick={() => openBookmark(item)}
                  className="flex min-w-0 flex-1 items-start gap-3 text-left"
                >
                  <span className="mt-1 shrink-0">{getIcon(item.type)}</span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900 hover:text-blue-700 dark:text-slate-100 dark:hover:text-blue-400">
                      {isHindiLike(lang) ? item.titleHi : item.titleEn}
                    </p>
                    {item.subtitle && (
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{item.subtitle}</p>
                    )}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => toggleBookmark(item)}
                  aria-label={`Remove ${item.titleEn}`}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
