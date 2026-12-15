import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Clock, FileCheck2, GraduationCap, Pin, Play, Sparkles, Wrench } from 'lucide-react';
import type { ExplainerVideo, JobPost } from '../../shared/types';
import { formatSafeDate } from '../../shared/utils';
import { MicroDateCaption } from '../components/MicroDateCaption';
import { ProFilterBar } from '../components/ProFilterBar';
import { RelatedReadingWidget } from '../components/RelatedReadingWidget';
import { isHindiLike, useApp } from '../context/AppContext';
import { fetchPublicJson } from '../lib/api';
import { pickNonRepeatingRelated, type RelatedReadingItem } from '../lib/relatedReading';
import { applyRouteSeo } from '../utils/seo';

interface VideosResponse {
  items: ExplainerVideo[];
  total: number;
  page: number;
  totalPages: number;
  facets: { topics: string[] };
}

const COMING_SOON_TRACKS = [
  {
    id: 'form-filling',
    icon: FileCheck2,
    tagEn: 'Form Filling Guides',
    tagHi: 'फॉर्म भरने की गाइड',
    titleEn: 'RRB, SSC & BPSC Step-by-Step Form Filling Walkthroughs',
    titleHi: 'RRB, SSC और BPSC ऑनलाइन फॉर्म भरने की स्टेप-बाय-स्टेप वीडियो गाइड',
    descEn: 'Live screen walkthroughs covering OTR registration, photo/signature sizing, and error-free submission.',
    descHi: 'OTR रजिस्ट्रेशन, फोटो-सिग्नेचर साइजिंग और बिना गलती फाइनल सबमिट की लाइव स्क्रीन वीडियो गाइड जल्द आ रही है।',
    accent: 'from-[#00122E] via-[#014F6E] to-[#007DA8]',
  },
  {
    id: 'daily-ca',
    icon: Sparkles,
    tagEn: 'Visual Current Affairs',
    tagHi: 'विज़ुअल करंट अफेयर्स',
    titleEn: 'Daily Current Affairs & Static GK Visual Explainers',
    titleHi: 'दैनिक करंट अफेयर्स और स्टैटिक जीके विज़ुअल एक्सप्लेनर्स',
    descEn: 'Concise 10-minute exam-focused daily news briefings with maps, timelines, and PYQ linkages.',
    descHi: 'नक्शों, टाइमलाइन और PYQ लिंक के साथ 10 मिनट की संक्षिप्त दैनिक समसामयिकी वीडियो सीरीज़ जल्द लॉन्च होगी।',
    accent: 'from-[#042F2E] via-[#0F766E] to-[#0284C7]',
  },
  {
    id: 'subject-pyq',
    icon: BookOpen,
    tagEn: 'Subjects & PYQs',
    tagHi: 'विषय व PYQ हल',
    titleEn: 'Physics, Polity, History & Maths PYQ Concept Walkthroughs',
    titleHi: 'Physics, Polity, History और Maths के PYQ कॉन्सेप्ट वीडियो हल',
    descEn: 'Topic-wise conceptual breakdowns paired directly with our CBT Mock Tests and Class Notes.',
    descHi: 'हमारे CBT मॉक टेस्ट और क्लास नोट्स से जुड़े अध्याय-वार कॉन्सेप्ट और PYQ हल वीडियो जल्द उपलब्ध होंगे।',
    accent: 'from-[#1E1B4B] via-[#4338CA] to-[#0284C7]',
  },
  {
    id: 'apprentice-tech',
    icon: Wrench,
    tagEn: 'Technical & Apprentice',
    tagHi: 'टेक्निकल व अप्रेंटिस',
    titleEn: 'Railway, DRDO & NAPS Apprenticeship Registration Guides',
    titleHi: 'Railway, DRDO और NAPS अप्रेंटिसशिप रजिस्ट्रेशन व ट्रेड गाइड',
    descEn: 'ITI, Diploma, and B.Tech career roadmaps covering NAPS/NATS profiles, stipends, and merit selection.',
    descHi: 'ITI, डिप्लोमा और B.Tech छात्रों के लिए NAPS/NATS प्रोफ़ाइल, स्टाइपेंड और मेरिट चयन की संपूर्ण वीडियो गाइड।',
    accent: 'from-[#3B0764] via-[#6D28D9] to-[#007DA8]',
  },
];

export const VideosPage: React.FC = () => {
  const { navigate, lang, liveDataVersion } = useApp();
  const isHi = isHindiLike(lang);
  const [topic, setTopic] = useState('all');
  const [sort, setSort] = useState('latest');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<VideosResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});
  const [relatedJobs, setRelatedJobs] = useState<JobPost[]>([]);

  useEffect(() => {
    applyRouteSeo({
      title: 'Explainer Videos Library — Form Filling, Daily CA & Exam Prep Walkthroughs',
      description:
        'Free step-by-step video walkthroughs with timestamp chapters, written study notes, and official job links for SSC, RRB Railway, BPSC, Banking & Technical exams.',
      canonicalPath: '/videos',
      keywords: 'Form Filling Video Guide, Daily Current Affairs Videos, RRB SSC PYQ Video Solutions, NextGenEra AI Cyber',
    });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    if (!data) setLoading(true);
    const qs = new URLSearchParams({ topic, sort, search, page: String(page), limit: '12' });
    fetchPublicJson<VideosResponse>(`/api/public/videos?${qs.toString()}`, controller.signal)
      .then((res) => setData(res))
      .catch(() => undefined)
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [topic, sort, search, page, liveDataVersion]);

  useEffect(() => {
    const controller = new AbortController();
    fetchPublicJson<{ items?: JobPost[] }>('/api/public/jobs?limit=20&sort=latest', controller.signal)
      .then((res) => {
        if (Array.isArray(res?.items)) setRelatedJobs(res.items);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [liveDataVersion]);

  const resetFilters = () => {
    setTopic('all');
    setSort('latest');
    setSearch('');
    setPage(1);
  };

  const topicTabs = useMemo(
    () => [
      { id: 'all', label: isHi ? 'सभी विषय' : 'All Topics' },
      ...(data?.facets.topics || []).map((tp) => ({ id: tp, label: tp })),
    ],
    [isHi, data]
  );

  const sortOptions = useMemo(
    () => [
      { value: 'latest', label: isHi ? 'नवीनतम पहले' : 'Newest First' },
      { value: 'most_chapters', label: isHi ? 'सर्वाधिक चैप्टर्स' : 'Most Chapters' },
      { value: 'updated', label: isHi ? 'हाल ही में अपडेट' : 'Recently Updated' },
      { value: 'oldest', label: isHi ? 'पुराने पहले' : 'Oldest First' },
    ],
    [isHi]
  );

  const discoveryItems = useMemo<RelatedReadingItem[]>(() => {
    const pool = relatedJobs.map((j) => ({
      slug: j.slug,
      href: `/jobs/${j.slug}`,
      titleEn: j.titleEn,
      titleHi: j.titleHi,
      category: j.organizationEn,
      dateLabel: formatSafeDate(j.lastDate, lang),
    }));
    return pickNonRepeatingRelated({
      candidates: pool,
      currentSlug: 'videos-hub',
      count: 4,
      slotKey: 'videos-explore-strip',
      markAsShown: false,
    });
  }, [relatedJobs, lang]);

  const hasActiveFilter = topic !== 'all' || Boolean(search.trim());

  return (
    <div className="mx-auto max-w-7xl overflow-x-clip px-4 py-6 sm:px-6 md:py-8">
      <div className="mb-5">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          {isHi ? 'एक्सप्लेनर वीडियो लाइब्रेरी (Explainer Videos)' : 'Explainer Videos Library'}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {isHi
            ? 'टाइमस्टैम्प चैप्टर्स, लिखित नोट्स और संबंधित भर्ती लिंक्स के साथ सत्यापित वीडियो मार्गदर्शन'
            : 'Structured walkthroughs with timestamp chapters, written study notes, and linked official notifications.'}
        </p>
      </div>

      {/* Show filter bar when real videos exist or when user filtered */}
      {((data && data.items.length > 0) || hasActiveFilter) && (
        <ProFilterBar
          accent="violet"
          lang={lang}
          search={search}
          searchPlaceholder={isHi ? 'वीडियो विषय या शीर्षक खोजें...' : 'Search explainer videos...'}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          tabs={topicTabs}
          activeTab={topic}
          onTabChange={(tp) => {
            setTopic(tp);
            setPage(1);
          }}
          sortOptions={sortOptions}
          sortValue={sort}
          onSortChange={(v) => {
            setSort(v);
            setPage(1);
          }}
          totalCount={data?.total}
          loading={loading}
          onResetAll={resetFilters}
        />
      )}

      <div className="mt-6">
        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-72 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
            ))}
          </div>
        ) : !data || data.items.length === 0 ? (
          hasActiveFilter ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              <p>{isHi ? 'इस फ़िल्टर के लिए कोई वीडियो नहीं मिला।' : 'No explainer videos match your filter.'}</p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800 cursor-pointer"
              >
                {isHi ? 'फ़िल्टर रीसेट करें' : 'Reset Filters'}
              </button>
            </div>
          ) : (
            /* Clean Branded "Coming Soon" Preview Cards (Zero Broken Embeds / Zero Placeholders) */
            <div className="space-y-6" data-testid="videos-coming-soon-grid">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-200/80 bg-cyan-50/50 px-5 py-4 dark:border-cyan-900/50 dark:bg-cyan-950/25">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#007DA8] text-white">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {isHi
                        ? 'वीडियो एक्सप्लेनर सीरीज़ — Coming Soon'
                        : 'Verified Video Explainer Series — Coming Soon'}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
                      {isHi
                        ? 'हमारी टीम आधिकारिक फॉर्म गाइड, डेली करंट अफेयर्स और सब्जेक्ट PYQ एक्सप्लेनर वीडियो तैयार कर रही है। तब तक आप हमारे फ्री CBT मॉक टेस्ट और जॉब्स हब का उपयोग करें।'
                        : 'Our editorial team is preparing authentic form-filling walkthroughs, daily briefings, and subject PYQ explainers. Meanwhile, explore our Jobs Hub & Exam Prep.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/current-affairs')}
                  className="shrink-0 rounded-lg bg-[#007DA8] px-4 py-2 text-xs font-bold text-white hover:bg-[#006285] cursor-pointer"
                >
                  {isHi ? 'एग्ज़ाम प्रेप खोलें →' : 'Explore Exam Prep →'}
                </button>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                {COMING_SOON_TRACKS.map((card) => {
                  const Icon = card.icon;
                  return (
                    <article
                      key={card.id}
                      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div
                        className={`relative flex aspect-[16/7] flex-col justify-between bg-gradient-to-br p-5 text-white ${card.accent}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-white/15 px-2.5 py-1 text-[11px] font-bold tracking-wide text-white backdrop-blur-xs">
                            <Icon className="h-3.5 w-3.5 text-[#01E8FC]" />
                            <span>{isHi ? card.tagHi : card.tagEn}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-400/95 px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-950">
                            <Clock className="h-3 w-3" />
                            <span>Coming Soon</span>
                          </span>
                        </div>
                        <p className="font-display text-base font-extrabold leading-snug text-white sm:text-lg">
                          {isHi ? card.titleHi : card.titleEn}
                        </p>
                      </div>

                      <div className="p-4 sm:p-5">
                        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
                          {isHi ? card.descHi : card.descEn}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )
        ) : (
          <>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {data.items.map((vid) => {
                const showImg = Boolean(vid.thumbnailUrl) && !failedThumbs[vid.id];
                return (
                  <article
                    key={vid.id}
                    className="card-perf min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-violet-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-700"
                  >
                    <a
                      href={`/videos/${vid.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/videos/${vid.slug}`);
                      }}
                      className="group relative block aspect-video w-full overflow-hidden bg-slate-900 text-left"
                    >
                      {showImg ? (
                        <img
                          src={vid.thumbnailUrl}
                          alt={isHi ? vid.titleHi : vid.titleEn}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() => setFailedThumbs((prev) => ({ ...prev, [vid.id]: true }))}
                          className="h-full w-full object-cover opacity-85 transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="absolute inset-0 bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#4C1D95]" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/25 to-transparent" />
                      {vid.pinned && (
                        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-md bg-amber-500/95 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                          <Pin className="h-3 w-3" />
                          {isHi ? 'पिन' : 'PINNED'}
                        </span>
                      )}
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/95 text-[#0F172A] shadow-md transition-transform group-hover:scale-105">
                          <Play className="ml-0.5 h-5 w-5 fill-current" />
                        </span>
                        <span className="mt-2.5 rounded-md bg-slate-950/70 px-2.5 py-1 font-mono-tabular text-xs font-semibold text-blue-100">
                          {vid.topic} · {vid.duration}
                        </span>
                      </div>
                    </a>

                    <div className="p-4">
                      <h2 className="text-base font-bold leading-snug text-slate-900 dark:text-white">
                        <a
                          href={`/videos/${vid.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/videos/${vid.slug}`);
                          }}
                          className="block text-left hover:text-violet-700 dark:hover:text-violet-400"
                        >
                          {isHi ? vid.titleHi : vid.titleEn}
                        </a>
                      </h2>
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {isHi ? vid.summaryHi : vid.summaryEn}
                      </p>
                      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                        {vid.chapters.length} {isHi ? 'चैप्टर्स' : 'Chapters'} · {vid.writtenNotesEn.length}{' '}
                        {isHi ? 'लिखित नोट्स' : 'Written Notes'}
                      </p>
                      <MicroDateCaption date={vid.publishedAt || vid.createdAt} fallbackDate={vid.updatedAt} lang={lang} />
                    </div>
                  </article>
                );
              })}
            </div>

            {data.totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                >
                  {isHi ? 'पिछला' : 'Previous'}
                </button>
                <span className="font-mono-tabular text-xs text-slate-500">
                  {page} / {data.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= data.totalPages}
                  onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                  className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                >
                  {isHi ? 'अगला' : 'Next'}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Anti-Repeat Discovery Strip below Videos */}
      {discoveryItems.length > 0 && (
        <RelatedReadingWidget
          variant="strip"
          items={discoveryItems}
          lang={lang}
          onNavigate={navigate}
          headingMix="ये भी पढ़ें — ताज़ा भर्तियाँ और अपडेट्स"
          headingHi="ये भी पढ़ें"
          headingEn="Read Also — Latest Recruitments"
          className="mt-8"
        />
      )}
    </div>
  );
};
