export type CyberMotif =
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'geography'
  | 'polity'
  | 'history'
  | 'economy'
  | 'reasoning'
  | 'mathematics'
  | 'current-affairs'
  | 'general';

export interface SubjectVisualMeta {
  motif: CyberMotif;
  badgeEn: string;
  badgeHi: string;
  disciplineEn: string;
  disciplineHi: string;
  focusTopicsEn: string[];
  focusTopicsHi: string[];
  accentFrom: string;
  accentTo: string;
  accentHex: string;
}

export function getSubjectVisualMeta(subjectSlug: string): SubjectVisualMeta {
  const slug = String(subjectSlug || '').toLowerCase().trim();

  if (slug === 'physics') {
    return {
      motif: 'physics',
      badgeEn: 'Physics · Visual Lab',
      badgeHi: 'भौतिकी · कॉन्सेप्ट लैब',
      disciplineEn: 'NCERT Science & Analytical Studio',
      disciplineHi: 'NCERT विज्ञान एवं कॉन्सेप्ट स्टूडियो',
      focusTopicsEn: ['Laws of Motion & Work', 'Optics, Waves & Light', 'Electricity & Magnetism'],
      focusTopicsHi: ['गति के नियम व ऊर्जा', 'प्रकाशिकी व तरंगें', 'विद्युत एवं चुंबकत्व'],
      accentFrom: '#041226',
      accentTo: '#005F82',
      accentHex: '#01E8FC',
    };
  }

  if (slug === 'chemistry') {
    return {
      motif: 'chemistry',
      badgeEn: 'Chemistry · Formula Desk',
      badgeHi: 'रसायन · सूत्र डेस्क',
      disciplineEn: 'Molecular & Formula Studio',
      disciplineHi: 'रासायनिक सूत्र एवं अभिक्रिया डेस्क',
      focusTopicsEn: ['Periodic Table & Atoms', 'Acids, Bases & Salts', 'Metals & Organic Compounds'],
      focusTopicsHi: ['आवर्त सारणी व परमाणु', 'अम्ल, क्षार एवं लवण', 'धातु व कार्बनिक यौगिक'],
      accentFrom: '#051428',
      accentTo: '#0B4F6C',
      accentHex: '#38BDF8',
    };
  }

  if (slug === 'biology') {
    return {
      motif: 'biology',
      badgeEn: 'Biology · Life Core',
      badgeHi: 'जीवविज्ञान · जीवन विज्ञान',
      disciplineEn: 'Life Sciences & Anatomy Core',
      disciplineHi: 'जीवविज्ञान एवं शारीरिक रचना डेस्क',
      focusTopicsEn: ['Cell Structure & Genetics', 'Human Physiology Systems', 'Plant Kingdom & Nutrition'],
      focusTopicsHi: ['कोशिका व आनुवंशिकी', 'मानव शरीर तंत्र', 'पादप जगत एवं पोषण'],
      accentFrom: '#041822',
      accentTo: '#065F46',
      accentHex: '#34D399',
    };
  }

  if (slug === 'geography' || slug === 'environment') {
    return {
      motif: 'geography',
      badgeEn: 'Geography · Atlas View',
      badgeHi: 'भूगोल · मानचित्र व्यू',
      disciplineEn: 'Spatial & Atlas Coordinate Studio',
      disciplineHi: 'भूगोल, मानचित्र एवं पर्यावरण डेस्क',
      focusTopicsEn: ['Indian Rivers & Mountains', 'Monsoon, Soils & Climate', 'Biosphere & National Parks'],
      focusTopicsHi: ['नदियाँ एवं पर्वत श्रृंखलाएँ', 'मानसून, मिट्टी व जलवायु', 'राष्ट्रीय उद्यान व पर्यावरण'],
      accentFrom: '#061529',
      accentTo: '#0E4E6E',
      accentHex: '#22D3EE',
    };
  }

  if (slug === 'polity') {
    return {
      motif: 'polity',
      badgeEn: 'Polity · Constitution',
      badgeHi: 'राजव्यवस्था · संविधान',
      disciplineEn: 'Constitutional & Governance Desk',
      disciplineHi: 'संविधान, अनुच्छेद एवं राजव्यवस्था',
      focusTopicsEn: ['Fundamental Rights & DPSP', 'Parliament & Judiciary', 'Constitutional Amendments'],
      focusTopicsHi: ['मौलिक अधिकार व नीति तत्व', 'संसद एवं न्यायपालिका', 'संविधान संशोधन व अनुच्छेद'],
      accentFrom: '#0C142B',
      accentTo: '#1E3A8A',
      accentHex: '#60A5FA',
    };
  }

  if (slug === 'history' || slug === 'art-culture' || slug === 'static-gk' || slug === 'bihar-gk') {
    return {
      motif: 'history',
      badgeEn: 'History · Timeline',
      badgeHi: 'इतिहास · कालक्रम',
      disciplineEn: 'Chronological & Heritage Archive',
      disciplineHi: 'इतिहास, संस्कृति एवं स्टैटिक संग्रह',
      focusTopicsEn: ['Indus Valley to Mauryan Era', 'Medieval & Bhakti Heritage', '1857 to Freedom Movement'],
      focusTopicsHi: ['सिंधु घाटी से मौर्य काल', 'मध्यकालीन व सांस्कृतिक विरासत', '1857 से स्वतंत्रता संग्राम'],
      accentFrom: '#12132A',
      accentTo: '#312E81',
      accentHex: '#818CF8',
    };
  }

  if (slug === 'economy' || slug === 'economics') {
    return {
      motif: 'economy',
      badgeEn: 'Economy · Fiscal Desk',
      badgeHi: 'अर्थव्यवस्था · बजट डेस्क',
      disciplineEn: 'Macroeconomic & Fiscal Studio',
      disciplineHi: 'अर्थव्यवस्था, बजट एवं बैंकिंग डेस्क',
      focusTopicsEn: ['RBI Monetary Policy & Inflation', 'Union Budget & Fiscal Deficit', 'Five-Year Plans & Schemes'],
      focusTopicsHi: ['RBI मौद्रिक नीति व मुद्रास्फीति', 'केंद्रीय बजट व राजकोषीय घाटा', 'पंचवर्षीय व सरकारी योजनाएँ'],
      accentFrom: '#061826',
      accentTo: '#0F766E',
      accentHex: '#2DD4BF',
    };
  }

  if (slug === 'reasoning') {
    return {
      motif: 'reasoning',
      badgeEn: 'Reasoning · Logic Studio',
      badgeHi: 'तर्कशक्ति · लॉजिक स्टूडियो',
      disciplineEn: 'Analytical & Visual Logic Desk',
      disciplineHi: 'तर्कशक्ति एवं वेन-आरेख डेस्क',
      focusTopicsEn: ['Series, Coding & Analogy', 'Syllogism & Venn Diagrams', 'Seating & Non-Verbal Figures'],
      focusTopicsHi: ['श्रृंखला, कोडिंग व सादृश्यता', 'न्याय निगमन व वेन आरेख', 'बैठक व्यवस्था व आकृति प्रश्न'],
      accentFrom: '#0A1228',
      accentTo: '#4338CA',
      accentHex: '#A78BFA',
    };
  }

  if (slug === 'mathematics' || slug === 'maths' || slug === 'quantitative-aptitude') {
    return {
      motif: 'mathematics',
      badgeEn: 'Maths · Quant Desk',
      badgeHi: 'गणित · फॉर्मूला डेस्क',
      disciplineEn: 'Quantitative & Formula Studio',
      disciplineHi: 'गणित एवं फॉर्मूला स्टूडियो',
      focusTopicsEn: ['Number System & Percentage', 'Algebra, Ratio & Time-Work', 'Geometry & Trigonometry'],
      focusTopicsHi: ['संख्या पद्धति व प्रतिशत', 'बीजगणित, अनुपात व समय-कार्य', 'ज्यामिति एवं त्रिकोणमिति'],
      accentFrom: '#07162E',
      accentTo: '#0369A1',
      accentHex: '#38BDF8',
    };
  }

  if (slug === 'current-affairs') {
    return {
      motif: 'current-affairs',
      badgeEn: 'Current Affairs · Live',
      badgeHi: 'समसामयिकी · दैनिक अपडेट',
      disciplineEn: 'Daily National & Policy Stream',
      disciplineHi: 'दैनिक राष्ट्रीय एवं समसामयिकी स्ट्रीम',
      focusTopicsEn: ['Daily Bilingual Briefs', 'Weekly to 2-Year Roll-Ups', 'Exam-Ready PYQ Quizzes'],
      focusTopicsHi: ['दैनिक द्विभाषी समाचार', 'साप्ताहिक से 2-वर्ष संकलन', 'परीक्षा उपयोगी क्विज़ व मॉक'],
      accentFrom: '#04142B',
      accentTo: '#006B8F',
      accentHex: '#01E8FC',
    };
  }

  return {
    motif: 'general',
    badgeEn: 'Exam Prep Studio',
    badgeHi: 'परीक्षा तैयारी स्टूडियो',
    disciplineEn: 'Competitive Exam Mastery Desk',
    disciplineHi: 'प्रतियोगी परीक्षा तैयारी डेस्क',
    focusTopicsEn: ['Structured Chapter Notes', 'Authentic PYQ Practice', 'Offline A4 Revision Sheets'],
    focusTopicsHi: ['अध्याय-वार विस्तृत नोट्स', 'प्रामाणिक PYQ अभ्यास', 'ऑफ़लाइन A4 रिवीज़न शीट्स'],
    accentFrom: '#05152C',
    accentTo: '#007DA8',
    accentHex: '#01E8FC',
  };
}
