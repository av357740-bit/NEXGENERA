import React from 'react';
import { X } from 'lucide-react';
import { CHANGELOG_ENTRIES } from '../../shared/version';
import { isHindiLike, useApp } from '../context/AppContext';

export const ChangelogModal: React.FC = () => {
  const { changelogOpen, setChangelogOpen, lang } = useApp();
  if (!changelogOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isHindiLike(lang) ? 'अपडेट्स इतिहास' : 'Portal Updates Log'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      onClick={() => setChangelogOpen(false)}
    >
      <div
        className="max-h-[82vh] w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {isHindiLike(lang) ? 'पोर्टल अपडेट्स व बदलाव लॉग' : 'Portal Updates & Changelog'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isHindiLike(lang) ? 'प्रत्येक प्रमुख सुधार का पारदर्शी विवरण' : 'Release history in Hindi & English'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setChangelogOpen(false)}
            aria-label="Close updates log"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65vh] space-y-6 overflow-y-auto p-6">
          {CHANGELOG_ENTRIES.map((entry) => (
            <div key={entry.version} className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                <span className="font-mono-tabular text-sm font-semibold text-blue-700 dark:text-blue-400">
                  v{entry.version}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">{entry.date}</span>
              </div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {isHindiLike(lang) ? entry.titleHi : entry.titleEn}
              </h3>
              <ul className="space-y-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {(isHindiLike(lang) ? entry.highlightsHi : entry.highlightsEn).map((line, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-blue-600 dark:text-blue-400">•</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
