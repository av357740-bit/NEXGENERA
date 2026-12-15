import React from 'react';
import { Home, Search } from 'lucide-react';
import { isHindiLike, useApp } from '../context/AppContext';

export const NotFoundPage: React.FC = () => {
  const { navigate, setSearchOpen, lang } = useApp();

  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center">
      <p className="font-mono-tabular text-sm font-bold text-blue-700 dark:text-blue-400">404</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white">
        {isHindiLike(lang) ? 'यह पृष्ठ उपलब्ध नहीं है' : 'Page not found'}
      </h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        {isHindiLike(lang)
          ? 'हो सकता है यह लिंक हटा दिया गया हो या पता बदल गया हो।'
          : 'The link you followed may be outdated or moved. Explore the latest verified updates instead.'}
      </p>
      <div className="mt-6 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#0F172A] px-5 text-sm font-semibold text-white dark:bg-blue-600"
        >
          <Home className="h-4 w-4" />
          <span>{isHindiLike(lang) ? 'होम पेज' : 'Go Home'}</span>
        </button>
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-300 px-5 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
        >
          <Search className="h-4 w-4" />
          <span>{isHindiLike(lang) ? 'खोजें' : 'Search Portal'}</span>
        </button>
      </div>
    </div>
  );
};
