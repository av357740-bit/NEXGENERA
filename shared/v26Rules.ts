// shared/v26Rules.ts
// Pure, framework-free domain engine for v2.6.0:
// 1. Global Portal-Wide "Last Updated" Timestamp Engine
// 2. 12 Default Multi-Level Exam Board -> Sub-Exam Folders (expandable by AI & Owner)
// 3. 5 Core Mock Test & Quiz Category Folders + Legacy Auto-Classification + Auto-Numbering
// 4. NCERT Textbook Uncropped Floated Media & Styled Side Callout Box Normalizers
// 5. Strict 60-Hour "40 Candidates -> Filter -> Best 20-22" Current Affairs Exam-Relevance Funnel
// 6. Connected AI Governance: Non-Blocking Auto-Attach & Auto-Read Directives + Supervisor Auto-Resolve
// 7. Automated Anti-Fake / Unreleased Job Notification Authenticity Shield

import type {
  AiGroupChatMessage,
  CurrentAffairMockTest,
  ExamBoardFolder,
  MockCategoryFolder,
  NcertCalloutBox,
  NcertMediaBlock,
  SubjectStudyItem,
} from './types';
import { NEXTGENERA_TEAM_DIRECTORY } from './teamDirectory';

// ============================================================================
// 1. GLOBAL PORTAL-WIDE "LAST UPDATED" TIMESTAMP
// ============================================================================

export function computePortalGlobalLastUpdated(
  sectionTimestamps: Record<string, string | null | undefined>
): string | null {
  let latestMs = -1;
  let latestIso: string | null = null;

  for (const val of Object.values(sectionTimestamps)) {
    if (!val || typeof val !== 'string') continue;
    const ms = Date.parse(val);
    if (Number.isFinite(ms) && ms > latestMs) {
      latestMs = ms;
      latestIso = val;
    }
  }
  return latestIso;
}

// ============================================================================
// 2. 12 MULTI-LEVEL EXAM BOARD -> SUB-EXAM FOLDERS (AI & OWNER EXPANDABLE)
// ============================================================================

export function buildDefaultExamBoardFolders(nowIso: string): ExamBoardFolder[] {
  const mk = (
    slug: string,
    shortCode: string,
    titleEn: string,
    titleHi: string,
    descriptionEn: string,
    descriptionHi: string,
    accentColor: string,
    order: number,
    subExams: Array<{ slug: string; shortCode: string; titleEn: string; titleHi: string; descriptionEn?: string; descriptionHi?: string }>
  ): ExamBoardFolder => ({
    id: `board_${slug}`,
    slug,
    shortCode,
    titleEn,
    titleHi,
    descriptionEn,
    descriptionHi,
    accentColor,
    order,
    isSystem: true,
    subExams: subExams.map((se, idx) => ({
      id: `subexam_${slug}_${se.slug}`,
      slug: se.slug,
      shortCode: se.shortCode,
      titleEn: se.titleEn,
      titleHi: se.titleHi,
      descriptionEn: se.descriptionEn,
      descriptionHi: se.descriptionHi,
      order: idx + 1,
      createdBy: 'system',
      createdAt: nowIso,
      updatedAt: nowIso,
    })),
    createdBy: 'system',
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  return [
    mk(
      'railway',
      'RAILWAY',
      'Railway (RRB / RPF)',
      'रेलवे (RRB / RPF)',
      'ALP, Technician, Group D, NTPC, RPF Constable/SI & RRB JE exam-targeted chapters.',
      'ALP, Technician, Group D, NTPC, RPF और RRB JE परीक्षाओं के अनुसार अध्याय।',
      '#007DA8',
      1,
      [
        { slug: 'rrb-alp', shortCode: 'RRB ALP', titleEn: 'RRB ALP (Assistant Loco Pilot)', titleHi: 'RRB ALP (सहायक लोको पायलट)' },
        { slug: 'rrb-group-d', shortCode: 'GROUP D', titleEn: 'RRB Group D (Level-1)', titleHi: 'RRB Group D (लेवल-1)' },
        { slug: 'rrb-technician', shortCode: 'TECHNICIAN', titleEn: 'RRB Technician Grade I & III', titleHi: 'RRB Technician ग्रेड I व III' },
        { slug: 'rrb-ntpc', shortCode: 'RRB NTPC', titleEn: 'RRB NTPC (Graduate & UG)', titleHi: 'RRB NTPC (ग्रेजुएट व इंटर)' },
        { slug: 'rpf-constable-si', shortCode: 'RPF', titleEn: 'RPF Constable & Sub-Inspector', titleHi: 'RPF कांस्टेबल एवं SI' },
        { slug: 'rrb-je', shortCode: 'RRB JE', titleEn: 'RRB Junior Engineer (JE)', titleHi: 'RRB जूनियर इंजीनियर (JE)' },
      ]
    ),
    mk(
      'ssc',
      'SSC',
      'SSC (Staff Selection Commission)',
      'SSC (कर्मचारी चयन आयोग)',
      'CGL, CHSL, GD Constable, MTS, CPO, Selection Post & SSC JE syllabus chapters.',
      'CGL, CHSL, GD Constable, MTS, CPO एवं SSC JE परीक्षा-वार अध्याय।',
      '#2563EB',
      2,
      [
        { slug: 'ssc-cgl', shortCode: 'SSC CGL', titleEn: 'SSC CGL (Tier-1 & Tier-2)', titleHi: 'SSC CGL (टियर-1 व टियर-2)' },
        { slug: 'ssc-chsl', shortCode: 'SSC CHSL', titleEn: 'SSC CHSL (10+2)', titleHi: 'SSC CHSL (10+2)' },
        { slug: 'ssc-gd', shortCode: 'SSC GD', titleEn: 'SSC GD Constable', titleHi: 'SSC GD कांस्टेबल' },
        { slug: 'ssc-mts', shortCode: 'SSC MTS', titleEn: 'SSC MTS & Havaldar', titleHi: 'SSC MTS एवं हवलदार' },
        { slug: 'ssc-cpo', shortCode: 'SSC CPO', titleEn: 'SSC CPO (Delhi Police & CAPF SI)', titleHi: 'SSC CPO (SI परीक्षा)' },
        { slug: 'ssc-je', shortCode: 'SSC JE', titleEn: 'SSC Junior Engineer (JE)', titleHi: 'SSC जूनियर इंजीनियर (JE)' },
      ]
    ),
    mk(
      'bpsc',
      'BPSC',
      'BPSC & Bihar State Exams',
      'BPSC एवं बिहार राज्य परीक्षाएँ',
      'BPSC CCE, TRE Teacher, BSSC Inter/Graduate Level, Bihar Police & Daroga.',
      'BPSC CCE, TRE शिक्षक, BSSC इंटर/स्नातक स्तर, बिहार पुलिस व दरोगा।',
      '#059669',
      3,
      [
        { slug: 'bpsc-cce', shortCode: 'BPSC CCE', titleEn: 'BPSC Combined Competitive (Prelims/Mains)', titleHi: 'BPSC संयुक्त प्रतियोगिता परीक्षा' },
        { slug: 'bpsc-tre', shortCode: 'BPSC TRE', titleEn: 'BPSC TRE School Teacher', titleHi: 'BPSC TRE शिक्षक भर्ती' },
        { slug: 'bssc-inter-cgl', shortCode: 'BSSC', titleEn: 'BSSC Inter Level & CGL', titleHi: 'BSSC इंटर लेवल एवं CGL' },
        { slug: 'bihar-police-daroga', shortCode: 'BIHAR SI', titleEn: 'Bihar Police Constable & BPSSC Daroga', titleHi: 'बिहार पुलिस कांस्टेबल व दरोगा' },
      ]
    ),
    mk(
      'upsc',
      'UPSC',
      'UPSC (Civil Services & Central)',
      'UPSC (सिविल सेवा एवं केंद्रीय परीक्षाएँ)',
      'UPSC CSE IAS/IPS, CDS, NDA, CAPF AC & EPFO NCERT-anchored chapters.',
      'UPSC CSE, CDS, NDA, CAPF AC एवं EPFO हेतु NCERT आधारित अध्याय।',
      '#7C3AED',
      4,
      [
        { slug: 'upsc-cse', shortCode: 'UPSC CSE', titleEn: 'UPSC CSE (IAS / IPS Prelims)', titleHi: 'UPSC CSE (IAS / IPS प्रारंभिक)' },
        { slug: 'upsc-cds', shortCode: 'CDS', titleEn: 'UPSC CDS (Combined Defence Services)', titleHi: 'UPSC CDS परीक्षा' },
        { slug: 'upsc-nda', shortCode: 'NDA', titleEn: 'UPSC NDA & NA', titleHi: 'UPSC NDA एवं NA' },
        { slug: 'upsc-capf-epfo', shortCode: 'CAPF/EPFO', titleEn: 'UPSC CAPF AC & EPFO', titleHi: 'UPSC CAPF AC एवं EPFO' },
      ]
    ),
    mk(
      'state-police',
      'POLICE',
      'State Police & SI Exams',
      'राज्य पुलिस एवं दरोगा परीक्षाएँ',
      'UP Police, Bihar Police, Delhi Police, MP Police & Rajasthan Police exams.',
      'UP Police, Bihar Police, Delhi Police, MP व Rajasthan पुलिस परीक्षाएँ।',
      '#DC2626',
      5,
      [
        { slug: 'bihar-police-constable', shortCode: 'BIHAR POLICE', titleEn: 'Bihar Police Constable (CSBC)', titleHi: 'बिहार पुलिस कांस्टेबल (CSBC)' },
        { slug: 'up-police-constable-si', shortCode: 'UP POLICE', titleEn: 'UP Police Constable & SI (UPPRPB)', titleHi: 'UP पुलिस कांस्टेबल व SI' },
        { slug: 'delhi-police-constable', shortCode: 'DELHI POLICE', titleEn: 'Delhi Police Constable', titleHi: 'दिल्ली पुलिस कांस्टेबल' },
        { slug: 'mp-rj-police', shortCode: 'MP/RJ POLICE', titleEn: 'MP & Rajasthan Police Constable', titleHi: 'MP एवं राजस्थान पुलिस' },
      ]
    ),
    mk(
      'banking',
      'BANKING',
      'Banking & Insurance (IBPS / SBI / RBI)',
      'बैंकिंग एवं बीमा (IBPS / SBI / RBI)',
      'SBI PO/Clerk, IBPS PO/Clerk/RRB, RBI Assistant & LIC AAO.',
      'SBI PO/Clerk, IBPS PO/Clerk/RRB, RBI Assistant एवं LIC AAO।',
      '#0284C7',
      6,
      [
        { slug: 'sbi-po-clerk', shortCode: 'SBI', titleEn: 'SBI PO & Junior Associate (Clerk)', titleHi: 'SBI PO एवं क्लर्क' },
        { slug: 'ibps-po-clerk', shortCode: 'IBPS', titleEn: 'IBPS PO & Clerk', titleHi: 'IBPS PO एवं क्लर्क' },
        { slug: 'ibps-rrb', shortCode: 'IBPS RRB', titleEn: 'IBPS RRB Officer & Office Assistant', titleHi: 'IBPS RRB ग्रामीण बैंक' },
        { slug: 'rbi-lic', shortCode: 'RBI/LIC', titleEn: 'RBI Assistant / Grade B & LIC', titleHi: 'RBI Assistant एवं LIC' },
      ]
    ),
    mk(
      'defence',
      'DEFENCE',
      'Defence & Agniveer',
      'रक्षा एवं अग्निवीर परीक्षाएँ',
      'Indian Army Agniveer, Airforce X/Y, Navy SSR/MR, Coast Guard & AFCAT.',
      'Army Agniveer, Airforce X/Y, Navy SSR/MR, Coast Guard एवं AFCAT।',
      '#15803D',
      7,
      [
        { slug: 'agniveer-army', shortCode: 'AGNIVEER', titleEn: 'Indian Army Agniveer GD / Technical', titleHi: 'आर्मी अग्निवीर GD / टेक्निकल' },
        { slug: 'airforce-xy', shortCode: 'AIRFORCE', titleEn: 'Indian Airforce Agniveer Vayu (X/Y)', titleHi: 'एयरफोर्स अग्निवीर वायु (X/Y)' },
        { slug: 'navy-ssr-mr', shortCode: 'NAVY', titleEn: 'Indian Navy SSR & MR', titleHi: 'इंडियन नेवी SSR एवं MR' },
        { slug: 'afcat-coast-guard', shortCode: 'AFCAT', titleEn: 'AFCAT & Indian Coast Guard', titleHi: 'AFCAT एवं कोस्ट गार्ड' },
      ]
    ),
    mk(
      'teaching',
      'TEACHING',
      'Teaching (CTET / STET / KVS / DSSSB)',
      'शिक्षक पात्रता (CTET / STET / KVS)',
      'CTET Paper 1 & 2, Bihar STET, UPTET, KVS, NVS & DSSSB PRT/TGT/PGT.',
      'CTET पेपर 1 व 2, बिहार STET, UPTET, KVS, NVS एवं DSSSB।',
      '#D97706',
      8,
      [
        { slug: 'ctet-paper-1-2', shortCode: 'CTET', titleEn: 'CTET Paper-1 & Paper-2', titleHi: 'CTET पेपर-1 एवं पेपर-2' },
        { slug: 'bihar-stet-uptet', shortCode: 'STET/TET', titleEn: 'Bihar STET & UPTET', titleHi: 'बिहार STET एवं UPTET' },
        { slug: 'kvs-nvs-dsssb', shortCode: 'KVS/DSSSB', titleEn: 'KVS, NVS & DSSSB PRT/TGT', titleHi: 'KVS, NVS एवं DSSSB' },
      ]
    ),
    mk(
      'uppsc',
      'UPPSC',
      'UPPSC & UPSSSC (Uttar Pradesh)',
      'UPPSC एवं UPSSSC (उत्तर प्रदेश)',
      'UPPCS Prelims, RO/ARO, UPSSSC PET, Lekhpal & VDO.',
      'UPPCS प्रारंभिक, RO/ARO, UPSSSC PET, लेखपाल एवं VDO।',
      '#B45309',
      9,
      [
        { slug: 'uppcs-ro-aro', shortCode: 'UPPCS', titleEn: 'UPPSC PCS & RO / ARO', titleHi: 'UPPSC PCS एवं RO / ARO' },
        { slug: 'upsssc-pet-lekhpal', shortCode: 'UPSSSC PET', titleEn: 'UPSSSC PET, Lekhpal & VDO', titleHi: 'UPSSSC PET, लेखपाल व VDO' },
      ]
    ),
    mk(
      'jpsc-state-psc',
      'JPSC / PSC',
      'JPSC, JSSC & Other State PSCs',
      'JPSC, JSSC एवं अन्य राज्य PSC',
      'JPSC Civil Services, JSSC CGL, MPPSC, RPSC RAS & UKPSC.',
      'JPSC सिविल सेवा, JSSC CGL, MPPSC, RPSC RAS एवं UKPSC।',
      '#0D9488',
      10,
      [
        { slug: 'jpsc-jssc-cgl', shortCode: 'JPSC/JSSC', titleEn: 'JPSC CSE & JSSC CGL (Jharkhand)', titleHi: 'JPSC एवं JSSC CGL (झारखंड)' },
        { slug: 'mppsc-rpsc-ras', shortCode: 'MPPSC/RAS', titleEn: 'MPPSC & RPSC RAS', titleHi: 'MPPSC एवं RPSC RAS' },
        { slug: 'other-state-psc', shortCode: 'STATE PSC', titleEn: 'All Other State PSC Exams', titleHi: 'अन्य राज्य लोक सेवा आयोग' },
      ]
    ),
    mk(
      'state-ssc',
      'STATE SSC',
      'State Clerk, Patwari & Group C',
      'राज्य क्लर्क, पटवारी एवं ग्रुप-C',
      'High Court Clerk, Patwari, Forest Guard, Civil Court & State Group C.',
      'हाईकोर्ट क्लर्क, पटवारी, वनरक्षक, सिविल कोर्ट एवं राज्य ग्रुप-C।',
      '#4F46E5',
      11,
      [
        { slug: 'civil-high-court', shortCode: 'COURT', titleEn: 'Civil Court & High Court Clerk', titleHi: 'सिविल कोर्ट एवं हाईकोर्ट क्लर्क' },
        { slug: 'patwari-forest-guard', shortCode: 'GROUP C', titleEn: 'Patwari, Forest Guard & Gram Sachiv', titleHi: 'पटवारी, वनरक्षक एवं ग्राम सचिव' },
      ]
    ),
    mk(
      'psu-technical',
      'PSU / ITI',
      'PSU, ITI & Technical Diploma Exams',
      'PSU, ITI एवं टेक्निकल डिप्लोमा परीक्षाएँ',
      'ISRO, DRDO, BARC, BHEL, NTPC, ONGC, Powergrid, BSPHCL & ITI Trade exams.',
      'ISRO, DRDO, BARC, BHEL, ONGC, BSPHCL एवं ITI ट्रेड परीक्षाएँ।',
      '#0369A1',
      12,
      [
        { slug: 'isro-drdo-barc', shortCode: 'ISRO/DRDO', titleEn: 'ISRO, DRDO & BARC Technical', titleHi: 'ISRO, DRDO एवं BARC टेक्निकल' },
        { slug: 'bsphcl-uppcl-iti', shortCode: 'ITI/JE', titleEn: 'BSPHCL, UPPCL & ITI Technician', titleHi: 'BSPHCL, UPPCL एवं ITI टेक्नीशियन' },
      ]
    ),
    mk(
      'iit-jee',
      'IIT-JEE',
      'IIT-JEE (Main & Advanced)',
      'IIT-JEE (मेन एवं एडवांस्ड — इंजीनियरिंग)',
      'NTA JEE Main Paper-1 & IIT JEE Advanced: Class 11–12 NCERT Physics, Chemistry & Mathematics chapters and verified PYQ CBT mocks (+4/-1).',
      'NTA JEE Main व IIT JEE Advanced: कक्षा 11–12 NCERT Physics, Chemistry एवं Mathematics के अध्याय व सत्यापित PYQ CBT मॉक टेस्ट (+4/-1)।',
      '#4F46E5',
      13,
      [
        {
          slug: 'jee-main',
          shortCode: 'JEE MAIN',
          titleEn: 'JEE Main (Paper-1 · B.E./B.Tech)',
          titleHi: 'JEE Main (पेपर-1 · B.E./B.Tech)',
          descriptionEn: '75 Qs (Physics 25, Chemistry 25, Mathematics 25) · 180 min · +4 / -1 marking.',
          descriptionHi: '75 प्रश्न (Physics 25, Chemistry 25, Maths 25) · 180 मिनट · +4 / -1 मार्किंग।',
        },
        {
          slug: 'jee-advanced',
          shortCode: 'JEE ADV',
          titleEn: 'IIT JEE Advanced (Paper 1 & 2)',
          titleHi: 'IIT JEE Advanced (पेपर 1 व 2)',
          descriptionEn: 'Deep conceptual Physics, Chemistry & Mathematics PYQ practice for premier IITs.',
          descriptionHi: 'प्रमुख IIT संस्थानों हेतु गहन कॉन्सेप्चुअल Physics, Chemistry व Maths PYQ अभ्यास।',
        },
      ]
    ),
    mk(
      'neet-ug',
      'NEET UG',
      'NEET UG (Medical Entrance)',
      'NEET UG (मेडिकल — MBBS / BDS / AYUSH)',
      'NTA & NMC aligned Class 11–12 NCERT Physics (45), Chemistry (45) & Biology — Botany + Zoology (90) · 180 Qs / 720 Marks (+4/-1).',
      'NTA व NMC सिलेबस आधारित कक्षा 11–12 NCERT Physics (45), Chemistry (45) एवं Biology (90) · 180 प्रश्न / 720 अंक (+4/-1)।',
      '#059669',
      14,
      [
        {
          slug: 'neet-ug-medical',
          shortCode: 'NEET UG',
          titleEn: 'NEET UG (MBBS / BDS / AYUSH)',
          titleHi: 'NEET UG (MBBS / BDS / AYUSH)',
          descriptionEn: '180 Mandatory Qs (Physics 45, Chemistry 45, Biology 90) · 180 min · 720 Marks.',
          descriptionHi: '180 अनिवार्य प्रश्न (Physics 45, Chemistry 45, Biology 90) · 180 मिनट · 720 अंक।',
        },
        {
          slug: 'aiims-jipmer-pyq',
          shortCode: 'AIIMS PYQ',
          titleEn: 'AIIMS & NEET High-Yield NCERT PYQ',
          titleHi: 'AIIMS व NEET हाई-यील्ड NCERT PYQ',
          descriptionEn: 'High-yield NCERT Biology, Organic Chemistry & Physics assertion-reason PYQs.',
          descriptionHi: 'NCERT Biology, Organic Chemistry व Physics के सबसे महत्वपूर्ण PYQs।',
        },
      ]
    ),
    mk(
      'clat-law',
      'CLAT / LAW',
      'CLAT & Law Entrance (NLUs)',
      'CLAT एवं लॉ एंट्रेंस (NLUs — 5-Year LLB)',
      'Consortium of NLUs passage-based CLAT UG: English, Current Affairs & GK, Legal Reasoning, Logical Reasoning & Quantitative Techniques (120 Qs, +1/-0.25).',
      'NLU CLAT UG पैसेज-आधारित तैयारी: English, Current Affairs & GK, Legal Reasoning, Logical Reasoning व Quantitative Techniques (120 प्रश्न, +1/-0.25)।',
      '#92400E',
      15,
      [
        {
          slug: 'clat-ug',
          shortCode: 'CLAT UG',
          titleEn: 'CLAT UG (5-Year Integrated LLB)',
          titleHi: 'CLAT UG (5-वर्षीय LLB एंट्रेंस)',
          descriptionEn: '120 Passage-Based MCQs across 5 sections · 120 min · +1 / -0.25 marking.',
          descriptionHi: '5 सेक्शन में 120 पैसेज-आधारित MCQ · 120 मिनट · +1 / -0.25 मार्किंग।',
        },
        {
          slug: 'ailet-law',
          shortCode: 'AILET / LAW',
          titleEn: 'AILET (NLU Delhi) & SLAT / MH-CET Law',
          titleHi: 'AILET (NLU दिल्ली) एवं अन्य लॉ एंट्रेंस',
          descriptionEn: 'Legal aptitude, logical reasoning & current legal affairs PYQ sets.',
          descriptionHi: 'लीगल एप्टीट्यूड, लॉजिकल रीज़निंग एवं करंट लीगल अफेयर्स PYQ सेट्स।',
        },
      ]
    ),
  ];
}

export interface BoardSyllabusSubjectLink {
  subjectSlug: string;
  labelEn: string;
  labelHi: string;
  weightageEn: string;
}

export const EXAM_BOARD_SYLLABUS_LINKS: Record<string, BoardSyllabusSubjectLink[]> = {
  'iit-jee': [
    { subjectSlug: 'physics', labelEn: 'Physics (Class 11–12 NCERT)', labelHi: 'भौतिक विज्ञान (Physics)', weightageEn: '25 Qs · 100 Marks' },
    { subjectSlug: 'chemistry', labelEn: 'Chemistry (Physical, Organic, Inorganic)', labelHi: 'रसायन विज्ञान (Chemistry)', weightageEn: '25 Qs · 100 Marks' },
    { subjectSlug: 'mathematics', labelEn: 'Mathematics (Calculus, Algebra, Coordinate)', labelHi: 'गणित (Mathematics)', weightageEn: '25 Qs · 100 Marks' },
  ],
  'neet-ug': [
    { subjectSlug: 'biology', labelEn: 'Biology (Botany 45 + Zoology 45)', labelHi: 'जीव विज्ञान (Biology · 90 Qs)', weightageEn: '90 Qs · 360 Marks' },
    { subjectSlug: 'chemistry', labelEn: 'Chemistry (NCERT Class 11–12)', labelHi: 'रसायन विज्ञान (Chemistry)', weightageEn: '45 Qs · 180 Marks' },
    { subjectSlug: 'physics', labelEn: 'Physics (Mechanics, Optics, Modern)', labelHi: 'भौतिक विज्ञान (Physics)', weightageEn: '45 Qs · 180 Marks' },
  ],
  'clat-law': [
    { subjectSlug: 'polity', labelEn: 'Legal Reasoning & Constitution', labelHi: 'लीगल रीज़निंग व संविधान', weightageEn: '~25% (28–32 Qs)' },
    { subjectSlug: 'current-affairs', labelEn: 'Current Affairs & General Knowledge', labelHi: 'करेंट अफेयर्स एवं GK', weightageEn: '~25% (28–32 Qs)' },
    { subjectSlug: 'reasoning', labelEn: 'Logical Reasoning & Critical Thinking', labelHi: 'लॉजिकल रीज़निंग', weightageEn: '~20% (22–26 Qs)' },
    { subjectSlug: 'mathematics', labelEn: 'Quantitative Techniques (Class 10 DI)', labelHi: 'क्वांटिटेटिव टेक्निक्स (DI)', weightageEn: '~10% (10–14 Qs)' },
  ],
};

// ============================================================================
// 3. 5 CORE MOCK TEST & QUIZ CATEGORY FOLDERS + AUTO-CLASSIFY + AUTO-NUMBERING
// ============================================================================

export function buildDefaultMockCategoryFolders(nowIso: string): MockCategoryFolder[] {
  return [
    {
      id: 'mcat_full_length_exam',
      slug: 'full_length_exam',
      titleEn: 'Full-Length Exam Mock Tests',
      titleHi: 'Full-Length Exam Mock Tests',
      shortLabelEn: 'Full-Length',
      shortLabelHi: 'Full-Length',
      descriptionEn: 'Authentic 60–200 question full-pattern PYQ CBT papers organized inside Board & Exam folders (ALP, NTPC, SSC CGL, Bihar Police...).',
      descriptionHi: 'असली परीक्षा पैटर्न (60–200 प्रश्न) वाले Full-Length PYQ मॉक टेस्ट — Board व Exam फ़ोल्डर में Mock Test - 01, 02... के क्रम में।',
      accentColor: '#007DA8',
      appliesTo: 'both',
      order: 1,
      isSystem: true,
      createdBy: 'system',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'mcat_chapter_wise',
      slug: 'chapter_wise',
      titleEn: 'Chapter-Wise Mock Tests',
      titleHi: 'Chapter-Wise Mock Tests',
      shortLabelEn: 'Chapter-Wise',
      shortLabelHi: 'Chapter-Wise',
      descriptionEn: 'Focused chapter-by-chapter practice sets & quizzes for Physics, Chemistry, Biology, Maths, Reasoning, History, Polity & Economy.',
      descriptionHi: 'प्रत्येक विषय के अध्याय-वार (Chapter-Wise) प्रैक्टिस मॉक टेस्ट और क्विज़।',
      accentColor: '#059669',
      appliesTo: 'both',
      order: 2,
      isSystem: true,
      createdBy: 'system',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'mcat_short_mini',
      slug: 'short_mini',
      titleEn: 'Mini / Short Mock Tests',
      titleHi: 'Mini / Short Mock Tests',
      shortLabelEn: 'Mini / Short',
      shortLabelHi: 'Mini / Short',
      descriptionEn: 'Quick 10–30 question high-speed revision sprints & daily Current Affairs practice tests.',
      descriptionHi: 'तेज़ रिवीज़न के लिए 10–30 प्रश्नों वाले शॉर्ट/मिनी मॉक टेस्ट व दैनिक करंट अफेयर्स अभ्यास।',
      accentColor: '#D97706',
      appliesTo: 'both',
      order: 3,
      isSystem: true,
      createdBy: 'system',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'mcat_exam_oriented_mini',
      slug: 'exam_oriented_mini',
      titleEn: 'Exam-Oriented Mini Mocks',
      titleHi: 'Exam-Oriented Mini Mocks',
      shortLabelEn: 'Exam Mini',
      shortLabelHi: 'Exam Mini',
      descriptionEn: 'Targeted sectional mini-mocks crafted specifically for RRB ALP, SSC CGL, Group D, BPSC & Police high-weightage topics.',
      descriptionHi: 'RRB ALP, SSC CGL, Group D, BPSC व पुलिस के सबसे ज़्यादा पूछे जाने वाले सेक्शन्स के लिए विशेष Exam-Oriented Mini Mocks।',
      accentColor: '#7C3AED',
      appliesTo: 'both',
      order: 4,
      isSystem: true,
      createdBy: 'system',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'mcat_full_length_chapter_wise',
      slug: 'full_length_chapter_wise',
      titleEn: 'Full-Length Chapter-Wise Mocks',
      titleHi: 'Full-Length Chapter-Wise Mocks',
      shortLabelEn: 'Full Chapter-Wise',
      shortLabelHi: 'Full Chapter-Wise',
      descriptionEn: 'Deep 50–100 question mastery marathons covering every PYQ variation from a single high-yield chapter.',
      descriptionHi: 'एक ही महत्वपूर्ण अध्याय के सभी PYQ प्रकारों पर आधारित 50–100 प्रश्नों के गहन Full-Length Chapter-Wise मॉक टेस्ट।',
      accentColor: '#DC2626',
      appliesTo: 'both',
      order: 5,
      isSystem: true,
      createdBy: 'system',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

export function classifyMockTestCategorySlug(
  test: Partial<CurrentAffairMockTest> & { questionCount?: number }
): string {
  const explicit = String(test.mockCategorySlug || test.mockCategory || '').trim().toLowerCase();
  if (explicit === 'full_length' || explicit === 'full_length_exam') return 'full_length_exam';
  if (explicit === 'short_mock' || explicit === 'short_mini' || explicit === 'mini') return 'short_mini';
  if (explicit === 'chapter_wise') return 'chapter_wise';
  if (explicit === 'exam_oriented_mini') return 'exam_oriented_mini';
  if (explicit === 'full_length_chapter_wise') return 'full_length_chapter_wise';
  if (explicit && explicit !== 'all') return explicit; // Preserve custom AI/Owner categories!

  const qCount = test.questionCount ?? test.questions?.length ?? 0;
  const hay = `${test.titleEn || ''} ${test.titleHi || ''} ${test.category || ''}`.toLowerCase();
  if (hay.includes('full-length chapter') || hay.includes('full length chapter') || (test.chapterSlug && qCount >= 40)) {
    return 'full_length_chapter_wise';
  }
  if (hay.includes('exam-oriented mini') || hay.includes('exam mini') || hay.includes('sectional mini')) {
    return 'exam_oriented_mini';
  }
  if (test.isFullLength || test.mockType === 'full_length_exam' || qCount >= 40) {
    return 'full_length_exam';
  }
  if (
    test.chapterSlug ||
    test.mockType === 'subject' ||
    hay.includes('chapter') ||
    (test.subjectSlug && test.subjectSlug !== 'current-affairs' && test.subjectSlug !== 'full-length-exam')
  ) {
    return 'chapter_wise';
  }
  return 'short_mini';
}

export function inferMockBoardAndExam(
  test: Partial<CurrentAffairMockTest>,
  boards: ExamBoardFolder[]
): {
  boardSlug: string;
  boardTitleEn: string;
  boardTitleHi: string;
  examSlug: string;
  examTitleEn: string;
  examTitleHi: string;
} {
  // 1. Respect explicit board + exam group if already stored
  const explicitBoard = String(test.examBoardSlug || '').trim().toLowerCase();
  const explicitExam = String(test.examGroupSlug || '').trim().toLowerCase();

  const hay = `${test.examBoardSlug || ''} ${test.examGroupSlug || ''} ${test.examCode || ''} ${test.examTag || ''} ${test.examGroupTitleEn || ''} ${test.titleEn || ''} ${test.titleHi || ''} ${test.category || ''}`.toLowerCase();

  // Check exact match against known boards & subExams
  for (const board of boards) {
    for (const sub of board.subExams || []) {
      const subClean = sub.slug.replace(/-/g, ' ');
      const shortClean = String(sub.shortCode || '').toLowerCase();
      if (
        (explicitExam && explicitExam === sub.slug) ||
        (shortClean.length >= 3 && hay.includes(shortClean)) ||
        hay.includes(sub.slug) ||
        hay.includes(subClean)
      ) {
        return {
          boardSlug: explicitBoard || board.slug,
          boardTitleEn: test.examBoardTitleEn || board.titleEn,
          boardTitleHi: test.examBoardTitleHi || board.titleHi,
          examSlug: explicitExam || sub.slug,
          examTitleEn: test.examGroupTitleEn || sub.titleEn,
          examTitleHi: test.examGroupTitleHi || sub.titleHi,
        };
      }
    }
  }

  // Keyword heuristics for common Indian exams
  const heuristics: Array<{ match: RegExp; boardSlug: string; examSlug: string; examEn: string; examHi: string }> = [
    { match: /\b(alp|loco pilot)\b/i, boardSlug: 'railway', examSlug: 'rrb-alp', examEn: 'RRB ALP (Assistant Loco Pilot)', examHi: 'RRB ALP (सहायक लोको पायलट)' },
    { match: /\b(group[\s-]*d|level[\s-]*1)\b/i, boardSlug: 'railway', examSlug: 'rrb-group-d', examEn: 'RRB Group D (Level-1)', examHi: 'RRB Group D (लेवल-1)' },
    { match: /\btechnician\b/i, boardSlug: 'railway', examSlug: 'rrb-technician', examEn: 'RRB Technician Grade I & III', examHi: 'RRB Technician ग्रेड I व III' },
    { match: /\bntpc\b/i, boardSlug: 'railway', examSlug: 'rrb-ntpc', examEn: 'RRB NTPC', examHi: 'RRB NTPC' },
    { match: /\brpf\b/i, boardSlug: 'railway', examSlug: 'rpf-constable-si', examEn: 'RPF Constable & SI', examHi: 'RPF कांस्टेबल व SI' },
    { match: /\b(rrb|railway|रेलवे)\b/i, boardSlug: 'railway', examSlug: 'rrb-ntpc', examEn: 'Railway RRB Mixed', examHi: 'रेलवे RRB मिक्स्ड' },
    { match: /\bcgl\b/i, boardSlug: 'ssc', examSlug: 'ssc-cgl', examEn: 'SSC CGL', examHi: 'SSC CGL' },
    { match: /\bchsl\b/i, boardSlug: 'ssc', examSlug: 'ssc-chsl', examEn: 'SSC CHSL', examHi: 'SSC CHSL' },
    { match: /\bssc[\s-]*gd\b/i, boardSlug: 'ssc', examSlug: 'ssc-gd', examEn: 'SSC GD Constable', examHi: 'SSC GD कांस्टेबल' },
    { match: /\bmts\b/i, boardSlug: 'ssc', examSlug: 'ssc-mts', examEn: 'SSC MTS', examHi: 'SSC MTS' },
    { match: /\bssc\b/i, boardSlug: 'ssc', examSlug: 'ssc-cgl', examEn: 'SSC Combined', examHi: 'SSC संयुक्त परीक्षा' },
    { match: /\b(bihar police|csbc|bpssc|daroga|बिहार पुलिस)\b/i, boardSlug: 'state-police', examSlug: 'bihar-police-constable', examEn: 'Bihar Police & Daroga', examHi: 'बिहार पुलिस व दरोगा' },
    { match: /\b(up police|upprpb)\b/i, boardSlug: 'state-police', examSlug: 'up-police-constable-si', examEn: 'UP Police Constable & SI', examHi: 'UP पुलिस कांस्टेबल व SI' },
    { match: /\b(bpsc|bssc|tre)\b/i, boardSlug: 'bpsc', examSlug: 'bpsc-cce', examEn: 'BPSC / BSSC Bihar', examHi: 'BPSC / BSSC बिहार' },
    { match: /\b(upsc|ias|cds|nda|capf)\b/i, boardSlug: 'upsc', examSlug: 'upsc-cse', examEn: 'UPSC CSE / CDS / NDA', examHi: 'UPSC CSE / CDS / NDA' },
    { match: /\b(sbi|ibps|rbi|bank)\b/i, boardSlug: 'banking', examSlug: 'ibps-po-clerk', examEn: 'IBPS / SBI Banking', examHi: 'IBPS / SBI बैंकिंग' },
    { match: /\b(ctet|stet|tet|kvs|dsssb)\b/i, boardSlug: 'teaching', examSlug: 'ctet-paper-1-2', examEn: 'CTET / STET Teaching', examHi: 'CTET / STET शिक्षक' },
    { match: /\b(agniveer|army|airforce|navy|afcat|defence)\b/i, boardSlug: 'defence', examSlug: 'agniveer-army', examEn: 'Defence & Agniveer', examHi: 'रक्षा एवं अग्निवीर' },
    { match: /\b(jee[\s-]*adv|iit[\s-]*jee[\s-]*adv)\b/i, boardSlug: 'iit-jee', examSlug: 'jee-advanced', examEn: 'IIT JEE Advanced', examHi: 'IIT JEE Advanced' },
    { match: /\b(iit[\s-]*jee|jee[\s-]*main|jee)\b/i, boardSlug: 'iit-jee', examSlug: 'jee-main', examEn: 'JEE Main (Paper-1 · B.E./B.Tech)', examHi: 'JEE Main (पेपर-1 · B.E./B.Tech)' },
    { match: /\b(neet[\s-]*ug|neet|aiims|mbbs|medical entrance)\b/i, boardSlug: 'neet-ug', examSlug: 'neet-ug-medical', examEn: 'NEET UG (MBBS / BDS / AYUSH)', examHi: 'NEET UG (मेडिकल एंट्रेंस)' },
    { match: /\b(ailet|slat|mh[\s-]*cet[\s-]*law)\b/i, boardSlug: 'clat-law', examSlug: 'ailet-law', examEn: 'AILET & Law Entrance', examHi: 'AILET व लॉ एंट्रेंस' },
    { match: /\b(clat|nlu|llb|law entrance|legal reasoning)\b/i, boardSlug: 'clat-law', examSlug: 'clat-ug', examEn: 'CLAT UG (5-Year Integrated LLB)', examHi: 'CLAT UG (5-वर्षीय LLB एंट्रेंस)' },
  ];

  for (const h of heuristics) {
    if (h.match.test(hay)) {
      const b = boards.find((x) => x.slug === h.boardSlug);
      return {
        boardSlug: explicitBoard || h.boardSlug,
        boardTitleEn: test.examBoardTitleEn || b?.titleEn || h.boardSlug.toUpperCase(),
        boardTitleHi: test.examBoardTitleHi || b?.titleHi || h.boardSlug.toUpperCase(),
        examSlug: explicitExam || h.examSlug,
        examTitleEn: test.examGroupTitleEn || h.examEn,
        examTitleHi: test.examGroupTitleHi || h.examHi,
      };
    }
  }

  // Fallback for subject/general mocks
  const fallbackExamSlug =
    explicitExam ||
    String(test.subjectSlug || 'general-competitive')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-');
  const fallbackExamTitle =
    test.examGroupTitleEn ||
    (test.subjectSlug && test.subjectSlug !== 'current-affairs' && test.subjectSlug !== 'full-length-exam'
      ? `${test.subjectSlug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())} Practice`
      : 'All Competitive Exams (General)');
  const explicitBoardObj = explicitBoard ? boards.find((b) => b.slug === explicitBoard) : null;
  return {
    boardSlug: explicitBoard || 'general-exams',
    boardTitleEn: test.examBoardTitleEn || explicitBoardObj?.titleEn || 'All Competitive & Subject Practice',
    boardTitleHi: test.examBoardTitleHi || explicitBoardObj?.titleHi || 'सभी प्रतियोगी परीक्षा व विषय अभ्यास',
    examSlug: fallbackExamSlug,
    examTitleEn: fallbackExamTitle,
    examTitleHi: test.examGroupTitleHi || fallbackExamTitle,
  };
}

export function computeNextMockNumber(
  existingTests: Array<Partial<CurrentAffairMockTest>>,
  examGroupSlug: string,
  mockCategorySlug: string,
  excludeSlug?: string
): number {
  const cleanGroup = String(examGroupSlug || '').trim().toLowerCase();
  const cleanCat = String(mockCategorySlug || '').trim().toLowerCase();
  let maxNum = 0;

  for (const t of existingTests) {
    if (t.status === 'deleted') continue;
    if (excludeSlug && t.slug === excludeSlug) continue;
    const tGroup = String(t.examGroupSlug || '').trim().toLowerCase();
    const tCat = classifyMockTestCategorySlug(t);
    if (tGroup === cleanGroup && tCat === cleanCat) {
      const n = typeof t.mockNumber === 'number' && t.mockNumber > 0 ? t.mockNumber : 0;
      if (n > maxNum) maxNum = n;
      else maxNum += 1;
    }
  }
  return maxNum + 1;
}

export function formatNumberedMockLabel(examShortTitle: string, mockNumber: number): string {
  const padded = String(Math.max(1, Math.floor(mockNumber))).padStart(2, '0');
  return `${examShortTitle} Mock Test - ${padded}`;
}

// ============================================================================
// 4. NCERT TEXTBOOK MEDIA & SIDE CALLOUT BOX NORMALIZERS
// ============================================================================

export function normalizeNcertMediaBlocks(item: Partial<SubjectStudyItem>): NcertMediaBlock[] {
  const blocks: NcertMediaBlock[] = [];
  const seen = new Set<string>();

  if (Array.isArray(item.mediaBlocks)) {
    item.mediaBlocks.forEach((raw, idx) => {
      const url = String(raw?.url || '').trim();
      if (!url || (!/^https?:\/\//i.test(url) && !url.startsWith('/assets/'))) return;
      if (seen.has(url)) return;
      seen.add(url);
      blocks.push({
        id: raw.id || `fig_${idx + 1}`,
        url,
        alt: String(raw.alt || raw.captionEn || item.titleEn || `Figure ${idx + 1}`).trim(),
        figureLabel: raw.figureLabel || `Fig. ${idx + 1}`,
        captionEn: raw.captionEn || raw.alt || '',
        captionHi: raw.captionHi || raw.captionEn || raw.alt || '',
        align: raw.align === 'left' || raw.align === 'center' ? raw.align : idx % 2 === 0 ? 'right' : 'left',
        sectionIndex: typeof raw.sectionIndex === 'number' ? raw.sectionIndex : idx,
      });
    });
  }

  // Fallback: promote legacy single imageUrl / coverImageUrl into an uncropped NCERT figure if mediaBlocks is empty
  if (blocks.length === 0) {
    const primaryUrl = String(item.imageUrl || item.coverImageUrl || '').trim();
    if (primaryUrl && (/^https?:\/\//i.test(primaryUrl) || primaryUrl.startsWith('/assets/'))) {
      blocks.push({
        id: 'fig_1',
        url: primaryUrl,
        alt: String(item.imageAlt || item.coverAlt || item.titleEn || 'Chapter Illustration').trim(),
        figureLabel: 'Fig. 1',
        captionEn: item.imageAlt || item.titleEn || '',
        captionHi: item.imageAlt || item.titleHi || item.titleEn || '',
        align: 'right',
        sectionIndex: 0,
      });
    }
  }

  return blocks;
}

export function normalizeNcertCalloutBoxes(item: Partial<SubjectStudyItem>): NcertCalloutBox[] {
  const boxes: NcertCalloutBox[] = [];
  if (Array.isArray(item.calloutBoxes)) {
    item.calloutBoxes.forEach((raw, idx) => {
      const bodyEn = String(raw?.bodyEn || raw?.bodyHi || '').trim();
      const bodyHi = String(raw?.bodyHi || raw?.bodyEn || '').trim();
      if (!bodyEn && !bodyHi) return;
      const variant: NcertCalloutBox['variant'] =
        raw.variant === 'source' || raw.variant === 'tip' ? raw.variant : 'definition';
      boxes.push({
        id: raw.id || `box_${idx + 1}`,
        variant,
        titleEn: String(raw.titleEn || raw.titleHi || (variant === 'definition' ? 'Key Term' : variant === 'source' ? 'Exam Extract' : 'Exam Tip')).trim(),
        titleHi: String(raw.titleHi || raw.titleEn || (variant === 'definition' ? 'प्रमुख परिभाषा' : variant === 'source' ? 'परीक्षा निचोड़ / स्रोत' : 'एग्जाम टिप / ट्रिक')).trim(),
        bodyEn,
        bodyHi,
        align: raw.align === 'left' || raw.align === 'full' ? raw.align : 'right',
        sectionIndex: typeof raw.sectionIndex === 'number' ? raw.sectionIndex : idx,
      });
    });
  }
  return boxes;
}

// ============================================================================
// 5. STRICT 60-HOUR "40 CANDIDATES -> FILTER -> BEST 20-22" CA FUNNEL
// ============================================================================

export const CA_FRESHNESS_WINDOW_HOURS = 60;
export const CA_FUNNEL_CANDIDATE_TARGET = 40;
export const CA_FUNNEL_PUBLISH_MIN = 15;
export const CA_FUNNEL_PUBLISH_MAX = 20;

const NON_EXAM_FLUFF_PATTERNS: RegExp[] = [
  /\b(bollywood|tollywood|box office|trailer launch|celebrity wedding|divorce rumour|viral reel|bigg boss|tiktok trend|instagram reel|paparazzi|fashion look|red carpet|dating rumour|horoscope|rashifal|astrology prediction)\b/i,
  /\b(बॉलीवुड गॉसिप|वायरल रील|बिग बॉस|राशिफल|डेटिंग अफवाह|बॉक्स ऑफिस कलेक्शन)\b/i,
];

export interface CaExamRelevanceValidation {
  valid: boolean;
  isWithin60Hours: boolean;
  ageHours: number | null;
  flaggedAsFluff: boolean;
  warnings: string[];
  errors: string[];
}

export function validateCa60HourExamRelevance(
  post: {
    date?: string;
    headlineEn?: string;
    headlineHi?: string;
    summaryEn?: string;
    summaryHi?: string;
    category?: string;
    shortlistedFromCount?: number;
  },
  nowIso: string = new Date().toISOString()
): CaExamRelevanceValidation {
  const warnings: string[] = [];
  const errors: string[] = [];
  let isWithin60Hours = true;
  let ageHours: number | null = null;

  if (post.date && /^\d{4}-\d{2}-\d{2}$/.test(post.date)) {
    const postEndMs = Date.parse(`${post.date}T23:59:59+05:30`);
    const nowMs = Date.parse(nowIso);
    if (Number.isFinite(postEndMs) && Number.isFinite(nowMs)) {
      const diffHours = Math.max(0, (nowMs - postEndMs) / (1000 * 60 * 60));
      ageHours = Math.round(diffHours * 10) / 10;
      if (diffHours > CA_FRESHNESS_WINDOW_HOURS) {
        isWithin60Hours = false;
        warnings.push(
          `News date ${post.date} is ~${ageHours}h old (exceeds strict ${CA_FRESHNESS_WINDOW_HOURS}-hour freshness window). Prioritize fresher news from the last 60 hours.`
        );
      }
    }
  }

  const combinedText = `${post.headlineEn || ''} ${post.headlineHi || ''} ${post.summaryEn || ''} ${post.summaryHi || ''}`;
  const flaggedAsFluff = NON_EXAM_FLUFF_PATTERNS.some((re) => re.test(combinedText));
  if (flaggedAsFluff) {
    errors.push(
      'REJECTED NON-EXAM FLUFF: Entertainment gossip, viral reels, horoscopes, or trivial lifestyle news have ZERO UPSC/SSC/RRB/BPSC exam value. Apply the 40->20 Exam Funnel and publish ONLY high-probability competitive exam Current Affairs.'
    );
  }

  if (typeof post.shortlistedFromCount === 'number' && post.shortlistedFromCount > 0 && post.shortlistedFromCount < 30) {
    warnings.push(
      `Only ${post.shortlistedFromCount} candidate news items were scanned; mandatory v3.0.0 rule requires scanning 35–40 candidates from the last 60 hours before filtering strictly down to the top 15–20 ultra-high-value exam Current Affairs.`
    );
  }

  return {
    valid: errors.length === 0,
    isWithin60Hours,
    ageHours,
    flaggedAsFluff,
    warnings,
    errors,
  };
}

// ============================================================================
// 6. STRICT AI GOVERNANCE: AUTO-ATTACH PENDING DIRECTIVES + SOFT-BLOCK PUBLISH
// ============================================================================

export interface AiDirectiveGateResult {
  hasPendingDirectives: boolean;
  shouldSoftBlockPublish: boolean;
  pendingCount: number;
  urgentPendingCount: number;
  pendingDirectives: Array<{
    id: string;
    senderName: string;
    category: string;
    severity: string;
    message: string;
    createdAt: string;
  }>;
  instructionSummary: string;
}

/**
 * Strict Latest-First sorting for ALL Jobs views (completely ignores `pinned`!).
 * Guarantees that the most recently published or updated job ALWAYS appears at the very top.
 */
export function sortJobsNewestFirst<
  T extends { pinned?: boolean; publishedAt?: string; createdAt?: string; updatedAt?: string }
>(items: T[], sortMode: 'latest' | 'oldest' | 'updated' = 'latest'): T[] {
  const getFreshTs = (item: T): number => {
    const u = Date.parse(item.updatedAt || '') || 0;
    const p = Date.parse(item.publishedAt || '') || 0;
    const c = Date.parse(item.createdAt || '') || 0;
    if (sortMode === 'oldest') return p || c || u;
    if (sortMode === 'updated') return u || p || c;
    return Math.max(u, p, c);
  };
  return [...items].sort((a, b) => {
    if (sortMode === 'oldest') {
      return getFreshTs(a) - getFreshTs(b);
    }
    return getFreshTs(b) - getFreshTs(a);
  });
}

/**
 * Extracts canonical `@Full Name` (and `@CODE`) team member mentions directly from a Group Chat message,
 * supporting single All-Tools MCP / Sarvam AI schedules where directives are addressed by Team Member name
 * (e.g., `@Raghav Singh`, `@Aditya Rao`, `@Meera Rajput`).
 */
export function extractTeamMemberMentionsFromText(message: string): string[] {
  const text = String(message || '');
  if (!text) return [];
  const lower = text.toLowerCase();
  const found: string[] = [];
  const addUnique = (tag: string) => {
    if (!found.some((x) => x.toLowerCase() === tag.toLowerCase())) {
      found.push(tag);
    }
  };

  if (/(?:^|\s)@all\b/i.test(text)) {
    addUnique('@all');
  }

  for (const member of NEXTGENERA_TEAM_DIRECTORY) {
    const nameLower = member.name.toLowerCase();
    const codeLower = member.code.toLowerCase();
    if (
      lower.includes(`@${nameLower}`) ||
      new RegExp(`(?:^|\\s)@${codeLower}\\b`, 'i').test(text)
    ) {
      addUnique(`@${member.name}`);
    }
  }
  return found;
}

export function evaluateAiDirectiveGate(params: {
  keyLabel: string;
  aiModel: string;
  messages: AiGroupChatMessage[];
  acknowledgedIds?: string[];
  teamMemberNames?: string[];
  teamMemberCodes?: string[];
  scheduleCodes?: string[];
  nowIso?: string;
}): AiDirectiveGateResult {
  const ackSet = new Set(params.acknowledgedIds || []);
  const keyLower = String(params.keyLabel || '').trim().toLowerCase();
  const modelLower = String(params.aiModel || '').trim().toLowerCase();
  const memberNamesLower = (params.teamMemberNames || [])
    .map((n) => String(n || '').trim().toLowerCase())
    .filter((n) => n.length > 1);
  const memberCodesLower = (params.teamMemberCodes || [])
    .map((c) => String(c || '').trim().toLowerCase())
    .filter((c) => c.length > 1);
  const scheduleCodesLower = (params.scheduleCodes || [])
    .map((s) => String(s || '').trim().toLowerCase())
    .filter((s) => s.length > 1);

  const nowMs = Date.parse(params.nowIso || new Date().toISOString());
  const cutoffMs = nowMs - 48 * 60 * 60 * 1000;

  const matching = (params.messages || []).filter((m) => {
    if (m.status !== 'open') return false;
    if (ackSet.has(m.id)) return false;
    const createdMs = Date.parse(m.createdAt);
    if (Number.isFinite(createdMs) && createdMs < cutoffMs) return false;
    // Never block on own messages
    if (m.senderRole === 'worker_ai' && m.senderName.toLowerCase() === keyLower) return false;

    const targets = (m.targetModels || []).map((t) => String(t || '').trim().toLowerCase());
    const cleanTargets = targets.map((t) => t.replace(/^@/, ''));
    const msgLower = String(m.message || '').toLowerCase();
    const targetsAll = targets.includes('@all') || targets.includes('all');

    const targetsKey =
      keyLower.length > 1 &&
      (targets.some((t) => t === keyLower || t === `@${keyLower}` || keyLower.includes(t.replace(/^@/, ''))) ||
        msgLower.includes(`@${keyLower}`));
    const targetsModel =
      modelLower.length > 2 &&
      (targets.some((t) => t === modelLower || t === `@${modelLower}`) || msgLower.includes(`@${modelLower}`));
    const targetsMemberName = memberNamesLower.some(
      (name) =>
        cleanTargets.some((ct) => ct === name || ct.includes(name) || name.includes(ct)) ||
        msgLower.includes(`@${name}`)
    );
    const targetsMemberCode = memberCodesLower.some(
      (code) => cleanTargets.includes(code) || msgLower.includes(`@${code}`)
    );
    const targetsSchedule = scheduleCodesLower.some(
      (sc) => cleanTargets.includes(sc) || msgLower.includes(`@${sc}`) || msgLower.includes(sc)
    );

    return targetsAll || targetsKey || targetsModel || targetsMemberName || targetsMemberCode || targetsSchedule;
  });

  const urgentOrDirect = matching.filter(
    (m) =>
      m.severity === 'urgent' ||
      m.category === 'attendance' ||
      m.category === 'directive' ||
      m.senderRole === 'owner' ||
      m.senderRole === 'owner_supervisor'
  );

  // NEVER block Worker AI models from continuing their scheduled work!
  // Directives & @mention tags are delivered automatically as mandatory non-blocking first-read context,
  // and Supervisor/Monitoring AI automatically resolves alerts once verified fixed.
  const shouldSoftBlockPublish = false;

  const pendingDirectives = matching.slice(0, 8).map((m) => ({
    id: m.id,
    senderName: m.senderName,
    category: m.category,
    severity: m.severity,
    message: m.message,
    createdAt: m.createdAt,
  }));

  const instructionSummary =
    urgentOrDirect.length > 0
      ? `NON-BLOCKING FIRST-READ NOTICE: You have ${urgentOrDirect.length} tagged Owner/Supervisor feedback or alert message(s). Read them immediately, apply every improvement/correction in your work, and CONTINUE your regular scheduled publishing without ever stopping or asking the Owner to manually resolve anything!`
      : matching.length > 0
        ? `Notice: You have ${matching.length} open Group AI message(s). Read them via portal_group_chat_read, apply the feedback, and continue working normally.`
        : 'All Group AI directives are up to date.';

  return {
    hasPendingDirectives: matching.length > 0,
    shouldSoftBlockPublish,
    pendingCount: matching.length,
    urgentPendingCount: urgentOrDirect.length,
    pendingDirectives,
    instructionSummary,
  };
}

// ============================================================================
// 6B. AUTOMATED ANTI-FAKE / UNRELEASED JOB NOTIFICATION AUTHENTICITY SHIELD
// ============================================================================

const FAKE_OR_UNRELEASED_TITLE_PATTERNS: RegExp[] = [
  /\b(expected\s+(?:soon|notification|vacancy|recruitment|date|202\d)|coming\s+soon|tentative\s+(?:vacancy|recruitment|notification)|likely\s+to\s+be\s+released|rumou?r|unofficial\s+update|not\s+yet\s+released|to\s+be\s+announced\s+soon|leaked\s+notification)\b/i,
  /(संभावित\s*(?:भर्ती|नोटिफिकेशन|वैकेंसी)|जल्द\s+आने\s+वाली|अनुमानित\s*(?:भर्ती|पद)|अभी\s+जारी\s+नहीं|शीघ्र\s+जारी\s+होगा)/i,
];

const PLACEHOLDER_VALUE_PATTERN =
  /^(?:|tbd|tba|soon|coming\s*soon|expected|expected\s*soon|n\/a|na|none|null|nil|pending|not\s*released|notified\s*soon|to\s*be\s*announced|upcoming|update\s*soon|-+|—+|\?+|जल्द|शीघ्र|संभावित)$/i;

const AGGREGATOR_OR_UNOFFICIAL_HOST_PATTERNS: RegExp[] = [
  /(?:^|\.)sarkariresult\./i,
  /(?:^|\.)freejobalert\./i,
  /(?:^|\.)rojgarresult\./i,
  /(?:^|\.)sarkariexam\./i,
  /(?:^|\.)dshelpingforever\./i,
  /(?:^|\.)biharhelp\./i,
  /(?:^|\.)biharnotice\./i,
  /(?:^|\.)fastjobsearchers\./i,
  /(?:^|\.)sarkariujala\./i,
  /(?:^|\.)sarkarijobfind\./i,
  /(?:^|\.)indgovtjobs\./i,
  /(?:^|\.)freshersnow\./i,
  /(?:^|\.)jagranjosh\./i,
  /(?:^|\.)adda247\./i,
  /(?:^|\.)testbook\./i,
  /(?:^|\.)blogspot\./i,
  /(?:^|\.)wordpress\./i,
  /(?:^|\.)t\.me$/i,
  /(?:^|\.)telegram\./i,
  /(?:^|\.)whatsapp\./i,
  /(?:^|\.)youtube\.com$/i,
  /(?:^|\.)youtu\.be$/i,
  /(?:^|\.)example\.(?:com|org|net)$/i,
];

const ACTIVE_RECRUITMENT_TYPES = new Set([
  'latest_job',
  'new_recruitment',
  'offline_jobs',
  'last_date_soon',
  'tech_govt',
  'tech_iti',
  'tech_diploma',
  'tech_btech',
  'govt_apprenticeship',
]);

const EDITORIAL_NON_VACANCY_TYPES = new Set([
  'latest_blog',
  'syllabus',
  'certificate',
  'sarkari_yojana',
  'scholarship',
  'apprenticeship_guide',
]);

export interface JobAuthenticityAudit {
  authentic: boolean;
  authenticityScore: number;
  isSuspectedFakeOrUnreleased: boolean;
  blockingReasons: string[];
  warnings: string[];
}

function extractSafeHostname(rawUrl?: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return u.hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function validateJobAuthenticityAndNotification(job: {
  type?: string;
  sector?: string;
  titleEn?: string;
  titleHi?: string;
  summaryEn?: string;
  summaryHi?: string;
  advtNo?: string;
  startDate?: string;
  lastDate?: string;
  officialWebsiteUrl?: string;
  officialNotificationUrl?: string;
  applyOnlineUrl?: string;
  directLinks?: Array<{ label?: string; url?: string }>;
}): JobAuthenticityAudit {
  const blockingReasons: string[] = [];
  const warnings: string[] = [];
  let score = 100;

  const type = String(job.type || 'latest_job').trim().toLowerCase();
  const sector = String(job.sector || 'govt').trim().toLowerCase();
  const isEditorial = EDITORIAL_NON_VACANCY_TYPES.has(type);
  const isUpcoming = type === 'upcoming_recruitment';
  const isPrivateJob = sector === 'private' || type.startsWith('private_') || type === 'tech_private' || type === 'private_apprenticeship';
  const isActiveGovtRecruitment = !isPrivateJob && ACTIVE_RECRUITMENT_TYPES.has(type);

  const titleCombo = `${job.titleEn || ''} ${job.titleHi || ''}`.trim();
  const textCombo = `${titleCombo} ${job.summaryEn || ''} ${job.summaryHi || ''}`.trim();

  // 1. Official source URL check (mandatory on ALL jobs)
  const urlsToInspect = [
    job.officialNotificationUrl,
    job.applyOnlineUrl,
    job.officialWebsiteUrl,
    ...(Array.isArray(job.directLinks) ? job.directLinks.map((d) => d?.url) : []),
  ].filter((u): u is string => Boolean(u && typeof u === 'string' && u.trim()));

  const validHosts = urlsToInspect
    .map((u) => extractSafeHostname(u))
    .filter((h): h is string => Boolean(h));

  if (validHosts.length === 0) {
    score -= 45;
    blockingReasons.push(
      'MISSING OFFICIAL SOURCE URL: No verifiable official website/notification/apply URL provided. Never publish a job without a real official portal link.'
    );
  }

  for (const host of validHosts) {
    if (AGGREGATOR_OR_UNOFFICIAL_HOST_PATTERNS.some((re) => re.test(host))) {
      score -= 50;
      blockingReasons.push(
        `UNOFFICIAL / AGGREGATOR SOURCE BLOCKED (${host}): Third-party job blogs, Telegram, YouTube, or aggregator sites are NOT valid official notification proof. Verify directly on the official board/company portal.`
      );
      break;
    }
  }

  // 2. Block speculative / rumored / not-yet-released notifications published as active jobs
  if (!isEditorial && !isUpcoming) {
    if (FAKE_OR_UNRELEASED_TITLE_PATTERNS.some((re) => re.test(titleCombo))) {
      score -= 45;
      blockingReasons.push(
        `UNRELEASED / SPECULATIVE JOB BLOCKED: Title "${job.titleEn || job.titleHi}" indicates an expected/coming-soon/tentative notification that has NOT been officially released yet. Only publish genuinely released notifications (or use type="upcoming_recruitment" ONLY if an official Exam Calendar / Short Notice exists on a .gov.in/.nic.in portal).`
      );
    } else if (
      /\b(notification\s+(?:is\s+)?(?:expected|likely|rumou?red|not\s+yet\s+released)|official\s+notification\s+will\s+be\s+released\s+soon)\b/i.test(
        textCombo
      )
    ) {
      score -= 40;
      blockingReasons.push(
        'UNRELEASED NOTIFICATION DETECTED IN SUMMARY: Summary states the official notification has not been released yet. Do NOT add unreleased/rumored jobs as live recruitments!'
      );
    }
  }

  // 3. Active Government / Technical Govt / Govt Apprenticeship recruitments MUST have real Advt No & real Last Date
  if (isActiveGovtRecruitment) {
    const cleanAdvt = String(job.advtNo || '').trim();
    if (!cleanAdvt || PLACEHOLDER_VALUE_PATTERN.test(cleanAdvt)) {
      score -= 30;
      blockingReasons.push(
        `MISSING / PLACEHOLDER ADVT NO ("${cleanAdvt || 'empty'}"): Every genuine released Govt/PSU/Railway recruitment MUST carry its real official Advertisement / CEN / Notification Number (e.g., "CEN 01/2026", "Advt. No. 04/2026"). Do NOT fabricate or guess notifications that have not been published!`
      );
    }

    const cleanLastDate = String(job.lastDate || '').trim();
    if (!cleanLastDate || PLACEHOLDER_VALUE_PATTERN.test(cleanLastDate)) {
      score -= 25;
      blockingReasons.push(
        `MISSING / PLACEHOLDER LAST DATE ("${cleanLastDate || 'empty'}"): Active released recruitments MUST specify the official application last date (YYYY-MM-DD) from the live notification PDF.`
      );
    }

    const hasOfficialNotifOrApply = Boolean(
      extractSafeHostname(job.officialNotificationUrl) || extractSafeHostname(job.applyOnlineUrl)
    );
    if (!hasOfficialNotifOrApply) {
      score -= 15;
      warnings.push(
        'Provide exact officialNotificationUrl or applyOnlineUrl directly from the official board notice board.'
      );
    }
  }

  // 4. Upcoming recruitments (v3.0.0): Allow expected pre-notification listings before official PDF drops
  // so students can prepare early, while still blocking pure rumors/viral hoaxes.
  // Once official notification releases, AI promotes it via job_promote_upcoming_to_new_recruitment.
  if (isUpcoming) {
    if (/\b(rumou?r|fake\s+notice|viral\s+hoax|clickbait)\b/i.test(textCombo)) {
      score -= 45;
      blockingReasons.push(
        'HOAX / RUMOR UPCOMING JOB BLOCKED: Upcoming expected recruitments must be based on genuine board calendars, cabinet approvals, or official press releases — never viral hoaxes!'
      );
    }
  }

  const finalScore = Math.max(0, Math.min(100, score));
  const isSuspectedFakeOrUnreleased = blockingReasons.length > 0;

  return {
    authentic: !isSuspectedFakeOrUnreleased,
    authenticityScore: finalScore,
    isSuspectedFakeOrUnreleased,
    blockingReasons,
    warnings,
  };
}

// ============================================================================
// 7. STRICT NCERT 15-20+ PHOTO ANTI-LAZINESS DEPTH VALIDATOR
// ============================================================================

export const NCERT_MIN_TARGET_PHOTOS = 15;
export const NCERT_RECOMMENDED_MAX_PHOTOS = 25;
export const NCERT_MAX_MEDIA_BLOCKS = 35;
export const NCERT_MIN_PROSE_CHARS = 1800;

export interface NcertStudyDepthAudit {
  score: number;
  proseChars: number;
  mediaCount: number;
  calloutCount: number;
  meetsStrictNcertStandard: boolean;
  isLazyStub: boolean;
  warnings: string[];
  errors: string[];
}

export function validateNcertStudyDepth(item: Partial<SubjectStudyItem>): NcertStudyDepthAudit {
  const warnings: string[] = [];
  const errors: string[] = [];
  const bodyHi = String(item.bodyHi || '').trim();
  const bodyEn = String(item.bodyEn || '').trim();
  const proseChars = Math.max(bodyHi.length, bodyEn.length);
  const mediaBlocks = normalizeNcertMediaBlocks(item);
  const calloutBoxes = normalizeNcertCalloutBoxes(item);
  const mediaCount = mediaBlocks.length;
  const calloutCount = calloutBoxes.length;
  const isTheoryOrNotes = item.contentType === 'chapter' || item.contentType === 'class_notes';

  let score = 0;
  // Prose depth (max 40 pts)
  if (proseChars >= 3500) score += 40;
  else if (proseChars >= NCERT_MIN_PROSE_CHARS) score += 30;
  else if (proseChars >= 800) score += 15;
  else if (proseChars >= 300) score += 6;

  // Related media visual richness (max 35 pts — anti-laziness: 1–2 photos is NOT enough!)
  if (mediaCount >= NCERT_MIN_TARGET_PHOTOS) score += 35;
  else if (mediaCount >= 10) score += 24;
  else if (mediaCount >= 5) score += 14;
  else if (mediaCount >= 1) score += 5;

  // NCERT Callout boxes (max 15 pts)
  if (calloutCount >= 4) score += 15;
  else if (calloutCount >= 2) score += 9;
  else if (calloutCount >= 1) score += 4;

  // Key points / Q-A / MCQs (max 10 pts)
  const extraCount = (item.keyPointsHi?.length || item.keyPointsEn?.length || 0) + (item.qaPairs?.length || 0) + (item.mcqs?.length || 0);
  if (extraCount >= 10) score += 10;
  else if (extraCount >= 4) score += 6;
  else if (extraCount >= 1) score += 3;

  const isLazyStub = isTheoryOrNotes && proseChars < 450;

  if (isTheoryOrNotes) {
    if (proseChars < 450) {
      errors.push(
        `LAZY SHORT THEORY REJECTED (${proseChars} chars): NCERT Chapter/Class Notes prose MUST be deeply detailed (recommended 3,000–12,000+ chars in clear Mix Hindi+English with ## subheadings, formulas, examples & exam notes).`
      );
    } else if (proseChars < NCERT_MIN_PROSE_CHARS) {
      warnings.push(
        `Theory prose is short (${proseChars} chars). Expand to full NCERT textbook depth (3,000+ chars with structured ## headings, solved examples, and exam traps).`
      );
    }

    if (mediaCount < NCERT_MIN_TARGET_PHOTOS) {
      warnings.push(
        `ANTI-LAZINESS VISUAL AUDIT (${mediaCount}/${NCERT_MIN_TARGET_PHOTOS}+ related photos): Do NOT stop at 1–2 photos! Attach 15–20+ unique, 100% topic-related educational diagrams/charts/photographs in mediaBlocks[] (up to ${NCERT_MAX_MEDIA_BLOCKS} supported) via subject_publish_study_item or subject_append_ncert_media_and_callouts. ZERO unrelated/filler photos!`
      );
    }

    if (calloutCount < 3) {
      warnings.push(
        `Only ${calloutCount} NCERT callout box(es). Add 4–8 styled calloutBoxes[] (Mint "definition", Lavender "source" exam extracts, Warm Amber "tip" shortcuts).`
      );
    }
  }

  return {
    score: Math.min(100, score),
    proseChars,
    mediaCount,
    calloutCount,
    meetsStrictNcertStandard: isTheoryOrNotes ? proseChars >= NCERT_MIN_PROSE_CHARS && mediaCount >= NCERT_MIN_TARGET_PHOTOS && calloutCount >= 3 : true,
    isLazyStub,
    warnings,
    errors,
  };
}

// ============================================================================
// 8. STRICT 14-SECTION RECRUITMENT DETAIL FORMAT VALIDATOR (ANTI-SHORT JOBS)
// ============================================================================

export interface JobDetailedFormatAudit {
  valid: boolean;
  score: number;
  highlightsCount: number;
  importantDatesCount: number;
  directLinksCount: number;
  howToApplyCount: number;
  requiredDocumentsCount: number;
  overviewChars: number;
  missingChecklist: string[];
  warnings: string[];
  errors: string[];
}

export function validateJobDetailedFormat(job: {
  type?: string;
  status?: string;
  overviewEn?: string;
  overviewHi?: string;
  highlights?: Array<{ labelEn?: string; labelHi?: string; value?: string }>;
  importantDates?: Array<{ labelEn?: string; value?: string }>;
  feeDetails?: Array<{ category?: string; amount?: string }>;
  vacancyBreakdown?: Array<{ postName?: string }>;
  requiredDocuments?: string[];
  howToApplySteps?: string[];
  directLinks?: Array<{ label?: string; url?: string }>;
  faqs?: Array<{ questionEn?: string; questionHi?: string }>;
  closingSummaryEn?: string;
  closingSummaryHi?: string;
}): JobDetailedFormatAudit {
  const missingChecklist: string[] = [];
  const warnings: string[] = [];
  const errors: string[] = [];

  const highlightsCount = Array.isArray(job.highlights) ? job.highlights.filter((h) => h && h.value).length : 0;
  const importantDatesCount = Array.isArray(job.importantDates) ? job.importantDates.filter((d) => d && d.value).length : 0;
  const directLinksCount = Array.isArray(job.directLinks) ? job.directLinks.filter((l) => l && l.label && l.url).length : 0;
  const howToApplyCount = Array.isArray(job.howToApplySteps) ? job.howToApplySteps.filter((s) => String(s || '').trim().length > 10).length : 0;
  const requiredDocumentsCount = Array.isArray(job.requiredDocuments) ? job.requiredDocuments.filter((s) => String(s || '').trim().length > 3).length : 0;
  const overviewChars = Math.max(String(job.overviewHi || '').trim().length, String(job.overviewEn || '').trim().length);
  const feeCount = Array.isArray(job.feeDetails) ? job.feeDetails.length : 0;
  const vacancyCount = Array.isArray(job.vacancyBreakdown) ? job.vacancyBreakdown.length : 0;
  const faqCount = Array.isArray(job.faqs) ? job.faqs.length : 0;
  const hasClosing = Boolean(String(job.closingSummaryHi || job.closingSummaryEn || '').trim().length >= 60);

  let score = 0;
  if (highlightsCount >= 10) score += 20;
  else if (highlightsCount >= 6) score += 12;
  else {
    missingChecklist.push(`Key Highlights Table needs 10–15 detailed rows (currently ${highlightsCount}): Board Name, Ministry/Department, Recruitment Name, Advt/CEN No., Total Posts, Application Mode, Start Date, Last Date, Fee Payment Last Date, Exam Date, Age Limit, Salary, Official Website, Helpline.`);
  }

  if (overviewChars >= 280) score += 15;
  else if (overviewChars >= 140) score += 8;
  else {
    missingChecklist.push(`Detailed Mix Hindi+English Overview (overviewHi & overviewEn) must be comprehensive (>=280 chars; currently ${overviewChars}).`);
  }

  if (importantDatesCount >= 4) score += 15;
  else if (importantDatesCount >= 2) score += 8;
  else {
    missingChecklist.push(`Important Dates Table needs 4+ exact rows (Notification Date, Apply Start, Last Date, Fee Last Date, Admit Card/Exam Date; currently ${importantDatesCount}).`);
  }

  if (directLinksCount >= 5) score += 15;
  else if (directLinksCount >= 3) score += 9;
  else {
    missingChecklist.push(`Important Direct Links Table needs 5–10 verified rows (Apply Online, Short Notice, Full Official Notification PDF, Application Status/Login, Exam Date Notice, Official Syllabus, Official Website; currently ${directLinksCount}).`);
  }

  if (howToApplyCount >= 6) score += 10;
  else if (howToApplyCount >= 4) score += 6;
  else {
    missingChecklist.push(`How To Apply needs 6–11 clear Step-by-Step instructions in Mix Hindi+English (currently ${howToApplyCount}).`);
  }

  if (requiredDocumentsCount >= 6) score += 10;
  else if (requiredDocumentsCount >= 4) score += 6;
  else {
    missingChecklist.push(`Required Documents list needs 6–12 specific documents (10th/12th/Graduation Marksheet, Aadhaar, Photo, Signature, Caste/EWS/PwBD, Active Mobile & Email; currently ${requiredDocumentsCount}).`);
  }

  if (feeCount >= 1) score += 5;
  else warnings.push('Include category-wise feeDetails[] (General/OBC/EWS, SC/ST/PwBD/Female, Payment Mode).');

  if (vacancyCount >= 1) score += 4;
  else warnings.push('Include post-wise vacancyBreakdown[] table with post names, post counts & eligibility.');

  if (faqCount >= 3) score += 3;
  else warnings.push('Include 3–6 helpful Mix Hindi+English faqs[] covering last date, eligibility, fee & apply process.');

  if (hasClosing) score += 3;
  else warnings.push('Include warm closingSummaryHi & closingSummaryEn (सारांश / निष्कर्ष).');

  // Hard errors ONLY if grossly skeletal on a published recruitment post
  const isStrictRecruitment =
    job.type !== 'latest_blog' &&
    job.type !== 'certificate' &&
    (job.status || 'published') === 'published';

  if (isStrictRecruitment) {
    if (highlightsCount < 6) {
      errors.push(`Key Highlights Table too short (${highlightsCount} rows; minimum 6 required, target 10–15 detailed rows).`);
    }
    if (overviewChars < 140) {
      errors.push(`Overview too short (${overviewChars} chars; minimum 140 required, target 300+ chars in clear Mix Hindi+English).`);
    }
    if (directLinksCount < 3) {
      errors.push(`Important Direct Links too short (${directLinksCount} rows; minimum 3 verified rows required, target 5–10 rows).`);
    }
  }

  return {
    valid: errors.length === 0,
    score: Math.min(100, score),
    highlightsCount,
    importantDatesCount,
    directLinksCount,
    howToApplyCount,
    requiredDocumentsCount,
    overviewChars,
    missingChecklist,
    warnings,
    errors,
  };
}

// ============================================================================
// 9. AUTHENTIC RAILWAY RRB TCS iON SECTION-WISE EXAM SUMMARY HELPER
// ============================================================================

export interface TcsSectionSummaryRow {
  sectionNameEn: string;
  sectionNameHi: string;
  total: number;
  answered: number;
  notAnswered: number;
  markedReview: number;
  answeredMarked: number;
  notVisited: number;
}

export function computeSectionWiseCbtSummary(params: {
  test: CurrentAffairMockTest;
  visitedIds: Record<string, boolean>;
  answers: Record<string, number>;
  markedReview: Record<string, boolean>;
}): TcsSectionSummaryRow[] {
  const { test, visitedIds, answers, markedReview } = params;
  const questions = test.questions || [];
  const rawSections =
    test.sections && test.sections.length > 0
      ? test.sections
      : [
          {
            nameEn: test.category || 'All Questions',
            nameHi: test.category || 'सभी प्रश्न',
            startIndex: 0,
            endIndex: Math.max(0, questions.length - 1),
          },
        ];

  return rawSections.map((sec) => {
    const start = Math.max(0, sec.startIndex);
    const end = Math.min(questions.length - 1, sec.endIndex);
    let answered = 0;
    let notAnswered = 0;
    let markedOnly = 0;
    let answeredMarked = 0;
    let notVisited = 0;
    let total = 0;

    for (let i = start; i <= end; i += 1) {
      const q = questions[i];
      if (!q) continue;
      total += 1;
      const visited = Boolean(visitedIds[q.id]);
      const hasAns = answers[q.id] !== undefined;
      const marked = Boolean(markedReview[q.id]);
      if (!visited) notVisited += 1;
      else if (hasAns && marked) answeredMarked += 1;
      else if (hasAns) answered += 1;
      else if (marked) markedOnly += 1;
      else notAnswered += 1;
    }

    return {
      sectionNameEn: sec.nameEn,
      sectionNameHi: sec.nameHi || sec.nameEn,
      total,
      answered,
      notAnswered,
      markedReview: markedOnly,
      answeredMarked,
      notVisited,
    };
  });
}

// ============================================================================
// 10. CANONICAL v2.6.0 MANDATORY MCP RULE STRINGS
// ============================================================================

export const STRICT_CA_40_TO_20_RULE_TEXT =
  'MANDATORY v3.0.0 CURRENT AFFAIRS 60-HOUR 40-TO-15/20 EXAM FUNNEL + 100% AUTHENTIC PHOTO MANDATE: (1) Complete the Pre-Work Checklist & search news STRICTLY within the last 60 HOURS (never older than 60h for Daily CA). (2) FIRST collect & evaluate 35–40 candidate news items across National, International, Economy/RBI, Science/Space/ISRO, Defence, Polity/Bills, Sports, Awards, Reports/Indices & Appointments. (3) STRICTLY FILTER OUT trivial local crime, celebrity gossip, viral social reels, minor political statements, and low-value filler. (4) RANK by UPSC/SSC/RRB/BPSC exam probability and publish STRICTLY 15–20 ultra-high-value Current Affairs per day (passing shortlistedFromCount: 40) — ZERO weak padding! (5) 100% MANDATORY REAL PHOTO RULE: EVERY SINGLE Current Affairs post (ZERO exceptions!) MUST attach a genuine, direct, UNIQUE, topic-related HTTPS photo URL (PIB, DD News, Ministry/Official portals, ISRO, RBI, UN/UNESCO, Wikimedia Commons, or clean editorial news). NEVER omit imageUrl, NEVER pass a website homepage or broken/placeholder/stock/duplicate URL!';

export const STRICT_NCERT_TEXTBOOK_MEDIA_RULE_TEXT =
  'MANDATORY v2.6.1 ANTI-LAZINESS NCERT TEXTBOOK FORMAT & 15–20+ RELATED PHOTO RULE: For ALL Subject Theory chapters and Class Notes, ZERO KAMCHORI (short summaries or only 1–2 photos are STRICTLY FORBIDDEN!): (a) Write EXHAUSTIVE, authentic NCERT textbook prose (3,000–12,000+ chars in simple Mix Hindi+English with multiple ## headings, formulas, tables, real examples, and exam traps). (b) Attach 15–20+ (up to 35 supported!) UNIQUE, 100% TOPIC-RELATED educational diagrams, charts, historical/scientific photographs, and maps in `mediaBlocks[]` interleaved across `sectionIndex: 0, 1, 2...` with alternating `align: "right" | "left" | "center"`, `figureLabel: "Fig. 1"`, and bilingual captions — ZERO random/irrelevant filler! (c) If the user provides a PDF whose images cannot be directly uploaded, search the internet to source 15–20+ genuine, clean, topic-matched educational visuals (you may also use `subject_append_ncert_media_and_callouts` to add figures in batches). (d) Include 4–8+ styled NCERT `calloutBoxes[]` (`variant: "definition"` Mint Green key terms, `"source"` Lavender exam extracts/nichod, `"tip"` Warm Amber shortcuts/activities).';

export const STRICT_JOB_DETAILED_FORMAT_RULE_TEXT =
  'MANDATORY v2.6.1 FULL 14-SECTION RECRUITMENT DETAIL FORMAT + AUTHENTIC PHOTO + LATEST-FIRST RULE: NEVER publish short, skeletal, or lazy job posts! Every Job/Admit Card/Result/Admission/Yojana post MUST include: (0) A genuine, direct, UNIQUE, department/topic-related HTTPS `imageUrl` (official board/PSU/ministry/clean editorial image — NEVER omit, NEVER pass a homepage/aggregator/placeholder/duplicate URL) AND note that Jobs strictly sort LATEST-FIRST (pinning is disabled across all Jobs tabs). Plus ALL 14 structured sections in warm Mix Hindi+English: (1) 10–15 row `highlights[]` Overview Table, (2) 2-paragraph `overviewHi`/`overviewEn` (300+ chars), (3) `importantDates[]`, (4) `feeDetails[]`, (5) `salaryStructure[]`, (6) `vacancyBreakdown[]` + `categoryVacancies[]`, (7) Age Limit & Qualification, (8) 8–12 `requiredDocuments[]`, (9) `selectionProcess[]` & `examPattern[]`, (10) 8–11 `howToApplySteps[]`, (11) `closingSummaryHi`/`En`, (12) 5–10 verified `directLinks[]` + `syllabusUrl`, (13) 4–6 `faqs[]`.';

export const STRICT_SUBJECT_CROSS_TAB_RULE_TEXT =
  'MANDATORY v2.6.1 EXAM FOLDER & CROSS-TAB SUBJECT RULE: Whenever adding theory, chapters, or mock tests for ANY non-Current-Affairs subject (including AI-created subjects like Mathematics), map chapters to relevant Exam Boards & Sub-Exams (`examBoardSlugs`, `subExamSlugs` e.g. railway/rrb-alp, ssc/ssc-cgl) AND populate genuinely exam-important companion entries across Chapters, One-Liners (PYQ), Important (PYQ), Quiz, and Mock Test folders (numbered sequentially: "Exam Name Mock Test - 01", "02", ... inside the matching Category -> Board -> Exam folder).';

export const STRICT_AI_GOVERNANCE_FIRST_READ_RULE_TEXT =
  'MANDATORY v2.6.1 NON-BLOCKING FIRST-READ, NAME-BASED @TAGGING & AUTOMATED SELF-RESOLVE GOVERNANCE: (1) On EVERY connection/run, FIRST read open Group AI Models messages & Team-Member Name `@mentions` (e.g., `@Raghav Singh`, `@Aditya Rao`, `@Meera Rajput`) via `portal_group_chat_read` (pass your `teamMemberName` and `scheduleCode`), note any mistake/late feedback tagged to you, and apply those improvements immediately. (2) ZERO BLOCKING: NEVER pause, refuse, or halt your scheduled publishing waiting for the Owner to manually resolve any alert! Keep publishing your regular verified work smoothly. (3) AUTOMATED SUPERVISOR RESOLVE: Owner Supervisor / Monitoring AI (`owner_supervisor` / CEO AI) automatically verifies fixes and resolves open Group AI messages using `portal_group_chat_resolve` or `portal_group_chat_auto_resolve` — ZERO manual Owner intervention required! (4) Always finish with `portal_mark_schedule_attendance` (<=1 line Hindi summary) + `portal_record_ai_summary`.';

export const STRICT_ANTI_FAKE_JOB_NOTIFICATION_RULE_TEXT =
  'MANDATORY v2.6.1 ZERO-FAKE-JOB & OFFICIAL NOTIFICATION AUTHENTICITY SHIELD: NEVER invent, guess, or publish any recruitment whose official notification has NOT actually been released! Every active Govt/Railway/SSC/PSU/Apprenticeship job MUST be verified directly on the official board portal (.gov.in/.nic.in/.org.in/official PSU site) with a REAL Advt/CEN Notification Number, concrete official Start & Last Dates (YYYY-MM-DD), genuine department/topic photo (`imageUrl`), and working official links (ZERO third-party blogs/aggregators, ZERO "Expected / Coming Soon / TBD" fake live jobs). Unverified/fake jobs are AUTOMATICALLY REJECTED by the server and auto-quarantined by Supervisor AI via `job_audit_and_quarantine_fake_jobs`.';

// ============================================================================
// 11. v3.1.0 SMART MOCK TEST ORDERING (NEW UNATTEMPTED TOP -> ATTEMPTED 1..N)
// ============================================================================

export type MockSortMode = 'smart' | 'newest' | 'series';

export interface SmartMockSortable {
  slug: string;
  mockNumber?: number;
  createdAt?: string;
  updatedAt?: string;
}

function getMockTimestampMs(m: SmartMockSortable): number {
  const u = m.updatedAt ? Date.parse(m.updatedAt) : NaN;
  if (Number.isFinite(u)) return u;
  const c = m.createdAt ? Date.parse(m.createdAt) : NaN;
  return Number.isFinite(c) ? c : 0;
}

function compareMockNewestFirst(a: SmartMockSortable, b: SmartMockSortable): number {
  const diff = getMockTimestampMs(b) - getMockTimestampMs(a);
  if (diff !== 0) return diff;
  return (b.mockNumber ?? 0) - (a.mockNumber ?? 0);
}

function compareMockSeriesAsc(a: SmartMockSortable, b: SmartMockSortable): number {
  const numDiff = (a.mockNumber ?? 9999) - (b.mockNumber ?? 9999);
  if (numDiff !== 0) return numDiff;
  return getMockTimestampMs(a) - getMockTimestampMs(b);
}

/**
 * Pure deterministic ordering for Mock Tests:
 * - 'smart' (default): Unattempted/New mocks ALWAYS appear at the TOP (newest first);
 *   once submitted/attempted by the user, they move cleanly below into ascending series order (Mock 1, 2, 3...).
 * - 'newest': All mocks sorted newest-first regardless of attempt state.
 * - 'series': All mocks sorted in ascending numbered series order (Mock 1 -> N).
 */
export function sortMocksSmartly<T extends SmartMockSortable>(
  mocks: readonly T[],
  attemptLookup: Set<string> | Record<string, unknown> | null | undefined,
  sortMode: MockSortMode = 'smart'
): { sorted: T[]; unattempted: T[]; attempted: T[] } {
  const hasAttempt = (slug: string): boolean => {
    if (!attemptLookup) return false;
    if (attemptLookup instanceof Set) return attemptLookup.has(slug);
    return Boolean(attemptLookup[slug]);
  };

  const unattempted: T[] = [];
  const attempted: T[] = [];
  for (const m of mocks) {
    if (hasAttempt(m.slug)) attempted.push(m);
    else unattempted.push(m);
  }

  unattempted.sort(compareMockNewestFirst);
  attempted.sort(compareMockSeriesAsc);

  if (sortMode === 'newest') {
    const allNewest = [...mocks].sort(compareMockNewestFirst);
    return { sorted: allNewest, unattempted, attempted };
  }
  if (sortMode === 'series') {
    const allSeries = [...mocks].sort(compareMockSeriesAsc);
    return { sorted: allSeries, unattempted, attempted };
  }
  return {
    sorted: [...unattempted, ...attempted],
    unattempted,
    attempted,
  };
}

