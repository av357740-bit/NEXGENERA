import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Briefcase,
  ExternalLink,
  FileText,
  Play,
  Share2,
} from 'lucide-react';
import type { CurrentAffairPost, ExplainerVideo, JobPost } from '../../shared/types';
import { parseVideoUrl, sanitizeUrl } from '../../shared/utils';
import { isHindiLike, useApp } from '../context/AppContext';
import { fetchPublicJson } from '../lib/api';
import { recordRecentlyViewed } from '../utils/recentlyViewed';
import { applyRouteSeo } from '../utils/seo';

interface VideoDetailResponse {
  video: ExplainerVideo;
  relatedJobs: JobPost[];
  relatedCurrentAffairs: CurrentAffairPost[];
}

export const VideoDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { navigate, lang, isBookmarked, toggleBookmark, shareItem, bookmarks, liveDataVersion } = useApp();
  const [data, setData] = useState<VideoDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [playerActive, setPlayerActive] = useState(false);
  const [startSeconds, setStartSeconds] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const isNewSlug = !data || data.video.slug !== slug;
    if (isNewSlug) {
      setLoading(true);
      setPlayerActive(false);
      setStartSeconds(0);
    }
    fetchPublicJson<VideoDetailResponse>(`/api/public/videos/${encodeURIComponent(slug)}`, controller.signal)
      .then((res) => setData(res))
      .catch(() => {
        if (controller.signal.aborted) return;
        const saved = bookmarks.find((b) => b.type === 'video' && b.slug === slug && b.cachedData);
        if (saved?.cachedData) {
          setData({ video: saved.cachedData as ExplainerVideo, relatedJobs: [], relatedCurrentAffairs: [] });
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [slug, bookmarks, liveDataVersion]);

  useEffect(() => {
    const vid = data?.video;
    if (!vid) return;
    recordRecentlyViewed({
      id: vid.id,
      type: 'video',
      titleEn: vid.titleEn,
      titleHi: vid.titleHi || vid.titleEn,
      href: `/videos/${vid.slug}`,
      badge: vid.topic || 'Video',
    });
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    applyRouteSeo({
      title: `${vid.titleEn} — Explainer Video & Notes`,
      description: vid.summaryEn || vid.titleEn,
      canonicalPath: `/videos/${vid.slug}`,
      keywords: `${vid.titleEn}, ${vid.topic}, Explainer Video, Study Notes, NextGenEra AI Cyber`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'VideoObject',
        name: vid.titleEn,
        description: vid.summaryEn || vid.titleEn,
        uploadDate: vid.publishedAt || vid.createdAt,
        thumbnailUrl: vid.thumbnailUrl || `${origin}/icons/icon-512.png`,
        contentUrl: vid.videoUrl,
      },
    });
  }, [data?.video]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <div className="aspect-video animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          {isHindiLike(lang) ? 'वीडियो उपलब्ध नहीं है' : 'Video not found'}
        </h1>
        <button
          type="button"
          onClick={() => navigate('/videos')}
          className="mt-5 rounded-lg bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white"
        >
          {isHindiLike(lang) ? 'वीडियो लाइब्रेरी पर जाएँ' : 'Back to Videos'}
        </button>
      </div>
    );
  }

  const { video, relatedJobs, relatedCurrentAffairs } = data;
  const parsed = parseVideoUrl(video.videoUrl);
  const safeExternalUrl = sanitizeUrl(video.videoUrl);
  const notes = isHindiLike(lang) ? video.writtenNotesHi : video.writtenNotesEn;

  const iframeSrc =
    parsed.provider === 'youtube' && parsed.embedUrl
      ? `${parsed.embedUrl}&autoplay=1&start=${startSeconds}`
      : parsed.embedUrl;

  const jumpToChapter = (seconds: number) => {
    setStartSeconds(seconds);
    setPlayerActive(true);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
      <div className="mb-5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/videos')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{isHindiLike(lang) ? 'एक्सप्लेनर वीडियो' : 'Explainer Videos'}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              toggleBookmark({
                type: 'video',
                id: video.id,
                slug: video.slug,
                titleEn: video.titleEn,
                titleHi: video.titleHi,
                subtitle: `${video.topic} · ${video.duration}`,
                cachedData: video,
              })
            }
            className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold ${
              isBookmarked('video', video.id)
                ? 'border-violet-600 bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300'
                : 'border-slate-200 text-slate-700 dark:border-slate-800 dark:text-slate-300'
            }`}
          >
            <Bookmark className="h-4 w-4" />
            <span>{isHindiLike(lang) ? 'नोट्स सेव करें' : 'Save Notes'}</span>
          </button>
          <button
            type="button"
            onClick={() => void shareItem(video.titleEn, `/videos/${video.slug}`)}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-300"
            aria-label="Share video"
          >
            <Share2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Desktop 2-Pane: Wide 16:9 Player + Chapters Sidebar */}
      <div className="grid gap-6 md:grid-cols-12">
        <div className="space-y-6 md:col-span-8">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950 dark:border-slate-800">
            <div className="relative aspect-video w-full">
              {playerActive && iframeSrc ? (
                <iframe
                  key={iframeSrc}
                  src={iframeSrc}
                  title={video.titleEn}
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setPlayerActive(true)}
                  className="group relative flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#4C1D95] p-6 text-center"
                >
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-[#0F172A] shadow-xl transition-transform group-hover:scale-105">
                    <Play className="ml-1 h-7 w-7 fill-current" />
                  </span>
                  <span className="mt-4 text-sm font-semibold text-white">
                    {isHindiLike(lang) ? 'वीडियो प्ले करने के लिए क्लिक करें' : 'Click to Play Video'}
                  </span>
                  <span className="mt-1 font-mono-tabular text-xs text-blue-200">
                    {video.topic} · {video.duration} · Privacy-Enhanced Embed
                  </span>
                </button>
              )}
            </div>
          </div>

          <header>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                <strong className="text-violet-700 dark:text-violet-400">{video.topic}</strong> · {video.duration}
              </span>
              {safeExternalUrl && (
                <a
                  href={safeExternalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline dark:text-blue-400"
                >
                  <span>{isHindiLike(lang) ? 'मूल वीडियो खोलें' : 'Open Original Video'}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold leading-snug text-slate-900 dark:text-white sm:text-3xl">
              {isHindiLike(lang) ? video.titleHi : video.titleEn}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {isHindiLike(lang) ? video.summaryHi : video.summaryEn}
            </p>
          </header>

          {/* Structured Written Notes */}
          {notes.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {isHindiLike(lang) ? 'संरचित लिखित सारांश व नोट्स' : 'Structured Written Study Notes'}
              </h2>
              <ol className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {notes.map((line, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="font-mono-tabular font-bold text-violet-700 dark:text-violet-400">
                      0{i + 1}.
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>

        {/* Right Sidebar: Timestamp Chapters + Cross-Linked Content */}
        <aside className="space-y-6 md:col-span-4">
          {video.chapters.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {isHindiLike(lang) ? 'टाइमस्टैम्प चैप्टर्स' : 'Timestamp Chapters'}
              </h2>
              <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {video.chapters.map((ch, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => jumpToChapter(ch.seconds)}
                    className="flex min-h-[44px] w-full items-center gap-3 py-2.5 text-left transition-colors hover:text-violet-700 dark:hover:text-violet-400"
                  >
                    <span className="font-mono-tabular text-xs font-bold text-violet-700 dark:text-violet-400">
                      {ch.time}
                    </span>
                    <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                      {isHindiLike(lang) ? ch.titleHi : ch.titleEn}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {relatedJobs.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {isHindiLike(lang) ? 'संबंधित भर्तियाँ' : 'Related Recruitments'}
              </h2>
              <div className="mt-3 space-y-3">
                {relatedJobs.map((j) => (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => navigate(`/jobs/${j.slug}`)}
                    className="flex w-full items-start gap-2.5 text-left hover:text-blue-700 dark:hover:text-blue-400"
                  >
                    <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                    <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                      {isHindiLike(lang) ? j.titleHi : j.titleEn}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {relatedCurrentAffairs.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {isHindiLike(lang) ? 'संबंधित करंट अफेयर्स' : 'Related Current Affairs'}
              </h2>
              <div className="mt-3 space-y-3">
                {relatedCurrentAffairs.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => navigate(`/current-affairs/${c.slug}`)}
                    className="flex w-full items-start gap-2.5 text-left hover:text-teal-700 dark:hover:text-teal-400"
                  >
                    <FileText className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                    <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                      {isHindiLike(lang) ? c.headlineHi : c.headlineEn}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
};
