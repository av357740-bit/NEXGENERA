import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, WifiOff, X } from 'lucide-react';
import { isHindiLike, useApp } from '../context/AppContext';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { lang } = useApp();
  const { isInstallable, isInstalled, isIOS, dismissed, install, dismiss } = usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (isInstalled || dismissed) return null;

  if (isInstallable) {
    return (
      <div className="inline-flex items-center gap-1">
        <button
          type="button"
          onClick={() => void install()}
          className={`inline-flex items-center gap-1.5 rounded-lg bg-blue-600 text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 ${
            compact ? 'px-3 py-1.5 text-xs font-medium' : 'px-4 py-2 text-xs font-semibold'
          }`}
        >
          <Download className="h-3.5 w-3.5" />
          <span>{isHindiLike(lang) ? 'ऐप इंस्टॉल करें' : 'Install App'}</span>
        </button>
        {!compact && (
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss install prompt"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIosGuide(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{isHindiLike(lang) ? 'iPhone पर जोड़ें' : 'Install on iOS'}</span>
        </button>
        {showIosGuide && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
            onClick={() => setShowIosGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isHindiLike(lang) ? 'होम स्क्रीन पर जोड़ें' : 'Install on iPhone / iPad'}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {isHindiLike(lang)
                  ? '1. Safari में नीचे Share आइकन दबाएँ। 2. "Add to Home Screen" चुनें।'
                  : '1. Tap the Share button in Safari. 2. Scroll down and select "Add to Home Screen".'}
              </p>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="mt-5 w-full rounded-lg bg-slate-900 py-2.5 text-sm font-medium text-white dark:bg-blue-600"
              >
                {isHindiLike(lang) ? 'बंद करें' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

/** Gentle dismissible floating PWA install card (only when installable & after brief visit) */
export const PWAFloatingBanner: React.FC = () => {
  const { lang } = useApp();
  const { isInstallable, isInstalled, dismissed, install, dismiss } = usePWAInstall();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!isInstallable || isInstalled || dismissed) return;
    const t = window.setTimeout(() => setReady(true), 4500);
    return () => window.clearTimeout(t);
  }, [isInstallable, isInstalled, dismissed]);

  if (!ready || !isInstallable || isInstalled || dismissed) return null;

  return (
    <div
      role="region"
      aria-label={isHindiLike(lang) ? 'ऐप इंस्टॉल प्रॉम्प्ट' : 'Install App Prompt'}
      className="fixed bottom-20 left-4 right-4 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-blue-200 bg-white/95 px-4 py-3 shadow-xl backdrop-blur-md md:bottom-5 md:left-auto md:right-5 dark:border-blue-900/70 dark:bg-slate-900/95"
    >
      <div className="min-w-0">
        <p className="text-xs font-bold text-slate-900 dark:text-white">
          {isHindiLike(lang) ? 'ऑफ़लाइन ऐप इंस्टॉल करें' : 'Install Offline App'}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
          {isHindiLike(lang)
            ? 'होम स्क्रीन से तेज़, 100% निःशुल्क और बिना नेटवर्क के पढ़ें'
            : 'Faster launch, instant bookmarks & offline reading'}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => void install()}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{isHindiLike(lang) ? 'इंस्टॉल' : 'Install'}</span>
        </button>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};

/** Prompts user when a newer Service Worker version is installed and waiting */
export const SWUpdateBanner: React.FC = () => {
  const { swUpdateAvailable, applySwUpdate, lang } = useApp();
  if (!swUpdateAvailable) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 z-40 flex items-center gap-3 rounded-xl border border-emerald-200 bg-slate-900 px-4 py-2.5 text-xs text-white shadow-xl md:bottom-5 dark:border-emerald-800"
    >
      <RefreshCw className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
      <span>
        {isHindiLike(lang) ? 'नया अपडेट तैयार है' : 'A fresh update is ready'}
      </span>
      <button
        type="button"
        onClick={applySwUpdate}
        className="rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
      >
        {isHindiLike(lang) ? 'अभी रीफ़्रेश करें' : 'Refresh Now'}
      </button>
    </div>
  );
};

export const OfflineIndicator: React.FC = () => {
  const { lang } = useApp();
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg md:bottom-5"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>
        {isHindiLike(lang)
          ? 'ऑफ़लाइन मोड — सेव्ड व कैश्ड सामग्री उपलब्ध है'
          : 'Offline Mode — Saved & Cached Content Ready'}
      </span>
    </div>
  );
};
