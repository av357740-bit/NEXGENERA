export const APP_VERSION = '3.2.2';
export const APP_BUILD_ID = '2026.12.16-v3.2.2';
export const CANONICAL_PORTAL_URL = 'https://nexgenera.ai.studio';
export const BRAND_NAME = 'NextGenEra AI Cyber';
export const BRAND_SHORT_NAME = 'NextGenEra AI Cyber';
export const BRAND_TAGLINE_EN = 'A Next-Generation AI-Powered Digital Service Center';
export const BRAND_TAGLINE_HI = 'A Next-Generation AI-Powered Digital Service Center';

export interface ChangelogEntry {
  version: string;
  date: string;
  titleHi: string;
  titleEn: string;
  highlightsHi: string[];
  highlightsEn: string[];
}

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: '3.2.2',
    date: '2026-12-16',
    titleHi: 'v3.2.2 Android APK नेटिव प्रिंट व डाउनलोड मैनेजर, अनक्लटर्ड करंट अफेयर्स व जॉब्स ओवरव्यू, विज़िटेड स्टेट परफ़ॉर्मेंस ऑडिट व मास्टर एआई शेड्यूल्स प्लेबुक',
    titleEn: 'v3.2.2 Android APK Native Print & Download Manager, Uncluttered Current Affairs & Jobs Overview, Visited State Performance Audit & Master AI Schedules Playbook',
    highlightsHi: [
      'Android APK नेटिव प्रिंट व डाउनलोड मैनेजर: Android `MainActivity.java` में `PrintManager` (सिस्टम प्रिंट/Save as PDF) और `DownloadManager` (स्टेटस बार प्रोग्रेस व डाउनलोड फ़ोल्डर सेव) को दो-तरफ़ा `AndroidBridge.printPage` व `AndroidBridge.downloadFile` से जोड़ा गया — अब ऐप में 1-क्लिक A4 प्रिंट और HTML डाउनलोड पूरी तरह काम करते हैं।',
      'करंट अफेयर्स डेट लिस्ट अनक्लटर्ड सफ़ाई: `/current-affairs` डेली लिस्ट कार्ड्स से अनावश्यक 3-बटन (Hindi A4, Bilingual A4, Print) हटा दिए गए जिससे रोज़ाना की तारीख़ लिस्ट साफ़-सुथरी दिखती है; और सिंगल-डेट प्रीव्यू पेज (`/current-affairs/date/:dateKey`) पर 1-क्लिक प्रिंट A4 बटन जोड़ दिया गया।',
      'जॉब्स होम ओवरव्यू कार्ड्स से डेट्स की सफ़ाई: सभी 4 सेक्टर्स (Govt, Private, Technical, Apprenticeship) के होम टैब पर स्थित ओवरव्यू बॉक्सों से नीचे की माइक्रो-डेट्स हटा दी गईं ताकि टाइटल व लाइव टैग साफ़ दिखें; पूरी डेट्स जॉब डिटेल पेज (`/jobs/:slug`) पर पूरी तरह सुरक्षित और प्रमुखता से दिखती हैं।',
      'विज़िटेड जॉब स्टोरेज ऑडिट: विज़िटेड जॉब्स को अधिकतम 100 आइटम्स (~2KB) तक सीमित किया गया, O(1) सेट लुकअप से शून्य लैग व शून्य सर्वर लोड सुनिश्चित किया गया।',
      'सख्त 2026/2027 रीसेंसी ब्लॉकर: AI एजेंट्स द्वारा पुरानी समाप्त हो चुकी 2024/2025 भर्तियों को पोस्ट करने से रोकने के लिए सर्वर-साइड हार्ड गार्ड लागू किया गया।',
      'मास्टर एआई एजेंट मेमोरी व 15-शेड्यूल प्लेबुक: `/AI_AGENT_MASTER_MEMORY.md` व `/AI_SCHEDULES_PLAYBOOK_v32.md` तैयार किए गए, जिसमें वीडियो सेक्शन को छोड़कर वास्तविक 11 टीम मेंबर्स के अनुसार पूरे पोर्टल के 15 कॉपी-रेडी शेड्यूल्स दिए गए हैं।'
    ],
    highlightsEn: [
      'Android APK Native Print & Download Manager: Integrated Android `PrintManager` (system Print / Save as PDF) and `DownloadManager` (with status bar notifications & storage sync) via two-way `AndroidBridge.printPage` & `AndroidBridge.downloadFile`, enabling 1-click A4 printing and offline HTML downloads inside the native Android APK.',
      'Uncluttered Current Affairs Date List: Removed redundant download and print buttons from high-level daily date cards on `/current-affairs`, and added a dedicated 1-Click Print A4 button on the single-date full preview page (`/current-affairs/date/:dateKey`).',
      'Sector Home Overview Cards Date Cleanup: Removed bottom `MicroDateCaption` lines from job items in Sector Home overview boxes across all 4 sectors, while preserving full dates prominently on the Job Detail page (`/jobs/:slug`).',
      'Visited Job State Performance Audit: Verified O(1) Set lookup with zero lag and zero network traffic; capped localStorage to 100 items (~2KB) to prevent unbounded cache growth.',
      'Strict 2026/2027 Recency & Dead Recruitment Blocker: Enforced server-side guard auto-rejecting closed >60-day or 2024/2025 cycles from being published as new active recruitments.',
      'Master AI Agent Memory & 15-Schedule Playbook: Delivered `/AI_AGENT_MASTER_MEMORY.md` and `/AI_SCHEDULES_PLAYBOOK_v32.md` featuring 15 copy-ready schedules mapped to real team members across the entire portal (excluding Videos).'
    ]
  },
  {
    version: '3.2.1',
    date: '2026-12-16',
    titleHi: 'v3.2.1 मोबाइल फुल-स्क्रीन Edge-to-Edge व स्टेटस/नेविगेशन बार टू-वे थीम सिंक सुधार',
    titleEn: 'v3.2.1 Mobile True Edge-to-Edge Full Screen & Status/Navigation Bar Two-Way Theme Sync',
    highlightsHi: [
      'मोबाइल फुल-स्क्रीन Edge-to-Edge फिक्स: Android WebView में हार्डकोडेड 36dp/48dp पैडिंग हटाकर 100% फुल स्क्रीन लागू की गई जिससे हेडर के ऊपर और बॉटम नेव के नीचे दिखने वाले गहरे नेवी बॉर्डर पूरी तरह समाप्त हो गए।',
      'स्टेटस बार व नेविगेशन बार का टू-वे ऑटोमैटिक थीम सिंक: लाइट/व्हाइट मोड में स्टेटस बार और नेविगेशन बार सफ़ेद होकर काले/डार्क आइकॉन दिखाते हैं, और डार्क मोड में गहरे नेवी `#0B1120` होकर सफ़ेद आइकॉन दिखाते हैं — उलटे या सफ़ेद-पर-सफ़ेद दिखने की समस्या पूरी तरह ठीक।',
      'डायनामिक सेफ़-एरिया CSS इनजेक्शन + PWA/ब्राउज़र थीम-कलर सिंक: Android से सटीक सेफ़-एरिया इनसेट सीधे CSS वैरिएबल्स (`--safe-area-top`, `--safe-area-bottom`) में इंजेक्ट किए जाते हैं और वेब पर `<meta name="theme-color">` थीम बदलते ही लाइव अपडेट होता है।'
    ],
    highlightsEn: [
      'Mobile True Edge-to-Edge Full Screen: Eliminated hardcoded container padding so the WebView spans 100% full screen with transparent system bars, completely removing dark navy letterboxing above the header and below the bottom navigation.',
      'Two-Way Dynamic Status & Navigation Bar Theme Sync: Status bar and navigation bar icons automatically switch to dark on light (white) mode and white on dark navy `#0B1120`, permanently fixing inverted or unreadable bar colors.',
      'Dynamic Safe-Area CSS Insets + Live PWA/Browser Theme-Color: Injected exact hardware insets into CSS variables (`--safe-area-top`, `--safe-area-bottom`) and synchronized `<meta name="theme-color">` dynamically whenever theme changes.'
    ]
  },
  {
    version: '3.2.0',
    date: '2026-12-15',
    titleHi: 'v3.2.0 महा-अपग्रेड: सभी 4 जॉब सेक्टर्स में भरा हुआ New Recruitment कार्ड + पूर्ण एंड-टू-एंड भर्ती लाइफसाइकिल (बिना कोई डेटा डिलीट किए), 3-दिन का सटीक Last Date Soon, हर जॉब में अनिवार्य कवर फोटो + Upcoming Source Proof, Free AI Hub फुल राउटेड पेज + Breadcrumb लोकेशन बार (0 पॉपअप), IIT-JEE/NEET/CLAT Starter PYQ मॉक और Android APK ऑफ़लाइन रीकनेक्ट बैनर',
    titleEn: 'v3.2.0 Major Upgrade: Populated New Recruitment Cards Across All 4 Sectors + Full End-to-End Non-Destructive Job Lifecycle, 3-Day Last Date Soon, Strict Mandatory Job Cover Photos & Upcoming Source Proof, Full Routed AI Hub Pages with Breadcrumbs (Zero Popups), IIT-JEE/NEET/CLAT Starter PYQ Mocks & Android APK Offline Reconnect Banner',
    highlightsHi: [
      'सभी 4 जॉब सेक्टर्स (Govt, Private, Technical, Apprenticeship) में खाली New Recruitment कार्ड फिक्स + पूर्ण नॉन-डिस्ट्रक्टिव भर्ती लाइफसाइकिल: अब हर नई/सक्रिय भर्ती `New Recruitment` बॉक्स में तुरंत दिखती है; `Upcoming Recruitment` में आधिकारिक Source Proof लिंक अनिवार्य है और नोटिफिकेशन आते ही वह साफ़-सुथरे ढंग से `New Recruitment` में प्रमोट हो जाती है। कोई भी पुराना रिकॉर्ड कभी डिलीट नहीं होता।',
      '3-दिन का सटीक `Last Date Soon (≤3 दिन शेष)` व स्टेज ऑटो-डिमोशन: केवल 0–3 दिन बचे आवेदन ही ऊपर काउंटडाउन (`3d → 2d → 1d → आज अंतिम दिन`) में दिखते हैं; डेडलाइन बीतते ही "अंतिम दिन" टैग स्वतः हटकर रिकॉर्ड नीचे शांत रूप से चला जाता है। Answer Key आने पर Admit Card नीचे शांत हो जाता है, Result आने पर `New Recruitment` व `Latest Updates` में `Result Out` टैग के साथ ऊपर हाइलाइट होता है, और प्रक्रिया पूरी होने (`job_mark_process_completed`) पर रिकॉर्ड स्थायी रूप से बिना किसी एक्टिव टैग के सुरक्षित आर्काइव रहता है।',
      'जॉब्स में 100% अनिवार्य कवर फोटो + MCP ऑटो-नियम: अब कोई भी नया जॉब पोस्ट बिना सत्यापित Cover Photo (`imageUrl`) के पब्लिश नहीं हो सकता (सर्वर स्तर पर हार्ड-ब्लॉक लागू), और AI एजेंट्स को डिफ़ॉल्ट रूप से केवल Active भर्तियाँ दिखती हैं। Sarvam AI या MCP शेड्यूल दोबारा बनाने की कोई ज़रूरत नहीं — बैकएंड MCP स्वयं सभी नियम लागू करता है (`AI_AGENT_JOBS_LIFECYCLE_INSTRUCTIONS.md` सहित)।',
      'Free AI Hub के सभी गाइड्स व टॉपिक्स अब फुल डेडिकेटेड पेज + Breadcrumb लोकेशन बार में (0 छोटे पॉपअप): Model Guide (`/ai-hub/model/:slug`), Topic Lesson (`/ai-hub/subject/:sub/topic/:slug`) और Playbook Guide (`/ai-hub/guide/:id`) अब साफ़-सुथरे पूरे वेबपेज पर खुलते हैं और ऊपर क्लिकेबल Breadcrumb दिखाता है कि आप पोर्टल के किस सेक्शन में हैं।',
      'v3.1.0 ऑडिट गैप्स की पूर्ण पूर्ति: IIT-JEE Main, NEET UG और CLAT UG तीनों नए बोर्ड्स में असली सत्यापित Starter Section-Wise PYQ CBT मॉक टेस्ट जोड़े गए, साप्ताहिक ऑडिट स्टार्टर एंट्री में `agentMistakes[]` व `relevanceSummary` जोड़ा गया, और Android APK (`v3.2.0`) में ऑफ़लाइन चलने पर "Offline Mode · Tap to Reconnect" नेटिव टॉप बैनर जोड़ा गया।',
      'GitHub Android APK 100% निर्बाध बिल्ड हार्डनिंग + Home डैशबोर्ड फिक्स: GitHub Actions वर्कफ़्लो को Node 22 + सुरक्षित lockfile फ़ॉलबैक व लाइव पोर्टल डिफ़ॉल्ट पर अपग्रेड किया गया, Android WebView में रूट-लेवल SPA ऑफ़लाइन `assets/www/` हैंडलर, Android 15 Edge-to-Edge सुरक्षित पैडिंग और Android 7–15 Adaptive Icons जोड़े गए; साथ ही Home डैशबोर्ड पर `New भर्तियाँ` काउंट व सक्रिय भर्तियाँ-पहले क्रम को ठीक किया गया।'
    ],
    highlightsEn: [
      'Fixed Empty New Recruitment Cards Across All 4 Sectors (Govt, Private, Technical, Apprenticeship) + Full Non-Destructive Recruitment Lifecycle: Active openings populate New Recruitment immediately across all sectors; Upcoming Recruitment requires a clickable Source Proof URL and promotes cleanly upon official notification without ever deleting historical records.',
      'Strict 3-Day Last Date Soon (≤3 Days Left) & Automatic Stage Demotion: Only 0–3 day deadlines stay highlighted on top (`3d → 2d → 1d → Last Day Today`); expired forms automatically lose urgent/Last-Day badges and settle quietly at the bottom. Answer Key quietly demotes Admit Card, Result Out highlights in New Recruitment & Latest Updates while demoting Answer Key, and `job_mark_process_completed` permanently archives finished recruitments without active tags.',
      '100% Mandatory Job Cover Photos + Zero-Rebuild Backend MCP Enforcement: Server hard-blocks new job publishes missing a verified unique HTTPS `imageUrl`, serves Active-Only listings to AI agents by default with `completedArchiveSummary`, and embeds all rules directly in MCP tools (plus `AI_AGENT_JOBS_LIFECYCLE_INSTRUCTIONS.md`) so existing Sarvam AI & MCP schedules need zero rebuild.',
      'Free AI Hub Full Routed Pages + Breadcrumb Location Bar (Zero Popups): Replaced all small modal popups with full-page routed views for AI Models (`/ai-hub/model/:slug`), AI Lessons (`/ai-hub/subject/:sub/topic/:slug`), and Playbooks (`/ai-hub/guide/:id`) featuring clickable breadcrumb navigation on both Mobile and PC.',
      'Closed All v3.1.0 Audited Gaps: Added verified starter Section-Wise PYQ CBT mock tests for IIT-JEE Main, NEET UG, and CLAT UG, upgraded the starter Weekly Audit entry with structured `agentMistakes[]` & `relevanceSummary`, and added a native tappable "Offline Mode · Tap to Reconnect" top bar in the Android APK (`v3.2.0`).',
      'GitHub Actions Android APK Build Hardening & Home Dashboard Fix: Upgraded GitHub Actions to Node 22 with resilient lockfile fallback and live portal default URL, added a root SPA `assets/www/` offline WebView handler, Android 15 edge-to-edge WindowInsets padding, and Android 7–15 Adaptive Launcher Icons; also fixed Home Dashboard `New भर्तियाँ` count and active-first job ordering.'
    ]
  },
  {
    version: '3.1.0',
    date: '2026-12-15',
    titleHi: 'v3.1.0 महा-अपग्रेड: IIT-JEE, NEET UG व CLAT/Law के 3 नए समर्पित एग्जाम बोर्ड फ़ोल्डर, स्मार्ट New-Top → Attempted 1→N मॉक टेस्ट क्रम, RRB NTPC सख़्त Section-Wise CBT सुधार, परफेक्ट मोबाइल कॉम्पैक्ट स्केल + असली Android Chrome Desktop Mode (980px), 1-क्लिक GitHub Signed Android APK पाइपलाइन और मज़बूत Weekly AI Audit कंसोल',
    titleEn: 'v3.1.0 Major Upgrade: 3 New Exam Boards (IIT-JEE, NEET UG, CLAT/Law), Smart New-Top → Attempted 1→N Mock Ordering, RRB NTPC Section-Wise CBT Fix, Compact Mobile Scale + True Android Chrome Desktop Mode (980px), 1-Click GitHub Signed Android APK Pipeline & Upgraded Weekly AI Audit Console',
    highlightsHi: [
      'Exam Prep हब में 3 नए समर्पित परीक्षा बोर्ड फ़ोल्डर: (1) IIT-JEE (Main & Advanced), (2) NEET UG (Medical — MBBS/BDS/AYUSH), और (3) CLAT / Law Entrance (NLUs) — सिलेबस के अनुसार विषय व वेटेज लिंक्स (Physics, Chemistry, Maths, Biology, Legal/Polity, CA, Reasoning) और असली सत्यापित PYQ मॉक टेस्ट (+4/-1 व +1/-0.25 मार्किंग) सपोर्ट के साथ।',
      'स्मार्ट मॉक टेस्ट ऑर्डरिंग + मैनुअल Sort Toggle: अब हर नया/अन-अटेम्प्टेड मॉक टेस्ट सबसे ऊपर दिखता है; जैसे ही छात्र उसे Submit/हल कर लेता है, वह अपने-आप नीचे क्रमबद्ध सीरीज़ (Mock 1 → 2 → 3...) में चला जाता है। साथ ही 3-वे मैनुअल बटन (Smart: New Top | Newest First | Series 1→N) भी दिया गया है।',
      'असली Section-Wise बनाम Mixed CBT परीक्षा पैटर्न का सख़्त पालन: RRB NTPC (CBT-1 व CBT-2) को सही करके आधिकारिक TCS iON Section-Wise CBT (GA 40, Maths 30, Reasoning 30) बनाया गया, RRB Group D, SSC, IIT-JEE, NEET UG व CLAT को Section-Wise रखा गया, और RRB ALP, BPSC व UPSC Prelims को असली Mixed पेपर मोड में लॉक किया गया (पुराने सेव मॉक भी स्वतः सही होते हैं)।',
      'परफेक्ट मोबाइल कॉम्पैक्ट स्केल + असली Android Chrome Desktop Mode (980px): पूरे पोर्टल का मोबाइल स्केल Current Affairs जैसी क्रिस्प व कॉम्पैक्ट डेंसिटी से मिलाया गया और Desktop मल्टी-कॉलम ब्रेकपॉइंट 960px किया गया ताकि Android Chrome के "Desktop site" (980px) में असली PC लेआउट खुले।',
      '1-क्लिक GitHub Actions Signed Android APK (APK-Only): Live Portal URL + ऑफ़लाइन बंडल फ़ॉलबैक, targetSdk 35, न्यूनतम 2 अनुमतियों (INTERNET + ACCESS_NETWORK_STATE), और v2/v3 साइनिंग के साथ तैयार Android प्रोजेक्ट व GitHub Workflow जोड़ा गया; साथ ही Owner Weekly AI Audit कंसोल में AI एजेंट की गलतियों (`agentMistakes[]`) का अलग सेक्शन और स्थायी `MEMORY_AND_MISTAKES.md` रजिस्टर जोड़ा गया।'
    ],
    highlightsEn: [
      '3 New Dedicated Exam Prep Boards: Added (1) IIT-JEE (Main & Advanced), (2) NEET UG (Medical), and (3) CLAT / Law Entrance (NLUs) with clickable syllabus subject & weightage links and verified PYQ CBT blueprints (+4/-1 for JEE/NEET, +1/-0.25 for CLAT).',
      'Smart Mock Test Ordering + 3-Way Sort Toggle: Newly added unattempted mock tests stay at the very top (newest-first) and automatically move below into sequential 1→N series order once submitted, paired with a manual Smart / Newest First / Series 1→N toggle.',
      'Authentic Section-Wise vs. Mixed CBT Enforcement: Fixed RRB NTPC CBT-1/CBT-2 to official Section-Wise CBT (GA 40, Maths 30, Reasoning 30), enforced Section-Wise for RRB Group D, SSC, IIT-JEE, NEET UG, and CLAT, kept RRB ALP, BPSC, and UPSC Prelims strictly Mixed, and added automatic legacy mock self-healing.',
      'Calibrated Mobile Compact Scale + True Android Chrome Desktop Mode (980px): Aligned mobile typography/density across all pages to the crisp Current Affairs scale and tuned desktop multi-column breakpoint to 960px so Android Chrome "Desktop site" renders authentic Desktop layouts.',
      '1-Click GitHub Signed Android APK Pipeline (APK-Only) + Stronger Weekly AI Audit Console: Added ready-to-build Android project loading Live Portal URL with automatic offline fallback, minimal permissions, targetSdk 35, and GitHub Actions v2/v3 Release APK workflow; upgraded Owner Weekly AI Audit Console with structured `agentMistakes[]` tracking and created permanent `MEMORY_AND_MISTAKES.md`.'
    ]
  },
  {
    version: '3.0.1',
    date: '2026-12-14',
    titleHi: 'v3.0.1 कम्प्लीट गैप-ऑडिट व #1 Google + AI Search SEO महा-अपग्रेड: 4th Free Playbooks (Recipes) टैब, Difficulty फ़िल्टर + टॉपिक बुकमार्क, डैशबोर्ड Exam Launchers व Exam Calendar, Jobs विभाग ड्रॉपडाउन + Expected बैज, SSR `@graph` Schema + `/llms.txt` व 50+ एजेंट स्केल रेडीनेस',
    titleEn: 'v3.0.1 Complete Gap-Audit & #1 Google + AI Search SEO Overhaul: 4th Free Playbooks (Recipes) Tab, Difficulty Filter + Topic Bookmarks, Dashboard Exam Launchers & Calendar, Jobs Department Dropdown + Expected Badge, SSR `@graph` Schema + `/llms.txt` & 50+ Agent Scale Readiness',
    highlightsHi: [
      '#1 Google Search + AI Search (ChatGPT / Perplexity / Gemini / Claude) SEO पैकेज: हर रूट पर सर्वर-साइड `@graph` Schema.org JSON-LD (`Organization`, `WebSite` + `SearchAction`, `JobPosting`, `NewsArticle`, `Course`, `VideoObject`, `BreadcrumbList`, `FAQPage`), क्रॉलर-रेडी `<noscript>` HTML फ़ॉलबैक, नया `/llms.txt` AI इंडेक्स एंडपॉइंट, विस्तारित `/sitemap.xml` (सभी 4 जॉब सेक्टर्स + AI Hub टैब्स व 10 AI विषय + सभी आर्टिकल्स), और `robots.txt` में Googlebot, Bingbot, OAI-SearchBot, PerplexityBot व ClaudeBot को स्पष्ट इंडेक्स अनुमति।',
      'Free AI Hub पूरा अपग्रेड: नया 4th टैब "फ्री प्लेबुक्स (Recipes)" (?tab=recipes) 8 फ्री हिंदी-इंग्लिश प्लेबुक्स व 1-क्लिक Starter Prompt कॉपी के साथ, 520+ टॉपिक्स में Difficulty फ़िल्टर (Beginner / Intermediate / Advanced), ऑफ़लाइन टॉपिक बुकमार्क व शेयर बटन, और FAQ अकॉर्डियन + क्रॉस-लिंक्स।',
      'डैशबोर्ड व पोर्टल-वाइड Student UX अपग्रेड्स: Exam Track Quick Launchers (SSC, Railway, Banking, UPSC/PCS, Police, Teaching, Technical, AI Hub), पॉपुलर हिंदी-इंग्लिश सर्च टैग्स, Upcoming Exam Calendar / Important Dates स्ट्रिप, Recently Viewed क्विक-रिज़्यूम शेल्फ़, हर कार्ड पर Micro-Date कैप्शन, और हिंदी-इंग्लिश पोर्टल FAQ अकॉर्डियन।',
      'Jobs Hub, Saved और Print-Friendly सुधार: ओवरव्यू में कॉम्पैक्ट विभाग (Department) ड्रॉपडाउन फ़िल्टर, संभावित प्री-नोटिफिकेशन भर्तियों पर साफ़ "Expected / संभावित" बैज, आधिकारिक नोटिफिकेशन आते ही `upcoming_recruitment` का स्वतः `new_recruitment` में प्रमोशन, Saved पेज से AI Model/Topic का सही नेविगेशन, और क्लीन Print-Friendly CSS।',
      '20–50+ फ्यूचर AI एजेंट्स के लिए स्केलिंग हार्डनिंग: EventEmitter लिसनर सीमा 500 की गई और MCP रेट लिमिट 180/min से बढ़ाकर 600/min की गई ताकि कई AI एजेंट एक साथ बिना रुकावट व बिना पेज हटे डेटा पब्लिश कर सकें।'
    ],
    highlightsEn: [
      '#1 Google Search + AI Search (ChatGPT / Perplexity / Gemini / Claude) SEO Architecture: Server-side `@graph` Schema.org JSON-LD (`Organization`, `WebSite` + `SearchAction`, `JobPosting`, `NewsArticle`, `Course`, `VideoObject`, `BreadcrumbList`, `FAQPage`) on every route, semantic `<noscript>` crawler fallback HTML, new `/llms.txt` AI discovery endpoint, expanded multi-sector `/sitemap.xml` (all 4 job sectors, AI Hub tabs & 10 subjects, all listings), and explicit `robots.txt` rules welcoming Googlebot, Bingbot, OAI-SearchBot, PerplexityBot & ClaudeBot.',
      'Complete Free AI Hub Upgrade: Added 4th tab "Free Playbooks (Recipes)" (`?tab=recipes`) with 8 actionable zero-cost Hindi-English playbooks & 1-click Copy Starter Prompt, Difficulty filter (`Beginner / Intermediate / Advanced`) across 520+ topics, offline Topic Bookmarking & Share buttons, plus AI Hub FAQ accordion & internal cross-links.',
      'Dashboard & Portal-Wide Student UX Upgrades: Added Exam Track Quick Launchers (SSC, Railway, Banking, UPSC/PCS, Police, Teaching, Technical, Free AI Hub), Popular Search Tags, Upcoming Exam Calendar / Important Dates strip, Recently Viewed quick-resume shelf, universal `<MicroDateCaption />` across cards, and structured Portal FAQ accordion.',
      'Jobs Hub, Saved & Print-Friendly Polish: Added compact Department (`विभाग`) dropdown filter on Jobs Overview, crisp `Expected / संभावित` badges on pre-notification vacancies, automatic `upcoming_recruitment` -> `new_recruitment` promotion when official notification URL arrives, fixed Saved navigation for AI Models/Topics, and expanded print-friendly CSS.',
      '20–50+ Future Concurrent AI Agent Readiness: Raised `EventEmitter` listener ceiling to 500 and elevated `/api/mcp` + `/mcp` rate limits from 180/min to 600/min for smooth, zero-drop multi-agent publishing.'
    ]
  },
  {
    version: '3.0.0',
    date: '2026-12-14',
    titleHi: 'v3.0.0 महा-अपग्रेड: 20x मज़बूत मल्टी-एजेंट सर्वर + बिना पेज हटे स्मूथ सिंक, नया "Free AI Hub" (42 भारतीय व ग्लोबल AI मॉडल्स + 520 फ्री टॉपिक्स), Jobs 4-सेक्टर मिररिंग + New Recruitment + 48h NEW टैग + विस्तृत विभाग फ़िल्टर, Owner साप्ताहिक AI ऑडिट प्रॉम्ट बॉक्स, हर कार्ड पर माइक्रो-डेट व 45+ Dashboard/SEO सुधार',
    titleEn: 'v3.0.0 Master Upgrade: 20x Multi-Agent Concurrency & Zero-Wipe Silent Sync, New "Free AI Hub" (42 Indian & Global AI Models + 520 Free Topics), 4-Sector Jobs Mirroring + New Recruitment + 48h NEW Tag + Expanded Departments, Owner Weekly AI Audit Prompt Console, Micro-Date Captions & 45+ Dashboard/SEO Upgrades',
    highlightsHi: [
      '20x मज़बूत मल्टी-एजेंट बैकएंड + बिना स्क्रीन खाली हुए साइलेंट लाइव सिंक: जब 15–30 AI एजेंट एक साथ अपडेट डालते हैं तो अब सर्वर ब्लॉक नहीं होता (Coalesced Async Atomic Writes + SSE 2.5s थ्रॉटल + Stale-While-Revalidate कैश); पढ़ते समय स्क्रीन न कभी खाली होती है न स्क्रॉल ऊपर जाता है — केवल एक हल्का "नए अपडेट उपलब्ध हैं · Refresh" चिप दिखता है।',
      'नया समर्पित "Free AI Hub" टैब (/ai-hub — "सब कुछ फ्री में AI से"): मोबाइल बॉटम नेव में 4th टैब (Videos को More में ले जाया गया) और PC टॉप नेव में सीधे उपलब्ध; 42 सत्यापित फ्री AI मॉडल्स (भारत के Sarvam AI/Indus, Krutrim, BharatGen, Gnani AI, Adral AI, Atomeus AI + ChatGPT, Claude, Gemini, AI Studio, NotebookLM, DeepSeek, Perplexity, Grok, Qwen, Kimi, GLM-4.6, Le Chat, LobeHub, Dify, Sakana, PLaMo, Solar, Jais, Falcon, Arena AI, MathGPT, Ollama आदि) और 10 AI विषयों में 520 फ्री लर्निंग टॉपिक्स + MCP ऑटो-फिल टूल्स।',
      'Jobs Hub v3.0 (सभी 4 सेक्टर्स Govt, Private, Technical, Apprenticeship में): नया "New Recruitment" बॉक्स, Upcoming Recruitment में पहले से संभावित भर्तियों की अनुमति व नोटिफिकेशन आते ही स्वतः Upcoming से हटकर New Recruitment + Latest Updates में प्रमोशन, Last Date Soon को छोड़कर हर सब-टैब अपडेट का Latest Updates में कैटेगरी टैग सहित ऑटो-मिरर, 48 घंटे (अधिकतम 2 दिन) का स्वचालित NEW टैग, और 19+ विस्तृत विभाग (विभाग/Department) फ़िल्टर।',
      'Owner / Developer पोर्टल में नया साप्ताहिक AI ऑडिट व कॉपी-रेडी प्रॉम्ट कंसोल + शेड्यूल MCP डायग्नोस्टिक: Supervisor AI हर हफ्ते पोर्टल की कमियाँ और नए सुधार (जैसे IIT-JEE, NEET, CLAT आदि) सीधे कॉपी करने योग्य मास्टर प्रॉम्ट के रूप में भेज सकेगा (ताज़ा 5 ब्लॉक ऊपर, 1-क्लिक Copy व Mark Resolved जिससे AI को पता चले कि काम हो गया), साथ ही JB-2 जैसे अनबाउंड शेड्यूल पकड़ने का 1-क्लिक डायग्नोस्टिक पैनल।',
      'सख़्त AI गवर्नेंस नियम + हर कार्ड पर माइक्रो-डेट + 45+ Dashboard व SEO/स्पीड अपग्रेड: Current Affairs को सख्ती से 15–20 अल्ट्रा-इम्पोर्टेंट एग्जाम खबरों तक सीमित किया गया, अनिवार्य संबंधित फोटो, सभी कनेक्टर्स/स्किल्स पहले पढ़ने व कॉम्पैक्ट 2-सेक्शन चैट रिपोर्ट नियम लागू हुए; हर पोस्ट कार्ड के नीचे हल्की तारीख (Micro-Date), डैशबोर्ड पर एनिमेटेड Free AI Hub बैनर + 20+ उपयोगी छात्र विजेट्स और डायनामिक Sitemap/JSON-LD SEO जोड़ा गया।'
    ],
    highlightsEn: [
      '20x Stronger Multi-Agent Backend & Zero-Blank-Screen Silent Sync: Replaced synchronous blocking disk writes with coalesced async atomic persistence, throttled SSE burst broadcasts (2.5s), added client stale-while-revalidate fallback, and switched live updates to a non-disruptive "New updates available · Refresh" chip so active reading and scroll position are never disrupted.',
      'Brand-New Dedicated "Free AI Hub" Tab (/ai-hub — "Everything Free with AI"): Added to Mobile Bottom Nav (Videos moved cleanly to More) and Desktop Top Nav with 42 verified Indian & Global free-tier AI models (Sarvam AI/Indus, Krutrim, BharatGen, Gnani, Adral, Atomeus + ChatGPT, Claude, Gemini, AI Studio, NotebookLM, DeepSeek, Perplexity, Grok, Qwen, Kimi, GLM-4.6, Mistral Le Chat, LobeHub, Dify, Sakana, PLaMo, Solar, Jais, Falcon, Arena AI, MathGPT, Ollama & more), 10 AI subjects covering 520 categorized free topics, and AI MCP auto-expansion tools.',
      'Jobs Hub v3.0 Across All 4 Sectors (Govt, Private, Technical, Apprenticeship): Added dedicated New Recruitment box, automatic Upcoming -> New Recruitment + Latest Updates promotion, universal mirroring of every sub-tab EXCEPT Last Date Soon into Latest Updates with luminous source tags, automatic 48-hour NEW badge expiry, and 19+ expanded pan-India Department filters.',
      'Owner Portal Weekly AI Audit & Copyable Master Prompt Console + Schedule MCP Diagnostics: Dedicated Owner panel displaying the latest 5 weekly AI-submitted improvement/bug-fix prompt blocks with 1-Click Copy, Mark Resolved (notifies AI via MCP), archive toggle, and a 1-Click Schedule & MCP Binding Diagnostic panel to spot unbound workspaces like JB-2.',
      'Stricter AI Governance Rules, Universal Micro-Dates & 45+ Dashboard/SEO Upgrades: Tightened Daily CA to strictly 15–20 ultra-high-value exam items, enforced related photos, mandatory connector/skill inspection, and compact dual-section AI chat reports; added subtle micro-date captions to every post card, animated pure-SVG Free AI Hub spotlight + 20+ student widgets on Dashboard, and dynamic /sitemap.xml, /robots.txt & Schema.org JSON-LD SEO.'
    ]
  },
  {
    version: '2.6.2',
    date: '2026-12-10',
    titleHi: 'v2.6.2 मोबाइल कॉम्पैक्ट स्केल, एकसमान Click Here डायरेक्ट लिंक, एनिमेटेड स्टोरी विज़ुअल्स, सटीक डैशबोर्ड Freshness व Auto-Publish + Approve All अपग्रेड',
    titleEn: 'v2.6.2 Compact Mobile Scale, Uniform Click Here Direct Links, Animated Story Visuals, Accurate Dashboard Freshness & Auto-Publish + Approve All Upgrade',
    highlightsHi: [
      'कॉम्पैक्ट मोबाइल व्यू स्केल (Mobile + Desktop + Android/PWA): Dashboard, Jobs Hub और Job Detail पेज में मोबाइल स्क्रीन पर अत्यधिक ज़ूम-इन दिखने वाले बड़े टेक्स्ट व पैडिंग को संतुलित और कॉम्पैक्ट बनाया गया है ताकि मोबाइल पर कम स्क्रॉल में ज़्यादा साफ़ जानकारी दिखे और PC पर वही आरामदायक लेआउट बना रहे।',
      'Important Official Direct Links में एकसमान राइट-अलाइन्ड "Click Here" हाइपरलिंक: Job Detail पेज के सभी सक्रिय आधिकारिक लिंक्स अब दाईं ओर बराबर चौड़ाई के असली हाइपरलिंक बटन में केवल "Click Here" टेक्स्ट के साथ सलीके से दिखते हैं।',
      'बिना कोडिंग टेक्स्ट वाले एनिमेटेड स्टोरी विज़ुअल्स (0 एक्स्ट्रा Firebase रीड): Dashboard Hero, Exam Prep Hub और Subject पेजों से दिखने वाले कोड बॉक्स (`const portal`, `MOD::`) हटाकर हल्के, ऑफ़लाइन-सुरक्षित एनिमेटेड विज़ुअल स्टोरी कार्ड लगाए गए हैं जो पोर्टल के असली ताज़ा अपडेट्स और चैप्टर्स दिखाते हैं।',
      'डैशबोर्ड कैटेगरी Freshness टाइमस्टैम्प व AI शेड्यूल सुधार: "सरकारी योजनाएँ", "Results", "Exam Prep & CA" और "Admit Cards" टाइल्स अब सटीक ताज़ा अपडेट समय दिखाती हैं और AI Jobs शेड्यूल प्रॉम्ट में Admit Card, Result/Answer Key तथा Sarkari Yojana/Scholarship की नियमित कवरेज जोड़ी गई है।',
      'Auto-Publish बग फिक्स + 1-क्लिक "Approve All" बटन: Official URL (`directLinks`/`syllabusUrl`) ऑटो-डिटेक्शन ठीक कर दिया गया है ताकि Auto-Publish मोड ON रहने पर सत्यापित AI पोस्ट Draft Queue में न अटकें, और Owner Portal में पेंडिंग ड्राफ्ट्स को एक क्लिक में पब्लिश करने के लिए "Approve All" बटन जोड़ा गया है।'
    ],
    highlightsEn: [
      'Compact Mobile View Scale (Mobile + Desktop + Android/PWA): Refined mobile typography, card padding, and spacing across Dashboard, Jobs Hub, and Job Detail to eliminate the oversized zoomed-in look on phones while keeping Desktop spacious and clean.',
      'Uniform Right-Aligned "Click Here" Direct Links: Standardized every active row in Job Detail Official Direct Links to equal fixed-width, right-aligned real hyperlinks displaying only "Click Here".',
      'Pure-Code Animated Motion-Story Visuals (Zero Visible Code & Zero Extra Firebase Reads): Replaced visible TypeScript code snippets and `MOD::` labels across Dashboard, Exam Prep Hub, and Subject Views with lightweight, offline-safe animated story showcases powered by already-loaded live portal data.',
      'Accurate Dashboard Category Freshness & AI Schedule Coverage: Updated freshness aggregation for Sarkari Yojana/Scholarships, Results/Answer Keys, Exam Prep & CA, and Admit Cards, and expanded the unified AI Jobs schedule template to cover Admit Cards, Results, and Schemes regularly.',
      'Auto-Publish Fix + 1-Click "Approve All" in Owner Portal: Hydrated official URLs from `directLinks[]`/`syllabusUrl` so verified AI entries publish directly when Auto-Publish is ON, and added a 1-click "Approve All" bulk approval button in Owner Portal.'
    ]
  },
  {
    version: '2.6.1',
    date: '2026-12-09',
    titleHi: 'v2.6.1 रियल-टाइम सिंक व मोबाइल/रीडिंग अपग्रेड: ज़ीरो-कोटा लाइव पोर्टल अपडेट, जॉब्स पिनिंग हटाकर सख़्त Latest-First क्रम, Soft Grey रीडिंग मोड फिक्स + Current Affairs Reading Mode, मोबाइल क्लिपिंग सुधार, सख़्त असली फ़ोटो नियम और नाम-आधारित @Tag Group Chat',
    titleEn: 'v2.6.1 Realtime Sync, Mobile & Reading Upgrade: Zero-Quota Live Updates, Strict Latest-First Jobs (Pinning Removed), Fixed Soft Grey Reading Mode + Current Affairs Reading Mode, Mobile Clipping Fixes, Strict Authentic Photo Guard & Team-Member Name @Tagging',
    highlightsHi: [
      'ज़ीरो एक्स्ट्रा Firebase कोटा के साथ तुरंत लाइव अपडेट (बिना रिफ्रेश या कुकीज़ क्लियर किए): Service Worker को Network-First + ऑफ़लाइन फ़ॉलबैक पर शिफ्ट किया गया, पब्लिक API पर `Cache-Control: no-cache` + ETag 304 (0 Firestore Reads!) लागू हुआ, और SSE `contentRevision` पुश से जैसे ही AI नया करंट अफेयर या जॉब डालता है, खुले पेज अपने-आप ताज़ा डेटा सिंक कर लेते हैं।',
      'सभी Jobs टैब्स से Pinning पूरी तरह समाप्त — हमेशा सबसे नई जॉब सबसे ऊपर: Govt, Private, Technical, Apprenticeship, Admit Card, Result और Dashboard Spotlight सभी जगह से Pin आइकन व पिन-प्रायोरिटी हटाकर सख़्त Latest-First क्रम लागू किया गया है।',
      'Reading Mode का Soft Grey थीम बग फिक्स + Font Size (A-/A+) व Progress Bar + Current Affairs में नया Full-Screen Reading Mode: Soft Grey अब सफ़ेद नहीं बल्कि असली मैट आई-कम्फ़र्ट ग्रे दिखता है, और अब Current Affairs के सिंगल आर्टिकल व पूरे दिन के डाइजेस्ट दोनों में Paper / Soft Grey / Night थीम और #1–#20 आर्टिकल जम्प के साथ Full-Screen Reading Mode उपलब्ध है।',
      'मोबाइल व्यू क्लिपिंग फिक्स: होम डैशबोर्ड के "All-Sector Jobs Spotlight", Jobs Hub, Class Notes और Reading Mode में 390px मोबाइल स्क्रीन पर कटने वाले टेक्स्ट व कार्ड्स को क्लीन मल्टी-लाइन रैप और ओवरफ़्लो-फ्री लेआउट से पूरी तरह ठीक किया गया।',
      'Current Affairs व Jobs में असली फ़ोटो के सख़्त AI नियम + Group AI Chat में टीम मेंबर के नाम से @Tagging: अब AI टूल्स नकली होमपेज, प्लेसहोल्डर, एग्रीगेटर या डुप्लीकेट फ़ोटो लिंक स्वतः रोकते हैं, और Group AI Chat में सभी 11 टीम सदस्यों के असली नाम (`@Raghav Singh`, `@Aditya Rao`, `@Meera Rajput` आदि) से सीधे टैग व फ़िल्टर किया जा सकता है।'
    ],
    highlightsEn: [
      'Near-Realtime Portal Updates with Zero Extra Firebase Quota: Upgraded Service Worker public APIs to Network-First (with offline fallback), switched public APIs to `Cache-Control: no-cache` + ETag 304 served from server RAM (0 Firestore reads), and wired SSE `contentRevision` silent auto-refresh across Home, Jobs, Current Affairs, Subjects & Videos so new AI posts appear live without clearing cookies.',
      'Removed Job Pinning Across All Jobs Views — Strict Latest-First Order: Eliminated pinned priority sorting and pin icons across Govt, Private, Technical, Apprenticeship, Admit Cards, Results & Dashboard so the newest/most recently updated job always leads at the top.',
      'Fixed Soft Grey Reading Mode + Added Font Size (A-/A+), Progress Bar & Current Affairs Full-Screen Reading Mode: Isolated Paper, genuinely matte Soft Grey, and Night themes from global dark-mode overrides, and launched Full-Screen Reading Mode with #1–#20 article jump drawer on both Current Affairs Detail and Daily Date pages.',
      'Mobile Viewport Clipping Fixes: Fixed squeezed/clipped organization names, vacancy counts, and titles in Home Dashboard "All-Sector Jobs Spotlight" plus mobile toolbar/card wrapping across Reading Mode, Class Notes, and Jobs Hub.',
      'Stricter Authentic Photo Guard (CA & Jobs) + Team Member Name-Based @Tagging in Group AI Chat: Hardened server photo validation to block bare homepages, placeholder/aggregator hosts, and duplicates, and upgraded Group AI Command Room to first-class clickable Team Member Name tags (`@Raghav Singh`, `@Aditya Rao`, etc.) with member-level filtering and automatic `@Name` routing.'
    ]
  },
  {
    version: '2.6.0',
    date: '2026-11-29',
    titleHi: 'v2.6.0 महा-अपग्रेड: असली Railway RRB (TCS iON) 5 Exam-Hall फ़ीचर्स, 15–20+ फ़ोटो NCERT Anti-Laziness नियम, 14-Section विस्तृत Recruitment पेज, ग्लोबल Last Updated, 5% मैनुअल Owner Live Edit, ग्लोबल Class Notes व Full-Screen Reading Mode, Exam फ़ोल्डर + 5-Category Mock/Quiz हब',
    titleEn: 'v2.6.0 Major Upgrade: Authentic Railway RRB (TCS iON) 5 Exam-Hall Features, 15–20+ Photo NCERT Anti-Laziness Rule, 14-Section Detailed Recruitment Page, Global Last Updated, 5% Manual Owner Live Edit, Global Class Notes & Full-Screen Reading Mode, Exam Folder & 5-Category Mock/Quiz Hub',
    highlightsHi: [
      'असली Railway RRB (TCS iON) CBT Exam-Hall के 5 नए फ़ीचर्स: टेस्ट स्क्रीन में Candidate Profile Strip व Modal, पूरा Question Paper एक साथ देखने का View, Official Instructions Modal, A-/A/A+ फ़ॉन्ट ज़ूम + Per-Question टाइम ट्रैकर + Scroll ↑/↓ + Collapsible Palette Chevron, और Submit से पहले Section-wise Exam Summary टेबल जोड़ा गया है।',
      'NCERT Theory व Class Notes के लिए सख़्त 15–20+ संबंधित फ़ोटो Anti-Laziness नियम + नया MCP टूल: AI मॉडल्स के लिए `subject_append_ncert_media_and_callouts` टूल और विस्तृत NCERT पैराग्राफ़ + 15–20+ (अधिकतम 35) संबंधित फ़ोटो व Mint/Lavender/Amber साइड बॉक्स जोड़ने का सख़्त नियम लागू किया गया; सभी फ़ोटो बिना कटे (`object-contain`) दिखते हैं।',
      '14-Section विस्तृत Recruitment Detail पेज + Anti-Short Job MCP ऑडिट: हर भर्ती पेज अब 12–15 रो Overview टेबल, Important Dates, Eligibility, Age Limit, Vacancy Details, Application Fee, Salary, Physical PET/PST, Required Documents, Selection Process, Exam Pattern & Syllabus, 10-Step How to Apply, Official Direct Links (Telegram/WhatsApp सहित), निष्कर्ष व FAQ के साथ सरल Mix भाषा में दिखता है।',
      'ग्लोबल पोर्टल Last Updated + 5% मैनुअल डेवलपर कंट्रोल (बिना कोडिंग): किसी भी टैब में बदलाव होने पर सबसे नीचे Last Updated पूरे पोर्टल में एक साथ अपडेट होता है; Owner-Only Live Edit Mode अब Jobs, Job Detail, Current Affairs, Subjects, Chapters, Class Notes व Mock Tests हर जगह 1-क्लिक Edit/Delete/Add Folder देता है (पब्लिक यूज़र्स से पूरी तरह छिपा हुआ)।',
      'ग्लोबल Class Notes टैब + NCERT Full-Screen Reading Mode (Chapter-Wide Topic Jump व Heading-Aware Continue Reading): Reading Mode में 3 Eye-Comfort थीम (Paper, Soft Grey, Night), पूरे Chapter के सभी Topics पर जम्प करने का मेनू, और पिछली बार पढ़ी गई सटीक हेडिंग के साथ Continue Reading बार जुड़ा है।',
      'नया Exam टैब (12 Board फ़ोल्डर) + सभी Subject सब-टैब्स में Vertical Numbered सूची व दाएँ Dynamic Discovery Sidebar + Instant-Feedback Quiz Mode: हर Subject में Exam/Chapters/One-Liners/Important/Quiz क्लीन 1, 2, 3... सूची में खुलते हैं, और Quizzes Folder Hub सीधे बिना टाइमर Instant Green/Red Quiz Mode लॉन्च करता है।',
      'जीरो-ब्लॉकिंग Auto-Read Group AI सिस्टम + Supervisor AI Auto-Resolve: किसी भी खुले अलर्ट या @mention संदेश के कारण कोई भी Worker AI मॉडल अब अपना नियमित काम नहीं रोकेगा; टैग किए गए AI कनेक्ट होते ही पहले संदेश स्वतः पढ़कर सुधार करेंगे और Supervisor AI (`portal_group_chat_auto_resolve`) ठीक हुए अलर्ट को खुद Auto-Resolve कर देगा — मैनुअल Resolve की ज़रूरत समाप्त।',
      'स्वचालित Anti-Fake-Job Notification Shield + Auto-Quarantine Sweeper: बिना आधिकारिक नोटिफिकेशन (Expected / Coming Soon / TBD / फर्जी या थर्ड-पार्टी ब्लॉग लिंक) वाली किसी भी भर्ती को सर्वर स्वतः पब्लिश होने से रोकता है और Supervisor AI (`job_audit_and_quarantine_fake_jobs`) पहले से मौजूद असत्यापित जॉब्स को स्वतः Archive कर देता है (साथ ही Syllabus/Private ऑडिट के गलत अलर्ट भी ठीक किए गए)।'
    ],
    highlightsEn: [
      '5 Authentic Railway RRB (TCS iON) CBT Exam-Hall Features: Added Candidate Profile Strip & Modal, full Question Paper viewer modal, official Instructions modal, A-/A/A+ font zoom + per-question time tracker + Scroll ↑/↓ + collapsible desktop palette chevron, and a Section-wise Pre-Submit Exam Summary table.',
      'Strict 15–20+ Related Photos NCERT Anti-Laziness Rule + Batch Append MCP Tool: Added `subject_append_ncert_media_and_callouts` MCP tool and depth validator enforcing thorough NCERT explanations with 15–20+ (up to 35) relevant uncropped figures and Mint/Lavender/Amber callout boxes.',
      'Full 14-Section Detailed Recruitment Detail Page + Anti-Short Job MCP Audit: Upgraded Job Detail pages and MCP job tools to enforce rich 12–15 row Overview tables, Dates, Eligibility, Age Limit, Vacancy breakdown, Fees, Salary, Physical PET/PST, Documents, Selection Process, Syllabus, 10-Step How to Apply, Direct Links (with Telegram/WhatsApp), Conclusion & FAQs.',
      'Unified Global Portal Last Updated + 5% Manual Owner Control (Zero-Code): Any update anywhere refreshes the bottom freshness timestamp across every tab; Owner-Only Live Edit Mode works across Jobs, Job Detail, Current Affairs, Subjects, Chapters, Class Notes & Mock Folders alongside the Developer Quick Content Manager.',
      'Global Class Notes Hub + NCERT Full-Screen Reading Mode (Chapter-Wide Topic Jump & Heading-Aware Resume): Unified Class Notes reader using authentic NCERT Textbook layout, 3 eye-comfort themes (Paper, Soft Grey, Night), chapter-wide sibling Topic Jump menu, and heading-aware Continue Reading banner.',
      'New Exam Folder Tab (12 Boards) + Vertical Numbered Chapter Lists + Instant-Feedback Quiz Hub: Standardized Vertical Numbered Lists + Dynamic Discovery Sidebar across Exam, Chapters, One-Liners, Important & Quiz tabs, and wired Quizzes Folder Hub directly into untimed Instant-Feedback Quiz Mode.',
      'Zero-Blocking Auto-Read Group AI Directives + Supervisor AI Auto-Resolve: Removed publish soft-blocking so Worker AI models never halt scheduled updates waiting for manual Resolve; tagged alerts auto-deliver & auto-mark read on connection while Supervisor AI resolves fixed alerts automatically via `portal_group_chat_auto_resolve`.',
      'Automated Anti-Fake-Job Notification Shield + Auto-Quarantine Sweeper: Server automatically blocks unreleased/expected/TBD/aggregator-sourced jobs on publish, logs a non-blocking learning tag, enables Supervisor AI auto-quarantine (`job_audit_and_quarantine_fake_jobs`), and removes false-positive audit noise on syllabus/private records.'
    ]
  },
  {
    version: '2.5.1',
    date: '2026-11-28',
    titleHi: 'v2.5.1 अपग्रेड: AI-Created Subjects के लिए 100% 3-Level Chapter Photo Card पैरिटी + नया डिफ़ॉल्ट Reasoning विषय व Economy कवर आर्टवर्क',
    titleEn: 'v2.5.1 Upgrade: 100% 3-Level Chapter Photo Card Parity for All AI-Created Subjects + Built-in Default Reasoning Subject & Economy Cover Art',
    highlightsHi: [
      'सभी AI-Created Subjects में हूबहू 3-Level Chapter Photo Card डिज़ाइन: अब कोई भी AI मॉडल (MCP के ज़रिए) जब Mathematics या कोई भी नया विषय/अध्याय जोड़ता है, तो वह पुराने फ्लैट फ़ॉर्मेट के बजाय स्वतः बिल्कुल वही 3-Level Chapter Photo Cards → Topic Photo Cards → Book Detail / One-Liners / Important / Quiz / Mock Test / Class Notes डिज़ाइन में दिखता है।',
      'अपग्रेडेड Exam Subjects MCP टूल्स: `subject_create_or_update`, `subject_publish_study_item`, `subject_bulk_publish_items` और `subject_update_item_fields` अब `chapterSlug`, `chapterNumber`, `topicSlug`, `topicTitleEn/Hi`, `coverImageUrl` को स्वतः 3-Level Chapter Catalog से सिंक करते हैं (और बिना अलग chapter call किए भी Photo Cards अपने-आप बन जाते हैं)।',
      'नया डिफ़ॉल्ट Reasoning विषय (Exam Prep में शामिल): 6 प्रतियोगी परीक्षा अध्याय (Number/Alphabet Series, Coding-Decoding & Analogy, Blood Relations & Direction Sense, Syllogism & Venn Diagrams, Seating Arrangement & Puzzles, Non-Verbal Mirror/Water/Dice Figures), bespoke कवर फोटो, SVG Figure MCQs, One-Liners, Important Tricks और Reasoning CBT Mock Test के साथ।',
      'कस्टम सब्जेक्ट स्मार्ट आर्टवर्क व Economy कवर फोटो: Economy के लिए नया कवर आर्टवर्क और Mathematics/Computer जैसे AI-created subjects के लिए बिना "NCERT" लिखे क्लीन सब्जेक्ट-स्पेसिफिक Chapter Photo Card विज़ुअल जोड़ा गया है।'
    ],
    highlightsEn: [
      'Universal 3-Level Chapter Photo Card Parity for AI-Created Subjects: Any new subject or chapter created via MCP (such as Mathematics, Computer, or GK) now automatically renders in the exact same 3-Level Chapter Photo Cards → Topic Photo Cards → Book Detail / One-Liners / Important / Quiz / Mock Test / Class Notes experience — never falling back to the legacy flat format.',
      'Upgraded Exam Subjects MCP Tools: `subject_create_or_update`, `subject_publish_study_item`, `subject_bulk_publish_items`, and `subject_update_item_fields` now preserve and auto-sync `chapterSlug`, `chapterNumber`, `topicSlug`, `topicTitleEn/Hi`, and `coverImageUrl` directly into the 3-Level Chapter Catalog.',
      'New Built-in Default Reasoning Subject: Added Reasoning to Exam Prep with 6 competitive-exam Chapter Photo Cards, bespoke cover art, inline SVG figure-based Reasoning MCQs, Q-A One-Liners, Important shortcuts, and a Reasoning Chapter-Wise CBT Mock Test.',
      'Subject-Aware Custom Fallback Artwork & Economy Cover: Added bespoke Economy cover artwork and dynamic subject-themed fallback cards (Mathematics, Computer, GK) without hardcoded NCERT prefixes on custom subjects.'
    ]
  },
  {
    version: '2.5.0',
    date: '2026-11-28',
    titleHi: 'v2.5.0 मास्टर अपग्रेड: Mobile CBT Edge-Arrow Palette व Last-Question Save फिक्स, 3-Level NCERT Photo Cards, 3-Tab Mock Hub, Compact A4 Hindi/Bilingual PDF, 1-Schedule-1-Member Instant Online, 24h Attendance / 48h Group Chat + Manager Timeliness Audit, Strict Pre-Work AI Checklist व Mix English-Word नियम',
    titleEn: 'v2.5.0 Master Upgrade: Mobile CBT Edge-Arrow Palette & Last-Question Save Fix, 3-Level NCERT Photo Cards, 3-Tab Mock Hub, Compact A4 Hindi/Bilingual PDF, 1-Schedule-1-Member Instant Online, 24h Attendance / 48h Group Chat + Manager Timeliness Audit, Strict Pre-Work AI Checklist & Mix English-Word Standard',
    highlightsHi: [
      'Mobile CBT Question Palette + Last Question Save फिक्स: मोबाइल पर दाईं किनारे हल्का faded arrow (<) और right-edge touch-and-hold से तुरंत Question Number Palette खुलता है (नंबर पर क्लिक करते ही उस सवाल पर जम्प और ऑटो-क्लोज़), और आखिरी प्रश्न पर Save दबाने पर स्पष्ट ग्रीन कन्फर्मेशन व Submit Test हाइलाइट दिखता है।',
      'Exam Prep 3-Level NCERT Photo Card हायरार्की + 3-Tab Mock Hub: सभी 7 मुख्य विषयों में NCERT Chapter Photo Cards → Topic Photo Cards → Book Detail / One-Liners / Important / Quiz / Class Notes (Teacher Cards + Verbatim PDF Solutions + Cross-Linked Mock Test), तथा Mock Hub में 3 स्पष्ट टैब्स (Full-Length Exam Cards फ़ोल्डर, Short Mocks, Chapter-Wise)।',
      'Compact Book-Grade A4 PDF (Hindi Only & Bilingual) + Mobile Layout फिक्स: कम पेपर में ज़्यादा कंटेंट फिट करने वाला कॉम्पैक्ट A4 प्रिंट लेआउट, अलग Hindi Only व Bilingual डाउनलोड बटन, और Mobile पर Homepage (Class Notes / Full-Length PYQ Cards) व Subject Quiz/Reasoning की पूर्ण ओवरफ़्लो-फ्री लेआउट फिक्स।',
      '1-Schedule-1-Member Instant Online + 24h Attendance / 48h Group Chat + Manager Timeliness Audit: हर AI शेड्यूल को 1 फिक्स टीम मेंबर से लिंक करने की सुविधा (MCP कनेक्ट होते ही केवल वही 1 मेंबर तुरंत Online), 24 घंटे का <=1 लाइन Attendance बोर्ड, 48 घंटे का Group AI Chat, और समय पर न चलने वाले शेड्यूल के लिए Supervisor Manager @mention ऑडिट।',
      'Ultra-Strict Pre-Work AI Checklist + Mix English-Word Rule + Real Last Updated व 30% छोटा Live Banner: हर AI मॉडल के लिए काम से पहले Checklist अनिवार्य, English शब्दों (IIT Delhi, CNS, Latest Updates, Sarkari Result) को English स्क्रिप्ट में लिखने का नियम, हर Jobs व CA/Chapter कार्ड पर असली Last Updated समय और 30% कॉम्पैक्ट Public Live Banner।'
    ],
    highlightsEn: [
      'Mobile CBT Edge-Arrow Question Palette & Last-Question Save Fix: Added translucent right-edge arrow (<) and right-edge touch-and-hold drawer on Mobile CBT so users jump straight to any question (e.g. Q50) with auto-close, plus clear green confirmation & Submit Test highlight when saving the final question.',
      '3-Level NCERT Photo Card Hierarchy & 3-Tab Mock Test Hub: Pre-seeded NCERT Chapter Photo Cards across all 7 core subjects drilling into Topic Photo Cards and NCERT Book Detail / One-Liners / Important / Quiz / Class Notes (Teacher Cards + Verbatim PDF Solutions + Cross-Linked Mocks), alongside Full-Length Exam Folders, Short Mocks, and Chapter-Wise tabs.',
      'Compact Book-Grade A4 Print/Download (Hindi Only & Bilingual) + Mobile Layout Fixes: Upgraded A4 print stylesheet to compact 10pt book density with separate Hindi Only and Bilingual download/print actions, and eliminated mobile overflow on Homepage PYQ/Class Notes cards and Subject Quiz/Reasoning views.',
      '1-Schedule-1-Member Instant Online + 24h Attendance / 48h Group Chat + Manager Timeliness Audit: Added per-schedule 1-to-1 Team Member & Expected IST Time bindings with instant Online presence on MCP connect/call, rolling 24-hour <=1-line Attendance, rolling 48-hour Group AI Chat, and automated Company-Manager late/missed schedule auditing.',
      'Mandatory Pre-Work AI Checklist + Portal-Wide Mix English-Word Rule + Real Last Updated & 30% Slimmer Live Banner: Embedded strict pre-work checklist & verbatim PDF solution mandates across all MCP touchpoints, standardized English technical terms & Jobs card headers in English script, added real Last Updated timestamps on outer cards, and reduced Public Live Banner size by 30%.'
    ]
  },
  {
    version: '2.4.0',
    date: '2026-11-27',
    titleHi: 'v2.4.0 मास्टर अपग्रेड: ऑफ़लाइन LaTeX Maths व Figure-Based Reasoning, Instant Quiz + Attempted Mock Analysis, 7वाँ Owner Supervisor MCP Scope, Group AI Models व Attendance, Multi-Team Assignment, Live Team Banner और Fixed 4-Week / 20–22 Cap + A4 Print CA',
    titleEn: 'v2.4.0 Master Upgrade: Offline LaTeX Maths & Reasoning Figures, Instant Quiz Mode + Attempted Mock Analysis, 7th Owner Supervisor MCP Scope, Group AI Models & Attendance Board, Multi-Team Assignment, Item-Specific Live Team Banner & Fixed 4-Week / 20–22 Cap + A4 Print CA',
    highlightsHi: [
      'टीम ओनर नया पोर्ट्रेट + ऑफ़लाइन LaTeX Maths व Figure-Based Reasoning इंजन: डैशबोर्ड Team Strip और Meet Our Team पेज पर Founder & Owner (Pravej Ahmad) का नया क्रॉप्ड पोर्ट्रेट फोटो अपडेट किया गया; Maths के समीकरण व फ़ॉर्मूले अब लोकल ऑफ़लाइन KaTeX से किताब जैसे साफ़ दिखते हैं और Reasoning/DI के लिए सुरक्षित SVG, Image व Table डायग्राम सपोर्ट जुड़ा है।',
      'Instant-Feedback Quiz Mode + एडवांस Mock Analysis व Attempted History: बिना टाइमर वाला Quiz Mode (ऑप्शन चुनते ही तुरंत Green/Red परिणाम + संक्षिप्त स्टेप-बाय-स्टेप LaTeX व्याख्या) और Mock Test पूरा होने के बाद कार्ड पर "दिया जा चुका है" स्टेटस के साथ सीधा "एनालिसिस देखें" व "दोबारा दें" बटन।',
      '7वाँ Owner Supervisor MCP Scope + Group AI Models कमांड रूम व Daily Attendance: डेवलपर पेज पर पिछले 14 AI Activity Summaries (तारीख + सटीक IST टाइम सहित), नया Group AI Models चैट व Green-Checkmark Attendance बोर्ड जहाँ Owner या Supervisor AI किसी भी मॉडल को @mention कर गलती सुधारवा सकता है, और सभी मॉडल्स के लिए हिंदी देवनागरी में रिपोर्ट देने का सख़्त नियम।',
      'Multi-Team Assignment + रियल-टाइम आइटम-स्पेसिफिक Public Live Banner: अब एक ही AI कनेक्शन (जैसे ChatGPT पर 3 शेड्यूल) में एक से अधिक टीम मेंबर असाइन हो सकते हैं (ऑटो एक्टिव मेंबर पहचान सहित), और पब्लिक लाइव बैनर पर संबंधित टीम मेंबर के नाम के साथ ठीक वही अपडेट लाइव दिखता है जिस पर काम चल रहा है।',
      'Fixed 4-Week Current Affairs (1–7, 8–14, 15–21, 22–End) + Daily 20–22 Cap व A4 Print-Ready HTML: महीने में सख्ती से केवल 4 साप्ताहिक कार्ड (कोई ओवरलैपिंग डुप्लीकेट नहीं), 20 पर वॉर्निंग / 22 पर हार्ड-कैप + Priority Swap टूल, और Ctrl+P पर परफेक्ट A4 PDF प्रिंट लेआउट।'
    ],
    highlightsEn: [
      'Updated Founder & Owner Portrait + Offline KaTeX LaTeX Maths & Figure-Based Reasoning Engine: Replaced the Owner avatar across Dashboard Team Strip and /team with the new portrait; added zero-CDN local KaTeX rendering for crisp mathematical typography plus sanitized inline SVG, verified image, and DI table support for CBT Reasoning & Maths.',
      'Instant-Feedback Quiz Mode + Upgraded Mock Analysis & Attempted History: Added untimed Quiz Mode with instant Green/Red option feedback and step-by-step LaTeX solutions, plus persistent Attempted Mock tracking displaying score badges alongside direct "View Analysis" and "Re-Attempt" actions.',
      '7th Owner Supervisor MCP Scope + Group AI Models Command Room & Attendance Board: Expanded Developer Page activity summaries to 14 entries with exact IST date+time, added the shared Group AI Models @mention chat & green-checkmark Daily Schedule Attendance board, added `/api/mcp/owner-supervisor`, and enforced Hindi Devanagari self-reporting rules.',
      'Multi-Team Assignment + Real-Time Item-Specific Public Live Banner: Enabled assigning multiple NextGenEra Team members per AI API key with smart tool/section active-member auto-detection, streaming exact live item updates with public Team Member attribution (zero raw AI model leak).',
      'Fixed 4-Week Current Affairs (1–7, 8–14, 15–21, 22–End) + Daily 20–22 Cap & A4 Print-Ready HTML: Enforced strictly 4 canonical weekly blocks per month, server-side daily 20-warning / 22-hard-cap with priority replacement, fact-check guardrails, and @page A4 print-ready offline HTML exports.'
    ]
  },
  {
    version: '2.3.0',
    date: '2026-11-26',
    titleHi: 'v2.3.0 मास्टर अपग्रेड: सरल Hindi-English Mix डिफ़ॉल्ट, Google-स्टाइल इंटरनल सर्च, Anti-Repeat "ये भी पढ़ें", NextGenEra Team (30-मिनट लाइव Online/Offline), Developer Custom Instructions व Pan-India Board Checklist + Anti-Fake-PDF गार्ड',
    titleEn: 'v2.3.0 Master Upgrade: Hinglish-Devanagari Mix Default, Google-Style Internal Search, Anti-Repeat Related Engine, Live 30m NextGenEra Team, Per-Key Custom Instructions & Pan-India Board Checklist + Anti-Fake-PDF Guard',
    highlightsHi: [
      'सरल Hindi-English Mix डिफ़ॉल्ट भाषा + अल्ट्रा-डिटेल्ड जॉब आर्टिकल्स: अब पोर्टल पर सरल हिंदी देवनागरी + ज़रूरी English मिक्स डिफ़ॉल्ट है (Mix / हिंदी / EN तीनों टॉगल उपलब्ध), हर भर्ती पेज पर Official Syllabus का अनिवार्य डायरेक्ट लिंक + Syllabus टैब ऑटो-सिंक और Physical PET/PST व Basic Requirements सेक्शन जुड़े हैं।',
      'Govt Latest Update कार्ड सफ़ाई + Anti-Repeat "ये भी पढ़ें" इंजन: Latest Update कार्ड से Last Date Soon की भीड़ हटाई गई, और पूरे पोर्टल (Jobs, Exam Prep, Videos, Dashboard) में सेशन-अवेयर नॉन-रिपीटिंग "ये भी पढ़ें / इसे भी देखें" रोटेशन इंजन जोड़ा गया है।',
      'Google-स्टाइल इंटरनल सर्च पेज (/search) + डायनामिक रोटेटिंग डैशबोर्ड: केवल आपके पोर्टल के अंदर की भर्तियाँ, सिलेबस, मॉक टेस्ट, करेंट अफेयर्स और क्लास नोट्स खोजने वाला फुल-पेज सर्च रिज़ल्ट, तथा हर विज़िट पर ताज़ा व ट्रेंडिंग अपडेट्स दिखाने वाला डैशबोर्ड।',
      'NextGenEra Team (Dashboard Strip + /team पेज) व Developer Page अपग्रेड्स: सभी 11 टीम सदस्यों की क्रॉप्ड पोर्ट्रेट फोटो व 30-मिनट रियल MCP Online/Offline स्टेटस; Developer पेज पर IST डेली कॉल्स ऑटो-रीसेट (0), Date+Time Last Active, Team Assignment और अनिवार्य फर्स्ट-रीड Per-Key Custom Instructions एडिटर।',
      'Pan-India Official Board Checklist, Smart Sub-Tab MCP Tools, Backend Anti-Fake-PDF/404 गार्ड व Videos Coming Soon: सभी 28 राज्यों + 8 UTs (बिहार BPSC/AEDO सहित) व प्रतिष्ठित प्राइवेट कंपनियों की मास्टर सूची, नकली होमपेज-PDF लिंक ब्लॉकर, और Videos सेक्शन में साफ़ Coming Soon कार्ड्स।'
    ],
    highlightsEn: [
      'Friendly Hindi-English Mix Default + Ultra-Detailed Job Articles: Set Hinglish-Devanagari Mix as default alongside Pure Hindi & English toggles; added Mandatory Official Syllabus row in Direct Links with automatic Syllabus tab sync plus Physical PET/PST & Basic Requirements sections.',
      'Clean Govt Latest Update Card + Portal-Wide Anti-Repeat "ये भी पढ़ें" Engine: Excluded deadline-closing clutter from Govt Latest Update so Last Date Soon stays in its dedicated card, and launched a session-aware non-repeating related-reading engine across Jobs, Exam Prep, Videos & Dashboard.',
      'Google-Style Internal Portal Search (/search) + Dynamic Rotating Dashboard: Added full-page Google-style internal-only search results with breadcrumb paths, highlighted snippets, category tabs & pagination, plus rotating/trending multi-section Dashboard showcase.',
      'NextGenEra Team (Dashboard Strip + /team) & Developer Console Upgrades: Cropped portraits for all 11 team members with live 30-minute MCP Online/Offline presence; added IST midnight auto-resetting Daily Calls, Date+Time Last Active, Team Member Assignment, and mandatory-first-read Per-Key Custom Instructions.',
      'Pan-India Recruitment Board Checklist, Smart Sub-Tab MCP Tools, Backend Anti-Fake-PDF/404 Guard & Videos Coming Soon: Added zero-Firebase-quota RAM board directory covering Central + 28 States/8 UTs (incl. Bihar BPSC/AEDO) & Private leaders, safe live HTTP link & fake-PDF detector, and clean Coming Soon cards in Videos.'
    ]
  },
  {
    version: '2.2.0',
    date: '2026-11-25',
    titleHi: 'v2.2.0 अपग्रेड: नया Technical Jobs सेक्टर (क्रॉस-मिररिंग), फुल-लेंथ मिक्स PYQ मॉक टेस्ट, CBT लेआउट सुधार + Exit बटन, सभी विषयों में Class Notes और यूनिफ़ाइड MCP स्कोप',
    titleEn: 'v2.2.0 Upgrade: Technical Jobs Sector (Cross-Mirroring), Full-Length Mixed PYQ Mock Tests, CBT Layout Swap + Exit, Class Notes Across All Subjects & Unified MCP Scopes',
    highlightsHi: [
      'नया 4th सेक्टर "Technical Jobs" (क्रम: Govt Jobs → Private Jobs → Technical Jobs → Apprenticeship): सरकारी टेक्निकल भर्तियाँ (RRB ALP, JE, ISRO, DRDO, PSU) Govt Jobs व Technical Jobs दोनों में और प्राइवेट टेक्निकल भर्तियाँ (IT/Software, Core Engineering) Private Jobs व Technical Jobs दोनों में स्वतः दिखती हैं।',
      'फुल-लेंथ मिक्स एग्जाम PYQ मॉक टेस्ट (Railway ALP/Technician, NTPC, SSC CGL व सभी परीक्षाएँ): असली परीक्षा हॉल जैसा सेक्शन टैब्स, आधिकारिक टाइमर, सटीक नेगेटिव मार्किंग (0 / -0.25 / -0.33 / -0.5), 200 प्रश्नों तक बैच-अपेंड सपोर्ट और केवल प्रामाणिक Previous-Year Questions (PYQs) के लिए सख़्त AI नियम व MCP टूल्स।',
      'CBT मॉक टेस्ट लेआउट सुधार व Exit बटन: अब बाएँ प्रश्न पैनल की निचली पंक्ति (Mark for Review & Clear Response के साथ) में < Previous और Save & Next > बटन हैं, दाएँ Question Palette के नीचे हरा Submit Test बटन है, और ऊपर इन-ऐप कन्फर्मेशन के साथ Exit Test बटन जोड़ा गया है।',
      'सभी Exam Prep विषयों (Current Affairs सहित) में नया "Class Notes" टैब (Download के बाद): YouTube/लाइव क्लास के अलग-अलग कार्ड्स जिनमें विस्तृत नोट्स, Q-A वन-लाइनर्स, इंटरैक्टिव प्रैक्टिस क्विज़, 1-क्लिक CBT मॉक टेस्ट लॉन्च और ऑफ़लाइन .HTML डाउनलोड शामिल हैं।',
      'यूनिफ़ाइड MCP स्कोप (All Jobs Unified + All Exam Prep Unified) व विस्तारित टूलसेट + सेल्फ-लर्निंग मेमोरी: डेवलपर पोर्टल में सभी Jobs को एक स्कोप और सभी Exam Prep को एक स्कोप में मिलाया गया, नए टूल्स जोड़े गए, तथा AI को गलती सुधारकर मेमोरी अपडेट करने (बिना किसी व्यक्तिगत डेटा को सेव किए) के सख़्त निर्देश दिए गए।'
    ],
    highlightsEn: [
      'New 4th Jobs Sector "Technical Jobs" (Order: Govt Jobs → Private Jobs → Technical Jobs → Apprenticeship): Automatic cross-sector mirroring shows Govt technical jobs (RRB ALP/JE, ISRO/DRDO, PSU) in BOTH Govt Jobs & Technical Jobs, and Private technical roles in BOTH Private Jobs & Technical Jobs.',
      'Full-Length Mixed Exam PYQ Mock Tests (Railway RRB ALP/Technician, SSC CGL & All Competitive Exams): Authentic exam-hall section tabs, official internet-verified durations & negative marking (0 / -0.25 / -0.33 / -0.5), up to 200-question batch append support, and strict zero-excuse PYQ-only MCP tools.',
      'CBT Mock Test Footer Layout Swap & Exit Button: Moved < Previous and Save & Next > to the bottom-right of the question pane (same row as Mark for Review & Clear Response), placed the green Submit Test CTA at the bottom of the right Question Palette, and added an Exit Test button with an in-app confirmation modal.',
      'New "Class Notes" Tab Across ALL Exam Prep Subjects (including Current Affairs, right after Download): Individual YouTube/live class cards featuring structured bilingual notes, Q-A one-liners, interactive practice quiz, instant CBT Mock Test launch, and 1-click offline .HTML download.',
      'Unified MCP Scopes (All Jobs Unified + All Exam Prep Unified) + Expanded Toolsets & Self-Learning Memory: Merged fragmented Jobs/Exam Prep scopes into clean unified scopes, added dedicated Technical Jobs, Full-Length PYQ Mock Test, and Class Notes MCP tools, and enforced continuous mistake-learning memory with an absolute Zero-Personal-Data Privacy Shield.'
    ]
  },
  {
    version: '2.1.0',
    date: '2026-11-25',
    titleHi: 'v2.1.0 मेजर अपग्रेड: Exam Prep 2-टियर हब (सभी विषय), 3-सेक्टर Jobs (Govt/Private/Apprenticeship), शुद्ध Offline Jobs व Last Date Soon, RRB प्रश्न-उत्तर कम्पाइलेशन, TCS iON फुल-स्क्रीन CBT व 10-स्कोप MCP',
    titleEn: 'v2.1.0 Master Upgrade: 2-Tier Exam Prep Hub (All Subjects), 3-Sector Jobs (Govt/Private/Apprenticeship), Pure-Offline & Last Date Soon, RRB Q-A Compilations, Full-Screen TCS iON CBT & 10-Scope MCP',
    highlightsHi: [
      'Subjects को अपग्रेड कर नया 2-टियर "Exam Prep" हब (/exam-prep): पहले स्तर पर Home, Current Affairs, Physics, Chemistry, Biology, Geography, Polity, History, Economy (+ AI द्वारा जोड़े गए विषय), Quiz, Mock Test और Download — तथा दूसरे स्तर पर करंट अफेयर्स के 13 टैब्स या प्रत्येक विषय के 7 टैब्स (Home, Chapters, One-Liners, Important, Quiz, Mock Test, Download)।',
      '3-सेक्टर Jobs हब (Govt Jobs · Private Jobs · Apprenticeship) + शुद्ध Offline Jobs व Last Date Soon (≤10 दिन): कार्ड्स के नीचे से सभी गिनती/नंबर पूरी तरह हटाए गए, Offline Jobs व Last Date Soon को बाकी सभी कार्ड्स जैसा एकसमान नीला-सियान हेडिंग रंग दिया गया, और Offline Jobs में अब सख्ती से केवल वही फॉर्म दिखते हैं जो सिर्फ़ ऑफ़लाइन भरे जाते हैं (ऑनलाइन+ऑफ़लाइन हाइब्रिड नहीं)।',
      'प्रगतिशील लाइव करंट अफेयर्स कम्पाइलेशन (Weekly से 2 Year) + Railway RRB प्रश्न–उत्तर वन-लाइनर्स: "Read All Briefs" और अलग कम्पाइलेशन पेज अब सीधे RRB शैली के प्रश्न–उत्तर (#1 प्रश्न? — उत्तर) में खुलते हैं, 3M/6M/1Y/1.5Y/2Y में 100-प्रश्न सेट्स (Set 1: 1–100, Set 2: 101–200…) के साथ।',
      'फुल-स्क्रीन Railway RRB / TCS iON CBT मॉक टेस्ट इंजन: सभी स्क्रीन पर 100% फुल-स्क्रीन परीक्षा इंटरफ़ेस, 5-रंग Question Palette (Answered, Not Answered, Marked, Answered & Marked, Not Visited), Save & Next, Mark for Review, 15s पर Red Pulse अलर्ट और रियल-टाइम नेगेटिव मार्किंग स्कोरकार्ड।',
      'डेवलपर पोर्टल व 10 अलग MCP स्कोप + सख़्त AI निर्देश: Govt Jobs, Private Jobs, Apprenticeship, Current Affairs और Exam Subjects (11 नए subject_* टूल्स) के अलग MCP एंडपॉइंट, Custom Label (Reported Model) पहचान, 1–2 लाइन का कॉम्पैक्ट Last AI Activity Summary और सभी सेक्टरों के लिए कॉपी-रेडी प्रॉम्प्ट टेम्प्लेट्स।'
    ],
    highlightsEn: [
      '2-Tier "Exam Prep" Hub (/exam-prep): Tier 1 features Home, Current Affairs, Physics, Chemistry, Biology, Geography, Polity, History, Economy (+ dynamic AI-created subjects), global Quiz, Mock Test, and Download directories; Tier 2 dynamically switches between 13 Current Affairs tabs and 7 Subject tabs (Home, Chapters, One-Liners, Important, Quiz, Mock Test, Download).',
      '3-Sector Jobs Hub (Govt Jobs · Private Jobs · Apprenticeship) + Pure-Offline & Last Date Soon (≤10 Days): Removed all item count numbers from Jobs Hub cards, unified card header styling across Offline Jobs, Last Date Soon, and all sector boxes, and enforced the strict Pure-Offline-Only rule (excluding hybrid online+offline forms).',
      'Progressive Live Current Affairs Compilations (Weekly → 2 Year) + Railway RRB Q-A One-Liners: Upgraded compilation previews, "Read All Briefs", and detail views to direct Railway RRB Question–Answer one-liners with 100-question set chunking (1–100, 101–200…) across long periods.',
      'Full-Screen Railway RRB / TCS iON CBT Mock Test Engine: Distraction-free exam mode with 5-color Question Palette (Answered, Not Answered, Marked, Answered & Marked, Not Visited), Save & Next, Mark for Review, final 15-second urgency timer pulse, and instant negative-marking analytics.',
      '10 Granular MCP Scopes + Strict AI Instructions & Complete Toolset: Separate endpoints for Govt Jobs, Private Jobs, Apprenticeship, Current Affairs, and Exam Subjects (11 subject_* MCP tools), Custom Label (Reported Model) tracking, ultra-compact 1–2 line private AI Activity Summary, and sector-specific strict prompt templates.'
    ]
  },
  {
    version: '2.0.0',
    date: '2026-11-24',
    titleHi: 'v2.0.0 मेजर अपग्रेड: स्थायी पब्लिक क्लाउड डेटा, Dashboard व Subjects नेविगेशन, ऑटो Roll-Up इंजन, Google-स्टाइल सर्च, 20+ कीबोर्ड शॉर्टकट्स, 15-दिन Trash व Sarvam AI CA नियम',
    titleEn: 'v2.0.0 Master Upgrade: Permanent Public Cloud Persistence, Dashboard & Subjects Navigation, Auto Roll-Up Engine, Google-Style Search, 20+ Shortcuts, 15-Day Trash & Sarvam AI CA Rules',
    highlightsHi: [
      'स्थायी पब्लिक क्लाउड डेटा (Cloud SQL PostgreSQL) + 1-क्लिक Cloud Health जाँच: अब AI या Developer द्वारा जोड़ा गया हर कंटेंट स्थायी रूप से सेव रहता है और रातों-रात कभी रीसेट नहीं होता — Owner Portal में 1-क्लिक "Verify Cloud Health" बटन व Anti-Reset Guard शामिल।',
      'Dashboard व Subjects नेविगेशन (/subjects रूट सहित) + हिंदी मोड में भी सभी टैब्स English में: Home को Dashboard और Affairs को Subjects नाम दिया गया है, Dashboard के 6 कार्ड्स पर कोने के नंबर हटाकर Last Updated समय दिखाया गया है, Jobs सब-पेजों से डुप्लीकेट टैब स्ट्रिप हटाई गई है, और हिंदी मोड में भी सभी नेविगेशन टैब्स स्पष्ट English में रहते हैं।',
      'ऑटोमैटिक Server-Side Roll-Up (Daily → Weekly → Monthly → 3M → 6M → 1Y → 1.5Y → 2Y): लगातार क्रम संख्या (#1..#N) के साथ 50/पेज पूर्ण रीडर, बड़े पीरियड्स में 1–50 / 1–100 / 101–200 क्विज़ व टाइमड मॉक टेस्ट सेट, Combined + Month-wise + 100-Item Split + 3-फ़ाइल अलग (केवल CA व अलग Mock Test .HTML) डाउनलोड, PC स्प्लिट लेआउट, 9 November 2026 डेट फ़ॉर्मेट और नीचे 2–3 लाइन का संपूर्ण निचोड़।',
      'पूर्ण Sarvam AI दैनिक शेड्यूल करंट अफेयर्स व मॉक टेस्ट ऑटोमेशन (सभी 15 नियम): नए MCP टूल्स (`ca_get_daily_schedule_context`, `ca_get_sarvam_rules`, `ca_save_daily_memory`), 5–7 दिन की `memory_DD-MM-YYYY.md` डुप्लिकेट रोकथाम, कल की मेमोरी से अलग `mock_test_DD-MM-YYYY.html` (`📌 पूरा रिवीजन` बॉक्स + 5 स्कोर टियर + हल्का `Ai-agent@Rayen` क्रेडिट), 5–6× क्रॉस-वेरिफिकेशन, विदेश/सैन्य अभ्यास 3-फैक्ट व फ़ालतू बैन-लिस्ट नियम, और Owner Portal में कॉपी करने योग्य पूर्ण शेड्यूल प्रॉम्प्ट।',
      'Google-स्टाइल एडवांस्ड सर्च + 20+ डेस्कटॉप कीबोर्ड शॉर्टकट्स (हेडर व फ़ुटर से ? गाइड सहित) + सही Install App गाइड मोडल: मल्टी-वर्ड सर्च के साथ 2–5 लाइव सुझाव, कीबोर्ड से संपूर्ण नेविगेशन व क्विज़ कंट्रोल, और बॉटम फ़ुटर के सभी 6 क्विक बटन 100% फिक्स।',
      'डेवलपर पोर्टल अपग्रेड: 15-दिन का Trash / Recycle Bin (1-क्लिक Exact Restore + ऑटो-पर्ज), हमेशा उपलब्ध प्राइवेट Last AI Activity Summary बॉक्स (केवल डेवलपर पोर्टल में), Verbatim HTML फ़ाइल स्टोरेज और 15–25 डेली CA कैप + ज़ीरो डुप्लीकेट गार्ड।'
    ],
    highlightsEn: [
      'Permanent Public Cloud Persistence (Cloud SQL PostgreSQL) + 1-Click Cloud Health Check: All updates published via connected AI models or Owner Console persist durably across restarts and appear publicly on every device immediately, with an Anti-Reset Safety Guard and 1-Click Verify Cloud Health button in Owner Console.',
      'Dashboard & Subjects Navigation (including /subjects alias) + Always-English Nav Tabs: Renamed Home to Dashboard (replacing corner counts with concise Last Updated timestamps), renamed Affairs to Subjects, removed duplicate secondary tab strips on Jobs sub-pages, and kept all navigation & sub-navigation tabs cleanly in English even in Hindi reading mode.',
      'Automated Server-Side Roll-Up Engine (Daily → Weekly → Monthly → 3M → 6M → 1Y → 1.5Y → 2Y): Continuous sequential numbering (#1..#N) with 50/page full reader, chunked 1–50 / 1–100 / 101–200 Quiz & Timed Mock Test launchers, Combined + Month-wise + 100-Item Split + 3-File Separate (Pure CA Notes & Standalone Mock Test .HTML) downloads, responsive PC split HTML layout with clickable source photos, readable dates (9 November 2026), and bottom 2–3 line digest summary.',
      'Full Sarvam AI Daily Schedule & Current Affairs Agent Automation (Sections 1–15): Added `ca_get_daily_schedule_context`, `ca_get_sarvam_rules`, and `ca_save_daily_memory` MCP tools, persistent `memory_DD-MM-YYYY.md` store for 5–7 day anti-duplication and yesterday-memory Mock Test generation, standalone `mock_test_DD-MM-YYYY.html` generator & scorecard (`📌 पूरा रिवीजन` + 5 Score Tiers + subtle `Ai-agent@Rayen`), 5–6x cross-verification rules, and Autonomous Scheduled CA Prompt in Owner Portal.',
      'Google-Style Live Search + 20+ Desktop Keyboard Shortcuts (Header & Footer ? Guide) + Dedicated Install App Modal: Multi-word ranked search with 2–5 live autocomplete suggestions, full keyboard navigation & Quiz/Mock shortcuts, and fixed bottom quick-action buttons.',
      'Developer Portal Upgrades: 15-Day Trash / Recycle Bin with 1-Click Exact-Location Restore & auto-purge, always-visible private Last AI Activity Summary feed (strictly non-public), Verbatim user HTML download storage, and Daily 15–25 cap with zero-duplicate guard.'
    ]
  },
  {
    version: '1.6.1',
    date: '2026-11-23',
    titleHi: 'स्थायी Zero-Re-Auth MCP / OAuth 2.1 इंजन (25–30 मिनट Cloud Run स्लीप के बाद भी बार-बार Auth नहीं), Non-Rotating Refresh टोकन व Cold-Start Shield',
    titleEn: 'Permanent Zero-Re-Auth MCP / OAuth 2.1 Engine (Survives 25–30 Min Cloud Run Cold Starts), Non-Rotating Perpetual Refresh Tokens & Cold-Start Shield',
    highlightsHi: [
      '25–30 मिनट बाद बार-बार Re-Authorize समस्या का जड़ से समाधान: अब सभी MCP कुंजियाँ (`cp_ai_v2.`, `cp_dev_v2.`), OAuth Access (`oat_v2.`), Refresh (`ort_v2.`), Auth Code (`ac_v2.`) और Owner Session (`own_v2.`) क्रिप्टोग्राफ़िक HMAC-SHA256 स्टेटलेस वेरिफ़िकेशन के साथ बनते हैं — सर्वर के 25 मिनट निष्क्रिय होकर कोल्ड-स्टार्ट होने या दूसरे इंस्टेंस पर जाने पर भी कनेक्शन स्वतः रीहाइड्रेट हो जाता है।',
      'Non-Rotating Perpetual Refresh Token व 50-सेशन बफ़र: बार-बार रिफ्रेश करने पर अब पुराना `refresh_token` कभी अमान्य या Evict नहीं होता (10-सेशन लिमिट बढ़ाकर 50 और डिस्क लिमिट 1000 की गई है) — AI क्लाइंट महीनों तक बिना दोबारा Auth माँगे जुड़ा रहता है।',
      '100% फ्री Cloud Run Cold-Start Shield कार्ड (Owner Console): AI Connectors टैब में लाइव स्टेटस और 1-क्लिक फ़्री `OWNER_SESSION_SECRET` जनरेटर जोड़ा गया है ताकि बिना किसी पेड डेटाबेस के 100% स्थायी कनेक्शन मिले।',
      'OAuth 2.1 हार्डनिंग + Safe Auth Backup: केस-इनसेंसिटिव `Bearer`/`Basic` हेडर पार्सिंग, `/oauth/authorize` में पेस्ट किए गए `Bearer ...` या `?key=...` का ऑटो-क्लीनअप, `/.well-known/openid-configuration/*` रूट, और बैकअप एक्सपोर्ट/इम्पोर्ट में सुरक्षित हैश्ड Auth व Revocation ब्लॉकलिस्ट का सिंक जोड़ा गया है।',
      'अभेद्य Permanent Terminate: किसी भी AI को Terminate करने पर `revokedKeyIds`, `revokedKeyHashes` और `revokedClientIds` तुरंत ब्लॉक हो जाते हैं — स्टेटलेस v2 टोकन भी तुरंत `401` देकर स्थायी रूप से बंद हो जाते हैं।'
    ],
    highlightsEn: [
      'Root-Cause Fix for 25–30 Min Repeat Re-Authorization: Upgraded API keys (`cp_ai_v2.`, `cp_dev_v2.`), OAuth access (`oat_v2.`), refresh (`ort_v2.`), auth codes (`ac_v2.`), and Owner sessions (`own_v2.`) to HMAC-SHA256 stateless verification with automatic cold-start rehydration across Cloud Run scale-to-zero and multi-instance replicas.',
      'Perpetual Non-Rotating Refresh Tokens & 50-Session Cap: Refresh grants now issue a fresh access token while preserving the exact same refresh token forever (raised per-key cap to 50 and persisted cap to 1000 without ever evicting active refresh tokens).',
      '100% Free Cloud Run Cold-Start Shield Card (Owner Console): Added live persistence diagnostics and a 1-click free `OWNER_SESSION_SECRET` generator inside AI Connectors so connections stay unbroken without any paid backend.',
      'OAuth 2.1 Protocol Hardening & Safe Auth Backup: Added RFC-compliant case-insensitive `Bearer`/`Basic` header parsing, forgiving `/oauth/authorize` input normalization, `/.well-known/openid-configuration/*` alias, and zero-plaintext auth snapshot export/import.',
      'Unconditional Permanent Terminate: Terminating any connector immediately blocks its `keyId`, `keyHash`, and all `clientId`s across both stateful and stateless v2 checks.'
    ]
  },
  {
    version: '1.6.0',
    date: '2026-11-23',
    titleHi: 'Gemini MCP फिक्स व 5-टैब अलग MCP कनेक्शन, स्लो टिकर + Play/Pause, Date Full-Details रीडिंग, फुल-स्क्रीन Quiz/Mock व ज़ीरो-डुप्लीकेट फ़ोटो नियम',
    titleEn: 'Gemini MCP Fix & 5-Tab Scoped MCP Endpoints, Slow Ticker with Play/Pause, Full-Detail Date Reader, Full-Screen Quiz/Mock & Zero-Duplicate Photos',
    highlightsHi: [
      'Gemini Custom MCP फिक्स व 5-टैब अलग MCP कनेक्शन: Gemini के सख्त JSON Schema के लिए सभी Array `items` ऑटो-सैनिटाइज़ किए गए हैं और अब Home, Jobs, Current Affairs, Videos व More पाँचों टैब्स के लिए अलग-अलग MCP एंडपॉइंट (/api/mcp/jobs, /api/mcp/current-affairs आदि) जनरेट किए जा सकते हैं ताकि AI टूल चुनने में भ्रमित न हो।',
      '100% अनोखी फ़ोटो (ज़ीरो डुप्लीकेट) व फ़ोटो ओवरले टेक्स्ट: सर्वर अब एक ही फ़ोटो URL को दो पोस्ट में दोहराने पर तुरंत ब्लॉक करता है, केवल ~2% स्पष्ट पेड-एजेंसी वॉटरमार्क छोड़कर हर कार्ड पर संबंधित लेटेस्ट फ़ोटो अनिवार्य करता है, और `imageOverlayText` से फ़ोटो के नीचे क्रिस्प टेक्स्ट ओवरले दिखाता है।',
      'तैयार HTML फ़ाइल हूबहू इम्पोर्ट: यूज़र द्वारा दी गई HTML Current Affairs या Mock Test फ़ाइल का 100% डेटा (बिना कोई प्रश्न या व्याख्या छोड़े, 100 प्रश्नों तक) सीधे पोर्टल फ़ॉर्मेट में पब्लिश होता है।',
      'स्लो Closing Soon टिकर + Play/Pause व Touch-Hold + NextGenEra AI Cyber हीरो एनिमेशन: टिकर की स्पीड एकदम आरामदायक (72s) कर दी गई है, इसे बटन से Play/Pause या उँगली/माउस से दबाकर (Touch & Hold) रोका जा सकता है, और मुख्य ब्रांडिंग टेक्स्ट पर हल्का स्मूथ कलर-फ़्लो जोड़ा गया है।',
      'Date पेज पर "Full Details" व्यू + विषय/तारीख-वार Quiz व Full-Screen Mock Test: किसी भी तारीख के Current Affairs पेज पर एक क्लिक से सभी लेखों की पूरी डिटेल्स एक ही जगह पढ़ी जा सकती हैं, साथ ही उसी तारीख/विषय के Quiz और Full-Screen Timed Mock Test पर सीधा बटन जोड़ा गया है।'
    ],
    highlightsEn: [
      'Gemini Custom MCP Fix & 5-Tab Scoped MCP Endpoints: Sanitized every tool schema array `items` for strict Gemini compatibility and added separate per-tab MCP connectors (`/api/mcp/home`, `/api/mcp/jobs`, `/api/mcp/current-affairs`, `/api/mcp/videos`, `/api/mcp/more`) alongside Full Portal (`/api/mcp`).',
      '100% Unique Topic-Related Photos (Zero Duplicates) + Overlay Text: Server now hard-blocks duplicate `imageUrl` reuse across posts, restricts watermark skips to ~2% blatant paid agencies only, and supports crisp `imageOverlayText` over photo scrims.',
      'Verbatim Ready-Made HTML Import: Ready-made Current Affairs and Mock Test HTML files import 100% of questions, options, explanations, and notes verbatim (up to 100 questions per Mock Test).',
      'Comfortable Slow Closing Soon Ticker + Play/Pause & Touch-Hold + Subtle Hero Flow: Slowed marquee speed to 72s with Play/Pause button and touch/mouse hold-to-pause, plus a lightweight GPU-safe color flow on the NextGenEra AI Cyber hero heading.',
      'Date Digest "Full Details" Reader + Date/Subject Quiz & Full-Screen Exam Mode: Expand all articles on a date page into full details inline with one tap, launch date/subject-filtered instant Quizzes, and enter distraction-free Full-Screen Mode during Quizzes & Timed Mock Tests.'
    ]
  },
  {
    version: '1.5.2',
    date: '2026-11-22',
    titleHi: 'वेबसाइट-व्यापी 100% संबंधित लेटेस्ट फ़ोटो नियम, Level-1 करंट अफेयर्स कार्ड्स पर रियल फ़ोटो व सख़्त MCP ऑडिट',
    titleEn: 'Website-Wide 100% Latest Topic-Related Photo Mandate, Level-1 CA Cover Photos & Zero-Excuse MCP Audit',
    highlightsHi: [
      'Level-1 डेली डेट डाइजेस्ट व पीरियड कम्पाइलेशन (Weekly से 2 Year) कार्ड्स पर रियल फ़ोटो सपोर्ट: अब Level-1 16:9 कार्ड्स पर संबंधित लेटेस्ट फ़ोटो क्रिस्प डेट/बैज ओवरले के साथ दिखती है (और यदि किसी कार्ड में अलग से कवर न दिया हो तो उस दिन/अवधि के प्रमुख लेख की फ़ोटो स्वतः कवर बन जाती है, लोड फ़ेल होने पर ही साफ़ NX कार्ड फ़ॉलबैक)।',
      'MCP के माध्यम से 100% फ़ोटो अनिवार्यता (ज़ीरो कॉपीराइट बहाने): सभी MCP टूल्स (ca_*, job_*, portal_*) से "omit imageUrl / copyright-free" जैसे बहाने बनाने वाले शब्द हटाकर सख़्त 100% नियम लागू किया गया है — अब 20 में से 20 (पूरे 100%) कार्ड्स पर संबंधित लेटेस्ट फ़ोटो लगाना अनिवार्य है।',
      'संतुलित ~3% हैवी-वॉटरमार्क नियम: केवल स्पष्ट पेड-एजेंसी वॉटरमार्क (Shutterstock, Getty, Alamy, iStock आदि — ~3% केस) होने पर उस विशेष स्रोत को छोड़कर किसी अन्य साफ़ स्रोत (PIB, DD News, Ministry/Official पोर्टल, ISRO, RBI, Wikimedia, न्यूज़ थंबनेल) से फ़ोटो लाना अनिवार्य है — बिना फ़ोटो लगाए आगे नहीं बढ़ सकते।',
      'ऑटोमैटिक photoCompletionAudit: हर सिंगल व बल्क पब्लिश रिस्पॉन्स में अब photoCompletionAudit (totalItems, withPhoto, missingPhotoCount, missingSlugs, actionRequired) शामिल है, और ca_update_post_fields व job_update_fields में भी डायरेक्ट imageUrl पैच सपोर्ट जोड़ा गया है।'
    ],
    highlightsEn: [
      'Real Related Cover Photos on Level-1 Daily Date Digests & Period Compilations (Weekly → 2 Year): Level-1 16:9 cards now display real latest topic photos with crisp readable date/badge scrims, automatically inheriting that date/period’s lead article photo if no explicit digest cover is set (with clean NX banner fallback only if absent or unreachable).',
      'Website-Wide 100% Photo Completion Mandate (Zero Copyright Excuses): Removed refusal-triggering "copyright-free / omit imageUrl" wording across all MCP initialize instructions and tool schemas so AI models attach latest topic-related photos on 100% of cards (e.g., 20/20, never stopping at 13–14/20).',
      'Balanced ~3% Heavy-Watermark Rule (Skip Source, Never Skip Photo): Blocks only blatant paid-agency watermarked previews (Shutterstock, Getty, Alamy, iStock, Dreamstime, 123RF) while instructing AI to immediately source an alternate clean photo from PIB, Ministry/Official sites, ISRO, RBI, Wikimedia Commons, or clean editorial news.',
      'Automatic photoCompletionAudit & Direct Patch Support: All CA and Jobs single/bulk publish MCP responses now return photoCompletionAudit with missingSlugs & actionRequired, and both ca_update_post_fields and job_update_fields accept imageUrl/imageAlt patches.'
    ]
  },
  {
    version: '1.5.1',
    date: '2026-11-22',
    titleHi: 'स्थायी AI MCP / OAuth 2.1 कनेक्शन (ज़ीरो बार-बार Auth), कॉपी करने योग्य 6. Bearer Token और अभेद्य स्थायी टर्मिनेशन',
    titleEn: 'Persistent AI MCP / OAuth 2.1 Sessions (No Repeat Re-Auth), Reusable 6. Bearer Token Vault & Strict Permanent Termination',
    highlightsHi: [
      'बार-बार Re-Auth समस्या का स्थायी समाधान: OAuth Access व Refresh टोकन अब केवल हैश रूप में डिस्क पर सुरक्षित रहते हैं और 365 दिनों तक (या Owner द्वारा Revoke करने तक) सक्रिय रहते हैं — सर्वर रीस्टार्ट या कोल्ड स्टार्ट पर भी AI कनेक्शन नहीं टूटता।',
      'Developer Console में हमेशा उपलब्ध "6. Bearer Token": हर सक्रिय और कनेक्टेड AI कार्ड के भीतर मास्क किया गया 6. Bearer Token (Show/Hide + 1-क्लिक Copy) सुरक्षित रूप से उपलब्ध है, ताकि कभी किसी AI क्लाइंट को फिर से Auth की ज़रूरत पड़े तो तुरंत कॉपी किया जा सके।',
      'अभेद्य स्थायी टर्मिनेशन (Permanent Terminate): NextGenEra AI Cyber से किसी AI को Terminate करते ही उसका 6. Bearer Token, सभी OAuth Access/Refresh टोकन, डायनामिक क्लाइंट ID और लाइव SSE स्ट्रीम तुरंत नष्ट व स्थायी रूप से ब्लैकलिस्ट हो जाते हैं — पुराना AI दोबारा कनेक्ट नहीं कर सकता।',
      '2× तेज़ MCP रिस्पॉन्स व पूर्ण RFC 9728 डिस्कवरी: हर MCP कॉल पर अनावश्यक डिस्क राइट को थ्रॉटल किया गया है और /api/mcp व /mcp दोनों के लिए पाथ-सफ़िक्स्ड OAuth डिस्कवरी रूट जोड़े गए हैं।'
    ],
    highlightsEn: [
      'Zero Repeat Re-Auth Churn: Hashed OAuth access and refresh sessions now persist across server restarts and cold starts with a 365-day persistent lifetime (capped by key expiry) and 15-minute zero-race refresh handling until explicitly revoked.',
      'Reusable "6. Bearer Token" in Developer Console: Every active and connected AI card now displays a masked 6. Bearer Token bar with Owner-authenticated Show/Hide and 1-Click Copy (plus 1-click vault upgrade for legacy keys).',
      'Unconditional Permanent Termination: Terminating any AI connector immediately destroys its encrypted 6. Bearer Token, purges all active/persisted OAuth sessions & dynamic clients, closes live SSE streams, and permanently blacklists its hashes across restarts.',
      '2x Faster MCP Throughput & RFC 9728 Discovery Parity: Throttled routine call-counter disk flushes and added path-suffixed /.well-known OAuth discovery aliases for /api/mcp and /mcp.'
    ]
  },
  {
    version: '1.5.0',
    date: '2026-11-22',
    titleHi: 'नया Current Affairs 2-कॉलम एडिटोरियल हब, 3-लेवल डेली ड्रिल-डाउन, टाइमड मॉक टेस्ट, ऑफ़लाइन HTML डाउनलोड व Jobs के 4 सटीक सुधार',
    titleEn: 'New Current Affairs 2-Column Editorial Hub, 3-Level Daily Drill-Down, Timed Mock Tests, Offline HTML Digests & 4 Jobs Refinements',
    highlightsHi: [
      'क्लीन टॉप नेविगेशन बार: मुख्य हेडर से Admit Cards और Results हटाकर केवल Home, Jobs, Current Affairs, Videos और Modules रखे गए हैं (सभी पुराने डायरेक्ट लिंक 100% सक्रिय हैं)।',
      'Current Affairs 13-टैब सब-नेव व 2-कॉलम एडिटोरियल हब: बाईं ओर सर्च + Home, Daily, Weekly, Monthly, 3 Months, 6 Months, 1 Year, 1.5 Year, 2 Year, Important CA, Quiz, Mock Test और Download टैब्स; स्टिकी राइट साइडबार में Quick HTML Downloads, Quiz/Mock, Topics, Recent CA और Latest Jobs।',
      '3-लेवल Daily Current Affairs ड्रिल-डाउन: Level 1 पर 16:9 लैंडस्केप प्री-बिल्ट टेम्पलेट डेट कार्ड्स (नवीनतम 20 दिन + View All पेजिनेटेड आर्काइव), Level 2 पर उस तारीख के सभी 20–25+ आर्टिकल्स वेरिफाइड लेटेस्ट फ़ोटो के साथ, और Level 3 पर Static GK, Prelims/Mains एंगल व Practice MCQs सहित पूर्ण विश्लेषण।',
      'Instant Timed Mock Test व Offline HTML Download: बिना लॉगिन के नेगेटिव मार्किंग टॉगल (Off / -0.25 / -0.33) वाला टाइमड मॉक टेस्ट + स्कोरकार्ड, और एक क्लिक में ऑफ़लाइन खुलने वाली .html नोट्स + MCQ + Answer Key शीट।',
      'Jobs पेज के 4 सटीक सुधार: 11 बॉक्स के नीचे से Static "Verified" काउंट हटाकर लाइव बॉक्स-स्पेसिफिक AI अपडेट स्टेटस, विज़िटेड लिंक डिमिंग, Job Detail TOC में Nested Sub-Headings (Age Limit, Qualification, Post-wise Salary/Vacancy), और MCP में सख़्त गहराई व Exact-Match Latest Photo नियम।'
    ],
    highlightsEn: [
      'Clean Primary Top Navbar: Removed Admit Cards and Results from the top bar leaving Home, Jobs, Current Affairs, Videos, and Modules while keeping all existing direct links working.',
      'Current Affairs 13-Tab Sub-Nav & 2-Column Editorial Hub: Left Search + Home, Daily, Weekly, Monthly, 3 Months, 6 Months, 1 Year, 1.5 Year, 2 Year, Important CA, Quiz, Mock Test, and Download tabs with Sticky Right Sidebar (HTML Downloads, Quiz/Mock, Topics, Recent CA, Latest Jobs).',
      '3-Level Daily Drill-Down: Level 1 16:9 landscape pre-built template Date Digest cards (last 20 days + View All paginated archive), Level 2 Single-Date full article view with verified latest event photos, and Level 3 deep analysis with Static GK, Exam Angle & Practice MCQs.',
      'Instant Timed Mock Tests & Offline HTML Digests: Zero-login timed Mock Tests with Negative Marking toggle (Off / -0.25 / -0.33), Question Palette & Scorecard, plus 1-click standalone .html study sheets containing Notes + Practice MCQs + Answer Key.',
      '4 Targeted Jobs Portal Refinements: Replaced static Verified counts with live per-box AI activity hints, added Visited dimmed link states on Jobs Hub, upgraded Job Detail TOC to Hierarchical Nested Sub-Headings, and enforced strict MCP content depth & exact-match latest photo verification.'
    ]
  },
  {
    version: '1.4.1',
    date: '2026-11-22',
    titleHi: 'Latest Update लाइव एग्रीगेटर, 11–15 कार्ड डेंसिटी, पूर्ण NextGenEra AI Cyber हेडर लॉकअप, एकीकृत फ़ुटर व ऑथर फ़ोटो',
    titleEn: 'Latest Update Live Aggregator, 11–15 Card Density, Full NextGenEra AI Cyber Brand Lockup, Unified Footer & Author Photo',
    highlightsHi: [
      'हेडर में पूर्ण लोगो लॉकअप: NX आइकन के साथ पूरा "NextGenEra AI Cyber", चमकती हुई श्यान-ब्लू पतली लाइन और नीचे "A Next-Generation AI-Powered Digital Service Center" टैगलाइन — PC और मोबाइल दोनों के लिए परफेक्ट स्केलिंग।',
      '"Latest Update" लाइव एग्रीगेटर बॉक्स + स्लो-मोशन एनिमेटेड टैग्स: Latest Jobs का नाम बदलकर "Latest Update" किया गया है, जिसमें Latest Blog को छोड़कर सभी 10 श्रेणियों (आगामी भर्ती, सरकारी रिज़ल्ट, एडमिट कार्ड, उत्तर कुंजी, सिलेबस, योजना, छात्रवृत्ति, प्रमाण-पत्र आदि) के ताज़ा अपडेट्स सबसे पहले दिखते हैं और हर एंट्री के साथ हल्के स्लो-मोशन एनिमेशन वाले टैग (NEW, Upcoming Recruitment, Result, Admit Card, Answer Key आदि) लगते हैं।',
      'सभी 11 जॉब्स हब कार्ड्स में डिफ़ॉल्ट 11 से 15 प्रविष्टियाँ: हर बॉक्स में कंटेंट के अनुसार स्वाभाविक रूप से 11–15 सत्यापित ताज़ा एंट्रीज़ दिखती हैं (अधिकतम 15, बाकी View more → पर)।',
      'एकीकृत सीमलेस फ़ुटर: दो अलग-अलग फ़ुटर मिलाकर एक ही स्मूद फ़ुटर बनाया गया है जो लाइट व डार्क मोड दोनों में एक समान जुड़ता है, और सबसे नीचे वर्ज़न बटन से डेवलपर/ओनर पैनल एक्सेस सुरक्षित है।',
      'विस्तृत जॉब डिटेल पेज, स्मार्ट हिंदी मोड व ऑथर फ़ोटो: विस्तृत Table of Contents, पूर्ण Important Official Direct Links टेबल, हिंदी मोड में अनिवार्य अंग्रेज़ी हेडिंग/जॉब नाम के साथ आसान हिंदी विवरण, और "About Pravej Ahmad" बॉक्स में हल्का व क्रिस्प असली ऑथर फ़ोटो (14 KB ऑफ़लाइन कैश्ड)।',
      'सख़्त MCP AI निर्देश: AI मॉडल्स के लिए 11–15 बॉक्स अरेंजमेंट, लाइव टैग (badgeTag), विस्तृत डायरेक्ट लिंक (directLinks) और हल्के (<150 KB) हाई-क्वालिटी फ़ोटो का नियम लागू।'
    ],
    highlightsEn: [
      'Full Brand Header Lockup: NX emblem paired with "NextGenEra AI Cyber" (cyan-to-blue glowing AI), luminous cyan accent bar, and "A Next-Generation AI-Powered Digital Service Center" tagline across PC and Mobile.',
      '"Latest Update" Unified Live Aggregator + Slow-Motion Animated Tags: Renamed Latest Jobs to Latest Update, aggregating fresh updates from all 10 non-blog categories with subtle slow-motion shimmer tags (NEW, Upcoming Recruitment, Result, Admit Card, Answer Key, etc.).',
      '11–15 Default Listings Per Hub Card: Every hub category displays 11 to 15 verified live listings organically (capped at 15 on the Hub, full pagination via View more →).',
      'Single Seamless Unified Footer: Merged dual Jobs & Global footers into one cohesive Light/Dark responsive footer preserving all Quick Tools, configurable social links, legal modals, and the developer-panel version trigger.',
      'Deep Job Detail TOC, Detailed Direct Links, Smart Hindi Mode & Author Photo: Comprehensive multi-section TOC, expanded Official Direct Links table, Smart Hindi mode (English headings/job titles + easy Hindi explanations), and optimized 14 KB real author avatar exclusively inside About Pravej Ahmad.',
      'Strict MCP AI Instructions: Added badgeTag & directLinks support plus mandatory 11–15 box maintenance and lightweight (<150 KB) high-clarity photo guidelines.'
    ]
  },
  {
    version: '1.4.0',
    date: '2026-11-22',
    titleHi: 'NX ब्रांड आइकन व श्यान-ब्लू थीम, आगामी भर्तियाँ व लेटेस्ट ब्लॉग, एडिटोरियल फ़ीड और इंटरैक्टिव Table of Contents',
    titleEn: 'NX Brand Icon & Cyan-Blue Theme, Upcoming Recruitment & Latest Blog, Editorial Feeds & Interactive TOC',
    highlightsHi: [
      'नया ब्रांड कलर (~60%) और ग्लोबल NX लोगो आइकन: आपके लोगो के "X" अक्षर से सटीक श्यान-ब्लू (#007DA8 / #01E8FC) थीम पूरे ऐप, PWA (192px, 512px, Maskable, Apple Touch), फ़ेविकॉन, OpenGraph शेयर कार्ड और MCP कनेक्टर मेटाडेटा में लागू।',
      'रेज़र-शार्प जॉब्स सब-नेविगेशन बार: बाईं ओर कार्यशील सर्च आइकन + 12 क्रिस्प टैब्स (Home, Latest Jobs, Upcoming Recruitment, Sarkari Result, Sarkari Yojana, Admit Card, Answer Key, Syllabus, Admission, Scholarship, Certificate, Latest Blog) — मोबाइल पर स्मूथ हॉरिज़ॉन्टल स्वाइप और शून्य धुंधलापन।',
      'दो नई समर्पित श्रेणियाँ: "Upcoming Recruitment" (आगामी भर्तियाँ — संभावित सूचनाओं के लिए Upcoming टैग सहित) और "Latest Blog" (कट-ऑफ़, दस्तावेज़ व ऑनलाइन प्रक्रिया गाइड्स)।',
      'एडिटोरियल कैटेगरी फ़ीड व Recent Posts: किसी भी टैब पर क्लिक करने पर विभाग-संबंधित थंबनेल फ़ोटो, बोल्ड शीर्षक, "DD/MM/YYYY by Pravej Ahmad", 2-लाइन सारांश, Load More बटन और PC पर दाएँ स्टिकी / मोबाइल पर नीचे Recent Posts बॉक्स।',
      'लॉन्ग-फ़ॉर्म डिटेल पेज व इंटरैक्टिव कोलैप्सिबल Table of Contents (TOC): क्लिक करने पर सीधे उस सेक्शन पर स्मूथ स्क्रॉल, देखे गए आइटम का हल्का डिम इफ़ेक्ट (दोबारा अनंत बार क्लिकेबल), कोलैप्स/एक्सपैंड टॉगल, Highlights/Salary/Documents/FAQs टेबल्स, About Pravej Ahmad बायो बॉक्स और समान डार्क कम्युनिटी फ़ुटर (Owner Panel से कॉन्फ़िगरेबल सोशल लिंक्स सहित)।',
      'सख़्त MCP AI पब्लिशिंग कॉन्ट्रैक्ट: AI मॉडल्स के लिए अनिवार्य इमेज नियम + स्मार्ट विभागीय SVG बैनर फ़ॉलबैक, आधिकारिक बनाम आगामी भर्ती रूटिंग और यूनिफ़ाइड सिंगल-एंट्री डुअल-डिस्प्ले।'
    ],
    highlightsEn: [
      'NX Brand Identity & Cyan-Blue Theme (~60%): Exact cyan-blue palette sampled from the "X" in the NX emblem applied across headers, section bars, active states, PWA icons (192px, 512px, Maskable, Apple Touch), favicon.ico, OpenGraph cards, and MCP server metadata.',
      'Razor-Sharp Jobs Sub-Navigation Bar: Left Search icon + 12 ultra-crisp tabs (Home, Latest Jobs, Upcoming Recruitment, Sarkari Result, Sarkari Yojana, Admit Card, Answer Key, Syllabus, Admission, Scholarship, Certificate, Latest Blog) with smooth mobile horizontal swipe.',
      'Two New Dedicated Categories: Upcoming Recruitment (for expected/pre-release notices with Upcoming tag) and Latest Blog (for guides, cut-offs, and scheme explainers).',
      'Editorial Category Feeds & Recent Posts: Department thumbnail photo, bold headline, "DD/MM/YYYY by Pravej Ahmad" attribution, 2-line excerpt, Load More pagination, and Sticky Right (PC) / Bottom (Mobile) Recent Posts.',
      'Rich Long-Form Detail Page + Interactive Collapsible TOC: Click-to-smooth-scroll with header offset, subtle dimmed state for visited TOC items (infinitely re-clickable), collapse/expand header toggle, Highlights/Salary/Documents/FAQs, About Pravej Ahmad author bio box, and unified dark community footer with Owner-configurable social links.',
      'Strict MCP AI Publishing Contract: Mandatory image guidance with instant copyright-free department SVG banner fallback, official vs. upcoming recruitment routing, and unified single-entry multi-view rendering.'
    ]
  },
  {
    version: '1.3.0',
    date: '2026-11-22',
    titleHi: 'नया 9-बॉक्स क्लासिक जॉब्स हब (PC 3×3 व मोबाइल स्टैक्ड) + स्लाइड-डाउन सब-नेव टैब्स',
    titleEn: 'New 9-Box Classic Sarkari Jobs Hub (PC 3×3 & Mobile Stacked) + Slide-Down Sub-Nav Tabs',
    highlightsHi: [
      'जॉब्स स्लाइड-डाउन सब-नेविगेशन बार: Jobs पर क्लिक करते ही हेडर के नीचे स्मूथ स्लाइड-डाउन टैब बार खुलता है — All Hub, Latest Jobs, Sarkari Result, Admit Card, Answer Key, Syllabus, College & Admission, Sarkari Yojana, Scholarship और Certificate (100% वर्किंग फ़िल्टर टैब्स)।',
      'क्लासिक 9-बॉक्स लेआउट (PC 3×3 ग्रिड व मोबाइल 1-कॉलम स्टैक्ड): हर बॉक्स में गहरा मैरून हेडर, साफ़ बॉर्डर, क्लिकेबल द्विभाषी शीर्षक और नीचे "View more →" बटन जो सीधे उस कैटेगरी की पूरी फ़िल्टर्ड सूची खोलता है।',
      'सभी 9 श्रेणियों में सत्यापित नवीनतम 2026–2027 डेटा: SSC, RRB, UPSC, IBPS, SBI, NTA (JEE Main 2027, CUET UG/PG, AISSEE 2027), NSP छात्रवृत्ति, PM YASASVI, DigiLocker व NPCI Aadhaar DBT प्रमाण-पत्र सेवाओं की आधिकारिक लिंक सहित संपूर्ण जानकारी।',
      'जॉब्स हब बॉटम डायरेक्टरी सेक्शन: NEXGEN ERA AI CYBER के अपने रियल वर्किंग क्विक-लिंक्स (बुकमार्क्स, ऑफ़लाइन ऐप इंस्टॉल, RSS, Sitemap, सभी 9 श्रेणियाँ) के साथ डार्क एडिटोरियल बॉटम स्ट्रिप।',
      'ऑफ़लाइन PWA व MCP सिंक: नया अल्ट्रा-फ़ास्ट कैश्ड /api/public/jobs-hub एंडपॉइंट, Service Worker v1.3.0 ऑफ़लाइन कैशिंग और सभी 9 श्रेणियों के लिए MCP टूल्स सपोर्ट।'
    ],
    highlightsEn: [
      'Jobs Slide-Down Sub-Navigation Bar: Clicking Jobs opens a smooth slide-down category bar right below the header with working tabs for All Hub, Latest Jobs, Sarkari Result, Admit Card, Answer Key, Syllabus, College & Admission, Sarkari Yojana, Scholarship, and Certificate.',
      'Classic 9-Box Sarkari Grid (3×3 on Desktop & Android Desktop Mode, 1-Column Stacked on Mobile): Deep crimson headers, crisp bordered cards, hairline item dividers, bilingual titles, and working "View more →" drill-downs.',
      'Verified Latest 2026–2027 Listings Across All 9 Boxes: Concise, authentic entries with official links from SSC, RRB, UPSC, IBPS, SBI, NTA (JEE Main 2027, CUET, AISSEE), NSP Scholarships, PM YASASVI, DigiLocker, and Aadhaar DBT services.',
      'NEXGEN ERA AI CYBER Bottom Directory Strip: Clean dark-themed quick-action and 4-column category directory tailored 100% to our portal with zero broken links.',
      'Offline PWA & MCP Parity: Ultra-fast cached /api/public/jobs-hub endpoint, Service Worker v1.3.0 sync, and full 9-category support across Jobs MCP tools.'
    ]
  },
  {
    version: '1.2.0',
    date: '2026-11-22',
    titleHi: '108 विशेषज्ञ MCP टूल्स, कस्टम पब्लिक लाइव ओवरले बैनर, स्थायी टर्मिनेशन व प्रीमियम फ़िल्टर बार',
    titleEn: '108 Specialized MCP Tools, Custom Public Live Overlay Banners, Permanent Termination & Pro Filter Bar',
    highlightsHi: [
      'कैनोनिकल डोमेन (https://nexgenera.ai.studio) + डुअल एंडपॉइंट (/api/mcp व /mcp): OAuth 2.1 Discovery, PKCE और 6-ऑप्शन AI कनेक्टर जनरेटर अब सीधे लाइव पब्लिश्ड डोमेन के साथ 100% तैयार।',
      'कनेक्टेड-ओनली AI सूची व स्थायी टर्मिनेशन (Permanent Termination): डेवलपर पेज की "Connected AI Models" सूची में केवल वास्तव में कनेक्ट हुए AI ही दिखते हैं। Terminate करने पर सभी OAuth टोकन, रिफ्रेश टोकन, SSE कनेक्शन और कुंजी स्थायी रूप से ब्लॉक हो जाते हैं ताकि पुराना AI कभी दोबारा कनेक्ट न कर सके।',
      'नया स्लिम रंगीन एनिमेटेड ओवरले बैनर (7 सेकंड ऑटो-हाइड): डेवलपर और पब्लिक दोनों पेजों पर टेक्स्ट के ऊपर तैरता हुआ 30% स्लिम, स्लो-मोशन रंगीन एनिमेटेड बैनर — पब्लिक पेज पर कोई AI मॉडल नाम नहीं दिखता (ज़ीरो कॉपीराइट जोखिम), बल्कि Owner द्वारा कस्टमाइज़ किया गया टेक्स्ट ("Updating...", "Updated 2 hours ago" आदि) दिखता है।',
      '108 शून्य-फ़्लफ़ मॉड्यूलर MCP टूल्स: करंट अफेयर्स (25 टूल्स), जॉब्स/एडमिट कार्ड/रिज़ल्ट (25 टूल्स), एक्सप्लेनर वीडियो (20 टूल्स), डायनामिक मॉड्यूल्स (20 टूल्स) और पोर्टल सिस्टम + लेगेसी 12 टूल्स (18 टूल्स) — 100% स्कीमा-टू-हैंडलर पैरिटी।',
      'नया सबसे पहले (Newest-First) डिफ़ॉल्ट क्रम व प्रोफ़ेशनल फ़िल्टर बार: हर पेज पर AI द्वारा जोड़ा गया नया कंटेंट सबसे ऊपर #1 पर दिखता है, और PC व मोबाइल दोनों के लिए कस्टम ड्रॉपडाउन, एक्टिव चिप्स, लाइव काउंट व मोबाइल बॉटम-शीट फ़िल्टर ड्रॉअर जोड़ा गया है।'
    ],
    highlightsEn: [
      'Canonical Domain (https://nexgenera.ai.studio) + Dual MCP Endpoints (/api/mcp & /mcp): OAuth 2.1 Discovery, PKCE, and 6-Option AI Connector Generator automatically resolve the published domain.',
      'Connected-Only AI List & Permanent Termination: Connected AI Models displays only verified connected AIs (unconnected keys live in a separate pending tray). Terminating permanently blacklists key hashes, purges OAuth/refresh tokens, and drops active SSE streams.',
      'Slim Colorful Animated Floating Overlay Banners (7-Second Auto-Hide): 30% narrower floating overlay across all Developer and Public pages with slow-motion gradient aura and animated dots. Public banner strictly hides AI brand names and renders Owner-customized text + relative freshness ("Updated just now", "Updated 2 hours ago").',
      '108 Zero-Fluff Modular MCP Tools: 25 Current Affairs, 25 Jobs/Admit/Results, 20 Explainer Videos, 20 Dynamic Modules, and 18 Portal/Legacy tools with 100% schema-to-handler parity.',
      'Newest-First Default Ordering & Pro Filter Bar: Newly published content immediately appears #1 at the top across all sections, paired with a publication-grade custom popover filter bar on PC and native Bottom Sheet Filter Drawer on Mobile.'
    ]
  },
  {
    version: '1.1.0',
    date: '2026-11-21',
    titleHi: 'पूर्ण PC डेस्कटॉप व मोबाइल अपग्रेड + 100% ऑडिट फीचर पैरिटी रिलीज़',
    titleEn: 'Complete PC Desktop & Mobile Experience + 100% Master Prompt Feature Parity',
    highlightsHi: [
      'PC / डेस्कटॉप व्यू सुधार (768px+ सहित Android Desktop Mode 980px और 1440px): पूर्ण टॉप नेविगेशन बार (Jobs, Admit Cards, Results, Current Affairs, Videos, + Modules ड्रॉपडाउन, Saved ड्रॉअर) और मल्टी-कॉलम एडिटोरियल बेंटो ग्रिड।',
      'मोबाइल ऐप अनुभव (<768px): 5-टैब बॉटम नेव (Home | Jobs | Affairs | Videos | More बॉटम-शीट ड्रॉअर), स्वाइपेबल कार्ड स्ट्रिप्स और 1-टैप WhatsApp / Telegram शेयर शीट।',
      'जॉब्स हब अपग्रेड: आवेदन शुल्क (Fee) फ़िल्टर, डेस्कटॉप स्लाइड-ओवर स्प्लिट रीडर, New/Admit Card/Result लेबल्स और जॉब विवरण पेज पर 1-क्लिक Print / Save PDF।',
      'समसामयिकी व वीडियो अपग्रेड: Today/Yesterday + कैलेंडर डेट पिकर, हिंदी / English / Bilingual 3-वे टॉगल, डेस्कटॉप क्विक रिवीज़न क्विज़ विजेट, रियल वीडियो थंबनेल और पेजिनेशन।',
      'बैकएंड व Owner अपग्रेड: Brotli + Gzip कम्प्रेशन, Inline Entry Edit + Rollback, Dynamic Modules रीऑर्डर/एडिट, 8-प्रोब Health Scan (SEO Sitemap + PWA Offline Sync सहित), Live Firestore Write Breakdown और हिंदी AI प्रॉम्प्ट टेम्पलेट्स।',
      'ऑफ़लाइन PWA पॉलिश: फ़्लोटिंग ऐप इंस्टॉल बैनर, नया वर्ज़न उपलब्ध होने पर 1-क्लिक रिफ्रेश बैनर, ऑनलाइन वापसी पर ऑटो-सिंक टोस्ट, तथा Privacy Policy व Terms of Use मोडल।'
    ],
    highlightsEn: [
      'True PC Desktop view starting at 768px (fixing Chrome Android Desktop Mode 980px & 1440px) with full single-line navigation, Modules dropdown, Saved Drawer, and multi-column Editorial Bento grid.',
      'Native Mobile experience (<768px) with 5-tab Bottom Nav including More Bottom Sheet Drawer, horizontal swipeable card strips, and 1-tap WhatsApp/Telegram Share Sheet.',
      'Jobs Hub upgrades: Application Fee filter, Desktop Slide-Over Split Reader, New/Status metadata, and 1-click Print / Save PDF on job details.',
      'Current Affairs & Videos upgrades: Today/Yesterday + Date Calendar picker, Hindi/English/Bilingual 3-way switch, Quick Revision Quiz Widget, real video thumbnails, and pagination.',
      'Backend & Owner upgrades: Brotli + Gzip compression, Owner Inline Entry Edit + Rollback, Dynamic Module Reorder/Edit, 8-Probe Health Scan (including SEO Sitemap & PWA Sync), Live Write Breakdown, and Hindi Devanagari AI Prompt Templates.',
      'Offline PWA polish: Floating Install Banner, 1-click Service Worker update prompt, Online auto-sync toast, plus bilingual Privacy Policy & Terms of Use.'
    ]
  },
  {
    version: '1.0.0',
    date: '2026-11-21',
    titleHi: 'प्रथम पूर्ण प्रोडक्शन रिलीज़ — ऑटोनॉमस AI पब्लिक पोर्टल',
    titleEn: 'Initial Full Production Release — Autonomous AI Public Portal',
    highlightsHi: [
      'सत्यापित दैनिक नौकरियाँ, एडमिट कार्ड, रिज़ल्ट, उत्तर कुंजी, द्विभाषी करंट अफेयर्स और एक्सप्लेनर वीडियो हब लॉन्च।',
      'डेस्कटॉप (PC एडिटोरियल 2-पेन) और मोबाइल (नेटिव 5-टैब बॉटम नेव + बॉटम-शीट फ़िल्टर) के लिए अलग-अलग अनुकूलित लेआउट।',
      '100% फ्री ज़ीरो-कोटा पब्लिक रीड इंजन (RAM + Disk कैश, Gzip कम्प्रेशन, ETag, और SHA-1 Zero-Diff Guard)।',
      'गुप्त Owner Control Center (Draft Review Queue, 1-क्लिक Rollback, 2-Tier MCP + OAuth 2.1 + PKCE, 6-ऑप्शन AI कनेक्टर जनरेटर)।',
      'ऑफ़लाइन PWA, सेव्ड बुकमार्क्स, डायनामिक SEO JSON-LD, Sitemap, और भविष्य के प्लग-एंड-प्ले मॉड्यूल्स का पूर्ण समर्थन।'
    ],
    highlightsEn: [
      'Launched verified Daily Jobs, Admit Cards, Results, Answer Keys, Bilingual Current Affairs, and Explainer Videos hubs.',
      'Dedicated PC Editorial 2-pane layout and Mobile Native 5-tab bottom navigation with bottom-sheet filters.',
      '100% free Zero-Quota public read engine with RAM/Disk cache, Gzip compression, ETag, and SHA-1 Zero-Diff Guard.',
      'Private Owner Control Center with Draft Review Queue, 1-click Rollback, 2-Tier MCP + OAuth 2.1 + PKCE, and 6-option AI connector generator.',
      'Offline PWA, Saved Bookmarks, Dynamic SEO JSON-LD, Sitemap, RSS Feed, and extensible Dynamic Modules registry.'
    ]
  }
];
