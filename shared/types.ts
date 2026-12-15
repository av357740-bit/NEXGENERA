export type ContentStatus = 'draft' | 'published' | 'archived' | 'deleted';

export type LanguageMode = 'mix' | 'hi' | 'en';

export type JobSector = 'govt' | 'private' | 'technical' | 'apprenticeship';

export type ApprenticeshipTrack = 'govt' | 'private';

export type TechnicalTrack = 'govt' | 'private' | 'psu';

export type JobPostType =
  | 'latest_job'
  | 'new_recruitment'
  | 'upcoming_recruitment'
  | 'offline_jobs'
  | 'last_date_soon'
  | 'admit_card'
  | 'result'
  | 'answer_key'
  | 'syllabus'
  | 'admission'
  | 'sarkari_yojana'
  | 'scholarship'
  | 'certificate'
  | 'latest_blog'
  | 'private_it'
  | 'private_banking'
  | 'private_remote'
  | 'private_walkin'
  | 'private_fresher'
  | 'private_core'
  | 'private_sales'
  | 'tech_govt'
  | 'tech_private'
  | 'tech_iti'
  | 'tech_diploma'
  | 'tech_btech'
  | 'govt_apprenticeship'
  | 'private_apprenticeship'
  | 'apprenticeship_result'
  | 'apprenticeship_guide';

export type ApplicationMode = 'online' | 'offline' | 'both';

export type PublishingMode = 'draft_review' | 'auto_publish';

export type ApiKeyTier = 'content_ai' | 'master_dev';

export type McpTabScope =
  | 'all'
  | 'home'
  | 'jobs'
  | 'exam_prep'
  | 'jobs_govt'
  | 'jobs_private'
  | 'jobs_apprenticeship'
  | 'current_affairs'
  | 'exam_subjects'
  | 'videos'
  | 'ai_hub'
  | 'modules'
  | 'owner_supervisor';

export interface JobAiUpdate {
  id: string;
  date: string;
  titleEn: string;
  titleHi: string;
  summaryEn: string;
  summaryHi: string;
  officialUrl?: string;
  aiModel: string;
  createdAt: string;
}

export interface JobImportantDate {
  labelEn: string;
  labelHi: string;
  value: string;
}

export interface JobFeeItem {
  category: string;
  amount: string;
}

export interface JobVacancyRow {
  postName: string;
  totalPosts: string;
  eligibility: string;
}

export interface JobHighlightRow {
  labelEn: string;
  labelHi: string;
  value: string;
}

export interface JobSalaryRow {
  postName: string;
  payLevel: string;
  salary?: string;
  monthlySalary?: string;
}

export interface JobCategoryVacancyRow {
  category: string;
  posts: string;
  remarks?: string;
}

export interface JobExamPatternRow {
  subject: string;
  questions: string;
  marks: string;
  duration?: string;
}

export interface JobFaqItem {
  questionEn: string;
  questionHi: string;
  answerEn: string;
  answerHi: string;
}

export interface JobDirectLinkRow {
  label: string;
  linkText: string;
  url?: string;
  note?: string;
}

export interface JobPhysicalStandardRow {
  category: string;
  male?: string;
  female?: string;
  height?: string;
  chest?: string;
  running?: string;
  longJump?: string;
  highJump?: string;
  remarks?: string;
}

export interface JobPost {
  id: string;
  slug: string;
  sector?: JobSector; // Default 'govt' for 100% backward compatibility
  isTechnical?: boolean; // Explicit cross-sector mirroring into Technical Jobs tab (true = always mirror, false = never mirror)
  technicalTrack?: TechnicalTrack; // 'govt' | 'private' | 'psu' so Technical jobs also appear in Govt or Private Jobs
  technicalBranch?: string; // e.g., 'ITI / Electrician / Fitter', 'Diploma Mechanical / Electrical', 'B.Tech CS / IT'
  apprenticeshipTrack?: ApprenticeshipTrack; // Used when sector === 'apprenticeship'
  stipendRange?: string; // Optional stipend info for apprenticeships / internships
  privateCategory?: string; // Optional sub-tag for private jobs
  type: JobPostType;
  advtNo: string;
  titleEn: string;
  titleHi: string;
  organizationEn: string;
  organizationHi: string;
  summaryEn: string;
  summaryHi: string;
  category: string; // Central, State, Banking, Railway, Defence, Teaching, Engineering, Police, UPSC, SSC
  state: string; // All India, Uttar Pradesh, Bihar, etc.
  qualification: string; // 10th, 12th, Graduate, Post Graduate, B.Tech, Diploma, Any
  totalVacancies: string;
  salaryRange: string;
  ageLimit: string;
  applicationFeeSummary: string;
  applicationMode: ApplicationMode;
  startDate: string;
  lastDate: string; // YYYY-MM-DD or "TBD" / "Soon"
  examDate: string;
  importantDates: JobImportantDate[];
  feeDetails: JobFeeItem[];
  vacancyBreakdown: JobVacancyRow[];
  selectionProcess: string[];
  officialWebsiteUrl: string;
  officialNotificationUrl: string;
  applyOnlineUrl: string;
  sourceVerified: boolean;
  aiUpdates: JobAiUpdate[]; // Strict Max-5 cap enforced by server
  relatedVideoSlug?: string;
  relatedCurrentAffairSlug?: string;
  // v1.4.0, v1.4.1 & v1.5.0 Editorial Long-Form Article, Featured Photo + Verification, Live Tag, Direct Links & Author Attribution
  imageUrl?: string;
  imageAlt?: string;
  imageOverlayText?: string;
  imageEventYear?: number;
  imageSourcePage?: string;
  imageVerifiedRelevance?: boolean;
  badgeTag?: string; // e.g., "NEW", "Upcoming Recruitment", "Result", "Admit Card", "Answer Key"
  directLinks?: JobDirectLinkRow[];
  authorName?: string; // Default: "Pravej Ahmad"
  authorNameHi?: string; // Default: "प्रवेज अहमद"
  overviewEn?: string;
  overviewHi?: string;
  highlights?: JobHighlightRow[];
  salaryStructure?: JobSalaryRow[];
  categoryVacancies?: JobCategoryVacancyRow[];
  requiredDocuments?: string[];
  examPattern?: JobExamPatternRow[];
  physicalStandards?: JobPhysicalStandardRow[];
  basicRequirements?: string[];
  syllabusUrl?: string;
  linkedSyllabusSlug?: string;
  howToApplySteps?: string[];
  closingSummaryEn?: string;
  closingSummaryHi?: string;
  faqs?: JobFaqItem[];
  /** v3.0.0 Expected pre-notification flag (allowed in upcoming_recruitment before official PDF drops) */
  expectedPreNotification?: boolean;
  /** v3.0.0 ISO timestamp when promoted from upcoming_recruitment -> new_recruitment + latest_job */
  promotedFromUpcomingAt?: string;
  /** v3.0.0 Mirrored source category tag shown inside Latest Jobs / Updates */
  sourceCategoryTag?: string;
  /** v3.0.0 Normalized department key/label for expanded Department (विभाग) filtering */
  department?: string;
  /** v3.2.0 End-to-end recruitment lifecycle stage (non-destructive tracking from Upcoming -> Completed) */
  lifecycleStage?: 'upcoming' | 'new_recruitment' | 'admit_card' | 'answer_key' | 'result' | 'completed';
  /** v3.2.0 True when full recruitment process is finished — permanently retained at bottom with zero active tags & skipped by AI default scans */
  processCompleted?: boolean;
  /** v3.2.0 ISO timestamp when recruitment process was marked completed */
  completedAt?: string;
  /** v3.2.0 Mandatory verifiable source proof URL for upcoming_recruitment news (board notice / newspaper / PIB) */
  upcomingSourceUrl?: string;
  /** v3.2.0 Human-readable source label for upcoming news (e.g., "Railway Board Notice / Newspaper Clip") */
  upcomingSourceLabel?: string;
  /** v3.2.0 Stage milestone timestamps so earlier boxes keep a clean demoted historical record without active tags */
  admitCardReleasedAt?: string;
  answerKeyReleasedAt?: string;
  resultDeclaredAt?: string;
  /** v3.2.0 Multi-stage exam label (e.g., "CBT-1 Result Out", "CBT-2 Exam Date Out", "CBT-2 Admit Card") */
  currentExamStage?: string;
  /** v3.2.0 True when this entry represents an officially released recruitment so it remains tracked in New Recruitment across Admit/Answer Key/Result */
  recruitmentOrigin?: boolean;
  status: ContentStatus;
  pinned?: boolean;
  aiModel: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  unpublishedAt?: string;
  deletedAt?: string;
  version: number;
}

export interface PracticeMcqTable {
  headers: string[];
  rows: string[][];
}

export interface PracticeMcq {
  id: string;
  questionEn: string;
  questionHi: string;
  optionsEn: string[];
  optionsHi: string[];
  correctIndex: number;
  explanationEn: string;
  explanationHi: string;
  topic?: string;
  /** Optional sanitized inline SVG diagram for Reasoning (mirror/water/venn/dice/series) & Maths Geometry/DI */
  figureSvg?: string;
  /** Optional verified HTTPS or local image path for figure-based CBT questions */
  figureImageUrl?: string;
  figureAlt?: string;
  figureCaptionEn?: string;
  figureCaptionHi?: string;
  /** Optional structured DI / Reasoning data table */
  figureTable?: PracticeMcqTable;
  /** Optional concise step-by-step LaTeX-capable solution lines for Maths & Reasoning analysis */
  solutionStepsEn?: string[];
  solutionStepsHi?: string[];
  /** Optional exam-hall shortcut trick */
  shortcutTipEn?: string;
  shortcutTipHi?: string;
  /** Mandatory authentic PYQ provenance metadata (displayed in top-right CBT tag, never inline in stem) */
  pyqExamName?: string;
  pyqDate?: string;
  pyqShift?: string;
  pyqQuestionNumber?: string | number;
  pyqSourceUrl?: string;
  pyqSourceLabel?: string;
}

export type CaPeriodType =
  | 'weekly'
  | 'monthly'
  | '3_months'
  | '6_months'
  | '1_year'
  | '1_5_year'
  | '2_year';

export type CaTemplateTheme = 'cyan' | 'navy' | 'emerald' | 'indigo' | 'amber' | 'rose' | 'teal';

export interface CurrentAffairPost {
  id: string;
  slug: string;
  date: string; // YYYY-MM-DD
  category: string; // Polity & Governance, Economy & Banking, International Relations, Environment & Ecology, Science & Technology, Art & Culture, Geography, History, National, Sports & Awards, State PCS
  headlineEn: string;
  headlineHi: string;
  summaryEn: string;
  summaryHi: string;
  analysisEn: string;
  analysisHi: string;
  keyTakeawaysEn: string[];
  keyTakeawaysHi: string[];
  staticGkEn?: string[];
  staticGkHi?: string[];
  examAngleEn?: string;
  examAngleHi?: string;
  examTags: string[];
  mcqs: PracticeMcq[];
  faqs?: JobFaqItem[];
  imageUrl?: string;
  imageAlt?: string;
  imageCaption?: string;
  imageOverlayText?: string;
  imageEventYear?: number;
  imageSourcePage?: string;
  imageVerifiedRelevance?: boolean;
  authorName?: string;
  authorNameHi?: string;
  important?: boolean;
  importanceRank?: number;
  sourceName: string;
  sourceUrl: string;
  sourceVerified: boolean;
  status: ContentStatus;
  pinned?: boolean;
  aiModel: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  unpublishedAt?: string;
  deletedAt?: string;
  version: number;
}

export interface CurrentAffairDateDigest {
  date: string; // YYYY-MM-DD (primary key)
  titleEn: string;
  titleHi: string;
  highlightEn: string;
  highlightHi: string;
  badgeLabel?: string;
  theme: CaTemplateTheme;
  imageUrl?: string;
  imageAlt?: string;
  imageOverlayText?: string;
  imageEventYear?: number;
  imageSourcePage?: string;
  pinned?: boolean;
  updatedAt: string;
}

export interface CurrentAffairCompilation {
  id: string;
  slug: string;
  periodType: CaPeriodType;
  titleEn: string;
  titleHi: string;
  dateRangeLabel: string; // e.g., "16 Nov – 22 Nov 2026" or "November 2026"
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  summaryEn: string;
  summaryHi: string;
  highlightsEn: string[];
  highlightsHi: string[];
  articleSlugs: string[];
  theme: CaTemplateTheme;
  imageUrl?: string;
  imageAlt?: string;
  imageOverlayText?: string;
  imageEventYear?: number;
  imageSourcePage?: string;
  status: ContentStatus;
  pinned?: boolean;
  aiModel: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  version: number;
}

export type MockTestType = 'current_affairs' | 'subject' | 'full_length_exam' | 'class_notes';

export interface MockTestSection {
  nameEn: string;
  nameHi: string;
  startIndex: number; // 0-based inclusive
  endIndex: number; // 0-based inclusive
}

export interface CurrentAffairMockTest {
  id: string;
  slug: string;
  subjectSlug?: string; // Default 'current-affairs'; 'full-length-exam' for mixed full-length PYQ exams
  mockType?: MockTestType;
  examCode?: string; // e.g., 'RRB_ALP', 'RRB_NTPC', 'RRB_GROUP_D', 'SSC_CGL', 'SSC_CHSL', 'SSC_JE'
  isFullLength?: boolean;
  pyqVerified?: boolean; // True when sourced strictly from authentic previous-year exam papers
  pyqSourceYears?: string; // e.g., 'RRB ALP & Technician CBT-1 (2018–2024 Official Shifts)'
  /** Real exam hall structure: 'section_wise' (clickable section tabs) vs 'mixed' (single unified mixed paper) */
  paperMode?: 'section_wise' | 'mixed';
  /** Official full-length target question count (e.g., 75 for RRB ALP, 80 for SSC GD, 100 for RRB Group D/NTPC/Bihar Police) */
  targetQuestionCount?: number;
  /** True when AI verified the exam pattern & PYQ checklist before publishing */
  pyqChecklistVerified?: boolean;
  sections?: MockTestSection[]; // Clickable TCS iON section tabs (only rendered when paperMode !== 'mixed')
  /** v2.5.0 & v2.6.0 Multi-Level Category -> Board -> Exam Folder Grouping */
  examBoardSlug?: string; // e.g., 'railway', 'ssc', 'bpsc', 'upsc'
  examBoardTitleEn?: string; // e.g., 'Railway (RRB / RPF)'
  examBoardTitleHi?: string;
  examGroupSlug?: string; // e.g., 'rrb-alp', 'ssc-cgl', 'rrb-ntpc'
  examGroupTitleEn?: string; // e.g., 'Railway RRB ALP & Technician'
  examGroupTitleHi?: string;
  mockNumber?: number; // 1, 2, 3... inside exam folder
  mockCategory?:
    | 'full_length'
    | 'short_mock'
    | 'chapter_wise'
    | 'exam_oriented_mini'
    | 'full_length_chapter_wise'
    | string;
  mockCategorySlug?: string;
  chapterSlug?: string;
  coverImageUrl?: string;
  titleEn: string;
  titleHi: string;
  descriptionEn: string;
  descriptionHi: string;
  category: string; // e.g., "Daily Revision", "Full-Length Mixed Exam", "Railway RRB ALP", "SSC CGL"
  examTag: string;
  durationMinutes: number;
  defaultNegativeMarking: 0 | 0.25 | 0.33 | 0.5 | 1;
  marksPerQuestion: number;
  questions: PracticeMcq[];
  status: ContentStatus;
  pinned?: boolean;
  aiModel: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  version: number;
}

export interface ExamSubject {
  id: string;
  slug: string; // e.g., 'current-affairs', 'physics', 'chemistry', 'biology', 'geography', 'polity', 'history', 'economy', or AI-created
  nameEn: string;
  nameHi: string;
  descriptionEn: string;
  descriptionHi: string;
  icon?: string;
  accentColor?: string;
  displayOrder: number;
  order?: number;
  isSystem?: boolean;
  isCurrentAffairs?: boolean;
  isActive: boolean;
  enabled?: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type SubjectContentType = 'chapter' | 'one_liner' | 'important' | 'quiz' | 'class_notes';

export interface SubjectQaPair {
  questionEn: string;
  questionHi: string;
  answerEn: string;
  answerHi: string;
  tag?: string;
}

export type MockTestCategory =
  | 'full_length'
  | 'short_mock'
  | 'chapter_wise'
  | 'exam_oriented_mini'
  | 'full_length_chapter_wise'
  | string;

export interface NcertMediaBlock {
  id?: string;
  url: string;
  alt: string;
  figureLabel?: string; // e.g., "Fig. 1"
  captionEn?: string;
  captionHi?: string;
  align?: 'left' | 'right' | 'center';
  sectionIndex?: number; // Optional paragraph/section anchor
}

export interface NcertCalloutBox {
  id?: string;
  variant: 'definition' | 'source' | 'tip'; // Mint Green | Soft Lavender | Warm Amber
  titleEn: string;
  titleHi: string;
  bodyEn: string;
  bodyHi: string;
  align?: 'left' | 'right' | 'full';
  sectionIndex?: number;
}

export interface ExamSubFolder {
  id: string;
  slug: string; // e.g., 'rrb-alp', 'rrb-group-d'
  titleEn: string;
  titleHi: string;
  shortCode?: string; // e.g., 'ALP', 'NTPC', 'CGL'
  descriptionEn?: string;
  descriptionHi?: string;
  order: number;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ExamBoardFolder {
  id: string;
  slug: string; // e.g., 'railway', 'ssc', 'bpsc', 'upsc'
  titleEn: string;
  titleHi: string;
  shortCode: string; // e.g., 'RAILWAY', 'SSC', 'BPSC'
  descriptionEn?: string;
  descriptionHi?: string;
  accentColor?: string;
  order: number;
  isSystem?: boolean;
  subExams: ExamSubFolder[];
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MockCategoryFolder {
  id: string;
  slug: string; // e.g., 'full_length_exam', 'chapter_wise', 'short_mini', 'exam_oriented_mini', 'full_length_chapter_wise'
  titleEn: string;
  titleHi: string;
  shortLabelEn?: string;
  shortLabelHi?: string;
  descriptionEn: string;
  descriptionHi: string;
  accentColor?: string;
  appliesTo: 'mock_test' | 'quiz' | 'both';
  order: number;
  isSystem?: boolean;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SubjectChapter {
  id: string;
  subjectSlug: string;
  slug: string;
  order: number;
  chapterNumber?: number;
  titleEn: string;
  titleHi: string;
  summaryEn?: string;
  summaryHi?: string;
  descriptionEn?: string;
  descriptionHi?: string;
  ncertClassRef?: string;
  coverImageUrl?: string;
  coverAlt?: string;
  examBoardSlugs?: string[];
  subExamSlugs?: string[];
  defaultTopics?: Array<{ slug: string; titleEn: string; titleHi: string; coverImageUrl?: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface SubjectStudyItem {
  id: string;
  subjectSlug: string;
  contentType: SubjectContentType;
  slug: string;
  chapterSlug?: string;
  chapterNumber?: number;
  topicSlug?: string;
  topicTitleEn?: string;
  topicTitleHi?: string;
  classNumber?: number; // For YouTube / Live Class Notes (Class 1, Class 2, ...)
  teacherName?: string; // Optional educator / channel name
  teacherCardName?: string; // Custom Teacher/Series card label (e.g., "Farooq Sir — Maths")
  verbatimPdfSolution?: boolean; // Preserves teacher/PDF worked solutions verbatim
  linkedMockSlug?: string; // Cross-linked companion mock test visible in Class Notes, Subject & Header Mock Hub
  classDate?: string; // YYYY-MM-DD
  videoUrl?: string; // Optional YouTube / class lecture URL
  titleEn: string;
  titleHi: string;
  summaryEn: string;
  summaryHi: string;
  bodyEn?: string;
  bodyHi?: string;
  qaPairs?: SubjectQaPair[];
  keyPointsEn?: string[];
  keyPointsHi?: string[];
  examTags: string[];
  examBoardSlugs?: string[];
  subExamSlugs?: string[];
  mcqs?: PracticeMcq[];
  imageUrl?: string;
  imageAlt?: string;
  coverImageUrl?: string;
  coverAlt?: string;
  mediaBlocks?: NcertMediaBlock[];
  calloutBoxes?: NcertCalloutBox[];
  sourceUrl?: string;
  status: ContentStatus;
  pinned?: boolean;
  aiModel: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  version: number;
}

export interface VideoChapter {
  time: string; // e.g. "02:15"
  seconds: number;
  titleEn: string;
  titleHi: string;
}

export interface ExplainerVideo {
  id: string;
  slug: string;
  videoUrl: string;
  videoId: string; // Normalized YouTube/Vimeo ID or hash
  provider: 'youtube' | 'vimeo' | 'direct';
  thumbnailUrl: string;
  duration: string;
  topic: string;
  titleEn: string;
  titleHi: string;
  summaryEn: string;
  summaryHi: string;
  writtenNotesEn: string[];
  writtenNotesHi: string[];
  chapters: VideoChapter[];
  relatedJobSlugs: string[];
  relatedCurrentAffairSlugs: string[];
  status: ContentStatus;
  pinned?: boolean;
  aiModel: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  unpublishedAt?: string;
  deletedAt?: string;
  version: number;
}

export interface DynamicModule {
  key: string; // e.g. "govt-schemes", "scholarships"
  titleEn: string;
  titleHi: string;
  descriptionEn: string;
  descriptionHi: string;
  icon: string; // lucide icon name
  accentColor: string;
  enabled: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface DynamicEntry {
  id: string;
  moduleKey: string;
  slug: string;
  titleEn: string;
  titleHi: string;
  summaryEn: string;
  summaryHi: string;
  bodyEn: string;
  bodyHi: string;
  highlightsEn: string[];
  highlightsHi: string[];
  metadata: Record<string, string>;
  officialUrl: string;
  sourceVerified: boolean;
  status: ContentStatus;
  pinned?: boolean;
  aiModel: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  unpublishedAt?: string;
  deletedAt?: string;
  version: number;
}

export interface RevisionSnapshot {
  id: string;
  entityType: 'job' | 'current_affair' | 'video' | 'dynamic_entry';
  entityId: string;
  slug: string;
  title: string;
  version: number;
  savedAt: string;
  aiModel: string;
  reason: string;
  snapshot: unknown;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  aiModel: string;
  keyLabel: string;
  tier: ApiKeyTier | 'owner';
  tool: string;
  action: string;
  status: 'ok' | 'error' | 'blocked';
  latencyMs: number;
  targetSlug?: string;
  targetTitle?: string;
  detail?: string;
}

export type PublicBannerTheme = 'aurora' | 'emerald' | 'violet' | 'sunset' | 'ocean';
export type PortalSectionKey = 'portal' | 'jobs' | 'current_affairs' | 'exam_subjects' | 'videos' | 'ai_hub' | 'modules';

export interface PublicLiveBannerConfig {
  enabled: boolean;
  showFreshnessBadge: boolean;
  theme: PublicBannerTheme;
  connectedTextEn: string;
  connectedTextHi: string;
  updatingTextEn: string;
  updatingTextHi: string;
  sectionUpdatingText: {
    jobsEn: string;
    jobsHi: string;
    currentAffairsEn: string;
    currentAffairsHi: string;
    videosEn: string;
    videosHi: string;
    modulesEn: string;
    modulesHi: string;
  };
}

export interface SocialLinksConfig {
  youtube?: string;
  telegram?: string;
  instagram?: string;
  twitter?: string;
  facebook?: string;
  whatsapp?: string;
}

export interface PortalSettings {
  brandName: string;
  taglineEn: string;
  taglineHi: string;
  canonicalDomain: string;
  publishingMode: PublishingMode;
  requireOfficialUrl: boolean;
  publicLiveBanner: PublicLiveBannerConfig;
  socialLinks?: SocialLinksConfig;
  updatedAt: string;
}

export interface EncryptedSecretBox {
  v: 1;
  iv: string;
  tag: string;
  ct: string;
}

export interface ScheduleMemberBinding {
  id: string;
  scheduleCode: string; // e.g., 'SCH-01'
  scheduleTitle: string; // e.g., 'Morning Current Affairs 8 AM'
  expectedTimeIst: string; // HH:MM 24h IST e.g., '08:00'
  graceMinutes?: number; // default 20
  teamMemberId: string; // Exact 1 Team Member ID bound to this schedule
  sectionHint?: PortalSectionKey;
}

export interface ScheduleTimelinessItem {
  scheduleCode: string;
  scheduleTitle: string;
  expectedTimeIst: string;
  graceMinutes: number;
  keyLabel: string;
  aiModel: string;
  teamMemberId: string;
  teamMemberName?: string;
  status: 'on_time' | 'late' | 'missed' | 'upcoming';
  lateByMinutes: number;
  completedAt?: string;
  summaryHi?: string;
}

export interface ApiKeyRecord {
  id: string;
  label: string;
  labelLocked: boolean;
  tier: ApiKeyTier;
  tabScope?: McpTabScope;
  keyHash: string;
  oauthClientId: string;
  oauthClientSecretHash: string;
  /** Server-side AES-256-GCM encrypted Bearer Token (never sent in list views, wiped permanently on revoke). */
  encryptedBearerToken?: EncryptedSecretBox;
  /** Non-sensitive masked preview (e.g. cp_ai_••••a9f2) for Owner UI display. */
  bearerPreview?: string;
  /** Safe boolean returned to authenticated Owner UI indicating whether 6. Bearer Token can be revealed/copied. */
  hasStoredBearerToken?: boolean;
  createdAt: string;
  expiresAt: string | null; // null = Always Valid
  revokedAt: string | null;
  connectedAt: string | null; // Set ONLY once AI actually authenticates/connects
  lastUsedAt: string | null;
  totalCalls: number;
  dailyCalls?: number;
  dailyCallsDateIst?: string | null;
  lastModelName: string | null;
  reportedClientInfo?: string | null;
  customInstructions?: string;
  customInstructionsUpdatedAt?: string | null;
  assignedTeamMemberId?: string | null;
  /** Multi-team support: assign 1 or more NextGenEra Team members to a single AI connection running multiple schedules */
  assignedTeamMemberIds?: string[];
  /** Exact 1-Schedule-1-Team-Member bindings with fixed IST schedule time for instant single-employee Online & Manager Timeliness Surveillance */
  scheduleMemberBindings?: ScheduleMemberBinding[];
  /** Per-member last active ISO timestamp for accurate 30-minute live Online/Offline presence on multi-team keys */
  lastActiveByTeamMember?: Record<string, string>;
  /** v2.6.0 Mandatory AI Directive First-Read & Acknowledgment tracking */
  lastDirectivesReadAt?: string | null;
  acknowledgedDirectiveIds?: string[];
}

export interface AuthPersistenceHealth {
  coldStartProof: boolean;
  signingSource: 'env_session_secret' | 'env_owner_pin' | 'ephemeral_memory';
  statelessV2Enabled: boolean;
  nonRotatingRefreshEnabled: boolean;
  activeKeys: number;
  activeOAuthSessions: number;
  revokedKeysCount: number;
}

export interface QuotaSnapshot {
  dateIst: string;
  readsUsed: number;
  readsLimit: number;
  writesUsed: number;
  writesLimit: number;
  localServerWritesToday: number;
  redundantWritesSaved: number;
  dailyMcpRequestsCount: number;
  publicCacheHits: number;
  publicCacheMisses: number;
  publicCacheHitRate: number;
  writeBreakdown: Record<string, number>;
  quotaExhausted: boolean;
  cooldownUntilIso: string | null;
  countdownText: string;
  lastBackupDateIst: string | null;
  pendingWalCount: number;
}

export interface LiveAiActivityEvent {
  id: string;
  keyId?: string;
  aiModel: string;
  keyLabel: string;
  tool: string;
  message: string;
  phase: 'connected' | 'working';
  section: PortalSectionKey;
  jobBoxType?: JobPostType;
  jobBoxHintEn?: string;
  jobBoxHintHi?: string;
  color: string;
  startedAt: number;
  expiresAt: number;
}

/**
 * Strictly sanitized Public Live Status payload.
 * NEVER contains any AI model name, vendor brand, API key ID, or internal MCP tool name.
 */
export interface PublicLiveStatusPayload {
  enabled: boolean;
  showFreshnessBadge: boolean;
  theme: PublicBannerTheme;
  state: 'idle' | 'connected' | 'updating';
  section: PortalSectionKey;
  messageEn: string;
  messageHi: string;
  /** Public NextGenEra Team member actively working (strict zero raw AI model leak) */
  teamMemberName?: string | null;
  teamMemberCode?: string | null;
  /** Exact real-time item title being published/updated */
  activeItemTitleEn?: string | null;
  activeItemTitleHi?: string | null;
  activeUntil: number | null;
  jobBoxActivity?: {
    boxType: JobPostType;
    hintEn: string;
    hintHi: string;
    expiresAt: number;
  } | null;
  /** v2.6.0 Unified global portal-wide latest mutation timestamp (displayed identically across every tab) */
  portalLastUpdatedAt?: string | null;
  /** v2.6.1 Monotonic server content revision counter pushed over SSE for zero-quota instant UI refresh */
  contentRevision?: number;
  lastUpdatedBySection: {
    portal: string | null;
    jobs: string | null;
    current_affairs: string | null;
    exam_subjects?: string | null;
    videos: string | null;
    modules: string | null;
  };
  ts: number;
}

export interface SavedBookmark {
  type: 'job' | 'current_affair' | 'video' | 'dynamic_entry' | 'ai_model' | 'ai_topic';
  id: string;
  slug: string;
  moduleKey?: string;
  titleEn: string;
  titleHi: string;
  subtitle?: string;
  savedAt: string;
  cachedData?: unknown;
}

export type TrashEntityType =
  | 'job'
  | 'current_affair'
  | 'video'
  | 'dynamic_entry'
  | 'ca_compilation'
  | 'ca_mock_test';

export interface TrashItemRecord {
  id: string;
  entityType: TrashEntityType;
  entityId: string;
  slug: string;
  titleEn: string;
  titleHi: string;
  originalSection: string;
  originalStatus: ContentStatus;
  payload: unknown;
  deletedBy: string;
  deletedAt: string;
  expiresAt: string;
  daysRemaining?: number;
}

export interface AiActivitySummaryRecord {
  id: string;
  aiModel: string;
  keyLabel: string;
  section: PortalSectionKey | string;
  summaryText: string; // Concise 4-5 line summary written by connected AI (Owner Portal ONLY)
  createdAt: string;
}

export interface CaVerbatimHtmlRecord {
  id: string;
  scopeKey: string; // e.g. "date:2026-11-24" or "period:monthly:2026-11"
  dateOrPeriod: string;
  fileName: string;
  htmlContent: string;
  articleCount: number;
  uploadedBy: string;
  updatedAt: string;
}

export interface AiPlaybookNote {
  id: string;
  category: 'workflow' | 'preference' | 'mistake_fix' | 'ca_rule';
  note: string;
  aiModel: string;
  createdAt: string;
}

export interface CaChunkRange {
  id: string;
  label: string; // e.g., "1–50", "1–100", "101–200"
  startIndex: number; // 1-based
  endIndex: number; // 1-based inclusive
  count: number;
}

export interface CaMonthSlice {
  monthKey: string; // YYYY-MM
  labelEn: string; // e.g., "November 2026"
  count: number;
  startIndex: number;
  endIndex: number;
}

export interface SearchSuggestionItem {
  id: string;
  text: string;
  subtext: string;
  category: 'job' | 'current_affair' | 'video' | 'module' | 'ai_hub' | 'query';
  url: string;
  score: number;
}

export interface DashboardCategoryFreshness {
  latestJobs: string | null;
  admitCards: string | null;
  results: string | null;
  currentAffairs: string | null;
  videos: string | null;
  modules: string | null;
}

export interface CaDailyMemoryRecord {
  id: string;
  date: string; // YYYY-MM-DD (IST)
  fileName: string; // memory_DD-MM-YYYY.md
  markdownContent: string;
  itemCount: number;
  topicsCovered: string[];
  savedBy: string;
  updatedAt: string;
}

export interface TeamMemberProfile {
  id: string;
  name: string;
  displayLabel?: string;
  code: string;
  tier: 'owner' | 'coordinator' | 'manager';
  roleEn: string;
  roleHi: string;
  roleMix: string;
  departmentEn: string;
  departmentHi: string;
  shortBioEn: string;
  shortBioHi: string;
  shortBioMix: string;
  fullBioEn: string;
  fullBioHi: string;
  fullBioMix: string;
  avatarPath: string;
  avatarObjectPosition?: string;
  accentColor: string;
  defaultScopeHint?: McpTabScope;
}

export interface TeamMemberLiveView extends TeamMemberProfile {
  isOnline: boolean;
  lastActiveAt: string | null;
  activeKeyCount: number;
  assignedKeyCount?: number;
  dailyCalls?: number;
}

export type AiGroupChatCategory =
  | 'directive'
  | 'bug_alert'
  | 'audit_report'
  | 'attendance'
  | 'general';

export interface AiGroupChatMessage {
  id: string;
  senderRole: 'owner' | 'owner_supervisor' | 'worker_ai';
  senderName: string;
  senderTeamMemberId?: string;
  targetModels: string[];
  category: AiGroupChatCategory;
  severity: 'info' | 'warning' | 'urgent';
  message: string;
  relatedEntitySlug?: string;
  status: 'open' | 'resolved';
  resolvedBy?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
}

export interface AiScheduleAttendanceRecord {
  id: string;
  scheduleCode: string;
  scheduleTitle: string;
  dateIst: string; // YYYY-MM-DD (IST)
  aiModel: string;
  keyLabel: string;
  teamMemberId?: string;
  teamMemberName?: string;
  status: 'completed' | 'partial' | 'failed';
  itemsPublished: number;
  summaryHi: string;
  completedAt: string; // ISO timestamp (rendered with IST date + time)
}

// ============================================================================
// v3.0.0 WEEKLY AI AUDIT & COPYABLE MASTER PROMPT CONSOLE
// ============================================================================

export type WeeklyAuditPromptStatus = 'open' | 'copied' | 'resolved';

export interface WeeklyAuditAgentMistake {
  agentName: string;
  mistakeSummary: string;
  repeatCount: number;
  affectedArea: string;
}

export interface WeeklyAuditPromptEntry {
  id: string;
  weekLabel: string; // e.g., "Week 50 · Dec 2026"
  submittedByAgent: string; // e.g., "Owner Supervisor AI / CEO Monitor"
  aiModel: string;
  category:
    | 'portal_upgrade'
    | 'bug_fix'
    | 'exam_expansion'
    | 'ux_mobile'
    | 'seo_growth'
    | 'governance'
    | 'performance'
    | 'content_gap';
  priority: 'critical' | 'high' | 'medium' | 'low';
  titleEn: string;
  titleHi: string;
  summaryHi: string;
  summaryEn: string;
  issuesFound: string[];
  suggestions: string[];
  agentMistakes?: WeeklyAuditAgentMistake[];
  relevanceSummary?: string;
  readyPromptText: string;
  status: WeeklyAuditPromptStatus;
  copiedAt?: string | null;
  resolvedAt?: string | null;
  resolvedNote?: string | null;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// v3.0.0 FREE AI HUB ("सब कुछ फ्री में AI से")
// ============================================================================

export type AiModelRegion = 'india' | 'global';

export type AiModelCategory =
  | 'chat_assistant'
  | 'coding_agent'
  | 'research_search'
  | 'voice_indian_lang'
  | 'open_source_hub'
  | 'workflow_agents'
  | 'math_study'
  | 'creative_media';

export interface AiHubModel {
  id: string;
  slug: string;
  name: string;
  maker: string;
  country: string;
  region: AiModelRegion;
  category: AiModelCategory;
  taglineEn: string;
  taglineHi: string;
  freeTierEn: string;
  freeTierHi: string;
  bestForEn: string[];
  bestForHi: string[];
  supportsMcpOrConnectors: boolean;
  supportsSkillsOrAgents: boolean;
  supportsHindiIndianLang: boolean;
  officialUrl: string;
  quickStartStepsHi: string[];
  quickStartStepsEn: string[];
  isFeatured?: boolean;
  updatedAt: string;
}

export interface AiHubSubject {
  id: string;
  slug: string;
  order: number;
  titleEn: string;
  titleHi: string;
  subtitleEn: string;
  subtitleHi: string;
  accent: string;
  targetTopicCount: number;
}

export interface AiHubTopic {
  id: string;
  slug: string;
  subjectSlug: string;
  topicNumber: number;
  titleEn: string;
  titleHi: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  freeToolsUsed: string[];
  summaryEn: string;
  summaryHi: string;
  fullGuideHi?: string;
  fullGuideEn?: string;
  promptTemplate?: string;
  practicalStepsHi?: string[];
  practicalStepsEn?: string[];
  status: 'ready' | 'roadmap_queued';
  aiModel?: string;
  updatedAt: string;
}

export interface ScheduleDiagnosticItem {
  keyId: string;
  keyLabel: string;
  tier: ApiKeyTier;
  tabScope: McpTabScope;
  connected: boolean;
  lastUsedAt: string | null;
  dailyCalls: number;
  boundSchedulesCount: number;
  mcpEndpointUrl: string;
  status: 'healthy' | 'never_connected' | 'stale_24h' | 'revoked';
  diagnosisHi: string;
  fixHintHi: string;
}





