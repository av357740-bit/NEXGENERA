import React, { useState } from 'react';
import { Check, Copy, MessageCircle, Send, Share2, X } from 'lucide-react';
import { isHindiLike, useApp } from '../context/AppContext';

export const ShareModal: React.FC = () => {
  const { shareTarget, closeShareMenu, showToast, lang } = useApp();
  const [copied, setCopied] = useState(false);

  if (!shareTarget) return null;

  const { title, url } = shareTarget;
  const shareText = `${title}\n${url}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`;
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      showToast(isHindiLike(lang) ? 'लिंक कॉपी किया गया' : 'Link copied to clipboard', 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast(url, 'info');
    }
  };

  const handleNativeShare = async () => {
    try {
      await navigator.share({ title, url });
      closeShareMenu();
    } catch {
      // User cancelled native share sheet
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isHindiLike(lang) ? 'शेयर करें' : 'Share link'}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={closeShareMenu}
    >
      <div
        className="w-full max-w-md rounded-t-2xl border border-slate-200 bg-white p-5 pb-7 shadow-2xl sm:rounded-2xl sm:pb-5 dark:border-slate-800 dark:bg-[#0F172A]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {isHindiLike(lang) ? '1-टैप शेयर करें' : 'Share This Update'}
            </h2>
            <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{title}</p>
          </div>
          <button
            type="button"
            onClick={closeShareMenu}
            aria-label={isHindiLike(lang) ? 'बंद करें' : 'Close'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={closeShareMenu}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <MessageCircle className="h-4 w-4" />
            <span>WhatsApp</span>
          </a>

          <a
            href={telegramHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={closeShareMenu}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-100 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300"
          >
            <Send className="h-4 w-4" />
            <span>Telegram</span>
          </a>
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-900">
          <input
            type="text"
            readOnly
            value={url}
            aria-label="Share URL"
            className="min-w-0 flex-1 bg-transparent px-2 font-mono-tabular text-xs text-slate-700 outline-none dark:text-slate-300"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? (isHindiLike(lang) ? 'कॉपी हुआ' : 'Copied') : isHindiLike(lang) ? 'कॉपी' : 'Copy'}</span>
          </button>
        </div>

        {canNativeShare && (
          <button
            type="button"
            onClick={handleNativeShare}
            className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Share2 className="h-4 w-4" />
            <span>{isHindiLike(lang) ? 'अन्य ऐप्स के साथ शेयर करें' : 'More Share Options'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
