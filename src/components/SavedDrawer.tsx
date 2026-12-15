import React from 'react';
import { ArrowRight, Bookmark, Trash2, X } from 'lucide-react';
import type { SavedBookmark } from '../../shared/types';
import { formatSafeDate } from '../../shared/utils';
import { isHindiLike, useApp } from '../context/AppContext';

function getBookmarkHref(item: SavedBookmark): string {
  if (item.type === 'job') return `/jobs/${item.slug}`;
  if (item.type === 'current_affair') return `/current-affairs/${item.slug}`;
  if (item.type === 'video') return `/videos/${item.slug}`;
  return `/m/${item.moduleKey || 'govt-schemes'}/${item.slug}`;
}

export const SavedDrawer: React.FC = () => {
  const { savedDrawerOpen, setSavedDrawerOpen, bookmarks, toggleBookmark, navigate, lang } = useApp();

  if (!savedDrawerOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isHindiLike(lang) ? 'सेव्ड बुकमार्क्स ड्रॉअर' : 'Saved Bookmarks Drawer'}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs"
      onClick={() => setSavedDrawerOpen(false)}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0F172A]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Bookmark className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {isHindiLike(lang) ? 'सेव्ड बुकमार्क्स' : 'Saved Reading List'}
            </h2>
            <span className="font-mono-tabular text-xs font-semibold text-slate-500 dark:text-slate-400">
              ({bookmarks.length})
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSavedDrawerOpen(false)}
            aria-label={isHindiLike(lang) ? 'बंद करें' : 'Close drawer'}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {bookmarks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
              <Bookmark className="mx-auto h-7 w-7 text-slate-400" />
              <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
                {isHindiLike(lang) ? 'अभी कुछ सेव नहीं किया गया है' : 'No saved items yet'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {isHindiLike(lang)
                  ? 'ऑफ़लाइन पढ़ने के लिए किसी भी भर्ती, समसामयिकी या वीडियो को बुकमार्क करें।'
                  : 'Bookmark any job, current affair, or video to read it offline anytime.'}
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {bookmarks.map((item) => {
                const href = getBookmarkHref(item);
                return (
                  <li
                    key={`${item.type}:${item.id}`}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition-colors hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-blue-700"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <a
                        href={href}
                        onClick={(e) => {
                          e.preventDefault();
                          setSavedDrawerOpen(false);
                          navigate(href);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                          {item.type.replace('_', ' ')} · {formatSafeDate(item.savedAt, lang)}
                        </p>
                        <p className="mt-1 text-sm font-semibold leading-snug text-slate-900 hover:text-blue-700 dark:text-slate-100 dark:hover:text-blue-400">
                          {isHindiLike(lang) ? item.titleHi || item.titleEn : item.titleEn}
                        </p>
                        {item.subtitle && (
                          <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                            {item.subtitle}
                          </p>
                        )}
                      </a>
                      <button
                        type="button"
                        onClick={() => toggleBookmark(item)}
                        aria-label={isHindiLike(lang) ? 'हटाएँ' : 'Remove bookmark'}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setSavedDrawerOpen(false);
              navigate('/saved');
            }}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#0F172A] text-xs font-semibold text-white transition-colors hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <span>{isHindiLike(lang) ? 'पूर्ण सेव्ड लाइब्रेरी खोलें' : 'Open Full Saved Library'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </aside>
    </div>
  );
};
