import React from 'react';
import { Keyboard, X } from 'lucide-react';

import type { Language } from '../context/AppContext';
import { isHindiLike } from '../context/AppContext';

interface KeyboardShortcutsGuideProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
}

const GROUPS: Array<{ titleEn: string; titleHi: string; items: Array<{ keys: string; en: string; hi: string }> }> = [
  {
    titleEn: 'Navigation',
    titleHi: 'नेविगेशन',
    items: [
      { keys: 'g then d', en: 'Dashboard', hi: 'डैशबोर्ड' },
      { keys: 'g then j', en: 'Jobs', hi: 'नौकरियाँ' },
      { keys: 'g then s', en: 'Subjects', hi: 'सब्जेक्ट्स' },
      { keys: 'g then v', en: 'Videos', hi: 'वीडियो' },
      { keys: 'g then m', en: 'Modules', hi: 'मॉड्यूल्स' },
      { keys: 'g then b', en: 'Saved bookmarks', hi: 'सेव्ड बुकमार्क्स' },
      { keys: 'Alt + ← / →', en: 'Previous / Next page', hi: 'पिछला / अगला पेज' },
    ],
  },
  {
    titleEn: 'Search & Discovery',
    titleHi: 'खोज',
    items: [
      { keys: '/ or Ctrl+K', en: 'Open advanced search', hi: 'एडवांस सर्च खोलें' },
      { keys: 'Esc', en: 'Close any modal or drawer', hi: 'कोई भी मॉडल बंद करें' },
      { keys: '↑ / ↓', en: 'Move through search results', hi: 'सर्च में ऊपर-नीचे' },
      { keys: 'Tab', en: 'Autocomplete top suggestion', hi: 'सुझाव ऑटो-फिल करें' },
      { keys: 'Enter', en: 'Open selected item', hi: 'चुना हुआ खोलें' },
    ],
  },
  {
    titleEn: 'Reading & Controls',
    titleHi: 'पढ़ना व सेटिंग्स',
    items: [
      { keys: 'l', en: 'Switch Mix / Hindi / English', hi: 'भाषा बदलें (Mix / हिंदी / EN)' },
      { keys: 't', en: 'Switch light / dark / system theme', hi: 'थीम बदलें' },
      { keys: 's', en: 'Save current page', hi: 'पेज सेव करें' },
      { keys: 'j / k', en: 'Scroll down / up', hi: 'नीचे / ऊपर स्क्रॉल' },
      { keys: 'Shift + ↑', en: 'Jump to top', hi: 'सबसे ऊपर जाएँ' },
    ],
  },
  {
    titleEn: 'Quiz & Mock Test',
    titleHi: 'क्विज़ व मॉक टेस्ट',
    items: [
      { keys: '1 2 3 4', en: 'Choose option A / B / C / D', hi: 'विकल्प चुनें' },
      { keys: 'n', en: 'Next question', hi: 'अगला प्रश्न' },
      { keys: 'p', en: 'Previous question', hi: 'पिछला प्रश्न' },
      { keys: 'm', en: 'Mark for review', hi: 'रिव्यू के लिए मार्क' },
      { keys: 'f', en: 'Fullscreen quiz', hi: 'फुलस्क्रीन क्विज़' },
      { keys: '?', en: 'This shortcuts guide', hi: 'यही शॉर्टकट गाइड' },
    ],
  },
];

export const KeyboardShortcutsGuide: React.FC<KeyboardShortcutsGuideProps> = ({ open, onClose, lang }) => {
  if (!open) return null;
  const isHi = isHindiLike(lang);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      data-testid="keyboard-shortcuts-modal"
      aria-label={isHi ? 'कीबोर्ड शॉर्टकट गाइड' : 'Keyboard Shortcuts Guide'}
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-white">
            <Keyboard className="h-5 w-5 text-[#007DA8] dark:text-[#01E8FC]" />
            {isHi ? 'कीबोर्ड शॉर्टकट्स' : 'Keyboard Shortcuts'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isHi ? 'बंद करें' : 'Close'}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {isHi
            ? 'टाइपिंग के समय ये शॉर्टकट अपने आप बंद रहते हैं, इसलिए फॉर्म भरने में कोई दिक्कत नहीं होती।'
            : 'These shortcuts pause automatically while you type, so forms are never disturbed.'}
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {GROUPS.map((group) => (
            <section key={group.titleEn} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#007DA8] dark:text-[#01E8FC]">
                {isHi ? group.titleHi : group.titleEn}
              </h3>
              <ul className="mt-2 space-y-1.5">
                {group.items.map((item) => (
                  <li key={item.keys} className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-700 dark:text-slate-300">
                      {isHi ? item.hi : item.en}
                    </span>
                    <kbd className="shrink-0 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {item.keys}
                    </kbd>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
