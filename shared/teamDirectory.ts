import type { TeamMemberProfile } from './types';

export const TEAM_ONLINE_WINDOW_MS = 30 * 60 * 1000; // 30 minutes active presence window

export const NEXTGENERA_TEAM_DIRECTORY: readonly TeamMemberProfile[] = [
  {
    id: 'owner-fpo',
    name: 'Pravej Ahmad',
    displayLabel: 'Founder & Owner',
    code: 'FPO',
    tier: 'owner',
    roleEn: 'Founder & Platform Owner',
    roleHi: 'संस्थापक एवं प्लेटफ़ॉर्म ओनर',
    roleMix: 'Founder & Platform Owner (FPO)',
    departmentEn: 'Vision · Strategy · Growth',
    departmentHi: 'विज़न · रणनीति · ग्रोथ',
    shortBioEn: 'Leads NextGenEra AI Cyber vision, editorial quality standards, and student-first accuracy across India.',
    shortBioHi: 'नेक्स्टजेनएरा एआई साइबर के विज़न, सटीक संपादकीय मानकों और छात्र-हित नीति का नेतृत्व करते हैं।',
    shortBioMix: 'NextGenEra AI Cyber के Vision, Authentic Quality Standards और Student-First Platform का नेतृत्व करते हैं।',
    fullBioEn:
      'Leads the overall mission, product roadmap, and verification standards of NextGenEra AI Cyber. Ensures every government notification, private career lead, and exam preparation capsule meets authentic student-first standards without clickbait or broken links.',
    fullBioHi:
      'नेक्स्टजेनएरा एआई साइबर के संपूर्ण मिशन, रोडमैप और सत्यापन मानकों का संचालन करते हैं। यह सुनिश्चित करते हैं कि हर सरकारी भर्ती, प्राइवेट अवसर और परीक्षा सामग्री 100% प्रामाणिक, सरल और बिना टूटे लिंक के छात्रों तक पहुँचे।',
    fullBioMix:
      'NextGenEra AI Cyber के संपूर्ण Vision, Quality Standards और Verification Governance का संचालन करते हैं। यह सुनिश्चित करते हैं कि हर Govt/Private भर्ती और Exam Prep सामग्री 100% Authentic, सरल भाषा में और बिना किसी 404 लिंक के छात्रों तक पहुँचे।',
    avatarPath: '/assets/aistudio/Screenshot_20261126_231600_3734c482.jpg',
    avatarObjectPosition: '50% 24%',
    accentColor: '#D97706',
    defaultScopeHint: 'all',
  },
  {
    id: 'meera-rajput',
    name: 'Meera Rajput',
    code: 'OTC',
    tier: 'coordinator',
    roleEn: 'Operations & Team Coordinator',
    roleHi: 'ऑपरेशंस एवं टीम कोऑर्डिनेटर',
    roleMix: 'Operations & Team Coordinator (OTC)',
    departmentEn: 'Plan · Manage · Support',
    departmentHi: 'योजना · प्रबंधन · सपोर्ट',
    shortBioEn: 'Coordinates daily portal publishing workflows, anti-404 link audits, and cross-desk quality assurance.',
    shortBioHi: 'दैनिक पब्लिशिंग वर्कफ़्लो, लिंक ऑडिट और सभी विभागों के बीच गुणवत्ता समन्वय संभालती हैं।',
    shortBioMix: 'दैनिक Publishing Workflow, Anti-404 Link Audit और सभी Departments के बीच Quality Coordination संभालती हैं।',
    fullBioEn:
      'Oversees end-to-end daily operations across Jobs and Exam Prep desks, coordinating nightly quality audits, duplicate cleanup, bilingual accuracy, and timely student alerts so every desk runs seamlessly.',
    fullBioHi:
      'जॉब्स और एग्ज़ाम प्रेप डेस्क के दैनिक संचालन, रात्रिकालीन गुणवत्ता ऑडिट, डुप्लीकेट सफ़ाई और द्विभाषी सटीकता का समन्वय करती हैं ताकि छात्रों को हर अपडेट समय पर मिले।',
    fullBioMix:
      'Jobs और Exam Prep दोनों Desks के Daily Operations, Nightly Quality Audit, Duplicate Cleanup और Bilingual Accuracy को coordinate करती हैं ताकि हर अपडेट छात्रों तक बिना देरी और बिना त्रुटि पहुँचे।',
    avatarPath: '/assets/team/meera_rajput.png',
    accentColor: '#7C3AED',
    defaultScopeHint: 'home',
  },
  {
    id: 'raghav-singh',
    name: 'Raghav Singh',
    code: 'GJM',
    tier: 'manager',
    roleEn: 'Govt. Jobs Manager',
    roleHi: 'सरकारी जॉब्स मैनेजर',
    roleMix: 'Govt. Jobs Manager (GJM)',
    departmentEn: 'Jobs · Admit Card · Results',
    departmentHi: 'भर्तियाँ · एडमिट कार्ड · रिज़ल्ट',
    shortBioEn: 'Tracks Central, State, Railway, SSC, UPSC & Pure-Offline recruitments with verified direct PDFs.',
    shortBioHi: 'केंद्र, राज्य, रेलवे, SSC, UPSC व ऑफ़लाइन भर्तियों, एडमिट कार्ड और रिज़ल्ट को ट्रैक करते हैं।',
    shortBioMix: 'Central, State, Railway, SSC, UPSC व Pure-Offline भर्तियों, Admit Card और Result के Verified Updates संभालते हैं।',
    fullBioEn:
      'Manages official notifications across UPSC, SSC, RRB, IBPS, State PSCs (including Bihar BPSC/BSSC/BPSSC), Defence, and pure-offline postal recruitments — tracking every lifecycle stage from Form to Final Merit List.',
    fullBioHi:
      'UPSC, SSC, RRB, IBPS, राज्य आयोगों (बिहार BPSC/BSSC/BPSSC सहित), रक्षा और शुद्ध ऑफ़लाइन भर्तियों की आधिकारिक अधिसूचना से लेकर एडमिट कार्ड, उत्तर कुंजी और अंतिम रिज़ल्ट तक की संपूर्ण ट्रैकिंग करते हैं।',
    fullBioMix:
      'UPSC, SSC, RRB, IBPS, सभी 28 राज्यों के आयोग (Bihar BPSC/BSSC/BPSSC सहित), Defence और Pure-Offline भर्तियों को Notification से लेकर Admit Card, Answer Key और Final Result तक ट्रैक करते हैं।',
    avatarPath: '/assets/team/raghav_singh.png',
    accentColor: '#0284C7',
    defaultScopeHint: 'jobs',
  },
  {
    id: 'naina-verma',
    name: 'Naina Verma',
    code: 'CGSM',
    tier: 'manager',
    roleEn: 'Career & Govt. Services Manager',
    roleHi: 'करियर एवं सरकारी सेवा मैनेजर',
    roleMix: 'Career & Govt. Services Manager (CGSM)',
    departmentEn: 'Schemes · Scholarship · Private & Apprentice',
    departmentHi: 'योजनाएँ · छात्रवृत्ति · प्राइवेट व अप्रेंटिस',
    shortBioEn: 'Curates Sarkari Yojana, Scholarships, Admissions, Genuine Private Drives & NAPS/NATS Apprenticeships.',
    shortBioHi: 'सरकारी योजना, छात्रवृत्ति, प्रवेश, सत्यापित प्राइवेट नौकरियाँ और NAPS/NATS अप्रेंटिसशिप संभालती हैं।',
    shortBioMix: 'Sarkari Yojana, Scholarship, Admission, Verified Zero-Fee Private Jobs और NAPS/NATS Apprenticeship संभालती हैं।',
    fullBioEn:
      'Dedicated to welfare schemes, national & state scholarships, entrance admissions, zero-fee verified private corporate hiring, and Railway/PSU/Private apprenticeships with clear stipend and eligibility tables.',
    fullBioHi:
      'केंद्र व राज्य की जनकल्याणकारी योजनाओं, छात्रवृत्ति, प्रवेश परीक्षा, निःशुल्क सत्यापित प्राइवेट करियर और रेलवे/PSU अप्रेंटिसशिप की स्पष्ट व भरोसेमंद जानकारी तैयार करती हैं।',
    fullBioMix:
      'केंद्र व राज्य की Sarkari Yojana, Scholarships, Entrance Admissions, Zero-Fee Verified Private Careers और Railway/PSU/NAPS Apprenticeships की सरल व विस्तृत जानकारी तैयार करती हैं।',
    avatarPath: '/assets/team/naina_verma.png',
    accentColor: '#16A34A',
    defaultScopeHint: 'jobs',
  },
  {
    id: 'aditya-rao',
    name: 'Aditya Rao',
    code: 'CAM',
    tier: 'manager',
    roleEn: 'Current Affairs Manager',
    roleHi: 'करेंट अफेयर्स मैनेजर',
    roleMix: 'Current Affairs Manager (CAM)',
    departmentEn: 'Daily & Weekly Current Affairs',
    departmentHi: 'दैनिक व साप्ताहिक करेंट अफेयर्स',
    shortBioEn: 'Publishes Daily Sarvam-standard Current Affairs, Static GK boxes, Period Compilations & Daily Digests.',
    shortBioHi: 'दैनिक सर्वम-मानक करेंट अफेयर्स, स्टैटिक जीके, साप्ताहिक-मासिक संकलन और वन-लाइनर्स तैयार करते हैं।',
    shortBioMix: 'Daily Current Affairs, Static GK Box, RRB Q-A One-Liners और Weekly से 2-Year Compilations तैयार करते हैं।',
    fullBioEn:
      'Compiles verified daily current affairs from PIB, RBI, ISRO, and national dailies with unique visual context, Static GK links, bilingual RRB-style one-liners, and rolling weekly-to-2-year revision compilations.',
    fullBioHi:
      'PIB, RBI, ISRO और विश्वसनीय राष्ट्रीय स्रोतों से दैनिक करेंट अफेयर्स, स्टैटिक जीके, द्विभाषी वन-लाइनर्स और साप्ताहिक से 2-वर्षीय परीक्षा संकलन तैयार करते हैं।',
    fullBioMix:
      'PIB, RBI, ISRO और विश्वसनीय राष्ट्रीय स्रोतों से Daily Current Affairs, Static GK, Bilingual One-Liners और Weekly/Monthly/6M/1Y/2Y Exam Compilations तैयार करते हैं।',
    avatarPath: '/assets/team/aditya_rao.png',
    accentColor: '#EA580C',
    defaultScopeHint: 'exam_prep',
  },
  {
    id: 'shubham-tiwari',
    name: 'Shubham Tiwari',
    code: 'GSCM',
    tier: 'manager',
    roleEn: 'General Studies Manager',
    roleHi: 'सामान्य अध्ययन मैनेजर',
    roleMix: 'General Studies Manager (GSCM)',
    departmentEn: 'History · Polity · Geography · Economy',
    departmentHi: 'इतिहास · राजव्यवस्था · भूगोल · अर्थव्यवस्था',
    shortBioEn: 'Authors NCERT-aligned syllabus chapters and PYQ pointers for History, Polity, Geography & Economy.',
    shortBioHi: 'इतिहास, संविधान, भूगोल और अर्थव्यवस्था के NCERT आधारित अध्याय व PYQ नोट्स तैयार करते हैं।',
    shortBioMix: 'History, Polity, Geography और Economy के NCERT-based Syllabus Chapters व High-Yield PYQ Notes बनाते हैं।',
    fullBioEn:
      'Builds structured bilingual syllabus chapters, constitutional article tables, river/pass charts, and historical chronologies calibrated for Railway RRB, SSC, UPSC, and State PSC examinations.',
    fullBioHi:
      'रेलवे RRB, SSC, UPSC और राज्य लोक सेवा परीक्षाओं के लिए इतिहास, संविधान अनुच्छेद, भूगोल मानचित्र तथ्य व अर्थव्यवस्था के गहन अध्याय तैयार करते हैं।',
    fullBioMix:
      'Railway RRB, SSC, UPSC और Bihar/State PSC परीक्षाओं के लिए History, Polity Articles, Geography और Economy के गहन Bilingual Syllabus Chapters व Cheat Sheets बनाते हैं।',
    avatarPath: '/assets/team/shubham_tiwari.png',
    accentColor: '#9333EA',
    defaultScopeHint: 'exam_prep',
  },
  {
    id: 'neeraj-das',
    name: 'Neeraj Das',
    code: 'SCCM',
    tier: 'manager',
    roleEn: 'Science & Computer Manager',
    roleHi: 'विज्ञान एवं कंप्यूटर मैनेजर',
    roleMix: 'Science & Computer Manager (SCCM)',
    departmentEn: 'Physics · Chemistry · Biology · Technical',
    departmentHi: 'भौतिकी · रसायन · जीवविज्ञान · टेक्निकल',
    shortBioEn: 'Covers Physics, Chemistry, Biology, Computer & Technical Engineering recruitment syllabi.',
    shortBioHi: 'भौतिकी, रसायन, जीवविज्ञान, कंप्यूटर और टेक्निकल इंजीनियरिंग परीक्षा सामग्री संभालते हैं।',
    shortBioMix: 'Physics, Chemistry, Biology, Computer Awareness और Technical (ITI/Diploma/B.Tech) कंटेंट संभालते हैं।',
    fullBioEn:
      'Specializes in NCERT General Science capsules (formulas, SI units, chemical names, human biology), Computer Awareness, and Technical Job cross-sector mirroring for RRB ALP/JE, SSC JE, ISRO, and DRDO aspirants.',
    fullBioHi:
      'NCERT सामान्य विज्ञान (सूत्र, SI मात्रक, रासायनिक नाम, मानव शरीर तंत्र), कंप्यूटर ज्ञान तथा RRB ALP/JE, SSC JE, ISRO व DRDO टेक्निकल भर्तियों के लिए विशेषज्ञ सामग्री तैयार करते हैं।',
    fullBioMix:
      'NCERT General Science (Formulas, SI Units, pH, Human Biology), Computer Awareness और RRB ALP/JE, SSC JE, ISRO व DRDO जैसी Technical भर्तियों के लिए सटीक सामग्री तैयार करते हैं।',
    avatarPath: '/assets/team/neeraj_das.png',
    accentColor: '#0D9488',
    defaultScopeHint: 'exam_prep',
  },
  {
    id: 'vivek-kumar',
    name: 'Vivek Kumar',
    code: 'MRCM',
    tier: 'manager',
    roleEn: 'Maths & Reasoning Manager',
    roleHi: 'गणित एवं रीजनिंग मैनेजर',
    roleMix: 'Maths & Reasoning Manager (MRCM)',
    departmentEn: 'Maths · Reasoning · Shortcuts',
    departmentHi: 'गणित · रीजनिंग · शॉर्टकट ट्रिक्स',
    shortBioEn: 'Designs step-by-step Quantitative Aptitude, Reasoning PYQ solutions & exam-hall shortcut sheets.',
    shortBioHi: 'गणित व रीजनिंग के PYQ समाधान, शॉर्टकट ट्रिक्स और प्रैक्टिस सेट तैयार करते हैं।',
    shortBioMix: 'Quantitative Aptitude, Reasoning PYQ Solutions और Exam-Hall Shortcut Tricks के प्रैक्टिस सेट बनाते हैं।',
    fullBioEn:
      'Crafts crystal-clear arithmetic, algebra, geometry, and logical reasoning question banks with verified step-by-step bilingual solutions for Railway, SSC, and Banking speed optimization.',
    fullBioHi:
      'रेलवे, SSC और बैंकिंग परीक्षाओं में तेज़ सटीकता के लिए अंकगणित, बीजगणित, ज्यामिति व तार्किक रीजनिंग के सत्यापित समाधान और प्रैक्टिस सेट तैयार करते हैं।',
    fullBioMix:
      'Railway, SSC और Banking परीक्षाओं में तेज़ व सटीक हल के लिए Arithmetic, Advance Maths और Logical Reasoning के Verified Step-by-Step Solutions बनाते हैं।',
    avatarPath: '/assets/team/vivek_kumar.png',
    accentColor: '#2563EB',
    defaultScopeHint: 'exam_prep',
  },
  {
    id: 'simran-kaur',
    name: 'Simran Kaur',
    code: 'LSMM',
    tier: 'manager',
    roleEn: 'Language & Study Manager',
    roleHi: 'भाषा एवं अध्ययन सामग्री मैनेजर',
    roleMix: 'Language & Study Manager (LSMM)',
    departmentEn: 'Hindi · English · Class Notes',
    departmentHi: 'हिंदी · अंग्रेज़ी · क्लास नोट्स',
    shortBioEn: 'Maintains simple Hinglish-Devanagari editorial clarity, YouTube Class Notes & bilingual polish.',
    shortBioHi: 'सरल हिंदी-इंग्लिश संपादकीय भाषा, यूट्यूब क्लास नोट्स और द्विभाषी शुद्धता सुनिश्चित करती हैं।',
    shortBioMix: 'सरल Hindi-English Mix Editorial Clarity, YouTube Class Notes और Bilingual Polish सुनिश्चित करती हैं।',
    fullBioEn:
      'Ensures every recruitment guide and study capsule reads naturally in friendly Hindi-English mix, curates structured YouTube/Live Class Notes cards, and polishes Hindi & English grammar sections.',
    fullBioHi:
      'यह सुनिश्चित करती हैं कि हर भर्ती लेख और अध्ययन नोट्स सरल व स्वाभाविक हिंदी-इंग्लिश भाषा में हों, तथा यूट्यूब क्लास नोट्स कार्ड्स को प्रैक्टिस सेट सहित व्यवस्थित करती हैं।',
    fullBioMix:
      'यह सुनिश्चित करती हैं कि पोर्टल का हर आर्टिकल और Study Capsule सरल Hindi-English Mix भाषा में हो, तथा YouTube Class Notes Cards को Practice Set व One-Liners सहित तैयार करती हैं।',
    avatarPath: '/assets/team/simran_kaur.png',
    accentColor: '#DB2777',
    defaultScopeHint: 'exam_prep',
  },
  {
    id: 'ananya-bose',
    name: 'Ananya Bose',
    code: 'TAM',
    tier: 'manager',
    roleEn: 'Test & Assessment Manager',
    roleHi: 'टेस्ट एवं मूल्यांकन मैनेजर',
    roleMix: 'Test & Assessment Manager (TAM)',
    departmentEn: 'Full-Length PYQ Mock Tests · Quizzes',
    departmentHi: 'फुल-लेंथ PYQ मॉक टेस्ट · क्विज़',
    shortBioEn: 'Builds authentic TCS iON Full-Length Mixed PYQ Mock Tests with real exam timing & negative marking.',
    shortBioHi: 'असली परीक्षा पैटर्न, टाइमर और नेगेटिव मार्किंग के साथ फुल-लेंथ PYQ मॉक टेस्ट व क्विज़ बनाती हैं।',
    shortBioMix: 'Real Exam Timer व Negative Marking के साथ 100% Authentic Full-Length PYQ Mock Tests व Quizzes बनाती हैं।',
    fullBioEn:
      'Architects full-length 75–100+ question TCS iON CBT Mock Tests from authentic past shifts of RRB ALP, NTPC, Group D, SSC CGL/CHSL/GD, Banking, and Bihar exams with zero answer-key discrepancies.',
    fullBioHi:
      'RRB ALP, NTPC, Group D, SSC CGL/CHSL/GD, बैंकिंग और बिहार परीक्षाओं के वास्तविक पूर्व-वर्ष प्रश्नपत्रों से सटीक फुल-लेंथ CBT मॉक टेस्ट और विषय-वार क्विज़ तैयार करती हैं।',
    fullBioMix:
      'RRB ALP, NTPC, Group D, SSC CGL/CHSL/GD, Banking और Bihar Exams के असली Previous Year Papers से 75–100+ सवालों वाले TCS iON CBT Mock Tests व Quizzes बनाती हैं।',
    avatarPath: '/assets/team/ananya_bose.png',
    accentColor: '#0891B2',
    defaultScopeHint: 'exam_prep',
  },
  {
    id: 'sana-sheikh',
    name: 'Sana Sheikh',
    code: 'CPPM',
    tier: 'manager',
    roleEn: 'Content Publishing Manager',
    roleHi: 'कंटेंट पब्लिशिंग मैनेजर',
    roleMix: 'Content Publishing Manager (CPPM)',
    departmentEn: 'Syllabus Sync · PDF · Upload · SEO',
    departmentHi: 'सिलेबस सिंक · PDF · अपलोड · SEO',
    shortBioEn: 'Verifies Official Notification & Syllabus PDFs, offline HTML downloads, and clean SEO indexing.',
    shortBioHi: 'आधिकारिक नोटिफिकेशन व सिलेबस PDF, ऑफ़लाइन HTML डाउनलोड और SEO इंडेक्सिंग सत्यापित करती हैं।',
    shortBioMix: 'Official Notification & Syllabus Direct Links, Offline HTML Downloads और Portal SEO Indexing संभालती हैं।',
    fullBioEn:
      'Guards link authenticity across every job and exam page — syncing Official Syllabus direct links, checking offline revision HTML sheets, removing duplicates, and keeping internal search snippets razor-sharp.',
    fullBioHi:
      'हर भर्ती और परीक्षा पेज पर आधिकारिक सिलेबस व नोटिफिकेशन लिंक की सत्यता, ऑफ़लाइन रिवीज़न शीट्स और इंटरनल सर्च गुणवत्ता की निगरानी करती हैं।',
    fullBioMix:
      'हर भर्ती पेज पर Official Syllabus व Notification Direct Links की सत्यता, Offline HTML Revision Sheets और Portal Internal Search Quality की निगरानी करती हैं।',
    avatarPath: '/assets/team/sana_sheikh.png',
    accentColor: '#059669',
    defaultScopeHint: 'jobs',
  },
] as const;

export function isTeamMemberOnline(lastActiveAt: string | null | undefined, nowMs = Date.now()): boolean {
  if (!lastActiveAt) return false;
  const ts = Date.parse(lastActiveAt);
  if (Number.isNaN(ts)) return false;
  const diff = nowMs - ts;
  return diff >= 0 && diff <= TEAM_ONLINE_WINDOW_MS;
}

export function getTeamMemberById(id: string | null | undefined): TeamMemberProfile | undefined {
  if (!id) return undefined;
  return NEXTGENERA_TEAM_DIRECTORY.find((m) => m.id === id);
}

/**
 * Normalizes legacy single `assignedTeamMemberId` and new `assignedTeamMemberIds[]`
 * into a clean deduplicated array of valid NextGenEra Team member IDs.
 */
export function getAssignedTeamMemberIds(rec: {
  assignedTeamMemberId?: string | null;
  assignedTeamMemberIds?: string[] | null;
}): string[] {
  const validSet = new Set(NEXTGENERA_TEAM_DIRECTORY.map((m) => m.id));
  const out: string[] = [];
  if (Array.isArray(rec.assignedTeamMemberIds)) {
    for (const id of rec.assignedTeamMemberIds) {
      if (id && validSet.has(id) && !out.includes(id)) out.push(id);
    }
  }
  if (rec.assignedTeamMemberId && validSet.has(rec.assignedTeamMemberId) && !out.includes(rec.assignedTeamMemberId)) {
    out.push(rec.assignedTeamMemberId);
  }
  return out;
}

