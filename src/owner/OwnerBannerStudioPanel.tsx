import React, { useEffect, useState } from 'react';
import { Check, Globe, Play, Save, ShieldCheck, Sparkles } from 'lucide-react';
import type {
  PortalSettings,
  PublicBannerTheme,
  PublicLiveBannerConfig,
  SocialLinksConfig,
} from '../../shared/types';
import { CANONICAL_PORTAL_URL } from '../../shared/version';
import { PUBLIC_BANNER_THEMES } from '../components/LiveFloatingBanner';
import { fetchOwnerJson } from '../lib/api';

interface OwnerBannerStudioPanelProps {
  token: string;
  settings: PortalSettings;
  currentOrigin?: string;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

const THEME_KEYS: PublicBannerTheme[] = ['aurora', 'emerald', 'violet', 'sunset', 'ocean'];

export const OwnerBannerStudioPanel: React.FC<OwnerBannerStudioPanelProps> = ({
  token,
  settings,
  currentOrigin,
  onRefresh,
  onToast,
}) => {
  const [canonicalDomain, setCanonicalDomain] = useState(
    settings.canonicalDomain || CANONICAL_PORTAL_URL
  );
  const [banner, setBanner] = useState<PublicLiveBannerConfig>(settings.publicLiveBanner);
  const [socialLinks, setSocialLinks] = useState<SocialLinksConfig>(settings.socialLinks || {});
  const [previewLang, setPreviewLang] = useState<'en' | 'hi'>('en');
  const [previewMode, setPreviewMode] = useState<'connected' | 'updating' | 'jobs' | 'current_affairs'>('updating');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    setCanonicalDomain(settings.canonicalDomain || CANONICAL_PORTAL_URL);
    setBanner(settings.publicLiveBanner);
    setSocialLinks(settings.socialLinks || {});
  }, [settings]);

  const activeTheme = PUBLIC_BANNER_THEMES[banner.theme] || PUBLIC_BANNER_THEMES.aurora;

  const previewText = (() => {
    if (previewMode === 'connected') {
      return previewLang === 'hi' ? banner.connectedTextHi : banner.connectedTextEn;
    }
    if (previewMode === 'jobs') {
      return previewLang === 'hi'
        ? banner.sectionUpdatingText.jobsHi
        : banner.sectionUpdatingText.jobsEn;
    }
    if (previewMode === 'current_affairs') {
      return previewLang === 'hi'
        ? banner.sectionUpdatingText.currentAffairsHi
        : banner.sectionUpdatingText.currentAffairsEn;
    }
    return previewLang === 'hi' ? banner.updatingTextHi : banner.updatingTextEn;
  })();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await fetchOwnerJson('/api/owner/settings', token, {
        method: 'PATCH',
        body: JSON.stringify({
          canonicalDomain: canonicalDomain.trim() || CANONICAL_PORTAL_URL,
          publicLiveBanner: banner,
          socialLinks,
        }),
      });
      await onRefresh();
      onToast('Public Live Banner, Social Links & Canonical Domain saved!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save banner settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTestLiveBanner = async (section: 'portal' | 'jobs' | 'current_affairs' | 'videos' | 'modules') => {
    setTesting(true);
    try {
      await fetchOwnerJson('/api/owner/test-live-banner', token, {
        method: 'POST',
        body: JSON.stringify({
          phase: previewMode === 'connected' ? 'connected' : 'working',
          section,
        }),
      });
      onToast('Triggered 7-second Live Floating Overlay on Developer & Public pages!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not trigger test banner.', 'error');
    } finally {
      setTesting(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Live Interactive Preview Card */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              Public Live Banner Studio (Zero-AI-Leak)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Customize what public visitors see in the slim floating overlay when live updates run (auto-hides after 7s). AI model names are strictly hidden on public pages.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            Zero AI Brand Leak Enforced
          </div>
        </div>

        {/* Preview Stage */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-5 flex flex-col items-center gap-4">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {(
              [
                { id: 'updating', label: 'Updating' },
                { id: 'connected', label: 'Connected' },
                { id: 'jobs', label: 'Jobs Section' },
                { id: 'current_affairs', label: 'Current Affairs' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPreviewMode(m.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  previewMode === m.id
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {m.label}
              </button>
            ))}

            <div className="inline-flex rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setPreviewLang('en')}
                className={`px-2 py-0.5 rounded cursor-pointer ${
                  previewLang === 'en' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setPreviewLang('hi')}
                className={`px-2 py-0.5 rounded cursor-pointer ${
                  previewLang === 'hi' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                हिंदी
              </button>
            </div>
          </div>

          {/* Slim 70%-Width Preview Pill */}
          <div className="w-[70%] max-w-[440px]">
            <div
              className="banner-aura-border rounded-full p-[1.5px]"
              style={{
                backgroundImage: activeTheme.gradient,
                boxShadow: activeTheme.glow,
              }}
            >
              <div className="flex items-center justify-center gap-2 rounded-full bg-white/95 dark:bg-[#0B1120]/95 px-4 py-2">
                <span
                  className="h-2 w-2 shrink-0 rounded-full animate-pulse"
                  style={{ backgroundColor: activeTheme.dotColor }}
                />
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                <span className="truncate text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white">
                  {previewText || 'Updating...'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={testing}
              onClick={() =>
                handleTestLiveBanner(
                  previewMode === 'jobs'
                    ? 'jobs'
                    : previewMode === 'current_affairs'
                      ? 'current_affairs'
                      : 'portal'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 hover:opacity-90 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
            >
              <Play className="w-3.5 h-3.5" />
              {testing ? 'Triggering...' : 'Preview Live Banner (7s)'}
            </button>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Auto-hides cleanly after 7 seconds
            </span>
          </div>
        </div>
      </section>

      {/* Banner Toggles & Theme Picker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-5">
          <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-50">
            Visibility & Color Theme
          </h3>

          <label className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Enable Public Live Overlay Banner
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Shows slim animated overlay on public pages for 7s during live sync updates.
              </div>
            </div>
            <input
              type="checkbox"
              checked={banner.enabled}
              onChange={(e) => setBanner((prev) => ({ ...prev, enabled: e.target.checked }))}
              className="mt-0.5 h-4 w-4 accent-blue-600 cursor-pointer"
            />
          </label>

          <label className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Show Subtle Freshness Indicator
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Shows &ldquo;Updated just now&rdquo; / &ldquo;Updated 2 hours ago&rdquo; when idle (dismissible by visitor).
              </div>
            </div>
            <input
              type="checkbox"
              checked={banner.showFreshnessBadge}
              onChange={(e) =>
                setBanner((prev) => ({ ...prev, showFreshnessBadge: e.target.checked }))
              }
              className="mt-0.5 h-4 w-4 accent-blue-600 cursor-pointer"
            />
          </label>

          <div>
            <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
              Animated Gradient Theme
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {THEME_KEYS.map((key) => {
                const t = PUBLIC_BANNER_THEMES[key];
                const selected = banner.theme === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setBanner((prev) => ({ ...prev, theme: key }))}
                    className={`flex items-center justify-between gap-2 rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-5 w-5 shrink-0 rounded-full"
                        style={{ backgroundImage: t.gradient }}
                      />
                      <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {t.labelEn}
                      </span>
                    </div>
                    {selected && <Check className="w-3.5 h-3.5 shrink-0 text-blue-600" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Canonical Published Domain Configuration */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <label
              htmlFor="owner-canonical-domain"
              className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200"
            >
              <Globe className="w-3.5 h-3.5 text-blue-600" />
              Canonical Published Domain (MCP & OAuth URLs)
            </label>
            <input
              id="owner-canonical-domain"
              type="url"
              value={canonicalDomain}
              onChange={(e) => setCanonicalDomain(e.target.value)}
              placeholder={CANONICAL_PORTAL_URL}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs text-slate-900 dark:text-slate-100"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Used for Remote MCP URLs, OAuth Discovery, and RSS/Sitemap links.
              {currentOrigin ? ` Current host: ${currentOrigin}` : ''}
            </p>
          </div>
        </section>

        {/* Custom Public Copy Inputs (English & Hindi) */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-50">
            Custom Public Messages (English & हिंदी)
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="banner-conn-en" className="block text-xs font-semibold mb-1">
                Connected Text (English)
              </label>
              <input
                id="banner-conn-en"
                type="text"
                maxLength={80}
                value={banner.connectedTextEn}
                onChange={(e) =>
                  setBanner((prev) => ({ ...prev, connectedTextEn: e.target.value }))
                }
                className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>
            <div>
              <label htmlFor="banner-conn-hi" className="block text-xs font-semibold mb-1">
                Connected Text (हिंदी)
              </label>
              <input
                id="banner-conn-hi"
                type="text"
                maxLength={80}
                value={banner.connectedTextHi}
                onChange={(e) =>
                  setBanner((prev) => ({ ...prev, connectedTextHi: e.target.value }))
                }
                className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>

            <div>
              <label htmlFor="banner-upd-en" className="block text-xs font-semibold mb-1">
                General Updating Text (English)
              </label>
              <input
                id="banner-upd-en"
                type="text"
                maxLength={80}
                value={banner.updatingTextEn}
                onChange={(e) =>
                  setBanner((prev) => ({ ...prev, updatingTextEn: e.target.value }))
                }
                className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>
            <div>
              <label htmlFor="banner-upd-hi" className="block text-xs font-semibold mb-1">
                General Updating Text (हिंदी)
              </label>
              <input
                id="banner-upd-hi"
                type="text"
                maxLength={80}
                value={banner.updatingTextHi}
                onChange={(e) =>
                  setBanner((prev) => ({ ...prev, updatingTextHi: e.target.value }))
                }
                className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
              Per-Section Updating Copy
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="banner-jobs-en" className="block text-xs font-semibold mb-1">
                  Jobs Section (English)
                </label>
                <input
                  id="banner-jobs-en"
                  type="text"
                  maxLength={80}
                  value={banner.sectionUpdatingText.jobsEn}
                  onChange={(e) =>
                    setBanner((prev) => ({
                      ...prev,
                      sectionUpdatingText: { ...prev.sectionUpdatingText, jobsEn: e.target.value },
                    }))
                  }
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>
              <div>
                <label htmlFor="banner-jobs-hi" className="block text-xs font-semibold mb-1">
                  Jobs Section (हिंदी)
                </label>
                <input
                  id="banner-jobs-hi"
                  type="text"
                  maxLength={80}
                  value={banner.sectionUpdatingText.jobsHi}
                  onChange={(e) =>
                    setBanner((prev) => ({
                      ...prev,
                      sectionUpdatingText: { ...prev.sectionUpdatingText, jobsHi: e.target.value },
                    }))
                  }
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              <div>
                <label htmlFor="banner-ca-en" className="block text-xs font-semibold mb-1">
                  Current Affairs (English)
                </label>
                <input
                  id="banner-ca-en"
                  type="text"
                  maxLength={80}
                  value={banner.sectionUpdatingText.currentAffairsEn}
                  onChange={(e) =>
                    setBanner((prev) => ({
                      ...prev,
                      sectionUpdatingText: {
                        ...prev.sectionUpdatingText,
                        currentAffairsEn: e.target.value,
                      },
                    }))
                  }
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>
              <div>
                <label htmlFor="banner-ca-hi" className="block text-xs font-semibold mb-1">
                  Current Affairs (हिंदी)
                </label>
                <input
                  id="banner-ca-hi"
                  type="text"
                  maxLength={80}
                  value={banner.sectionUpdatingText.currentAffairsHi}
                  onChange={(e) =>
                    setBanner((prev) => ({
                      ...prev,
                      sectionUpdatingText: {
                        ...prev.sectionUpdatingText,
                        currentAffairsHi: e.target.value,
                      },
                    }))
                  }
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              <div>
                <label htmlFor="banner-vid-en" className="block text-xs font-semibold mb-1">
                  Explainer Videos (English)
                </label>
                <input
                  id="banner-vid-en"
                  type="text"
                  maxLength={80}
                  value={banner.sectionUpdatingText.videosEn}
                  onChange={(e) =>
                    setBanner((prev) => ({
                      ...prev,
                      sectionUpdatingText: { ...prev.sectionUpdatingText, videosEn: e.target.value },
                    }))
                  }
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>
              <div>
                <label htmlFor="banner-vid-hi" className="block text-xs font-semibold mb-1">
                  Explainer Videos (हिंदी)
                </label>
                <input
                  id="banner-vid-hi"
                  type="text"
                  maxLength={80}
                  value={banner.sectionUpdatingText.videosHi}
                  onChange={(e) =>
                    setBanner((prev) => ({
                      ...prev,
                      sectionUpdatingText: { ...prev.sectionUpdatingText, videosHi: e.target.value },
                    }))
                  }
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              <div>
                <label htmlFor="banner-mod-en" className="block text-xs font-semibold mb-1">
                  Dynamic Modules (English)
                </label>
                <input
                  id="banner-mod-en"
                  type="text"
                  maxLength={80}
                  value={banner.sectionUpdatingText.modulesEn}
                  onChange={(e) =>
                    setBanner((prev) => ({
                      ...prev,
                      sectionUpdatingText: {
                        ...prev.sectionUpdatingText,
                        modulesEn: e.target.value,
                      },
                    }))
                  }
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>
              <div>
                <label htmlFor="banner-mod-hi" className="block text-xs font-semibold mb-1">
                  Dynamic Modules (हिंदी)
                </label>
                <input
                  id="banner-mod-hi"
                  type="text"
                  maxLength={80}
                  value={banner.sectionUpdatingText.modulesHi}
                  onChange={(e) =>
                    setBanner((prev) => ({
                      ...prev,
                      sectionUpdatingText: {
                        ...prev.sectionUpdatingText,
                        modulesHi: e.target.value,
                      },
                    }))
                  }
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Configurable Footer Social Community Links (Rendered in Jobs Hub Dark Footer when filled) */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Jobs Hub Dark Footer — Social Community Links (Optional)
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">
              Paste your real channel URLs (https://...). Leave any field blank to hide that icon automatically.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  { key: 'youtube', label: 'YouTube Channel URL', ph: 'https://youtube.com/@...' },
                  { key: 'telegram', label: 'Telegram Channel URL', ph: 'https://t.me/...' },
                  { key: 'whatsapp', label: 'WhatsApp Channel URL', ph: 'https://whatsapp.com/channel/...' },
                  { key: 'instagram', label: 'Instagram Profile URL', ph: 'https://instagram.com/...' },
                  { key: 'twitter', label: 'X (Twitter) URL', ph: 'https://x.com/...' },
                  { key: 'facebook', label: 'Facebook Page URL', ph: 'https://facebook.com/...' },
                ] as const
              ).map((field) => (
                <div key={field.key}>
                  <label htmlFor={`social-${field.key}`} className="block text-xs font-semibold mb-1">
                    {field.label}
                  </label>
                  <input
                    id={`social-${field.key}`}
                    type="url"
                    value={socialLinks[field.key] || ''}
                    placeholder={field.ph}
                    onChange={(e) =>
                      setSocialLinks((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-[#007DA8] hover:bg-[#006285] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Banner, Social & Domain'}
            </button>
          </div>
        </section>
      </div>
    </form>
  );
};
