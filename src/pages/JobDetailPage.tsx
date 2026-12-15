import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  ExternalLink,
  FileText,
  List,
  PlayCircle,
  Printer,
  Share2,
  Trash2,
} from 'lucide-react';
import { buildNestedJobToc, slugifyAnchorPart, type NestedTocItem } from '../../shared/currentAffairs';
import {
  DEFAULT_AUTHOR_NAME_EN,
  DEFAULT_AUTHOR_NAME_HI,
  getJobBoxMeta,
} from '../../shared/jobCategories';
import type {
  CurrentAffairPost,
  ExplainerVideo,
  JobDirectLinkRow,
  JobFaqItem,
  JobHighlightRow,
  JobPost,
  JobPostType,
  JobSalaryRow,
  SocialLinksConfig,
} from '../../shared/types';
import { formatSafeDate, getDeadlineInfo, sanitizeUrl } from '../../shared/utils';
import { DepartmentBannerImage } from '../components/DepartmentBannerImage';
import { RecentPostsWidget } from '../components/RecentPostsWidget';
import { RelatedReadingWidget } from '../components/RelatedReadingWidget';
import { isHindiLike, useApp, type Language } from '../context/AppContext';
import { useOwnerLiveEdit } from '../context/OwnerLiveEditContext';
import { fetchPublicJson } from '../lib/api';
import {
  pickNonRepeatingRelated,
  recordVisitedSlug,
  type RelatedReadingItem,
} from '../lib/relatedReading';
import { recordRecentlyViewed } from '../utils/recentlyViewed';
import { applyRouteSeo } from '../utils/seo';

interface JobDetailResponse {
  job: JobPost;
  relatedVideo: ExplainerVideo | null;
  relatedCurrentAffair: CurrentAffairPost | null;
  recentPosts?: JobPost[];
  relatedPosts?: JobPost[];
  socialLinks?: SocialLinksConfig;
}

// Nested TOC items imported from shared/currentAffairs.ts (NestedTocItem)

function getDetailSpecLabels(type: JobPostType, lang: Language) {
  const hi = isHindiLike(lang);
  switch (type) {
    case 'upcoming_recruitment':
      return {
        primary: hi ? 'संभावित पद' : 'Expected Posts',
        deadline: hi ? 'संभावित स्थिति' : 'Expected Window',
        eligibility: hi ? 'अपेक्षित आयु सीमा' : 'Expected Age Limit',
        benefit: hi ? 'अपेक्षित वेतनमान' : 'Expected Salary',
      };
    case 'latest_blog':
      return {
        primary: hi ? 'विषय दायरा' : 'Guide Scope',
        deadline: hi ? 'संदर्भ स्थिति' : 'Reference Status',
        eligibility: hi ? 'लक्षित पाठक' : 'Who Should Read',
        benefit: hi ? 'गाइड प्रकार' : 'Guide Type',
      };
    case 'sarkari_yojana':
      return {
        primary: hi ? 'लक्ष्य / कवरेज' : 'Coverage / Target',
        deadline: hi ? 'स्थिति / अंतिम तिथि' : 'Status / Deadline',
        eligibility: hi ? 'पात्रता' : 'Eligibility',
        benefit: hi ? 'लाभ / सब्सिडी' : 'Benefit / Subsidy',
      };
    case 'scholarship':
      return {
        primary: hi ? 'छात्रवृत्ति दायरा' : 'Beneficiaries / Scope',
        deadline: hi ? 'अंतिम तिथि' : 'Last Date',
        eligibility: hi ? 'पात्रता' : 'Eligibility',
        benefit: hi ? 'छात्रवृत्ति राशि' : 'Scholarship Grant',
      };
    case 'certificate':
      return {
        primary: hi ? 'सेवा दायरा' : 'Service Coverage',
        deadline: hi ? 'उपलब्धता' : 'Availability',
        eligibility: hi ? 'आवेदन पात्रता' : 'Who Can Apply',
        benefit: hi ? 'दस्तावेज़ / डिलीवरी' : 'Delivery / Document',
      };
    case 'admission':
      return {
        primary: hi ? 'सीटें / दायरा' : 'Seats / Scope',
        deadline: hi ? 'अंतिम तिथि' : 'Last Date',
        eligibility: hi ? 'आयु / मानदंड' : 'Age / Criteria',
        benefit: hi ? 'पाठ्यक्रम / प्रोग्राम' : 'Course / Program',
      };
    case 'syllabus':
      return {
        primary: hi ? 'परीक्षा दायरा' : 'Exam Scope',
        deadline: hi ? 'सत्र / तिथि' : 'Reference Cycle',
        eligibility: hi ? 'पात्रता / चरण' : 'Eligibility / Stage',
        benefit: hi ? 'पैटर्न / अंकन' : 'Pattern / Marking',
      };
    default:
      return {
        primary: hi ? 'कुल पद' : 'Total Vacancies',
        deadline: hi ? 'अंतिम तिथि' : 'Last Date',
        eligibility: hi ? 'आयु सीमा' : 'Age Limit',
        benefit: hi ? 'वेतनमान' : 'Salary',
      };
  }
}

function formatBylineDate(isoDate?: string): string {
  if (!isoDate) return '';
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return '';
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function buildSynthesizedOverview(job: JobPost, lang: Language): string {
  if (lang === 'mix') {
    if (job.overviewHi) return job.overviewHi;
    return `दोस्तों, इस आर्टिकल में हम आप सभी उम्मीदवारों का स्वागत करते हैं जो ${job.organizationHi || job.organizationEn} के अंतर्गत ${job.titleEn} की पूरी जानकारी सरल और आसान भाषा में जानना चाहते हैं। आधिकारिक नोटिफिकेशन के अनुसार इसमें कुल "${job.totalVacancies || 'नोटिफिकेशन अनुसार'}" तथा शैक्षणिक योग्यता "${job.qualification || 'ऑफिशियल नोटिस अनुसार'}" निर्धारित की गई है। इच्छुक और योग्य अभ्यर्थी ${formatSafeDate(job.lastDate, 'mix')} से पहले ऑफिशियल वेबसाइट पर पूरी जानकारी चेक करके अपना फॉर्म भर सकते हैं। नीचे हमने Important Dates, Application Fee, Salary Structure, Vacancy Details, Eligibility, Physical/Documents, Exam Pattern, Official Syllabus और Direct Apply Links सब कुछ एकदम आसान स्टेप्स में दिया है।`;
  }
  if (lang === 'hi') {
    if (job.overviewHi) return job.overviewHi;
    return `${job.organizationHi || job.organizationEn} द्वारा जारी ${job.titleEn} के अंतर्गत योग्य अभ्यर्थियों के लिए यह आधिकारिक अपडेट प्रकाशित किया गया है। इस नोटिफिकेशन में कुल दायरा/पद "${job.totalVacancies || 'नोटिफिकेशन अनुसार'}" तथा शैक्षणिक योग्यता "${job.qualification || 'आधिकारिक अधिसूचना अनुसार'}" निर्धारित की गई है। इच्छुक उम्मीदवार ${formatSafeDate(job.lastDate, 'hi')} से पहले आधिकारिक वेबसाइट पर पूरा विवरण सत्यापित करके ऑनलाइन प्रक्रिया पूरी कर सकते हैं। नीचे हमने महत्वपूर्ण तिथियाँ, आवेदन शुल्क, पात्रता, आवश्यक दस्तावेज़, चयन प्रक्रिया और सभी डायरेक्ट आधिकारिक लिंक सरल रूप में संकलित किए हैं।`;
  }
  if (job.overviewEn) return job.overviewEn;
  return `${job.organizationEn} has published this verified official announcement for ${job.titleEn}. Covering "${job.totalVacancies || 'As per Notification'}" under ${job.state}, eligible applicants meeting the qualification criteria ("${job.qualification || 'As per official notice'}") should carefully review all official dates, fee rules, age relaxations, and instructions before ${formatSafeDate(job.lastDate, 'en')}. All key highlights, step-by-step instructions, and direct verified official links are organized below for quick reference.`;
}

function buildSynthesizedDocuments(job: JobPost, lang: Language): string[] {
  if (job.requiredDocuments && job.requiredDocuments.length >= 6) return job.requiredDocuments;
  const existing = job.requiredDocuments || [];
  const defaults = isHindiLike(lang)
    ? [
        '10वीं (Matric) की मार्कशीट एवं मूल प्रमाण-पत्र (जन्मतिथि सत्यापन के लिए)।',
        '12वीं (Intermediate) की मार्कशीट एवं प्रमाण-पत्र (यदि पद हेतु लागू हो)।',
        `शैक्षणिक योग्यता प्रमाण-पत्र व मार्कशीट (${job.qualification || 'Graduation / ITI / Diploma — आधिकारिक नोटिफिकेशन अनुसार'})।`,
        'आधार कार्ड या अन्य वैध सरकारी फोटो पहचान पत्र (PAN Card / Voter ID / Driving License)।',
        'नवीनतम पासपोर्ट साइज रंगीन फोटो (सफेद/हल्के बैकग्राउंड के साथ निर्धारित साइज में)।',
        'साफ-सुथरा हस्ताक्षर (Signature) सफेद कागज पर काले/नीले पेन से स्कैन किया हुआ।',
        'जाति प्रमाण-पत्र (Caste Certificate — SC/ST/OBC-NCL, यदि आरक्षण लागू हो)।',
        'EWS प्रमाण-पत्र (आर्थिक रूप से कमजोर वर्ग के लिए, यदि लागू हो)।',
        'निवास प्रमाण-पत्र (Domicile / Residence Certificate, यदि राज्य स्तरीय भर्ती हो)।',
        'PwBD / Ex-Serviceman / अनुभव प्रमाण-पत्र (यदि लागू हो)।',
        'सक्रिय व्यक्तिगत मोबाइल नंबर और चालू ईमेल आईडी (OTP, Admit Card व Result अपडेट के लिए)।',
      ]
    : [
        'Class 10th (Matriculation) Marksheet & Passing Certificate (for Date of Birth proof).',
        'Class 12th (Intermediate) Marksheet & Certificate (wherever applicable).',
        `Required Educational Qualification Marksheets & Degree/Diploma (${job.qualification || 'As per Official Notification'}).`,
        'Valid Aadhaar Card or Government Photo Identity Proof (PAN Card / Voter ID / Driving License).',
        'Recent Passport-Size Colour Photograph in prescribed dimensions and file size.',
        'Clear Scanned Signature on white paper with black/blue ink.',
        'Valid Category / Caste Certificate (SC/ST/OBC-NCL, if applicable).',
        'EWS Income & Asset Certificate (for Economically Weaker Section candidates, if applicable).',
        'Domicile / Residence Certificate (for State-level eligibility, if applicable).',
        'PwBD / Ex-Serviceman / Experience Certificate (if applicable).',
        'Active personal Mobile Number and valid Email ID for OTR, Admit Card, and Result alerts.',
      ];
  return existing.length > 0 ? [...existing, ...defaults.slice(existing.length)] : defaults;
}

function buildSynthesizedHowToApply(job: JobPost, lang: Language): string[] {
  if (job.howToApplySteps && job.howToApplySteps.length >= 6) return job.howToApplySteps;
  const actionEn = getJobBoxMeta(job.type).actionLabelEn;
  const actionHi = getJobBoxMeta(job.type).actionLabelHi;
  if (isHindiLike(lang)) {
    return [
      `Step 1: सबसे पहले ${job.organizationHi || job.organizationEn} की आधिकारिक वेबसाइट पर जाएँ या नीचे दिए गए "Important Official Direct Links" टेबल से "${actionHi}" लिंक पर क्लिक करें।`,
      `Step 2: होमपेज पर "${job.titleEn}" (${job.advtNo || 'Latest Notification'}) का लिंक खोजें और Official Notification PDF डाउनलोड करके ध्यान से पढ़ें।`,
      'Step 3: अपनी Educational Qualification, Age Limit और Category Eligibility को आधिकारिक शर्तों से अच्छी तरह मिला लें।',
      'Step 4: यदि आप नए उम्मीदवार हैं तो One-Time Registration (OTR) / New Registration पूरा करें और मोबाइल नंबर व ईमेल पर OTP सत्यापित करें।',
      'Step 5: Registration के बाद प्राप्त Registration Number और Password की सहायता से आवेदन पोर्टल में Login करें।',
      'Step 6: Application Form में अपना नाम, पिता/माता का नाम, जन्मतिथि, पता, शैक्षणिक योग्यता और अन्य सभी विवरण सावधानी से भरें।',
      'Step 7: निर्धारित निर्देशों के अनुसार Passport Photo, Signature और आवश्यक शैक्षणिक/आरक्षण दस्तावेज़ साफ-सुथरे स्कैन करके Upload करें।',
      'Step 8: अपनी Category, Exam City Preference और Post Preference को दोबारा अच्छी तरह चेक कर लें।',
      `Step 9: यदि आवेदन शुल्क लागू है (${job.applicationFeeSummary || 'नोटिफिकेशन अनुसार'}) तो UPI / Net Banking / Debit-Credit Card से ऑनलाइन शुल्क जमा करें।`,
      'Step 10: Final Submit करने से पहले पूरे फॉर्म का Preview देखें और सफलतापूर्वक Submit होने के बाद Application Form की PDF / Printout भविष्य के लिए सुरक्षित रख लें।',
    ];
  }
  return [
    `Step 1: Visit the official portal of ${job.organizationEn} or click the "${actionEn}" button in the Important Official Direct Links table below.`,
    `Step 2: Locate the official notice link for "${job.titleEn}" (${job.advtNo || 'Official Notification'}) and download the full Notification PDF.`,
    'Step 3: Verify your Educational Qualification, Age Limit, Category Relaxations, and Syllabus criteria carefully before proceeding.',
    'Step 4: If you are a new applicant, complete One-Time Registration (OTR) using your active Mobile Number and Email ID via OTP.',
    'Step 5: Log in to the application dashboard using your generated Registration ID and Password.',
    'Step 6: Carefully enter personal details, academic records, communication address, and post/zone preferences in the form.',
    'Step 7: Upload scanned copies of your recent Photograph, Signature, and required certificates in the prescribed format.',
    'Step 8: Re-verify your Category, Date of Birth, and uploaded documents before moving to payment.',
    `Step 9: Pay the applicable Application Fee (${job.applicationFeeSummary || 'As per official notice'}) via UPI, Net Banking, or Debit/Credit Card.`,
    'Step 10: Preview the complete form, click Final Submit, and download/print the confirmation PDF for Admit Card and Document Verification.',
  ];
}

function buildSynthesizedClosingSummary(job: JobPost, lang: Language): string {
  if (isHindiLike(lang)) {
    if (job.closingSummaryHi) return job.closingSummaryHi;
    return `सारांशतः दोस्तों, इस आर्टिकल में हमने आपको ${job.titleEn} से जुड़ी सभी ज़रूरी बातें — Important Dates, Application Fee, Age Limit, Eligibility, Syllabus और Official Direct Links — एकदम आसान भाषा में समझाई हैं। अंतिम दिन की सर्वर समस्या से बचने के लिए ${formatSafeDate(job.lastDate, lang)} से पहले अपना काम पूरा कर लें और ताज़ा अपडेट्स के लिए NextGenEra AI Cyber पर नियमित विज़िट करते रहें।`;
  }
  if (job.closingSummaryEn) return job.closingSummaryEn;
  return `In summary, all verified highlights, dates, fee details, eligibility rules, document checklist, official syllabus, and direct official links for ${job.titleEn} are organized above. Complete your submission well before ${formatSafeDate(job.lastDate, 'en')} to avoid last-day portal congestion, and always cross-check official notices on ${job.organizationEn}'s portal.`;
}

function buildSynthesizedFaqs(job: JobPost): JobFaqItem[] {
  if (job.faqs && job.faqs.length > 0) return job.faqs;
  return [
    {
      questionEn: `What is the official last date or schedule for ${job.titleEn}?`,
      questionHi: `${job.titleEn} की अंतिम तिथि या आधिकारिक शेड्यूल क्या है?`,
      answerEn: `As per the official record, the deadline / status is ${formatSafeDate(job.lastDate, 'en')} and exam/event schedule is ${formatSafeDate(job.examDate, 'en')}. Always verify latest notices on the official portal.`,
      answerHi: `आधिकारिक विवरण के अनुसार अंतिम तिथि/स्थिति ${formatSafeDate(job.lastDate, 'hi')} तथा परीक्षा/शेड्यूल ${formatSafeDate(job.examDate, 'hi')} है। नवीनतम बदलावों के लिए आधिकारिक पोर्टल अवश्य देखें।`,
    },
    {
      questionEn: `What is the eligibility & age limit for ${job.titleEn}?`,
      questionHi: `${job.titleEn} के लिए शैक्षणिक योग्यता और आयु सीमा क्या निर्धारित है?`,
      answerEn: `Required qualification is "${job.qualification}" and age / criteria is "${job.ageLimit}". Category-wise relaxation applies as per official government rules.`,
      answerHi: `इस अपडेट के लिए शैक्षणिक योग्यता "${job.qualification}" तथा आयु सीमा/मानदंड "${job.ageLimit}" निर्धारित है। आरक्षित वर्गों के लिए सरकारी नियमों के अनुसार छूट लागू होती है।`,
    },
    {
      questionEn: `How much is the application fee and where is the official link?`,
      questionHi: `आवेदन शुल्क कितना है और आधिकारिक लिंक कहाँ मिलेगा?`,
      answerEn: `Fee summary: ${job.applicationFeeSummary || 'As per official notification'}. All verified official portal and notification PDF links are provided in the Important Official Direct Links table above.`,
      answerHi: `आवेदन शुल्क का विवरण: ${job.applicationFeeSummary || 'आधिकारिक नोटिफिकेशन अनुसार'}। सभी सत्यापित आधिकारिक वेबसाइट व नोटिफिकेशन लिंक ऊपर "Important Official Direct Links" तालिका में दिए गए हैं।`,
    },
  ];
}

export const JobDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { navigate, lang, isBookmarked, toggleBookmark, shareItem, bookmarks, showToast, liveDataVersion } = useApp();
  const { liveEditMode, refreshNonce, ownerRequest, requestQuickEdit, requestSafeDelete } = useOwnerLiveEdit();
  const isHi = isHindiLike(lang);
  const [data, setData] = useState<JobDetailResponse | null>(null);
  const [poolJobs, setPoolJobs] = useState<JobPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Interactive Table of Contents state
  const [tocOpen, setTocOpen] = useState(true);
  const [visitedTocIds, setVisitedTocIds] = useState<Set<string>>(() => new Set());
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [readProgress, setReadProgress] = useState(0);

  // Reset TOC visited state and record visited job slug in localStorage + session Anti-Repeat engine
  useEffect(() => {
    setVisitedTocIds(new Set());
    setTocOpen(true);
    setOpenFaqIdx(0);
    if (slug) {
      recordVisitedSlug(slug);
      try {
        const key = 'nexgen_visited_jobs_v1';
        const raw = window.localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : [];
        const list = Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
        if (!list.includes(slug)) {
          list.push(slug);
          window.localStorage.setItem(key, JSON.stringify(list.slice(-500)));
        }
      } catch {
        // ignore storage errors
      }
    }
  }, [slug]);

  useEffect(() => {
    const job = data?.job;
    if (!job) return;
    recordRecentlyViewed({
      id: job.id,
      type: 'job',
      titleEn: job.titleEn,
      titleHi: job.titleHi || job.titleEn,
      href: `/jobs/${job.slug}`,
      badge: job.organizationEn || job.category || 'Job',
    });
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    applyRouteSeo({
      title: `${job.titleEn} — ${job.organizationEn || 'Official Notification'}`,
      description:
        job.overviewEn ||
        `${job.titleEn} by ${job.organizationEn}. Total vacancies: ${job.totalVacancies || 'See Notice'}. Last date: ${job.lastDate || 'Check Official Link'}.`,
      canonicalPath: `/jobs/${job.slug}`,
      keywords: `${job.titleEn}, ${job.organizationEn}, ${job.category}, Sarkari Job, Admit Card, Official Notification, NextGenEra AI Cyber`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'JobPosting',
            title: job.titleEn,
            description: job.overviewEn || job.titleEn,
            datePosted: job.publishedAt || job.createdAt,
            validThrough: job.lastDate || undefined,
            directApply: Boolean(job.applyOnlineUrl),
            hiringOrganization: {
              '@type': 'Organization',
              name: job.organizationEn || 'NextGenEra Verified Department',
            },
            jobLocation: {
              '@type': 'Place',
              address: {
                '@type': 'PostalAddress',
                addressLocality: job.state || 'India',
                addressCountry: 'IN',
              },
            },
            url: `${origin}/jobs/${job.slug}`,
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
              { '@type': 'ListItem', position: 2, name: 'Jobs Hub', item: `${origin}/jobs` },
              { '@type': 'ListItem', position: 3, name: job.titleEn, item: `${origin}/jobs/${job.slug}` },
            ],
          },
        ],
      },
    });
  }, [data?.job]);

  // Smooth lightweight reading progress bar
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const docEl = document.documentElement;
        const scrollable = Math.max(docEl.scrollHeight - window.innerHeight, 1);
        const pct = Math.min(Math.max(window.scrollY / scrollable, 0), 1);
        setReadProgress(pct);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [slug]);

  useEffect(() => {
    const controller = new AbortController();
    if (!data || data.job.slug !== slug) {
      setLoading(true);
    }
    fetchPublicJson<JobDetailResponse>(`/api/public/jobs/${encodeURIComponent(slug)}`, controller.signal)
      .then((res) => {
        setData(res);
        setError(null);
      })
      .catch(() => {
        // Offline fallback: check saved bookmarks!
        const saved = bookmarks.find((b) => b.type === 'job' && b.slug === slug && b.cachedData);
        if (saved?.cachedData) {
          setData({
            job: saved.cachedData as JobPost,
            relatedVideo: null,
            relatedCurrentAffair: null,
            recentPosts: [],
            relatedPosts: [],
          });
          setError(null);
        } else {
          setError(isHindiLike(lang) ? 'यह पोस्ट विवरण उपलब्ध नहीं है।' : 'Post record not found.');
        }
      })
      .finally(() => setLoading(false));

    // Fetch a broader job pool once for rich, non-repeating "ये भी पढ़ें" recommendations
    fetchPublicJson<{ items?: JobPost[] }>('/api/public/jobs?limit=35&sort=latest', controller.signal)
      .then((pool) => {
        if (Array.isArray(pool?.items)) setPoolJobs(pool.items);
      })
      .catch(() => undefined);

    return () => controller.abort();
  }, [slug, bookmarks, lang, refreshNonce, liveDataVersion]);

  // Build Rich 12–15 Row Highlights / Overview Table (merges explicit job.highlights + all core recruitment metadata so NO job ever looks short!)
  const highlightRows = useMemo<JobHighlightRow[]>(() => {
    if (!data?.job) return [];
    const j = data.job;
    const rows: JobHighlightRow[] = j.highlights && j.highlights.length > 0 ? [...j.highlights] : [];
    const hasKey = (re: RegExp) =>
      rows.some((r) => re.test(`${r.labelEn || ''} ${r.labelHi || ''}`));

    const appendIfMissing = (re: RegExp, row: JobHighlightRow) => {
      if (!row.value || !String(row.value).trim()) return;
      if (!hasKey(re)) rows.push(row);
    };

    appendIfMissing(/board|organization|institute|विभाग|बोर्ड|संगठन/i, {
      labelEn: 'Recruitment Board / Organization',
      labelHi: 'भर्ती बोर्ड / संगठन का नाम',
      value: isHi ? j.organizationHi || j.organizationEn : j.organizationEn,
    });
    appendIfMissing(/ministry|department|category|मंत्रालय|श्रेणी/i, {
      labelEn: 'Ministry / Department / Category',
      labelHi: 'मंत्रालय / विभाग / श्रेणी',
      value: j.category || (j.state === 'All India' ? 'Central Government / All India' : `${j.state} Government`),
    });
    appendIfMissing(/recruitment\s*name|post\s*name|notice\s*title|भर्ती\s*का\s*नाम|पद\s*का\s*नाम|शीर्षक/i, {
      labelEn: 'Recruitment / Post Name',
      labelHi: 'भर्ती / पद का नाम',
      value: isHi ? j.titleHi || j.titleEn : j.titleEn,
    });
    if (j.advtNo) {
      appendIfMissing(/advt|cen|ref|विज्ञापन|संदर्भ/i, {
        labelEn: 'Advertisement / CEN No.',
        labelHi: 'विज्ञापन / CEN संख्या',
        value: j.advtNo,
      });
    }
    appendIfMissing(/total\s*post|vacanc|कुल\s*पद/i, {
      labelEn: 'Total Vacancies',
      labelHi: 'कुल पद (Total Posts)',
      value: j.totalVacancies || (isHi ? 'आधिकारिक नोटिफिकेशन अनुसार' : 'As per Official Notification'),
    });
    appendIfMissing(/mode|माध्यम/i, {
      labelEn: 'Mode of Application',
      labelHi: 'आवेदन का माध्यम',
      value:
        j.applicationMode === 'offline'
          ? isHi
            ? 'ऑफलाइन (Offline / डाक द्वारा)'
            : 'Offline (Postal / In-Person)'
          : j.applicationMode === 'both'
            ? isHi
              ? 'ऑनलाइन एवं ऑफलाइन (Online & Offline)'
              : 'Online & Offline'
            : isHi
              ? 'ऑनलाइन (Online)'
              : 'Online',
    });
    appendIfMissing(/qualification|eligibility|योग्यता|पात्रता/i, {
      labelEn: 'Educational Qualification',
      labelHi: 'शैक्षणिक योग्यता',
      value: j.qualification || (isHi ? 'नोटिफिकेशन अनुसार' : 'As per Notification'),
    });
    appendIfMissing(/age\s*limit|आयु\s*सीमा/i, {
      labelEn: 'Age Limit',
      labelHi: 'आयु सीमा (Age Limit)',
      value: j.ageLimit || (isHi ? 'आधिकारिक नियमों अनुसार' : 'As per Official Rules'),
    });
    if (j.salaryRange && j.salaryRange.toLowerCase() !== 'n/a') {
      appendIfMissing(/salary|pay|वेतन|स्टाइपेंड/i, {
        labelEn: 'Salary / Pay Scale',
        labelHi: 'वेतनमान (Salary Scale)',
        value: j.salaryRange,
      });
    }
    if (j.startDate) {
      appendIfMissing(/start\s*date|प्रारंभ|शुरू/i, {
        labelEn: 'Application Start Date',
        labelHi: 'आवेदन प्रारंभ तिथि (Start Date)',
        value: formatSafeDate(j.startDate, lang),
      });
    }
    if (j.lastDate) {
      appendIfMissing(/last\s*date|अंतिम\s*तिथि|closing/i, {
        labelEn: 'Application Last Date',
        labelHi: 'आवेदन अंतिम तिथि (Last Date)',
        value: formatSafeDate(j.lastDate, lang),
      });
    }
    const feeDateFromList = j.importantDates?.find((d) => /fee|शुल्क|payment/i.test(`${d.labelEn} ${d.labelHi}`));
    if (feeDateFromList?.value || j.lastDate) {
      appendIfMissing(/fee\s*last|fee\s*payment|शुल्क\s*भुगतान/i, {
        labelEn: 'Last Date for Fee Payment',
        labelHi: 'शुल्क भुगतान की अंतिम तिथि',
        value: formatSafeDate(feeDateFromList?.value || j.lastDate, lang),
      });
    }
    if (j.examDate) {
      appendIfMissing(/exam\s*date|admit\s*card|परीक्षा\s*तिथि/i, {
        labelEn: 'Exam / Admit Card Date',
        labelHi: 'परीक्षा / एडमिट कार्ड तिथि',
        value: formatSafeDate(j.examDate, lang),
      });
    }
    appendIfMissing(/location|state|क्षेत्र|राज्य/i, {
      labelEn: 'Job Location / Coverage',
      labelHi: 'कार्यक्षेत्र / राज्य',
      value: j.state || 'All India',
    });
    const safeSite = sanitizeUrl(j.officialWebsiteUrl);
    if (safeSite) {
      let hostLabel = safeSite;
      try {
        hostLabel = new URL(safeSite).hostname.replace(/^www\./, '');
      } catch {
        hostLabel = safeSite;
      }
      appendIfMissing(/official\s*website|आधिकारिक\s*वेबसाइट/i, {
        labelEn: 'Official Website',
        labelHi: 'आधिकारिक वेबसाइट',
        value: hostLabel,
      });
    }
    return rows;
  }, [data, lang, isHi]);

  // Synthesize salary structure row when job has salaryRange but no detailed salaryStructure table
  const salaryRows = useMemo<JobSalaryRow[]>(() => {
    if (!data?.job) return [];
    const j = data.job;
    if (j.salaryStructure && j.salaryStructure.length > 0) return j.salaryStructure;
    if (j.salaryRange && j.salaryRange.trim() && j.salaryRange.toLowerCase() !== 'n/a') {
      return [
        {
          postName: j.titleEn,
          payLevel: j.category || 'Official Scale',
          salary: j.salaryRange,
        },
      ];
    }
    return [];
  }, [data]);

  const documentsList = useMemo(() => (data?.job ? buildSynthesizedDocuments(data.job, lang) : []), [data, lang]);
  const howToApplyList = useMemo(() => (data?.job ? buildSynthesizedHowToApply(data.job, lang) : []), [data, lang]);
  const faqList = useMemo(() => (data?.job ? buildSynthesizedFaqs(data.job) : []), [data]);

  // Auto-generate hierarchical numbered TOC with nested clickable sub-headings (v1.5.0)
  const tocItems = useMemo<NestedTocItem[]>(() => {
    if (!data?.job) return [];
    return buildNestedJobToc({
      job: data.job,
      hasHighlights: highlightRows.length > 0,
      salaryRowsCount: salaryRows.length,
      salaryPostNames: salaryRows.map((r) => r.postName),
      hasDocuments: documentsList.length > 0,
      hasHowToApply: howToApplyList.length > 0,
      hasFaqs: faqList.length > 0,
    });
  }, [data, highlightRows, salaryRows, documentsList, howToApplyList, faqList]);

  // Build expanded official direct links rows with MANDATORY Syllabus link row (external or synced internal!)
  const officialDirectLinkRows = useMemo<
    Array<JobDirectLinkRow & { internalHref?: string; isSyllabusRow?: boolean }>
  >(() => {
    if (!data?.job) return [];
    const j = data.job;
    const box = getJobBoxMeta(j.type);
    const rows: Array<JobDirectLinkRow & { internalHref?: string; isSyllabusRow?: boolean }> =
      j.directLinks && j.directLinks.length > 0
        ? j.directLinks.map((r) => {
            const rawUrl = (r.url || '').trim();
            const isInternal = rawUrl.startsWith('/');
            return {
              label: r.label,
              linkText: r.linkText || 'Click Here',
              url: !isInternal && rawUrl ? sanitizeUrl(rawUrl) || undefined : undefined,
              internalHref: isInternal ? rawUrl : undefined,
              note: r.note,
              isSyllabusRow: /syllabus|exam\s*pattern|पाठ्यक्रम|सिलेबस/i.test(r.label),
            };
          })
        : [];

    const hasLabelMatch = (re: RegExp) => rows.some((r) => re.test(r.label));
    const apply = sanitizeUrl(j.applyOnlineUrl);
    const notif = sanitizeUrl(j.officialNotificationUrl);
    const site = sanitizeUrl(j.officialWebsiteUrl);

    if (apply && !hasLabelMatch(/apply\s*online|offline\s*form|registration|application\s*form|result|admit\s*card|answer\s*key/i)) {
      rows.unshift({
        label: j.applicationMode === 'offline' ? 'Download Offline Application Form' : box.actionLabelEn,
        linkText: j.applicationMode === 'offline' ? 'Download Form' : 'Click Here',
        url: apply,
      });
    }
    if (notif && !hasLabelMatch(/notification|advt|अधिसूचना|notice\s*board/i)) {
      rows.push({
        label: 'Official Advertisement / Notification',
        linkText: 'View / Download',
        url: notif,
      });
    }
    if (site && !hasLabelMatch(/official\s*website|आधिकारिक\s*वेबसाइट|official\s*portal/i)) {
      rows.push({
        label: `${j.organizationEn} Official Website`,
        linkText: 'Visit Portal',
        url: site,
      });
    }

    const hasSyllabusRow = rows.some((r) => r.isSyllabusRow || /syllabus|exam\s*pattern|पाठ्यक्रम/i.test(r.label));
    if (!hasSyllabusRow) {
      const safeSyllabusExternal = sanitizeUrl(j.syllabusUrl);
      if (safeSyllabusExternal) {
        rows.push({
          label: isHindiLike(lang)
            ? 'ऑफिशियल सिलेबस और परीक्षा पैटर्न (Official Syllabus)'
            : 'Official Syllabus & Exam Pattern',
          linkText: isHindiLike(lang) ? 'सिलेबस देखें' : 'View Syllabus',
          url: safeSyllabusExternal,
          isSyllabusRow: true,
        });
      } else if (j.linkedSyllabusSlug) {
        rows.push({
          label: isHindiLike(lang)
            ? 'ऑफिशियल सिलेबस और परीक्षा पैटर्न (Official Syllabus)'
            : 'Official Syllabus & Exam Pattern',
          linkText: isHindiLike(lang) ? 'सिलेबस पढ़ें' : 'Open Syllabus',
          internalHref: `/jobs/${j.linkedSyllabusSlug}`,
          isSyllabusRow: true,
        });
      } else {
        rows.push({
          label: isHindiLike(lang)
            ? 'ऑफिशियल सिलेबस व परीक्षा पैटर्न (Syllabus Section)'
            : 'Official Syllabus & Exam Pattern Archive',
          linkText: isHindiLike(lang) ? 'सिलेबस टैब खोलें' : 'Browse Syllabus',
          internalHref: '/jobs?sector=govt&type=syllabus',
          isSyllabusRow: true,
        });
      }
    }

    const tgUrl = sanitizeUrl(data.socialLinks?.telegram);
    if (tgUrl && !hasLabelMatch(/telegram/i)) {
      rows.push({
        label: isHindiLike(lang) ? 'Join Telegram Channel (ताज़ा अलर्ट के लिए)' : 'Join Official Telegram Channel',
        linkText: 'Join Now',
        url: tgUrl,
      });
    }
    const waUrl = sanitizeUrl(data.socialLinks?.whatsapp);
    if (waUrl && !hasLabelMatch(/whatsapp/i)) {
      rows.push({
        label: isHindiLike(lang) ? 'Join WhatsApp Group / Channel' : 'Join Official WhatsApp Channel',
        linkText: 'Join Now',
        url: waUrl,
      });
    }
    if (!hasLabelMatch(/home\s*page|all\s*jobs|पोर्टल\s*होम/i)) {
      rows.push({
        label: isHindiLike(lang) ? 'सभी ताज़ा सरकारी व प्राइवेट भर्तियाँ (Home Page)' : 'Browse All Latest Recruitments (Home Page)',
        linkText: isHindiLike(lang) ? 'होम पेज देखें' : 'Visit Home',
        internalHref: '/jobs',
      });
    }

    return rows;
  }, [data, lang]);

  // Compute Anti-Repeat "ये भी पढ़ें" pools (3 distinct inline callouts + 9 bottom star-bulleted links)
  const { inlineCallouts, bottomRelatedList } = useMemo(() => {
    const currentSlug = data?.job?.slug || slug;
    const combined: JobPost[] = [
      ...(data?.relatedPosts || []),
      ...(data?.recentPosts || []),
      ...poolJobs,
    ];
    const items: RelatedReadingItem[] = combined.map((j) => ({
      slug: j.slug,
      href: `/jobs/${j.slug}`,
      titleEn: j.titleEn,
      titleHi: j.titleHi,
      category: j.organizationEn,
      dateLabel: formatSafeDate(j.lastDate, lang),
    }));

    const pickedInline = pickNonRepeatingRelated({
      candidates: items,
      currentSlug,
      count: 3,
      slotKey: 'job-inline',
      markAsShown: true,
    });

    const pickedBottom = pickNonRepeatingRelated({
      candidates: items,
      currentSlug,
      count: 9,
      slotKey: 'job-bottom-list',
      markAsShown: false,
      extraExcludeSlugs: pickedInline.map((i) => i.slug),
    });

    return { inlineCallouts: pickedInline, bottomRelatedList: pickedBottom };
  }, [data, poolJobs, slug, lang]);

  const handleTocClick = (id: string) => {
    setVisitedTocIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="h-32 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70 lg:col-span-8" />
          <div className="h-72 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70 lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{error}</h1>
        <button
          type="button"
          onClick={() => navigate('/jobs')}
          className="mt-5 rounded-lg bg-[#007DA8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#006285] cursor-pointer"
        >
          {isHi ? 'जॉब्स हब पर वापस जाएँ' : 'Back to Jobs Hub'}
        </button>
      </div>
    );
  }

  const { job, relatedVideo, relatedCurrentAffair, recentPosts = [], socialLinks } = data;
  const boxMeta = getJobBoxMeta(job.type);
  const specLabels = getDetailSpecLabels(job.type, lang);
  const deadline = getDeadlineInfo(job.lastDate);
  const authorName =
    isHi
      ? job.authorNameHi || DEFAULT_AUTHOR_NAME_HI
      : job.authorName || DEFAULT_AUTHOR_NAME_EN;
  const bylineDate = formatBylineDate(job.publishedAt || job.createdAt);
  const safeTelegram = sanitizeUrl(socialLinks?.telegram);
  const safeWhatsapp = sanitizeUrl(socialLinks?.whatsapp);

  return (
    <>
      {/* 2px GPU-Composited Reading Progress Bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-0 right-0 top-0 z-40 h-[2.5px] bg-transparent print-hidden"
      >
        <div
          className="h-full origin-left bg-[#007DA8] dark:bg-[#01E8FC]"
          style={{ transform: `scaleX(${readProgress})` }}
        />
      </div>

      <div className="mx-auto max-w-7xl px-3 py-3.5 sm:px-6 lg:py-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 sm:mb-4 sm:gap-2 sm:text-xs dark:text-slate-400">
          <button
            type="button"
            onClick={() => navigate('/jobs')}
            className="inline-flex items-center gap-1 font-medium hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{isHi ? 'जॉब्स हब' : 'Jobs Hub'}</span>
          </button>
          <span>/</span>
          <button
            type="button"
            onClick={() => navigate(`/jobs?type=${encodeURIComponent(job.type)}`)}
            className="font-semibold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer"
          >
            {boxMeta.titleEn}
          </button>
          {job.advtNo && (
            <>
              <span>/</span>
              <span className="font-mono-tabular">{job.advtNo}</span>
            </>
          )}
        </nav>

        {/* Main 2-Column Editorial Layout (8-col Article + 4-col Sticky Sidebar on PC; Stacked on Mobile) */}
        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
          <article className="min-w-0 space-y-4 sm:space-y-6 lg:col-span-8">
            {/* ==================== ARTICLE HEADER CARD ==================== */}
            <header className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="h-1.5 w-full bg-[#007DA8] dark:bg-[#01E8FC]" />
              <div className="p-3.5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-500 sm:gap-2 sm:text-xs dark:text-slate-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#007DA8] dark:text-[#01E8FC]">
                      {job.organizationEn}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{job.state}</span>
                    {job.sourceVerified && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {isHi ? 'सत्यापित आधिकारिक स्रोत' : 'Verified Official Source'}
                        </span>
                      </>
                    )}
                  </div>
                  <span
                    className={`font-mono-tabular font-semibold ${
                      job.processCompleted || job.lifecycleStage === 'completed'
                        ? 'text-slate-500 dark:text-slate-400'
                        : deadline.daysLeft !== null && deadline.daysLeft < 0
                          ? 'text-slate-500 dark:text-slate-400'
                          : deadline.daysLeft !== null && deadline.daysLeft <= 3
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {job.processCompleted || job.lifecycleStage === 'completed'
                      ? isHi
                        ? 'प्रक्रिया पूर्ण (Archive)'
                        : 'Process Completed'
                      : job.type === 'upcoming_recruitment'
                        ? isHi
                          ? 'आगामी भर्ती'
                          : 'Upcoming'
                        : deadline.daysLeft !== null && deadline.daysLeft < 0
                          ? isHi
                            ? 'आवेदन तिथि समाप्त'
                            : 'Application Closed'
                          : isHi
                            ? deadline.labelHi
                            : deadline.labelEn}
                  </span>
                </div>

                {/* Bold Article H1 (Smart Bilingual: Always crisp English official title) */}
                <h1 className="mt-2 font-display text-lg font-bold leading-snug text-slate-900 dark:text-white sm:mt-3 sm:text-2xl lg:text-3xl">
                  {job.titleEn}
                </h1>

                {/* Exact Byline: DD/MM/YYYY by Pravej Ahmad + Utility Actions */}
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 sm:mt-3 sm:gap-3 sm:pb-4 dark:border-slate-800">
                  <p className="text-[11px] font-medium text-slate-600 sm:text-xs dark:text-slate-400">
                    {bylineDate && <span className="font-mono-tabular">{bylineDate}</span>}
                    {bylineDate && <span className="mx-1.5">·</span>}
                    <span>
                      {isHi ? (
                        <>
                          लेखक: <strong className="text-slate-900 dark:text-white">{authorName}</strong>
                        </>
                      ) : (
                        <>
                          by <strong className="text-slate-900 dark:text-white">{authorName}</strong>
                        </>
                      )}
                    </span>
                  </p>

                  <div className="flex flex-wrap items-center gap-2 print-hidden">
                    {liveEditMode && (
                      <>
                        <button
                          type="button"
                          data-testid="job-detail-live-edit-btn"
                          onClick={() =>
                            requestQuickEdit({
                              title: `Edit Job: ${job.titleEn}`,
                              subtitle: 'Previous revision is saved automatically for 1-click rollback.',
                              submitLabel: 'Save Job',
                              fields: [
                                { key: 'titleEn', label: 'Title (English)', required: true },
                                { key: 'titleHi', label: 'Title (Hindi / Mix)' },
                                { key: 'totalVacancies', label: 'Total Vacancies' },
                                { key: 'lastDate', label: 'Last Date (YYYY-MM-DD)' },
                                { key: 'applicationFeeSummary', label: 'Application Fee Summary' },
                                { key: 'salaryRange', label: 'Salary / Pay Level' },
                              ],
                              initialValues: {
                                titleEn: job.titleEn || '',
                                titleHi: job.titleHi || '',
                                totalVacancies: job.totalVacancies || '',
                                lastDate: job.lastDate || '',
                                applicationFeeSummary: job.applicationFeeSummary || '',
                                salaryRange: job.salaryRange || '',
                              },
                              onSubmit: async (vals) => {
                                await ownerRequest('/api/owner/entry', {
                                  method: 'PATCH',
                                  body: JSON.stringify({
                                    entityType: 'job',
                                    identifier: job.id,
                                    patch: {
                                      titleEn: vals.titleEn.trim(),
                                      titleHi: vals.titleHi.trim() || vals.titleEn.trim(),
                                      totalVacancies: vals.totalVacancies.trim(),
                                      lastDate: vals.lastDate.trim(),
                                      applicationFeeSummary: vals.applicationFeeSummary.trim(),
                                      salaryRange: vals.salaryRange.trim(),
                                    },
                                  }),
                                });
                                showToast('Job updated live', 'success');
                              },
                            })
                          }
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-400/70 bg-amber-50 px-3 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-200 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          data-testid="job-detail-live-delete-btn"
                          onClick={() =>
                            requestSafeDelete({
                              title: `Delete Job "${job.titleEn}"?`,
                              description: 'Moves this job post to Owner Trash where it can be restored if needed.',
                              confirmLabel: 'Move to Trash',
                              onConfirm: async () => {
                                await ownerRequest('/api/owner/moderate', {
                                  method: 'POST',
                                  body: JSON.stringify({
                                    entityType: 'job',
                                    identifier: job.id,
                                    action: 'delete',
                                  }),
                                });
                                showToast('Job moved to Trash', 'success');
                                navigate('/jobs');
                              },
                            })
                          }
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-400/70 bg-rose-50 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-200 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        toggleBookmark({
                          type: 'job',
                          id: job.id,
                          slug: job.slug,
                          titleEn: job.titleEn,
                          titleHi: job.titleHi,
                          subtitle: job.organizationEn,
                          cachedData: job,
                        })
                      }
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold cursor-pointer ${
                        isBookmarked('job', job.id)
                          ? 'border-[#007DA8] bg-cyan-50 text-[#007DA8] dark:border-[#01E8FC] dark:bg-cyan-950/50 dark:text-[#01E8FC]'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      <span>{isBookmarked('job', job.id) ? (isHi ? 'सेव्ड' : 'Saved') : isHi ? 'सेव' : 'Save'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void shareItem(job.titleEn, `/jobs/${job.slug}`)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>{isHi ? 'शेयर' : 'Share'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{isHi ? 'प्रिंट / PDF' : 'Print / PDF'}</span>
                    </button>
                  </div>
                </div>

                {/* Intro Summary (Friendly Hinglish-Devanagari in mix mode, natural Hindi in hi, crisp English in en) */}
                <p className="mt-3 text-[13px] leading-relaxed text-slate-700 dark:text-slate-300 sm:mt-4 sm:text-[15px]">
                  {isHi ? job.summaryHi || job.summaryEn : job.summaryEn}
                </p>

                {/* Key Quick Specs Row */}
                <dl className="mt-3.5 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-[11px] sm:mt-5 sm:gap-4 sm:p-4 sm:text-xs sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-950/50">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">{specLabels.primary}</dt>
                    <dd className="mt-0.5 font-mono-tabular text-xs font-bold text-slate-900 sm:mt-1 sm:text-sm dark:text-white">{job.totalVacancies}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">{specLabels.deadline}</dt>
                    <dd className="mt-0.5 font-mono-tabular text-xs font-bold text-slate-900 sm:mt-1 sm:text-sm dark:text-white">
                      {formatSafeDate(job.lastDate, lang)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">{specLabels.eligibility}</dt>
                    <dd className="mt-0.5 text-xs font-semibold text-slate-900 sm:mt-1 sm:text-sm dark:text-white">{job.ageLimit}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">{specLabels.benefit}</dt>
                    <dd className="mt-0.5 text-xs font-semibold text-slate-900 sm:mt-1 sm:text-sm dark:text-white">{job.salaryRange}</dd>
                  </div>
                </dl>

                {/* v3.2.0 Verified Upcoming Source Proof Card — Direct clickable verification link for pre-notification/news items */}
                {(() => {
                  const sourceHref = sanitizeUrl(
                    job.upcomingSourceUrl ||
                      (job.type === 'upcoming_recruitment'
                        ? job.officialNotificationUrl || job.officialWebsiteUrl
                        : undefined)
                  );
                  if (!sourceHref && job.type !== 'upcoming_recruitment') return null;
                  return (
                    <div
                      data-testid="upcoming-source-proof-card"
                      className="mt-3.5 flex flex-col gap-2 rounded-xl border border-sky-200 bg-sky-50/80 p-3 sm:mt-4 sm:flex-row sm:items-center sm:justify-between sm:p-3.5 dark:border-sky-900/60 dark:bg-sky-950/30"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-sky-800 dark:text-sky-300">
                          {isHi ? 'स्रोत प्रमाण / Verified News Source' : 'Verified Upcoming News Source'}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
                          {job.upcomingSourceLabel ||
                            (isHi
                              ? 'यह आगामी भर्ती अपडेट आधिकारिक कैलेंडर / समाचार नोटिस के आधार पर प्रकाशित है — नीचे क्लिक करके स्रोत स्वयं सत्यापित करें।'
                              : 'Published from official calendar / news pre-notification — verify the original source directly below.')}
                        </p>
                      </div>
                      {sourceHref && (
                        <a
                          href={sourceHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#007DA8] px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[#006285] dark:bg-[#02AFCD] dark:text-slate-950 dark:hover:bg-[#01E8FC]"
                        >
                          <span>{isHi ? 'मूल स्रोत देखें' : 'Verify Source'}</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  );
                })()}

                {/* v3.2.0 Completed Process Permanent Archive Notice */}
                {(job.processCompleted || job.lifecycleStage === 'completed') && (
                  <div
                    data-testid="job-completed-archive-banner"
                    className="mt-3.5 rounded-xl border border-slate-200 bg-slate-100/80 px-3.5 py-2.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
                  >
                    <strong className="text-slate-800 dark:text-slate-100">
                      {isHi ? 'स्थायी रिकॉर्ड (प्रक्रिया पूर्ण):' : 'Permanent Archive (Process Completed):'}
                    </strong>{' '}
                    {isHi
                      ? 'इस भर्ती की प्रक्रिया पूर्ण हो चुकी है। संदर्भ, कट-ऑफ व भविष्य की तैयारी के लिए यह रिकॉर्ड पोर्टल पर स्थायी रूप से सुरक्षित है।'
                      : 'This recruitment cycle has concluded and is permanently preserved on the portal for syllabus, cutoff, and historical reference.'}
                  </div>
                )}
              </div>
            </header>

            {/* ==================== INTERACTIVE COLLAPSIBLE TABLE OF CONTENTS (TOC) ==================== */}
            {tocItems.length > 0 && (
              <section
                aria-label="Table of Contents"
                data-testid="toc-box"
                className="overflow-hidden rounded-xl border border-[#007DA8]/40 bg-white shadow-xs dark:border-[#02AFCD]/40 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-2.5 bg-slate-50 px-3.5 py-2.5 sm:gap-3 sm:px-4 sm:py-3 dark:bg-slate-950/70">
                  <div className="flex items-center gap-2">
                    <List className="h-4 w-4 text-[#007DA8] dark:text-[#01E8FC]" />
                    <h2 className="font-display text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                      {isHi ? 'विषय सूची (Table of Contents)' : 'Table of Contents'}
                    </h2>
                    <span className="font-mono-tabular rounded bg-[#007DA8]/10 px-1.5 py-0.5 text-[10.5px] font-bold text-[#007DA8] sm:text-[11px] dark:bg-[#01E8FC]/15 dark:text-[#01E8FC]">
                      {tocItems.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTocOpen((o) => !o)}
                    aria-expanded={tocOpen}
                    aria-label={tocOpen ? 'Collapse Table of Contents' : 'Expand Table of Contents'}
                    data-testid="toc-toggle-btn"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-[#01E8FC] dark:hover:text-[#01E8FC] cursor-pointer"
                  >
                    {tocOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                </div>

                {tocOpen && (
                  <ol
                    data-testid="toc-list"
                    className="divide-y divide-slate-100 border-t border-slate-200 px-4 py-1.5 dark:divide-slate-800 dark:border-slate-800"
                  >
                    {tocItems.map((item, idx) => {
                      const visited = visitedTocIds.has(item.id);
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            data-visited={visited ? 'true' : 'false'}
                            onClick={() => handleTocClick(item.id)}
                            className={`flex w-full items-center gap-2.5 py-2 text-left text-[13.5px] transition-colors cursor-pointer ${
                              visited
                                ? 'font-normal text-slate-400 hover:text-[#007DA8] dark:text-slate-500 dark:hover:text-[#01E8FC]'
                                : 'font-semibold text-slate-800 hover:text-[#007DA8] dark:text-slate-100 dark:hover:text-[#01E8FC]'
                            }`}
                          >
                            <span
                              className={`font-mono-tabular text-xs font-bold ${
                                visited
                                  ? 'text-slate-400 dark:text-slate-600'
                                  : 'text-[#007DA8] dark:text-[#01E8FC]'
                              }`}
                            >
                              {idx + 1}.
                            </span>
                            <span>{item.label}</span>
                          </button>

                          {item.children && item.children.length > 0 && (
                            <ul
                              data-testid={`toc-sublist-${item.id}`}
                              className="mb-2 ml-5 space-y-0.5 border-l-2 border-slate-200 pl-3 dark:border-slate-800"
                            >
                              {item.children.map((child, cIdx) => {
                                const childVisited = visitedTocIds.has(child.id);
                                return (
                                  <li key={child.id}>
                                    <button
                                      type="button"
                                      data-visited={childVisited ? 'true' : 'false'}
                                      onClick={() => handleTocClick(child.id)}
                                      className={`flex w-full items-center gap-2 py-1 text-left text-[12.5px] transition-colors cursor-pointer ${
                                        childVisited
                                          ? 'font-normal text-slate-400 hover:text-[#007DA8] dark:text-slate-500 dark:hover:text-[#01E8FC]'
                                          : 'font-medium text-slate-700 hover:text-[#007DA8] dark:text-slate-300 dark:hover:text-[#01E8FC]'
                                      }`}
                                    >
                                      <span
                                        className={`font-mono-tabular text-[11px] font-semibold ${
                                          childVisited
                                            ? 'text-slate-400 dark:text-slate-600'
                                            : 'text-[#007DA8]/80 dark:text-[#01E8FC]/80'
                                        }`}
                                      >
                                        {idx + 1}.{cIdx + 1}
                                      </span>
                                      <span>{child.label}</span>
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>
            )}

            {/* ==================== FEATURED BANNER PHOTO + SMART NON-REPEATING INLINE CALLOUT #1 ==================== */}
            <div className="space-y-4">
              <DepartmentBannerImage job={job} lang={lang} variant="hero" />

              {inlineCallouts[0] && (
                <RelatedReadingWidget
                  variant="inline"
                  items={[inlineCallouts[0]]}
                  lang={lang}
                  onNavigate={navigate}
                  slotIndex={0}
                />
              )}
            </div>

            {/* ==================== 1. HIGHLIGHTS TABLE ==================== */}
            {highlightRows.length > 0 && (
              <section
                id="toc-highlights"
                className="toc-anchor overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="bg-[#007DA8] px-3.5 py-2.5 sm:px-5 sm:py-3 dark:bg-[#014F6E]">
                  <h2 className="font-display text-sm font-bold text-white sm:text-base">
                    {isHi ? 'मुख्य झलकियाँ (Key Highlights)' : 'Key Highlights'}
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {highlightRows.map((row, idx) => (
                        <tr key={idx} className="even:bg-slate-50/60 dark:even:bg-slate-950/40">
                          <th className="w-[40%] px-3 py-2 font-semibold text-slate-700 sm:w-[38%] sm:px-5 sm:py-3 dark:text-slate-300">
                            {isHi ? row.labelHi : row.labelEn}
                          </th>
                          <td className="px-3 py-2 font-medium text-slate-900 sm:px-5 sm:py-3 dark:text-slate-100">{row.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* ==================== 2. DETAILED OVERVIEW ==================== */}
            <section
              id="toc-overview"
              className="toc-anchor rounded-xl border border-slate-200 bg-white p-3.5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <h2 className="border-b border-slate-100 pb-2.5 font-display text-base font-bold text-slate-900 sm:pb-3 sm:text-lg dark:border-slate-800 dark:text-white">
                {isHi ? 'विस्तृत जानकारी (Detailed Overview)' : 'Detailed Overview'}
              </h2>
              <p className="mt-2.5 text-[13px] leading-6 text-slate-700 dark:text-slate-300 sm:mt-3 sm:text-[15px] sm:leading-7">
                {buildSynthesizedOverview(job, lang)}
              </p>
            </section>

            {/* ==================== 3 & 4. IMPORTANT DATES & APPLICATION FEES ==================== */}
            <div className="grid gap-4 sm:gap-6 sm:grid-cols-2">
              <section
                id="toc-dates"
                className="toc-anchor overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="bg-[#007DA8] px-3.5 py-2 sm:px-5 sm:py-2.5 dark:bg-[#014F6E]">
                  <h2 className="font-display text-sm font-bold text-white sm:text-base">
                    {isHi ? 'महत्वपूर्ण तिथियाँ (Important Dates)' : 'Important Dates'}
                  </h2>
                </div>
                <dl className="divide-y divide-slate-100 px-3.5 py-1.5 text-xs sm:px-5 sm:py-2 sm:text-sm dark:divide-slate-800">
                  {(job.importantDates.length > 0
                    ? job.importantDates
                    : [
                        { labelEn: 'Start Date', labelHi: 'आवेदन प्रारंभ', value: job.startDate },
                        { labelEn: 'Last Date', labelHi: 'अंतिम तिथि', value: job.lastDate },
                        { labelEn: 'Exam Date', labelHi: 'परीक्षा तिथि', value: job.examDate },
                      ]
                  ).map((d, i) => (
                    <div key={i} className="flex items-center justify-between gap-2 py-2 sm:py-2.5">
                      <dt className="text-slate-600 dark:text-slate-400">{isHi ? d.labelHi : d.labelEn}</dt>
                      <dd className="font-mono-tabular text-right font-semibold text-slate-900 dark:text-slate-100">
                        {formatSafeDate(d.value, lang)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section
                id="toc-fees"
                className="toc-anchor overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="bg-[#007DA8] px-3.5 py-2 sm:px-5 sm:py-2.5 dark:bg-[#014F6E]">
                  <h2 className="font-display text-sm font-bold text-white sm:text-base">
                    {isHi ? 'आवेदन शुल्क (Application Fees)' : 'Application Fees'}
                  </h2>
                </div>
                <dl className="divide-y divide-slate-100 px-3.5 py-1.5 text-xs sm:px-5 sm:py-2 sm:text-sm dark:divide-slate-800">
                  {(job.feeDetails.length > 0
                    ? job.feeDetails
                    : [{ category: isHi ? 'आवेदन शुल्क विवरण' : 'Fee Summary', amount: job.applicationFeeSummary }]
                  ).map((f, i) => (
                    <div key={i} className="flex items-center justify-between gap-2 py-2 sm:py-2.5">
                      <dt className="text-slate-600 dark:text-slate-400">{f.category}</dt>
                      <dd className="font-mono-tabular text-right font-semibold text-slate-900 dark:text-slate-100">
                        {f.amount}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            </div>

            {/* ==================== 5. SALARY STRUCTURE ==================== */}
            {salaryRows.length > 0 && (
              <section
                id="toc-salary"
                className="toc-anchor overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="border-b border-slate-100 px-3.5 py-2.5 sm:px-5 sm:py-3.5 dark:border-slate-800">
                  <h2 className="font-display text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                    {isHi ? 'वेतनमान और पे स्केल (Salary Structure & Pay Scale)' : 'Salary Structure & Pay Scale'}
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 sm:text-xs dark:bg-slate-800/60 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-2 sm:px-5 sm:py-3">{isHi ? 'पद का नाम' : 'Post Name'}</th>
                        <th className="px-3 py-2 sm:px-5 sm:py-3">{isHi ? 'पे लेवल' : 'Pay Level'}</th>
                        <th className="px-3 py-2 sm:px-5 sm:py-3">{isHi ? 'वेतनमान / लाभ' : 'Salary / Benefit'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {salaryRows.map((row, idx) => (
                        <tr
                          key={idx}
                          id={salaryRows.length > 1 ? `toc-salary-${slugifyAnchorPart(row.postName, idx)}` : undefined}
                          className="toc-anchor"
                        >
                          <td className="px-3 py-2 font-medium text-slate-900 sm:px-5 sm:py-3 dark:text-slate-100">{row.postName}</td>
                          <td className="px-3 py-2 font-mono-tabular font-semibold text-[#007DA8] sm:px-5 sm:py-3 dark:text-[#01E8FC]">{row.payLevel}</td>
                          <td className="px-3 py-2 font-mono-tabular text-slate-700 sm:px-5 sm:py-3 dark:text-slate-300">
                            {row.salary || row.monthlySalary || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* ==================== 6. POST WISE VACANCY / DETAILS TABLE ==================== */}
            {job.vacancyBreakdown.length > 0 && (
              <section
                id="toc-vacancy"
                className="toc-anchor overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="border-b border-slate-100 px-3.5 py-2.5 sm:px-5 sm:py-3.5 dark:border-slate-800">
                  <h2 className="font-display text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                    {boxMeta.tableHeadingEn}
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 sm:text-xs dark:bg-slate-800/60 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-2 sm:px-5 sm:py-3">{isHi ? 'विवरण / पद / योजना' : 'Post / Scheme / Course'}</th>
                        <th className="px-3 py-2 sm:px-5 sm:py-3">{isHi ? 'संख्या / लाभ' : 'Posts / Benefit'}</th>
                        <th className="px-3 py-2 sm:px-5 sm:py-3">{isHi ? 'पात्रता / विवरण' : 'Eligibility / Details'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {job.vacancyBreakdown.map((row, idx) => (
                        <tr
                          key={idx}
                          id={
                            job.vacancyBreakdown.length > 1
                              ? `toc-vacancy-${slugifyAnchorPart(row.postName, idx)}`
                              : undefined
                          }
                          className="toc-anchor"
                        >
                          <td className="px-3 py-2 font-medium text-slate-900 sm:px-5 sm:py-3 dark:text-slate-100">{row.postName}</td>
                          <td className="px-3 py-2 font-mono-tabular text-slate-700 sm:px-5 sm:py-3 dark:text-slate-300">{row.totalPosts}</td>
                          <td className="px-3 py-2 text-slate-600 sm:px-5 sm:py-3 dark:text-slate-400">{row.eligibility}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* ==================== 7. CATEGORY WISE VACANCY ==================== */}
            {job.categoryVacancies && job.categoryVacancies.length > 0 && (
              <section
                id="toc-category-vacancy"
                className="toc-anchor overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="border-b border-slate-100 px-3.5 py-2.5 sm:px-5 sm:py-3.5 dark:border-slate-800">
                  <h2 className="font-display text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                    Category Wise Vacancy
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 sm:text-xs dark:bg-slate-800/60 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-2 sm:px-5 sm:py-3">{isHi ? 'श्रेणी' : 'Category'}</th>
                        <th className="px-3 py-2 sm:px-5 sm:py-3">{isHi ? 'पद संख्या' : 'Posts'}</th>
                        <th className="px-3 py-2 sm:px-5 sm:py-3">{isHi ? 'टिप्पणी' : 'Remarks'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {job.categoryVacancies.map((row, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 font-semibold text-slate-900 sm:px-5 sm:py-3 dark:text-slate-100">{row.category}</td>
                          <td className="px-3 py-2 font-mono-tabular font-bold text-[#007DA8] sm:px-5 sm:py-3 dark:text-[#01E8FC]">{row.posts}</td>
                          <td className="px-3 py-2 text-slate-600 sm:px-5 sm:py-3 dark:text-slate-400">{row.remarks || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* ==================== 8. AGE LIMIT & QUALIFICATION ==================== */}
            <section
              id="toc-eligibility"
              className="toc-anchor rounded-xl border border-slate-200 bg-white p-3.5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <h2 className="border-b border-slate-100 pb-2.5 font-display text-sm font-bold text-slate-900 sm:pb-3 sm:text-base dark:border-slate-800 dark:text-white">
                {isHi ? 'आयु सीमा और शैक्षणिक योग्यता (Age Limit & Qualification)' : 'Age Limit & Qualification'}
              </h2>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:mt-3 sm:text-sm">
                {isHi
                  ? 'आवेदन करने से पहले सुनिश्चित करें कि आपकी आयु सीमा और शैक्षणिक योग्यता आधिकारिक अधिसूचना के मानकों के अनुरूप हो। आरक्षित वर्गों (SC/ST/OBC/PwBD/Ex-Servicemen) को सरकारी नियमों के अनुसार अतिरिक्त आयु छूट देय होती है।'
                  : 'Ensure you meet the official age limit and educational qualification criteria before applying. Category-wise upper age relaxation applies strictly as per official recruitment rules.'}
              </p>
              <div className="mt-3 grid gap-2.5 text-xs sm:mt-4 sm:gap-4 sm:text-sm sm:grid-cols-2">
                <div
                  id="toc-eligibility-age"
                  className="toc-anchor rounded-lg border border-slate-100 bg-slate-50/70 p-3 sm:p-4 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <h3 className="text-[11px] font-bold uppercase tracking-wide text-[#007DA8] sm:text-xs dark:text-[#01E8FC]">
                    {isHi ? 'आयु सीमा एवं छूट (Age Limit & Relaxation)' : 'Age Limit & Relaxation'}
                  </h3>
                  <p className="mt-1 font-semibold text-slate-900 sm:mt-1.5 dark:text-white">{job.ageLimit}</p>
                </div>
                <div
                  id="toc-eligibility-qualification"
                  className="toc-anchor rounded-lg border border-slate-100 bg-slate-50/70 p-3 sm:p-4 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <h3 className="text-[11px] font-bold uppercase tracking-wide text-[#007DA8] sm:text-xs dark:text-[#01E8FC]">
                    {isHi ? 'शैक्षणिक योग्यता (Educational Qualification)' : 'Educational Qualification'}
                  </h3>
                  <p className="mt-1 font-semibold text-slate-900 sm:mt-1.5 dark:text-white">{job.qualification}</p>
                </div>
              </div>
              {job.vacancyBreakdown.length > 1 && (
                <div
                  id="toc-eligibility-postwise"
                  className="toc-anchor mt-3 rounded-lg border border-slate-200/80 bg-slate-50/60 p-3 sm:mt-4 sm:p-4 dark:border-slate-800 dark:bg-slate-950/40"
                >
                  <h3 className="text-[11px] font-bold uppercase tracking-wide text-[#007DA8] sm:text-xs dark:text-[#01E8FC]">
                    {isHi ? 'पद-वार योग्यता मानदंड (Post-Wise Qualification)' : 'Post-Wise Qualification Criteria'}
                  </h3>
                  <ul className="mt-2 divide-y divide-slate-200/70 text-xs sm:mt-2.5 dark:divide-slate-800">
                    {job.vacancyBreakdown.map((row, idx) => (
                      <li key={idx} className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                        <span className="font-semibold text-slate-900 dark:text-white">{row.postName}</span>
                        <span className="text-slate-600 dark:text-slate-300">{row.eligibility}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            {/* ==================== BASIC REQUIREMENTS (IF PROVIDED) ==================== */}
            {job.basicRequirements && job.basicRequirements.length > 0 && (
              <section
                id="toc-basic-requirements"
                className="toc-anchor rounded-xl border border-slate-200 bg-white p-3.5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <h2 className="border-b border-slate-100 pb-2.5 font-display text-sm font-bold text-slate-900 sm:pb-3 sm:text-base dark:border-slate-800 dark:text-white">
                  {isHi ? 'बेसिक ज़रूरी शर्तें (Basic Requirements)' : 'Basic Requirements'}
                </h2>
                <ul className="mt-2.5 space-y-2 text-xs text-slate-700 sm:mt-3 sm:space-y-2.5 sm:text-sm dark:text-slate-300">
                  {job.basicRequirements.map((req, idx) => (
                    <li key={idx} className="flex items-start gap-2 sm:gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 sm:h-4 sm:w-4 dark:text-emerald-400" />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* ==================== 9. REQUIRED DOCUMENTS ==================== */}
            {documentsList.length > 0 && (
              <section
                id="toc-documents"
                className="toc-anchor rounded-xl border border-slate-200 bg-white p-3.5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <h2 className="border-b border-slate-100 pb-2.5 font-display text-sm font-bold text-slate-900 sm:pb-3 sm:text-base dark:border-slate-800 dark:text-white">
                  {isHi ? 'ज़रूरी डॉक्यूमेंट्स लिस्ट (Required Documents Checklist)' : 'Required Documents Checklist'}
                </h2>
                <ul className="mt-2.5 space-y-2 text-xs text-slate-700 sm:mt-3 sm:space-y-2.5 sm:text-sm dark:text-slate-300">
                  {documentsList.map((doc, idx) => (
                    <li key={idx} className="flex items-start gap-2 sm:gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#007DA8] sm:h-4 sm:w-4 dark:text-[#01E8FC]" />
                      <span>{doc}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* ==================== PHYSICAL STANDARDS (PET / PST) ==================== */}
            {job.physicalStandards && job.physicalStandards.length > 0 && (
              <section
                id="toc-physical"
                className="toc-anchor overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="border-b border-slate-100 px-3.5 py-2.5 sm:px-5 sm:py-3.5 dark:border-slate-800">
                  <h2 className="font-display text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                    {isHi ? 'शारीरिक मानक और दक्षता परीक्षा (Physical Standards — PET / PST)' : 'Physical Standards (PET / PST)'}
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 sm:text-xs dark:bg-slate-800/60 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-2 sm:px-5 sm:py-3">{isHi ? 'श्रेणी / पैरामीटर' : 'Category / Metric'}</th>
                        <th className="px-3 py-2 sm:px-5 sm:py-3">{isHi ? 'पुरुष (Male)' : 'Male'}</th>
                        <th className="px-3 py-2 sm:px-5 sm:py-3">{isHi ? 'महिला (Female)' : 'Female'}</th>
                        <th className="px-3 py-2 sm:px-5 sm:py-3">{isHi ? 'विवरण' : 'Remarks'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {job.physicalStandards.map((row, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 font-semibold text-slate-900 sm:px-5 sm:py-3 dark:text-slate-100">
                            {row.category}
                          </td>
                          <td className="px-3 py-2 font-mono-tabular text-slate-700 sm:px-5 sm:py-3 dark:text-slate-300">
                            {row.male || '—'}
                          </td>
                          <td className="px-3 py-2 font-mono-tabular text-slate-700 sm:px-5 sm:py-3 dark:text-slate-300">
                            {row.female || '—'}
                          </td>
                          <td className="px-3 py-2 text-slate-600 sm:px-5 sm:py-3 dark:text-slate-400">
                            {row.remarks || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* ==================== SMART NON-REPEATING INLINE CALLOUT #2 ==================== */}
            {inlineCallouts[1] && (
              <RelatedReadingWidget
                variant="inline"
                items={[inlineCallouts[1]]}
                lang={lang}
                onNavigate={navigate}
                slotIndex={1}
              />
            )}

            {/* ==================== 10. SELECTION PROCESS ==================== */}
            {job.selectionProcess.length > 0 && (
              <section
                id="toc-selection"
                className="toc-anchor rounded-xl border border-slate-200 bg-white p-3.5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <h2 className="border-b border-slate-100 pb-2.5 font-display text-sm font-bold text-slate-900 sm:pb-3 sm:text-base dark:border-slate-800 dark:text-white">
                  {boxMeta.stepsHeadingEn}
                </h2>
                <ol className="mt-2.5 space-y-2 text-xs text-slate-700 sm:mt-3 sm:space-y-2.5 sm:text-sm dark:text-slate-300">
                  {job.selectionProcess.map((step, i) => (
                    <li key={i} className="flex gap-2.5 sm:gap-3">
                      <span className="font-mono-tabular font-bold text-[#007DA8] dark:text-[#01E8FC]">
                        {String(i + 1).padStart(2, '0')}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* ==================== 11. EXAM PATTERN & SYLLABUS ==================== */}
            {job.examPattern && job.examPattern.length > 0 && (
              <section
                id="toc-pattern"
                className="toc-anchor overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="border-b border-slate-100 px-3.5 py-2.5 sm:px-5 sm:py-3.5 dark:border-slate-800">
                  <h2 className="font-display text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                    {isHi ? 'परीक्षा पैटर्न व सिलेबस (Exam Pattern & Syllabus)' : 'Exam Pattern & Syllabus'}
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 sm:text-xs dark:bg-slate-800/60 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-2 sm:px-5 sm:py-3">{isHi ? 'विषय / सेक्शन' : 'Subject / Section'}</th>
                        <th className="px-3 py-2 sm:px-5 sm:py-3">{isHi ? 'प्रश्न' : 'Questions'}</th>
                        <th className="px-3 py-2 sm:px-5 sm:py-3">{isHi ? 'अंक' : 'Marks'}</th>
                        <th className="px-3 py-2 sm:px-5 sm:py-3">{isHi ? 'अवधि' : 'Duration'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {job.examPattern.map((row, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 font-medium text-slate-900 sm:px-5 sm:py-3 dark:text-slate-100">{row.subject}</td>
                          <td className="px-3 py-2 font-mono-tabular text-slate-700 sm:px-5 sm:py-3 dark:text-slate-300">{row.questions}</td>
                          <td className="px-3 py-2 font-mono-tabular font-semibold text-[#007DA8] sm:px-5 sm:py-3 dark:text-[#01E8FC]">{row.marks}</td>
                          <td className="px-3 py-2 text-slate-600 sm:px-5 sm:py-3 dark:text-slate-400">{row.duration || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* ==================== 12. HOW TO APPLY ONLINE ==================== */}
            {howToApplyList.length > 0 && (
              <section
                id="toc-how-to-apply"
                className="toc-anchor rounded-xl border border-slate-200 bg-white p-3.5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <h2 className="border-b border-slate-100 pb-2.5 font-display text-sm font-bold text-slate-900 sm:pb-3 sm:text-base dark:border-slate-800 dark:text-white">
                  {isHi ? 'ऑनलाइन आवेदन कैसे करें (How to Apply Step-by-Step)' : 'How to Apply Online Step-by-Step'}
                </h2>
                <ol className="mt-2.5 space-y-2.5 text-xs leading-relaxed text-slate-700 sm:mt-3 sm:space-y-3 sm:text-sm dark:text-slate-300">
                  {howToApplyList.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 sm:gap-3">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007DA8] font-mono-tabular text-[11px] font-bold text-white sm:h-6 sm:w-6 sm:text-xs">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* ==================== 13. IMPORTANT SUMMARY ==================== */}
            <section
              id="toc-summary"
              className="toc-anchor rounded-xl border border-slate-200 bg-white p-3.5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <h2 className="border-b border-slate-100 pb-2.5 font-display text-sm font-bold text-slate-900 sm:pb-3 sm:text-base dark:border-slate-800 dark:text-white">
                {isHi ? 'महत्वपूर्ण सारांश (Important Summary)' : 'Important Summary'}
              </h2>
              <p className="mt-2.5 text-xs leading-6 text-slate-700 sm:mt-3 sm:text-sm sm:leading-7 dark:text-slate-300">
                {buildSynthesizedClosingSummary(job, lang)}
              </p>
            </section>

            {/* ==================== SMART NON-REPEATING INLINE CALLOUT #3 ==================== */}
            {inlineCallouts[2] && (
              <RelatedReadingWidget
                variant="inline"
                items={[inlineCallouts[2]]}
                lang={lang}
                onNavigate={navigate}
                slotIndex={2}
              />
            )}

            {/* ==================== 14. EXPANDED IMPORTANT OFFICIAL DIRECT LINKS TABLE ==================== */}
            <section
              id="toc-direct-links"
              className="toc-anchor overflow-hidden rounded-xl border-[1.5px] border-[#007DA8]/70 bg-white dark:border-[#02AFCD]/50 dark:bg-slate-900"
            >
              <div className="bg-[#007DA8] px-3.5 py-2.5 text-center sm:px-5 sm:py-3 dark:bg-[#014F6E]">
                <h2 className="font-display text-sm font-bold text-white sm:text-base">
                  {isHi ? 'महत्वपूर्ण ऑफिशियल डायरेक्ट लिंक्स (Important Official Direct Links)' : 'Important Official Direct Links'}
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600 sm:text-xs dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
                    <tr>
                      <th className="w-[64%] px-3 py-2 sm:px-5 sm:py-2.5">{isHi ? 'विवरण (Particulars)' : 'Particulars'}</th>
                      <th className="px-3 py-2 text-right sm:px-5 sm:py-2.5">{isHi ? 'डायरेक्ट लिंक' : 'Direct Link'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/90 dark:divide-slate-800">
                    {officialDirectLinkRows.map((row, idx) => (
                      <tr key={idx} className="even:bg-slate-50/40 dark:even:bg-slate-950/30">
                        <td className="px-3 py-2.5 font-semibold text-slate-900 sm:px-5 sm:py-3 sm:font-bold dark:text-white">
                          <span>{row.label}</span>
                          {row.note && (
                            <span className="mt-0.5 block text-[10.5px] font-normal text-slate-500 sm:text-[11px] dark:text-slate-400">
                              {row.note}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right sm:px-5 sm:py-3">
                          {row.url ? (
                            <a
                              href={row.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-testid="direct-link-btn"
                              aria-label={`${row.label} — Click Here`}
                              className={`inline-flex h-8 w-[104px] sm:w-[114px] shrink-0 items-center justify-center gap-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                                idx === 0
                                  ? 'bg-[#007DA8] text-white hover:bg-[#006285]'
                                  : row.isSyllabusRow
                                    ? 'bg-violet-700 text-white hover:bg-violet-800 dark:bg-violet-600 dark:hover:bg-violet-500'
                                    : 'border border-[#007DA8] text-[#007DA8] hover:bg-[#007DA8] hover:text-white dark:border-[#01E8FC] dark:text-[#01E8FC] dark:hover:bg-[#007DA8] dark:hover:text-white'
                              }`}
                            >
                              <span>Click Here</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ) : row.internalHref ? (
                            <a
                              href={row.internalHref}
                              onClick={(e) => {
                                e.preventDefault();
                                navigate(row.internalHref!);
                              }}
                              data-testid="direct-link-btn"
                              aria-label={`${row.label} — Click Here`}
                              className="inline-flex h-8 w-[104px] sm:w-[114px] shrink-0 items-center justify-center gap-1 rounded-lg bg-violet-700 text-xs font-bold text-white transition-colors hover:bg-violet-800 whitespace-nowrap"
                            >
                              <span>Click Here</span>
                              <ArrowRight className="h-3 w-3 shrink-0" />
                            </a>
                          ) : (
                            <span className="inline-flex h-8 w-[104px] sm:w-[114px] items-center justify-end text-xs font-medium text-slate-500 dark:text-slate-400">
                              {row.linkText || (isHi ? 'जल्द उपलब्ध' : 'Coming Soon')}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}

                    {/* Category Archive Internal Row */}
                    <tr className="even:bg-slate-50/40 dark:even:bg-slate-950/30">
                      <td className="px-3 py-2.5 font-semibold text-slate-900 sm:px-5 sm:py-3 sm:font-bold dark:text-white">
                        {isHi ? `${boxMeta.titleEn} के सभी ताज़ा अपडेट्स` : `All ${boxMeta.titleEn} Updates`}
                      </td>
                      <td className="px-3 py-2.5 text-right sm:px-5 sm:py-3">
                        <a
                          href={`/jobs?type=${encodeURIComponent(job.type)}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/jobs?type=${encodeURIComponent(job.type)}`);
                          }}
                          data-testid="direct-link-btn"
                          aria-label={`All ${boxMeta.titleEn} Updates — Click Here`}
                          className="inline-flex h-8 w-[104px] sm:w-[114px] shrink-0 items-center justify-center gap-1 rounded-lg border border-[#007DA8] text-xs font-bold text-[#007DA8] transition-colors hover:bg-[#007DA8] hover:text-white dark:border-[#01E8FC] dark:text-[#01E8FC] dark:hover:bg-[#007DA8] dark:hover:text-white whitespace-nowrap"
                        >
                          <span>Click Here</span>
                          <ArrowRight className="h-3 w-3 shrink-0" />
                        </a>
                      </td>
                    </tr>

                    {/* Telegram Channel Row — ONLY clickable hyperlink if configured in Owner Panel; plain text otherwise */}
                    <tr className="even:bg-slate-50/40 dark:even:bg-slate-950/30">
                      <td className="px-3 py-2.5 font-semibold text-slate-900 sm:px-5 sm:py-3 sm:font-bold dark:text-white">
                        {isHi ? 'टेलीग्राम चैनल (Telegram Channel)' : 'Join Telegram Channel'}
                      </td>
                      <td className="px-3 py-2.5 text-right sm:px-5 sm:py-3">
                        {safeTelegram ? (
                          <a
                            href={safeTelegram}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid="direct-link-btn"
                            aria-label="Join Telegram Channel — Click Here"
                            className="inline-flex h-8 w-[104px] sm:w-[114px] shrink-0 items-center justify-center gap-1 rounded-lg bg-sky-600 text-xs font-bold text-white transition-colors hover:bg-sky-700 whitespace-nowrap"
                          >
                            <span>Click Here</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="inline-flex h-8 w-[104px] sm:w-[114px] items-center justify-end text-xs font-medium text-slate-500 dark:text-slate-400">
                            {isHi ? 'शीघ्र उपलब्ध' : 'Coming Soon'}
                          </span>
                        )}
                      </td>
                    </tr>

                    {/* WhatsApp Channel Row — ONLY clickable hyperlink if configured in Owner Panel; plain text otherwise */}
                    <tr className="even:bg-slate-50/40 dark:even:bg-slate-950/30">
                      <td className="px-3 py-2.5 font-semibold text-slate-900 sm:px-5 sm:py-3 sm:font-bold dark:text-white">
                        {isHi ? 'व्हाट्सएप चैनल (WhatsApp Channel)' : 'Join WhatsApp Channel'}
                      </td>
                      <td className="px-3 py-2.5 text-right sm:px-5 sm:py-3">
                        {safeWhatsapp ? (
                          <a
                            href={safeWhatsapp}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid="direct-link-btn"
                            aria-label="Join WhatsApp Channel — Click Here"
                            className="inline-flex h-8 w-[104px] sm:w-[114px] shrink-0 items-center justify-center gap-1 rounded-lg bg-emerald-600 text-xs font-bold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap"
                          >
                            <span>Click Here</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="inline-flex h-8 w-[104px] sm:w-[114px] items-center justify-end text-xs font-medium text-slate-500 dark:text-slate-400">
                            {isHi ? 'शीघ्र उपलब्ध' : 'Coming Soon'}
                          </span>
                        )}
                      </td>
                    </tr>

                    {/* Latest Govt Jobs Portal Home Row */}
                    <tr className="even:bg-slate-50/40 dark:even:bg-slate-950/30">
                      <td className="px-3 py-2.5 font-semibold text-slate-900 sm:px-5 sm:py-3 sm:font-bold dark:text-white">
                        {isHi ? 'लेटेस्ट गवर्नमेंट जॉब्स व अपडेट्स पोर्टल' : 'Latest Government Jobs & Updates Portal'}
                      </td>
                      <td className="px-3 py-2.5 text-right sm:px-5 sm:py-3">
                        <a
                          href="/jobs"
                          onClick={(e) => {
                            e.preventDefault();
                            navigate('/jobs');
                          }}
                          data-testid="direct-link-btn"
                          aria-label="Latest Government Jobs & Updates Portal — Click Here"
                          className="inline-flex h-8 w-[104px] sm:w-[114px] shrink-0 items-center justify-center gap-1 rounded-lg bg-[#00122E] text-xs font-bold text-white transition-colors hover:bg-[#007DA8] dark:bg-[#007DA8] dark:hover:bg-[#006285] whitespace-nowrap"
                        >
                          <span>Click Here</span>
                          <ArrowRight className="h-3 w-3 shrink-0" />
                        </a>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            {/* ==================== 15. FAQS ACCORDION ==================== */}
            {faqList.length > 0 && (
              <section
                id="toc-faqs"
                className="toc-anchor rounded-xl border border-slate-200 bg-white p-3.5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <h2 className="border-b border-slate-100 pb-2.5 font-display text-sm font-bold text-slate-900 sm:pb-3 sm:text-base dark:border-slate-800 dark:text-white">
                  {isHi ? 'अक्सर पूछे जाने वाले सवाल (FAQs)' : 'Frequently Asked Questions (FAQs)'}
                </h2>
                <div className="mt-2.5 divide-y divide-slate-100 sm:mt-3 dark:divide-slate-800">
                  {faqList.map((faq, idx) => {
                    const isOpen = openFaqIdx === idx;
                    return (
                      <div key={idx} className="py-3">
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                          aria-expanded={isOpen}
                          className="flex w-full items-center justify-between gap-3 text-left text-sm font-bold text-slate-900 hover:text-[#007DA8] dark:text-white dark:hover:text-[#01E8FC] cursor-pointer"
                        >
                          <span>
                            Q{idx + 1}. {isHi ? faq.questionHi : faq.questionEn}
                          </span>
                          {isOpen ? (
                            <ChevronUp className="h-4 w-4 shrink-0 text-[#007DA8] dark:text-[#01E8FC]" />
                          ) : (
                            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                          )}
                        </button>
                        {isOpen && (
                          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                            {isHi ? faq.answerHi : faq.answerEn}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* ==================== SMART ANTI-REPEAT BOTTOM "ये भी पढ़ें" STAR-BULLETED LIST ==================== */}
            {bottomRelatedList.length > 0 && (
              <RelatedReadingWidget
                variant="list"
                items={bottomRelatedList}
                lang={lang}
                onNavigate={navigate}
                headingMix="ये भी पढ़ें — ताज़ा भर्तियाँ और ज़रूरी अपडेट्स"
                headingHi="ये भी पढ़ें"
                headingEn="Read Also — Fresh Verified Updates"
              />
            )}

            {/* ==================== ABOUT PRAVEJ AHMAD AUTHOR BIO BOX ONLY (REAL PHOTO ONLY HERE, NO COMMENTS) ==================== */}
            <section
              aria-label={`About ${DEFAULT_AUTHOR_NAME_EN}`}
              data-testid="author-bio-box"
              className="rounded-xl border border-slate-200 bg-slate-50/90 p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900/90"
            >
              <div className="flex flex-col items-start gap-4 sm:flex-row">
                <img
                  src="/author-pravej.jpg"
                  alt="Pravej Ahmad"
                  width={68}
                  height={68}
                  loading="lazy"
                  decoding="async"
                  className="h-[68px] w-[68px] shrink-0 rounded-2xl border-2 border-[#007DA8]/50 object-cover object-top shadow-sm dark:border-[#01E8FC]/50"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#007DA8] dark:text-[#01E8FC]">
                    {isHi ? 'लेखक व संपादक परिचय' : 'About The Author'}
                  </p>
                  <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-white">
                    About {DEFAULT_AUTHOR_NAME_EN}
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
                    {isHi
                      ? 'प्रवेज अहमद (Pravej Ahmad) NextGenEra AI Cyber के संस्थापक, संपादक व डिजिटल सेवा विशेषज्ञ हैं। वे सरकारी नौकरियों, आगामी भर्तियों, एडमिट कार्ड, सरकारी रिज़ल्ट, छात्रवृत्ति, सरकारी योजनाओं तथा ऑनलाइन प्रमाण-पत्र सेवाओं की 100% आधिकारिक-स्रोत-आधारित, सटीक और आसान भाषा में संपूर्ण जानकारी पाठकों तक पहुँचाते हैं। प्रत्येक लेख को आधिकारिक वेबसाइट और नोटिफिकेशन PDF से मिलान करके प्रकाशित किया जाता है ताकि छात्रों और अभ्यर्थियों को सही समय पर भरोसेमंद मार्गदर्शन मिल सके।'
                      : 'Pravej Ahmad is the Founder, Lead Editor & Digital Services Specialist at NextGenEra AI Cyber. He specializes in delivering 100% official-source-verified, accurate, and easy-to-follow guides covering Central & State Government Jobs, Upcoming Recruitments, Admit Cards, Exam Results, Scholarships, Sarkari Yojana, and Digital Certificate services. Every publication is cross-checked against official government portals and advertisement PDFs so aspirants receive timely, trustworthy guidance.'}
                  </p>
                </div>
              </div>
            </section>
          </article>

          {/* ==================== RIGHT SIDEBAR (STICKY ON PC, BELOW ARTICLE ON MOBILE) ==================== */}
          <aside className="min-w-0 space-y-6 lg:col-span-4">
            <div className="space-y-6 lg:sticky lg:top-24">
              {/* Recent Posts Box */}
              <RecentPostsWidget posts={recentPosts} currentSlug={job.slug} />

              {/* Max-5 Latest Official Updates Timeline */}
              <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="border-b border-slate-100 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    {isHi ? 'ताज़ा ऑफिशियल अपडेट्स (Latest Official Updates)' : 'Latest Official Updates'}
                  </h2>
                </div>
                <div className="p-5">
                  {job.aiUpdates.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isHi ? 'अभी कोई अतिरिक्त अपडेट नहीं है।' : 'No additional updates posted yet.'}
                    </p>
                  ) : (
                    <div className="space-y-4 divide-y divide-slate-100 dark:divide-slate-800">
                      {job.aiUpdates.slice(0, 5).map((upd) => {
                        const safeUpdUrl = sanitizeUrl(upd.officialUrl);
                        return (
                          <div key={upd.id} className="pt-3 first:pt-0">
                            <p className="font-mono-tabular text-xs font-semibold text-[#007DA8] dark:text-[#01E8FC]">
                              {formatSafeDate(upd.date, lang)}
                            </p>
                            <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                              {upd.titleEn}
                            </h3>
                            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                              {isHi ? upd.summaryHi || upd.summaryEn : upd.summaryEn}
                            </p>
                            {safeUpdUrl && (
                              <a
                                href={safeUpdUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#007DA8] hover:underline dark:text-[#01E8FC]"
                              >
                                <span>{isHi ? 'आधिकारिक लिंक' : 'Official Link'}</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>

              {/* Related Explainer Video */}
              {relatedVideo && (
                <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#007DA8] dark:text-[#01E8FC]">
                    <PlayCircle className="h-4 w-4" />
                    <span>{isHi ? 'संबंधित एक्सप्लेनर वीडियो' : 'Related Explainer Video'}</span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                    {relatedVideo.titleEn}
                  </h3>
                  <button
                    type="button"
                    onClick={() => navigate(`/videos/${relatedVideo.slug}`)}
                    className="mt-3 text-xs font-semibold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer"
                  >
                    {isHi ? 'वीडियो व नोट्स देखें →' : 'Watch video & notes →'}
                  </button>
                </section>
              )}

              {/* Related Current Affairs */}
              {relatedCurrentAffair && (
                <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-400">
                    <FileText className="h-4 w-4" />
                    <span>{isHi ? 'संबंधित समसामयिकी' : 'Related Current Affairs'}</span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                    {relatedCurrentAffair.headlineEn}
                  </h3>
                  <button
                    type="button"
                    onClick={() => navigate(`/current-affairs/${relatedCurrentAffair.slug}`)}
                    className="mt-3 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400 cursor-pointer"
                  >
                    {isHi ? 'लेख व MCQ पढ़ें →' : 'Read brief & MCQs →'}
                  </button>
                </section>
              )}
            </div>
          </aside>
        </div>
      </div>
    </>
  );
};
