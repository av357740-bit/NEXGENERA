import type { Request } from 'express';
import { AI_HUB_SUBJECTS } from '../../shared/v30AiHubCatalog';
import { BRAND_NAME, BRAND_TAGLINE_EN } from '../../shared/version';
import type { PortalDataStore } from './dataStore';

function escapeHtml(input: string): string {
  return (input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(input: string): string {
  return (input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function resolveSiteOrigin(req: Request): string {
  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl && envUrl !== 'MY_APP_URL') return envUrl.replace(/\/+$/, '');
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

export const PORTAL_CORE_FAQS: ReadonlyArray<{ qEn: string; qHi: string; aEn: string; aHi: string }> = [
  {
    qEn: 'Is NextGenEra AI Cyber completely free for Govt Jobs, PYQ Mock Tests, and AI learning?',
    qHi: 'क्या NextGenEra AI Cyber पर सरकारी नौकरियाँ, PYQ मॉक टेस्ट और Free AI Hub पूरी तरह मुफ्त हैं?',
    aEn: 'Yes. NextGenEra AI Cyber is 100% free with zero paywalls — offering verified Govt, Private, Technical & Apprenticeship Jobs, Daily Current Affairs (15–20 high-value exam items), NCERT Subject Notes, authentic TCS iON style PYQ Mock Tests, and 50+ Free AI Models with 520+ learning topics.',
    aHi: 'हाँ, NextGenEra AI Cyber 100% निशुल्क है। यहाँ सरकारी, प्राइवेट, टेक्निकल व अप्रेंटिसशिप भर्तियाँ, रोज़ाना 15–20 उच्च-स्तरीय करंट अफेयर्स, NCERT अध्याय, असली PYQ मॉक टेस्ट और 50+ फ्री AI मॉडल्स के 520+ टॉपिक्स बिल्कुल मुफ्त मिलते हैं।',
  },
  {
    qEn: 'Are the Job Notifications and PYQ Mock Test questions verified from official sources?',
    qHi: 'क्या यहाँ दी गई भर्ती सूचनाएँ और PYQ मॉक टेस्ट के प्रश्न आधिकारिक स्रोतों से सत्यापित होते हैं?',
    aEn: 'Every job post links directly to the official recruitment board website, official PDF notification, and direct apply portal. Every PYQ mock test question includes its authentic exam name, date/shift tag, and source link.',
    aHi: 'हर भर्ती पोस्ट में सीधे आधिकारिक बोर्ड वेबसाइट, नोटिफिकेशन PDF और ऑनलाइन अप्लाई लिंक दिए जाते हैं। हर PYQ मॉक टेस्ट प्रश्न के साथ परीक्षा का नाम, तिथि/शिफ्ट और प्रामाणिक स्रोत लिंक मौजूद होता है।',
  },
  {
    qEn: 'Which Indian & Global Free AI tools can I learn in the Free AI Hub?',
    qHi: 'Free AI Hub में मैं कौन-कौन से भारतीय और ग्लोबल फ्री AI टूल्स सीख सकता हूँ?',
    aEn: 'You can explore 50+ verified free-tier AI platforms including Indian AI models (Sarvam AI/Indus, Krutrim, BharatGen, Gnani AI, Adral AI, Atomeus AI) and Global leaders (Gemini, ChatGPT, Claude, DeepSeek, Perplexity, Qwen, Kimi, Grok, Hugging Face, Ollama) plus 520+ step-by-step guides.',
    aHi: 'आप 50+ वेरिफाइड फ्री AI टूल्स सीख सकते हैं जिनमें भारतीय AI (Sarvam AI/Indus, Krutrim, BharatGen, Gnani AI, Adral AI, Atomeus AI) और ग्लोबल AI (Gemini, ChatGPT, Claude, DeepSeek, Perplexity, Qwen, Kimi, Ollama) तथा 520+ स्टेप-बाय-स्टेप गाइड शामिल हैं।',
  },
  {
    qEn: 'Does NextGenEra AI Cyber work offline on mobile phones and slow internet?',
    qHi: 'क्या NextGenEra AI Cyber मोबाइल और धीमे इंटरनेट या ऑफलाइन मोड में भी काम करता है?',
    aEn: 'Yes. Built as a lightweight Progressive Web App (PWA) with local caching and offline bookmarks, you can read saved Jobs, Current Affairs, Exam Notes, and AI Hub guides smoothly even offline.',
    aHi: 'जी हाँ, यह एक हल्का PWA (Progressive Web App) है जिसमें लोकल कैशिंग और ऑफलाइन बुकमार्क्स की सुविधा है — धीमे नेटवर्क या बिना इंटरनेट के भी सेव किए गए नोट्स व गाइड्स आसानी से पढ़े जा सकते हैं।',
  },
];

function buildBreadcrumbList(origin: string, items: Array<{ name: string; path: string }>): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${origin}${item.path === '/' ? '' : item.path}`,
    })),
  };
}

function buildFaqSchema(faqs: ReadonlyArray<{ qEn: string; aEn: string }>): Record<string, unknown> {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.qEn,
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.aEn,
      },
    })),
  };
}

/**
 * Generates Dynamic Meta Tags + Rich @graph Schema.org JSON-LD
 * (Organization, WebSite+SearchAction, WebApplication, JobPosting, NewsArticle,
 * Course, VideoObject, ItemList, BreadcrumbList, FAQPage) for maximum Google SEO.
 */
export function buildDynamicSeoHead(
  pathname: string,
  origin: string,
  store: PortalDataStore,
  query: Record<string, string> = {}
): { headHtml: string; title: string; description: string; crawlerFallbackHtml: string } {
  const settings = store.getSettings();
  const brand = settings.brandName || BRAND_NAME;
  const modelsCount = store.getAiHubModels().length;
  const topicsCount = store.getAiHubTopics().length;

  let title = `${brand} — Govt Jobs, PYQ Mocks & Free AI Hub`;
  let description = `100% Verified Hindi-English Portal: Sarkari & Private Jobs, Admit Cards, Results, Daily Current Affairs, PYQ Mock Tests & Free AI Hub (${modelsCount}+ AI Models, ${topicsCount}+ Topics).`;
  let keywords =
    'NextGenEra AI Cyber, Sarkari Result, Latest Govt Jobs India, Private Jobs, Technical Jobs, Apprenticeship, Daily Current Affairs Hindi, PYQ Mock Test, NCERT Notes, Free AI Hub, Sarvam AI, Krutrim, Free AI Tools';
  let ogType = 'website';
  let ogImage = `${origin}/og-brand.png`;
  let canonicalUrl = `${origin}${pathname === '/' ? '' : pathname}`;

  const organizationNode: Record<string, unknown> = {
    '@type': 'Organization',
    '@id': `${origin}/#organization`,
    name: brand,
    url: origin,
    logo: {
      '@type': 'ImageObject',
      url: `${origin}/pwa-512x512.png`,
    },
    description: settings.taglineEn || BRAND_TAGLINE_EN,
  };

  const websiteNode: Record<string, unknown> = {
    '@type': 'WebSite',
    '@id': `${origin}/#website`,
    name: brand,
    url: origin,
    inLanguage: ['en-IN', 'hi-IN'],
    publisher: { '@id': `${origin}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${origin}/search?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };

  const graph: Array<Record<string, unknown>> = [organizationNode, websiteNode];
  let crawlerSections: string[] = [];

  // 1. HOME / DASHBOARD
  if (pathname === '/' || pathname === '') {
    const topJobs = store.getAllJobs(false).slice(0, 12);
    const topCa = store.getAllCurrentAffairs(false).slice(0, 8);
    const subjects = store.getExamSubjects(false).slice(0, 12);
    graph.push(
      {
        '@type': 'WebApplication',
        name: brand,
        url: origin,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'All',
        inLanguage: ['en-IN', 'hi-IN'],
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
        description,
      },
      {
        '@type': 'ItemList',
        name: 'Latest Verified Recruitments & Exam Updates',
        itemListElement: topJobs.slice(0, 10).map((j, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: j.titleEn,
          url: `${origin}/jobs/${j.slug}`,
        })),
      },
      buildFaqSchema(PORTAL_CORE_FAQS)
    );

    crawlerSections = [
      `<h1>${escapeHtml(brand)} — Verified Govt &amp; Private Jobs, Daily Current Affairs, PYQ Mock Tests &amp; Free AI Hub</h1>`,
      `<p>${escapeHtml(description)}</p>`,
      `<nav aria-label="Primary Sections"><a href="/jobs">Govt &amp; Private Jobs Hub</a> | <a href="/exam-prep">Exam Prep &amp; PYQ Mock Tests</a> | <a href="/current-affairs">Daily Current Affairs</a> | <a href="/ai-hub">Free AI Hub (${modelsCount}+ Models, ${topicsCount}+ Topics)</a> | <a href="/videos">Explainer Videos</a></nav>`,
      `<h2>Latest Verified Recruitments</h2><ul>${topJobs
        .map(
          (j) =>
            `<li><a href="/jobs/${escapeHtml(j.slug)}">${escapeHtml(j.titleEn)} (${escapeHtml(j.organizationEn)} · ${escapeHtml(j.totalVacancies)})</a></li>`
        )
        .join('')}</ul>`,
      `<h2>Daily High-Value Current Affairs</h2><ul>${topCa
        .map((c) => `<li><a href="/current-affairs/${escapeHtml(c.slug)}">${escapeHtml(c.headlineEn)}</a></li>`)
        .join('')}</ul>`,
      `<h2>NCERT &amp; Competitive Exam Subjects</h2><ul>${subjects
        .map((s) => `<li><a href="/exam-prep/${escapeHtml(s.slug)}">${escapeHtml(s.nameEn)} — ${escapeHtml(s.nameHi)}</a></li>`)
        .join('')}</ul>`,
    ];
  }

  // 2. JOB DETAIL
  const jobMatch = /^\/jobs\/([^/]+)$/.exec(pathname);
  if (jobMatch) {
    const job = store.getAllJobs(false).find((j) => j.slug === jobMatch[1]);
    if (job) {
      title = `${job.titleEn} (${job.totalVacancies || 'Notification'}) | ${brand}`.slice(0, 72);
      description = `${job.organizationEn} — ${job.totalVacancies}. Last Date: ${job.lastDate}. ${job.summaryEn}`.slice(0, 160);
      keywords = `${job.titleEn}, ${job.organizationEn}, ${job.category}, ${job.state}, ${job.qualification}, Sarkari Job, Official Notification`;
      ogType = 'article';
      if (job.imageUrl && /^https?:\/\//i.test(job.imageUrl)) {
        ogImage = job.imageUrl;
      }
      graph.push(
        {
          '@type': job.type === 'latest_blog' ? 'Article' : 'JobPosting',
          title: job.titleEn,
          headline: job.titleEn,
          description: `${job.summaryEn} ${job.overviewEn || ''}`.slice(0, 1500),
          image: ogImage,
          directApply: Boolean(job.applyOnlineUrl),
          employmentType: job.sector === 'apprenticeship' ? 'INTERN' : 'FULL_TIME',
          identifier: {
            '@type': 'PropertyValue',
            name: job.organizationEn,
            value: job.advtNo || job.slug,
          },
          author: { '@type': 'Person', name: job.authorName || 'Pravej Ahmad' },
          datePosted: job.publishedAt || job.createdAt,
          datePublished: job.publishedAt || job.createdAt,
          dateModified: job.updatedAt,
          validThrough: /^\d{4}-\d{2}-\d{2}$/.test(job.lastDate) ? `${job.lastDate}T23:59:59+05:30` : undefined,
          hiringOrganization: {
            '@type': 'Organization',
            name: job.organizationEn,
            sameAs: job.officialWebsiteUrl || origin,
          },
          applicantLocationRequirements: { '@type': 'Country', name: 'India' },
          jobLocation: {
            '@type': 'Place',
            address: {
              '@type': 'PostalAddress',
              addressLocality: job.state || 'India',
              addressRegion: job.state || 'All India',
              addressCountry: 'IN',
            },
          },
        },
        buildBreadcrumbList(origin, [
          { name: 'Home', path: '/' },
          { name: 'Jobs Hub', path: '/jobs' },
          { name: job.titleEn, path: `/jobs/${job.slug}` },
        ])
      );
      if (job.faqs && job.faqs.length > 0) {
        graph.push(
          buildFaqSchema(job.faqs.map((f) => ({ qEn: f.questionEn, aEn: f.answerEn })))
        );
      }
      crawlerSections = [
        `<article><h1>${escapeHtml(job.titleEn)}</h1><p>${escapeHtml(job.titleHi)}</p><p><strong>Organization:</strong> ${escapeHtml(job.organizationEn)} | <strong>Vacancies:</strong> ${escapeHtml(job.totalVacancies)} | <strong>Last Date:</strong> ${escapeHtml(job.lastDate)} | <strong>Qualification:</strong> ${escapeHtml(job.qualification)}</p><p>${escapeHtml(job.summaryEn)}</p><p>${escapeHtml(job.summaryHi)}</p></article>`,
      ];
    }
  } else if (pathname === '/jobs') {
    const sector = (query.sector || 'govt').toLowerCase();
    const sectorLabels: Record<string, { title: string; desc: string }> = {
      govt: {
        title: `Govt Jobs Hub — New Recruitments, Admit Cards & Results | ${brand}`,
        desc: 'Latest verified Sarkari Naukri, New Recruitment notifications, Upcoming calendars, Offline forms, Admit Cards, Answer Keys, Results & Sarkari Yojana across India.',
      },
      private: {
        title: `Private Jobs Hub — IT, Banking, Remote WFH & Walk-In Drives | ${brand}`,
        desc: 'Verified Private Jobs in India: IT & Software, Banking & Finance, Remote Work-From-Home, Freshers Hiring, Core Engineering & Walk-In Drives.',
      },
      technical: {
        title: `Technical Jobs Hub — B.Tech, Diploma JE, ITI & PSU Tech | ${brand}`,
        desc: 'Verified Technical Recruitments for Engineering, B.Tech, Diploma Junior Engineer (JE), ITI Technician, ISRO, DRDO, RRB ALP & PSU Tech vacancies.',
      },
      apprenticeship: {
        title: `Apprenticeship Hub — NATS, NAPS, Railway & PSU Apprentices | ${brand}`,
        desc: 'Verified Govt & Private Apprenticeship openings: Railway RRC Act Apprentice, ISRO/DRDO/BEL/HAL Graduate, Diploma & ITI NATS/NAPS stipend trainings.',
      },
    };
    const meta = sectorLabels[sector] || sectorLabels.govt;
    title = meta.title;
    description = meta.desc;
    const jobsList = store.getAllJobs(false).slice(0, 20);
    graph.push(
      {
        '@type': 'CollectionPage',
        name: title,
        description,
        url: canonicalUrl,
      },
      {
        '@type': 'ItemList',
        name: 'Verified Latest Jobs & New Recruitments',
        itemListElement: jobsList.slice(0, 15).map((j, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: j.titleEn,
          url: `${origin}/jobs/${j.slug}`,
        })),
      },
      buildBreadcrumbList(origin, [
        { name: 'Home', path: '/' },
        { name: 'Jobs Hub', path: '/jobs' },
      ])
    );
    crawlerSections = [
      `<h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p><ul>${jobsList
        .map((j) => `<li><a href="/jobs/${escapeHtml(j.slug)}">${escapeHtml(j.titleEn)} — ${escapeHtml(j.organizationEn)}</a></li>`)
        .join('')}</ul>`,
    ];
  }

  // 3. CURRENT AFFAIRS DETAIL & HUB
  const caMatch = /^\/current-affairs\/([^/]+)$/.exec(pathname);
  if (caMatch) {
    const post = store.getAllCurrentAffairs(false).find((c) => c.slug === caMatch[1]);
    if (post) {
      title = `${post.headlineEn} | Daily Current Affairs | ${brand}`.slice(0, 72);
      description = (post.summaryEn || post.headlineEn).slice(0, 160);
      keywords = `${post.headlineEn}, ${post.category}, Daily Current Affairs ${post.date}, UPSC SSC Railway Current Affairs Hindi`;
      ogType = 'article';
      if (post.imageUrl && /^https?:\/\//i.test(post.imageUrl)) ogImage = post.imageUrl;
      graph.push(
        {
          '@type': 'NewsArticle',
          headline: post.headlineEn,
          alternativeHeadline: post.headlineHi,
          datePublished: post.publishedAt || post.date,
          dateModified: post.updatedAt,
          articleSection: post.category,
          inLanguage: ['en-IN', 'hi-IN'],
          description: post.summaryEn,
          image: ogImage,
          mainEntityOfPage: canonicalUrl,
          author: { '@type': 'Organization', name: brand },
          publisher: { '@id': `${origin}/#organization` },
        },
        buildBreadcrumbList(origin, [
          { name: 'Home', path: '/' },
          { name: 'Current Affairs', path: '/current-affairs' },
          { name: post.headlineEn, path: `/current-affairs/${post.slug}` },
        ])
      );
      crawlerSections = [
        `<article><h1>${escapeHtml(post.headlineEn)}</h1><h2>${escapeHtml(post.headlineHi)}</h2><p>${escapeHtml(post.summaryEn)}</p><p>${escapeHtml(post.summaryHi)}</p></article>`,
      ];
    }
  } else if (pathname === '/current-affairs') {
    title = `Daily Current Affairs (15–20 High-Value Exam Items) | ${brand}`;
    description = `Daily verified Hindi-English Current Affairs for UPSC, SSC, Railway RRB, Banking & State PCS — strictly 15–20 high-impact exam news with MCQs & PYQ links.`;
    const caList = store.getAllCurrentAffairs(false).slice(0, 20);
    graph.push(
      {
        '@type': 'CollectionPage',
        name: title,
        description,
        url: canonicalUrl,
      },
      {
        '@type': 'ItemList',
        name: 'Latest High-Value Daily Current Affairs',
        itemListElement: caList.slice(0, 15).map((c, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: c.headlineEn,
          url: `${origin}/current-affairs/${c.slug}`,
        })),
      },
      buildBreadcrumbList(origin, [
        { name: 'Home', path: '/' },
        { name: 'Current Affairs', path: '/current-affairs' },
      ])
    );
    crawlerSections = [
      `<h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p><ul>${caList
        .map((c) => `<li><a href="/current-affairs/${escapeHtml(c.slug)}">${escapeHtml(c.headlineEn)}</a></li>`)
        .join('')}</ul>`,
    ];
  }

  // 4. EXAM PREP & INDIVIDUAL SUBJECTS
  const subjectMatch = /^\/exam-prep\/([^/]+)$/.exec(pathname);
  if (subjectMatch) {
    const subj = store.getExamSubjects(false).find((s) => s.slug === subjectMatch[1]);
    if (subj) {
      title = `${subj.nameEn} (${subj.nameHi}) — NCERT Chapters, Notes & PYQ Mocks | ${brand}`.slice(0, 72);
      description = `Free ${subj.nameEn} (${subj.nameHi}) exam preparation: NCERT chapters, bilingual class notes, and authentic TCS iON PYQ mock tests for UPSC, SSC, Railway & State PCS.`.slice(0, 160);
      keywords = `${subj.nameEn}, ${subj.nameHi}, NCERT Notes Hindi, PYQ Mock Test, SSC, UPSC, Railway RRB`;
      graph.push(
        {
          '@type': 'Course',
          name: `${subj.nameEn} — ${subj.nameHi}`,
          description,
          url: canonicalUrl,
          isAccessibleForFree: true,
          inLanguage: ['hi-IN', 'en-IN'],
          provider: { '@id': `${origin}/#organization` },
        },
        buildBreadcrumbList(origin, [
          { name: 'Home', path: '/' },
          { name: 'Exam Prep Hub', path: '/exam-prep' },
          { name: subj.nameEn, path: `/exam-prep/${subj.slug}` },
        ])
      );
      crawlerSections = [
        `<h1>${escapeHtml(subj.nameEn)} — ${escapeHtml(subj.nameHi)}</h1><p>${escapeHtml(description)}</p>`,
      ];
    }
  } else if (pathname === '/exam-prep') {
    const subjects = store.getExamSubjects(false);
    title = `Exam Prep Hub — NCERT Subjects, PYQ Mock Tests & Class Notes | ${brand}`;
    description = `Free bilingual Exam Prep for UPSC, SSC, Railway RRB, Banking & State PCS: 15–20 Daily Current Affairs, NCERT chapters, YouTube Class Notes & TCS iON PYQ Mock Tests.`;
    graph.push(
      {
        '@type': 'EducationalOrganization',
        name: `${brand} Exam Prep Hub`,
        description,
        url: canonicalUrl,
      },
      {
        '@type': 'ItemList',
        name: 'Competitive Exam Subjects',
        itemListElement: subjects.map((s, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: `${s.nameEn} (${s.nameHi})`,
          url: `${origin}/exam-prep/${s.slug}`,
        })),
      },
      buildBreadcrumbList(origin, [
        { name: 'Home', path: '/' },
        { name: 'Exam Prep Hub', path: '/exam-prep' },
      ])
    );
    crawlerSections = [
      `<h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p><ul>${subjects
        .map((s) => `<li><a href="/exam-prep/${escapeHtml(s.slug)}">${escapeHtml(s.nameEn)} (${escapeHtml(s.nameHi)})</a></li>`)
        .join('')}</ul>`,
    ];
  }

  // 5. FREE AI HUB
  if (pathname === '/ai-hub' || pathname.startsWith('/ai-hub/')) {
    const models = store.getAiHubModels();
    const tab = (query.tab || '').toLowerCase();
    if (tab === 'models' || tab === 'topics' || tab === 'recipes') {
      canonicalUrl = `${origin}/ai-hub?tab=${tab}`;
    }
    if (tab === 'recipes') {
      title = `Free AI Playbooks & Zero-Cost Recipes (Hindi-English) | ${brand}`;
      description = `Step-by-step zero-cost AI playbooks in Hindi-English: Build free websites, mobile PWAs, MCP connectors, exam notes, automation & offline PC AI using 100% free AI tools.`;
    } else if (tab === 'models') {
      title = `${modelsCount}+ Verified Free Indian & Global AI Models | ${brand}`;
      description = `Compare ${modelsCount}+ free-tier Indian & Global AI models: Sarvam AI, Krutrim, BharatGen, Gnani AI, Gemini, Claude, ChatGPT, DeepSeek, Perplexity, Grok & Ollama.`;
    } else if (tab === 'topics') {
      title = `${topicsCount}+ Free AI Learning Topics (10 Subjects) | ${brand}`;
      description = `Structured ${topicsCount}+ free AI learning roadmap across 10 practical subjects with Beginner, Intermediate & Advanced guides in easy Hindi-English Mix.`;
    } else {
      title = `Free AI Hub (${modelsCount}+ Indian & Global AI Models & ${topicsCount}+ Topics) | ${brand}`;
      description = `Learn everything FREE with AI in Hindi-English: ${modelsCount}+ verified AI models (Sarvam AI, Krutrim, BharatGen, Gemini, Claude, ChatGPT, DeepSeek) & ${topicsCount}+ practical guides.`;
    }
    keywords =
      'Free AI Hub, Sarvam AI, Krutrim AI, BharatGen, Gnani AI, Free AI Tools India, Learn AI Free Hindi, Prompt Engineering, MCP Connectors, Free Website with AI, 520 AI Topics, Free AI Playbooks';
    graph.push(
      {
        '@type': 'Course',
        name: 'Free AI Hub — सब कुछ फ्री में AI से सीखें',
        description,
        url: canonicalUrl,
        inLanguage: ['hi-IN', 'en-IN'],
        isAccessibleForFree: true,
        provider: { '@id': `${origin}/#organization` },
      },
      {
        '@type': 'ItemList',
        name: `${modelsCount}+ Verified Free Indian & Global AI Models`,
        itemListElement: models.slice(0, 20).map((m, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: `${m.name} (${m.country})`,
          url: `${origin}/ai-hub?tab=models`,
        })),
      },
      buildBreadcrumbList(origin, [
        { name: 'Home', path: '/' },
        { name: 'Free AI Hub', path: '/ai-hub' },
      ]),
      buildFaqSchema(PORTAL_CORE_FAQS.slice(2, 4))
    );
    crawlerSections = [
      `<h1>Free AI Hub — सब कुछ फ्री में AI से सीखें (${modelsCount}+ Models &amp; ${topicsCount}+ Topics)</h1><p>${escapeHtml(description)}</p><h2>Featured Indian &amp; Global AI Models</h2><ul>${models
        .slice(0, 24)
        .map((m) => `<li><strong>${escapeHtml(m.name)}</strong> (${escapeHtml(m.country)}) — ${escapeHtml(m.taglineEn)}</li>`)
        .join('')}</ul><h2>10 AI Subjects (${topicsCount}+ Free Learning Topics)</h2><ul>${AI_HUB_SUBJECTS.map(
        (s) => `<li><a href="/ai-hub?tab=topics&amp;subject=${escapeHtml(s.slug)}">${escapeHtml(s.titleEn)} — ${escapeHtml(s.titleHi)}</a></li>`
      ).join('')}</ul>`,
    ];
  }

  // 6. VIDEOS
  const vidMatch = /^\/videos\/([^/]+)$/.exec(pathname);
  if (vidMatch) {
    const vid = store.getAllVideos(false).find((v) => v.slug === vidMatch[1]);
    if (vid) {
      title = `${vid.titleEn} | Explainer Videos | ${brand}`.slice(0, 72);
      description = (vid.summaryEn || vid.titleEn).slice(0, 160);
      ogType = 'video.other';
      if (vid.thumbnailUrl && /^https?:\/\//i.test(vid.thumbnailUrl)) ogImage = vid.thumbnailUrl;
      graph.push(
        {
          '@type': 'VideoObject',
          name: vid.titleEn,
          description: vid.summaryEn,
          uploadDate: vid.publishedAt || vid.createdAt,
          contentUrl: vid.videoUrl,
          thumbnailUrl: ogImage,
        },
        buildBreadcrumbList(origin, [
          { name: 'Home', path: '/' },
          { name: 'Videos', path: '/videos' },
          { name: vid.titleEn, path: `/videos/${vid.slug}` },
        ])
      );
      crawlerSections = [`<article><h1>${escapeHtml(vid.titleEn)}</h1><p>${escapeHtml(vid.summaryEn)}</p></article>`];
    }
  } else if (pathname === '/videos') {
    title = `Explainer Videos & Study Notes Library | ${brand}`;
    description = `Watch curated Hindi-English explainer videos with written study notes for Sarkari forms, exam strategy, and competitive subjects.`;
    graph.push(
      buildBreadcrumbList(origin, [
        { name: 'Home', path: '/' },
        { name: 'Explainer Videos', path: '/videos' },
      ])
    );
  }

  // 7. DYNAMIC MODULES
  const modEntryMatch = /^\/m\/([^/]+)\/([^/]+)$/.exec(pathname);
  if (modEntryMatch) {
    const mod = store.getModules(true).find((m) => m.key === modEntryMatch[1]);
    const entry = store.getDynamicEntries(modEntryMatch[1], false).find((e) => e.slug === modEntryMatch[2]);
    if (mod && entry) {
      title = `${entry.titleEn} | ${mod.titleEn} | ${brand}`.slice(0, 72);
      description = (entry.summaryEn || entry.titleEn).slice(0, 160);
      ogType = 'article';
      graph.push(
        {
          '@type': 'Article',
          headline: entry.titleEn,
          description: entry.summaryEn,
          datePublished: entry.publishedAt || entry.createdAt,
          dateModified: entry.updatedAt,
          articleSection: mod.titleEn,
          image: ogImage,
          publisher: { '@id': `${origin}/#organization` },
        },
        buildBreadcrumbList(origin, [
          { name: 'Home', path: '/' },
          { name: mod.titleEn, path: `/m/${mod.key}` },
          { name: entry.titleEn, path: `/m/${mod.key}/${entry.slug}` },
        ])
      );
      crawlerSections = [`<article><h1>${escapeHtml(entry.titleEn)}</h1><p>${escapeHtml(entry.summaryEn)}</p></article>`];
    }
  } else {
    const modMatch = /^\/m\/([^/]+)$/.exec(pathname);
    if (modMatch) {
      const mod = store.getModules(true).find((m) => m.key === modMatch[1]);
      if (mod) {
        title = `${mod.titleEn} | ${brand}`;
        description = (mod.descriptionEn || `${mod.titleEn} — ${brand}`).slice(0, 160);
        graph.push(
          {
            '@type': 'CollectionPage',
            name: mod.titleEn,
            description: mod.descriptionEn,
            url: canonicalUrl,
          },
          buildBreadcrumbList(origin, [
            { name: 'Home', path: '/' },
            { name: mod.titleEn, path: `/m/${mod.key}` },
          ])
        );
      }
    }
  }

  const jsonLdPayload = {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
  const safeJsonLd = JSON.stringify(jsonLdPayload).replace(/</g, '\\u003c');

  const headHtml = [
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `<meta name="keywords" content="${escapeHtml(keywords)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:type" content="${escapeHtml(ogType)}" />`,
    `<meta property="og:image" content="${escapeHtml(ogImage)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />`,
    `<script type="application/ld+json">${safeJsonLd}</script>`,
  ].join('\n    ');

  const crawlerFallbackHtml =
    crawlerSections.length > 0
      ? `<noscript><main style="max-width:900px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;line-height:1.6">${crawlerSections.join(
          '\n'
        )}</main></noscript>`
      : '';

  return { headHtml, title, description, crawlerFallbackHtml };
}

export function injectDynamicSeoIntoHtml(
  html: string,
  pathname: string,
  origin: string,
  store: PortalDataStore,
  query: Record<string, string> = {}
): string {
  const { headHtml, title, description, crawlerFallbackHtml } = buildDynamicSeoHead(pathname, origin, store, query);
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);

  let out = html.includes('<!--DYNAMIC_SEO_HEAD-->')
    ? html.replace('<!--DYNAMIC_SEO_HEAD-->', headHtml)
    : html.replace('</head>', `    ${headHtml}\n  </head>`);

  if (crawlerFallbackHtml && out.includes('<!--SSR_SEO_FALLBACK-->')) {
    out = out.replace('<!--SSR_SEO_FALLBACK-->', crawlerFallbackHtml);
  } else {
    out = out.replace('<!--SSR_SEO_FALLBACK-->', '');
  }

  out = out
    .replace(/<title>[^<]*<\/title>/, `<title>${safeTitle}</title>`)
    .replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${safeTitle}" />`)
    .replace(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${safeTitle}" />`)
    .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${safeDesc}" />`)
    .replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${safeDesc}" />`)
    .replace(/<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${safeDesc}" />`);

  return out;
}

export function generateSitemapXml(origin: string, store: PortalDataStore): string {
  const today = new Date().toISOString().slice(0, 10);
  const urls: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [
    { loc: `${origin}/`, lastmod: today, changefreq: 'hourly', priority: '1.0' },
    { loc: `${origin}/jobs`, lastmod: today, changefreq: 'hourly', priority: '0.95' },
    { loc: `${origin}/jobs?sector=govt`, lastmod: today, changefreq: 'hourly', priority: '0.95' },
    { loc: `${origin}/jobs?sector=private`, lastmod: today, changefreq: 'daily', priority: '0.9' },
    { loc: `${origin}/jobs?sector=technical`, lastmod: today, changefreq: 'daily', priority: '0.9' },
    { loc: `${origin}/jobs?sector=apprenticeship`, lastmod: today, changefreq: 'daily', priority: '0.9' },
    { loc: `${origin}/exam-prep`, lastmod: today, changefreq: 'daily', priority: '0.95' },
    { loc: `${origin}/current-affairs`, lastmod: today, changefreq: 'hourly', priority: '0.95' },
    { loc: `${origin}/ai-hub`, lastmod: today, changefreq: 'daily', priority: '0.95' },
    { loc: `${origin}/ai-hub?tab=models`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
    { loc: `${origin}/ai-hub?tab=topics`, lastmod: today, changefreq: 'daily', priority: '0.9' },
    { loc: `${origin}/ai-hub?tab=recipes`, lastmod: today, changefreq: 'weekly', priority: '0.85' },
    { loc: `${origin}/videos`, lastmod: today, changefreq: 'daily', priority: '0.8' },
    { loc: `${origin}/team`, lastmod: today, changefreq: 'monthly', priority: '0.6' },
  ];

  for (const aiSubj of AI_HUB_SUBJECTS) {
    urls.push({
      loc: `${origin}/ai-hub?tab=topics&subject=${aiSubj.slug}`,
      lastmod: today,
      changefreq: 'weekly',
      priority: '0.85',
    });
  }

  for (const subj of store.getExamSubjects(false)) {
    urls.push({
      loc: `${origin}/exam-prep/${subj.slug}`,
      lastmod: (subj.updatedAt || today).slice(0, 10),
      changefreq: 'daily',
      priority: '0.85',
    });
  }

  for (const job of store.getAllJobs(false)) {
    urls.push({
      loc: `${origin}/jobs/${job.slug}`,
      lastmod: (job.updatedAt || today).slice(0, 10),
      changefreq: 'daily',
      priority: '0.85',
    });
  }
  for (const ca of store.getAllCurrentAffairs(false)) {
    urls.push({
      loc: `${origin}/current-affairs/${ca.slug}`,
      lastmod: (ca.updatedAt || today).slice(0, 10),
      changefreq: 'weekly',
      priority: '0.85',
    });
  }
  for (const vid of store.getAllVideos(false)) {
    urls.push({
      loc: `${origin}/videos/${vid.slug}`,
      lastmod: (vid.updatedAt || today).slice(0, 10),
      changefreq: 'weekly',
      priority: '0.75',
    });
  }
  for (const mod of store.getModules(true)) {
    urls.push({
      loc: `${origin}/m/${mod.key}`,
      lastmod: (mod.updatedAt || today).slice(0, 10),
      changefreq: 'daily',
      priority: '0.75',
    });
    for (const entry of store.getDynamicEntries(mod.key, false)) {
      urls.push({
        loc: `${origin}/m/${mod.key}/${entry.slug}`,
        lastmod: (entry.updatedAt || today).slice(0, 10),
        changefreq: 'weekly',
        priority: '0.75',
      });
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;
}

export function generateRobotsTxt(origin: string): string {
  return `User-agent: *
Allow: /
Disallow: /owner
Disallow: /owner/
Disallow: /api/
Disallow: /oauth/
Disallow: /mcp

User-agent: Googlebot
Allow: /

User-agent: Bingbot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: ClaudeBot
Allow: /

Sitemap: ${origin}/sitemap.xml
`;
}

/**
 * Industry-standard /llms.txt for AI Search Engines (Google AI Overviews, Perplexity, ChatGPT Search, Claude).
 */
export function generateLlmsTxt(origin: string, store: PortalDataStore): string {
  const settings = store.getSettings();
  const jobsCount = store.getAllJobs(false).length;
  const caCount = store.getAllCurrentAffairs(false).length;
  const subjects = store.getExamSubjects(false);
  const aiModels = store.getAiHubModels();
  const aiTopics = store.getAiHubTopics();

  return `# ${settings.brandName || BRAND_NAME}

> ${settings.taglineEn || BRAND_TAGLINE_EN} — 100% Free, Verified Hindi-English Mix Portal for Indian Competitive Exam Aspirants, Job Seekers, and Free AI Learners.

## Core Public Sections
- [Dashboard & Live Updates](${origin}/): Unified portal overview with urgent job deadlines, department quick-filters, daily PYQ warmup, and Free AI Hub spotlight.
- [Jobs Hub — 4 Sectors](${origin}/jobs): ${jobsCount}+ verified openings across [Govt Jobs](${origin}/jobs?sector=govt), [Private Jobs](${origin}/jobs?sector=private), [Technical Jobs](${origin}/jobs?sector=technical), and [Apprenticeship](${origin}/jobs?sector=apprenticeship). Every listing links directly to official notification PDFs and apply portals.
- [Exam Prep Hub & PYQ Mock Tests](${origin}/exam-prep): Authentic TCS iON CBT style PYQ Mock Tests (with verified exam/shift source attribution), NCERT Subject chapters, and curated YouTube Class Notes.
- [Daily Current Affairs](${origin}/current-affairs): Strictly 15–20 ultra-high-value bilingual exam Current Affairs per day (${caCount}+ archived articles) with practice MCQs.
- [Free AI Hub — सब कुछ फ्री में AI से सीखें](${origin}/ai-hub): ${aiModels.length}+ verified free-tier Indian & Global AI models ([Models Directory](${origin}/ai-hub?tab=models): Sarvam AI/Indus, Krutrim, BharatGen, Gnani AI, Adral AI, Atomeus AI, Gemini, ChatGPT, Claude, DeepSeek, Perplexity, Qwen, Ollama), a structured ${aiTopics.length}+ topic free learning roadmap ([All Topics](${origin}/ai-hub?tab=topics)), and zero-cost Hindi-English practical recipes ([Free Playbooks & Recipes](${origin}/ai-hub?tab=recipes)).
- [Explainer Videos Library](${origin}/videos): Curated video explainers with bilingual written study notes.

## Exam Prep Subjects
${subjects.map((s) => `- [${s.nameEn} (${s.nameHi})](${origin}/exam-prep/${s.slug})`).join('\n')}

## Free AI Hub 10-Subject Curriculum
${AI_HUB_SUBJECTS.map((s) => `- [${s.titleEn} — ${s.titleHi}](${origin}/ai-hub?tab=topics&subject=${s.slug})`).join('\n')}

## Feeds & Sitemaps
- XML Sitemap: ${origin}/sitemap.xml
- RSS Feed: ${origin}/feed.xml
`;
}

export function generateRssFeedXml(origin: string, store: PortalDataStore): string {
  const items: Array<{ title: string; link: string; description: string; pubDate: string; category: string }> = [];
  for (const j of store.getAllJobs(false).slice(0, 20)) {
    items.push({
      title: `${j.titleEn} (${j.totalVacancies})`,
      link: `${origin}/jobs/${j.slug}`,
      description: j.summaryEn,
      pubDate: new Date(j.publishedAt || j.updatedAt).toUTCString(),
      category: j.category,
    });
  }
  for (const c of store.getAllCurrentAffairs(false).slice(0, 15)) {
    items.push({
      title: c.headlineEn,
      link: `${origin}/current-affairs/${c.slug}`,
      description: c.summaryEn,
      pubDate: new Date(c.publishedAt || c.updatedAt).toUTCString(),
      category: `Current Affairs - ${c.category}`,
    });
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(BRAND_NAME)}</title>
    <link>${escapeXml(origin)}</link>
    <atom:link href="${escapeXml(origin)}/feed.xml" rel="self" type="application/rss+xml" />
    <description>${escapeXml(BRAND_TAGLINE_EN)}</description>
    <language>en-in</language>
${items
  .map(
    (i) => `    <item>
      <title>${escapeXml(i.title)}</title>
      <link>${escapeXml(i.link)}</link>
      <guid>${escapeXml(i.link)}</guid>
      <category>${escapeXml(i.category)}</category>
      <pubDate>${escapeXml(i.pubDate)}</pubDate>
      <description>${escapeXml(i.description)}</description>
    </item>`
  )
  .join('\n')}
  </channel>
</rss>`;
}
