import React, { useEffect, useId, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getSubjectVisualMeta, type CyberMotif } from '../lib/subjectVisuals';

export interface DashboardStoryHighlights {
  isHi?: boolean;
  liveJobsCount?: number;
  latestJobTitle?: string;
  admitResultCount?: number;
  latestNoticeTitle?: string;
  yojanaTitle?: string;
  todayCaCount?: number;
  latestCaTitle?: string;
  subjectsCount?: number;
  mocksCount?: number;
}

export interface ExamPrepStoryHighlights {
  isHi?: boolean;
  subjectsCount?: number;
  featuredSubjects?: string[];
}

export interface SubjectStoryHighlights {
  isHi?: boolean;
  subjectName: string;
  chaptersCount: number;
  oneLinersCount: number;
  importantCount: number;
  quizCount: number;
  mockCount: number;
  classNotesCount: number;
  topChapters?: string[];
}

interface CyberSchematicVisualProps {
  variant: 'dashboard' | 'examprep' | 'subject';
  subjectSlug?: string;
  compact?: boolean;
  backdropOnly?: boolean;
  className?: string;
  dashboardHighlights?: DashboardStoryHighlights;
  examprepHighlights?: ExamPrepStoryHighlights;
  subjectHighlights?: SubjectStoryHighlights;
}

interface VisualSlide {
  id: string;
  kicker: string;
  title: string;
  subtitle: string;
  statValue: string;
  statLabel: string;
  accentHex: string;
  gradientFrom: string;
  gradientTo: string;
  scene: 'jobs' | 'admit' | 'yojana' | 'ca' | 'examprep' | 'ncert' | 'cbt' | 'notes' | 'subject';
}

const renderSubjectMotifSvg = (motif: CyberMotif, accentHex: string) => {
  switch (motif) {
    case 'physics':
      return (
        <g stroke={accentHex} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 82 Q 55 24, 92 82 T 166 82 T 240 82" strokeWidth="1.8" strokeOpacity="0.85" />
          <path d="M18 82 Q 55 128, 92 82 T 166 82 T 240 82" strokeWidth="1.2" strokeOpacity="0.45" strokeDasharray="4 4" />
          <g className="story-float-slow">
            <circle cx="204" cy="46" r="18" strokeWidth="1.3" strokeOpacity="0.55" />
            <ellipse cx="204" cy="46" rx="28" ry="10" transform="rotate(-24 204 46)" strokeWidth="1.2" strokeOpacity="0.72" />
            <ellipse cx="204" cy="46" rx="28" ry="10" transform="rotate(24 204 46)" strokeWidth="1.2" strokeOpacity="0.72" />
            <circle cx="204" cy="46" r="3.4" fill={accentHex} />
          </g>
        </g>
      );
    case 'chemistry':
      return (
        <g stroke={accentHex} fill="none" strokeLinecap="round" strokeLinejoin="round" className="story-float-slow">
          <polygon points="150,24 174,38 174,66 150,80 126,66 126,38" strokeWidth="1.6" strokeOpacity="0.82" />
          <circle cx="150" cy="52" r="14" strokeWidth="1.1" strokeOpacity="0.55" strokeDasharray="3 3" />
          <polygon points="198,38 222,52 222,80 198,94 174,80 174,52" strokeWidth="1.4" strokeOpacity="0.62" />
          <line x1="174" y1="38" x2="198" y2="24" strokeWidth="1.3" strokeOpacity="0.68" />
          <circle cx="198" cy="24" r="3.5" fill={accentHex} />
          <circle cx="150" cy="24" r="2.6" fill={accentHex} />
        </g>
      );
    case 'biology':
      return (
        <g stroke={accentHex} fill="none" strokeLinecap="round" className="story-float-slow">
          <path d="M136 16 C 169 34, 169 62, 136 80 C 103 98, 103 122, 136 140" strokeWidth="1.7" strokeOpacity="0.85" />
          <path d="M196 16 C 163 34, 163 62, 196 80 C 229 98, 229 122, 196 140" strokeWidth="1.7" strokeOpacity="0.65" />
          <line x1="142" y1="28" x2="190" y2="28" strokeWidth="1.2" strokeOpacity="0.52" />
          <line x1="153" y1="48" x2="179" y2="48" strokeWidth="1.2" strokeOpacity="0.72" />
          <line x1="142" y1="68" x2="190" y2="68" strokeWidth="1.2" strokeOpacity="0.52" />
          <line x1="126" y1="94" x2="206" y2="94" strokeWidth="1.2" strokeOpacity="0.6" />
          <circle cx="166" cy="48" r="3.2" fill={accentHex} />
        </g>
      );
    case 'geography':
      return (
        <g stroke={accentHex} fill="none" className="story-float-slow">
          <circle cx="186" cy="56" r="36" strokeWidth="1.5" strokeOpacity="0.78" />
          <ellipse cx="186" cy="56" rx="17" ry="36" strokeWidth="1.1" strokeOpacity="0.55" />
          <line x1="150" y1="56" x2="222" y2="56" strokeWidth="1.1" strokeOpacity="0.6" />
          <path d="M154 38 Q 186 46 218 38" strokeWidth="1" strokeOpacity="0.45" />
          <path d="M154 74 Q 186 66 218 74" strokeWidth="1" strokeOpacity="0.45" />
          <circle cx="198" cy="46" r="3.2" fill={accentHex} />
        </g>
      );
    case 'polity':
    case 'history':
      return (
        <g stroke={accentHex} fill="none" strokeLinecap="round" className="story-float-slow">
          <rect x="160" y="18" width="44" height="18" rx="4" strokeWidth="1.4" strokeOpacity="0.82" />
          <line x1="182" y1="36" x2="182" y2="52" strokeWidth="1.3" strokeOpacity="0.72" />
          <line x1="132" y1="52" x2="232" y2="52" strokeWidth="1.3" strokeOpacity="0.72" />
          <line x1="132" y1="52" x2="132" y2="66" strokeWidth="1.3" strokeOpacity="0.72" />
          <line x1="182" y1="52" x2="182" y2="66" strokeWidth="1.3" strokeOpacity="0.72" />
          <line x1="232" y1="52" x2="232" y2="66" strokeWidth="1.3" strokeOpacity="0.72" />
          <rect x="114" y="66" width="36" height="16" rx="3" strokeWidth="1.2" strokeOpacity="0.62" />
          <rect x="164" y="66" width="36" height="16" rx="3" strokeWidth="1.2" strokeOpacity="0.62" />
          <rect x="214" y="66" width="36" height="16" rx="3" strokeWidth="1.2" strokeOpacity="0.62" />
          <circle cx="182" cy="52" r="3.2" fill={accentHex} />
        </g>
      );
    case 'economy':
      return (
        <g stroke={accentHex} fill="none" strokeLinecap="round" strokeLinejoin="round" className="story-float-slow">
          <line x1="124" y1="90" x2="238" y2="90" strokeWidth="1.2" strokeOpacity="0.5" />
          <line x1="124" y1="22" x2="124" y2="90" strokeWidth="1.2" strokeOpacity="0.5" />
          <polyline points="128,78 156,64 180,70 208,38 234,24" strokeWidth="2" strokeOpacity="0.9" />
          <circle cx="156" cy="64" r="2.8" fill={accentHex} />
          <circle cx="208" cy="38" r="2.8" fill={accentHex} />
          <circle cx="234" cy="24" r="3.5" fill={accentHex} />
        </g>
      );
    case 'reasoning':
      return (
        <g stroke={accentHex} fill="none" className="story-float-slow">
          <circle cx="168" cy="54" r="24" strokeWidth="1.4" strokeOpacity="0.78" />
          <circle cx="198" cy="54" r="24" strokeWidth="1.4" strokeOpacity="0.78" />
          <rect x="138" y="24" width="90" height="60" rx="6" strokeWidth="1" strokeOpacity="0.4" strokeDasharray="4 4" />
          <circle cx="183" cy="54" r="3.2" fill={accentHex} />
        </g>
      );
    case 'mathematics':
      return (
        <g stroke={accentHex} fill="none" strokeLinecap="round" className="story-float-slow">
          <line x1="130" y1="76" x2="238" y2="76" strokeWidth="1.2" strokeOpacity="0.5" />
          <line x1="184" y1="16" x2="184" y2="94" strokeWidth="1.2" strokeOpacity="0.5" />
          <path d="M138 24 Q 184 110 230 24" strokeWidth="1.9" strokeOpacity="0.88" />
          <line x1="142" y1="66" x2="226" y2="28" strokeWidth="1.2" strokeOpacity="0.55" strokeDasharray="4 3" />
          <circle cx="166" cy="55" r="2.8" fill={accentHex} />
          <circle cx="208" cy="37" r="2.8" fill={accentHex} />
        </g>
      );
    default:
      return (
        <g stroke={accentHex} fill="none" strokeLinecap="round" className="story-float-slow">
          <path d="M122 42 H172 L188 58 H236" strokeWidth="1.5" strokeOpacity="0.75" />
          <path d="M134 72 H182 L198 56 H230" strokeWidth="1.2" strokeOpacity="0.45" />
          <circle cx="172" cy="42" r="3" fill={accentHex} />
          <circle cx="188" cy="58" r="3" fill={accentHex} />
          <circle cx="220" cy="32" r="14" strokeWidth="1.2" strokeOpacity="0.5" strokeDasharray="3 3" />
        </g>
      );
  }
};

const renderSlideVectorArt = (scene: VisualSlide['scene'], accentHex: string, motif: CyberMotif = 'general') => {
  if (scene === 'subject') {
    return (
      <svg aria-hidden="true" viewBox="0 0 260 112" className="h-[68px] w-[96px] sm:h-28 sm:w-40">
        {renderSubjectMotifSvg(motif, accentHex)}
      </svg>
    );
  }

  switch (scene) {
    case 'jobs':
      return (
        <svg aria-hidden="true" viewBox="0 0 140 120" className="h-[68px] w-[74px] sm:h-28 sm:w-32 story-float-slow">
          <circle cx="72" cy="60" r="46" fill="none" stroke={accentHex} strokeOpacity="0.22" strokeWidth="1.2" strokeDasharray="5 4" />
          <rect x="34" y="42" width="76" height="50" rx="10" fill={accentHex} fillOpacity="0.14" stroke={accentHex} strokeWidth="1.8" />
          <path d="M54 42 V33 C54 29 57 26 61 26 H83 C87 26 90 29 90 33 V42" fill="none" stroke={accentHex} strokeWidth="1.8" />
          <line x1="34" y1="62" x2="110" y2="62" stroke={accentHex} strokeOpacity="0.65" strokeWidth="1.4" />
          <circle cx="72" cy="62" r="4.5" fill={accentHex} />
          <path d="M98 28 L104 34 L116 20" fill="none" stroke="#34D399" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'admit':
      return (
        <svg aria-hidden="true" viewBox="0 0 140 120" className="h-[68px] w-[74px] sm:h-28 sm:w-32 story-float-slow">
          <rect x="28" y="24" width="84" height="72" rx="10" fill={accentHex} fillOpacity="0.12" stroke={accentHex} strokeWidth="1.7" />
          <line x1="44" y1="44" x2="96" y2="44" stroke={accentHex} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="44" y1="58" x2="84" y2="58" stroke={accentHex} strokeOpacity="0.7" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="44" y1="72" x2="74" y2="72" stroke={accentHex} strokeOpacity="0.5" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="96" cy="76" r="14" fill="#042F2E" stroke="#34D399" strokeWidth="1.8" />
          <path d="M90 76 L94.5 80.5 L103 71.5" fill="none" stroke="#34D399" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'yojana':
      return (
        <svg aria-hidden="true" viewBox="0 0 140 120" className="h-[68px] w-[74px] sm:h-28 sm:w-32 story-float-slow">
          <path d="M70 18 L110 34 V62 C110 86 92 100 70 108 C48 100 30 86 30 62 V34 Z" fill={accentHex} fillOpacity="0.15" stroke={accentHex} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M55 60 L66 71 L88 47" fill="none" stroke="#FDE047" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="70" cy="60" r="34" fill="none" stroke={accentHex} strokeOpacity="0.28" strokeDasharray="3 4" />
        </svg>
      );
    case 'ca':
      return (
        <svg aria-hidden="true" viewBox="0 0 140 120" className="h-[68px] w-[74px] sm:h-28 sm:w-32 story-float-slow">
          <circle cx="70" cy="60" r="36" fill={accentHex} fillOpacity="0.12" stroke={accentHex} strokeWidth="1.7" />
          <ellipse cx="70" cy="60" rx="17" ry="36" fill="none" stroke={accentHex} strokeOpacity="0.7" strokeWidth="1.3" />
          <line x1="34" y1="60" x2="106" y2="60" stroke={accentHex} strokeOpacity="0.7" strokeWidth="1.3" />
          <path d="M40 42 Q 70 50 100 42" fill="none" stroke={accentHex} strokeOpacity="0.5" strokeWidth="1.2" />
          <path d="M40 78 Q 70 70 100 78" fill="none" stroke={accentHex} strokeOpacity="0.5" strokeWidth="1.2" />
          <circle cx="95" cy="36" r="5" fill="#34D399" />
        </svg>
      );
    case 'cbt':
      return (
        <svg aria-hidden="true" viewBox="0 0 140 120" className="h-[68px] w-[74px] sm:h-28 sm:w-32 story-float-slow">
          <rect x="22" y="24" width="96" height="62" rx="9" fill={accentHex} fillOpacity="0.12" stroke={accentHex} strokeWidth="1.7" />
          <line x1="54" y1="96" x2="86" y2="96" stroke={accentHex} strokeWidth="2" strokeLinecap="round" />
          <line x1="70" y1="86" x2="70" y2="96" stroke={accentHex} strokeWidth="2" />
          <rect x="34" y="38" width="44" height="6" rx="3" fill={accentHex} fillOpacity="0.75" />
          <rect x="34" y="50" width="32" height="5" rx="2.5" fill={accentHex} fillOpacity="0.45" />
          <rect x="34" y="61" width="38" height="5" rx="2.5" fill={accentHex} fillOpacity="0.45" />
          <circle cx="96" cy="54" r="13" fill="none" stroke="#34D399" strokeWidth="1.8" />
          <path d="M96 47 V54 L101 57" fill="none" stroke="#34D399" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'ncert':
    case 'examprep':
      return (
        <svg aria-hidden="true" viewBox="0 0 140 120" className="h-[68px] w-[74px] sm:h-28 sm:w-32 story-float-slow">
          <path d="M24 34 C44 26 60 30 70 38 C80 30 96 26 116 34 V88 C96 80 80 84 70 92 C60 84 44 80 24 88 Z" fill={accentHex} fillOpacity="0.14" stroke={accentHex} strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="70" y1="38" x2="70" y2="92" stroke={accentHex} strokeWidth="1.6" />
          <line x1="36" y1="48" x2="58" y2="51" stroke={accentHex} strokeOpacity="0.7" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="36" y1="60" x2="58" y2="63" stroke={accentHex} strokeOpacity="0.55" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="82" y1="51" x2="104" y2="48" stroke={accentHex} strokeOpacity="0.7" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="82" y1="63" x2="104" y2="60" stroke={accentHex} strokeOpacity="0.55" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg aria-hidden="true" viewBox="0 0 140 120" className="h-[68px] w-[74px] sm:h-28 sm:w-32 story-float-slow">
          <rect x="34" y="20" width="72" height="80" rx="8" fill={accentHex} fillOpacity="0.14" stroke={accentHex} strokeWidth="1.7" />
          <line x1="48" y1="40" x2="92" y2="40" stroke={accentHex} strokeWidth="2" strokeLinecap="round" />
          <line x1="48" y1="54" x2="86" y2="54" stroke={accentHex} strokeOpacity="0.65" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="48" y1="68" x2="80" y2="68" stroke={accentHex} strokeOpacity="0.5" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M62 82 L70 90 L78 82" fill="none" stroke="#34D399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
};

export const CyberSchematicVisual: React.FC<CyberSchematicVisualProps> = ({
  variant,
  subjectSlug = '',
  compact = false,
  backdropOnly = false,
  className = '',
  dashboardHighlights,
  examprepHighlights,
  subjectHighlights,
}) => {
  const uid = useId().replace(/:/g, '');
  const gridId = `story-grid-${uid}`;
  const glowId = `story-glow-${uid}`;
  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  const subjectMeta = useMemo(() => getSubjectVisualMeta(subjectSlug), [subjectSlug]);

  const slides = useMemo<VisualSlide[]>(() => {
    if (variant === 'dashboard') {
      const hi = dashboardHighlights?.isHi ?? true;
      const liveJobs = dashboardHighlights?.liveJobsCount ?? 0;
      const admitRes = dashboardHighlights?.admitResultCount ?? 0;
      const todayCa = dashboardHighlights?.todayCaCount ?? 0;
      const subjectsCnt = dashboardHighlights?.subjectsCount ?? 9;
      const mocksCnt = dashboardHighlights?.mocksCount ?? 0;

      return [
        {
          id: 'jobs',
          kicker: hi ? 'सरकारी · प्राइवेट · टेक्निकल भर्तियाँ' : 'Verified Recruitment Desk',
          title:
            dashboardHighlights?.latestJobTitle ||
            (hi ? 'ताज़ा सरकारी व टेक्निकल भर्तियाँ लाइव' : 'Latest Govt, Tech & Private Openings'),
          subtitle: hi
            ? 'आधिकारिक नोटिफिकेशन, सिलेबस और डायरेक्ट अप्लाई लिंक एक जगह।'
            : 'Official notifications, structured dates, syllabus & direct apply links.',
          statValue: `${liveJobs || '25'}+`,
          statLabel: hi ? 'सक्रिय भर्तियाँ' : 'Live Openings',
          accentHex: '#01E8FC',
          gradientFrom: '#020B1D',
          gradientTo: '#023557',
          scene: 'jobs',
        },
        {
          id: 'admit-results',
          kicker: hi ? 'एडमिट कार्ड व परीक्षा परिणाम' : 'Admit Cards & Exam Results',
          title:
            dashboardHighlights?.latestNoticeTitle ||
            (hi ? 'RRB, SSC, UPSC एडमिट कार्ड व रिज़ल्ट अपडेट' : 'Instant Admit Card, Answer Key & Result Alerts'),
          subtitle: hi
            ? 'हॉल टिकट, आंसर की और कटऑफ़ लिंक सीधे ऑफिशियल वेबसाइट से।'
            : 'Direct hall ticket downloads, answer keys, and verified merit lists.',
          statValue: `${admitRes || '20'}+`,
          statLabel: hi ? 'नोटिस व रिज़ल्ट' : 'Active Notices',
          accentHex: '#34D399',
          gradientFrom: '#031722',
          gradientTo: '#064E3B',
          scene: 'admit',
        },
        {
          id: 'yojana',
          kicker: hi ? 'सरकारी योजनाएँ व स्कॉलरशिप' : 'Govt Schemes & Scholarships',
          title:
            dashboardHighlights?.yojanaTitle ||
            (hi ? 'छात्रवृत्ति व जन-कल्याणकारी योजना अपडेट्स' : 'Central & State Welfare Schemes & Scholarships'),
          subtitle: hi
            ? 'पात्रता, ज़रूरी डॉक्यूमेंट्स और ऑनलाइन आवेदन प्रक्रिया सरल भाषा में।'
            : 'Eligibility criteria, required documents, and official registration portals.',
          statValue: '100%',
          statLabel: hi ? 'निःशुल्क पोर्टल' : 'Free Verified Hub',
          accentHex: '#FBBF24',
          gradientFrom: '#0C1226',
          gradientTo: '#451A03',
          scene: 'yojana',
        },
        {
          id: 'current-affairs',
          kicker: hi ? 'दैनिक समसामयिकी व रिवीज़न' : 'Daily Current Affairs Stream',
          title:
            dashboardHighlights?.latestCaTitle ||
            (hi ? 'आज के चुनिंदा द्विभाषी करंट अफेयर्स व क्विज़' : "Today's Bilingual Briefs, Roll-Ups & Quizzes"),
          subtitle: hi
            ? 'दैनिक, साप्ताहिक और मासिक संकलन + परीक्षा-उपयोगी वन-लाइनर्स।'
            : 'Daily news briefs, weekly-to-2-year compilations & exam-grade MCQs.',
          statValue: `${todayCa || '10'}+`,
          statLabel: hi ? 'आज के CA' : "Today's Briefs",
          accentHex: '#2DD4BF',
          gradientFrom: '#041624',
          gradientTo: '#115E59',
          scene: 'ca',
        },
        {
          id: 'examprep',
          kicker: hi ? 'Exam Prep · NCERT व PYQ CBT मॉक' : 'Exam Prep · NCERT & PYQ CBT',
          title: hi
            ? 'असली परीक्षा हॉल पैटर्न पर फुल-लेंथ PYQ मॉक टेस्ट'
            : 'Authentic Previous-Year Question CBT Mock Simulator',
          subtitle: hi
            ? 'प्रत्येक प्रश्न पर असली परीक्षा तारीख, शिफ़्ट व वेरिफ़ाइड सोर्स लिंक।'
            : 'Every PYQ linked with authentic exam date, shift & verified source URL.',
          statValue: mocksCnt > 0 ? `${mocksCnt}+` : `${subjectsCnt}+`,
          statLabel: mocksCnt > 0 ? (hi ? 'PYQ मॉक टेस्ट' : 'PYQ Mocks') : hi ? 'मुख्य विषय' : 'Core Subjects',
          accentHex: '#38BDF8',
          gradientFrom: '#051026',
          gradientTo: '#1E3A8A',
          scene: 'cbt',
        },
      ];
    }

    if (variant === 'examprep') {
      const hi = examprepHighlights?.isHi ?? true;
      const subjCount = examprepHighlights?.subjectsCount ?? 9;
      const featured = (examprepHighlights?.featuredSubjects || ['Physics', 'Chemistry', 'Biology', 'Polity']).slice(0, 4).join(' · ');

      return [
        {
          id: 'ncert-chapters',
          kicker: hi ? 'अध्याय-वार NCERT स्टडी स्टूडियो' : 'NCERT Chapter-Wise Studio',
          title: hi ? 'कॉन्सेप्ट नोट्स, डायग्राम और Q-A वन-लाइनर्स' : 'Structured Textbook Notes, Diagrams & One-Liners',
          subtitle: featured,
          statValue: `${subjCount}+`,
          statLabel: hi ? 'तैयारी विषय' : 'Subjects Ready',
          accentHex: '#01E8FC',
          gradientFrom: '#030D22',
          gradientTo: '#004B6B',
          scene: 'ncert',
        },
        {
          id: 'pyq-cbt',
          kicker: hi ? 'TCS iON पैटर्न CBT सिम्युलेटर' : 'Exam-Hall CBT Simulator',
          title: hi ? 'फुल-लेंथ व सेक्शनल PYQ मॉक टेस्ट' : 'Full-Length & Chapter-Wise PYQ Mock Tests',
          subtitle: hi
            ? 'असली परीक्षा शिफ़्ट, सोर्स लिंक, टाइमर व तुरंत स्कोर एनालिसिस।'
            : 'Authentic shift tags, verified source links, live timer & instant analysis.',
          statValue: 'PYQ',
          statLabel: hi ? 'सोर्स वेरिफ़ाइड' : 'Source Verified',
          accentHex: '#34D399',
          gradientFrom: '#041426',
          gradientTo: '#065F46',
          scene: 'cbt',
        },
        {
          id: 'ca-rollup',
          kicker: hi ? 'करंट अफेयर्स + क्विज़ पैक' : 'Current Affairs & Quizzes',
          title: hi ? 'डेली से 2-ईयर रिवीज़न व इंस्टेंट क्विज़' : 'Daily to 2-Year Roll-Ups & Instant Quizzes',
          subtitle: hi
            ? 'RRB, SSC, BPSC व UPSC परीक्षाओं के लिए सरल द्विभाषी संकलन।'
            : 'Concise bilingual revisions tailored for RRB, SSC, BPSC & UPSC.',
          statValue: '24×7',
          statLabel: hi ? 'ऑफ़लाइन रेडी' : 'Offline Ready',
          accentHex: '#38BDF8',
          gradientFrom: '#051229',
          gradientTo: '#1E3A8A',
          scene: 'ca',
        },
        {
          id: 'class-notes',
          kicker: hi ? 'क्लास नोट्स व A4 रिवीज़न शीट्स' : 'Class Notes & Offline Sheets',
          title: hi ? 'Hindi Only व Bilingual A4 .HTML डाउनलोड' : 'Compact Hindi & Bilingual A4 Study Sheets',
          subtitle: hi
            ? 'बिना इंटरनेट मोबाइल व पीसी पर पढ़ने और प्रिंट करने के लिए तैयार।'
            : 'Download once, revise offline or print clean A4 notes anytime.',
          statValue: 'A4',
          statLabel: hi ? 'प्रिंट रेडी' : 'Print Ready',
          accentHex: '#A78BFA',
          gradientFrom: '#0D1029',
          gradientTo: '#4C1D95',
          scene: 'notes',
        },
      ];
    }

    if (variant === 'subject' && subjectHighlights) {
      const hi = subjectHighlights.isHi ?? true;
      const topChapLine =
        subjectHighlights.topChapters && subjectHighlights.topChapters.length > 0
          ? subjectHighlights.topChapters.slice(0, 3).join(' · ')
          : (hi ? subjectMeta.focusTopicsHi : subjectMeta.focusTopicsEn).join(' · ');

      return [
        {
          id: 'sub-chapters',
          kicker: hi ? subjectMeta.badgeHi : subjectMeta.badgeEn,
          title: hi
            ? `${subjectHighlights.subjectName}: अध्याय-वार विस्तृत नोट्स`
            : `${subjectHighlights.subjectName}: Chapter-Wise Concepts`,
          subtitle: topChapLine,
          statValue: String(subjectHighlights.chaptersCount),
          statLabel: hi ? 'अध्याय' : 'Chapters',
          accentHex: subjectMeta.accentHex,
          gradientFrom: subjectMeta.accentFrom,
          gradientTo: subjectMeta.accentTo,
          scene: 'subject',
        },
        {
          id: 'sub-qa',
          kicker: hi ? 'त्वरित रिवीज़न व महत्वपूर्ण तथ्य' : 'Quick Revision & Key Facts',
          title: hi ? 'RRB शैली Q-A वन-लाइनर्स व इम्पोर्टेन्ट नोट्स' : 'Exam-Grade Q-A One-Liners & Key Highlights',
          subtitle: (hi ? subjectMeta.focusTopicsHi : subjectMeta.focusTopicsEn).slice(0, 2).join(' · '),
          statValue: `${subjectHighlights.oneLinersCount + subjectHighlights.importantCount}`,
          statLabel: hi ? 'रिवीज़न आइटम' : 'Study Items',
          accentHex: subjectMeta.accentHex,
          gradientFrom: subjectMeta.accentFrom,
          gradientTo: subjectMeta.accentTo,
          scene: 'ncert',
        },
        {
          id: 'sub-practice',
          kicker: hi ? 'अभ्यास क्विज़ व CBT मॉक' : 'Interactive Quiz & CBT Mocks',
          title: hi ? 'इंस्टेंट फ़ीडबैक क्विज़ व फुल PYQ टेस्ट' : 'Instant-Feedback MCQs & Timed CBT Mocks',
          subtitle: hi
            ? 'विस्तृत व्याख्या, शॉर्टकट ट्रिक्स और ऑफ़लाइन A4 शीट सहित।'
            : 'Step-by-step explanations, shortcuts & offline A4 downloads.',
          statValue: `${subjectHighlights.quizCount} / ${subjectHighlights.mockCount}`,
          statLabel: hi ? 'MCQs / मॉक' : 'MCQs / Mocks',
          accentHex: subjectMeta.accentHex,
          gradientFrom: subjectMeta.accentFrom,
          gradientTo: subjectMeta.accentTo,
          scene: 'cbt',
        },
      ];
    }

    return [];
  }, [variant, dashboardHighlights, examprepHighlights, subjectHighlights, subjectMeta]);

  useEffect(() => {
    setActiveSlide(0);
  }, [variant, subjectSlug]);

  useEffect(() => {
    if (slides.length <= 1 || paused) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [slides.length, paused]);

  // Compact Subject Card Header OR Subtle Backdrop Layer (Zero Code Syntax!)
  if (variant === 'subject' && (compact || backdropOnly || !subjectHighlights)) {
    return (
      <div
        data-testid={`cyber-visual-subject-${subjectSlug || 'general'}`}
        style={{
          background: `linear-gradient(135deg, ${subjectMeta.accentFrom} 0%, #051A36 56%, ${subjectMeta.accentTo} 100%)`,
        }}
        className={`relative h-full w-full overflow-hidden text-white select-none ${className}`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 260 112"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <defs>
            <pattern id={gridId} width="20" height="20" patternUnits="userSpaceOnUse">
              <circle cx="1.5" cy="1.5" r="0.85" fill={subjectMeta.accentHex} fillOpacity="0.18" />
            </pattern>
          </defs>
          <rect width="260" height="112" fill={`url(#${gridId})`} />
          {renderSubjectMotifSvg(subjectMeta.motif, subjectMeta.accentHex)}
        </svg>

        {compact && (
          <div className="pointer-events-none absolute left-3.5 top-2.5 inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-slate-950/45 px-2 py-0.5 text-[10px] font-semibold text-cyan-100 backdrop-blur-xs">
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: subjectMeta.accentHex }} />
            <span>{subjectMeta.badgeEn}</span>
          </div>
        )}
      </div>
    );
  }

  const current = slides[activeSlide % Math.max(1, slides.length)] || slides[0];
  if (!current) return null;

  const testId =
    variant === 'dashboard'
      ? 'cyber-visual-dashboard'
      : variant === 'examprep'
        ? 'cyber-visual-examprep'
        : `cyber-visual-subject-story-${subjectSlug || 'general'}`;

  return (
    <div
      data-testid={testId}
      data-active-slide={current.id}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      style={{
        background: `linear-gradient(135deg, ${current.gradientFrom} 0%, #051A36 52%, ${current.gradientTo} 100%)`,
      }}
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden p-3.5 sm:p-4 text-slate-100 select-none transition-colors duration-500 ${className}`}
    >
      {/* Subtle Vector Mesh Background */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 220"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
      >
        <defs>
          <pattern id={gridId} width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r="0.9" fill={current.accentHex} fillOpacity="0.2" />
          </pattern>
          <radialGradient id={glowId} cx="80%" cy="30%" r="55%">
            <stop offset="0%" stopColor={current.accentHex} stopOpacity="0.24" />
            <stop offset="100%" stopColor={current.gradientFrom} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="420" height="220" fill={`url(#${gridId})`} />
        <rect width="420" height="220" fill={`url(#${glowId})`} />
        <circle
          cx="346"
          cy="72"
          r="52"
          fill="none"
          stroke={current.accentHex}
          strokeOpacity="0.18"
          strokeWidth="1"
          strokeDasharray="6 6"
          className="story-orbit-slow"
        />
      </svg>

      {/* Top Storyline Progress Bars */}
      <div className="relative z-10 flex items-center gap-1.5">
        {slides.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setActiveSlide(idx)}
            aria-label={`Show highlight ${idx + 1}: ${s.kicker}`}
            className="h-1 flex-1 overflow-hidden rounded-full bg-white/20 cursor-pointer"
          >
            <span
              key={idx === activeSlide ? `${s.id}-active` : s.id}
              className={`block h-full rounded-full ${
                idx < activeSlide
                  ? 'w-full bg-white/80'
                  : idx === activeSlide
                    ? `w-full story-progress-bar ${paused ? 'story-progress-paused' : ''}`
                    : 'w-0'
              }`}
              style={idx === activeSlide ? { backgroundColor: current.accentHex } : undefined}
            />
          </button>
        ))}
      </div>

      {/* Animated Slide Content */}
      <div key={current.id} className="story-slide-enter relative z-10 my-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <span
            className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em]"
            style={{ color: current.accentHex }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: current.accentHex }} />
            <span className="truncate">{current.kicker}</span>
          </span>

          <h3 className="mt-1.5 line-clamp-2 font-display text-sm font-extrabold leading-snug text-white sm:text-base">
            {current.title}
          </h3>

          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-200/90 sm:text-xs">
            {current.subtitle}
          </p>
        </div>

        <div className="flex shrink-0 items-center justify-center">
          {renderSlideVectorArt(current.scene, current.accentHex, subjectMeta.motif)}
        </div>
      </div>

      {/* Bottom Metric & Slide Controls */}
      <div className="relative z-10 flex items-end justify-between gap-2 border-t border-white/10 pt-2.5">
        <div className="flex items-baseline gap-2">
          <span className="font-mono-tabular text-base font-extrabold leading-none text-white sm:text-lg">
            {current.statValue}
          </span>
          <span className="text-[10.5px] font-semibold text-cyan-100/85">
            {current.statLabel}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveSlide(idx)}
                aria-label={`Slide ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === activeSlide ? 'w-4 bg-white' : 'w-1.5 bg-white/35 hover:bg-white/60'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            data-testid="story-prev-btn"
            onClick={() => setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length)}
            aria-label="Previous highlight"
            className="flex h-6 w-6 items-center justify-center rounded-md border border-white/15 bg-white/10 text-white/90 hover:bg-white/20 cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            data-testid="story-next-btn"
            onClick={() => setActiveSlide((prev) => (prev + 1) % slides.length)}
            aria-label="Next highlight"
            className="flex h-6 w-6 items-center justify-center rounded-md border border-white/15 bg-white/10 text-white/90 hover:bg-white/20 cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
