/**
 * Pan-India Official Recruitment Boards, State Commissions, PSUs, Defence,
 * Railway Zones, Banking Bodies & Verified Reputed Private Companies Master Discovery Checklist.
 *
 * Served strictly from server RAM via `job_get_india_board_checklist` (ZERO Firebase quota reads!)
 * so connected AI models systematically scan EVERY major & minor Indian exam board and never miss
 * active notifications or re-openings (such as Bihar BPSC AEDO Re-Opening, BSSC, BPSSC, CSBC, etc.).
 */

export interface OfficialBoardEntry {
  board: string;
  officialDomain: string;
  region: string;
  sector: 'govt' | 'private' | 'technical' | 'apprenticeship';
  keyExams: string[];
  notes?: string;
}

export const CENTRAL_GOVT_BOARDS: readonly OfficialBoardEntry[] = [
  {
    board: 'UPSC (Union Public Service Commission)',
    officialDomain: 'https://upsc.gov.in',
    region: 'All India',
    sector: 'govt',
    keyExams: ['CSE (IAS/IPS)', 'CDS', 'NDA & NA', 'CAPF (AC)', 'IES/ESE', 'CMS', 'EPFO EO/AO/APFC', 'SO/Steno'],
  },
  {
    board: 'SSC (Staff Selection Commission — New Portal)',
    officialDomain: 'https://ssc.gov.in',
    region: 'All India',
    sector: 'govt',
    keyExams: ['CGL', 'CHSL (10+2)', 'MTS & Havaldar', 'GD Constable', 'CPO SI', 'Stenographer Grade C & D', 'Junior Engineer (JE)', 'Selection Post Phase XII/XIII/XIV', 'JHT'],
  },
  {
    board: 'Railway Recruitment Boards (All 21 RRBs — Chandigarh, Patna, Mumbai, Prayagraj, Secunderabad, etc.)',
    officialDomain: 'https://www.rrbcdg.gov.in',
    region: 'All India',
    sector: 'govt',
    keyExams: ['RRB NTPC (Graduate & UG)', 'RRB ALP', 'RRB Technician Grade I & III', 'RRB JE / DMS / CMA', 'RRB Group D (Level-1)', 'RPF Constable & SI', 'RRB Paramedical', 'RRB Ministerial & Isolated'],
    notes: 'Also check https://www.rrbpatna.gov.in and https://www.rrbapply.gov.in for live active forms & corrigenda.',
  },
  {
    board: 'Railway Recruitment Cells (All 16 RRCs — Act Apprentice & Sports/Scouts Quota)',
    officialDomain: 'https://www.rrcnr.org',
    region: 'All India',
    sector: 'apprenticeship',
    keyExams: ['RRC NR', 'RRC WR (rrc-wr.com)', 'RRC CR (rrccr.com)', 'RRC ECR Patna (rrcecr.gov.in)', 'RRC ER', 'RRC SER', 'RRC SCR', 'RRC NWR', 'RRC NCR', 'RRC NER', 'RRC WCR', 'RRC SECR', 'RRC SWR', 'RRC SR', 'RRC NFR', 'RRC ECoR', 'BLW/CLW/ICF/PLW/RCF'],
  },
  {
    board: 'IBPS (Institute of Banking Personnel Selection)',
    officialDomain: 'https://www.ibps.in',
    region: 'All India',
    sector: 'govt',
    keyExams: ['IBPS PO/MT', 'IBPS Clerk (CSA)', 'IBPS SO', 'IBPS RRB Officer Scale I/II/III', 'IBPS RRB Office Assistant'],
  },
  {
    board: 'SBI & Regulatory Banking (RBI, NABARD, SEBI, SIDBI, EXIM, LIC, NIACL, NICL, UIIC, OICL)',
    officialDomain: 'https://sbi.co.in/web/careers',
    region: 'All India',
    sector: 'govt',
    keyExams: ['SBI PO', 'SBI Clerk (JA)', 'SBI CBO', 'SBI SO', 'SBI Apprentice', 'RBI Grade B', 'RBI Assistant', 'NABARD Grade A/B', 'SEBI Grade A', 'LIC AAO/ADO/Assistant', 'NIACL AO/Assistant'],
  },
  {
    board: 'India Post GDS & Postal Circle',
    officialDomain: 'https://indiapostgdsonline.gov.in',
    region: 'All India',
    sector: 'govt',
    keyExams: ['India Post GDS (BPM/ABPM/Dak Sevak)', 'GDS Merit Lists (1st to 6th)', 'Postal Assistant / Postman', 'Staff Car Driver (Offline)'],
  },
  {
    board: 'Defence & Paramilitary Forces (Army, Navy, Air Force, Coast Guard, CAPF, MES, BRO, HQ Civilian Offline)',
    officialDomain: 'https://joinindianarmy.nic.in',
    region: 'All India',
    sector: 'govt',
    keyExams: ['Agniveer Army/Navy/IAF', 'AFCAT', 'Indian Coast Guard Navik/Yantrik', 'BSF/CRPF/CISF/ITBP/SSB Tradesman & HCM', 'MES', 'BRO GREF', 'Army/Navy/Air Force Station HQ Civilian Group C (Pure Offline Forms)', 'AOC Material Assistant/Tradesman'],
  },
  {
    board: 'Space, Atomic & Defence R&D (ISRO, DRDO, BARC, NPCIL, ECIL, CSIR, ICMR)',
    officialDomain: 'https://www.isro.gov.in/Careers.html',
    region: 'All India',
    sector: 'technical',
    keyExams: ['ISRO Scientist/Engineer SC', 'ISRO Technical Assistant / Technician-B', 'DRDO CEPTAM STA-B & Tech-A', 'DRDO RAC Scientist-B', 'DRDO Apprentice', 'BARC OCES/DGFS & Stipendiary Trainee', 'NPCIL Executive Trainee & Stipendiary Trainee'],
  },
  {
    board: 'Maharatna & Navratna PSUs (ONGC, IOCL, NTPC, BHEL, GAIL, SAIL, PGCIL, BEL, HAL, Coal India, HPCL, BPCL, NALCO, NLC, AAI)',
    officialDomain: 'https://www.bhel.com/careers',
    region: 'All India',
    sector: 'technical',
    keyExams: ['GATE Executive Trainee / Management Trainee', 'Diploma Trainee / Junior Engineer', 'ITI Artisan / Technician / Attendant', 'PSU Act Apprenticeships', 'AAI ATC Junior Executive'],
  },
  {
    board: 'Central Teaching, Healthcare, Courts & Autonomous Bodies (KVS, NVS, EMRS, CTET, NTA, AIIMS, ESIC, EPFO, Supreme Court, FCI, CWC)',
    officialDomain: 'https://exams.nta.ac.in',
    region: 'All India',
    sector: 'govt',
    keyExams: ['CBSE CTET', 'KVS PRT/TGT/PGT', 'NVS Non-Teaching & Teaching', 'EMRS', 'AIIMS NORCET / CRE', 'ESIC UDC/MTS/Nursing', 'FCI AG-III', 'Supreme Court JCA', 'NTA CUET/JEE/NEET/UGC NET/Office Assistant'],
  },
  {
    board: 'National Apprenticeship & Scholarship Portals (NAPS, NATS 2.0, NSP, PM Schemes)',
    officialDomain: 'https://www.apprenticeshipindia.gov.in',
    region: 'All India',
    sector: 'apprenticeship',
    keyExams: ['NAPS ITI/10th/12th Apprenticeships', 'NATS 2.0 Graduate/Diploma Apprenticeships (nats.education.gov.in)', 'National Scholarship Portal (scholarships.gov.in)', 'PM-KISAN / PM-Surya Ghar / PM-Vishwakarma'],
  },
];

export const STATE_AND_UT_BOARDS: readonly OfficialBoardEntry[] = [
  // ==================== 1. BIHAR (Deep Priority + District-Level Coverage) ====================
  {
    board: 'Bihar — BPSC, BSSC, BPSSC, CSBC, BTSC, BCECEB, BSPHCL, Beltron (BSCDC), SHS, Patna High Court & District Collectorates',
    officialDomain: 'https://bpsc.bihar.gov.in',
    region: 'Bihar',
    sector: 'govt',
    keyExams: [
      'BPSC Integrated CCE (70th/71st/72nd)',
      'BPSC TRE (School Teacher Recruitment)',
      'BPSC AEDO (Assistant Education Development Officer — check Re-Openings & Corrigenda!)',
      'BPSC Assistant / Block Horticulture / Agriculture / Auditor / Vice Principal / Headmaster',
      'BSSC Inter Level (2nd/3rd) & BSSC CGL-4 (bssc.bihar.gov.in)',
      'BPSSC Bihar Police Daroga SI / Prohibition SI / Forest Range Officer (bpssc.bihar.gov.in)',
      'CSBC Bihar Police Constable / Prohibition Constable / Home Guard Driver (csbc.bihar.gov.in)',
      'BTSC Technical / ANM / Pharmacist / ITI Instructor / JE / Dresser (btsc.bihar.gov.in)',
      'BSPHCL Technician Grade III / Junior Accounts Clerk / JEE / Store Assistant (bsphcl.co.in)',
      'Bihar Beltron (BSCDC) DEO / Programmer / Stenographer (bsedc.bihar.gov.in)',
      'State Health Society Bihar (SHS) CHO / ANM / Lab Technician / Staff Nurse (shs.bihar.gov.in)',
      'BCECEB Amin / LRC / ITICAT / DCECE / Bihar DElEd (bceceboard.bihar.gov.in)',
      'Patna High Court Assistant / Mazdoor / Stenographer / Civil Court Peon & Clerk (patnahighcourt.gov.in)',
      'Bihar Vidhan Sabha & Vidhan Parishad Security Guard / DEO / Office Attendant',
      'Bihar District Collectorate / Jeevika (BRLPS) / Vikas Mitra / Anganwadi / Tola Sevak',
    ],
    notes: 'CRITICAL: Check bpsc.bihar.gov.in daily notice board for Re-Opened forms (e.g., AEDO Advt. 16/2026), addendum dates, Beltron DEO notices & District Collectorate offline/online notices!',
  },
  // ==================== 2. UTTAR PRADESH ====================
  {
    board: 'Uttar Pradesh — UPPSC, UPSSSC, UPPRPB, UPPCL, UPRVUNL, Allahabad High Court & UP District/Basic Education',
    officialDomain: 'https://uppsc.up.nic.in',
    region: 'Uttar Pradesh',
    sector: 'govt',
    keyExams: ['UPPSC PCS / RO-ARO / LT Grade / Staff Nurse / APO', 'UPSSSC PET / Lekhpal / VDO / Junior Assistant / AGTA / JE (upsssc.gov.in)', 'UP Police Constable / SI / Computer Operator / Radio Operator (uppbpb.gov.in)', 'UPPCL TG-2 / JE / Executive Assistant', 'Allahabad High Court Group C & D / RO-ARO', 'UPTET / Super TET / UP NHM / Anganwadi District'],
  },
  // ==================== 3. MADHYA PRADESH ====================
  {
    board: 'Madhya Pradesh — MPPSC, MPESB (Vyapam), MP Police, MP High Court, MPPKVVCL & MP NHM',
    officialDomain: 'https://mppsc.mp.gov.in',
    region: 'Madhya Pradesh',
    sector: 'govt',
    keyExams: ['MPPSC State Service / Forest / Assistant Professor / SET', 'MPESB Police Constable / SI / Patwari / Group 2-3-4-5 / MPTET Varg 1-2-3 (esb.mp.gov.in)', 'MP High Court Grade 3/Steno/Civil Judge', 'MP Electricity Board AE/JE/Line Attendant', 'MP NHM CHO/Staff Nurse'],
  },
  // ==================== 4. RAJASTHAN ====================
  {
    board: 'Rajasthan — RPSC, RSSB (RSMSSB), Rajasthan Police, Rajasthan High Court, RVUNL & NHM',
    officialDomain: 'https://rpsc.rajasthan.gov.in',
    region: 'Rajasthan',
    sector: 'govt',
    keyExams: ['RPSC RAS / SI / 1st & 2nd Grade Teacher / EO-RO / Senior Teacher', 'RSSB CET (12th & Grad) / Patwari / LDC / VDO / Animal Attendant / JE / REET (rssb.rajasthan.gov.in)', 'Rajasthan Police Constable / RAC', 'Rajasthan High Court Clerk/Civil Judge/Class IV', 'RVUNL Technical Helper / JE'],
  },
  // ==================== 5. JHARKHAND ====================
  {
    board: 'Jharkhand — JPSC, JSSC, Jharkhand Police, JAC, JUVNL & Jharkhand High Court',
    officialDomain: 'https://jssc.jharkhand.gov.in',
    region: 'Jharkhand',
    sector: 'govt',
    keyExams: ['JPSC Civil Services / CDPO / Food Safety Officer', 'JSSC CGL / Excise Constable / Police Constable / Inter Level / JTET / Paramedical / Technical / Lady Supervisor', 'Jharkhand High Court Assistant/Clerk/Typist', 'JUVNL Technical & JE'],
  },
  // ==================== 6. UTTARAKHAND ====================
  {
    board: 'Uttarakhand — UKPSC, UKSSSC, Uttarakhand Police, UJVNL/UPCL & Uttarakhand High Court',
    officialDomain: 'https://sssc.uk.gov.in',
    region: 'Uttarakhand',
    sector: 'govt',
    keyExams: ['UKPSC PCS / RO-ARO / JE / Lecturer / Lower PCS (psc.uk.gov.in)', 'UKSSSC Sub Inspector (SI) / Platoon Commander / Fire Officer / VDO / Group C / Police Constable / LT Teacher / Forest Guard', 'UPCL/PTCUL AE & JE'],
  },
  // ==================== 7. HARYANA ====================
  {
    board: 'Haryana — HPSC, HSSC, Haryana Police, HKRN, Punjab & Haryana High Court',
    officialDomain: 'https://hssc.gov.in',
    region: 'Haryana',
    sector: 'govt',
    keyExams: ['HPSC HCS / PGT / ADO / AE / Assistant Professor (hpsc.gov.in)', 'HSSC CET Group C & D / Haryana Police Constable & SI / Clerk / Canal Patwari / ALM / JE', 'HTET & HKRN State Contracts'],
  },
  // ==================== 8. WEST BENGAL ====================
  {
    board: 'West Bengal — WBPSC, WBPRB, WBSSC, WBSETCL/WBSEDCL, WBHRB & Calcutta High Court',
    officialDomain: 'https://psc.wb.gov.in',
    region: 'West Bengal',
    sector: 'govt',
    keyExams: ['WBCS / WBPSC Clerkship / Miscellaneous / Food SI / JE', 'WB Police Constable / SI / Kolkata Police (prb.wb.gov.in)', 'WBSETCL Technical Assistant / JE / Office Executive / Linesman (wbsetcl.in)', 'WB Primary TET / SLST / WBHRB Staff Nurse & Medical Officer'],
  },
  // ==================== 9. MAHARASHTRA ====================
  {
    board: 'Maharashtra — MPSC, Maharashtra Police, Mahagenco/MahaTransco/MahaDiscom, BMC, Zilla Parishad & Bombay HC',
    officialDomain: 'https://mpsc.gov.in',
    region: 'Maharashtra',
    sector: 'govt',
    keyExams: ['MPSC Rajyaseva / Combine Group B & C / Technical Services', 'Maharashtra Police Bharti (Constable/SRPF/Driver)', 'MSEB / Mahadiscom Vidyut Sahayak / JE / Technician', 'Talathi / Zilla Parishad District Bharti / BMC / MSRTC'],
  },
  // ==================== 10. GUJARAT ====================
  {
    board: 'Gujarat — GPSC, GSSSB, Gujarat Police (LRD/PSI), GPSSB, GUVNL & Gujarat High Court',
    officialDomain: 'https://gpsc.gujarat.gov.in',
    region: 'Gujarat',
    sector: 'govt',
    keyExams: ['GPSC Class 1-2 / STI / DySO / Account Officer', 'GSSSB CCE / Junior Clerk / Head Clerk / Sub Auditor (gsssb.gujarat.gov.in)', 'Gujarat Police LRD Constable & PSI', 'GUVNL/PGVCL/DGVCL Vidyut Sahayak / JE', 'Gujarat High Court Assistant/Peon'],
  },
  // ==================== 11. CHHATTISGARH ====================
  {
    board: 'Chhattisgarh — CGPSC, CG Vyapam (CPEB), CG Police & Chhattisgarh High Court',
    officialDomain: 'https://vyapam.cgstate.gov.in',
    region: 'Chhattisgarh',
    sector: 'govt',
    keyExams: ['CGPSC State Service / Forest / Assistant Professor (psc.cg.gov.in)', 'CG Vyapam Hostel Warden / Patwari / RI / Teacher / ADEO / Amin / Lab Tech', 'CG Police Constable / CAF / SI', 'Bilaspur High Court Assistant/AG-III'],
  },
  // ==================== 12. ODISHA ====================
  {
    board: 'Odisha — OPSC, OSSC, OSSSC, Odisha Police & Orissa High Court',
    officialDomain: 'https://www.ossc.gov.in',
    region: 'Odisha',
    sector: 'govt',
    keyExams: ['OPSC OAS / OCS / Assistant Section Officer (opsc.gov.in)', 'OSSC CGL / Combined Technical / CHSL / Traffic Constable', 'OSSSC RI / ARI / Amin / ICDS Supervisor / Forest Guard / Livestock Inspector (osssc.gov.in)', 'Odisha Police Constable/SI'],
  },
  // ==================== 13. PUNJAB ====================
  {
    board: 'Punjab — PPSC, PSSSB, Punjab Police, PSPCL & Punjab & Haryana High Court',
    officialDomain: 'https://sssb.punjab.gov.in',
    region: 'Punjab',
    sector: 'govt',
    keyExams: ['PPSC PCS / Naib Tehsildar / Cooperative Inspector / JE (ppsc.gov.in)', 'PSSSB Clerk / Patwari / Senior Assistant / Excise Inspector / VDO / Forest Guard', 'Punjab Police Constable & SI (punjabpolice.gov.in)', 'PSPCL ALM / JE / Clerk'],
  },
  // ==================== 14. HIMACHAL PRADESH ====================
  {
    board: 'Himachal Pradesh — HPPSC, HPRCA (formerly HPSSC), HP Police & HP High Court',
    officialDomain: 'https://hppsc.hp.gov.in',
    region: 'Himachal Pradesh',
    sector: 'govt',
    keyExams: ['HPPSC HPAS / Allied Services / PGT / Naib Tehsildar', 'HPRCA JOA IT / Clerk / Patwari / TGT / Staff Nurse / JE', 'HP Police Constable & Forest Guard'],
  },
  // ==================== 15. TAMIL NADU ====================
  {
    board: 'Tamil Nadu — TNPSC, TNUSRB, TRB, TNMRB, TANGEDCO & Madras High Court',
    officialDomain: 'https://www.tnpsc.gov.in',
    region: 'Tamil Nadu',
    sector: 'govt',
    keyExams: ['TNPSC Group 1 / Group 2 & 2A / Group 4 (VAO/Typist/Junior Assistant)', 'TNUSRB Police Constable (Gr-II) & Sub-Inspector (tnusrb.tn.gov.in)', 'TRB PG/BT/SGT Teachers', 'TNMRB Nurses/Pharmacists & TANGEDCO Field Assistant/AE'],
  },
  // ==================== 16. KARNATAKA ====================
  {
    board: 'Karnataka — KPSC, KEA, KSP (Karnataka Police), KPTCL & Karnataka High Court',
    officialDomain: 'https://kpsc.kar.nic.in',
    region: 'Karnataka',
    sector: 'govt',
    keyExams: ['KPSC KAS / FDA / SDA / PDO / Group B & C', 'KEA Village Accountant / Commercial Tax Inspector / Welfare Officer (cetonline.karnataka.gov.in)', 'KSP Civil & Armed Police Constable / PSI', 'KPTCL Junior Engineer / Junior Lineman'],
  },
  // ==================== 17. ANDHRA PRADESH ====================
  {
    board: 'Andhra Pradesh — APPSC, AP SLPRB (Police), AP DSC & AP High Court',
    officialDomain: 'https://psc.ap.gov.in',
    region: 'Andhra Pradesh',
    sector: 'govt',
    keyExams: ['APPSC Group 1 / Group 2 / Group 4 / Forest Beat Officer / Polytechnic Lecturer', 'AP Mega DSC School Assistant & SGT', 'AP Police Constable & SI (slprb.ap.gov.in)', 'AP Grama/Ward Sachivalayam & AP High Court'],
  },
  // ==================== 18. TELANGANA ====================
  {
    board: 'Telangana — TGPSC (TSPSC), TSLPRB (Police), TG DSC, TGNPDCL/TGSPDCL',
    officialDomain: 'https://www.tspsc.gov.in',
    region: 'Telangana',
    sector: 'govt',
    keyExams: ['TGPSC Group 1 / Group 2 / Group 3 / Group 4 / Hostel Welfare / AEE', 'TSLPRB Police Constable & SI (tslprb.in)', 'Telangana DSC / Gurukul Teacher', 'TGSPDCL/TGNPDCL JLM & AE'],
  },
  // ==================== 19. KERALA ====================
  {
    board: 'Kerala — Kerala PSC (Thulasi), Kerala Police, KSEB & Kerala High Court',
    officialDomain: 'https://www.keralapsc.gov.in',
    region: 'Kerala',
    sector: 'govt',
    keyExams: ['Kerala PSC KAS / LDC / LGS / Secretariat Assistant / University Assistant / Village Field Assistant', 'Kerala Police Civil Police Officer (CPO) & SI', 'KSEB Sub Engineer / Mazdoor', 'Kerala High Court Assistant'],
  },
  // ==================== 20. ASSAM ====================
  {
    board: 'Assam — APSC, SLPRB (Assam Police), ADRE (SEBA/SLRC) & Gauhati High Court',
    officialDomain: 'https://apsc.nic.in',
    region: 'Assam',
    sector: 'govt',
    keyExams: ['APSC CCE / Research Assistant / JE / Forest Ranger', 'Assam Direct Recruitment Examination (ADRE Grade III & Grade IV)', 'SLPRB Assam Police AB/UB Constable, SI, Forest Guard & Grade IV (slprbassam.in)', 'Assam TET & DME Health'],
  },
  // ==================== 21. TRIPURA ====================
  {
    board: 'Tripura — TPSC, JRBT, TRBT & Tripura Police',
    officialDomain: 'https://tpsc.tripura.gov.in',
    region: 'Tripura',
    sector: 'govt',
    keyExams: ['TPSC TCS/TPS Combined Competitive / Election Inspector / Personal Assistant / JE', 'JRBT Group C & Group D', 'TRBT TET/STPGT & Tripura Police Constable/Rifleman'],
  },
  // ==================== 22. MANIPUR ====================
  {
    board: 'Manipur — MPSC, Manipur Police & State Directorates',
    officialDomain: 'https://mpscmanipur.gov.in',
    region: 'Manipur',
    sector: 'govt',
    keyExams: ['MPSC Manipur Civil Services Combined / Judicial / Medical Officer', 'Manipur Police Rifleman/Constable/SI', 'Manipur Education & Health Department Group C/D'],
  },
  // ==================== 23. MEGHALAYA ====================
  {
    board: 'Meghalaya — MPSC (Meghalaya), District Selection Committees (DSC) & Meghalaya Police',
    officialDomain: 'https://mpsc.nic.in',
    region: 'Meghalaya',
    sector: 'govt',
    keyExams: ['MPSC MCS / MPS / LDA / Junior Engineer / Inspector', 'Meghalaya Police AB/UB Constable & SI (megpolice.gov.in)', 'District Selection Committee (DSC) Clerk/Typist/Grade IV'],
  },
  // ==================== 24. MIZORAM ====================
  {
    board: 'Mizoram — MPSC (Mizoram), MSSSB & Mizoram Police',
    officialDomain: 'https://mpsc.mizoram.gov.in',
    region: 'Mizoram',
    sector: 'govt',
    keyExams: ['MPSC Mizoram Civil Services / Combined Technical / Assistant Grade', 'MSSSB LDC / UDC / Staff Nurse / Technical (msssb.mizoram.gov.in)', 'Mizoram Police Constable'],
  },
  // ==================== 25. NAGALAND ====================
  {
    board: 'Nagaland — NPSC, NSSB & Nagaland Police',
    officialDomain: 'https://npsc.nagaland.gov.in',
    region: 'Nagaland',
    sector: 'govt',
    keyExams: ['NPSC NCS / NPS / Combined Technical Services Exam (CTSE)', 'NSSB Combined Staff Recruitment Exam (CSRE — LDC/LDA/Junior Assistant, nssb.nagaland.gov.in)', 'Nagaland Police Constable'],
  },
  // ==================== 26. ARUNACHAL PRADESH ====================
  {
    board: 'Arunachal Pradesh — APPSC & APSSB (Staff Selection Board)',
    officialDomain: 'https://apssb.nic.in',
    region: 'Arunachal Pradesh',
    sector: 'govt',
    keyExams: ['APPSC APPSCCE / AE / Medical Officer (appsc.gov.in)', 'APSSB Combined Secondary Level (CSLE) / Combined Higher Secondary (CHSLE) / CGL / Constable / Forest Guard'],
  },
  // ==================== 27. SIKKIM ====================
  {
    board: 'Sikkim — SPSC & Sikkim Police',
    officialDomain: 'https://spsc.sikkim.gov.in',
    region: 'Sikkim',
    sector: 'govt',
    keyExams: ['SPSC Under Secretary / Accounts Officer / Sub-Inspector / LDC / Staff Nurse / Assistant Engineer', 'Sikkim Police Constable & IRB'],
  },
  // ==================== 28. GOA ====================
  {
    board: 'Goa — Goa PSC & Goa Staff Selection Commission (GSSC)',
    officialDomain: 'https://gpsc.goa.gov.in',
    region: 'Goa',
    sector: 'govt',
    keyExams: ['Goa PSC Civil Services / Junior Scale Officer / Assistant Professor', 'Goa Staff Selection Commission (gssc.goa.gov.in) LDC / MTS / Junior Stenographer / Police Constable'],
  },
  // ==================== 8 UNION TERRITORIES (INDIVIDUAL COVERAGE) ====================
  {
    board: 'UT 1: Delhi (NCT) — DSSSB, Delhi Police, Delhi High Court, DMRC & NDMC',
    officialDomain: 'https://dsssb.delhi.gov.in',
    region: 'Delhi',
    sector: 'govt',
    keyExams: ['DSSSB PRT/TGT/PGT/LDC/Junior Assistant/MTS/Nursing/JE/Warder/Matron', 'Delhi Police Constable/HCM/Driver/SI', 'Delhi High Court SPA/JJA', 'DMRC & DDA Technical/Non-Technical'],
  },
  {
    board: 'UT 2: Jammu & Kashmir — JKPSC, JKSSB, J&K Police & J&K High Court',
    officialDomain: 'https://jkssb.nic.in',
    region: 'Jammu & Kashmir',
    sector: 'govt',
    keyExams: ['JKPSC JKAS / Prosecuting Officer / Lecturer / Medical Officer (jkpsc.nic.in)', 'JKSSB Police Constable / Sub Inspector / Junior Assistant / Patwari / Naib Tehsildar / JE / Supervisor / Accounts Assistant'],
  },
  {
    board: 'UT 3: Ladakh — LAHD-SSRB (Leh & Kargil) & Ladakh Police',
    officialDomain: 'https://leh.nic.in',
    region: 'Ladakh',
    sector: 'govt',
    keyExams: ['LAHD-SSRB Leh & Kargil District Cadre Group B/C/D (kargil.nic.in)', 'Ladakh Police Constable & UT Administration Recruitment'],
  },
  {
    board: 'UT 4: Chandigarh — Chandigarh Administration, Education Dept & Chandigarh Police',
    officialDomain: 'https://chandigarhpolice.gov.in',
    region: 'Chandigarh',
    sector: 'govt',
    keyExams: ['Chandigarh Police Constable/ASI/IT Constable', 'Chandigarh Education JBT/TGT/PGT/NTT (chdeducation.gov.in)', 'Chandigarh Municipal Corp & PGI Chandigarh'],
  },
  {
    board: 'UT 5: Puducherry — Government of Puducherry Recruitment Portal & Police',
    officialDomain: 'https://recruitment.py.gov.in',
    region: 'Puducherry',
    sector: 'govt',
    keyExams: ['Puducherry UDC / LDC / MTS / Police Constable / Home Guard / Nursing Officer / JE'],
  },
  {
    board: 'UT 6: Andaman & Nicobar Islands — A&N Administration e-Recruitment & Police',
    officialDomain: 'https://erecruitment.andaman.gov.in',
    region: 'Andaman & Nicobar Islands',
    sector: 'govt',
    keyExams: ['A&N Higher Grade Clerk / LDC / Patwari / Police Constable / Primary School Teacher / JE'],
  },
  {
    board: 'UT 7: Dadra & Nagar Haveli and Daman & Diu — UT Recruitment Portal & Police',
    officialDomain: 'https://ddd.gov.in',
    region: 'Dadra & Nagar Haveli and Daman & Diu',
    sector: 'govt',
    keyExams: ['DNH & DD LDC / Assistant Teacher / Staff Nurse / Police Constable / JE / Panchayat Secretary'],
  },
  {
    board: 'UT 8: Lakshadweep — Lakshadweep Administration Recruitment Portal',
    officialDomain: 'https://lakshadweep.gov.in',
    region: 'Lakshadweep',
    sector: 'govt',
    keyExams: ['Lakshadweep Police Constable / LDC / Primary Teacher / Staff Nurse / Junior Engineer / MTS'],
  },
];

export const REPUTED_PRIVATE_COMPANIES: readonly OfficialBoardEntry[] = [
  {
    board: 'Top Indian IT & Software Leaders (Zero-Fee Official Off-Campus & Lateral Portals)',
    officialDomain: 'https://www.tcs.com/careers/india',
    region: 'Pan India / Remote',
    sector: 'private',
    keyExams: ['TCS NQT / Ninja / Digital / Prime', 'Infosys SP / DSE / Systems Engineer (infosys.com/careers)', 'Wipro Elite / WILP (careers.wipro.com)', 'HCLTech TechBee & GET', 'Tech Mahindra', 'Cognizant GenC', 'Accenture ASE/PADA', 'Capgemini Exceller', 'LTIMindtree', 'Zoho Corp', 'Freshworks', 'Persistent Systems', 'Mphasis'],
  },
  {
    board: 'Leading Private Banks, NBFCs, Insurance & FinTech (Free Direct Corporate Apply)',
    officialDomain: 'https://www.hdfcbank.com/personal/about-us/careers',
    region: 'Pan India',
    sector: 'private',
    keyExams: ['HDFC Bank Future Bankers / Relationship Manager', 'ICICI Bank PO / Probationary Sales', 'Axis Bank ABYB / Priority Banking', 'Kotak Mahindra Bank', 'IDFC First Bank', 'IndusInd Bank', 'Federal Bank', 'Bajaj Finserv', 'Muthoot Finance', 'Bandhan Bank', 'HDFC Life / ICICI Lombard'],
  },
  {
    board: 'Core Engineering, Manufacturing, Automobile, EV, Telecom & Energy Corporates',
    officialDomain: 'https://www.larsentoubro.com/corporate/careers',
    region: 'Pan India Plants & Sites',
    sector: 'technical',
    keyExams: ['L&T GET / DET (Diploma & B.Tech)', 'Tata Motors / Tata Steel / Tata Elxsi / Tata Power / Tata Electronics', 'Maruti Suzuki TW / CW / Apprentice / GET', 'Mahindra & Mahindra', 'Reliance Industries / Reliance Jio', 'Adani Group', 'JSW Steel', 'Bosch India', 'Siemens India', 'Hero MotoCorp', 'Bajaj Auto', 'Ashok Leyland', 'Bharti Airtel', 'Schneider Electric'],
  },
  {
    board: 'Global Tech, E-Commerce, Retail, Big 4 & Verified WFH/Remote Employers',
    officialDomain: 'https://www.amazon.jobs/en-gb/locations/india',
    region: 'Pan India / WFH / Hybrid',
    sector: 'private',
    keyExams: ['Amazon India (VCS Remote / SDE / Operations)', 'Flipkart (GRiD / Supply Chain / Ops)', 'Deloitte India NLA', 'PwC / EY / KPMG India', 'Microsoft / Google / Qualcomm / Intel / Samsung R&D / NVIDIA India', 'Swiggy / Zomato / PhonePe / Paytm / Razorpay Corporate'],
  },
  {
    board: 'Reputed Healthcare, Pharma, Aviation & Logistics Leaders (Zero-Fee Corporate Portals)',
    officialDomain: 'https://www.apollohospitals.com/corporate/careers',
    region: 'Pan India',
    sector: 'private',
    keyExams: ['Apollo Hospitals / Max Healthcare / Fortis / Medanta', 'Sun Pharma / Dr. Reddy’s / Cipla / Biocon / Serum Institute', 'IndiGo / Air India / Akasa Air (Ground Staff, AME, Cabin Crew, Tech)', 'Blue Dart / Delhivery / DHL India'],
  },
];

export function getPanIndiaBoardChecklist(filter?: {
  sector?: string;
  region?: string;
}) {
  const sector = (filter?.sector || 'all').toLowerCase().trim();
  const region = (filter?.region || '').toLowerCase().trim();

  const matches = (entry: OfficialBoardEntry) => {
    if (sector !== 'all' && entry.sector !== sector && !(sector === 'govt' && entry.sector === 'technical')) {
      return false;
    }
    if (region && !entry.region.toLowerCase().includes(region) && !entry.board.toLowerCase().includes(region)) {
      return false;
    }
    return true;
  };

  return {
    centralBoards: CENTRAL_GOVT_BOARDS.filter(matches),
    stateAndUtBoards: STATE_AND_UT_BOARDS.filter(matches),
    reputedPrivateCompanies: REPUTED_PRIVATE_COMPANIES.filter(matches),
  };
}
