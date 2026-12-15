import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Download,
  ExternalLink,
  Globe,
  MessageCircle,
  Rss,
  Search,
  Send,
  Share2,
  Sparkles,
  Youtube,
} from 'lucide-react';
import type { SocialLinksConfig } from '../../shared/types';
import { sanitizeUrl } from '../../shared/utils';
import { APP_VERSION, BRAND_NAME, BRAND_TAGLINE_EN, BRAND_TAGLINE_HI } from '../../shared/version';
import { isHindiLike, useApp } from '../context/AppContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface JobsHubBottomDirectoryProps {
  socialLinks?: SocialLinksConfig;
  onVersionTap?: () => void;
}

export const JobsHubBottomDirectory: React.FC<JobsHubBottomDirectoryProps> = ({
  socialLinks,
  onVersionTap,
}) => {
  const {
    navigate,
    lang,
    toggleLang,
    bookmarks,
    setSavedDrawerOpen,
    setSearchOpen,
    setChangelogOpen,
    setLegalModal,
  } = useApp();
  const isHi = isHindiLike(lang);
  const { isInstallable, isInstalled, install } = usePWAInstall();
  // Plan requirement #14: Install App must never open the Changelog. When the browser
  // does not expose a direct install prompt, we show a clean 3-step install guide.
  const [installGuideOpen, setInstallGuideOpen] = useState(false);

  useEffect(() => {
    if (!installGuideOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInstallGuideOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [installGuideOpen]);

  const configuredSocials = [
    {
      id: 'youtube',
      label: 'YouTube',
      href: sanitizeUrl(socialLinks?.youtube),
      color: 'bg-red-600',
      icon: Youtube,
    },
    {
      id: 'telegram',
      label: 'Telegram',
      href: sanitizeUrl(socialLinks?.telegram),
      color: 'bg-sky-500',
      icon: Send,
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      href: sanitizeUrl(socialLinks?.whatsapp),
      color: 'bg-emerald-600',
      icon: MessageCircle,
    },
    {
      id: 'instagram',
      label: 'Instagram',
      href: sanitizeUrl(socialLinks?.instagram),
      color: 'bg-pink-600',
      icon: Share2,
    },
    {
      id: 'twitter',
      label: 'X / Twitter',
      href: sanitizeUrl(socialLinks?.twitter),
      color: 'bg-slate-700',
      icon: ExternalLink,
    },
    {
      id: 'facebook',
      label: 'Facebook',
      href: sanitizeUrl(socialLinks?.facebook),
      color: 'bg-blue-600',
      icon: Globe,
    },
  ].filter((s) => Boolean(s.href));

  const quickActions = [
    {
      id: 'saved',
      labelEn: 'Saved Items',
      labelHi: 'सेव्ड बुकमार्क्स',
      subEn: bookmarks.length > 0 ? `${bookmarks.length} Offline` : 'Offline Ready',
      subHi: bookmarks.length > 0 ? `${bookmarks.length} ऑफ़लाइन` : 'ऑफ़लाइन रेडी',
      icon: Bookmark,
      color: 'bg-[#007DA8]',
      onClick: () => setSavedDrawerOpen(true),
    },
    {
      id: 'search',
      labelEn: 'Fast Search',
      labelHi: 'तुरंत खोजें',
      subEn: 'All 11 Boxes',
      subHi: 'सभी 11 बॉक्स',
      icon: Search,
      color: 'bg-sky-600',
      onClick: () => setSearchOpen(true),
    },
    {
      id: 'language',
      labelEn: lang === 'mix' ? 'Mode: Mix' : lang === 'hi' ? 'Mode: हिंदी' : 'Mode: EN',
      labelHi: lang === 'mix' ? 'भाषा: Mix' : lang === 'hi' ? 'भाषा: हिंदी' : 'भाषा: EN',
      subEn: 'Mix / हिं / EN',
      subHi: 'Mix / हिं / EN',
      icon: Globe,
      color: 'bg-teal-600',
      onClick: () => toggleLang(),
    },
    {
      id: 'updates',
      labelEn: 'Updates Log',
      labelHi: 'अपडेट्स लॉग',
      subEn: `v${APP_VERSION}`,
      subHi: `v${APP_VERSION}`,
      icon: Sparkles,
      color: 'bg-cyan-700',
      onClick: () => setChangelogOpen(true),
    },
    {
      id: 'rss',
      labelEn: 'RSS Feed',
      labelHi: 'RSS फ़ीड',
      subEn: 'Live XML',
      subHi: 'लाइव XML',
      icon: Rss,
      color: 'bg-amber-600',
      href: '/feed.xml',
    },
    {
      id: 'pwa',
      labelEn: isInstalled ? 'App Installed' : 'Install App',
      labelHi: isInstalled ? 'ऐप इंस्टॉल है' : 'ऐप इंस्टॉल करें',
      subEn: 'Offline PWA',
      subHi: 'ऑफ़लाइन PWA',
      icon: Download,
      color: 'bg-emerald-600',
      onClick: () => {
        if (isInstalled) return;
        if (isInstallable) {
          void install();
        } else {
          setInstallGuideOpen(true);
        }
      },
    },
  ];

  const columns = [
    {
      titleEn: 'Latest Updates',
      titleHi: 'ताज़ा अपडेट्स',
      links: [
        { labelEn: 'Latest Update', labelHi: 'लेटेस्ट अपडेट', to: '/jobs?type=latest_job' },
        { labelEn: 'Upcoming Recruitment', labelHi: 'आगामी भर्ती', to: '/jobs?type=upcoming_recruitment' },
        { labelEn: 'Sarkari Result', labelHi: 'सरकारी रिज़ल्ट', to: '/jobs?type=result' },
        { labelEn: 'Admit Card', labelHi: 'एडमिट कार्ड', to: '/jobs?type=admit_card' },
      ],
    },
    {
      titleEn: 'Education & Exams',
      titleHi: 'शिक्षा व परीक्षा',
      links: [
        { labelEn: 'Answer Key', labelHi: 'उत्तर कुंजी', to: '/jobs?type=answer_key' },
        { labelEn: 'Syllabus', labelHi: 'सिलेबस', to: '/jobs?type=syllabus' },
        { labelEn: 'College & Admission', labelHi: 'कॉलेज व प्रवेश', to: '/jobs?type=admission' },
      ],
    },
    {
      titleEn: 'Schemes & Services',
      titleHi: 'योजना व सेवाएँ',
      links: [
        { labelEn: 'Sarkari Yojana', labelHi: 'सरकारी योजना', to: '/jobs?type=sarkari_yojana' },
        { labelEn: 'Scholarship', labelHi: 'छात्रवृत्ति', to: '/jobs?type=scholarship' },
        { labelEn: 'Certificate', labelHi: 'प्रमाण-पत्र', to: '/jobs?type=certificate' },
      ],
    },
    {
      titleEn: 'Explore Portal',
      titleHi: 'पोर्टल एक्सप्लोर',
      links: [
        { labelEn: 'Latest Blog & Guides', labelHi: 'नवीनतम ब्लॉग व गाइड', to: '/jobs?type=latest_blog' },
        { labelEn: 'Current Affairs', labelHi: 'दैनिक समसामयिकी', to: '/current-affairs' },
        { labelEn: 'Explainer Videos', labelHi: 'एक्सप्लेनर वीडियो', to: '/videos' },
        { labelEn: 'Saved Bookmarks', labelHi: 'सेव्ड बुकमार्क्स', to: '/saved' },
      ],
    },
  ];

  return (
    <footer
      aria-label={isHi ? 'एकीकृत पोर्टल फ़ुटर व डायरेक्टरी' : 'Unified Portal Footer & Directory'}
      className="border-t border-slate-200/90 bg-gradient-to-b from-slate-50 via-white to-slate-100/90 pb-20 text-slate-800 dark:border-slate-800 dark:bg-gradient-to-b dark:from-[#081326] dark:via-[#061022] dark:to-[#040B18] dark:text-slate-100 md:pb-0"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Top Unified Brand Lockup + Community Socials + Portal Quick Tools */}
        <div className="border-b border-slate-200/80 py-8 dark:border-white/10">
          <div className="flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-2.5">
              <img
                src="/nx-icon.png"
                alt=""
                className="h-9 w-9 rounded-lg border border-[#007DA8]/35 object-cover shadow-xs dark:border-[#01E8FC]/40"
                loading="lazy"
              />
              <div className="flex flex-col text-left">
                <span className="font-display text-lg font-extrabold leading-none tracking-tight text-[#00122E] dark:text-white sm:text-xl">
                  NextGenEra{' '}
                  <span className="bg-gradient-to-r from-[#00C6FF] via-[#02AFCD] to-[#0059D6] bg-clip-text text-transparent dark:from-[#01E8FC] dark:via-[#22D3EE] dark:to-[#3B82F6]">
                    AI
                  </span>{' '}
                  Cyber
                </span>
                <span className="brand-divider-glow my-1 h-[2px] w-full rounded-full" aria-hidden="true" />
                <span className="text-[10px] font-semibold leading-none tracking-tight text-slate-600 dark:text-slate-300">
                  {BRAND_TAGLINE_EN}
                </span>
              </div>
            </div>

            <h2 className="mt-4 font-display text-base font-bold text-slate-900 dark:text-white sm:text-lg">
              {configuredSocials.length > 0
                ? isHi
                  ? 'हमसे जुड़ें व त्वरित पोर्टल टूल्स'
                  : 'Join Our Community & Portal Quick Tools'
                : isHi
                  ? 'पोर्टल सेवाएँ व त्वरित पहुँच'
                  : 'Portal Quick Tools & Offline Hub'}
            </h2>
            {isHi && (
              <p className="mt-1 max-w-xl text-xs text-slate-600 dark:text-slate-400">
                {BRAND_TAGLINE_HI}
              </p>
            )}
          </div>

          {/* Configurable Social Links (Only rendered when Owner configures real URLs) */}
          {configuredSocials.length > 0 && (
            <div className="mx-auto mt-5 flex max-w-3xl flex-wrap items-center justify-center gap-2.5 border-b border-slate-200/80 pb-5 dark:border-white/10">
              {configuredSocials.map((soc) => {
                const Icon = soc.icon;
                return (
                  <a
                    key={soc.id}
                    href={soc.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition-colors hover:border-[#007DA8] hover:text-[#007DA8] dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:border-[#01E8FC]/60 dark:hover:bg-white/10"
                  >
                    <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${soc.color} text-white`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span>{soc.label}</span>
                  </a>
                );
              })}
            </div>
          )}

          {/* Portal Quick Tools Strip (100% real features, adaptive Light & Dark) */}
          <div className="mx-auto mt-6 grid max-w-4xl grid-cols-3 gap-2.5 sm:grid-cols-6 sm:gap-3.5">
            {quickActions.map((act) => {
              const Icon = act.icon;
              const inner = (
                <>
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${act.color} text-white shadow-xs transition-transform group-hover:-translate-y-0.5`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="mt-2 text-center text-[11px] font-semibold text-slate-900 dark:text-white">
                    {isHi ? act.labelHi : act.labelEn}
                  </span>
                  <span className="font-mono-tabular text-[10px] text-slate-500 dark:text-slate-400">
                    {isHi ? act.subHi : act.subEn}
                  </span>
                </>
              );

              if (act.href) {
                return (
                  <a
                    key={act.id}
                    href={act.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col items-center rounded-xl border border-slate-200/80 bg-white/90 px-2 py-2.5 transition-colors hover:border-[#007DA8]/60 hover:bg-white dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-[#01E8FC]/50 dark:hover:bg-slate-900"
                  >
                    {inner}
                  </a>
                );
              }

              return (
                <button
                  key={act.id}
                  type="button"
                  onClick={act.onClick}
                  className="group flex flex-col items-center rounded-xl border border-slate-200/80 bg-white/90 px-2 py-2.5 transition-colors hover:border-[#007DA8]/60 hover:bg-white dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-[#01E8FC]/50 dark:hover:bg-slate-900 cursor-pointer"
                >
                  {inner}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4-Column Directory + Integrated Editorial Disclaimer */}
        <div className="grid grid-cols-2 gap-6 py-8 md:grid-cols-12">
          {columns.map((col) => (
            <div key={col.titleEn} className="md:col-span-2">
              <h3 className="text-xs font-bold tracking-wide text-[#007DA8] dark:text-[#01E8FC]">
                {isHi ? col.titleHi : col.titleEn}
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                {col.links.map((lnk) => (
                  <li key={lnk.to}>
                    <a
                      href={lnk.to}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(lnk.to);
                      }}
                      className="inline-block py-0.5 font-medium transition-colors hover:text-[#007DA8] dark:hover:text-[#01E8FC]"
                    >
                      {isHi ? lnk.labelHi : lnk.labelEn}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Merged Editorial Disclaimer Column (eliminates second separate footer) */}
          <div className="col-span-2 border-t border-slate-200/80 pt-5 dark:border-white/10 md:col-span-4 md:border-l md:border-t-0 md:pl-6 md:pt-0">
            <h3 className="text-xs font-bold tracking-wide text-[#007DA8] dark:text-[#01E8FC]">
              {isHi ? 'अस्वीकरण (Editorial Disclaimer)' : 'Editorial Disclaimer'}
            </h3>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {isHi
                ? 'यह एक स्वतंत्र सूचना व डिजिटल सेवा पोर्टल है। किसी भी भर्ती, परीक्षा, एडमिट कार्ड, रिज़ल्ट या सरकारी योजना के लिए आवेदन करने से पहले कृपया संबंधित आधिकारिक सरकारी वेबसाइट से विवरण का मिलान अवश्य करें।'
                : 'This is an independent public information and digital service portal. Always verify dates, fees, and eligibility directly on the linked official government website before applying.'}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => setChangelogOpen(true)}
                className="underline decoration-slate-300 underline-offset-4 hover:text-[#007DA8] dark:decoration-slate-700 dark:hover:text-[#01E8FC] cursor-pointer"
              >
                {isHi ? 'अपडेट्स लॉग' : 'Updates Log'}
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="underline decoration-slate-300 underline-offset-4 hover:text-[#007DA8] dark:decoration-slate-700 dark:hover:text-[#01E8FC] cursor-pointer"
              >
                {isHi ? 'गोपनीयता नीति' : 'Privacy Policy'}
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="underline decoration-slate-300 underline-offset-4 hover:text-[#007DA8] dark:decoration-slate-700 dark:hover:text-[#01E8FC] cursor-pointer"
              >
                {isHi ? 'उपयोग की शर्तें' : 'Terms of Use'}
              </button>
              <a
                href="/feed.xml"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-slate-300 underline-offset-4 hover:text-[#007DA8] dark:decoration-slate-700 dark:hover:text-[#01E8FC]"
              >
                RSS Feed
              </a>
              <a
                href="/sitemap.xml"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-slate-300 underline-offset-4 hover:text-[#007DA8] dark:decoration-slate-700 dark:hover:text-[#01E8FC]"
              >
                Sitemap
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Single Seamless Bottom Copyright + Owner Developer Panel Version Trigger */}
      <div className="border-t border-slate-200/90 bg-slate-100/80 dark:border-white/10 dark:bg-black/30">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-slate-500 dark:text-slate-400 sm:px-6">
          <p>© {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.</p>
          {/* Preserved Secret 8-Tap Owner Developer Panel Trigger */}
          <button
            type="button"
            onClick={onVersionTap ? onVersionTap : () => setChangelogOpen(true)}
            className="select-none font-mono-tabular text-xs font-medium text-slate-400 transition-colors hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-300 cursor-pointer"
          >
            v{APP_VERSION}
          </button>
        </div>
      </div>

      {/* Clean PWA Install Guide (never the Changelog) */}
      {installGuideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="App Install Guide"
          onClick={() => setInstallGuideOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {isHi ? 'ऐप इंस्टॉल करने के 3 आसान स्टेप' : 'Install App in 3 Easy Steps'}
            </h3>
            <ol className="mt-3 space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              <li>
                1.{' '}
                {isHi
                  ? 'ब्राउज़र के मेन्यू (तीन डॉट या शेयर आइकन) पर टैप करें।'
                  : 'Open your browser menu (three dots, or the Share icon on iPhone).'}
              </li>
              <li>
                2.{' '}
                {isHi
                  ? '“Install App” या “Add to Home Screen” चुनें।'
                  : 'Choose “Install App” or “Add to Home Screen”.'}
              </li>
              <li>
                3.{' '}
                {isHi
                  ? 'कन्फर्म करें — ऐप आपकी होम स्क्रीन पर आ जाएगा।'
                  : 'Confirm — the app appears on your home screen, ready offline.'}
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setInstallGuideOpen(false)}
              className="mt-4 w-full rounded-lg bg-[#007DA8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#00688C] dark:bg-[#01E8FC] dark:text-slate-900"
            >
              {isHi ? 'समझ गया' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </footer>
  );
};
