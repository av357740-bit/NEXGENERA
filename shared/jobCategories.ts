import type { JobPost, JobPostType, JobSector } from './types';
import { getDeadlineInfo } from './utils';

export const DEFAULT_AUTHOR_NAME_EN = 'Pravej Ahmad';
export const DEFAULT_AUTHOR_NAME_HI = 'प्रवेज अहमद';

export interface JobSectorMeta {
  sector: JobSector;
  labelEn: string;
  labelHi: string;
  descriptionEn: string;
  descriptionHi: string;
}

export const JOB_SECTORS: readonly JobSectorMeta[] = [
  {
    sector: 'govt',
    labelEn: 'Govt Jobs',
    labelHi: 'Govt Jobs',
    descriptionEn: 'Central, State, Railway, SSC, UPSC, Banking, Defence, Offline Forms, Results & Admit Cards.',
    descriptionHi: 'केंद्र, राज्य, Railway, SSC, UPSC, Banking, Defence, Offline Form, Result व Admit Card।',
  },
  {
    sector: 'private',
    labelEn: 'Private Jobs',
    labelHi: 'Private Jobs',
    descriptionEn: 'Verified IT & Software, Banking, Remote/WFH, Walk-In Drives, Freshers, Core Engineering & Sales openings.',
    descriptionHi: 'सत्यापित IT व Software, Banking, Work From Home, Walk-In, Freshers, Core Engineering व Sales Jobs।',
  },
  {
    sector: 'technical',
    labelEn: 'Technical Jobs',
    labelHi: 'Technical Jobs',
    descriptionEn: 'Govt & Private Technical Roles — Railway ALP/Technician, SSC/RRB JE, ISRO/DRDO, PSU Engineers, ITI, Diploma, B.Tech & IT.',
    descriptionHi: 'Govt व Private Technical भर्तियाँ — Railway ALP/Technician, SSC/RRB JE, ISRO/DRDO, PSU, ITI, Diploma, B.Tech व IT।',
  },
  {
    sector: 'apprenticeship',
    labelEn: 'Apprenticeship',
    labelHi: 'Apprenticeship',
    descriptionEn: 'Govt Apprenticeships (Railway RRC, DRDO, ISRO, BHEL, ONGC, HAL) & Private NAPS Trainee programs.',
    descriptionHi: 'Govt Apprenticeship (Railway RRC, DRDO, ISRO, BHEL, ONGC) व Private NAPS Trainee Programs।',
  },
] as const;

export interface JobBoxMeta {
  type: JobPostType;
  sector: JobSector;
  titleEn: string;
  titleHi: string;
  shortEn: string;
  shortHi: string;
  actionLabelEn: string;
  actionLabelHi: string;
  tableHeadingEn: string;
  tableHeadingHi: string;
  stepsHeadingEn: string;
  stepsHeadingHi: string;
  hubDefaultCount: number; // Organic 11–15 items shown per Hub box by default (never > 15)
  badgeStyle?: 'new' | 'upcoming' | 'urgent' | 'offline' | 'none';
}

/**
 * Canonical 13-Category Govt Jobs Hub ordering:
 * Latest Update -> Upcoming Recruitment -> Offline Jobs -> Sarkari Result -> Last Date Soon -> Admit Card -> ...
 */
export const JOB_HUB_BOXES: readonly JobBoxMeta[] = [
  {
    type: 'latest_job',
    sector: 'govt',
    titleEn: 'Latest Updates',
    titleHi: 'Latest Updates',
    shortEn: 'Latest Updates',
    shortHi: 'Latest Updates',
    actionLabelEn: 'Apply on Official Portal',
    actionLabelHi: 'आधिकारिक पोर्टल पर आवेदन करें',
    tableHeadingEn: 'Post Wise Vacancy & Eligibility',
    tableHeadingHi: 'Post Wise Vacancy & Eligibility',
    stepsHeadingEn: 'Selection Process',
    stepsHeadingHi: 'Selection Process',
    hubDefaultCount: 15,
    badgeStyle: 'new',
  },
  {
    type: 'new_recruitment',
    sector: 'govt',
    titleEn: 'New Recruitment',
    titleHi: 'New Recruitment',
    shortEn: 'New Recruitment',
    shortHi: 'New Recruitment',
    actionLabelEn: 'Apply for New Recruitment',
    actionLabelHi: 'नई भर्ती के लिए आवेदन करें',
    tableHeadingEn: 'New Recruitment Vacancy & Eligibility',
    tableHeadingHi: 'New Recruitment Vacancy & Eligibility',
    stepsHeadingEn: 'Selection & Online Apply Process',
    stepsHeadingHi: 'Selection & Online Apply Process',
    hubDefaultCount: 14,
    badgeStyle: 'new',
  },
  {
    type: 'upcoming_recruitment',
    sector: 'govt',
    titleEn: 'Upcoming Recruitment',
    titleHi: 'Upcoming Recruitment',
    shortEn: 'Upcoming Recruitment',
    shortHi: 'Upcoming Recruitment',
    actionLabelEn: 'Check Official Calendar / Notice',
    actionLabelHi: 'आधिकारिक कैलेंडर / सूचना देखें',
    tableHeadingEn: 'Expected Vacancy & Eligibility Preview',
    tableHeadingHi: 'Expected Vacancy & Eligibility Preview',
    stepsHeadingEn: 'Expected Selection Process',
    stepsHeadingHi: 'Expected Selection Process',
    hubDefaultCount: 12,
    badgeStyle: 'upcoming',
  },
  {
    type: 'offline_jobs',
    sector: 'govt',
    titleEn: 'Offline Jobs',
    titleHi: 'Offline Jobs',
    shortEn: 'Offline Jobs',
    shortHi: 'Offline Jobs',
    actionLabelEn: 'Download Offline Application Form',
    actionLabelHi: 'Offline Application Form डाउनलोड करें',
    tableHeadingEn: 'Offline Post Details & Postal Address',
    tableHeadingHi: 'Offline Post Details & Postal Address',
    stepsHeadingEn: 'How to Fill & Send Offline Form',
    stepsHeadingHi: 'How to Fill & Send Offline Form',
    hubDefaultCount: 12,
    badgeStyle: 'offline',
  },
  {
    type: 'result',
    sector: 'govt',
    titleEn: 'Sarkari Result',
    titleHi: 'Sarkari Result',
    shortEn: 'Sarkari Result',
    shortHi: 'Sarkari Result',
    actionLabelEn: 'Check Result / Scorecard',
    actionLabelHi: 'रिज़ल्ट / स्कोरकार्ड देखें',
    tableHeadingEn: 'Result & Merit Summary',
    tableHeadingHi: 'Result & Merit Summary',
    stepsHeadingEn: 'How to Check Result & Next Stage',
    stepsHeadingHi: 'How to Check Result & Next Stage',
    hubDefaultCount: 14,
    badgeStyle: 'new',
  },
  {
    type: 'last_date_soon',
    sector: 'govt',
    titleEn: 'Last Date Soon',
    titleHi: 'Last Date Soon (≤3 दिन शेष)',
    shortEn: 'Last Date Soon',
    shortHi: 'Last Date Soon',
    actionLabelEn: 'Apply Before Deadline',
    actionLabelHi: 'अंतिम तिथि से पहले आवेदन करें',
    tableHeadingEn: 'Closing Soon Vacancy & Deadlines',
    tableHeadingHi: 'Closing Soon Vacancy & Deadlines',
    stepsHeadingEn: 'Quick Apply Checklist',
    stepsHeadingHi: 'Quick Apply Checklist',
    hubDefaultCount: 15,
    badgeStyle: 'urgent',
  },
  {
    type: 'admit_card',
    sector: 'govt',
    titleEn: 'Admit Card',
    titleHi: 'Admit Card',
    shortEn: 'Admit Card',
    shortHi: 'Admit Card',
    actionLabelEn: 'Download Official Admit Card',
    actionLabelHi: 'आधिकारिक एडमिट कार्ड डाउनलोड करें',
    tableHeadingEn: 'Exam Shift & Post Details',
    tableHeadingHi: 'Exam Shift & Post Details',
    stepsHeadingEn: 'Download Steps & Exam Day Rules',
    stepsHeadingHi: 'Download Steps & Exam Day Rules',
    hubDefaultCount: 13,
    badgeStyle: 'new',
  },
  {
    type: 'answer_key',
    sector: 'govt',
    titleEn: 'Answer Key',
    titleHi: 'Answer Key',
    shortEn: 'Answer Key',
    shortHi: 'Answer Key',
    actionLabelEn: 'Download Answer Key / Response Sheet',
    actionLabelHi: 'उत्तर कुंजी / रिस्पॉन्स शीट डाउनलोड करें',
    tableHeadingEn: 'Paper & Shift Answer Key Summary',
    tableHeadingHi: 'Paper & Shift Answer Key Summary',
    stepsHeadingEn: 'How to Download & Raise Objection',
    stepsHeadingHi: 'How to Download & Raise Objection',
    hubDefaultCount: 12,
    badgeStyle: 'new',
  },
  {
    type: 'syllabus',
    sector: 'govt',
    titleEn: 'Syllabus',
    titleHi: 'Syllabus',
    shortEn: 'Syllabus',
    shortHi: 'Syllabus',
    actionLabelEn: 'Download Official Syllabus PDF',
    actionLabelHi: 'आधिकारिक सिलेबस PDF डाउनलोड करें',
    tableHeadingEn: 'Exam Pattern & Subject Breakdown',
    tableHeadingHi: 'Exam Pattern & Subject Breakdown',
    stepsHeadingEn: 'Exam Structure & Preparation Roadmap',
    stepsHeadingHi: 'Exam Structure & Preparation Roadmap',
    hubDefaultCount: 11,
    badgeStyle: 'none',
  },
  {
    type: 'admission',
    sector: 'govt',
    titleEn: 'College & Admission',
    titleHi: 'College & Admission',
    shortEn: 'Admission',
    shortHi: 'Admission',
    actionLabelEn: 'Open Official Admission Portal',
    actionLabelHi: 'आधिकारिक प्रवेश पोर्टल खोलें',
    tableHeadingEn: 'Course / Entrance & Eligibility',
    tableHeadingHi: 'Course / Entrance & Eligibility',
    stepsHeadingEn: 'Admission & Counselling Process',
    stepsHeadingHi: 'Admission & Counselling Process',
    hubDefaultCount: 12,
    badgeStyle: 'new',
  },
  {
    type: 'sarkari_yojana',
    sector: 'govt',
    titleEn: 'Sarkari Yojana',
    titleHi: 'Sarkari Yojana',
    shortEn: 'Sarkari Yojana',
    shortHi: 'Sarkari Yojana',
    actionLabelEn: 'Open Official Scheme Portal',
    actionLabelHi: 'आधिकारिक योजना पोर्टल खोलें',
    tableHeadingEn: 'Scheme Benefits & Eligibility',
    tableHeadingHi: 'Scheme Benefits & Eligibility',
    stepsHeadingEn: 'Online Registration & Verification Steps',
    stepsHeadingHi: 'Online Registration & Verification Steps',
    hubDefaultCount: 14,
    badgeStyle: 'new',
  },
  {
    type: 'scholarship',
    sector: 'govt',
    titleEn: 'Scholarship',
    titleHi: 'Scholarship',
    shortEn: 'Scholarship',
    shortHi: 'Scholarship',
    actionLabelEn: 'Apply on Official Scholarship Portal',
    actionLabelHi: 'आधिकारिक छात्रवृत्ति पोर्टल पर आवेदन करें',
    tableHeadingEn: 'Scholarship Amount & Category Eligibility',
    tableHeadingHi: 'Scholarship Amount & Category Eligibility',
    stepsHeadingEn: 'Application & DBT Verification Steps',
    stepsHeadingHi: 'Application & DBT Verification Steps',
    hubDefaultCount: 12,
    badgeStyle: 'new',
  },
  {
    type: 'certificate',
    sector: 'govt',
    titleEn: 'Certificate',
    titleHi: 'Certificate',
    shortEn: 'Certificate',
    shortHi: 'Certificate',
    actionLabelEn: 'Open Official Service Portal',
    actionLabelHi: 'आधिकारिक सेवा पोर्टल खोलें',
    tableHeadingEn: 'Service Details & Required Documents',
    tableHeadingHi: 'Service Details & Required Documents',
    stepsHeadingEn: 'Step-by-Step Online Process',
    stepsHeadingHi: 'Step-by-Step Online Process',
    hubDefaultCount: 13,
    badgeStyle: 'none',
  },
  {
    type: 'latest_blog',
    sector: 'govt',
    titleEn: 'Latest Blog',
    titleHi: 'Latest Blog',
    shortEn: 'Latest Blog',
    shortHi: 'Latest Blog',
    actionLabelEn: 'Open Official Reference Portal',
    actionLabelHi: 'आधिकारिक संदर्भ पोर्टल खोलें',
    tableHeadingEn: 'Key Highlights & Process Overview',
    tableHeadingHi: 'Key Highlights & Process Overview',
    stepsHeadingEn: 'Step-by-Step Action Guide',
    stepsHeadingHi: 'Step-by-Step Action Guide',
    hubDefaultCount: 11,
    badgeStyle: 'new',
  },
] as const;

export const PRIVATE_JOB_HUB_BOXES: readonly JobBoxMeta[] = [
  {
    type: 'latest_job',
    sector: 'private',
    titleEn: 'Latest Private Updates',
    titleHi: 'Latest Private Updates',
    shortEn: 'Latest Updates',
    shortHi: 'Latest Updates',
    actionLabelEn: 'Apply on Company Career Portal',
    actionLabelHi: 'Company Career Portal पर आवेदन करें',
    tableHeadingEn: 'Role, Skills & Eligibility',
    tableHeadingHi: 'Role, Skills & Eligibility',
    stepsHeadingEn: 'Hiring & Interview Process',
    stepsHeadingHi: 'Hiring & Interview Process',
    hubDefaultCount: 15,
    badgeStyle: 'new',
  },
  {
    type: 'new_recruitment',
    sector: 'private',
    titleEn: 'New Recruitment',
    titleHi: 'New Private Recruitment',
    shortEn: 'New Recruitment',
    shortHi: 'New Recruitment',
    actionLabelEn: 'Apply for New Private Opening',
    actionLabelHi: 'नई प्राइवेट भर्ती हेतु आवेदन करें',
    tableHeadingEn: 'New Openings & Eligibility',
    tableHeadingHi: 'New Openings & Eligibility',
    stepsHeadingEn: 'Hiring & Interview Steps',
    stepsHeadingHi: 'Hiring & Interview Steps',
    hubDefaultCount: 12,
    badgeStyle: 'new',
  },
  {
    type: 'upcoming_recruitment',
    sector: 'private',
    titleEn: 'Upcoming Recruitment',
    titleHi: 'Upcoming Recruitment',
    shortEn: 'Upcoming Recruitment',
    shortHi: 'Upcoming Recruitment',
    actionLabelEn: 'View Hiring Drive Schedule',
    actionLabelHi: 'Hiring Drive Schedule देखें',
    tableHeadingEn: 'Expected Hiring Roles & Batch',
    tableHeadingHi: 'Expected Hiring Roles & Batch',
    stepsHeadingEn: 'Pre-Registration Steps',
    stepsHeadingHi: 'Pre-Registration Steps',
    hubDefaultCount: 12,
    badgeStyle: 'upcoming',
  },
  {
    type: 'last_date_soon',
    sector: 'private',
    titleEn: 'Last Date Soon',
    titleHi: 'Last Date Soon (≤3 दिन शेष)',
    shortEn: 'Last Date Soon',
    shortHi: 'Last Date Soon',
    actionLabelEn: 'Apply Before Closing',
    actionLabelHi: 'अंतिम तिथि से पहले आवेदन करें',
    tableHeadingEn: 'Closing Soon Private Openings',
    tableHeadingHi: 'Closing Soon Private Openings',
    stepsHeadingEn: 'Fast-Track Application Steps',
    stepsHeadingHi: 'Fast-Track Application Steps',
    hubDefaultCount: 12,
    badgeStyle: 'urgent',
  },
  {
    type: 'private_it',
    sector: 'private',
    titleEn: 'IT & Software',
    titleHi: 'IT & Software',
    shortEn: 'IT & Software',
    shortHi: 'IT & Software',
    actionLabelEn: 'Apply on Tech Career Portal',
    actionLabelHi: 'करियर पोर्टल पर आवेदन करें',
    tableHeadingEn: 'Tech Stack, Role & Package',
    tableHeadingHi: 'Tech Stack, Role & Package',
    stepsHeadingEn: 'Coding & Technical Rounds',
    stepsHeadingHi: 'Coding & Technical Rounds',
    hubDefaultCount: 12,
    badgeStyle: 'new',
  },
  {
    type: 'private_banking',
    sector: 'private',
    titleEn: 'Banking & Finance',
    titleHi: 'Banking & Finance',
    shortEn: 'Banking & Finance',
    shortHi: 'Banking & Finance',
    actionLabelEn: 'Apply on Bank Career Portal',
    actionLabelHi: 'बैंक करियर पोर्टल पर आवेदन करें',
    tableHeadingEn: 'Post, Location & CTC',
    tableHeadingHi: 'Post, Location & CTC',
    stepsHeadingEn: 'Selection & Interview Stages',
    stepsHeadingHi: 'Selection & Interview Stages',
    hubDefaultCount: 12,
    badgeStyle: 'new',
  },
  {
    type: 'private_remote',
    sector: 'private',
    titleEn: 'Work From Home / Remote',
    titleHi: 'Work From Home / Remote',
    shortEn: 'Remote / WFH',
    shortHi: 'Remote / WFH',
    actionLabelEn: 'Apply for Remote Role',
    actionLabelHi: 'रिमोट जॉब हेतु आवेदन करें',
    tableHeadingEn: 'Remote Role & Setup Details',
    tableHeadingHi: 'Remote Role & Setup Details',
    stepsHeadingEn: 'Online Assessment & Interview',
    stepsHeadingHi: 'Online Assessment & Interview',
    hubDefaultCount: 12,
    badgeStyle: 'new',
  },
  {
    type: 'private_walkin',
    sector: 'private',
    titleEn: 'Walk-In Drives',
    titleHi: 'Walk-In Drives',
    shortEn: 'Walk-In Drives',
    shortHi: 'Walk-In Drives',
    actionLabelEn: 'View Venue & Schedule',
    actionLabelHi: 'स्थान व समय देखें',
    tableHeadingEn: 'Walk-In Venue, Date & Eligibility',
    tableHeadingHi: 'Walk-In Venue, Date & Eligibility',
    stepsHeadingEn: 'Documents to Carry',
    stepsHeadingHi: 'Documents to Carry',
    hubDefaultCount: 12,
    badgeStyle: 'new',
  },
  {
    type: 'private_fresher',
    sector: 'private',
    titleEn: 'Freshers & Campus',
    titleHi: 'Freshers & Campus',
    shortEn: 'Freshers',
    shortHi: 'Freshers',
    actionLabelEn: 'Register for Off-Campus Drive',
    actionLabelHi: 'ऑफ-कैंपस ड्राइव हेतु पंजीकरण करें',
    tableHeadingEn: 'Eligible Batches & Streams',
    tableHeadingHi: 'Eligible Batches & Streams',
    stepsHeadingEn: 'Aptitude & Interview Rounds',
    stepsHeadingHi: 'Aptitude & Interview Rounds',
    hubDefaultCount: 12,
    badgeStyle: 'new',
  },
  {
    type: 'private_core',
    sector: 'private',
    titleEn: 'Core Engineering & Manufacturing',
    titleHi: 'Core Engineering',
    shortEn: 'Core Engg',
    shortHi: 'Core Engg',
    actionLabelEn: 'Apply on Company Portal',
    actionLabelHi: 'कंपनी पोर्टल पर आवेदन करें',
    tableHeadingEn: 'Plant / Discipline & Eligibility',
    tableHeadingHi: 'Plant / Discipline & Eligibility',
    stepsHeadingEn: 'Technical Test & HR Round',
    stepsHeadingHi: 'Technical Test & HR Round',
    hubDefaultCount: 12,
    badgeStyle: 'none',
  },
  {
    type: 'private_sales',
    sector: 'private',
    titleEn: 'Sales & Operations',
    titleHi: 'Sales & Operations',
    shortEn: 'Sales & Ops',
    shortHi: 'Sales & Ops',
    actionLabelEn: 'Apply Online',
    actionLabelHi: 'ऑनलाइन आवेदन करें',
    tableHeadingEn: 'Role, City & Compensation',
    tableHeadingHi: 'Role, City & Compensation',
    stepsHeadingEn: 'Hiring Process',
    stepsHeadingHi: 'Hiring Process',
    hubDefaultCount: 12,
    badgeStyle: 'none',
  },
] as const;

export const APPRENTICESHIP_HUB_BOXES: readonly JobBoxMeta[] = [
  {
    type: 'govt_apprenticeship',
    sector: 'apprenticeship',
    titleEn: 'Govt Apprenticeship',
    titleHi: 'Govt Apprenticeship (Railway / PSU / DRDO)',
    shortEn: 'Govt Apprenticeship',
    shortHi: 'Govt Apprenticeship',
    actionLabelEn: 'Apply on Official PSU / RRC Portal',
    actionLabelHi: 'आधिकारिक पोर्टल पर आवेदन करें',
    tableHeadingEn: 'Trade-Wise Slots & ITI/Diploma Eligibility',
    tableHeadingHi: 'Trade-Wise Slots & ITI/Diploma Eligibility',
    stepsHeadingEn: 'NAPS / NATS Registration & Merit Process',
    stepsHeadingHi: 'NAPS / NATS Registration & Merit Process',
    hubDefaultCount: 15,
    badgeStyle: 'new',
  },
  {
    type: 'private_apprenticeship',
    sector: 'apprenticeship',
    titleEn: 'Private Apprenticeship',
    titleHi: 'Private Apprenticeship (NAPS / Tata / Maruti / L&T)',
    shortEn: 'Private Apprenticeship',
    shortHi: 'Private Apprenticeship',
    actionLabelEn: 'Apply via NAPS / Company Portal',
    actionLabelHi: 'NAPS / Company Portal पर आवेदन करें',
    tableHeadingEn: 'Trainee Trade, Stipend & Plant Location',
    tableHeadingHi: 'Trainee Trade, Stipend & Plant Location',
    stepsHeadingEn: 'Selection & Document Verification',
    stepsHeadingHi: 'Selection & Document Verification',
    hubDefaultCount: 15,
    badgeStyle: 'new',
  },
  {
    type: 'latest_job',
    sector: 'apprenticeship',
    titleEn: 'Latest Updates',
    titleHi: 'Latest Apprenticeship Updates',
    shortEn: 'Latest Updates',
    shortHi: 'Latest Updates',
    actionLabelEn: 'Apply on Official Portal',
    actionLabelHi: 'आधिकारिक पोर्टल पर आवेदन करें',
    tableHeadingEn: 'Trade & Stipend Overview',
    tableHeadingHi: 'Trade & Stipend Overview',
    stepsHeadingEn: 'Registration & Selection Process',
    stepsHeadingHi: 'Registration & Selection Process',
    hubDefaultCount: 14,
    badgeStyle: 'new',
  },
  {
    type: 'new_recruitment',
    sector: 'apprenticeship',
    titleEn: 'New Recruitment',
    titleHi: 'New Apprenticeship',
    shortEn: 'New Recruitment',
    shortHi: 'New Recruitment',
    actionLabelEn: 'Apply for New Apprenticeship',
    actionLabelHi: 'नई अप्रेंटिसशिप हेतु आवेदन करें',
    tableHeadingEn: 'New Trade Slots & Stipend',
    tableHeadingHi: 'New Trade Slots & Stipend',
    stepsHeadingEn: 'Registration & Merit Process',
    stepsHeadingHi: 'Registration & Merit Process',
    hubDefaultCount: 12,
    badgeStyle: 'new',
  },
  {
    type: 'upcoming_recruitment',
    sector: 'apprenticeship',
    titleEn: 'Upcoming Recruitment',
    titleHi: 'Upcoming Apprenticeship',
    shortEn: 'Upcoming Recruitment',
    shortHi: 'Upcoming Recruitment',
    actionLabelEn: 'Check Official Notice',
    actionLabelHi: 'Official Notice देखें',
    tableHeadingEn: 'Expected Trade Slots & Batch',
    tableHeadingHi: 'Expected Trade Slots & Batch',
    stepsHeadingEn: 'How to Prepare NAPS/NATS Profile',
    stepsHeadingHi: 'How to Prepare NAPS/NATS Profile',
    hubDefaultCount: 12,
    badgeStyle: 'upcoming',
  },
  {
    type: 'last_date_soon',
    sector: 'apprenticeship',
    titleEn: 'Last Date Soon',
    titleHi: 'Last Date Soon (≤3 दिन शेष)',
    shortEn: 'Last Date Soon',
    shortHi: 'Last Date Soon',
    actionLabelEn: 'Apply Before Deadline',
    actionLabelHi: 'अंतिम तिथि से पहले आवेदन करें',
    tableHeadingEn: 'Closing Soon Apprenticeships',
    tableHeadingHi: 'Closing Soon Apprenticeships',
    stepsHeadingEn: 'Quick Registration Checklist',
    stepsHeadingHi: 'Quick Registration Checklist',
    hubDefaultCount: 12,
    badgeStyle: 'urgent',
  },
  {
    type: 'apprenticeship_result',
    sector: 'apprenticeship',
    titleEn: 'Merit List / Result',
    titleHi: 'Merit List / Result',
    shortEn: 'Merit List / Result',
    shortHi: 'Merit List / Result',
    actionLabelEn: 'Download Merit List & DV Schedule',
    actionLabelHi: 'Merit List व DV Schedule डाउनलोड करें',
    tableHeadingEn: 'Selected Candidates & DV Dates',
    tableHeadingHi: 'Selected Candidates & DV Dates',
    stepsHeadingEn: 'Document Verification Checklist',
    stepsHeadingHi: 'Document Verification Checklist',
    hubDefaultCount: 12,
    badgeStyle: 'new',
  },
  {
    type: 'apprenticeship_guide',
    sector: 'apprenticeship',
    titleEn: 'Stipend & Eligibility Guide',
    titleHi: 'Stipend & Eligibility Guide',
    shortEn: 'Stipend & Guide',
    shortHi: 'Stipend & Guide',
    actionLabelEn: 'Open NAPS / NATS Official Guide',
    actionLabelHi: 'NAPS / NATS Official Guide देखें',
    tableHeadingEn: 'Stipend Rates & Qualification Matrix',
    tableHeadingHi: 'Stipend Rates & Qualification Matrix',
    stepsHeadingEn: 'NAPS / NATS 2.0 Portal Registration Steps',
    stepsHeadingHi: 'NAPS / NATS 2.0 Portal Registration Steps',
    hubDefaultCount: 11,
    badgeStyle: 'none',
  },
] as const;

export const TECHNICAL_JOB_HUB_BOXES: readonly JobBoxMeta[] = [
  {
    type: 'latest_job',
    sector: 'technical',
    titleEn: 'Latest Technical Updates',
    titleHi: 'Latest Technical Updates',
    shortEn: 'Latest Updates',
    shortHi: 'Latest Updates',
    actionLabelEn: 'Apply on Official Portal',
    actionLabelHi: 'आधिकारिक पोर्टल पर आवेदन करें',
    tableHeadingEn: 'Technical Post & Trade Breakdown',
    tableHeadingHi: 'Technical Post & Trade Breakdown',
    stepsHeadingEn: 'Selection Process & Skill Test',
    stepsHeadingHi: 'Selection Process & Skill Test',
    hubDefaultCount: 15,
    badgeStyle: 'new',
  },
  {
    type: 'new_recruitment',
    sector: 'technical',
    titleEn: 'New Technical Recruitment',
    titleHi: 'New Recruitment',
    shortEn: 'New Recruitment',
    shortHi: 'New Recruitment',
    actionLabelEn: 'Apply for New Technical Post',
    actionLabelHi: 'नई टेक्निकल भर्ती हेतु आवेदन करें',
    tableHeadingEn: 'New Technical Vacancy Breakdown',
    tableHeadingHi: 'New Technical Vacancy Breakdown',
    stepsHeadingEn: 'Selection Process & CBT',
    stepsHeadingHi: 'Selection Process & CBT',
    hubDefaultCount: 12,
    badgeStyle: 'new',
  },
  {
    type: 'tech_govt',
    sector: 'technical',
    titleEn: 'Govt Technical & PSU',
    titleHi: 'Govt Technical & PSU',
    shortEn: 'Govt Technical',
    shortHi: 'Govt Technical',
    actionLabelEn: 'Apply on Govt / PSU Portal',
    actionLabelHi: 'Govt / PSU Portal पर आवेदन करें',
    tableHeadingEn: 'Govt Technical Vacancy & Pay Level',
    tableHeadingHi: 'Govt Technical Vacancy & Pay Level',
    stepsHeadingEn: 'CBT & Trade Test Process',
    stepsHeadingHi: 'CBT & Trade Test Process',
    hubDefaultCount: 12,
    badgeStyle: 'new',
  },
  {
    type: 'tech_private',
    sector: 'technical',
    titleEn: 'Private Tech & IT',
    titleHi: 'Private Tech & IT',
    shortEn: 'Private Tech',
    shortHi: 'Private Tech',
    actionLabelEn: 'Apply on Company Career Portal',
    actionLabelHi: 'Company Career Portal पर आवेदन करें',
    tableHeadingEn: 'Technical Role & Tech Stack',
    tableHeadingHi: 'Technical Role & Tech Stack',
    stepsHeadingEn: 'Technical Interview & Coding Rounds',
    stepsHeadingHi: 'Technical Interview & Coding Rounds',
    hubDefaultCount: 12,
    badgeStyle: 'new',
  },
  {
    type: 'tech_iti',
    sector: 'technical',
    titleEn: 'ITI / ALP & Technician',
    titleHi: 'ITI / ALP & Technician',
    shortEn: 'ITI & Technician',
    shortHi: 'ITI & Technician',
    actionLabelEn: 'Apply for ITI / Technician Post',
    actionLabelHi: 'ITI / Technician पद हेतु आवेदन',
    tableHeadingEn: 'Trade-Wise ITI Vacancy Details',
    tableHeadingHi: 'Trade-Wise ITI Vacancy Details',
    stepsHeadingEn: 'CBT & Trade Skill Verification',
    stepsHeadingHi: 'CBT & Trade Skill Verification',
    hubDefaultCount: 12,
    badgeStyle: 'new',
  },
  {
    type: 'tech_diploma',
    sector: 'technical',
    titleEn: 'Diploma / Junior Engineer (JE)',
    titleHi: 'Diploma / Junior Engineer (JE)',
    shortEn: 'Diploma / JE',
    shortHi: 'Diploma / JE',
    actionLabelEn: 'Apply for Diploma / JE Post',
    actionLabelHi: 'Diploma / JE पद हेतु आवेदन',
    tableHeadingEn: 'Branch-Wise JE / Diploma Vacancies',
    tableHeadingHi: 'Branch-Wise JE / Diploma Vacancies',
    stepsHeadingEn: 'Selection Process',
    stepsHeadingHi: 'Selection Process',
    hubDefaultCount: 12,
    badgeStyle: 'new',
  },
  {
    type: 'tech_btech',
    sector: 'technical',
    titleEn: 'B.Tech / Graduate Engineer',
    titleHi: 'B.Tech / Graduate Engineer',
    shortEn: 'B.Tech / Engg',
    shortHi: 'B.Tech / Engg',
    actionLabelEn: 'Apply for Engineering Role',
    actionLabelHi: 'Engineering पद हेतु आवेदन',
    tableHeadingEn: 'Engineering Discipline & Eligibility',
    tableHeadingHi: 'Engineering Discipline & Eligibility',
    stepsHeadingEn: 'GATE / Written Exam & Interview',
    stepsHeadingHi: 'GATE / Written Exam & Interview',
    hubDefaultCount: 12,
    badgeStyle: 'new',
  },
  {
    type: 'upcoming_recruitment',
    sector: 'technical',
    titleEn: 'Upcoming Technical',
    titleHi: 'Upcoming Technical Recruitment',
    shortEn: 'Upcoming Recruitment',
    shortHi: 'Upcoming Recruitment',
    actionLabelEn: 'View Official Technical Calendar',
    actionLabelHi: 'Official Technical Calendar देखें',
    tableHeadingEn: 'Expected Technical Vacancies',
    tableHeadingHi: 'Expected Technical Vacancies',
    stepsHeadingEn: 'Expected Selection Process',
    stepsHeadingHi: 'Expected Selection Process',
    hubDefaultCount: 12,
    badgeStyle: 'upcoming',
  },
  {
    type: 'last_date_soon',
    sector: 'technical',
    titleEn: 'Last Date Soon',
    titleHi: 'Last Date Soon (≤3 दिन शेष)',
    shortEn: 'Last Date Soon',
    shortHi: 'Last Date Soon',
    actionLabelEn: 'Apply Before Deadline',
    actionLabelHi: 'अंतिम तिथि से पहले आवेदन करें',
    tableHeadingEn: 'Closing Soon Technical Jobs',
    tableHeadingHi: 'Closing Soon Technical Jobs',
    stepsHeadingEn: 'Quick Checklist Before Last Date',
    stepsHeadingHi: 'Quick Checklist Before Last Date',
    hubDefaultCount: 12,
    badgeStyle: 'urgent',
  },
] as const;

export const ALL_JOB_BOXES: readonly JobBoxMeta[] = [
  ...JOB_HUB_BOXES,
  ...PRIVATE_JOB_HUB_BOXES,
  ...TECHNICAL_JOB_HUB_BOXES,
  ...APPRENTICESHIP_HUB_BOXES,
];

export const JOB_BOX_TYPES: readonly JobPostType[] = JOB_HUB_BOXES.map((b) => b.type);

/**
 * v3.0.0 Universal Mirroring Rule:
 * Categories aggregated into "Latest Updates" unified live feed = EVERY sub-tab EXCEPT `last_date_soon`!
 */
export const LATEST_UPDATE_AGGREGATE_TYPES: readonly JobPostType[] = JOB_BOX_TYPES.filter(
  (t) => t !== 'last_date_soon'
);

/**
 * Exact Govt Jobs Sub-Navigation Tab Order:
 * Home -> Latest Update -> New Recruitment -> Upcoming Recruitment -> Offline Jobs -> Sarkari Result -> Last Date Soon
 * -> Admit Card -> Sarkari Yojana -> Answer Key -> Syllabus -> Admission -> Scholarship -> Certificate -> Latest Blog
 */
export const JOB_SUBNAV_ORDER: readonly JobPostType[] = [
  'latest_job',
  'new_recruitment',
  'upcoming_recruitment',
  'offline_jobs',
  'result',
  'last_date_soon',
  'admit_card',
  'sarkari_yojana',
  'answer_key',
  'syllabus',
  'admission',
  'scholarship',
  'certificate',
  'latest_blog',
] as const;

export function getSectorHubBoxes(sector: JobSector = 'govt'): readonly JobBoxMeta[] {
  if (sector === 'private') return PRIVATE_JOB_HUB_BOXES;
  if (sector === 'technical') return TECHNICAL_JOB_HUB_BOXES;
  if (sector === 'apprenticeship') return APPRENTICESHIP_HUB_BOXES;
  return JOB_HUB_BOXES;
}

export function getJobBoxMeta(type: JobPostType, sector: JobSector = 'govt'): JobBoxMeta {
  const sectorBoxes = getSectorHubBoxes(sector);
  return (
    sectorBoxes.find((b) => b.type === type) ||
    ALL_JOB_BOXES.find((b) => b.type === type) ||
    JOB_HUB_BOXES[0]
  );
}

export function getSubNavBoxes(sector: JobSector = 'govt'): JobBoxMeta[] {
  if (sector === 'private') return [...PRIVATE_JOB_HUB_BOXES];
  if (sector === 'technical') return [...TECHNICAL_JOB_HUB_BOXES];
  if (sector === 'apprenticeship') return [...APPRENTICESHIP_HUB_BOXES];
  return JOB_SUBNAV_ORDER.map((t) => getJobBoxMeta(t, 'govt'));
}

export const getSectorSubNavBoxes = getSubNavBoxes;

export function parseJobSector(raw?: string | null): JobSector {
  const clean = String(raw || '').trim().toLowerCase();
  if (clean === 'private' || clean === 'pvt') return 'private';
  if (clean === 'technical' || clean === 'tech' || clean === 'engineering' || clean === 'iti') return 'technical';
  if (clean === 'apprenticeship' || clean === 'apprentice' || clean === 'naps' || clean === 'nats') {
    return 'apprenticeship';
  }
  return 'govt';
}

export function getJobSector(job: Pick<JobPost, 'sector' | 'type' | 'technicalTrack'>): JobSector {
  if (
    job.sector === 'private' ||
    job.sector === 'technical' ||
    job.sector === 'apprenticeship' ||
    job.sector === 'govt'
  ) {
    return job.sector;
  }
  if (String(job.type).startsWith('private_')) return 'private';
  if (String(job.type).startsWith('tech_')) return 'technical';
  if (
    job.type === 'govt_apprenticeship' ||
    job.type === 'private_apprenticeship' ||
    job.type === 'apprenticeship_result' ||
    job.type === 'apprenticeship_guide'
  ) {
    return 'apprenticeship';
  }
  return 'govt';
}

const TECHNICAL_KEYWORD_RE =
  /\b(alp|assistant loco pilot|technician|junior engineer|assistant engineer|je\b|ae\b|b\.?\s?tech|b\.?\s?e\.?\b|diploma|polytechnic|iti\b|engineering|engineer|software|developer|devops|cloud|data scientist|cyber\s?security|it officer|isro|drdo|bhel|ongc|ntpc|gail|barc|bel\b|hal\b|technical|fitter|electrician|machinist|welder|draughtsman|mechanic|mca\b|bca\b|computer science)\b/i;

/**
 * Pure Rule #3 (Technical Jobs Cross-Sector Mirroring):
 * Returns true if a job belongs in the Technical Jobs tab.
 * Technical Govt jobs (e.g., RRB ALP, RRB JE, SSC JE, ISRO/DRDO) appear in BOTH Govt Jobs AND Technical Jobs.
 * Technical Private jobs (e.g., IT/Software, Core Engineering) appear in BOTH Private Jobs AND Technical Jobs.
 */
export function isTechnicalJob(
  job: Pick<
    JobPost,
    'sector' | 'isTechnical' | 'technicalTrack' | 'technicalBranch' | 'type' | 'titleEn' | 'qualification' | 'category' | 'organizationEn'
  >
): boolean {
  if (job.isTechnical === false) return false;
  if (job.isTechnical === true) return true;
  if (job.sector === 'technical' || String(job.type).startsWith('tech_') || Boolean(job.technicalBranch)) {
    return true;
  }
  if (job.type === 'private_it' || job.type === 'private_core') return true;
  if (
    job.type === 'latest_blog' ||
    job.type === 'sarkari_yojana' ||
    job.type === 'scholarship' ||
    job.type === 'certificate' ||
    job.type === 'apprenticeship_guide' ||
    job.type === 'apprenticeship_result'
  ) {
    return false;
  }
  const hay = `${job.titleEn || ''} ${job.qualification || ''} ${job.category || ''} ${job.organizationEn || ''}`;
  return TECHNICAL_KEYWORD_RE.test(hay);
}

/**
 * Cross-sector membership check:
 * - 'technical': includes ALL technical jobs across Govt, Private, PSU, and Technical-native records.
 * - 'govt': includes Govt jobs AND technical-native jobs whose technicalTrack is 'govt' or 'psu'.
 * - 'private': includes Private jobs AND technical-native jobs whose technicalTrack is 'private'.
 * - 'apprenticeship': includes Apprenticeship jobs.
 */
export function matchesSectorView(
  job: Pick<
    JobPost,
    'sector' | 'isTechnical' | 'technicalTrack' | 'technicalBranch' | 'type' | 'titleEn' | 'qualification' | 'category' | 'organizationEn'
  >,
  targetSector: JobSector
): boolean {
  if (targetSector === 'technical') {
    return isTechnicalJob(job);
  }
  const primary = getJobSector(job);
  if (primary === targetSector) return true;
  if (primary === 'technical') {
    const track =
      job.technicalTrack ||
      (job.type === 'tech_private' ? 'private' : job.type === 'tech_govt' ? 'govt' : undefined);
    if (targetSector === 'govt' && (track === 'govt' || track === 'psu')) return true;
    if (targetSector === 'private' && track === 'private') return true;
  }
  return false;
}

/**
 * Classifies a technical job into a Technical Hub sub-box (for Technical Jobs Hub rendering).
 */
export function matchesTechnicalSubBox(
  job: Pick<
    JobPost,
    'sector' | 'isTechnical' | 'technicalTrack' | 'technicalBranch' | 'type' | 'titleEn' | 'qualification' | 'category' | 'organizationEn'
  >,
  boxType: JobPostType
): boolean {
  const hay = `${job.titleEn || ''} ${job.qualification || ''} ${job.technicalBranch || ''} ${job.category || ''}`;
  if (boxType === 'tech_govt') {
    return (
      job.type === 'tech_govt' ||
      job.technicalTrack === 'govt' ||
      job.technicalTrack === 'psu' ||
      getJobSector(job) === 'govt'
    );
  }
  if (boxType === 'tech_private') {
    return (
      job.type === 'tech_private' ||
      job.technicalTrack === 'private' ||
      getJobSector(job) === 'private'
    );
  }
  if (boxType === 'tech_iti') {
    return job.type === 'tech_iti' || /\b(iti|alp|loco pilot|technician|fitter|electrician|welder|machinist|trade)\b/i.test(hay);
  }
  if (boxType === 'tech_diploma') {
    return job.type === 'tech_diploma' || /\b(diploma|polytechnic|junior engineer|\bje\b|\bdet\b)\b/i.test(hay);
  }
  if (boxType === 'tech_btech') {
    return (
      job.type === 'tech_btech' ||
      /\b(b\.?\s?tech|b\.?\s?e\.?\b|graduate engineer|\bget\b|assistant engineer|\bae\b|software|developer|m\.?\s?tech|gate|computer science|mca)\b/i.test(hay)
    );
  }
  return job.type === boxType;
}

/**
 * Pure Rule #1 (STRICT Pure-Offline Jobs Only):
 * Returns true ONLY when a job is filled strictly offline (postal/in-person) and CANNOT be filled online.
 * Hybrid jobs that accept both online and offline ('both') MUST NEVER enter Offline Jobs.
 */
export function isOfflineJob(job: Pick<JobPost, 'applicationMode' | 'type'>): boolean {
  if (job.applicationMode === 'both' || job.applicationMode === 'online') {
    return false;
  }
  return job.applicationMode === 'offline' || job.type === 'offline_jobs';
}

/**
 * Pure Rule #2 (v3.2.0 Last Date Soon — Active 3-Day Countdown: 3d -> 2d -> 1d -> Last Day Today):
 * Returns true ONLY for active form-application jobs whose valid calendar lastDate has 0 <= daysLeft <= maxDays (default 3).
 * Excludes completed recruitments, Results, Admit Cards, Answer Keys, Blogs, Syllabus, and Guides.
 */
export const NON_DEADLINE_JOB_TYPES = new Set<JobPostType>([
  'latest_blog',
  'syllabus',
  'apprenticeship_guide',
  'result',
  'apprenticeship_result',
  'admit_card',
  'answer_key',
  'certificate',
]);

export function isJobProcessCompleted(
  job: Partial<Pick<JobPost, 'processCompleted' | 'lifecycleStage'>>
): boolean {
  return Boolean(job.processCompleted || job.lifecycleStage === 'completed');
}

export function isLastDateSoonJob(
  job: Pick<JobPost, 'lastDate' | 'type'> & Partial<Pick<JobPost, 'processCompleted' | 'lifecycleStage'>>,
  now = new Date(),
  maxDays = 3
): { matches: boolean; daysLeft: number | null; isExpired: boolean } {
  if (isJobProcessCompleted(job) || NON_DEADLINE_JOB_TYPES.has(job.type)) {
    return { matches: false, daysLeft: null, isExpired: false };
  }
  const info = getDeadlineInfo(job.lastDate, now);
  if (info.daysLeft === null) return { matches: false, daysLeft: null, isExpired: false };
  return {
    matches: info.daysLeft >= 0 && info.daysLeft <= maxDays,
    daysLeft: info.daysLeft,
    isExpired: info.daysLeft < 0,
  };
}

export function isExpiredFormJob(
  job: Pick<JobPost, 'lastDate' | 'type'> & Partial<Pick<JobPost, 'processCompleted' | 'lifecycleStage'>>,
  now = new Date()
): boolean {
  if (NON_DEADLINE_JOB_TYPES.has(job.type)) return false;
  const info = getDeadlineInfo(job.lastDate, now);
  return info.daysLeft !== null && info.daysLeft < 0;
}

const NON_RECRUITMENT_UTILITY_TYPES = new Set<JobPostType>([
  'upcoming_recruitment',
  'last_date_soon',
  'syllabus',
  'certificate',
  'latest_blog',
  'sarkari_yojana',
  'scholarship',
  'admission',
  'apprenticeship_guide',
]);

const DIRECT_RECRUITMENT_TYPES = new Set<JobPostType>([
  'new_recruitment',
  'latest_job',
  'offline_jobs',
  'private_it',
  'private_banking',
  'private_remote',
  'private_walkin',
  'private_fresher',
  'private_core',
  'private_sales',
  'tech_govt',
  'tech_private',
  'tech_iti',
  'tech_diploma',
  'tech_btech',
  'govt_apprenticeship',
  'private_apprenticeship',
]);

/**
 * Pure Rule #4 (v3.2.0 New Recruitment Box Membership — Populated Across ALL 4 Sectors):
 * - STRICTLY excludes `upcoming_recruitment` (only news/expected — NOT officially released yet) and non-recruitment utility boxes.
 * - Includes EVERY officially released recruitment (direct recruitment types, promoted upcoming jobs, and active recruitments advancing through Admit Card / Answer Key / Result Out / Completed).
 */
export function isNewRecruitmentBoxJob(
  job: Pick<JobPost, 'type'> &
    Partial<
      Pick<
        JobPost,
        | 'recruitmentOrigin'
        | 'promotedFromUpcomingAt'
        | 'lifecycleStage'
        | 'admitCardReleasedAt'
        | 'answerKeyReleasedAt'
        | 'resultDeclaredAt'
      >
    >
): boolean {
  if (NON_RECRUITMENT_UTILITY_TYPES.has(job.type)) return false;
  if (DIRECT_RECRUITMENT_TYPES.has(job.type)) return true;
  if (
    job.recruitmentOrigin ||
    Boolean(job.promotedFromUpcomingAt) ||
    Boolean(job.admitCardReleasedAt) ||
    Boolean(job.answerKeyReleasedAt) ||
    Boolean(job.resultDeclaredAt)
  ) {
    return true;
  }
  return false;
}

export interface JobBoxRenderState {
  included: boolean;
  demoted: boolean;
  showActiveTag: boolean;
  stageTagLabel?: string;
  stageTagClassName?: string;
  historicalNoteEn?: string;
  historicalNoteHi?: string;
}

function formatShortMilestoneDate(iso?: string): string {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const ist = new Date(ms + 5.5 * 60 * 60 * 1000);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${ist.getUTCDate()} ${months[ist.getUTCMonth()]} ${ist.getUTCFullYear()}`;
}

/**
 * Pure Rule #5 (v3.2.0 End-to-End Lifecycle Placement & Demotion):
 * Computes whether a job belongs in a given Jobs Hub box, whether it should be demoted to the bottom
 * without active/urgent tags (never deleted!), and what clean stage label (e.g., "Result Out") applies.
 */
export function evaluateJobBoxState(
  job: Pick<
    JobPost,
    | 'type'
    | 'lastDate'
    | 'applicationMode'
    | 'sector'
    | 'isTechnical'
    | 'technicalTrack'
    | 'technicalBranch'
    | 'titleEn'
    | 'qualification'
    | 'category'
    | 'organizationEn'
    | 'apprenticeshipTrack'
  > &
    Partial<
      Pick<
        JobPost,
        | 'processCompleted'
        | 'lifecycleStage'
        | 'recruitmentOrigin'
        | 'promotedFromUpcomingAt'
        | 'admitCardReleasedAt'
        | 'answerKeyReleasedAt'
        | 'resultDeclaredAt'
        | 'currentExamStage'
        | 'badgeTag'
      >
    >,
  boxType: JobPostType,
  now = new Date()
): JobBoxRenderState {
  const completed = isJobProcessCompleted(job);
  const expiredForm = isExpiredFormJob(job, now);
  const ld = isLastDateSoonJob(job, now, 3);

  if (boxType === 'latest_job') {
    if (job.type === 'last_date_soon') {
      return { included: false, demoted: false, showActiveTag: false };
    }
    const demoted = completed || (expiredForm && job.type !== 'admit_card' && job.type !== 'answer_key' && job.type !== 'result' && job.type !== 'apprenticeship_result');
    const isResultOut = !completed && (job.type === 'result' || job.type === 'apprenticeship_result' || job.lifecycleStage === 'result' || Boolean(job.resultDeclaredAt));
    return {
      included: true,
      demoted,
      showActiveTag: !demoted,
      stageTagLabel: !demoted && isResultOut ? (job.currentExamStage || 'Result Out') : undefined,
      stageTagClassName: !demoted && isResultOut ? 'live-tag-violet' : undefined,
    };
  }

  if (boxType === 'new_recruitment') {
    if (!isNewRecruitmentBoxJob(job)) {
      return { included: false, demoted: false, showActiveTag: false };
    }
    const isResultOut = !completed && (job.type === 'result' || job.type === 'apprenticeship_result' || job.lifecycleStage === 'result' || Boolean(job.resultDeclaredAt));
    const isAdmitOrKey = !completed && (job.type === 'admit_card' || job.type === 'answer_key');
    const demoted = completed || (expiredForm && !isResultOut && !isAdmitOrKey);
    return {
      included: true,
      demoted,
      showActiveTag: !demoted,
      stageTagLabel:
        !demoted && isResultOut
          ? job.currentExamStage || 'Result Out'
          : !demoted && job.type === 'admit_card'
            ? job.currentExamStage || 'Admit Card'
            : !demoted && job.type === 'answer_key'
              ? job.currentExamStage || 'Answer Key'
              : undefined,
      stageTagClassName:
        !demoted && isResultOut
          ? 'live-tag-violet'
          : !demoted && job.type === 'admit_card'
            ? 'live-tag-sky'
            : !demoted && job.type === 'answer_key'
              ? 'live-tag-teal'
              : undefined,
    };
  }

  if (boxType === 'upcoming_recruitment') {
    if (job.type !== 'upcoming_recruitment' || completed) {
      return { included: false, demoted: false, showActiveTag: false };
    }
    return { included: true, demoted: false, showActiveTag: true };
  }

  if (boxType === 'last_date_soon') {
    if (NON_DEADLINE_JOB_TYPES.has(job.type)) {
      return { included: false, demoted: false, showActiveTag: false };
    }
    // Active 0..3 days left appear at the TOP with crisp countdown badge
    if (ld.matches && !completed) {
      return { included: true, demoted: false, showActiveTag: true };
    }
    // Past-deadline forms NEVER get deleted — they sink neatly to the bottom with ZERO urgent/अंतिम दिन tag!
    if (ld.isExpired) {
      return {
        included: true,
        demoted: true,
        showActiveTag: false,
        historicalNoteEn: 'Application closed',
        historicalNoteHi: 'आवेदन तिथि समाप्त',
      };
    }
    return { included: false, demoted: false, showActiveTag: false };
  }

  if (boxType === 'offline_jobs') {
    if (!isOfflineJob(job)) return { included: false, demoted: false, showActiveTag: false };
    const demoted = completed || expiredForm;
    return { included: true, demoted, showActiveTag: !demoted };
  }

  if (boxType === 'admit_card') {
    const isActiveAdmit = job.type === 'admit_card' && !completed;
    const hasPastAdmit =
      Boolean(job.admitCardReleasedAt) &&
      (job.type === 'answer_key' || job.type === 'result' || job.type === 'apprenticeship_result' || completed);
    if (!isActiveAdmit && !hasPastAdmit) {
      return { included: false, demoted: false, showActiveTag: false };
    }
    if (hasPastAdmit) {
      const dt = formatShortMilestoneDate(job.admitCardReleasedAt);
      return {
        included: true,
        demoted: true,
        showActiveTag: false,
        historicalNoteEn: dt ? `Admit Card issued · ${dt}` : 'Admit Card issued',
        historicalNoteHi: dt ? `Admit Card आया था · ${dt}` : 'Admit Card आया था',
      };
    }
    return { included: true, demoted: false, showActiveTag: true };
  }

  if (boxType === 'answer_key') {
    const isActiveKey = job.type === 'answer_key' && !completed;
    const hasPastKey =
      Boolean(job.answerKeyReleasedAt) &&
      (job.type === 'result' || job.type === 'apprenticeship_result' || completed);
    if (!isActiveKey && !hasPastKey) {
      return { included: false, demoted: false, showActiveTag: false };
    }
    if (hasPastKey) {
      const dt = formatShortMilestoneDate(job.answerKeyReleasedAt);
      return {
        included: true,
        demoted: true,
        showActiveTag: false,
        historicalNoteEn: dt ? `Answer Key issued · ${dt}` : 'Answer Key issued',
        historicalNoteHi: dt ? `Answer Key आई थी · ${dt}` : 'Answer Key आई थी',
      };
    }
    return { included: true, demoted: false, showActiveTag: true };
  }

  if (boxType === 'govt_apprenticeship') {
    if (!(job.type === 'govt_apprenticeship' || job.apprenticeshipTrack === 'govt')) {
      return { included: false, demoted: false, showActiveTag: false };
    }
    const demoted = completed || expiredForm;
    return { included: true, demoted, showActiveTag: !demoted };
  }

  if (boxType === 'private_apprenticeship') {
    if (!(job.type === 'private_apprenticeship' || job.apprenticeshipTrack === 'private')) {
      return { included: false, demoted: false, showActiveTag: false };
    }
    const demoted = completed || expiredForm;
    return { included: true, demoted, showActiveTag: !demoted };
  }

  if (
    boxType === 'tech_govt' ||
    boxType === 'tech_private' ||
    boxType === 'tech_iti' ||
    boxType === 'tech_diploma' ||
    boxType === 'tech_btech'
  ) {
    if (!matchesTechnicalSubBox(job, boxType)) {
      return { included: false, demoted: false, showActiveTag: false };
    }
    const demoted = completed || expiredForm;
    return { included: true, demoted, showActiveTag: !demoted };
  }

  if (job.type !== boxType) {
    return { included: false, demoted: false, showActiveTag: false };
  }
  const demoted =
    completed ||
    (expiredForm && boxType !== 'result' && boxType !== 'apprenticeship_result' && boxType !== 'syllabus' && boxType !== 'latest_blog' && boxType !== 'certificate');
  return { included: true, demoted, showActiveTag: !demoted };
}

/**
 * Sorts jobs cleanly for any box:
 * - Tier 0 (Top): Active, non-demoted jobs — newest first (or fewest days left ascending for `last_date_soon`).
 * - Tier 1 (Bottom): Demoted / expired / completed historical jobs — newest first below all active items, zero deletion!
 */
export function sortJobsForBox<
  T extends Pick<
    JobPost,
    | 'type'
    | 'lastDate'
    | 'applicationMode'
    | 'sector'
    | 'isTechnical'
    | 'technicalTrack'
    | 'technicalBranch'
    | 'titleEn'
    | 'qualification'
    | 'category'
    | 'organizationEn'
    | 'apprenticeshipTrack'
    | 'updatedAt'
    | 'publishedAt'
    | 'createdAt'
  > &
    Partial<
      Pick<
        JobPost,
        | 'processCompleted'
        | 'lifecycleStage'
        | 'recruitmentOrigin'
        | 'promotedFromUpcomingAt'
        | 'admitCardReleasedAt'
        | 'answerKeyReleasedAt'
        | 'resultDeclaredAt'
        | 'currentExamStage'
        | 'badgeTag'
      >
    >,
>(jobs: T[], boxType: JobPostType, now = new Date()): T[] {
  const tsOf = (j: T): number =>
    Date.parse(j.updatedAt || j.publishedAt || j.createdAt || '') || 0;

  return [...jobs].sort((a, b) => {
    const sa = evaluateJobBoxState(a, boxType, now);
    const sb = evaluateJobBoxState(b, boxType, now);
    if (sa.demoted !== sb.demoted) {
      return sa.demoted ? 1 : -1;
    }
    if (boxType === 'last_date_soon') {
      const da = getDeadlineInfo(a.lastDate, now).daysLeft ?? 9999;
      const db = getDeadlineInfo(b.lastDate, now).daysLeft ?? 9999;
      if (!sa.demoted && !sb.demoted) {
        if (da !== db) return da - db; // 0d -> 1d -> 2d -> 3d
      } else if (sa.demoted && sb.demoted) {
        if (da !== db) return db - da; // Most recently expired first below active items (-1 before -10)
      }
    }
    return tsOf(b) - tsOf(a);
  });
}

/**
 * Sorts Last Date Soon jobs strictly ascending by fewest days left at top (0 -> 1 -> 2 -> 3),
 * pushing expired deadlines below active items cleanly.
 */
export function sortJobsByDaysLeftAsc<T extends Pick<JobPost, 'lastDate' | 'updatedAt'>>(
  jobs: T[],
  now = new Date()
): T[] {
  return [...jobs].sort((a, b) => {
    const da = getDeadlineInfo(a.lastDate, now).daysLeft ?? 9999;
    const db = getDeadlineInfo(b.lastDate, now).daysLeft ?? 9999;
    const aExp = da < 0;
    const bExp = db < 0;
    if (aExp !== bExp) return aExp ? 1 : -1;
    if (aExp && bExp) {
      if (da !== db) return db - da; // -1 above -10
    } else if (da !== db) {
      return da - db; // 0 -> 1 -> 2 -> 3
    }
    return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  });
}

export function formatDaysLeftBadge(daysLeft: number, lang: 'mix' | 'en' | 'hi'): string {
  const isHi = lang === 'hi' || lang === 'mix';
  if (daysLeft <= 0) return isHi ? 'आज अंतिम दिन' : 'Last Day Today';
  if (daysLeft === 1) return isHi ? '1 दिन शेष' : '1 Day Left';
  return isHi ? `${daysLeft} दिन शेष` : `${daysLeft} Days Left`;
}

export interface LiveTagStyle {
  label: string;
  className: string;
}

const STALE_DEADLINE_TAG_RE = /(अंतिम|last\s*day|closing\s*soon|last\s*date|days?\s*left|दिन\s*शेष)/i;

/**
 * Returns the subtle living status tag for items shown inside "Latest Update" or category cards.
 * v3.2.0 Hard Safeguards:
 * - Completed recruitments NEVER show urgent/active tags.
 * - Expired deadlines (daysLeft < 0) NEVER show "अंतिम दिन" / "Last Day" / "Closing Soon" tags!
 * - Active countdown triggers strictly within 0..3 days remaining (3d -> 2d -> 1d -> Last Day Today).
 */
export function getLiveStatusTag(
  item: {
    type: JobPostType;
    badgeTag?: string;
    lastDate?: string;
    applicationMode?: 'online' | 'offline' | 'both';
    processCompleted?: boolean;
    lifecycleStage?: JobPost['lifecycleStage'];
    currentExamStage?: string;
  },
  now = new Date()
): LiveTagStyle {
  if (item.processCompleted || item.lifecycleStage === 'completed') {
    return { label: '', className: '' };
  }

  const deadlineInfo = item.lastDate ? getDeadlineInfo(item.lastDate, now) : null;
  const isExpired = Boolean(deadlineInfo && deadlineInfo.daysLeft !== null && deadlineInfo.daysLeft < 0);

  // High-priority automatic countdown tag strictly when 0 <= daysLeft <= 3
  if (item.lastDate && !isExpired) {
    const ld = isLastDateSoonJob({ lastDate: item.lastDate, type: item.type }, now, 3);
    if (ld.matches && ld.daysLeft !== null) {
      const label = ld.daysLeft === 0 ? 'Last Day Today' : `${ld.daysLeft} ${ld.daysLeft === 1 ? 'Day' : 'Days'} Left`;
      return {
        label,
        className: 'live-tag-rose',
      };
    }
  }

  const rawCustom = (item.currentExamStage || item.badgeTag || '').trim();
  const custom = isExpired && STALE_DEADLINE_TAG_RE.test(rawCustom) ? '' : rawCustom;
  const normalized = custom.toLowerCase();

  if (custom) {
    if (normalized.includes('upcoming')) {
      return { label: custom, className: 'live-tag-amber' };
    }
    if (normalized.includes('offline')) {
      return { label: custom, className: 'live-tag-teal' };
    }
    if (normalized.includes('result') || normalized.includes('merit')) {
      return { label: custom, className: 'live-tag-violet' };
    }
    if (normalized.includes('admit') || normalized.includes('exam city')) {
      return { label: custom, className: 'live-tag-sky' };
    }
    if (normalized.includes('answer')) {
      return { label: custom, className: 'live-tag-teal' };
    }
    if (normalized.includes('yojana') || normalized.includes('scheme')) {
      return { label: custom, className: 'live-tag-emerald' };
    }
    if (normalized.includes('scholar')) {
      return { label: custom, className: 'live-tag-purple' };
    }
    if (normalized.includes('syllabus') || normalized.includes('admission')) {
      return { label: custom, className: 'live-tag-indigo' };
    }
    return { label: custom, className: 'live-tag-cyan' };
  }

  if (isExpired && !NON_DEADLINE_JOB_TYPES.has(item.type)) {
    return { label: '', className: '' };
  }

  if (item.applicationMode === 'offline') {
    return { label: 'Offline Form', className: 'live-tag-teal' };
  }

  switch (item.type) {
    case 'new_recruitment':
      return { label: 'New Recruitment', className: 'live-tag-emerald' };
    case 'upcoming_recruitment':
      return { label: 'Upcoming Recruitment', className: 'live-tag-amber' };
    case 'offline_jobs':
      return { label: 'Offline Form', className: 'live-tag-teal' };
    case 'last_date_soon':
      return isExpired ? { label: '', className: '' } : { label: 'Closing Soon', className: 'live-tag-rose' };
    case 'result':
    case 'apprenticeship_result':
      return { label: 'Result Out', className: 'live-tag-violet' };
    case 'admit_card':
      return { label: 'Admit Card', className: 'live-tag-sky' };
    case 'answer_key':
      return { label: 'Answer Key', className: 'live-tag-teal' };
    case 'syllabus':
      return { label: 'Syllabus', className: 'live-tag-indigo' };
    case 'admission':
      return { label: 'Admission', className: 'live-tag-rose' };
    case 'sarkari_yojana':
      return { label: 'Sarkari Yojana', className: 'live-tag-emerald' };
    case 'scholarship':
      return { label: 'Scholarship', className: 'live-tag-purple' };
    case 'certificate':
      return { label: 'Certificate', className: 'live-tag-cyan' };
    case 'latest_blog':
    case 'apprenticeship_guide':
      return { label: 'Guide', className: 'live-tag-cyan' };
    case 'govt_apprenticeship':
      return { label: 'Govt Apprentice', className: 'live-tag-emerald' };
    case 'private_apprenticeship':
      return { label: 'Private NAPS', className: 'live-tag-indigo' };
    case 'private_remote':
      return { label: 'Remote / WFH', className: 'live-tag-emerald' };
    case 'private_walkin':
      return { label: 'Walk-In', className: 'live-tag-amber' };
    case 'tech_govt':
      return { label: 'Govt Tech', className: 'live-tag-cyan' };
    case 'tech_private':
      return { label: 'Private Tech', className: 'live-tag-indigo' };
    case 'tech_iti':
      return { label: 'ITI / Tech', className: 'live-tag-teal' };
    case 'tech_diploma':
      return { label: 'Diploma / JE', className: 'live-tag-sky' };
    case 'tech_btech':
      return { label: 'B.Tech / Engg', className: 'live-tag-purple' };
    default:
      return { label: 'NEW', className: 'live-tag-cyan' };
  }
}


