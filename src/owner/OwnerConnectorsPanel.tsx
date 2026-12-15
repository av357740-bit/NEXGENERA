import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Globe,
  KeyRound,
  Link2,
  Plus,
  RefreshCw,
  Shield,
  Sparkles,
  Terminal,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  ApiKeyRecord,
  ApiKeyTier,
  AuthPersistenceHealth,
  McpTabScope,
  PortalSectionKey,
  ScheduleMemberBinding,
} from '../../shared/types';
import { getAssignedTeamMemberIds, NEXTGENERA_TEAM_DIRECTORY } from '../../shared/teamDirectory';
import { formatSafeDate, normalizeAiModelName } from '../../shared/utils';
import { CANONICAL_PORTAL_URL } from '../../shared/version';
import { fetchOwnerJson } from '../lib/api';

function formatIstDateTime(iso?: string | null): string {
  if (!iso) return 'Just connected';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return formatSafeDate(iso, 'en');
  try {
    const formatted = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
    return `${formatted} IST`;
  } catch {
    return formatSafeDate(iso, 'en');
  }
}

type SafeApiKey = Omit<ApiKeyRecord, 'keyHash' | 'oauthClientSecretHash' | 'encryptedBearerToken'>;

interface McpTabScopeOption {
  scope: McpTabScope;
  pathSlug: string;
  labelEn: string;
  shortEn: string;
  descriptionEn: string;
}

const DEFAULT_SCOPE_OPTIONS: McpTabScopeOption[] = [
  { scope: 'all', pathSlug: '', labelEn: 'All Portal Scopes (Full Access)', shortEn: 'All Scopes', descriptionEn: 'All MCP tools across Dashboard, Unified Jobs (4 Sectors), Unified Exam Prep (CA + Subjects + Class Notes + Full-Length PYQ Mocks), Videos, Modules & Group AI Command Room.' },
  { scope: 'home', pathSlug: 'home', labelEn: 'Dashboard & Portal Settings', shortEn: 'Dashboard', descriptionEn: 'Portal overview, rules, banner, self-learning memory, Group AI Chat & audit logs.' },
  { scope: 'jobs', pathSlug: 'jobs', labelEn: 'Jobs — Unified All 4 Sectors (Govt, Private, Technical, Apprenticeship)', shortEn: 'Unified Jobs', descriptionEn: 'ONE unified Jobs connector covering Govt Jobs, Private Jobs, Technical Jobs (auto cross-mirrored), Pure-Offline Forms, Last Date Soon & Apprenticeship.' },
  { scope: 'exam_prep', pathSlug: 'exam-prep', labelEn: 'Exam Prep — Unified (Current Affairs, All Subjects, Class Notes & Full-Length PYQ Mocks)', shortEn: 'Exam Prep', descriptionEn: 'ONE unified Exam Prep connector for Current Affairs (Fixed 4-Week + Daily 20–22 Cap), Physics/Chemistry/Biology/Geo/Polity/History/Economy, LaTeX Maths, Reasoning SVG Figures, YouTube Class Notes & Full-Length PYQ Mocks.' },
  { scope: 'videos', pathSlug: 'videos', labelEn: 'Explainer Videos', shortEn: 'Videos', descriptionEn: 'Focused Explainer Videos tools.' },
  { scope: 'modules', pathSlug: 'more', labelEn: 'Custom Modules / More', shortEn: 'Modules', descriptionEn: 'Focused Dynamic Modules tools.' },
  { scope: 'owner_supervisor', pathSlug: 'owner-supervisor', labelEn: 'Owner Supervisor & Quality Oversight (7th Scope)', shortEn: 'Owner Supervisor', descriptionEn: 'Dedicated Supervisor AI scope: audit portal quality across Jobs/CA/Mocks/Videos/Modules, coordinate Worker AIs via Group AI Command Room, inspect Daily Schedule Attendance & fix mistakes — without dangerous destructive Master Dev rollback/wipe.' },
];

interface GeneratedConnector {
  customName: string;
  tabScope?: McpTabScope;
  remoteMcpUrl: string;
  remoteMcpUrlAlias?: string;
  oauthDiscoveryUrl?: string;
  oauthClientId: string;
  oauthClientSecret: string;
  directFullLink: string;
  directFullLinkAlias?: string;
  bearerToken: string;
}

interface OwnerConnectorsPanelProps {
  token: string;
  apiKeys: SafeApiKey[];
  authPersistence?: AuthPersistenceHealth;
  canonicalDomain?: string;
  currentOrigin?: string;
  mcpToolCount?: number;
  mcpTabScopeOptions?: McpTabScopeOption[];
  mcpToolCountsByScope?: {
    content_ai: Record<McpTabScope, number>;
    master_dev: Record<McpTabScope, number>;
  };
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

const AI_GUIDES = [
  {
    id: 'chatgpt',
    name: 'ChatGPT (Custom MCP Connector)',
    steps: [
      'Open ChatGPT -> Settings -> Connectors -> Create Custom Connector.',
      'Paste Remote MCP URL (https://nexgenera.ai.studio/api/mcp or /mcp), OAuth Client ID, and OAuth Client Secret from the Generator.',
      'When asked to authorize, paste 6. Bearer Token (also copyable anytime from Connected AI Models below). Once connected, it stays persistently active until you revoke it.',
    ],
  },
  {
    id: 'claude',
    name: 'Claude (Web / Desktop MCP)',
    steps: [
      'Open Claude -> Settings -> Integrations / Connectors -> Add Custom MCP Server.',
      'Paste the Remote MCP URL (OAuth 2.1 PKCE auto-discovers via /.well-known/oauth-authorization-server) OR use Direct Full Link (?key=).',
      'Approve once with 6. Bearer Token; OAuth sessions persist across restarts until you explicitly terminate the key.',
    ],
  },
  {
    id: 'vibe',
    name: 'Mistral Vibe / Cursor / Windsurf',
    steps: [
      'Open MCP settings and add a new Streamable HTTP / Remote MCP server.',
      'Set URL to Remote MCP URL (/api/mcp or /mcp) and Authorization header to: Bearer <6. Bearer Token>.',
      'Alternatively paste the Direct Full Link (?key=...) in clients without custom headers.',
    ],
  },
  {
    id: 'grok',
    name: 'Grok / Custom HTTP Agents',
    steps: [
      'Use the Direct Full Link (?key=...) or POST to Remote MCP URL with Authorization: Bearer <6. Bearer Token>.',
      'Standard JSON-RPC 2.0 methods supported: initialize, ping, tools/list, tools/call (all modular MCP tools).',
    ],
  },
  {
    id: 'gemini',
    name: 'Gemini (Custom Connected App & CLI)',
    steps: [
      'RECOMMENDED: Select a focused Tab Scope above (e.g., Tab 2: Jobs or Tab 3: Current Affairs) so Gemini gets a clean, focused tool list without confusion.',
      'In Gemini -> Connectors -> Connect to an MCP server, paste 2. Remote MCP URL (e.g. https://nexgenera.ai.studio/api/mcp/current-affairs), or open Additional Settings and paste 3. OAuth Client ID + 4. OAuth Client Secret.',
      'Alternatively paste 5. Direct Full Link (?key=) or click Authorize and enter 6. Bearer Token once — Streamable HTTP + OAuth 2.1 PKCE persists until you terminate it.',
    ],
  },
];

const PROMPT_TEMPLATES = [
  {
    id: 'mandatory_checklist_master',
    titleEn: 'v2.5.0 UNIVERSAL RULE — Mandatory Pre-Work Checklist + Mix-Language + Verbatim Maths/Reasoning PDF',
    titleHi: 'v2.5.0 यूनिवर्सल नियम — हर काम से पहले Checklist + Mix-Language + हूबहू Maths/Reasoning PDF Solution',
    promptEn:
      `MANDATORY v2.5.0 AI EXECUTION PROTOCOL (APPLIES TO EVERY TASK — EVEN SMALL 1-ITEM EDITS):
1) STRICT PRE-WORK CHECKLIST (ZERO EXCEPTIONS): Before calling ANY write/publish tool, FIRST call portal_whoami_and_rules + portal_group_chat_read (last 48h), then print a numbered Execution Checklist in your plan, execute item-by-item, and verify every item is checked off before finishing. NEVER skip the checklist even for a small update!
2) PORTAL-WIDE MIX-LANGUAGE SCRIPT RULE: Write natural simple Hindi Devanagari prose, but ALWAYS keep English technical terms, acronyms, proper nouns, and portal labels in English script (e.g., IIT Delhi, CNS, Perovskite Nanocrystal, White LED, Latest Updates, Upcoming Recruitment, Offline Jobs, Sarkari Result, Admit Card, Mock Test — NEVER transliterate them into Devanagari!).
3) VERBATIM MATHS / REASONING PDF SOLUTIONS (Class Notes): When uploading Maths or Reasoning PDF Class Notes with solutions, copy the teacher's exact solution steps, formulas, LaTeX, and tricks VERBATIM with verbatimPdfSolution=true and teacherCardName set — NEVER rewrite or summarize the solution in your own style!
4) SCHEDULE ATTENDANCE (<= 1 LINE): After completing any scheduled run, call portal_mark_schedule_attendance with your scheduleCode and a crisp single-line Hindi-Mix summary (<= 1 line, max 120 chars).`,
    promptHi:
      `अनिवार्य v2.5.0 AI कार्य नियम (हर छोटे-बड़े काम पर सख्ती से लागू):
1) काम से पहले Mandatory Checklist (कोई छूट नहीं): कोई भी publish/update टूल चलाने से पहले सबसे पहले portal_whoami_and_rules व portal_group_chat_read (पिछले 48 घंटे) कॉल करें, फिर अपने काम की numbered Checklist बनाएँ और एक-एक बिंदु पूरा करके verify करें। छोटे से काम में भी बिना Checklist काम शुरू न करें!
2) पोर्टल-वाइड Mix-Language नियम: वाक्य सरल हिंदी देवनागरी में लिखें, लेकिन English technical शब्द, acronyms, संस्थाएँ और portal labels हमेशा English script में लिखें (जैसे IIT Delhi, CNS, Perovskite Nanocrystal, White LED, Latest Updates, Upcoming Recruitment, Offline Jobs, Sarkari Result, Admit Card, Mock Test — इन्हें देवनागरी में कभी न बदलें!)।
3) Maths / Reasoning PDF Solution हूबहू (Verbatim): Class Notes में जब Maths या Reasoning की PDF में solution दिया हो, तो teacher के solution steps, formulas और tricks को हूबहू वैसे ही लिखें (verbatimPdfSolution=true व teacherCardName के साथ) — अपने हिसाब से कभी न बदलें!
4) दैनिक Attendance (<= 1 लाइन): Schedule पूरा होते ही portal_mark_schedule_attendance में अपना scheduleCode और अधिकतम 1 लाइन (<= 120 अक्षर) का संक्षिप्त सारांश दर्ज करें।`,
  },
  {
    id: 'owner_supervisor',
    titleEn: '7th Scope — Owner Manager & Timeliness Surveillance + Group AI (/api/mcp/owner-supervisor)',
    titleHi: '7वाँ स्कोप — Owner Manager व Schedule Timeliness ऑडिट + Group AI (/api/mcp/owner-supervisor)',
    promptEn:
      `OWNER COMPANY-MANAGER & QUALITY OVERSIGHT PROTOCOL (/api/mcp/owner-supervisor):
1) Startup Checklist: Call portal_whoami_and_rules, portal_group_chat_read (last 48h), supervisor_run_quality_audit, and supervisor_audit_schedule_timeliness immediately.
2) Company-Manager Surveillance: Inspect which scheduled AIs ran On-Time, Late, or Missed their expected IST time! For any Late/Missed schedule, pass autoPostMentions=true or post an @mention alert via portal_group_chat_post(category="audit_report") instructing them to complete the checklist immediately.
3) Portal Quality Audit: Check missing Official Syllabus links on Jobs, fake Notification PDF labels, duplicate images, today's Daily CA 20–22 cap, Fixed 4-Week CA blocks (1–7, 8–14, 15–21, 22–End), NCERT Chapter/Topic hierarchy, and Mix-Language compliance.
4) MANDATORY HINDI-MIX REPORT: Always write your reply, portal_record_ai_summary, and <=1-line attendance in simple Hindi Devanagari with English technical terms in English script!`,
    promptHi:
      `Owner Company-Manager व Quality Audit नियम (/api/mcp/owner-supervisor):
1) अनिवार्य शुरुआत (Checklist): सबसे पहले portal_whoami_and_rules, portal_group_chat_read (पिछले 48 घंटे), supervisor_run_quality_audit और supervisor_audit_schedule_timeliness कॉल करें।
2) Schedule Timeliness निगरानी: जाँचें कि कौन-सा Schedule समय पर (On-Time), देरी से (Late) या Missed हुआ है। Late/Missed AI को autoPostMentions=true या portal_group_chat_post से तुरंत @mention अलर्ट भेजें।
3) Quality Audit: सभी Jobs पर Official Syllabus लिंक, असली Notification PDF, यूनिक फ़ोटो, Daily CA 20–22 cap, Fixed 4-Week (1–7, 8–14, 15–21, 22–End), NCERT Chapter/Topic cards और Mix-Language नियम की जाँच करें।
4) अनिवार्य Mix-Language रिपोर्ट: अपनी रिपोर्ट और <= 1 लाइन attendance हमेशा आसान हिंदी देवनागरी + English technical शब्दों में लिखें।`,
  },
  {
    id: 'ca_schedule',
    titleEn: 'Daily Scheduled CA (20–22 Cap + Fixed 4-Week + Checklist) + Mock Test + <=1 Line Attendance',
    titleHi: 'दैनिक Schedule CA (20–22 Cap + Fixed 4-Week + Checklist) + Mock Test + <=1 लाइन Attendance',
    promptEn:
      `AUTONOMOUS DAILY SCHEDULE RUN v2.5 (MANDATORY PRE-WORK CHECKLIST — EXECUTE IMMEDIATELY):
1) Startup & Checklist: Call portal_whoami_and_rules, portal_group_chat_read (last 48h — obey Owner/Manager directives first!), portal_get_playbook_memory, ca_get_daily_schedule_context, and ca_get_sarvam_rules. Build your execution checklist before writing.
2) Strict v2.5 Current Affairs Caps, Fixed 4-Week & Mix-Language:
   • Daily CA Target = 20 items, STRICT HARD CAP = 22 items across ALL AI models combined for the same IST date! Use ca_replace_lower_priority_post if 22 is reached.
   • Weekly CA ALWAYS snaps to Fixed 4-Week Blocks per month: Week 1 (1–7), Week 2 (8–14), Week 3 (15–21), Week 4 (22–Month End).
   • Keep English technical terms, institutions & acronyms (IIT Delhi, RBI, ISRO, DRDO, GDP, AI) in English script inside Hindi prose!
3) Part A — Today's Standalone Mock Test: Publish via ca_upsert_mock_test (include LaTeX $...$ for Maths, sanitized figureSvg / figureTable for Reasoning/DI, plus solutionStepsHi/En and shortcutTipHi/En).
4) Part B — 4x Deep Research + 5–6x Verification + 100% Unique Latest HTTPS Photos -> Publish via ca_bulk_publish_posts & ca_upsert_date_digest_banner.
5) Part C — Memory & <=1 Line Attendance: Call ca_save_daily_memory, portal_mark_schedule_attendance(scheduleCode="...", status="completed", summaryHi="<=1 line summary"), and portal_record_ai_summary.`,
    promptHi:
      `पूर्ण स्वचालित दैनिक Schedule Current Affairs नियम v2.5 (अनिवार्य Checklist सहित):
1) अनिवार्य शुरुआत व Checklist: सबसे पहले portal_whoami_and_rules, portal_group_chat_read (पिछले 48 घंटे), portal_get_playbook_memory, ca_get_daily_schedule_context और ca_get_sarvam_rules कॉल करें और काम की Checklist बनाएँ।
2) सख़्त v2.5 CA सीमा, Fixed 4-Week व Mix-Language:
   • दैनिक सीमा: सभी AI मॉडल्स मिलाकर एक IST तारीख पर आदर्श 20 और अधिकतम 22 खबरें (Hard Cap = 22)! 22 पूरी होने पर ca_replace_lower_priority_post उपयोग करें।
   • Weekly CA हमेशा 4 Fixed Blocks (1–7, 8–14, 15–21, 22–Month End) पर रहेगा।
   • हिंदी वाक्यों में English technical शब्द, acronyms व संस्थाएँ (IIT Delhi, RBI, ISRO, DRDO, CNS) हमेशा English script में लिखें।
3) भाग A — आज का अलग Mock Test: ca_upsert_mock_test से पब्लिश करें (Maths में $...$ LaTeX, Reasoning/DI में figureSvg/figureTable सहित)।
4) भाग B — 4× रिसर्च + 5–6× वेरिफ़िकेशन + 100% यूनिक HTTPS फ़ोटो के साथ ca_bulk_publish_posts व ca_upsert_date_digest_banner से पब्लिश करें।
5) भाग C — Memory व <=1 लाइन Attendance: अंत में ca_save_daily_memory, portal_mark_schedule_attendance (scheduleCode व <= 1 लाइन सारांश) और portal_record_ai_summary कॉल करें।`,
  },
  {
    id: 'jobs_unified',
    titleEn: 'Unified Jobs Desk — 4 Sectors + Admit/Result/Yojana Coverage (/api/mcp/jobs)',
    titleHi: 'Unified Jobs Desk — 4 Sectors + Admit Card/Result/Yojana कवर (/api/mcp/jobs)',
    promptEn:
      `STRICT UNIFIED JOBS PUBLISHING PROTOCOL v2.6 (/api/mcp/jobs — ALL 4 SECTORS IN ONE CONNECTOR):
1) Mandatory Pre-Work Checklist: Call portal_whoami_and_rules, portal_group_chat_read, portal_get_playbook_memory, job_get_sector_rules_and_checklist, and job_check_duplicate first. Write a clear numbered checklist before publishing.
2) MANDATORY DAILY COVERAGE OF STALE SECTIONS (NEVER SKIP!):
   • Check & publish latest verified Admit Cards / Exam City slips (type="admit_card")
   • Check & publish latest verified Exam Results & Answer Keys (type="result" / "answer_key")
   • Check & publish latest verified Sarkari Yojana & Scholarships (type="sarkari_yojana" / "scholarship")
   • Always supply top-level officialWebsiteUrl / officialNotificationUrl / applyOnlineUrl (plus directLinks[]) so Auto-Publish pushes live immediately.
3) Exact 4-Sector Order & Cross-Sector Technical Mirroring:
   • Govt Jobs (sector="govt"): Set isTechnical=true, technicalTrack="govt" for RRB ALP/JE, SSC JE, ISRO, DRDO, PSU jobs so they mirror into Technical Jobs too.
   • Private Jobs (sector="private"): Set isTechnical=true, technicalTrack="private" for IT/Software/Engineering jobs.
   • Technical Jobs (sector="technical"): Use job_mark_technical_or_mirror when mirroring existing jobs.
   • Apprenticeship (sector="apprenticeship" — 4th sector): Always include apprenticeshipTrack and stipendRange.
4) STRICT PURE-OFFLINE-ONLY RULE: Set applicationMode="offline" ONLY for forms that CANNOT be filled online (never "both").
5) MIX-LANGUAGE + UNIQUE PHOTOS + <=1 LINE ATTENDANCE: Keep English official labels (Latest Updates, Admit Card, Sarkari Result, Official Notification, Syllabus) in English script; attach unique HTTPS cover photos; finish with portal_mark_schedule_attendance (<= 1 line) and portal_record_ai_summary.`,
    promptHi:
      `सख़्त Unified Jobs Publishing नियम v2.6 (/api/mcp/jobs — सभी 4 Sectors एक कनेक्टर में):
1) अनिवार्य Checklist: सबसे पहले portal_whoami_and_rules, portal_group_chat_read, portal_get_playbook_memory, job_get_sector_rules_and_checklist व job_check_duplicate कॉल करें और काम की Checklist बनाएँ।
2) एडमिट कार्ड, रिज़ल्ट व सरकारी योजनाओं का अनिवार्य नियमित अपडेट (कभी न छोड़ें!):
   • ताज़ा सत्यापित Admit Cards / Exam City स्लिप (type="admit_card") अवश्य चेक व पब्लिश करें।
   • ताज़ा सत्यापित Exam Results व Answer Keys (type="result" / "answer_key") अवश्य अपडेट करें।
   • ताज़ा सत्यापित सरकारी योजनाएँ व स्कॉलरशिप (type="sarkari_yojana" / "scholarship") नियमित अपडेट करें।
   • हमेशा officialWebsiteUrl / officialNotificationUrl / applyOnlineUrl और directLinks[] दोनों भरें ताकि Auto-Publish तुरंत लाइव हो।
3) 4-Sector क्रम व Technical Cross-Mirror:
   • Govt Jobs (sector="govt"): RRB ALP/JE, SSC JE, ISRO, DRDO, PSU जैसी टेक्निकल भर्तियों में isTechnical=true, technicalTrack="govt" सेट करें।
   • Private Jobs (sector="private"): IT/Software/Engineering जॉब्स में isTechnical=true, technicalTrack="private" सेट करें।
   • Apprenticeship (sector="apprenticeship" — 4th Sector): apprenticeshipTrack और stipendRange अनिवार्य है।
4) सख़्त शुद्ध Offline Rule: applicationMode="offline" केवल उन्हीं फॉर्म पर लगाएँ जो ऑनलाइन नहीं भरे जा सकते।
5) Mix-Language + Unique Photo + <=1 लाइन Attendance: English आधिकारिक शब्द (Latest Updates, Admit Card, Sarkari Result, Syllabus) English script में रखें, यूनिक HTTPS फ़ोटो लगाएँ और अंत में portal_mark_schedule_attendance (<= 1 लाइन) व portal_record_ai_summary कॉल करें।`,
  },
  {
    id: 'full_length_pyq_and_class_notes',
    titleEn: 'Exam Prep — NCERT 3-Level Cards + Full-Length PYQ Mocks + Verbatim Maths/Reasoning Class Notes',
    titleHi: 'Exam Prep — NCERT 3-Level Cards + Full-Length PYQ Mocks + हूबहू Maths/Reasoning Class Notes',
    promptEn:
      `STRICT EXAM PREP PROTOCOL v2.5 (/api/mcp/exam-prep):
1) Mandatory Pre-Work Checklist: Call portal_whoami_and_rules, portal_group_chat_read, portal_get_playbook_memory, and exam_get_full_length_pyq_rules first. Plan a numbered checklist before any publish call!
2) 3-LEVEL NCERT PHOTO HIERARCHY: For Physics, Chemistry, Biology, Geography, Polity, History, and Economy, publish Chapter cards (with coverImageUrl) -> Topic photo cards -> Detailed NCERT Book Notes + Q-A One-Liners + Quiz using subject_upsert_chapter & subject_publish_study_item (with chapterSlug, topicSlug, topicTitleEn/Hi, coverImageUrl — keep technical terms like CNS, Newton's Law, GDP, Perovskite Nanocrystal in English script!).
3) FULL-LENGTH EXAM FOLDER MOCKS (ZERO EXCUSES ON 75–200 Qs): Verify exact official exam pattern, search authentic PYQs with pyqExamTag, create via exam_upsert_exam_folder_mock (set mockCategory="full_length"|"short_mock"|"chapter_wise", examGroupSlug e.g. "rrb-alp", mockNumber: 1, 2, 3...) or exam_create_full_length_mock_test and append batches of 25–50 via exam_append_mock_test_questions.
4) VERBATIM MATHS / REASONING PDF CLASS NOTES: Use class_notes_publish_card with teacherCardName, coverImageUrl, autoCreateCrossLinkedMock=true, and verbatimPdfSolution=true — copy every Maths/Reasoning PDF solution step, formula, and trick VERBATIM without altering the teacher's method!`,
    promptHi:
      `सख़्त Exam Prep नियम v2.5 (/api/mcp/exam-prep):
1) अनिवार्य Checklist: सबसे पहले portal_whoami_and_rules, portal_group_chat_read, portal_get_playbook_memory और exam_get_full_length_pyq_rules कॉल करें और काम की Checklist बनाएँ।
2) 3-Level NCERT Photo Cards: Physics, Chemistry, Biology, Geography, Polity, History, Economy में Chapter Photo Card -> Topic Photo Card -> NCERT Book Notes + One-Liners + Quiz (subject_upsert_chapter व subject_publish_study_item, chapterSlug व topicSlug सहित) बनाएँ और English technical शब्द (CNS, GDP, White LED) English script में रखें।
3) Full-Length Exam Folder Mock Tests (कोई बहाना नहीं): असली PYQs (pyqExamTag सहित) 25–50 के बैच में exam_upsert_exam_folder_mock (mockCategory, examGroupSlug व mockNumber सहित) + exam_append_mock_test_questions से 100% पूरा अपलोड करें।
4) हूबहू Maths / Reasoning PDF Class Notes: class_notes_publish_card में teacherCardName, coverImageUrl, autoCreateCrossLinkedMock=true और verbatimPdfSolution=true सेट करें — PDF में दिए गए solution steps, formulas और tricks को हूबहू वैसे ही लिखें, अपने हिसाब से बिल्कुल न बदलें!`,
  },
  {
    id: 'ca',
    titleEn: 'Daily Bilingual CA + Ready-Made HTML Import (Sarvam Standard)',
    titleHi: 'दैनिक करंट अफेयर्स + HTML फाइल इम्पोर्ट व 100% यूनिक फ़ोटो',
    promptEn:
      'Call ca_get_daily_schedule_context & ca_get_sarvam_rules first. Publish bilingual Current Affairs via ca_publish_post / ca_bulk_publish_posts (up to 30/batch), update the Level-1 Daily Digest via ca_upsert_date_digest_banner, save daily memory via ca_save_daily_memory, OR import any user-provided ready-made HTML file VERBATIM (ca_upload_verbatim_html for date:YYYY-MM-DD or mock_test:YYYY-MM-DD + ca_upsert_mock_test up to 100 Qs without dropping anything!). MANDATORY: Attach a REAL, LATEST, UNIQUE (NO DUPLICATES!), topic-related HTTPS imageUrl on 100% of cards.',
    promptHi:
      'सबसे पहले ca_get_daily_schedule_context व ca_get_sarvam_rules कॉल करें। दैनिक करंट अफेयर्स ca_publish_post / ca_bulk_publish_posts (एक बार में 30 तक) से प्रकाशित करें, ca_upsert_date_digest_banner अपडेट करें और ca_save_daily_memory से मेमोरी सेव करें। यदि यूज़र रेडीमेड .HTML फाइल (CA / Mock Test) दे तो 100% डेटा Verbatim अपलोड करें। हर कार्ड पर 100% अलग व लेटेस्ट HTTPS फ़ोटो अनिवार्य है।',
  },
  {
    id: 'video',
    titleEn: 'Explainer Video + Chapters & Revision Notes (20 video_* tools)',
    titleHi: 'एक्सप्लेनर वीडियो + चैप्टर्स व लिखित नोट्स (20 video_* टूल्स)',
    promptEn:
      'Use video_publish on NextGenEra AI Cyber to publish this YouTube/Vimeo explainer video with Hindi & English title, summary, timestamp chapters (or video_add_chapter), written revision notes (video_add_written_note), and cross-links to related jobs (video_link_related_jobs).',
    promptHi:
      'इस YouTube/Vimeo एक्सप्लेनर वीडियो को video_publish टूल से हिंदी व अंग्रेज़ी शीर्षक, सारांश, टाइमस्टैम्प चैप्टर्स (video_add_chapter) और लिखित रिवीज़न नोट्स (video_add_written_note) के साथ प्रकाशित करें।',
  },
  {
    id: 'module',
    titleEn: 'Dynamic Sections & Portal Controls (20 module_* + 22 portal_* tools)',
    titleHi: 'नया डायनामिक मॉड्यूल व पोर्टल नियंत्रण (20 module_* + 22 portal_* टूल्स)',
    promptEn:
      'Use module_create to launch a new section such as "scholarships" or "govt-schemes" with Hindi & English metadata, then batch publish verified items using module_bulk_publish_entries. Check portal health anytime with portal_get_overview or portal_get_draft_queue.',
    promptHi:
      'module_create का उपयोग करके पोर्टल पर नया सेक्शन (जैसे scholarships या govt-schemes) हिंदी व अंग्रेज़ी नाम के साथ चालू करें और फिर module_bulk_publish_entries से सत्यापित पोस्ट जोड़ें। पोर्टल स्टेटस के लिए portal_get_overview चलाएँ।',
  },
];

export function OwnerConnectorsPanel({
  token,
  apiKeys,
  authPersistence,
  canonicalDomain,
  currentOrigin,
  mcpToolCount = 137,
  mcpTabScopeOptions,
  mcpToolCountsByScope,
  onRefresh,
  onToast,
}: OwnerConnectorsPanelProps) {
  const scopeOptions = mcpTabScopeOptions && mcpTabScopeOptions.length > 0 ? mcpTabScopeOptions : DEFAULT_SCOPE_OPTIONS;
  const effectiveCanonical = canonicalDomain || CANONICAL_PORTAL_URL;
  const [label, setLabel] = useState('Gemini Jobs Desk');
  const [tier, setTier] = useState<ApiKeyTier>('content_ai');
  const [tabScope, setTabScope] = useState<McpTabScope>('all');
  const [expiryHours, setExpiryHours] = useState<string>('0');
  const [useCanonicalDomain, setUseCanonicalDomain] = useState<boolean>(true);
  const [creating, setCreating] = useState(false);
  const [generated, setGenerated] = useState<GeneratedConnector | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);
  const [pendingTrayOpen, setPendingTrayOpen] = useState<boolean>(false);
  const [activeGuide, setActiveGuide] = useState<string>('gemini');
  const [promptLang, setPromptLang] = useState<'hi' | 'en'>('hi');

  const selectedScopeMeta = scopeOptions.find((o) => o.scope === tabScope) || scopeOptions[0];
  const activeScopedToolCount = mcpToolCountsByScope?.[tier]?.[tabScope] ?? mcpToolCount;
  const previewEndpointPath = selectedScopeMeta.pathSlug ? `/api/mcp/${selectedScopeMeta.pathSlug}` : '/api/mcp';

  // In-memory only revealed `6. Bearer Token` map (cleared on hide or revoke, never persisted to localStorage)
  const [revealedTokens, setRevealedTokens] = useState<Record<string, string>>({});
  const [visibleTokenIds, setVisibleTokenIds] = useState<Record<string, boolean>>({});
  const [loadingTokenId, setLoadingTokenId] = useState<string | null>(null);
  const [rotatingTokenId, setRotatingTokenId] = useState<string | null>(null);
  const [suggestedEnvSecret, setSuggestedEnvSecret] = useState<string | null>(null);
  const [instructionModalKey, setInstructionModalKey] = useState<SafeApiKey | null>(null);
  const [instructionDraft, setInstructionDraft] = useState<string>('');
  const [savingInstructions, setSavingInstructions] = useState<boolean>(false);
  const [savingTeamKeyId, setSavingTeamKeyId] = useState<string | null>(null);
  const [openTeamPickerKeyId, setOpenTeamPickerKeyId] = useState<string | null>(null);
  // v2.5.0: Per-key 1-Schedule-1-Team-Member Binding Editor state
  const [openScheduleKeyId, setOpenScheduleKeyId] = useState<string | null>(null);
  const [scheduleDrafts, setScheduleDrafts] = useState<ScheduleMemberBinding[]>([]);
  const [savingSchedulesKeyId, setSavingSchedulesKeyId] = useState<string | null>(null);

  const handleGenerateFreeEnvSecret = async () => {
    const bytes = new Uint8Array(24);
    window.crypto.getRandomValues(bytes);
    const hex = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    setSuggestedEnvSecret(hex);
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedField('env_secret');
      setTimeout(() => setCopiedField((prev) => (prev === 'env_secret' ? null : prev)), 2200);
      onToast('48-char OWNER_SESSION_SECRET generated & copied! Paste it in AI Studio Settings -> Secrets (100% Free).');
    } catch {
      onToast('Secret generated below — copy and add it to AI Studio Settings -> Secrets.');
    }
  };

  // Strict Connected-Only Split: ONLY keys that have actually authenticated/connected appear in Connected AI Models!
  const { connectedKeys, pendingKeys } = useMemo(() => {
    const connected: SafeApiKey[] = [];
    const pending: SafeApiKey[] = [];
    for (const k of apiKeys) {
      if (k.connectedAt || k.lastUsedAt || k.totalCalls > 0) {
        connected.push(k);
      } else {
        pending.push(k);
      }
    }
    return { connectedKeys: connected, pendingKeys: pending };
  }, [apiKeys]);

  const copyText = async (fieldId: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(fieldId);
      setTimeout(() => setCopiedField((prev) => (prev === fieldId ? null : prev)), 1800);
    } catch {
      onToast('Clipboard access unavailable. Please copy manually.', 'error');
    }
  };

  const fetchBearerToken = async (keyId: string): Promise<string | null> => {
    if (revealedTokens[keyId]) return revealedTokens[keyId];
    setLoadingTokenId(keyId);
    try {
      const res = await fetchOwnerJson<{ ok: boolean; bearerToken?: string; error?: string }>(
        `/api/owner/keys/${encodeURIComponent(keyId)}/token`,
        token
      );
      if (res.ok && res.bearerToken) {
        setRevealedTokens((prev) => ({ ...prev, [keyId]: res.bearerToken! }));
        return res.bearerToken;
      }
      onToast(res.error || 'Could not retrieve 6. Bearer Token.', 'error');
      return null;
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to retrieve 6. Bearer Token', 'error');
      return null;
    } finally {
      setLoadingTokenId((prev) => (prev === keyId ? null : prev));
    }
  };

  const handleToggleRevealBearer = async (keyId: string) => {
    if (visibleTokenIds[keyId]) {
      setVisibleTokenIds((prev) => ({ ...prev, [keyId]: false }));
      return;
    }
    const raw = await fetchBearerToken(keyId);
    if (raw) {
      setVisibleTokenIds((prev) => ({ ...prev, [keyId]: true }));
    }
  };

  const handleCopySavedBearer = async (keyId: string) => {
    const raw = await fetchBearerToken(keyId);
    if (raw) {
      await copyText(`saved_bearer_${keyId}`, raw);
      onToast('6. Bearer Token copied to clipboard!');
    }
  };

  const handleRotateBearer = async (keyId: string) => {
    setRotatingTokenId(keyId);
    try {
      const res = await fetchOwnerJson<{ ok: boolean; bearerToken?: string; error?: string }>(
        `/api/owner/keys/${encodeURIComponent(keyId)}/rotate`,
        token,
        {
          method: 'POST',
          body: JSON.stringify({ useCanonicalDomain }),
        }
      );
      if (res.ok && res.bearerToken) {
        setRevealedTokens((prev) => ({ ...prev, [keyId]: res.bearerToken! }));
        setVisibleTokenIds((prev) => ({ ...prev, [keyId]: true }));
        await onRefresh();
        onToast('Fresh reusable 6. Bearer Token enabled and ready to copy!');
      } else {
        onToast(res.error || 'Failed to refresh 6. Bearer Token.', 'error');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to refresh 6. Bearer Token', 'error');
    } finally {
      setRotatingTokenId((prev) => (prev === keyId ? null : prev));
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) {
      onToast('Please enter a custom AI name.', 'error');
      return;
    }
    setCreating(true);
    try {
      const hours = Number(expiryHours);
      const res = await fetchOwnerJson<{ record: SafeApiKey; connector: GeneratedConnector }>(
        '/api/owner/keys',
        token,
        {
          method: 'POST',
          body: JSON.stringify({
            label: label.trim(),
            tier,
            tabScope,
            expiryHours: hours > 0 ? hours : null,
            useCanonicalDomain,
          }),
        }
      );
      setGenerated(res.connector);
      setRevealedTokens((prev) => ({ ...prev, [res.record.id]: res.connector.bearerToken }));
      await onRefresh();
      onToast(
        `Credentials generated for "${res.connector.customName}" (${selectedScopeMeta.shortEn}). 6. Bearer Token stays safely copyable below.`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to generate connector', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleRename = async (keyId: string) => {
    if (!editLabel.trim()) return;
    try {
      await fetchOwnerJson(`/api/owner/keys/${encodeURIComponent(keyId)}`, token, {
        method: 'PATCH',
        body: JSON.stringify({ label: editLabel.trim() }),
      });
      setEditingId(null);
      await onRefresh();
      onToast('AI connector name updated.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Rename failed', 'error');
    }
  };

  const handleOpenInstructionsModal = (k: SafeApiKey) => {
    setInstructionModalKey(k);
    setInstructionDraft(k.customInstructions || '');
  };

  const handleSaveInstructions = async () => {
    if (!instructionModalKey) return;
    setSavingInstructions(true);
    try {
      await fetchOwnerJson(
        `/api/owner/keys/${encodeURIComponent(instructionModalKey.id)}/custom-instructions`,
        token,
        {
          method: 'PUT',
          body: JSON.stringify({ customInstructions: instructionDraft }),
        }
      );
      setInstructionModalKey(null);
      await onRefresh();
      onToast(
        instructionDraft.trim()
          ? `Custom Instructions saved for "${instructionModalKey.label}". This AI will read and obey them first on every run.`
          : `Custom Instructions cleared for "${instructionModalKey.label}".`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save custom instructions', 'error');
    } finally {
      setSavingInstructions(false);
    }
  };

  const handleToggleTeamMember = async (keyId: string, currentIds: string[], memberId: string) => {
    const exists = currentIds.includes(memberId);
    const nextIds = exists
      ? currentIds.filter((id) => id !== memberId)
      : [...currentIds, memberId];
    setSavingTeamKeyId(keyId);
    try {
      await fetchOwnerJson(`/api/owner/keys/${encodeURIComponent(keyId)}/team-member`, token, {
        method: 'PUT',
        body: JSON.stringify({ teamMemberIds: nextIds }),
      });
      await onRefresh();
      onToast(
        nextIds.length > 0
          ? `Assigned ${nextIds.length} NextGenEra team member${nextIds.length > 1 ? 's' : ''}! Active section/AI auto-detection will light up the exact working member Online for 30 min.`
          : 'All team members unlinked from this AI key.'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update assigned team members', 'error');
    } finally {
      setSavingTeamKeyId((prev) => (prev === keyId ? null : prev));
    }
  };

  const handleOpenScheduleBindings = (k: SafeApiKey) => {
    if (openScheduleKeyId === k.id) {
      setOpenScheduleKeyId(null);
      return;
    }
    const existing = Array.isArray(k.scheduleMemberBindings) ? k.scheduleMemberBindings : [];
    setScheduleDrafts(
      existing.length > 0
        ? existing.map((b) => ({ ...b }))
        : [
            {
              id: `sch_${Date.now()}`,
              scheduleCode: 'SCH-01',
              scheduleTitle: 'Morning Current Affairs 8 AM',
              expectedTimeIst: '08:00',
              graceMinutes: 20,
              teamMemberId: NEXTGENERA_TEAM_DIRECTORY[0]?.id || '',
              sectionHint: 'current_affairs',
            },
          ]
    );
    setOpenScheduleKeyId(k.id);
  };

  const handleAddScheduleRow = () => {
    const nextNum = String(scheduleDrafts.length + 1).padStart(2, '0');
    setScheduleDrafts((prev) => [
      ...prev,
      {
        id: `sch_${Date.now()}_${prev.length}`,
        scheduleCode: `SCH-${nextNum}`,
        scheduleTitle: `Scheduled Run ${nextNum}`,
        expectedTimeIst: '09:00',
        graceMinutes: 20,
        teamMemberId: NEXTGENERA_TEAM_DIRECTORY[0]?.id || '',
        sectionHint: 'jobs',
      },
    ]);
  };

  const handleSaveScheduleBindings = async (keyId: string) => {
    const cleaned = scheduleDrafts
      .map((row) => ({
        ...row,
        scheduleCode: row.scheduleCode.trim().toUpperCase(),
        scheduleTitle: row.scheduleTitle.trim(),
        expectedTimeIst: row.expectedTimeIst.trim() || '08:00',
        graceMinutes: Math.max(5, Math.min(120, Number(row.graceMinutes) || 20)),
      }))
      .filter((row) => row.scheduleCode && row.scheduleTitle && row.teamMemberId);
    setSavingSchedulesKeyId(keyId);
    try {
      await fetchOwnerJson(`/api/owner/keys/${encodeURIComponent(keyId)}/schedule-bindings`, token, {
        method: 'PATCH',
        body: JSON.stringify({ bindings: cleaned }),
      });
      await onRefresh();
      setOpenScheduleKeyId(null);
      onToast(
        `Saved ${cleaned.length} 1-to-1 Schedule->Member binding${cleaned.length === 1 ? '' : 's'}! Active schedule member will go Online instantly.`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save schedule bindings', 'error');
    } finally {
      setSavingSchedulesKeyId((prev) => (prev === keyId ? null : prev));
    }
  };

  const handleRevoke = async (keyId: string) => {
    try {
      await fetchOwnerJson(`/api/owner/keys/${encodeURIComponent(keyId)}`, token, {
        method: 'DELETE',
      });
      setConfirmRevokeId(null);
      setRevealedTokens((prev) => {
        const next = { ...prev };
        delete next[keyId];
        return next;
      });
      setVisibleTokenIds((prev) => {
        const next = { ...prev };
        delete next[keyId];
        return next;
      });
      await onRefresh();
      onToast('AI permanently terminated — 6. Bearer Token, OAuth tokens, sessions & streams destroyed forever.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Terminate failed', 'error');
    }
  };

  const connectorFields = generated
    ? [
        { id: 'customName', label: '1. Custom Name', value: generated.customName },
        { id: 'remoteMcpUrl', label: '2. Remote MCP URL (Primary)', value: generated.remoteMcpUrl },
        ...(generated.remoteMcpUrlAlias
          ? [{ id: 'remoteMcpUrlAlias', label: '2b. Remote MCP URL (Short Alias)', value: generated.remoteMcpUrlAlias }]
          : []),
        { id: 'oauthClientId', label: '3. OAuth Client ID', value: generated.oauthClientId },
        { id: 'oauthClientSecret', label: '4. OAuth Client Secret', value: generated.oauthClientSecret },
        { id: 'directFullLink', label: '5. Direct Full Link (?key=)', value: generated.directFullLink },
        { id: 'bearerToken', label: '6. Bearer Token', value: generated.bearerToken },
        ...(generated.oauthDiscoveryUrl
          ? [{ id: 'oauthDiscoveryUrl', label: 'OAuth 2.1 Discovery URL', value: generated.oauthDiscoveryUrl }]
          : []),
      ]
    : [];

  const renderKeyRow = (k: SafeApiKey, isConnected: boolean) => {
    const displayName = normalizeAiModelName(k.label);
    const isEditing = editingId === k.id;
    const isConfirmingRevoke = confirmRevokeId === k.id;
    const isRevealed = Boolean(visibleTokenIds[k.id] && revealedTokens[k.id]);
    const isLoadingBearer = loadingTokenId === k.id;
    const isRotatingBearer = rotatingTokenId === k.id;
    const hasVaultToken = k.hasStoredBearerToken !== false;
    const previewMask =
      k.bearerPreview || `${k.tier === 'master_dev' ? 'cp_dev_' : 'cp_ai_'}••••••••••••`;

    return (
      <div key={k.id} className="py-4 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {isEditing ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={editLabel}
                    onChange={(e) => setEditLabel(e.target.value)}
                    maxLength={60}
                    className="h-8 px-2.5 rounded border border-blue-500 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => handleRename(k.id)}
                    className="h-8 px-2.5 rounded bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="h-8 px-2 rounded border border-slate-300 dark:border-slate-700 text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <>
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      isConnected ? 'bg-emerald-500' : 'bg-amber-400'
                    }`}
                  />
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {displayName}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(k.id);
                      setEditLabel(displayName);
                    }}
                    className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title="Rename AI Connector"
                    aria-label={`Rename ${displayName}`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}

              <span
                className={`text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded ${
                  k.tier === 'master_dev'
                    ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300'
                    : 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                }`}
              >
                {k.tier === 'master_dev' ? 'Master Dev' : 'Content AI'}
              </span>

              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-cyan-50 text-[#007DA8] dark:bg-cyan-950/50 dark:text-[#01E8FC]">
                {(() => {
                  const keyScope = k.tabScope || 'all';
                  const sc = scopeOptions.find((o) => o.scope === keyScope);
                  if (sc) return sc.pathSlug ? `/api/mcp/${sc.pathSlug}` : 'All Scopes (/api/mcp)';
                  const legacyPathMap: Record<string, string> = {
                    jobs_govt: '/api/mcp/jobs-govt (Legacy -> Unified Jobs)',
                    jobs_private: '/api/mcp/jobs-private (Legacy -> Unified Jobs)',
                    jobs_apprenticeship: '/api/mcp/jobs-apprenticeship (Legacy -> Unified Jobs)',
                    current_affairs: '/api/mcp/current-affairs (Legacy -> Exam Prep)',
                    exam_subjects: '/api/mcp/exam-subjects (Legacy -> Exam Prep)',
                  };
                  return legacyPathMap[keyScope] || `/api/mcp/${keyScope}`;
                })()}
              </span>

              {(k.reportedClientInfo || k.lastModelName) && (
                <span
                  data-testid={`detected-model-badge-${k.id}`}
                  className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                >
                  Model: {k.reportedClientInfo || normalizeAiModelName(k.lastModelName || '')}
                </span>
              )}

              <span
                className={`text-[11px] font-medium px-2 py-0.5 rounded ${
                  k.expiresAt
                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                }`}
              >
                {k.expiresAt
                  ? `Expires ${formatSafeDate(k.expiresAt, 'en')}`
                  : 'Persistent Until Revoked'}
              </span>
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap gap-x-4 gap-y-1">
              {isConnected ? (
                <>
                  <span>
                    Connected:{' '}
                    <strong className="text-emerald-700 dark:text-emerald-400">
                      {formatSafeDate(k.connectedAt || k.lastUsedAt || k.createdAt, 'en')}
                    </strong>
                  </span>
                  <span title="Auto-resets to 0 every midnight IST (00:00 IST)">
                    Today&apos;s Calls:{' '}
                    <strong className="tabular-nums text-[#007DA8] dark:text-[#01E8FC]">
                      {k.dailyCalls ?? 0}
                    </strong>{' '}
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                      (Total: {k.totalCalls})
                    </span>
                  </span>
                  <span>
                    Last Active:{' '}
                    <strong className="tabular-nums text-slate-700 dark:text-slate-200">
                      {formatIstDateTime(k.lastUsedAt)}
                    </strong>
                  </span>
                  {(k.reportedClientInfo || k.lastModelName) && (
                    <span>
                      Detected AI Client:{' '}
                      <strong className="text-slate-700 dark:text-slate-200">
                        {k.reportedClientInfo || normalizeAiModelName(k.lastModelName || '')}
                      </strong>
                    </span>
                  )}
                </>
              ) : (
                <span>
                  Created {formatSafeDate(k.createdAt, 'en')} · Awaiting first MCP handshake or OAuth login
                </span>
              )}
            </div>

            {/* Per-Key Controls: Custom Instructions + NextGenEra Team Member Binding */}
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenInstructionsModal(k)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                  k.customInstructions?.trim()
                    ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {k.customInstructions?.trim() ? 'Edit Custom Instructions (Active)' : 'Custom Instructions'}
                </span>
              </button>

              {/* Multi-Team Member Assignment Picker (supports 1 or multiple team members per AI connection) */}
              {(() => {
                const assignedIds = getAssignedTeamMemberIds(k);
                const assignedProfiles = assignedIds
                  .map((id) => NEXTGENERA_TEAM_DIRECTORY.find((tm) => tm.id === id))
                  .filter(Boolean);
                const isPickerOpen = openTeamPickerKeyId === k.id;
                return (
                  <div className="relative">
                    <button
                      type="button"
                      data-testid={`team-picker-btn-${k.id}`}
                      disabled={savingTeamKeyId === k.id}
                      onClick={() => setOpenTeamPickerKeyId(isPickerOpen ? null : k.id)}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                        assignedProfiles.length > 0
                          ? 'border-cyan-300 dark:border-cyan-800 bg-cyan-50/90 dark:bg-cyan-950/40 text-[#007DA8] dark:text-[#01E8FC]'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-100/90 dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {assignedProfiles.length === 0
                          ? 'Assign Team Members (0)'
                          : assignedProfiles.length === 1
                            ? `Team: ${assignedProfiles[0]!.name} (${assignedProfiles[0]!.code})`
                            : `Teams (${assignedProfiles.length}): ${assignedProfiles.map((p) => p!.code).join(', ')}`}
                      </span>
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isPickerOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {isPickerOpen && (
                      <div
                        data-testid={`team-picker-menu-${k.id}`}
                        className="mt-1.5 w-72 sm:w-80 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 shadow-xl space-y-2 z-20"
                      >
                        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                            Multi-Team Binding ({assignedIds.length} selected)
                          </span>
                          <button
                            type="button"
                            onClick={() => setOpenTeamPickerKeyId(null)}
                            className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-[10.5px] leading-snug text-slate-500 dark:text-slate-400">
                          एक AI पर कई टीम मेंबर चुनें — जिस सेक्शन पर काम होगा, उसी का सही मेंबर लाइव बैनर व 30-मिनट Online दिखेगा।
                        </p>
                        <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
                          {NEXTGENERA_TEAM_DIRECTORY.map((tm) => {
                            const checked = assignedIds.includes(tm.id);
                            return (
                              <label
                                key={tm.id}
                                className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs cursor-pointer transition-colors ${
                                  checked
                                    ? 'bg-cyan-50 dark:bg-cyan-950/50 text-slate-900 dark:text-white font-bold'
                                    : 'hover:bg-slate-50 dark:hover:bg-slate-900 text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={savingTeamKeyId === k.id}
                                  onChange={() => handleToggleTeamMember(k.id, assignedIds, tm.id)}
                                  className="h-3.5 w-3.5 rounded border-slate-300 text-[#007DA8] focus:ring-[#007DA8]"
                                />
                                <span className="truncate flex-1">{tm.name}</span>
                                <span className="shrink-0 font-mono text-[10px] text-slate-400">{tm.code}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* v2.5.0: 1-Schedule-1-Team-Member Binding Button */}
              {(() => {
                const bindingsCount = Array.isArray(k.scheduleMemberBindings)
                  ? k.scheduleMemberBindings.length
                  : 0;
                const isScheduleOpen = openScheduleKeyId === k.id;
                return (
                  <button
                    type="button"
                    data-testid={`schedule-binding-btn-${k.id}`}
                    onClick={() => handleOpenScheduleBindings(k)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                      bindingsCount > 0 || isScheduleOpen
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                    <span>1-Schedule-1-Member ({bindingsCount})</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isScheduleOpen ? 'rotate-180' : ''}`} />
                  </button>
                );
              })()}
            </div>

            {/* Expandable 1-Schedule-1-Team-Member Binding Editor */}
            {openScheduleKeyId === k.id && (
              <div
                data-testid={`schedule-binding-panel-${k.id}`}
                className="mt-3 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/35 dark:bg-emerald-950/20 p-3.5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                      1-Schedule → 1-Team-Member Binding (Instant Online + Manager Timeliness)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      हर Schedule को ठीक 1 Team Member और तय IST समय से जोड़ें — वही 1 Member तुरंत Online दिखेगा और Manager AI देरी/Missed ट्रैक करेगा।
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddScheduleRow}
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Add Schedule
                  </button>
                </div>

                {scheduleDrafts.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No schedules configured. Click &ldquo;Add Schedule&rdquo; to bind a schedule to 1 team member.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {scheduleDrafts.map((row, idx) => (
                      <div
                        key={row.id}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 items-center"
                      >
                        <input
                          type="text"
                          value={row.scheduleCode}
                          onChange={(e) =>
                            setScheduleDrafts((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, scheduleCode: e.target.value } : r))
                            )
                          }
                          placeholder="SCH-01"
                          aria-label="Schedule Code"
                          className="sm:col-span-2 h-8 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 font-mono text-xs font-bold text-slate-900 dark:text-white"
                        />
                        <input
                          type="text"
                          value={row.scheduleTitle}
                          onChange={(e) =>
                            setScheduleDrafts((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, scheduleTitle: e.target.value } : r))
                            )
                          }
                          placeholder="Schedule Title"
                          aria-label="Schedule Title"
                          className="sm:col-span-3 h-8 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 text-xs text-slate-900 dark:text-white"
                        />
                        <input
                          type="time"
                          value={row.expectedTimeIst}
                          onChange={(e) =>
                            setScheduleDrafts((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, expectedTimeIst: e.target.value } : r))
                            )
                          }
                          aria-label="Expected IST Time"
                          className="sm:col-span-2 h-8 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 font-mono text-xs text-slate-900 dark:text-white"
                        />
                        <select
                          value={row.teamMemberId}
                          onChange={(e) =>
                            setScheduleDrafts((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, teamMemberId: e.target.value } : r))
                            )
                          }
                          aria-label="Bound Team Member"
                          className="sm:col-span-2 h-8 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-1.5 text-xs text-slate-900 dark:text-white"
                        >
                          {NEXTGENERA_TEAM_DIRECTORY.map((tm) => (
                            <option key={tm.id} value={tm.id}>
                              {tm.name} ({tm.code})
                            </option>
                          ))}
                        </select>
                        <select
                          value={row.sectionHint || 'general'}
                          onChange={(e) =>
                            setScheduleDrafts((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, sectionHint: e.target.value as PortalSectionKey } : r
                              )
                            )
                          }
                          aria-label="Section Hint"
                          className="sm:col-span-2 h-8 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-1.5 text-xs text-slate-900 dark:text-white"
                        >
                          <option value="current_affairs">Current Affairs</option>
                          <option value="jobs">Jobs Desk</option>
                          <option value="exam_prep">Exam Prep</option>
                          <option value="videos">Videos</option>
                          <option value="modules">Modules</option>
                          <option value="general">General</option>
                        </select>
                        <div className="sm:col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => setScheduleDrafts((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Remove schedule binding"
                            className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setOpenScheduleKeyId(null)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={savingSchedulesKeyId === k.id}
                    onClick={() => handleSaveScheduleBindings(k.id)}
                    className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-60 cursor-pointer"
                  >
                    {savingSchedulesKeyId === k.id ? 'Saving...' : 'Save Schedule Bindings'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isConfirmingRevoke ? (
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-red-300 dark:border-red-900 bg-red-50/80 dark:bg-red-950/40 px-2.5 py-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] text-red-700 dark:text-red-300 font-semibold">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  Permanent kill (cannot reconnect)?
                </span>
                <button
                  type="button"
                  onClick={() => handleRevoke(k.id)}
                  className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                >
                  Terminate Forever
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRevokeId(null)}
                  className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmRevokeId(k.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {isConnected ? 'Permanent Terminate' : 'Revoke Key'}
              </button>
            )}
          </div>
        </div>

        {/* Dedicated Reusable `6. Bearer Token` Bar (Protected by Owner PIN session, destroyed on Revoke) */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <KeyRound className="w-3 h-3 text-[#007DA8] dark:text-[#38bdf8] shrink-0" />
              <span>6. Bearer Token</span>
              <span className="normal-case font-normal text-slate-400 dark:text-slate-500">
                (for OAuth re-auth / MCP header)
              </span>
            </div>
            {hasVaultToken ? (
              <div
                data-testid={`bearer-token-value-${k.id}`}
                className="text-xs font-mono text-slate-900 dark:text-slate-100 break-all sm:truncate mt-0.5 select-all"
              >
                {isRevealed ? revealedTokens[k.id] : previewMask}
              </div>
            ) : (
              <div className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                Legacy key created before v1.5.1 — click Refresh once to enable reusable 6. Bearer Token copy.
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {hasVaultToken ? (
              <>
                <button
                  type="button"
                  disabled={isLoadingBearer}
                  onClick={() => handleToggleRevealBearer(k.id)}
                  aria-label={
                    isRevealed
                      ? `Hide 6. Bearer Token for ${displayName}`
                      : `Show 6. Bearer Token for ${displayName}`
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                >
                  {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {isLoadingBearer ? 'Loading...' : isRevealed ? 'Hide' : 'Show'}
                </button>
                <button
                  type="button"
                  disabled={isLoadingBearer}
                  onClick={() => handleCopySavedBearer(k.id)}
                  aria-label={`Copy 6. Bearer Token for ${displayName}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#007DA8] hover:bg-[#006285] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {copiedField === `saved_bearer_${k.id}` ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedField === `saved_bearer_${k.id}` ? 'Copied!' : 'Copy 6. Bearer Token'}
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={isRotatingBearer}
                onClick={() => handleRotateBearer(k.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRotatingBearer ? 'animate-spin' : ''}`} />
                {isRotatingBearer ? 'Enabling...' : 'Enable Reusable 6. Bearer Token'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Zero-Re-Auth Permanent Persistence Shield Card (PC & Mobile Responsive) */}
      <section
        data-testid="auth-persistence-shield"
        className={`rounded-xl border p-4 sm:p-5 ${
          authPersistence?.coldStartProof
            ? 'border-emerald-300 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/25'
            : 'border-amber-300 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/25'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Shield
                className={`w-4 h-4 shrink-0 ${
                  authPersistence?.coldStartProof
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {authPersistence?.coldStartProof
                  ? 'Zero-Re-Auth Cloud Run Cold-Start Shield: ACTIVE'
                  : 'One-Time Free Step to Stop 25-Min Cloud Run Re-Auth Forever'}
              </h3>
              <span
                className={`text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded font-bold ${
                  authPersistence?.coldStartProof
                    ? 'bg-emerald-600 text-white'
                    : 'bg-amber-600 text-white'
                }`}
              >
                {authPersistence?.coldStartProof ? '100% Persistent' : 'Action Recommended'}
              </span>
            </div>

            {authPersistence?.coldStartProof ? (
              <p className="text-xs text-emerald-900/90 dark:text-emerald-200/90 leading-relaxed">
                Stateless v2 HMAC tokens ({authPersistence.signingSource}) + Perpetual Non-Rotating Refresh Tokens are active. Even if Cloud Run scales to zero after 25–30 minutes idle, connected AI models stay authorized automatically until you click <strong>Permanent Terminate</strong>.
              </p>
            ) : (
              <p className="text-xs text-amber-950/90 dark:text-amber-200/90 leading-relaxed">
                Stateless v2 tokens &amp; Perpetual Non-Rotating Refresh are already active! To ensure AI models <strong>NEVER ask to re-authorize after 25–30 min Cloud Run sleep/cold-start</strong>, add a free secret named <code className="font-mono font-bold px-1 py-0.5 rounded bg-amber-200/70 dark:bg-amber-900/60">OWNER_SESSION_SECRET</code> in <strong>AI Studio → Settings → Secrets</strong> (100% Free) and redeploy once.
              </p>
            )}

            <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <span>✓ Stateless v2 HMAC Tokens</span>
              <span>✓ Perpetual Non-Rotating Refresh (No 10-Session Eviction)</span>
              <span>✓ Instant Permanent Terminate Blocklist</span>
            </div>
          </div>

          {!authPersistence?.coldStartProof && (
            <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2 shrink-0">
              <button
                type="button"
                onClick={handleGenerateFreeEnvSecret}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                {copiedField === 'env_secret' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <KeyRound className="w-3.5 h-3.5" />
                )}
                {copiedField === 'env_secret'
                  ? 'Secret Copied!'
                  : 'Generate & Copy Free Secret'}
              </button>
              {suggestedEnvSecret && (
                <div className="flex items-center gap-1.5 rounded-md border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 px-2.5 py-1 max-w-full">
                  <code className="text-[11px] font-mono text-slate-800 dark:text-slate-200 truncate max-w-[210px] select-all">
                    {suggestedEnvSecret}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText('env_secret', suggestedEnvSecret)}
                    className="p-1 text-slate-500 hover:text-amber-700 dark:hover:text-amber-300 cursor-pointer"
                    aria-label="Copy generated OWNER_SESSION_SECRET"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 6-Option Ready-Made Connector Generator */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              Unified Per-Tab AI Connector Generator
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Generate clean MCP + OAuth 2.1 PKCE endpoints split into 7 unified scopes (All, Dashboard, Unified Jobs, Unified Exam Prep, Videos, Modules &amp; Owner Supervisor Quality Oversight) with strict v2.4 auto-onboarding backend instructions.
            </p>
          </div>
          <span className="text-xs font-mono uppercase tracking-wider px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {activeScopedToolCount} / {mcpToolCount} Tools · {previewEndpointPath}
          </span>
        </div>

        {/* Base URL Selector: Published Canonical Domain vs Current Host */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 min-w-0">
            <Globe className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400" />
            <span className="font-semibold">Endpoint Preview:</span>
            <code className="font-mono text-blue-700 dark:text-blue-400 truncate">
              {(useCanonicalDomain ? effectiveCanonical : currentOrigin || effectiveCanonical) + previewEndpointPath}
            </code>
          </div>
          <div className="inline-flex rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setUseCanonicalDomain(true)}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                useCanonicalDomain
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Published Domain
            </button>
            <button
              type="button"
              onClick={() => setUseCanonicalDomain(false)}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                !useCanonicalDomain
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Current Host
            </button>
          </div>
        </div>

        <form onSubmit={handleGenerate} className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
          <div className="md:col-span-3">
            <label
              htmlFor="owner-connector-label"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5"
            >
              Custom AI Name
            </label>
            <input
              id="owner-connector-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Gemini Unified Jobs / Owner Supervisor AI"
              maxLength={60}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="owner-connector-scope"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5"
            >
              MCP Scope (7 Unified)
            </label>
            <select
              id="owner-connector-scope"
              data-testid="owner-connector-scope-select"
              value={tabScope}
              onChange={(e) => setTabScope(e.target.value as McpTabScope)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {scopeOptions.map((opt) => {
                const count = mcpToolCountsByScope?.[tier]?.[opt.scope];
                return (
                  <option key={opt.scope} value={opt.scope}>
                    {opt.labelEn}{typeof count === 'number' ? ` (${count} tools)` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="owner-connector-tier"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5"
            >
              Access Tier
            </label>
            <select
              id="owner-connector-tier"
              value={tier}
              onChange={(e) => setTier(e.target.value as ApiKeyTier)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="content_ai">Content AI (Publishing)</option>
              <option value="master_dev">Master Dev (Full Control + Rollback)</option>
            </select>
          </div>

          <div className="md:col-span-1.5 md:col-span-1">
            <label
              htmlFor="owner-connector-expiry"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5"
            >
              Validity
            </label>
            <select
              id="owner-connector-expiry"
              value={expiryHours}
              onChange={(e) => setExpiryHours(e.target.value)}
              className="w-full h-10 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="0">Always</option>
              <option value="24">24h</option>
              <option value="168">7d</option>
              <option value="720">30d</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={creating}
              className="w-full h-10 inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {creating ? 'Generating...' : 'Generate'}
            </button>
          </div>
        </form>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          {selectedScopeMeta.descriptionEn}
        </p>

        {/* Newly Generated 6-Option Credential Box */}
        {generated && (
          <div className="mt-5 rounded-xl border-2 border-emerald-500/40 bg-emerald-50/60 dark:bg-emerald-950/25 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                  Ready-Made Connector Credentials (OAuth Secret shown once · 6. Bearer Token stays copyable below)
                </p>
                <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">
                  Once connected, this AI stays persistently linked across restarts until you revoke it. You can also reveal/copy 6. Bearer Token anytime in Connected AI Models below.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      'all_6',
                      connectorFields.map((f) => `${f.label}: ${f.value}`).join('\n')
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                >
                  {copiedField === 'all_6' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedField === 'all_6' ? 'Copied All' : 'Copy All'}
                </button>
                <button
                  type="button"
                  onClick={() => setGenerated(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Dismiss generated credentials"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {connectorFields.map((field) => (
                <div
                  key={field.id}
                  className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-white dark:bg-slate-900 p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {field.label}
                    </div>
                    <div className="text-xs font-mono text-slate-900 dark:text-slate-100 truncate mt-0.5">
                      {field.value}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(field.id, field.value)}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {copiedField === field.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedField === field.id ? 'Copied' : 'Copy'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Connected AI Models List — ONLY actually connected AI models */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-600" />
              Connected AI Models ({connectedKeys.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Persistent OAuth &amp; MCP connections survive restarts until you terminate them. Reveal or copy <strong>6. Bearer Token</strong> anytime if an AI client ever asks to re-authorize. Terminating permanently blocks every token and client.
            </p>
          </div>
        </div>

        {connectedKeys.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            No AI models have connected yet. Generate credentials above and complete your first MCP or OAuth handshake from ChatGPT, Claude, Gemini, Vibe, or Grok.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {connectedKeys.map((k) => renderKeyRow(k, true))}
          </div>
        )}

        {/* Collapsible Pending Generated Keys Tray */}
        {pendingKeys.length > 0 && (
          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setPendingTrayOpen((open) => !open)}
              className="flex w-full items-center justify-between rounded-lg bg-slate-50 dark:bg-slate-900/70 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-amber-500" />
                Pending Generated Keys — Awaiting First Connection ({pendingKeys.length})
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${pendingTrayOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {pendingTrayOpen && (
              <div className="mt-2 divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 px-3.5">
                {pendingKeys.map((k) => renderKeyRow(k, false))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Step-by-Step Setup Guides + Ready-to-Copy AI Prompts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2 mb-3">
            <Link2 className="w-4 h-4 text-blue-600" />
            Step-by-Step AI Connection Guide
          </h3>
          <div className="flex flex-wrap gap-1.5 mb-4">
            {AI_GUIDES.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setActiveGuide(g.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  activeGuide === g.id
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {g.name.split(' ')[0]}
              </button>
            ))}
          </div>
          {AI_GUIDES.filter((g) => g.id === activeGuide).map((g) => (
            <div key={g.id} className="space-y-2.5">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{g.name}</div>
              <ol className="space-y-2 text-xs text-slate-600 dark:text-slate-300 list-decimal list-inside leading-relaxed">
                {g.steps.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ol>
            </div>
          ))}
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-600" />
              Ready-to-Copy AI Prompt Templates
            </h3>
            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setPromptLang('hi')}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${
                  promptLang === 'hi'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                हिंदी प्रॉम्प्ट
              </button>
              <button
                type="button"
                onClick={() => setPromptLang('en')}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${
                  promptLang === 'en'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                English
              </button>
            </div>
          </div>
          <div className="space-y-3">
            {PROMPT_TEMPLATES.map((tpl) => {
              const title = promptLang === 'hi' ? tpl.titleHi : tpl.titleEn;
              const prompt = promptLang === 'hi' ? tpl.promptHi : tpl.promptEn;
              return (
                <div
                  key={tpl.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 min-w-0">
                      <Terminal className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                      <span className="break-words">{title}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(`tpl_${tpl.id}_${promptLang}`, prompt)}
                      data-testid={`copy-prompt-${tpl.id}`}
                      className="inline-flex shrink-0 items-center gap-1 px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
                    >
                      {copiedField === `tpl_${tpl.id}_${promptLang}` ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      {copiedField === `tpl_${tpl.id}_${promptLang}` ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-line break-words max-h-48 overflow-y-auto pr-1">
                    {prompt}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Per-Key Custom Instructions Editor Modal */}
      {instructionModalKey && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Custom Instructions for ${instructionModalKey.label}`}
        >
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0f172a] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70">
              <div className="min-w-0">
                <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span className="truncate">Custom Instructions — {instructionModalKey.label}</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Delivered as Mandatory First-Read on every MCP connection &amp; first tool call. Immutable portal safety &amp; anti-fake-PDF guards always stay active.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInstructionModalKey(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <textarea
                value={instructionDraft}
                onChange={(e) => setInstructionDraft(e.target.value)}
                rows={10}
                maxLength={6000}
                placeholder={`Example:\n1. हमेशा Bihar (BPSC, BSSC, CSBC, BTSC) और Railway RRB भर्तियों को पहली प्राथमिकता दें।\n2. हर जॉब आर्टिकल आसान हिंदी देवनागरी + English मिक्स में लिखें और Official Syllabus का लिंक अनिवार्य रूप से जोड़ें।\n3. कभी भी bare homepage को Notification PDF न लिखें।`}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-3 text-sm text-slate-900 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Layered ON TOP of built-in backend guardrails (cannot disable security/anti-404 checks).</span>
                <span className="tabular-nums">{instructionDraft.length} / 6000</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70">
              <button
                type="button"
                disabled={savingInstructions || !instructionDraft.trim()}
                onClick={() => setInstructionDraft('')}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                Clear Text
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInstructionModalKey(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingInstructions}
                  onClick={handleSaveInstructions}
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {savingInstructions ? 'Saving...' : 'Save Custom Instructions'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
