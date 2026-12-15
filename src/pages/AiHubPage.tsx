import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Cpu,
  ExternalLink,
  Filter,
  Home,
  Layers,
  RefreshCw,
  Search,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { AiHubModel, AiHubSubject, AiHubTopic, AiModelCategory } from '../../shared/types';
import {
  AI_HUB_SUBJECTS,
  AI_MODEL_CATEGORIES,
  DEFAULT_AI_HUB_MODELS,
  DEFAULT_AI_HUB_TOPICS,
  filterAiModels,
  filterAiTopics,
  getAiHubStats,
} from '../../shared/v30AiHubCatalog';
import {
  AiModelFullGuidePage,
  AiRecipeFullGuidePage,
  AiTopicFullLessonPage,
  type FreeAiRecipe,
} from '../components/AiHubDetailView';
import { MicroDateCaption } from '../components/MicroDateCaption';
import { isHindiLike, useApp } from '../context/AppContext';
import { fetchPublicJson } from '../lib/api';
import { recordRecentlyViewed } from '../utils/recentlyViewed';
import { applyRouteSeo } from '../utils/seo';

const FREE_AI_RECIPES: FreeAiRecipe[] = [
  {
    id: 'free-website-ai',
    badgeEn: 'Website · ₹0 Cost',
    badgeHi: 'वेबसाइट · ₹0 खर्च',
    timeEn: '20 Mins',
    timeHi: '20 मिनट',
    titleEn: 'Build & Publish a Fast Mobile-Friendly Website Free with AI',
    titleHi: 'AI से 20 मिनट में अपनी फ्री वेबसाइट बनाएं और लाइव पब्लिश करें',
    summaryEn: 'Turn a plain Hindi/English description into a responsive portfolio, coaching center, or cyber cafe website hosted free forever.',
    summaryHi: 'सिर्फ हिंदी-इंग्लिश में अपना आइडिया लिखकर प्रोफेशनल पोर्टफोलियो, कोचिंग या साइबर कैफे वेबसाइट बनाएं और 100% फ्री होस्ट करें।',
    freeTools: ['Google AI Studio', 'GitHub Pages', 'Cloudflare Pages', 'Tailwind CSS'],
    stepsEn: [
      'Write your website sections (Home, Services, Contact, WhatsApp button) in simple bullet points.',
      'Paste the starter prompt into Google AI Studio or Claude Free to generate a clean single-file HTML or React site.',
      'Push the files to a free GitHub repository and connect Cloudflare Pages or GitHub Pages for free HTTPS hosting.',
    ],
    stepsHi: [
      'अपनी वेबसाइट के सेक्शन (होम, सेवाएँ, संपर्क, WhatsApp बटन) आसान पॉइंट्स में लिख लें।',
      'नीचे दिया Starter Prompt Google AI Studio या Claude Free में पेस्ट करके मोबाइल-फ्रेंडली वेबसाइट कोड बनवाएँ।',
      'फाइल को फ्री GitHub रिपॉजिटरी पर डालकर Cloudflare Pages या GitHub Pages से फ्री HTTPS डोमेन पर लाइव करें।',
    ],
    starterPrompt:
      'Build a fast, mobile-first single-page website for an Indian digital service & exam guidance center in clean Hindi-English mix. Include Hero, Services Grid, Timings, FAQ, and Contact section with high contrast and zero paid libraries.',
  },
  {
    id: 'free-pwa-app-ai',
    badgeEn: 'App & PWA · Free',
    badgeHi: 'मोबाइल ऐप (PWA) · फ्री',
    timeEn: '30 Mins',
    timeHi: '30 मिनट',
    titleEn: 'Create an Offline-First Android / Web App (PWA) Without Coding Fees',
    titleHi: 'बिना पैसे खर्च किए ऑफ़लाइन चलने वाला Mobile Web App (PWA) बनाएं',
    summaryEn: 'Build a daily study tracker, mock-test timer, or shop billing tool that installs directly on Android home screens and works offline.',
    summaryHi: 'डेली स्टडी ट्रैकर, मॉक टेस्ट टाइमर या दुकान बिलिंग ऐप बनाएं जो सीधे Android फोन में इंस्टॉल हो और इंटरनेट बंद होने पर भी चले।',
    freeTools: ['Google AI Studio', 'Vite + React', 'Service Worker (PWA)', 'Vercel Free'],
    stepsEn: [
      'Define the 3 core screens of your app and ask AI to store data safely in browser localStorage.',
      'Add a Web App Manifest (manifest.webmanifest) and Service Worker so Android Chrome shows "Install App".',
      'Test on mobile viewport (390px) and deploy free on Cloudflare Pages or Vercel Hobby.',
    ],
    stepsHi: [
      'अपने ऐप की 3 मुख्य स्क्रीन तय करें और AI से डेटा ब्राउज़र localStorage में सुरक्षित रखने को कहें।',
      'Web App Manifest और Service Worker जुड़वाएँ ताकि Android Chrome में "Install App" विकल्प दिखे।',
      'मोबाइल स्क्रीन (390px) पर जाँच करें और Cloudflare Pages / Vercel Free पर लाइव करें।',
    ],
    starterPrompt:
      'Create an offline-ready Progressive Web App (PWA) study & revision planner for Indian competitive exam students using React, Tailwind CSS, and localStorage. Include daily targets, Pomodoro timer, and Hindi-English labels.',
  },
  {
    id: 'free-mcp-connectors',
    badgeEn: 'MCP & Skills · Pro',
    badgeHi: 'MCP व कनेक्टर्स · प्रो',
    timeEn: '15 Mins',
    timeHi: '15 मिनट',
    titleEn: 'Connect MCP Servers, Connectors, Skills & Plugins 100% Free',
    titleHi: 'MCP सर्वर, कनेक्टर्स, स्किल्स और प्लगइन्स को फ्री में कनेक्ट करें',
    summaryEn: 'Let Claude, ChatGPT, or Gemini directly read live portals, publish verified updates, and automate repetitive tasks safely via Model Context Protocol.',
    summaryHi: 'Model Context Protocol (MCP) की मदद से अपने AI को लाइव वेबसाइट, डेटाबेस या पोर्टल से सुरक्षित जोड़ें ताकि AI खुद वेरिफाइड अपडेट कर सके।',
    freeTools: ['MCP Standard (Open)', 'Claude Desktop / Web', 'ChatGPT Connectors', 'Cloudflare Workers Free'],
    stepsEn: [
      'Copy your secure MCP endpoint URL (e.g. /mcp) and Bearer token / OAuth authorization.',
      'Open Settings -> Connectors / MCP in Claude, Cursor, or VS Code Copilot Free and add the server URL.',
      'Test a read-only tool first (whoami / list) before enabling publish tools with strict validation rules.',
    ],
    stepsHi: [
      'अपना सुरक्षित MCP Endpoint URL (जैसे /mcp) और एक्सेस टोकन तैयार रखें।',
      'Claude, Cursor या VS Code में Settings → Connectors / MCP खोलकर सर्वर URL जोड़ें।',
      'पहले read-only टूल से कनेक्शन टेस्ट करें और फिर नियम-आधारित ऑटोमेशन शुरू करें।',
    ],
    starterPrompt:
      'Explain step-by-step in simple Hindi-English mix how Model Context Protocol (MCP) works, how to connect a free remote MCP server to Claude or VS Code, and 5 best safety practices for tool permissions.',
  },
  {
    id: 'free-exam-prep-ai',
    badgeEn: 'SSC / RRB / UPSC',
    badgeHi: 'सरकारी परीक्षा · फ्री',
    timeEn: '10 Mins',
    timeHi: '10 मिनट',
    titleEn: 'Crack Govt Exams 2× Faster: PYQ Analysis, Short Notes & Bilingual Quiz',
    titleHi: 'फ्री AI से SSC, RRB, UPSC व State Exams की स्मार्ट तैयारी कैसे करें',
    summaryEn: 'Convert long NCERT chapters and daily news into crisp Hindi-English one-liners, memory tricks, and exam-level MCQs with explanations.',
    summaryHi: 'बड़े NCERT अध्यायों और डेली न्यूज़ को तुरंत आसान हिंदी-इंग्लिश वन-लाइनर, शॉर्ट ट्रिक्स और परीक्षा-स्तरीय MCQs में बदलें।',
    freeTools: ['NotebookLM (Free)', 'Google Gemini Free', 'Perplexity Free', 'Sarvam AI'],
    stepsEn: [
      'Upload official NCERT PDFs or syllabus into Google NotebookLM for 100% source-grounded Q&A without hallucinations.',
      'Generate 15 bilingual PYQ-style MCQs per chapter with 1-line elimination logic and revision flashcards.',
      'Cross-verify every date, article, and official vacancy detail on NextGenEra AI Cyber before finalizing notes.',
    ],
    stepsHi: [
      'आधिकारिक NCERT PDF या सिलेबस को Google NotebookLM (फ्री) में अपलोड करके बिना गलती के सटीक नोट्स निकालें।',
      'हर अध्याय से 15 हिंदी-इंग्लिश PYQ-स्टाइल प्रश्न और 1-लाइन रिवीजन ट्रिक्स बनवाएँ।',
      'हर महत्वपूर्ण तिथि, अनुच्छेद और भर्ती जानकारी को NextGenEra AI Cyber के आधिकारिक स्रोत से मिलान ज़रूर करें।',
    ],
    starterPrompt:
      'Act as an expert SSC CGL & Railway RRB mentor. Create 10 high-yield revision one-liners and 5 exam-level bilingual (Hindi + English) MCQs with short explanations on Indian Polity Fundamental Rights (Articles 12-35).',
  },
  {
    id: 'free-nocode-automation',
    badgeEn: 'Automation · ₹0',
    badgeHi: 'ऑटोमेशन · ₹0',
    timeEn: '25 Mins',
    timeHi: '25 मिनट',
    titleEn: 'Build Free Daily AI Workflows & Telegram / Sheet Alerts',
    titleHi: 'फ्री नो-कोड AI ऑटोमेशन — डेली अलर्ट्स और Google Sheet सिंक',
    summaryEn: 'Automate morning news summaries, exam deadline reminders, and spreadsheet tracking using free community tiers and webhooks.',
    summaryHi: 'सुबह के करंट अफेयर्स सार, फॉर्म की अंतिम तिथि रिमाइंडर और Google Sheet एंट्री को फ्री टूल्स से ऑटोमैटिक करें।',
    freeTools: ['Google Apps Script (Free)', 'n8n Self-Host / Community', 'Make Free Tier', 'Gemini API Free Tier'],
    stepsEn: [
      'Open Google Sheets -> Extensions -> Apps Script (100% free with any Gmail account).',
      'Use AI to write a small scheduled trigger that reads RSS feeds (/feed.xml) every morning at 8 AM IST.',
      'Auto-format updates into clean rows or send yourself a daily email/Telegram digest.',
    ],
    stepsHi: [
      'Google Sheets में Extensions → Apps Script खोलें (हर Gmail के साथ 100% फ्री)।',
      'AI से एक छोटा शेड्यूल ट्रिगर लिखवाएँ जो रोज़ सुबह 8 बजे पोर्टल के /feed.xml से ताज़ा अपडेट पढ़े।',
      'अपडेट्स को Google Sheet में सेव करें या अपने ईमेल/टेलीग्राम पर डेली समरी भेजें।',
    ],
    starterPrompt:
      'Write a simple, free Google Apps Script that reads an RSS feed URL every morning at 8 AM IST, extracts new job titles and links, removes duplicates, and saves them cleanly into a Google Sheet.',
  },
  {
    id: 'free-indian-lang-ai',
    badgeEn: '🇮🇳 Indian Languages',
    badgeHi: '🇮🇳 हिंदी व भारतीय भाषाएँ',
    timeEn: '10 Mins',
    timeHi: '10 मिनट',
    titleEn: 'Hindi Voice, Document OCR & Translation Stack with Indian AI',
    titleHi: 'Sarvam AI, Krutrim और Bhashini से हिंदी वॉइस, OCR और ट्रांसलेशन',
    summaryEn: 'Use sovereign Indian AI models to read Hindi PDFs, transcribe voice notes cleanly, and translate notices across 10+ Indian languages.',
    summaryHi: 'स्वदेशी भारतीय AI मॉडल्स से हिंदी PDF पढ़वाएँ, बोलकर नोट्स लिखें और सरकारी नोटिस को 10+ भारतीय भाषाओं में अनुवाद करें।',
    freeTools: ['Sarvam AI (Indus)', 'Krutrim', 'Bhashini (Govt of India)', 'BharatGen'],
    stepsEn: [
      'Try Sarvam AI for natural Hindi/Hinglish voice-to-text and clean Devanagari summarization.',
      'Use Govt of India Bhashini for free regional language translation across 22 scheduled Indian languages.',
      'Pair with Google Lens / Gemini Free to extract clean text from printed Hindi notices and exam papers.',
    ],
    stepsHi: [
      'प्राकृतिक हिंदी/हिंग्लिश वॉइस-टू-टेक्स्ट और शुद्ध देवनागरी सारांश के लिए Sarvam AI (Indus) का उपयोग करें।',
      'भारत सरकार के फ्री Bhashini पोर्टल से 22 भारतीय भाषाओं में अनुवाद करें।',
      'छपे हुए हिंदी नोटिस या प्रश्न-पत्र को टेक्स्ट में बदलने के लिए Gemini Free / Google Lens इस्तेमाल करें।',
    ],
    starterPrompt:
      'Summarize the following official Hindi government notice into 5 crisp Hindi-English bullet points: Eligibility, Age Limit, Important Dates, Fee, and Required Documents. Keep every number 100% exact.',
  },
  {
    id: 'free-resume-career-ai',
    badgeEn: 'Career & Freelance',
    badgeHi: 'करियर व रिज्यूमे · फ्री',
    timeEn: '15 Mins',
    timeHi: '15 मिनट',
    titleEn: 'ATS-Friendly Resume, Interview Prep & Freelance Portfolio Free',
    titleHi: 'फ्री AI से ATS-फ्रेंडली रिज्यूमे, मॉक इंटरव्यू और करियर तैयारी',
    summaryEn: 'Tailor your resume to Private & Technical job descriptions, practice live HR/Technical interview answers, and polish LinkedIn profiles free.',
    summaryHi: 'प्राइवेट व टेक्निकल नौकरियों के लिए ATS-पास रिज्यूमे बनाएं, HR/टेक्निकल इंटरव्यू की प्रैक्टिस करें और LinkedIn प्रोफाइल सुधारें।',
    freeTools: ['ChatGPT Free', 'Claude Free', 'Canva Free', 'Google Docs'],
    stepsEn: [
      'Paste the target job description along with your real skills, projects, and education (never invent fake experience).',
      'Ask AI to rewrite bullet points with measurable impact verbs and clean ATS keywords.',
      'Run a 10-question mock interview with instant feedback on clarity and confidence.',
    ],
    stepsHi: [
      'जॉब विवरण के साथ अपनी वास्तविक शिक्षा, स्किल्स और प्रोजेक्ट्स पेस्ट करें (कभी नकली अनुभव न डालें)।',
      'AI से अपने पॉइंट्स को साफ ATS कीवर्ड्स और प्रोफेशनल भाषा में व्यवस्थित करवाएँ।',
      '10 प्रश्नों का फ्री मॉक इंटरव्यू लें और हर उत्तर पर सुधार के सुझाव प्राप्त करें।',
    ],
    starterPrompt:
      'Act as a senior Indian tech & corporate recruiter. Review my resume details against this job role, suggest ATS keywords, rewrite 5 strong bullet points truthfully, and ask me 5 likely interview questions one by one.',
  },
  {
    id: 'free-offline-local-ai',
    badgeEn: '100% Offline PC AI',
    badgeHi: '100% ऑफ़लाइन AI · PC',
    timeEn: '15 Mins',
    timeHi: '15 मिनट',
    titleEn: 'Run Powerful Open-Source AI 100% Offline on Your Own Laptop',
    titleHi: 'बिना इंटरनेट अपने लैपटॉप/PC पर 100% ऑफ़लाइन फ्री AI चलाएँ',
    summaryEn: 'Install Ollama or LM Studio free to run Gemma, Llama, Qwen, or DeepSeek locally with zero API cost and complete privacy.',
    summaryHi: 'Ollama या LM Studio फ्री इंस्टॉल करके Gemma, Llama, Qwen या DeepSeek को बिना इंटरनेट और पूरी प्राइवेसी के साथ अपने PC पर चलाएँ।',
    freeTools: ['Ollama (Free)', 'LM Studio (Free)', 'Google Gemma 3', 'Qwen / Llama Open Models'],
    stepsEn: [
      'Download Ollama or LM Studio free from their official websites on Windows, Mac, or Linux.',
      'Pick a lightweight 4B–8B quantized model (runs smoothly even on 8 GB RAM laptops without heavy GPU).',
      'Turn off Wi-Fi and chat, summarize notes, or debug code completely offline with zero monthly fees.',
    ],
    stepsHi: [
      'Windows, Mac या Linux पर आधिकारिक वेबसाइट से Ollama या LM Studio 100% फ्री डाउनलोड करें।',
      '8 GB RAM वाले लैपटॉप के लिए हल्का 4B–8B मॉडल (जैसे Gemma 3 / Qwen) चुनें।',
      'इंटरनेट बंद करके भी नोट्स सारांश, कोडिंग और प्रैक्टिस पूरी तरह ऑफ़लाइन व सुरक्षित रूप से करें।',
    ],
    starterPrompt:
      'Recommend the best free open-source local AI model (Gemma, Qwen, Llama, or Phi) for an 8 GB RAM Windows laptop using Ollama or LM Studio, and give simple Hindi-English installation steps.',
  },
];

const AI_HUB_FAQS = [
  {
    qEn: 'Is every AI model and learning topic on NextGenEra Free AI Hub really free?',
    qHi: 'क्या NextGenEra Free AI Hub पर दिए गए सभी AI मॉडल्स और 520+ टॉपिक्स बिल्कुल फ्री हैं?',
    aEn: 'Yes. Every single model listed in our 42+ directory offers a verified 100% free tier or open-source local access, and all 520+ structured AI learning topics, playbooks, and starter prompts are completely free without login.',
    aHi: 'हाँ, हमारी 42+ सूची का हर AI मॉडल वेरिफाइड फ्री टियर या ओपन-सोर्स फ्री एक्सेस देता है, और सभी 520+ AI टॉपिक्स, फ्री प्लेबुक्स और प्रॉम्प्ट्स बिना किसी लॉगिन या शुल्क के 100% फ्री हैं।',
  },
  {
    qEn: 'Which Indian AI models are best for Hindi and Indian competitive exam students?',
    qHi: 'हिंदी और भारतीय परीक्षाओं की तैयारी के लिए कौन से स्वदेशी भारतीय AI मॉडल सबसे अच्छे हैं?',
    aEn: 'Sarvam AI (Indus), Krutrim, BharatGen, and Govt of India Bhashini are specially designed for natural Hindi, Hinglish, voice transcription, and 20+ Indian regional languages — alongside global free tiers like Google Gemini and NotebookLM.',
    aHi: 'Sarvam AI (Indus), Krutrim, BharatGen और भारत सरकार का Bhashini खास तौर पर शुद्ध हिंदी, हिंग्लिश, वॉइस और 20+ भारतीय भाषाओं के लिए बेहतरीन हैं। इनके साथ Google Gemini और NotebookLM (फ्री) का संयोजन शानदार परिणाम देता है।',
  },
  {
    qEn: 'Can I save AI models and topics for offline reading on mobile?',
    qHi: 'क्या मैं AI मॉडल्स और टॉपिक्स को मोबाइल में ऑफ़लाइन पढ़ने के लिए सेव कर सकता हूँ?',
    aEn: 'Yes! Tap the Bookmark icon on any AI Model or Learning Topic to store it locally in your Saved Reading List (/saved). The entire Free AI Hub catalog also loads offline via our PWA cache.',
    aHi: 'हाँ! किसी भी AI मॉडल या लर्निंग टॉपिक पर Bookmark आइकन दबाएँ — वह आपके Saved सेक्शन (/saved) में सुरक्षित हो जाएगा और इंटरनेट बंद होने पर भी ऑफ़लाइन खुलता रहेगा।',
  },
];

interface AiHubApiResponse {
  stats: ReturnType<typeof getAiHubStats>;
  subjects: AiHubSubject[];
  models: AiHubModel[];
  topics: AiHubTopic[];
  totalTopicsCount: number;
}

const MODEL_CATEGORIES: Array<{ id: AiModelCategory | 'all'; labelEn: string; labelHi: string }> = [
  { id: 'all', labelEn: 'All', labelHi: 'सभी' },
  ...AI_MODEL_CATEGORIES.map((c) => ({ id: c.key, labelEn: c.labelEn, labelHi: c.labelHi })),
];

export const AiHubPage: React.FC = () => {
  const {
    lang,
    pathname,
    searchParams,
    navigate,
    isBookmarked,
    toggleBookmark,
    showToast,
    liveDataVersion,
  } = useApp();
  const isHi = isHindiLike(lang);

  // Parse dedicated full-page routes under /ai-hub/*
  const parsedSubRoute = useMemo(() => {
    const clean = pathname.replace(/\/+$/, '');
    const modelMatch = clean.match(/^\/ai-hub\/model\/([^/]+)$/);
    if (modelMatch) return { kind: 'model' as const, slug: decodeURIComponent(modelMatch[1]) };
    const subTopicMatch = clean.match(/^\/ai-hub\/subject\/([^/]+)\/topic\/([^/]+)$/);
    if (subTopicMatch) {
      return {
        kind: 'topic' as const,
        subjectSlug: decodeURIComponent(subTopicMatch[1]),
        slug: decodeURIComponent(subTopicMatch[2]),
      };
    }
    const topicMatch = clean.match(/^\/ai-hub\/topic\/([^/]+)$/);
    if (topicMatch) return { kind: 'topic' as const, slug: decodeURIComponent(topicMatch[1]) };
    const guideMatch = clean.match(/^\/ai-hub\/guide\/([^/]+)$/);
    if (guideMatch) return { kind: 'recipe' as const, recipeId: decodeURIComponent(guideMatch[1]) };
    const subjectMatch = clean.match(/^\/ai-hub\/subject\/([^/]+)$/);
    if (subjectMatch) return { kind: 'subject' as const, subjectSlug: decodeURIComponent(subjectMatch[1]) };
    return { kind: 'hub' as const };
  }, [pathname]);

  const initialTab = (() => {
    if (parsedSubRoute.kind === 'subject') return 'topics';
    const t = (searchParams.get('tab') || '').toLowerCase();
    if (t === 'models' || t === 'topics' || t === 'recipes') return t;
    return 'overview';
  })();

  const [activeTab, setActiveTab] = useState<'overview' | 'models' | 'topics' | 'recipes'>(initialTab);
  const [models, setModels] = useState<AiHubModel[]>(DEFAULT_AI_HUB_MODELS);
  const [topics, setTopics] = useState<AiHubTopic[]>(DEFAULT_AI_HUB_TOPICS);
  const [subjects, setSubjects] = useState<AiHubSubject[]>([...AI_HUB_SUBJECTS]);

  // Models filter state
  const [regionFilter, setRegionFilter] = useState<'all' | 'india' | 'global'>('all');
  const [categoryFilter, setCategoryFilter] = useState<AiModelCategory | 'all'>('all');
  const [mcpOnly, setMcpOnly] = useState(false);
  const [hindiOnly, setHindiOnly] = useState(false);
  const [modelSearch, setModelSearch] = useState('');

  // Topics filter state
  const [selectedSubject, setSelectedSubject] = useState<string>(
    parsedSubRoute.kind === 'subject' ? parsedSubRoute.subjectSlug : searchParams.get('subject') || 'all'
  );
  const [topicStatusFilter, setTopicStatusFilter] = useState<'all' | 'ready' | 'roadmap_queued'>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | 'beginner' | 'intermediate' | 'advanced'>('all');
  const [topicSearch, setTopicSearch] = useState(searchParams.get('q') || '');
  const [visibleTopicLimit, setVisibleTopicLimit] = useState(36);

  // UI states (ZERO popups — all guides open as dedicated routed pages!)
  const [copiedRecipeId, setCopiedRecipeId] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Sync URL query params and /ai-hub/subject/:slug cleanly
  useEffect(() => {
    if (parsedSubRoute.kind === 'subject') {
      setSelectedSubject(parsedSubRoute.subjectSlug);
      setActiveTab('topics');
      return;
    }
    const t = (searchParams.get('tab') || '').toLowerCase();
    if (t === 'models' || t === 'topics' || t === 'recipes' || t === 'overview') {
      setActiveTab(t);
    }
    const subj = searchParams.get('subject');
    if (subj) {
      setSelectedSubject(subj);
      if (t !== 'models' && t !== 'recipes') setActiveTab('topics');
    }
    const qParam = searchParams.get('q');
    if (qParam) {
      setTopicSearch(qParam);
    }
  }, [searchParams, parsedSubRoute]);

  // Dynamic SEO for Free AI Hub (Course + FAQPage @graph)
  useEffect(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    applyRouteSeo({
      title: 'Free AI Hub — 42+ Free AI Models, 520+ AI Topics & Free Playbooks',
      description:
        'सब कुछ फ्री में AI से सीखें: 42+ भारतीय व ग्लोबल Free AI Models (Sarvam AI, Krutrim, BharatGen, Gemini, Claude, ChatGPT, DeepSeek), 520+ आसान हिंदी-इंग्लिश AI टॉपिक्स और फ्री प्रैक्टिकल प्लेबुक्स।',
      canonicalPath: '/ai-hub',
      keywords:
        'Free AI Hub, Sarvam AI, Krutrim, BharatGen, Free AI Models India, Learn AI Free Hindi, Prompt Engineering, MCP Connectors, 500 AI Topics, Free AI Recipes',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Course',
            name: 'NextGenEra Free AI Hub — 42+ AI Models & 520+ Free Learning Topics',
            description:
              'Complete 100% Free AI learning hub in simple Hindi-English mix covering Indian & Global AI models, Prompt Engineering, MCP Connectors, Agents, Free Playbooks, and Exam AI workflows.',
            provider: { '@type': 'Organization', name: 'NextGenEra AI Cyber', url: origin },
            isAccessibleForFree: true,
            inLanguage: ['hi-IN', 'en-IN'],
          },
          {
            '@type': 'FAQPage',
            mainEntity: AI_HUB_FAQS.map((f) => ({
              '@type': 'Question',
              name: f.qEn,
              acceptedAnswer: { '@type': 'Answer', text: f.aEn },
            })),
          },
        ],
      },
    });
  }, []);

  // Hydrate live MCP-published models & lessons smoothly (never blanks offline fallback!)
  useEffect(() => {
    const controller = new AbortController();
    fetchPublicJson<AiHubApiResponse>('/api/public/ai-hub?limit=600', controller.signal)
      .then((res) => {
        if (Array.isArray(res?.models) && res.models.length > 0) setModels(res.models);
        if (Array.isArray(res?.topics) && res.topics.length > 0) setTopics(res.topics);
        if (Array.isArray(res?.subjects) && res.subjects.length > 0) setSubjects(res.subjects);
      })
      .catch(() => {
        // Offline / local fallback already loaded cleanly from catalog!
      });
    return () => controller.abort();
  }, [liveDataVersion]);

  const stats = useMemo(() => getAiHubStats(models, topics), [models, topics]);

  const filteredModels = useMemo(
    () =>
      filterAiModels(models, {
        region: regionFilter,
        category: categoryFilter,
        mcpOnly,
        hindiOnly,
        q: modelSearch,
      }),
    [models, regionFilter, categoryFilter, mcpOnly, hindiOnly, modelSearch]
  );

  const filteredTopics = useMemo(
    () =>
      filterAiTopics(topics, {
        subjectSlug: selectedSubject,
        status: topicStatusFilter,
        difficulty: difficultyFilter,
        q: topicSearch,
      }),
    [topics, selectedSubject, topicStatusFilter, difficultyFilter, topicSearch]
  );

  const indianModels = useMemo(() => models.filter((m) => m.region === 'india'), [models]);
  const featuredGlobalModels = useMemo(
    () => models.filter((m) => m.region === 'global' && m.isFeatured).slice(0, 6),
    [models]
  );

  const subjectTopicCounts = useMemo(() => {
    const map: Record<string, { total: number; ready: number }> = {};
    for (const t of topics) {
      if (!map[t.subjectSlug]) map[t.subjectSlug] = { total: 0, ready: 0 };
      map[t.subjectSlug].total += 1;
      if (t.status === 'ready') map[t.subjectSlug].ready += 1;
    }
    return map;
  }, [topics]);

  const openTab = (tab: 'overview' | 'models' | 'topics' | 'recipes', subjectSlug?: string) => {
    setActiveTab(tab);
    if (subjectSlug !== undefined) setSelectedSubject(subjectSlug);
    if (tab === 'topics' && subjectSlug && subjectSlug !== 'all') {
      navigate(`/ai-hub/subject/${encodeURIComponent(subjectSlug)}`);
      return;
    }
    const params = new URLSearchParams();
    if (tab !== 'overview') params.set('tab', tab);
    const qs = params.toString();
    navigate(qs ? `/ai-hub?${qs}` : '/ai-hub');
  };

  const openModelGuidePage = (model: AiHubModel) => {
    recordRecentlyViewed({
      id: model.id,
      type: 'ai_topic',
      titleEn: model.name,
      titleHi: `${model.name} (${model.maker})`,
      href: `/ai-hub/model/${encodeURIComponent(model.slug)}`,
      badge: 'Free AI Model',
    });
    navigate(`/ai-hub/model/${encodeURIComponent(model.slug)}`);
  };

  const openTopicLessonPage = (topic: AiHubTopic) => {
    const href = `/ai-hub/subject/${encodeURIComponent(topic.subjectSlug)}/topic/${encodeURIComponent(topic.slug)}`;
    recordRecentlyViewed({
      id: topic.id,
      type: 'ai_topic',
      titleEn: topic.titleEn,
      titleHi: topic.titleHi || topic.titleEn,
      href,
      badge: 'Free AI Hub',
    });
    navigate(href);
  };

  const handleCopyPrompt = async (text: string, recipeId?: string) => {
    try {
      await navigator.clipboard.writeText(text);
      if (recipeId) {
        setCopiedRecipeId(recipeId);
        window.setTimeout(() => setCopiedRecipeId(null), 2000);
      }
      showToast(isHi ? 'प्रॉम्प्ट कॉपी हो गया! अब किसी भी AI में पेस्ट करें' : 'Prompt copied to clipboard!', 'success');
    } catch {
      showToast(isHi ? 'कॉपी करने में समस्या आई' : 'Unable to copy automatically', 'error');
    }
  };

  const renderModelCard = (model: AiHubModel) => {
    const saved = isBookmarked('ai_model', model.id);
    return (
      <article
        key={model.id}
        data-testid={`ai-model-card-${model.slug}`}
        className="group flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-3 transition-all hover:border-[#007DA8]/50 hover:shadow-md dark:border-slate-800 dark:bg-[#0F172A] sm:p-4"
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                    model.region === 'india'
                      ? 'bg-orange-50 text-orange-700 ring-1 ring-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:ring-orange-800/60'
                      : 'bg-cyan-50 text-[#007DA8] ring-1 ring-cyan-200 dark:bg-cyan-950/50 dark:text-[#01E8FC] dark:ring-cyan-800/60'
                  }`}
                >
                  {model.region === 'india' ? '🇮🇳 India' : `🌍 ${model.country}`}
                </span>
                {model.supportsMcpOrConnectors && (
                  <span className="inline-flex items-center rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                    MCP
                  </span>
                )}
                {model.supportsHindiIndianLang && (
                  <span className="inline-flex items-center rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                    हिंदी
                  </span>
                )}
              </div>
              <h3 className="mt-1.5 font-display text-sm font-extrabold leading-snug text-slate-900 dark:text-white sm:text-[15px]">
                {model.name}
              </h3>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{model.maker}</p>
            </div>

            <button
              type="button"
              onClick={() =>
                toggleBookmark({
                  id: model.id,
                  type: 'ai_model',
                  slug: model.slug,
                  titleEn: model.name,
                  titleHi: `${model.name} (${model.maker})`,
                  subtitle: model.freeTierEn,
                })
              }
              aria-label={saved ? 'Remove bookmark' : 'Save AI model'}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                saved
                  ? 'border-[#007DA8] bg-cyan-50 text-[#007DA8] dark:border-[#01E8FC] dark:bg-cyan-950/50 dark:text-[#01E8FC]'
                  : 'border-slate-200 text-slate-400 hover:text-slate-700 dark:border-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" fill={saved ? 'currentColor' : 'none'} />
            </button>
          </div>

          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {isHi ? model.taglineHi : model.taglineEn}
          </p>

          <div className="mt-2.5 rounded-lg bg-emerald-50/70 px-2.5 py-1.5 text-[11px] leading-snug text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
            <span className="font-bold">{isHi ? 'फ्री प्लान: ' : 'Free Tier: '}</span>
            {isHi ? model.freeTierHi : model.freeTierEn}
          </div>
        </div>

        <div className="mt-3 border-t border-slate-100 pt-2.5 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <a
              href={`/ai-hub/model/${encodeURIComponent(model.slug)}`}
              data-testid={`ai-model-guide-link-${model.slug}`}
              onClick={(e) => {
                e.preventDefault();
                openModelGuidePage(model);
              }}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-100 px-2.5 text-[11px] font-bold text-slate-800 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <span>{isHi ? 'कैसे चलाएँ (Guide)' : 'Full Guide'}</span>
              <ArrowRight className="h-3 w-3" />
            </a>
            <a
              href={model.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#007DA8] px-3 text-[11px] font-bold text-white transition-colors hover:bg-[#006284] dark:bg-[#01E8FC] dark:text-slate-950"
            >
              <span>{isHi ? 'Open Free' : 'Open Free'}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <MicroDateCaption date={model.updatedAt} lang={lang} />
        </div>
      </article>
    );
  };

  // ==================== DEDICATED FULL ROUTED DETAIL PAGES (ZERO POPUPS!) ====================
  if (parsedSubRoute.kind === 'model') {
    const matchedModel = models.find((m) => m.slug === parsedSubRoute.slug);
    if (matchedModel) {
      return <AiModelFullGuidePage model={matchedModel} allModels={models} />;
    }
  }
  if (parsedSubRoute.kind === 'topic') {
    const matchedTopic = topics.find((t) => t.slug === parsedSubRoute.slug);
    if (matchedTopic) {
      const matchedSubject = subjects.find((s) => s.slug === matchedTopic.subjectSlug);
      return <AiTopicFullLessonPage topic={matchedTopic} subject={matchedSubject} allTopics={topics} />;
    }
  }
  if (parsedSubRoute.kind === 'recipe') {
    const matchedRecipe = FREE_AI_RECIPES.find((r) => r.id === parsedSubRoute.recipeId);
    if (matchedRecipe) {
      return <AiRecipeFullGuidePage recipe={matchedRecipe} allRecipes={FREE_AI_RECIPES} />;
    }
  }

  const activeSubjectMeta = selectedSubject !== 'all' ? subjects.find((s) => s.slug === selectedSubject) : null;

  return (
    <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-6">
      {/* Location Breadcrumb Trail (Always shows exact path in AI Hub) */}
      <nav
        aria-label="Breadcrumb"
        data-testid="ai-hub-breadcrumbs"
        className="mb-3 flex flex-wrap items-center gap-1 text-[11px] font-medium text-slate-500 sm:text-xs dark:text-slate-400"
      >
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigate('/');
          }}
          className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-slate-600 hover:text-[#007DA8] dark:text-slate-300 dark:hover:text-[#01E8FC]"
        >
          <Home className="h-3 w-3 shrink-0" />
          <span>{isHi ? 'होम' : 'Home'}</span>
        </a>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        {activeTab === 'overview' ? (
          <span className="font-bold text-slate-900 dark:text-white">Free AI Hub</span>
        ) : (
          <>
            <a
              href="/ai-hub"
              onClick={(e) => {
                e.preventDefault();
                openTab('overview', 'all');
              }}
              className="rounded px-1 py-0.5 text-slate-600 hover:text-[#007DA8] dark:text-slate-300 dark:hover:text-[#01E8FC]"
            >
              Free AI Hub
            </a>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            {activeTab === 'topics' && activeSubjectMeta ? (
              <>
                <a
                  href="/ai-hub?tab=topics"
                  onClick={(e) => {
                    e.preventDefault();
                    openTab('topics', 'all');
                  }}
                  className="rounded px-1 py-0.5 text-slate-600 hover:text-[#007DA8] dark:text-slate-300 dark:hover:text-[#01E8FC]"
                >
                  {isHi ? '520+ टॉपिक्स' : 'Learn AI'}
                </a>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="font-bold text-slate-900 dark:text-white">
                  {isHi ? activeSubjectMeta.titleHi : activeSubjectMeta.titleEn}
                </span>
              </>
            ) : (
              <span className="font-bold text-slate-900 dark:text-white">
                {activeTab === 'models'
                  ? isHi
                    ? 'AI मॉडल्स'
                    : 'AI Models'
                  : activeTab === 'topics'
                    ? isHi
                      ? '520+ टॉपिक्स'
                      : '520+ Topics'
                    : isHi
                      ? 'फ्री प्लेबुक्स'
                      : 'Free Playbooks'}
              </span>
            )}
          </>
        )}
      </nav>
      {/* ==================== ANIMATED PURE-SVG HERO (ZERO VISIBLE CODE BOXES!) ==================== */}
      <section
        data-testid="ai-hub-hero"
        className="relative overflow-hidden rounded-2xl border border-[#007DA8]/25 bg-gradient-to-br from-[#00122E] via-[#042349] to-[#003E5C] p-4 text-white shadow-lg sm:p-6"
      >
        {/* Ambient animated SVG neural rings — pure visual storytelling, zero code text */}
        <svg
          aria-hidden="true"
          viewBox="0 0 420 220"
          className="pointer-events-none absolute -right-10 -top-6 h-52 w-80 opacity-30 sm:right-2 sm:top-0 sm:h-64 sm:w-96 sm:opacity-45"
        >
          <defs>
            <radialGradient id="aiOrbGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#01E8FC" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#01E8FC" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="290" cy="110" r="88" fill="url(#aiOrbGlow)" />
          <circle
            cx="290"
            cy="110"
            r="68"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="1.2"
            strokeDasharray="6 6"
            className="origin-[290px_110px] animate-[spin_28s_linear_infinite]"
          />
          <circle
            cx="290"
            cy="110"
            r="46"
            fill="none"
            stroke="#22D3EE"
            strokeWidth="1.4"
            strokeDasharray="10 5"
            className="origin-[290px_110px] animate-[spin_18s_linear_infinite_reverse]"
          />
          <circle cx="290" cy="110" r="14" fill="#01E8FC" opacity="0.9" />
          <circle cx="222" cy="110" r="5" fill="#F97316" className="animate-pulse" />
          <circle cx="358" cy="110" r="5" fill="#34D399" className="animate-pulse" />
          <circle cx="290" cy="42" r="4.5" fill="#FACC15" className="animate-pulse" />
          <circle cx="290" cy="178" r="4.5" fill="#A78BFA" className="animate-pulse" />
          <path d="M222 110 L290 110 L358 110 M290 42 L290 178" stroke="#67E8F9" strokeWidth="0.9" opacity="0.55" />
        </svg>

        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold tracking-wide text-[#01E8FC] ring-1 ring-white/15 sm:text-[11px]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{isHi ? '100% फ्री AI लर्निंग व टूल्स हब · भारत + ग्लोबल' : '100% FREE AI LEARNING & TOOLS HUB · INDIA + GLOBAL'}</span>
          </div>

          <h1 className="mt-2 font-display text-xl font-extrabold leading-tight tracking-tight sm:text-3xl">
            {isHi ? 'Free AI Hub — सब कुछ फ्री में AI से सीखें' : 'Free AI Hub — Master Everything Free with AI'}
          </h1>

          <p className="mt-1.5 text-xs leading-relaxed text-slate-200/95 sm:text-sm">
            {isHi
              ? `Sarvam AI (Indus), Krutrim, BharatGen, Gemini, Claude, ChatGPT व DeepSeek सहित ${stats.totalModels}+ वेरिफाइड फ्री AI मॉडल्स और ${stats.totalSubjects} विषयों के ${stats.totalTopics}+ प्रैक्टिकल टॉपिक्स — आसान हिंदी-इंग्लिश भाषा में।`
              : `Explore ${stats.totalModels}+ verified Indian & Global free AI models plus a structured ${stats.totalSubjects}-subject, ${stats.totalTopics}+ topic roadmap covering Prompt Engineering, Agents, MCP Connectors, Study & Free Productivity.`}
          </p>

          {/* Compact Live Metrics Strip */}
          <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-xl bg-white/10 px-3 py-2 backdrop-blur-xs ring-1 ring-white/15">
              <p className="font-mono-tabular text-base font-extrabold text-[#01E8FC] sm:text-lg">{stats.totalModels}+</p>
              <p className="text-[10px] font-medium text-slate-200">{isHi ? 'फ्री AI मॉडल्स' : 'Free AI Models'}</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2 backdrop-blur-xs ring-1 ring-white/15">
              <p className="font-mono-tabular text-base font-extrabold text-orange-300 sm:text-lg">{stats.indiaModels}</p>
              <p className="text-[10px] font-medium text-slate-200">{isHi ? '🇮🇳 भारतीय AI' : '🇮🇳 Indian AI'}</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2 backdrop-blur-xs ring-1 ring-white/15">
              <p className="font-mono-tabular text-base font-extrabold text-emerald-300 sm:text-lg">{stats.totalTopics}+</p>
              <p className="text-[10px] font-medium text-slate-200">{isHi ? 'लर्निंग टॉपिक्स' : 'Learning Topics'}</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2 backdrop-blur-xs ring-1 ring-white/15">
              <p className="font-mono-tabular text-base font-extrabold text-amber-300 sm:text-lg">{stats.totalSubjects}</p>
              <p className="text-[10px] font-medium text-slate-200">{isHi ? 'मुख्य AI विषय' : 'AI Subjects'}</p>
            </div>
          </div>

          {/* Primary Tab Switcher */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'overview', labelEn: 'AI Hub Home', labelHi: 'AI हब होम', icon: Sparkles },
                { id: 'models', labelEn: `${stats.totalModels}+ AI Models`, labelHi: `${stats.totalModels}+ AI मॉडल्स`, icon: Cpu },
                { id: 'topics', labelEn: `${stats.totalTopics}+ Topics Roadmap`, labelHi: `${stats.totalTopics}+ टॉपिक्स रोडमैप`, icon: BookOpen },
                { id: 'recipes', labelEn: 'Free Playbooks', labelHi: 'फ्री प्लेबुक्स (Recipes)', icon: Wrench },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`ai-hub-tab-${tab.id}`}
                  onClick={() => openTab(tab.id)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#01E8FC] text-slate-950 shadow-sm'
                      : 'bg-white/10 text-white hover:bg-white/20 ring-1 ring-white/15'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{isHi ? tab.labelHi : tab.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== TAB 1: DEDICATED AI HUB OVERVIEW / DASHBOARD ==================== */}
      {activeTab === 'overview' && (
        <div className="mt-5 space-y-6">
          {/* Indian Sovereign AI Spotlight */}
          <section>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
                  {isHi ? '🇮🇳 भारतीय AI मॉडल्स (India-First Spotlight)' : '🇮🇳 Indian AI Models (India-First Spotlight)'}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isHi
                    ? 'हिंदी व भारतीय भाषाओं के लिए बने बेहतरीन स्वदेशी AI प्लेटफॉर्म्स'
                    : 'Sovereign Indian AI models built for Hindi, voice, and Indian languages'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRegionFilter('india');
                  openTab('models');
                }}
                className="shrink-0 text-xs font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer"
              >
                {isHi ? 'सभी देखें →' : 'View All →'}
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {indianModels.slice(0, 6).map(renderModelCard)}
            </div>
          </section>

          {/* 10 AI Subjects (520+ Free Learning Topics Grid) */}
          <section>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
                  {isHi ? '10 मुख्य AI विषय (520+ फ्री प्रैक्टिकल टॉपिक्स)' : '10 Core AI Subjects (520+ Free Learning Topics)'}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isHi
                    ? `अभी ${stats.readyLessons} विस्तृत गाइड्स तैयार हैं और AI MCP द्वारा रोज़ नए लेसन जुड़ रहे हैं`
                    : `${stats.readyLessons} full starter guides ready now · Continuously expanded via MCP`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openTab('topics', 'all')}
                className="shrink-0 text-xs font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer"
              >
                {isHi ? '520+ टॉपिक्स खोलें →' : 'Open 520+ Roadmap →'}
              </button>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {subjects.map((sub, idx) => {
                const counts = subjectTopicCounts[sub.slug] || { total: 52, ready: 1 };
                return (
                  <button
                    key={sub.slug}
                    type="button"
                    onClick={() => openTab('topics', sub.slug)}
                    className="group flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-3 text-left transition-all hover:border-[#007DA8] hover:shadow-md dark:border-slate-800 dark:bg-[#0F172A] cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-cyan-50 font-mono-tabular text-[11px] font-extrabold text-[#007DA8] dark:bg-cyan-950/60 dark:text-[#01E8FC]">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="font-mono-tabular text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                          {counts.total} Topics
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-xs font-extrabold leading-snug text-slate-900 group-hover:text-[#007DA8] dark:text-white dark:group-hover:text-[#01E8FC] sm:text-[13px]">
                        {isHi ? sub.titleHi : sub.titleEn}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                        {isHi ? sub.subtitleHi : sub.subtitleEn}
                      </p>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[10px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <span>{counts.ready} {isHi ? 'गाइड तैयार' : 'Guides Ready'}</span>
                      <span className="text-[#007DA8] dark:text-[#01E8FC]">Explore →</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Top Global Free AI Powerhouses */}
          <section>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
                  {isHi ? '🌍 टॉप ग्लोबल फ्री AI मॉडल्स' : '🌍 Top Global Free AI Models'}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isHi ? 'पढ़ाई, कोडिंग, रिसर्च, वीडियो और MCP ऑटोमेशन के लिए' : 'For exam prep, coding, research, media & MCP automation'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRegionFilter('all');
                  openTab('models');
                }}
                className="shrink-0 text-xs font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer"
              >
                {isHi ? `सभी ${stats.totalModels}+ मॉडल्स →` : `All ${stats.totalModels}+ Models →`}
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {featuredGlobalModels.map(renderModelCard)}
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 2: 42+ VERIFIED AI MODELS DIRECTORY ==================== */}
      {activeTab === 'models' && (
        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#0F172A] sm:p-4">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={modelSearch}
                  onChange={(e) => setModelSearch(e.target.value)}
                  placeholder={isHi ? 'AI मॉडल खोजें (जैसे: Sarvam, Gemini, Claude, Coding, Voice)...' : 'Search AI models (e.g., Sarvam, Gemini, Claude, Coding)...'}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs font-medium text-slate-900 outline-none focus:border-[#007DA8] focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: isHi ? `सभी (${stats.totalModels})` : `All (${stats.totalModels})` },
                    { id: 'india', label: `🇮🇳 India (${stats.indiaModels})` },
                    { id: 'global', label: `🌍 Global (${stats.globalModels})` },
                  ] as const
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRegionFilter(r.id)}
                    className={`h-9 rounded-lg px-2.5 text-[11px] font-bold transition-colors cursor-pointer ${
                      regionFilter === r.id
                        ? 'bg-[#007DA8] text-white dark:bg-[#01E8FC] dark:text-slate-950'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setMcpOnly((v) => !v)}
                  className={`h-9 rounded-lg border px-2.5 text-[11px] font-bold transition-colors cursor-pointer ${
                    mcpOnly
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  MCP Ready
                </button>
                <button
                  type="button"
                  onClick={() => setHindiOnly((v) => !v)}
                  className={`h-9 rounded-lg border px-2.5 text-[11px] font-bold transition-colors cursor-pointer ${
                    hindiOnly
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  हिंदी Ready
                </button>
              </div>
            </div>

            {/* Category rail */}
            <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {MODEL_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`h-8 shrink-0 rounded-lg px-2.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    categoryFilter === cat.id
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {isHi ? cat.labelHi : cat.labelEn}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              {isHi
                ? `कुल ${filteredModels.length} फ्री AI मॉडल्स दिखाए जा रहे हैं`
                : `Showing ${filteredModels.length} verified free AI models`}
            </span>
            {(regionFilter !== 'all' || categoryFilter !== 'all' || mcpOnly || hindiOnly || modelSearch) && (
              <button
                type="button"
                onClick={() => {
                  setRegionFilter('all');
                  setCategoryFilter('all');
                  setMcpOnly(false);
                  setHindiOnly(false);
                  setModelSearch('');
                }}
                className="inline-flex items-center gap-1 font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                <span>{isHi ? 'फ़िल्टर रीसेट' : 'Reset Filters'}</span>
              </button>
            )}
          </div>

          {filteredModels.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-[#0F172A]">
              {isHi ? 'इस फ़िल्टर के लिए कोई AI मॉडल नहीं मिला। कृपया खोज बदलें।' : 'No AI models match these filters.'}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredModels.map(renderModelCard)}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: 10 SUBJECTS x 520+ FREE TOPICS ROADMAP ==================== */}
      {activeTab === 'topics' && (
        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#0F172A] sm:p-4">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={topicSearch}
                  onChange={(e) => {
                    setTopicSearch(e.target.value);
                    setVisibleTopicLimit(36);
                  }}
                  placeholder={isHi ? '520+ AI टॉपिक्स में खोजें (जैसे: MCP, Prompt, Sarvam, Resume, PYQ, Python)...' : 'Search 520+ AI topics (e.g., MCP, Prompt, Sarvam, Resume, PYQ)...'}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs font-medium text-slate-900 outline-none focus:border-[#007DA8] focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: isHi ? `सभी (${topics.length})` : `All (${topics.length})` },
                    { id: 'ready', label: isHi ? `गाइड तैयार (${stats.readyLessons})` : `Ready (${stats.readyLessons})` },
                    { id: 'roadmap_queued', label: isHi ? 'रोडमैप' : 'Roadmap' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setTopicStatusFilter(st.id);
                      setVisibleTopicLimit(36);
                    }}
                    className={`h-9 rounded-lg px-2.5 text-[11px] font-bold transition-colors cursor-pointer ${
                      topicStatusFilter === st.id
                        ? 'bg-[#007DA8] text-white dark:bg-[#01E8FC] dark:text-slate-950'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Difficulty Level Filter + 10 Subjects Filter Rail */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
              <span className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">
                {isHi ? 'स्तर:' : 'Level:'}
              </span>
              {(
                [
                  { id: 'all', labelEn: 'All Levels', labelHi: 'सभी स्तर' },
                  { id: 'beginner', labelEn: 'Beginner', labelHi: 'शुरुआती' },
                  { id: 'intermediate', labelEn: 'Intermediate', labelHi: 'मध्यम' },
                  { id: 'advanced', labelEn: 'Advanced', labelHi: 'एडवांस' },
                ] as const
              ).map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  data-testid={`ai-topic-difficulty-${lvl.id}`}
                  onClick={() => {
                    setDifficultyFilter(lvl.id);
                    setVisibleTopicLimit(36);
                  }}
                  className={`h-7 rounded-lg px-2.5 text-[10.5px] font-bold transition-colors cursor-pointer ${
                    difficultyFilter === lvl.id
                      ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {isHi ? lvl.labelHi : lvl.labelEn}
                </button>
              ))}
            </div>

            {/* 10 Subjects Filter Rail */}
            <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedSubject('all');
                  setVisibleTopicLimit(36);
                }}
                className={`h-8 shrink-0 rounded-lg px-2.5 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  selectedSubject === 'all'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {isHi ? 'सभी 10 विषय' : 'All 10 Subjects'}
              </button>
              {subjects.map((sub) => (
                <button
                  key={sub.slug}
                  type="button"
                  onClick={() => {
                    setSelectedSubject(sub.slug);
                    setVisibleTopicLimit(60);
                  }}
                  className={`h-8 shrink-0 rounded-lg px-2.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    selectedSubject === sub.slug
                      ? 'bg-[#007DA8] text-white dark:bg-[#01E8FC] dark:text-slate-950'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {isHi ? sub.titleHi : sub.titleEn}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              <Filter className="mr-1 inline h-3.5 w-3.5" />
              {isHi
                ? `${filteredTopics.length} टॉपिक्स मिले (फ़्री प्रैक्टिकल रोडमैप)`
                : `${filteredTopics.length} matching AI learning topics`}
            </span>
            {(selectedSubject !== 'all' || topicStatusFilter !== 'all' || difficultyFilter !== 'all' || topicSearch) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedSubject('all');
                  setTopicStatusFilter('all');
                  setDifficultyFilter('all');
                  setTopicSearch('');
                  setVisibleTopicLimit(36);
                }}
                className="inline-flex items-center gap-1 font-bold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                <span>{isHi ? 'रीसेट करें' : 'Reset'}</span>
              </button>
            )}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTopics.slice(0, visibleTopicLimit).map((topic) => {
              const subj = subjects.find((s) => s.slug === topic.subjectSlug);
              const isReady = topic.status === 'ready';
              const saved = isBookmarked('ai_topic', topic.id);
              return (
                <article
                  key={topic.id}
                  onClick={() => openTopicLessonPage(topic)}
                  className="group flex cursor-pointer flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-3 transition-all hover:border-[#007DA8] hover:shadow-md dark:border-slate-800 dark:bg-[#0F172A]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[10px] font-bold text-[#007DA8] dark:text-[#01E8FC]">
                        #{topic.topicNumber} · {subj ? (isHi ? subj.titleHi : subj.titleEn) : topic.subjectSlug}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold ${
                            isReady
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {isReady ? 'Full Guide' : 'Roadmap'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleBookmark({
                              id: topic.id,
                              type: 'ai_topic',
                              slug: topic.slug,
                              titleEn: topic.titleEn,
                              titleHi: topic.titleHi || topic.titleEn,
                              subtitle: subj ? (isHi ? subj.titleHi : subj.titleEn) : topic.subjectSlug,
                            });
                          }}
                          aria-label={saved ? 'Remove topic bookmark' : 'Save topic offline'}
                          className={`flex h-6 w-6 items-center justify-center rounded-md border transition-colors ${
                            saved
                              ? 'border-[#007DA8] bg-cyan-50 text-[#007DA8] dark:border-[#01E8FC] dark:bg-cyan-950/50 dark:text-[#01E8FC]'
                              : 'border-slate-200 text-slate-400 hover:text-slate-700 dark:border-slate-700 dark:hover:text-slate-200'
                          }`}
                        >
                          <Bookmark className="h-3 w-3" fill={saved ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </div>
                    <h3 className="mt-1.5 font-display text-xs font-extrabold leading-snug text-slate-900 group-hover:text-[#007DA8] dark:text-white dark:group-hover:text-[#01E8FC] sm:text-[13px]">
                      {isHi ? topic.titleHi : topic.titleEn}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                      {isHi ? topic.summaryHi : topic.summaryEn}
                    </p>
                  </div>

                  <div className="mt-2.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <div className="flex flex-wrap gap-1">
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                          {topic.difficulty}
                        </span>
                        {topic.freeToolsUsed.slice(0, 2).map((tool) => (
                          <span
                            key={tool}
                            className="rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                          >
                            {tool}
                          </span>
                        ))}
                      </div>
                      <span className="text-[10.5px] font-bold text-[#007DA8] dark:text-[#01E8FC]">
                        {isHi ? 'पढ़ें →' : 'Open →'}
                      </span>
                    </div>
                    <MicroDateCaption date={topic.updatedAt} lang={lang} />
                  </div>
                </article>
              );
            })}
          </div>

          {filteredTopics.length > visibleTopicLimit && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleTopicLimit((n) => n + 48)}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#007DA8] bg-white px-5 text-xs font-bold text-[#007DA8] transition-colors hover:bg-cyan-50 dark:border-[#01E8FC] dark:bg-slate-900 dark:text-[#01E8FC] cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>
                  {isHi
                    ? `और टॉपिक्स लोड करें (${filteredTopics.length - visibleTopicLimit} शेष)`
                    : `Load More Topics (${filteredTopics.length - visibleTopicLimit} remaining)`}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 4: FREE AI RECIPES & STEP-BY-STEP PLAYBOOKS ==================== */}
      {activeTab === 'recipes' && (
        <section className="mt-4 space-y-4" data-testid="ai-hub-recipes-section">
          <div className="rounded-xl border border-cyan-200/80 bg-cyan-50/50 p-3.5 dark:border-cyan-900/60 dark:bg-cyan-950/25 sm:p-4">
            <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
              {isHi
                ? '100% फ्री प्रैक्टिकल AI प्लेबुक्स (Website, App, MCP, Automation, Exam Prep)'
                : '100% Free Practical AI Playbooks & Step-by-Step Recipes'}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {isHi
                ? 'बिना एक भी रुपया खर्च किए वेबसाइट बनाना, मोबाइल PWA ऐप, MCP सर्वर कनेक्शन, ऑफ़लाइन PC AI और सरकारी परीक्षा तैयारी के आज़माए हुए प्रैक्टिकल स्टेप्स व 1-Click Starter Prompts।'
                : 'Proven zero-cost step-by-step blueprints with free tool stacks and 1-click starter prompts you can copy into Gemini, Claude, ChatGPT, or Sarvam AI right now.'}
            </p>
          </div>

          <div className="grid gap-3.5 md:grid-cols-2">
            {FREE_AI_RECIPES.map((recipe) => {
              const isCopied = copiedRecipeId === recipe.id;
              return (
                <article
                  key={recipe.id}
                  data-testid={`ai-recipe-card-${recipe.id}`}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-colors hover:border-[#007DA8]/60 dark:border-slate-800 dark:bg-[#0F172A]"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-md bg-cyan-50 px-2 py-0.5 text-[10.5px] font-extrabold text-[#007DA8] dark:bg-cyan-950/60 dark:text-[#01E8FC]">
                        {isHi ? recipe.badgeHi : recipe.badgeEn}
                      </span>
                      <span className="font-mono-tabular text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                        ⏱ {isHi ? recipe.timeHi : recipe.timeEn}
                      </span>
                    </div>

                    <h3 className="mt-2 font-display text-sm font-extrabold leading-snug text-slate-900 dark:text-white sm:text-[15px]">
                      {isHi ? recipe.titleHi : recipe.titleEn}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {isHi ? recipe.summaryHi : recipe.summaryEn}
                    </p>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {recipe.freeTools.map((tool) => (
                        <span
                          key={tool}
                          className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                        >
                          {tool}
                        </span>
                      ))}
                    </div>

                    <ol className="mt-3 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                      {(isHi ? recipe.stepsHi : recipe.stepsEn).map((step, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#007DA8] font-mono-tabular text-[9.5px] font-extrabold text-white dark:bg-[#01E8FC] dark:text-slate-950">
                            {idx + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div className="mt-3.5 space-y-2.5">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-2.5 dark:border-slate-700 dark:bg-slate-900/80">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] font-extrabold text-[#007DA8] dark:text-[#01E8FC]">
                          {isHi ? 'Starter Prompt' : 'Starter Prompt'}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyPrompt(recipe.starterPrompt, recipe.id)}
                          className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#007DA8] px-2.5 text-[10.5px] font-bold text-white hover:bg-[#006284] dark:bg-[#01E8FC] dark:text-slate-950 cursor-pointer"
                        >
                          {isCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          <span>{isCopied ? (isHi ? 'कॉपी हुआ' : 'Copied') : isHi ? 'कॉपी करें' : 'Copy Prompt'}</span>
                        </button>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                        {recipe.starterPrompt}
                      </p>
                    </div>
                    <a
                      href={`/ai-hub/guide/${encodeURIComponent(recipe.id)}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/ai-hub/guide/${encodeURIComponent(recipe.id)}`);
                      }}
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#007DA8]/40 bg-white text-xs font-bold text-[#007DA8] transition-colors hover:bg-cyan-50 dark:border-[#01E8FC]/40 dark:bg-slate-900 dark:text-[#01E8FC]"
                    >
                      <span>{isHi ? 'पूरा गाइड पेज खोलें' : 'Open Full Playbook Page'}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ==================== AI HUB FAQ ACCORDION + CROSS-PORTAL LINKS ==================== */}
      <section className="mt-8 grid gap-4 lg:grid-cols-12" data-testid="ai-hub-faq-and-links">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-[#0F172A] lg:col-span-8">
          <h2 className="font-display text-sm font-extrabold text-slate-900 dark:text-white sm:text-base">
            {isHi ? 'अक्सर पूछे जाने वाले प्रश्न (Free AI Hub FAQ)' : 'Frequently Asked Questions — Free AI Hub'}
          </h2>
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {AI_HUB_FAQS.map((faq, idx) => {
              const open = openFaqIdx === idx;
              return (
                <div key={idx} className="py-2.5 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(open ? null : idx)}
                    className="flex w-full items-center justify-between gap-2 text-left text-xs font-bold text-slate-900 hover:text-[#007DA8] dark:text-white dark:hover:text-[#01E8FC] sm:text-[13px] cursor-pointer"
                  >
                    <span>{isHi ? faq.qHi : faq.qEn}</span>
                    {open ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
                  </button>
                  {open && (
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {isHi ? faq.aHi : faq.aEn}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <aside className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-[#0F172A] lg:col-span-4">
          <h2 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
            {isHi ? 'NextGenEra के अन्य प्रमुख हब' : 'Explore NextGenEra Hubs'}
          </h2>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {isHi ? 'AI सीखने के साथ सरकारी व प्राइवेट करियर अपडेट्स भी देखें' : 'Combine Free AI skills with verified Jobs & Exam Prep'}
          </p>
          <div className="mt-3 space-y-2">
            {[
              { href: '/jobs?sector=govt', labelEn: 'Govt Jobs, Admit Card & Results', labelHi: 'सरकारी नौकरी, एडमिट कार्ड व रिज़ल्ट' },
              { href: '/jobs?sector=private', labelEn: 'Private Tech & Corporate Jobs', labelHi: 'प्राइवेट व टेक जॉब्स हब' },
              { href: '/exam-prep', labelEn: 'Free Exam Prep & CBT Mock Tests', labelHi: 'फ्री एग्ज़ाम प्रेप व CBT मॉक टेस्ट' },
              { href: '/current-affairs', labelEn: 'Daily Current Affairs & Static GK', labelHi: 'डेली करंट अफेयर्स व स्टैटिक जीके' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(item.href);
                }}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:text-[#01E8FC]"
              >
                <span>{isHi ? item.labelHi : item.labelEn}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </a>
            ))}
          </div>
        </aside>
      </section>

    </div>
  );
};
