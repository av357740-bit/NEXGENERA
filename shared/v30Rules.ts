import type { JobPost, JobPostType, JobSector, LanguageMode } from './types';

// ============================================================================
// 1. JOBS v3.0: 48-HOUR AUTOMATIC "NEW" TAG & UNIVERSAL LATEST UPDATES MIRRORING
// ============================================================================

export const JOB_NEW_BADGE_HOURS = 48;
export const JOB_NEW_BADGE_MS = JOB_NEW_BADGE_HOURS * 60 * 60 * 1000;

/**
 * Returns true ONLY when the job was published/created/promoted within the last 48 hours (2 days max).
 * Automatically expires cleanly after 48 hours with zero manual cleanup!
 */
export function isJobNewWithin48Hours(
  job: Partial<Pick<JobPost, 'publishedAt' | 'createdAt' | 'promotedFromUpcomingAt' | 'updatedAt'>>,
  now: Date | number = Date.now()
): boolean {
  const nowMs = typeof now === 'number' ? now : now.getTime();
  const candidates = [job.promotedFromUpcomingAt, job.publishedAt, job.createdAt]
    .map((v) => (v ? Date.parse(v) : NaN))
    .filter((ms) => Number.isFinite(ms));

  const referenceMs = candidates.length > 0 ? Math.max(...candidates) : Date.parse(job.updatedAt || '');
  if (!Number.isFinite(referenceMs)) return false;
  const ageMs = nowMs - referenceMs;
  // Allow slight future clock skew up to 15 minutes
  return ageMs >= -15 * 60 * 1000 && ageMs <= JOB_NEW_BADGE_MS;
}

/**
 * v3.0 Universal Mirroring Rule across ALL 4 Sectors (Govt, Private, Technical, Apprenticeship):
 * Every sub-tab update EXCEPT `last_date_soon` mirrors into `latest_job` (Latest Updates),
 * displaying a clean source category badge so users never miss any update!
 */
export function isMirroredIntoLatestUpdates(type: JobPostType): boolean {
  return type !== 'last_date_soon';
}

export interface JobSourceCategoryTagMeta {
  label: string;
  labelHi: string;
  className: string;
}

export function getJobSourceCategoryTag(
  job: Pick<JobPost, 'type'> & Partial<Pick<JobPost, 'sourceCategoryTag' | 'applicationMode' | 'sector'>>
): JobSourceCategoryTagMeta {
  if (job.sourceCategoryTag && job.sourceCategoryTag.trim()) {
    const clean = job.sourceCategoryTag.trim();
    return { label: clean, labelHi: clean, className: 'live-tag-cyan' };
  }
  switch (job.type) {
    case 'new_recruitment':
      return { label: 'New Recruitment', labelHi: 'New Recruitment', className: 'live-tag-emerald' };
    case 'upcoming_recruitment':
      return { label: 'Upcoming Recruitment', labelHi: 'Upcoming Recruitment', className: 'live-tag-amber' };
    case 'offline_jobs':
      return { label: 'Offline Jobs', labelHi: 'Offline Jobs', className: 'live-tag-teal' };
    case 'admit_card':
      return { label: 'Admit Card', labelHi: 'Admit Card', className: 'live-tag-sky' };
    case 'result':
      return { label: 'Result', labelHi: 'Result', className: 'live-tag-violet' };
    case 'answer_key':
      return { label: 'Answer Key', labelHi: 'Answer Key', className: 'live-tag-teal' };
    case 'syllabus':
      return { label: 'Syllabus', labelHi: 'Syllabus', className: 'live-tag-indigo' };
    case 'admission':
      return { label: 'Admission', labelHi: 'Admission', className: 'live-tag-rose' };
    case 'sarkari_yojana':
      return { label: 'Sarkari Yojana', labelHi: 'Sarkari Yojana', className: 'live-tag-emerald' };
    case 'scholarship':
      return { label: 'Scholarship', labelHi: 'Scholarship', className: 'live-tag-purple' };
    case 'certificate':
      return { label: 'Certificate', labelHi: 'Certificate', className: 'live-tag-cyan' };
    case 'latest_blog':
      return { label: 'Blog / Guide', labelHi: 'Blog / Guide', className: 'live-tag-indigo' };
    case 'private_it':
      return { label: 'IT & Software', labelHi: 'IT & Software', className: 'live-tag-sky' };
    case 'private_banking':
      return { label: 'Banking & Finance', labelHi: 'Banking & Finance', className: 'live-tag-emerald' };
    case 'private_remote':
      return { label: 'Remote / WFH', labelHi: 'Remote / WFH', className: 'live-tag-teal' };
    case 'private_walkin':
      return { label: 'Walk-In Drive', labelHi: 'Walk-In Drive', className: 'live-tag-amber' };
    case 'private_fresher':
      return { label: 'Freshers', labelHi: 'Freshers', className: 'live-tag-cyan' };
    case 'private_core':
      return { label: 'Core Engg', labelHi: 'Core Engg', className: 'live-tag-indigo' };
    case 'private_sales':
      return { label: 'Sales & Ops', labelHi: 'Sales & Ops', className: 'live-tag-purple' };
    case 'tech_govt':
      return { label: 'Govt Technical', labelHi: 'Govt Technical', className: 'live-tag-cyan' };
    case 'tech_private':
      return { label: 'Private Tech', labelHi: 'Private Tech', className: 'live-tag-indigo' };
    case 'tech_iti':
      return { label: 'ITI / Technician', labelHi: 'ITI / Technician', className: 'live-tag-teal' };
    case 'tech_diploma':
      return { label: 'Diploma / JE', labelHi: 'Diploma / JE', className: 'live-tag-sky' };
    case 'tech_btech':
      return { label: 'B.Tech / Engg', labelHi: 'B.Tech / Engg', className: 'live-tag-purple' };
    case 'govt_apprenticeship':
      return { label: 'Govt Apprentice', labelHi: 'Govt Apprentice', className: 'live-tag-emerald' };
    case 'private_apprenticeship':
      return { label: 'Private NAPS', labelHi: 'Private NAPS', className: 'live-tag-indigo' };
    case 'apprenticeship_result':
      return { label: 'Merit / Result', labelHi: 'Merit / Result', className: 'live-tag-violet' };
    case 'apprenticeship_guide':
      return { label: 'Stipend Guide', labelHi: 'Stipend Guide', className: 'live-tag-cyan' };
    case 'last_date_soon':
      return { label: 'Last Date Soon', labelHi: 'Last Date Soon', className: 'live-tag-rose' };
    default:
      return { label: 'Latest Update', labelHi: 'Latest Update', className: 'live-tag-cyan' };
  }
}

// ============================================================================
// 2. EXPANDED PAN-INDIA DEPARTMENT (विभाग) CATALOG ACROSS ALL 4 SECTORS
// ============================================================================

export interface DepartmentFacetDef {
  key: string;
  labelEn: string;
  labelHi: string;
  sectors: JobSector[];
  keywords: RegExp;
}

export const EXPANDED_DEPARTMENT_CATALOG: readonly DepartmentFacetDef[] = [
  {
    key: 'railway',
    labelEn: 'Railway (RRB / RRC / RPF)',
    labelHi: 'रेलवे (RRB / RRC / RPF)',
    sectors: ['govt', 'technical', 'apprenticeship'],
    keywords: /\b(railway|rrb|rrc|rpf|rail|irctc|dfccil|metro|dmrc|alp|loco pilot|ntpc|group d|icf|blw|clw|rcf)\b/i,
  },
  {
    key: 'ssc',
    labelEn: 'SSC (CGL / CHSL / MTS / GD / JE)',
    labelHi: 'SSC (CGL / CHSL / MTS / GD / JE)',
    sectors: ['govt', 'technical'],
    keywords: /\b(ssc|staff selection commission|cgl|chsl|mts|ssc gd|ssc je|cpo|stenographer|selection post)\b/i,
  },
  {
    key: 'upsc',
    labelEn: 'UPSC (IAS / NDA / CDS / CAPF / ESE)',
    labelHi: 'UPSC (IAS / NDA / CDS / CAPF)',
    sectors: ['govt', 'technical'],
    keywords: /\b(upsc|union public service|civil services|ias|ips|nda|cds|epfo|ese|cms|geologist)\b/i,
  },
  {
    key: 'banking',
    labelEn: 'Banking & Insurance (IBPS / SBI / RBI / LIC)',
    labelHi: 'बैंकिंग व बीमा (IBPS / SBI / RBI / LIC)',
    sectors: ['govt', 'private', 'apprenticeship'],
    keywords: /\b(bank|banking|ibps|sbi|rbi|nabard|sebi|sidbi|lic|niacl|uiic|aic|hdfc|icici|axis|kotak|fintech|finance|po\b|clerk\b)\b/i,
  },
  {
    key: 'police_capf',
    labelEn: 'Police, CAPF & Paramilitary',
    labelHi: 'पुलिस, CAPF व अर्धसैनिक बल',
    sectors: ['govt'],
    keywords: /\b(police|constable|si\b|sub inspector|daroga|csbc|bpssc|upprpb|crpf|bsf|cisf|itbp|ssb|assam rifles|capf|home guard|jail warder)\b/i,
  },
  {
    key: 'defence',
    labelEn: 'Defence (Army / Navy / Air Force / Agniveer)',
    labelHi: 'रक्षा (आर्मी / नेवी / एयरफोर्स / अग्निवीर)',
    sectors: ['govt', 'technical', 'apprenticeship'],
    keywords: /\b(defence|army|navy|air force|agniveer|afcat|coast guard|icg|cantonment|mes\b|bro\b|ordnance|indian navy|indian army|iaf)\b/i,
  },
  {
    key: 'state_psc',
    labelEn: 'State PSC (BPSC / UPPSC / MPPSC / RPSC / JPSC)',
    labelHi: 'राज्य लोक सेवा आयोग (BPSC / UPPSC / MPPSC / RPSC)',
    sectors: ['govt', 'technical'],
    keywords: /\b(bpsc|uppsc|upsssc|mppsc|rpsc|rssb|rsmssb|jpsc|jssc|hpsc|hssc|ukpsc|uksssc|cgpsc|wbpsc|tnpsc|kpsc|mpsc|gpsc|opsc|appsc|tspsc|state psc|bssc|btsc)\b/i,
  },
  {
    key: 'teaching',
    labelEn: 'Teaching & Education (CTET / KVS / NVS / TRE)',
    labelHi: 'शिक्षक व शिक्षा (CTET / KVS / NVS / TRE)',
    sectors: ['govt', 'private'],
    keywords: /\b(teacher|teaching|ctet|tet|stet|kvs|nvs|dsssb|emrs|bpsc tre|professor|lecturer|assistant professor|tgt|pgt|prt|b\.ed|ugc net|university|school)\b/i,
  },
  {
    key: 'medical_health',
    labelEn: 'Medical, Nursing & Health (AIIMS / NHM / ESIC)',
    labelHi: 'मेडिकल, नर्सिंग व स्वास्थ्य (AIIMS / NHM / ESIC)',
    sectors: ['govt', 'private'],
    keywords: /\b(aiims|nhm|esic|medical|health|nurse|nursing|norcet|anm|gnm|cho\b|pharmacist|doctor|mbbs|paramedical|lab technician|hospital|icmr)\b/i,
  },
  {
    key: 'psu_space_defence_rd',
    labelEn: 'PSU & Space/R&D (ISRO / DRDO / BARC / BHEL / BEL / ONGC)',
    labelHi: 'PSU व स्पेस/रिसर्च (ISRO / DRDO / BARC / BHEL / ONGC)',
    sectors: ['govt', 'technical', 'apprenticeship'],
    keywords: /\b(isro|drdo|barc|bhel|bel\b|ongc|ntpc|gail|sail|hal\b|iocl|hpcl|bpcl|cil\b|coal india|powergrid|pgcil|nhpc|npcil|nlc|nmdc|psu|ecIL|mazagon|mdl|grse|cochin shipyard)\b/i,
  },
  {
    key: 'post_office',
    labelEn: 'India Post / GDS & Communications',
    labelHi: 'डाक विभाग (India Post / GDS)',
    sectors: ['govt'],
    keywords: /\b(india post|post office|gds|gramin dak sevak|postal|ippb|bsnl|mtNL)\b/i,
  },
  {
    key: 'judiciary_court',
    labelEn: 'Judiciary, High Court & Legal',
    labelHi: 'न्यायालय, हाईकोर्ट व विधि विभाग',
    sectors: ['govt'],
    keywords: /\b(high court|supreme court|district court|civil court|judicial|judiciary|judge|law clerk|legal|clat|aibe|court)\b/i,
  },
  {
    key: 'agriculture_forest',
    labelEn: 'Agriculture, Forest & Rural Dev',
    labelHi: 'कृषि, वन एवं ग्रामीण विकास',
    sectors: ['govt'],
    keywords: /\b(agriculture|forest|van rakshak|forester|panchayat|gram sevak|lekhpal|patwari|vdo\b|icar|fci\b|iffco|kribhco|rural)\b/i,
  },
  {
    key: 'it_software_ai',
    labelEn: 'IT, Software, Cloud & AI Tech',
    labelHi: 'IT, सॉफ्टवेयर, क्लाउड व AI टेक',
    sectors: ['private', 'technical'],
    keywords: /\b(it\b|software|developer|engineer|frontend|backend|full stack|devops|cloud|cyber|data science|ai\b|ml\b|tcs|infosys|wipro|hcl|tech mahindra|accenture|cognizant|capgemini|zoho|google|microsoft|amazon|ibm|oracle|nic\b|nielit)\b/i,
  },
  {
    key: 'core_engineering',
    labelEn: 'Core Engineering, Auto & Manufacturing',
    labelHi: 'कोर इंजीनियरिंग, ऑटो व मैन्युफैक्चरिंग',
    sectors: ['private', 'technical', 'apprenticeship'],
    keywords: /\b(mechanical|electrical|civil|electronics|manufacturing|automobile|tata motors|maruti|suzuki|l&t|larsen|mahindra|reliance|adani|siemens|bosch|abb|hero|bajaj|jindal|vedanta|core engineering|plant)\b/i,
  },
  {
    key: 'iti_diploma_trades',
    labelEn: 'ITI, Diploma & Technical Trades',
    labelHi: 'ITI, डिप्लोमा व टेक्निकल ट्रेड्स',
    sectors: ['govt', 'technical', 'apprenticeship'],
    keywords: /\b(iti\b|diploma|polytechnic|fitter|electrician|welder|machinist|turner|wireman|copa|draughtsman|diesel mechanic|technician|junior engineer|\bje\b)\b/i,
  },
  {
    key: 'nats_naps_apprentice',
    labelEn: 'NATS / NAPS & Trade Apprenticeship',
    labelHi: 'NATS / NAPS व ट्रेड अप्रेंटिसशिप',
    sectors: ['apprenticeship', 'technical'],
    keywords: /\b(apprentice|apprenticeship|naps|nats|boAt|trade trainee|act apprentice|stipend)\b/i,
  },
  {
    key: 'remote_wfh_bpo',
    labelEn: 'Remote / WFH, Operations & Support',
    labelHi: 'रिमोट / WFH, ऑपरेशंस व सपोर्ट',
    sectors: ['private'],
    keywords: /\b(remote|wfh|work from home|customer support|operations|sales|marketing|bpo|hr\b|analyst|telecaller|business development)\b/i,
  },
  {
    key: 'schemes_scholarships',
    labelEn: 'Govt Schemes, Scholarships & Admissions',
    labelHi: 'सरकारी योजना, छात्रवृत्ति व प्रवेश',
    sectors: ['govt'],
    keywords: /\b(yojana|scheme|scholarship|nsp\b|pm\s?kisan|ayushman|awas|admission|cuet|neet|jee|polytechnic|iti admission|certificate|ration|pan|aadhaar)\b/i,
  },
] as const;

export function matchJobDepartment(
  job: Partial<Pick<JobPost, 'department' | 'category' | 'organizationEn' | 'organizationHi' | 'titleEn' | 'titleHi' | 'technicalBranch' | 'qualification' | 'type' | 'sector'>>,
  departmentFilter: string
): boolean {
  const clean = String(departmentFilter || '').trim().toLowerCase();
  if (!clean || clean === 'all') return true;

  // Direct match against job.department or job.category
  if (String(job.department || '').trim().toLowerCase() === clean) return true;
  if (String(job.category || '').trim().toLowerCase() === clean) return true;

  const def = EXPANDED_DEPARTMENT_CATALOG.find(
    (d) =>
      d.key === clean ||
      d.labelEn.toLowerCase() === clean ||
      d.labelHi.toLowerCase() === clean
  );

  const hay = [
    job.department,
    job.category,
    job.organizationEn,
    job.organizationHi,
    job.titleEn,
    job.titleHi,
    job.technicalBranch,
    job.qualification,
    job.type,
  ]
    .filter(Boolean)
    .join(' ');

  if (def) {
    return def.keywords.test(hay);
  }
  return hay.toLowerCase().includes(clean);
}

export function inferJobDepartmentKey(
  job: Partial<Pick<JobPost, 'department' | 'category' | 'organizationEn' | 'organizationHi' | 'titleEn' | 'titleHi' | 'technicalBranch' | 'qualification' | 'type' | 'sector'>>
): string {
  if (job.department && EXPANDED_DEPARTMENT_CATALOG.some((d) => d.key === job.department)) {
    return job.department;
  }
  for (const def of EXPANDED_DEPARTMENT_CATALOG) {
    if (matchJobDepartment(job, def.key)) {
      return def.key;
    }
  }
  return String(job.category || 'other').trim().toLowerCase() || 'other';
}

export function getSectorDepartments(sector: JobSector): DepartmentFacetDef[] {
  return EXPANDED_DEPARTMENT_CATALOG.filter((d) => d.sectors.includes(sector));
}

// ============================================================================
// 3. UNIVERSAL MICRO-DATE CAPTION FORMATTER (Bottom of Every Post Card)
// ============================================================================

const SHORT_MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SHORT_MONTHS_HI = ['जन', 'फर', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुल', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'];

export function formatMicroDateCaption(
  rawDate?: string | null,
  lang: LanguageMode = 'mix'
): string | null {
  if (!rawDate) return null;
  const trimmed = String(rawDate).trim();
  if (!trimmed) return null;

  // Handle plain YYYY-MM-DD cleanly in IST without timezone shift
  const plainMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (plainMatch) {
    const year = Number(plainMatch[1]);
    const monthIdx = Number(plainMatch[2]) - 1;
    const day = Number(plainMatch[3]);
    if (monthIdx >= 0 && monthIdx <= 11 && day >= 1 && day <= 31) {
      return lang === 'hi'
        ? `${day} ${SHORT_MONTHS_HI[monthIdx]} ${year}`
        : `${day} ${SHORT_MONTHS_EN[monthIdx]} ${year}`;
    }
  }

  const parsed = Date.parse(trimmed);
  if (!Number.isFinite(parsed)) return null;
  // Convert to IST (+05:30)
  const ist = new Date(parsed + 5.5 * 60 * 60 * 1000);
  const day = ist.getUTCDate();
  const monthIdx = ist.getUTCMonth();
  const year = ist.getUTCFullYear();
  return lang === 'hi'
    ? `${day} ${SHORT_MONTHS_HI[monthIdx]} ${year}`
    : `${day} ${SHORT_MONTHS_EN[monthIdx]} ${year}`;
}

// ============================================================================
// 4. STRICT v3.0 AI GOVERNANCE & MCP INSTRUCTION RULES
// ============================================================================

export const CA_V30_PUBLISH_MIN = 15;
export const CA_V30_PUBLISH_MAX = 20;

export const STRICT_CA_15_TO_20_RULE =
  'MANDATORY v3.0.0 CURRENT AFFAIRS 15–20 ULTRA-HIGH-VALUE EXAM CAP + PRE-WORK CHECKLIST: Before publishing Current Affairs, FIRST complete the Pre-Work Checklist (scan 35–40 verified news items within the last 60 hours across PIB, RBI, ISRO, National, International, Defence, Economy, Science, Polity, Awards & Sports), REJECT all low-value filler/fluff, and publish STRICTLY 15 to 20 ultra-important, deeply researched exam Current Affairs per day — NEVER pad with weak news and NEVER cross 20 unless replacing a weaker item via priority swap!';

export const STRICT_RELATED_PHOTO_RULE =
  'MANDATORY v3.0.0 AUTHENTIC RELATED PHOTO RULE: EVERY published Job, Current Affairs article, Exam Prep Chapter, and Class Note card MUST attach a genuine, direct, UNIQUE, topic-related HTTPS image URL (official board/ministry/PIB/Wikimedia/clean editorial photo). NEVER omit imageUrl, NEVER reuse duplicate generic stock/homepage URLs, and NEVER attach unrelated photos!';

export const STRICT_CONNECTOR_AND_SKILL_READ_RULE =
  'MANDATORY v3.0.0 CONNECTOR & SKILL INSPECTION RULE: At the start of EVERY scheduled run, you MUST actively inspect and open ALL attached MCP connectors AND all bound skills/instructions in your workspace (starting with `portal_whoami_and_rules`, `portal_group_chat_read`, and `portal_get_playbook_memory`) to gather accurate context, latest Owner rules, and real source verification BEFORE publishing anything. If NextGenEra AI Cyber MCP is missing from your bound tools, immediately report "BLOCKED: NextGenEra AI Cyber MCP not bound" with the schedule code so the Owner can rebind it in 1 click.';

export const STRICT_DUAL_SECTION_CHAT_REPORT_RULE =
  'MANDATORY v3.0.0 COMPACT DUAL-SECTION AI CHAT REPORT FORMAT: Whenever you write your run report in chat, NEVER write long prose essays! Always follow this EXACT 2-section format:\n' +
  'TOP HEADER LINE: `NextGenEra AI Cyber · <Schedule Name / Code> · <Category> · <Day, DD MMM YYYY, HH:MM IST> · <Agent / Team Member Name>`\n' +
  'SECTION 1 (Short Structured Report): 4–7 ultra-crisp bullet points listing exact actions completed, items published/updated/promoted, and any warnings fixed.\n' +
  'SECTION 2 (Bottom — Ultra-Short Overall Summary): 1–2 concise lines showing exact totals (e.g., "कुल सारांश: 18 High-Value CA पब्लिश, 2 Upcoming → New Recruitment प्रमोट, 0 एरर — सभी नियम 100% सत्यापित।").';

export const STRICT_UPCOMING_TO_NEW_RECRUITMENT_RULE =
  'MANDATORY v3.2.0 END-TO-END RECRUITMENT LIFECYCLE, SOURCE PROOF, MANDATORY PHOTO & ACTIVE-ONLY AI FOCUS RULE (SERVER-ENFORCED): ' +
  '(1) UPCOMING RECRUITMENT = PRE-NOTIFICATION ONLY + MANDATORY SOURCE PROOF: News, newspaper cuttings, or "coming soon" notices WITHOUT an official recruitment notification PDF go ONLY into `upcoming_recruitment` (NEVER `new_recruitment`), and MUST include `upcomingSourceUrl` (direct HTTPS proof link where you saw the news) + `upcomingSourceLabel` so users can verify the source. ' +
  '(2) OFFICIAL RELEASE -> NEW RECRUITMENT (AUTO-REMOVED FROM UPCOMING): The exact moment the official notification drops (across Govt, Private, Technical, or Apprenticeship), publish as `type: "new_recruitment"` OR call `job_promote_upcoming_to_new_recruitment` / `job_transition_stage(nextType="new_recruitment")` — this AUTOMATICALLY removes it from `upcoming_recruitment` and surfaces it at the TOP of `New Recruitment` + `Latest Updates`. ' +
  '(3) 3-DAY LAST DATE SOON & NON-DESTRUCTIVE EXPIRY: Always pass exact `lastDate` (YYYY-MM-DD). Portal automatically displays a 3-day countdown (`3 दिन शेष` -> `2 दिन शेष` -> `1 दिन शेष` -> `आज अंतिम दिन`). Once expired, portal strips all urgent tags and demotes it cleanly to the bottom — NEVER delete it! ' +
  '(4) STAGE PROGRESSION (ADMIT CARD -> ANSWER KEY -> RESULT OUT -> CBT-2 -> COMPLETED): When Admit Card/Exam City releases, call `job_transition_stage(nextType="admit_card")` (stays tracked in New Recruitment + tops Admit Card & Latest Updates). When Answer Key releases, call `job_transition_stage(nextType="answer_key")` (previous Admit Card record automatically sinks quietly to the bottom of Admit Card box without highlight). When Result declares, call `job_transition_stage(nextType="result", currentExamStage="Result Out")` (tops Latest Updates & highlights back up in New Recruitment with `Result Out` tag). For multi-stage exams (CBT-2 Exam Date / Admit Card / Answer Key / Final Result), pass `currentExamStage` cleanly. ' +
  '(5) COMPLETED RECRUITMENTS (NEVER DELETE, STOP SPENDING AI EFFORT): Once final selection/process ends, call `job_mark_process_completed` (or `job_transition_stage(processCompleted=true)`). The record stays PERMANENTLY archived at the bottom with ZERO active tags, and AI listing tools automatically skip completed jobs by default (`activeOnly=true`) while returning a compact `completedArchiveSummary` count so you focus 100% on active recruitments. ' +
  '(6) STRICT 100% MANDATORY COVER PHOTO: Every new Job/Recruitment publish is HARD-BLOCKED by server if `imageUrl` is empty, a homepage, or a placeholder — ALWAYS attach a verified unique HTTPS department/topic photo!';

export const STRICT_WEEKLY_AUDIT_PROMPT_RULE =
  'MANDATORY v3.1.0 WEEKLY AI AUDIT, AGENT MISTAKE TRACKER & COPYABLE MASTER PROMPT RULE (Supervisor / Monitor AI): Once every week, audit the ENTIRE NextGenEra AI Cyber portal AND all AI agents/schedules: (1) FIRST call `portal_list_weekly_audit_prompts` to inspect resolved prompts (NEVER repeat resolved items!). (2) Log EVERY AI agent mistake/rule-violation caught during the week inside structured `agentMistakes[]` (`agentName`, `mistakeSummary`, `repeatCount`, `affectedArea`). (3) Include ONLY strictly portal-relevant, high-impact bug fixes, UX/mobile fixes, and authentic exam/job/AI-Hub upgrades (ZERO generic fluff or off-topic suggestions!). (4) Submit a clean, actionable, ready-to-copy Developer Master Prompt via `portal_submit_weekly_audit_prompt` so the Owner can 1-click copy and execute it immediately.';

