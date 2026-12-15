// shared/ncertChapters.ts
// Standard NCERT Chapter Catalog for all 7 Core Exam Prep Subjects (Physics, Chemistry, Biology, Geography, Polity, History, Economy)
// Fully editable & extensible by the Owner and connected AI models via MCP tools.

import type { SubjectChapter, SubjectStudyItem } from './types';

export const CORE_NCERT_SUBJECT_SLUGS = new Set<string>([
  'physics',
  'chemistry',
  'biology',
  'geography',
  'polity',
  'history',
  'economy',
]);

export function isNcertCoreSubject(subjectSlug: string): boolean {
  return CORE_NCERT_SUBJECT_SLUGS.has(String(subjectSlug || '').trim().toLowerCase());
}

export const NCERT_SUBJECT_DEFAULT_COVERS: Record<string, string> = {
  physics: '/assets/ncert/physics.jpg',
  chemistry: '/assets/ncert/chemistry.jpg',
  biology: '/assets/ncert/biology.jpg',
  geography: '/assets/ncert/geography.jpg',
  polity: '/assets/ncert/polity.jpg',
  history: '/assets/ncert/history.jpg',
  economy: '/assets/ncert/economy.jpg',
  reasoning: '/assets/ncert/reasoning.jpg',
};

export function getSubjectDefaultCoverUrl(subjectSlug: string): string {
  return NCERT_SUBJECT_DEFAULT_COVERS[String(subjectSlug || '').toLowerCase()] || '';
}

export interface NcertChapterSeedSpec {
  subjectSlug: string;
  slug: string;
  order: number;
  titleEn: string;
  titleHi: string;
  descriptionEn: string;
  descriptionHi: string;
  coverImageUrl: string;
  defaultTopics: Array<{ slug: string; titleEn: string; titleHi: string }>;
}

export const NCERT_CORE_CHAPTER_SEEDS: NcertChapterSeedSpec[] = [
  // ==================== PHYSICS ====================
  {
    subjectSlug: 'physics',
    slug: 'units-measurements-and-motion',
    order: 1,
    titleEn: 'Units, Measurements & Laws of Motion',
    titleHi: 'Units, Measurements और गति के नियम (Laws of Motion)',
    descriptionEn: 'SI units, dimensional analysis, Newton laws, momentum, and friction for RRB & SSC.',
    descriptionHi: 'SI Units, विमीय विश्लेषण, Newton के गति के नियम, संवेग और घर्षण — NCERT आधारित।',
    coverImageUrl: '/assets/ncert/physics.jpg',
    defaultTopics: [
      { slug: 'si-units-dimensions', titleEn: 'SI Units & Measuring Instruments', titleHi: 'SI Units और मापन यंत्र' },
      { slug: 'newtons-laws-motion', titleEn: "Newton's Laws of Motion & Inertia", titleHi: 'Newton के गति के नियम और जड़त्व' },
    ],
  },
  {
    subjectSlug: 'physics',
    slug: 'work-energy-power-gravitation',
    order: 2,
    titleEn: 'Work, Energy, Power & Gravitation',
    titleHi: 'Work, Energy, Power और गुरुत्वाकर्षण (Gravitation)',
    descriptionEn: 'Kinetic & potential energy, conservation law, escape velocity, and Kepler laws.',
    descriptionHi: 'गतिज व स्थितिज ऊर्जा, ऊर्जा संरक्षण, Escape Velocity और Kepler के नियम।',
    coverImageUrl: '/assets/ncert/physics.jpg',
    defaultTopics: [
      { slug: 'work-energy-conservation', titleEn: 'Work, Kinetic & Potential Energy', titleHi: 'कार्य, गतिज व स्थितिज ऊर्जा' },
      { slug: 'gravitation-satellites', titleEn: 'Gravitation, g-Variation & Satellites', titleHi: 'गुरुत्वाकर्षण, g का परिवर्तन और उपग्रह' },
    ],
  },
  {
    subjectSlug: 'physics',
    slug: 'light-optics-human-eye',
    order: 3,
    titleEn: 'Light: Reflection, Refraction & Human Eye',
    titleHi: 'प्रकाश (Optics): परावर्तन, अपवर्तन और मानव नेत्र',
    descriptionEn: 'Mirrors, lenses, mirror/lens formula, dispersion, TIR, myopia & hypermetropia.',
    descriptionHi: 'दर्पण, लेंस सूत्र, पूर्ण आंतरिक परावर्तन (TIR), वर्ण विक्षेपण व दृष्टि दोष।',
    coverImageUrl: '/assets/ncert/physics.jpg',
    defaultTopics: [
      { slug: 'mirrors-lenses-formula', titleEn: 'Spherical Mirrors & Lens Formula', titleHi: 'गोलीय दर्पण और Lens Formula' },
      { slug: 'human-eye-defects', titleEn: 'Human Eye & Vision Defects', titleHi: 'मानव नेत्र और दृष्टि दोष' },
    ],
  },
  {
    subjectSlug: 'physics',
    slug: 'electricity-and-magnetism',
    order: 4,
    titleEn: 'Electricity, Circuits & Electromagnetism',
    titleHi: 'विद्युत (Electricity), परिपथ और चुंबकत्व (Magnetism)',
    descriptionEn: "Ohm's law, series/parallel resistance, Joule heating, Fleming rules, and transformers.",
    descriptionHi: "Ohm's Law, श्रेणी-समांतर प्रतिरोध, Joule ऊष्मन, Fleming के नियम और Transformer।",
    coverImageUrl: '/assets/ncert/physics.jpg',
    defaultTopics: [
      { slug: 'ohms-law-circuits', titleEn: "Ohm's Law & Resistance Circuits", titleHi: "Ohm's Law और प्रतिरोध परिपथ" },
      { slug: 'magnetic-effects-emi', titleEn: 'Electromagnetic Induction & Motors', titleHi: 'विद्युत चुंबकीय प्रेरण और Motor' },
    ],
  },
  {
    subjectSlug: 'physics',
    slug: 'sound-waves-and-heat',
    order: 5,
    titleEn: 'Sound Waves, Heat & Thermodynamics',
    titleHi: 'ध्वनि तरंगें (Sound Waves), ऊष्मा और Thermodynamics',
    descriptionEn: 'Longitudinal waves, SONAR, Doppler effect, heat transfer, and latent heat.',
    descriptionHi: 'अनुदैर्ध्य तरंगें, SONAR, Doppler Effect, ऊष्मा संचरण और गुप्त ऊष्मा।',
    coverImageUrl: '/assets/ncert/physics.jpg',
    defaultTopics: [
      { slug: 'sound-sonar-echo', titleEn: 'Sound Speed, Echo & SONAR', titleHi: 'ध्वनि की चाल, प्रतिध्वनि और SONAR' },
      { slug: 'heat-thermodynamics', titleEn: 'Heat Transfer & Temperature Scales', titleHi: 'ऊष्मा संचरण और तापमान पैमाने' },
    ],
  },

  // ==================== CHEMISTRY ====================
  {
    subjectSlug: 'chemistry',
    slug: 'matter-atomic-structure',
    order: 1,
    titleEn: 'Matter, Atoms & Molecular Structure',
    titleHi: 'पदार्थ, परमाणु संरचना (Atomic Structure) और अणु',
    descriptionEn: 'States of matter, Dalton/Rutherford/Bohr models, isotopes, isobars, and mole concept.',
    descriptionHi: 'पदार्थ की अवस्थाएँ, Dalton/Bohr मॉडल, समस्थानिक (Isotopes), समभारिक और Mole Concept।',
    coverImageUrl: '/assets/ncert/chemistry.jpg',
    defaultTopics: [
      { slug: 'atomic-models-particles', titleEn: 'Subatomic Particles & Atomic Models', titleHi: 'इलेक्ट्रॉन-प्रोटॉन-न्यूट्रॉन और परमाणु मॉडल' },
      { slug: 'isotopes-mole-concept', titleEn: 'Isotopes, Isobars & Mole Concept', titleHi: 'Isotopes, Isobars और Mole Concept' },
    ],
  },
  {
    subjectSlug: 'chemistry',
    slug: 'periodic-table-classification',
    order: 2,
    titleEn: 'Periodic Classification of Elements',
    titleHi: 'तत्वों का आवर्त वर्गीकरण (Periodic Table)',
    descriptionEn: "Mendeleev & Modern Periodic Table, groups, periods, electronegativity, and valency.",
    descriptionHi: 'Mendeleev व Modern Periodic Table, समूह-आवर्त, संयोजकता और आवर्ती गुण।',
    coverImageUrl: '/assets/ncert/chemistry.jpg',
    defaultTopics: [
      { slug: 'modern-periodic-trends', titleEn: 'Modern Periodic Table Trends', titleHi: 'आधुनिक आवर्त सारणी के रुझान' },
    ],
  },
  {
    subjectSlug: 'chemistry',
    slug: 'acids-bases-and-salts',
    order: 3,
    titleEn: 'Acids, Bases, pH Scale & Everyday Salts',
    titleHi: 'अम्ल, क्षार, pH Scale और प्रमुख लवण (Salts)',
    descriptionEn: 'pH values, indicators, baking soda, washing soda, bleaching powder, and Plaster of Paris.',
    descriptionHi: 'pH मान, सूचक, Baking Soda, Washing Soda, Bleaching Powder और Plaster of Paris।',
    coverImageUrl: '/assets/ncert/chemistry.jpg',
    defaultTopics: [
      { slug: 'ph-scale-indicators', titleEn: 'pH Scale & Natural Indicators', titleHi: 'pH Scale और प्राकृतिक सूचक' },
      { slug: 'commercial-salts-formulas', titleEn: 'Important Salts & Chemical Formulas', titleHi: 'प्रमुख लवण और रासायनिक सूत्र' },
    ],
  },
  {
    subjectSlug: 'chemistry',
    slug: 'metals-non-metals-alloys',
    order: 4,
    titleEn: 'Metals, Non-Metals, Ores & Alloys',
    titleHi: 'धातु, अधातु, अयस्क (Ores) और मिश्रधातु (Alloys)',
    descriptionEn: 'Reactivity series, metallurgy, corrosion, brass/bronze/stainless steel alloys.',
    descriptionHi: 'सक्रियता श्रेणी, धातुकर्म, संक्षारण और प्रमुख Alloys (पीतल, कांसा, Steel)।',
    coverImageUrl: '/assets/ncert/chemistry.jpg',
    defaultTopics: [
      { slug: 'ores-metallurgy-alloys', titleEn: 'Important Ores & Alloys Composition', titleHi: 'प्रमुख अयस्क और मिश्रधातुओं का संगठन' },
    ],
  },
  {
    subjectSlug: 'chemistry',
    slug: 'carbon-and-its-compounds',
    order: 5,
    titleEn: 'Carbon Compounds, Polymers & Everyday Chemistry',
    titleHi: 'कार्बन यौगिक (Organic Chemistry), Polymers व दैनिक रसायन',
    descriptionEn: 'Allotropes of carbon, hydrocarbons, functional groups, soaps, detergents, and fuels.',
    descriptionHi: 'कार्बन के अपरूप, Hydrocarbons, Functional Groups, साबुन, ईंधन और Polymers।',
    coverImageUrl: '/assets/ncert/chemistry.jpg',
    defaultTopics: [
      { slug: 'carbon-allotropes-hydrocarbons', titleEn: 'Allotropes & Hydrocarbons', titleHi: 'कार्बन के अपरूप और Hydrocarbons' },
    ],
  },

  // ==================== BIOLOGY ====================
  {
    subjectSlug: 'biology',
    slug: 'cell-the-unit-of-life',
    order: 1,
    titleEn: 'Cell: Structure, Organelles & Division',
    titleHi: 'कोशिका (Cell): संरचना, कोशिकांग और विभाजन',
    descriptionEn: 'Prokaryotic vs Eukaryotic cells, mitochondria, ribosome, lysosome, mitosis & meiosis.',
    descriptionHi: 'Prokaryotic व Eukaryotic कोशिका, Mitochondria, Ribosome, Lysosome, Mitosis व Meiosis।',
    coverImageUrl: '/assets/ncert/biology.jpg',
    defaultTopics: [
      { slug: 'cell-organelles-functions', titleEn: 'Cell Organelles & Nicknames', titleHi: 'प्रमुख कोशिकांग और उनके उपनाम' },
      { slug: 'mitosis-meiosis', titleEn: 'Cell Division: Mitosis & Meiosis', titleHi: 'कोशिका विभाजन: समसूत्री व अर्धसूत्री' },
    ],
  },
  {
    subjectSlug: 'biology',
    slug: 'nervous-system-and-control',
    order: 2,
    titleEn: 'Nervous System & Control-Coordination',
    titleHi: 'तंत्रिका तंत्र (Nervous System) और नियंत्रण-समन्वय',
    descriptionEn: 'Human Brain (Forebrain, Midbrain, Hindbrain), CNS, PNS, Neurons, Reflex Action & Hormones.',
    descriptionHi: 'Human Brain (अग्र, मध्य व पश्च मस्तिष्क), CNS, PNS, Neuron, प्रतिवर्ती क्रिया और हार्मोन।',
    coverImageUrl: '/assets/ncert/biology.jpg',
    defaultTopics: [
      { slug: 'human-brain-structure', titleEn: 'Human Brain (Cerebrum, Cerebellum, Medulla)', titleHi: 'मानव मस्तिष्क (Human Brain): संरचना व कार्य' },
      { slug: 'cns-spinal-cord-neurons', titleEn: 'Central Nervous System (CNS) & Neurons', titleHi: 'Central Nervous System (CNS) और Neuron' },
      { slug: 'pns-reflex-arc', titleEn: 'Peripheral Nervous System (PNS) & Reflex Action', titleHi: 'Peripheral Nervous System (PNS) और Reflex Action' },
    ],
  },
  {
    subjectSlug: 'biology',
    slug: 'human-digestive-circulatory-systems',
    order: 3,
    titleEn: 'Human Body Systems (Digestion, Blood & Heart)',
    titleHi: 'मानव शरीर तंत्र (पाचन, रक्त समूह और हृदय)',
    descriptionEn: 'Enzymes, RBC/WBC/Platelets, ABO blood groups, heart chambers, and nephron excretion.',
    descriptionHi: 'पाचक Enzymes, RBC/WBC/Platelets, Blood Groups, हृदय की संरचना और Nephron।',
    coverImageUrl: '/assets/ncert/biology.jpg',
    defaultTopics: [
      { slug: 'blood-heart-circulation', titleEn: 'Blood Groups, RBC/WBC & Heart', titleHi: 'रक्त समूह, RBC/WBC और हृदय परिसंचरण' },
      { slug: 'digestive-enzymes-organs', titleEn: 'Digestive System & Key Enzymes', titleHi: 'पाचन तंत्र और प्रमुख Enzymes' },
    ],
  },
  {
    subjectSlug: 'biology',
    slug: 'nutrition-vitamins-and-diseases',
    order: 4,
    titleEn: 'Nutrition, Vitamins & Human Diseases',
    titleHi: 'पोषण, Vitamins और मानव रोग (Human Diseases)',
    descriptionEn: 'Fat/water-soluble vitamins, deficiency diseases, viral/bacterial/protozoan diseases & vaccines.',
    descriptionHi: 'Vitamins के रासायनिक नाम व कमी से होने वाले रोग, जीवाणु-विषाणु-प्रोटोज़ोआ रोग व टीके।',
    coverImageUrl: '/assets/ncert/biology.jpg',
    defaultTopics: [
      { slug: 'vitamins-deficiency-table', titleEn: 'Vitamins Chemical Names & Deficiencies', titleHi: 'Vitamins के वैज्ञानिक नाम व कमी के रोग' },
      { slug: 'human-pathogens-diseases', titleEn: 'Bacterial, Viral & Protozoan Diseases', titleHi: 'जीवाणु, विषाणु व प्रोटोज़ोआ से होने वाले रोग' },
    ],
  },
  {
    subjectSlug: 'biology',
    slug: 'plant-kingdom-photosynthesis-genetics',
    order: 5,
    titleEn: 'Plant Kingdom, Photosynthesis & Genetics',
    titleHi: 'पादप जगत, प्रकाश संश्लेषण (Photosynthesis) और आनुवंशिकी (Genetics)',
    descriptionEn: 'Xylem/Phloem, chlorophyll, plant hormones, DNA/RNA, and Mendel laws of inheritance.',
    descriptionHi: 'Xylem व Phloem, प्रकाश संश्लेषण, पादप हार्मोन, DNA/RNA और Mendel के नियम।',
    coverImageUrl: '/assets/ncert/biology.jpg',
    defaultTopics: [
      { slug: 'xylem-phloem-photosynthesis', titleEn: 'Photosynthesis & Plant Tissues', titleHi: 'प्रकाश संश्लेषण और Xylem-Phloem' },
      { slug: 'dna-rna-mendel-genetics', titleEn: 'DNA, RNA & Mendel Laws', titleHi: 'DNA, RNA और Mendel के आनुवंशिकता नियम' },
    ],
  },

  // ==================== GEOGRAPHY ====================
  {
    subjectSlug: 'geography',
    slug: 'india-physiography-himalayas',
    order: 1,
    titleEn: 'India: Location, Himalayas & Mountain Passes',
    titleHi: 'भारत का भौतिक स्वरूप, हिमालय और प्रमुख दर्रे (Passes)',
    descriptionEn: 'Latitudes/longitudes, Tropic of Cancer, Himalayan ranges, Western/Eastern Ghats & passes.',
    descriptionHi: 'भारत की स्थिति, कर्क रेखा, हिमालय श्रेणियाँ, पश्चिमी-पूर्वी घाट और प्रमुख दर्रे।',
    coverImageUrl: '/assets/ncert/geography.jpg',
    defaultTopics: [
      { slug: 'himalayan-ranges-passes', titleEn: 'Himalayan Ranges & Important Passes', titleHi: 'हिमालय की श्रेणियाँ और प्रमुख दर्रे' },
    ],
  },
  {
    subjectSlug: 'geography',
    slug: 'indian-drainage-river-systems',
    order: 2,
    titleEn: 'Indian Drainage: Himalayan & Peninsular Rivers',
    titleHi: 'भारत का अपवाह तंत्र (River Systems) और परियोजनाएँ',
    descriptionEn: 'Indus, Ganga, Brahmaputra, Narmada, Godavari, Krishna, dams, and major lakes.',
    descriptionHi: 'सिंधु, गंगा, ब्रह्मपुत्र, प्रायद्वीपीय नदियाँ, प्रमुख बाँध और झीलें।',
    coverImageUrl: '/assets/ncert/geography.jpg',
    defaultTopics: [
      { slug: 'ganga-indus-brahmaputra', titleEn: 'Himalayan River Systems', titleHi: 'हिमालयी नदी तंत्र (सिंधु, गंगा, ब्रह्मपुत्र)' },
      { slug: 'peninsular-rivers-dams', titleEn: 'Peninsular Rivers & Multipurpose Dams', titleHi: 'प्रायद्वीपीय नदियाँ और प्रमुख बाँध' },
    ],
  },
  {
    subjectSlug: 'geography',
    slug: 'climate-monsoon-soils-forests',
    order: 3,
    titleEn: 'Indian Monsoon, Soils & Natural Vegetation',
    titleHi: 'भारत की जलवायु (Monsoon), मिट्टी (Soils) और वनस्पति',
    descriptionEn: 'Southwest monsoon, El Nino, alluvial/black/red soils, National Parks & Biosphere Reserves.',
    descriptionHi: 'दक्षिण-पश्चिम मानसून, जलोढ़-काली-लाल मिट्टी, National Parks और Biosphere Reserves।',
    coverImageUrl: '/assets/ncert/geography.jpg',
    defaultTopics: [
      { slug: 'soils-national-parks', titleEn: 'Indian Soils & National Parks', titleHi: 'भारत की मिट्टियाँ और National Parks' },
    ],
  },
  {
    subjectSlug: 'geography',
    slug: 'solar-system-atmosphere-world',
    order: 4,
    titleEn: 'Solar System, Atmosphere & World Geography',
    titleHi: 'सौरमंडल (Solar System), वायुमंडल और विश्व भूगोल',
    descriptionEn: 'Planets, interior of Earth, layers of atmosphere, ocean currents, straits & grasslands.',
    descriptionHi: 'ग्रह, पृथ्वी की आंतरिक संरचना, वायुमंडल की परतें, महासागरीय धाराएँ और जलसंधियाँ।',
    coverImageUrl: '/assets/ncert/geography.jpg',
    defaultTopics: [
      { slug: 'atmosphere-layers-earth', titleEn: 'Atmosphere Layers & Earth Structure', titleHi: 'वायुमंडल की परतें और पृथ्वी की संरचना' },
    ],
  },

  // ==================== POLITY ====================
  {
    subjectSlug: 'polity',
    slug: 'constitutional-making-preamble',
    order: 1,
    titleEn: 'Making of Constitution, Sources & Preamble',
    titleHi: 'संविधान का निर्माण, स्रोत और प्रस्तावना (Preamble)',
    descriptionEn: 'Constituent Assembly, borrowed features, Schedules (1–12), and Preamble keywords.',
    descriptionHi: 'संविधान सभा, विदेशी स्रोत, 12 अनुसूचियाँ (Schedules) और प्रस्तावना के मुख्य शब्द।',
    coverImageUrl: '/assets/ncert/polity.jpg',
    defaultTopics: [
      { slug: 'preamble-schedules-sources', titleEn: 'Preamble, 12 Schedules & Borrowed Sources', titleHi: 'प्रस्तावना, 12 अनुसूचियाँ और संविधान के स्रोत' },
    ],
  },
  {
    subjectSlug: 'polity',
    slug: 'fundamental-rights-dpsp-duties',
    order: 2,
    titleEn: 'Fundamental Rights, DPSP & Fundamental Duties',
    titleHi: 'मौलिक अधिकार (Fundamental Rights), DPSP और मौलिक कर्तव्य',
    descriptionEn: 'Articles 12–51A, 5 Writs under Article 32, DPSP principles, and 42nd/86th Amendments.',
    descriptionHi: 'अनुच्छेद 12–51A, Article 32 की 5 Writs, नीति निदेशक तत्व (DPSP) और मौलिक कर्तव्य।',
    coverImageUrl: '/assets/ncert/polity.jpg',
    defaultTopics: [
      { slug: 'articles-12-35-writs', titleEn: 'Fundamental Rights (Art. 12–35) & Writs', titleHi: 'मौलिक अधिकार (अनुच्छेद 12–35) और 5 Writs' },
      { slug: 'dpsp-fundamental-duties', titleEn: 'DPSP (Art. 36–51) & Duties (51A)', titleHi: 'DPSP और मौलिक कर्तव्य (अनुच्छेद 51A)' },
    ],
  },
  {
    subjectSlug: 'polity',
    slug: 'union-executive-parliament-judiciary',
    order: 3,
    titleEn: 'President, Parliament & Supreme Court',
    titleHi: 'राष्ट्रपति, संसद (Parliament) और सर्वोच्च न्यायालय',
    descriptionEn: 'President powers, PM & Council of Ministers, Lok Sabha/Rajya Sabha, Money Bill & Supreme Court.',
    descriptionHi: 'राष्ट्रपति की शक्तियाँ, प्रधानमंत्री, लोकसभा-राज्यसभा, धन विधेयक और Supreme Court।',
    coverImageUrl: '/assets/ncert/polity.jpg',
    defaultTopics: [
      { slug: 'president-parliament-bills', titleEn: 'President & Parliament Structure', titleHi: 'राष्ट्रपति और संसद की कार्यप्रणाली' },
    ],
  },
  {
    subjectSlug: 'polity',
    slug: 'panchayati-raj-constitutional-bodies',
    order: 4,
    titleEn: 'Panchayati Raj, Amendments & Constitutional Bodies',
    titleHi: 'पंचायती राज, संविधान संशोधन (Amendments) व संवैधानिक निकाय',
    descriptionEn: '73rd/74th Amendments, Election Commission, CAG, UPSC, Finance Commission & Emergency.',
    descriptionHi: '73वाँ-74वाँ संशोधन, Election Commission, CAG, UPSC, वित्त आयोग और आपातकाल।',
    coverImageUrl: '/assets/ncert/polity.jpg',
    defaultTopics: [
      { slug: 'ec-cag-upsc-panchayati-raj', titleEn: 'Election Commission, CAG, UPSC & Panchayati Raj', titleHi: 'चुनाव आयोग, CAG, UPSC और पंचायती राज' },
    ],
  },

  // ==================== HISTORY ====================
  {
    subjectSlug: 'history',
    slug: 'indus-valley-vedic-buddhism',
    order: 1,
    titleEn: 'Indus Valley, Vedic Age, Buddhism & Jainism',
    titleHi: 'सिंधु घाटी सभ्यता, वैदिक काल, बौद्ध व जैन धर्म',
    descriptionEn: 'Harappa/Mohenjo-daro, 4 Vedas, Gautama Buddha, Buddhist Councils & Mahavira.',
    descriptionHi: 'हड़प्पा-मोहनजोदड़ो, चार वेद, गौतम बुद्ध, बौद्ध संगीतियाँ और महावीर स्वामी।',
    coverImageUrl: '/assets/ncert/history.jpg',
    defaultTopics: [
      { slug: 'indus-valley-sites', titleEn: 'Indus Valley Civilization & Major Sites', titleHi: 'सिंधु घाटी सभ्यता और प्रमुख स्थल' },
      { slug: 'buddhism-jainism-councils', titleEn: 'Buddhism, Jainism & Councils', titleHi: 'बौद्ध धर्म, जैन धर्म और संगीतियाँ' },
    ],
  },
  {
    subjectSlug: 'history',
    slug: 'maurya-gupta-ancient-empires',
    order: 2,
    titleEn: 'Mauryan Empire, Ashoka & Gupta Golden Age',
    titleHi: 'मौर्य साम्राज्य, अशोक के शिलालेख और गुप्त काल',
    descriptionEn: 'Chandragupta Maurya, Arthashastra, Ashokan Edicts, Samudragupta, Nalanda & Harshavardhana.',
    descriptionHi: 'चंद्रगुप्त मौर्य, अर्थशास्त्र, अशोक के शिलालेख, समुद्रगुप्त, नालंदा और हर्षवर्धन।',
    coverImageUrl: '/assets/ncert/history.jpg',
    defaultTopics: [
      { slug: 'ashoka-edicts-maurya', titleEn: 'Mauryan Administration & Ashokan Edicts', titleHi: 'मौर्य प्रशासन और अशोक के शिलालेख' },
    ],
  },
  {
    subjectSlug: 'history',
    slug: 'delhi-sultanate-mughal-bhakti',
    order: 3,
    titleEn: 'Delhi Sultanate, Mughal Empire & Bhakti-Sufi',
    titleHi: 'दिल्ली सल्तनत, मुग़ल साम्राज्य और भक्ति-सूफ़ी आंदोलन',
    descriptionEn: 'Slave/Khilji/Tughlaq dynasties, Babur to Aurangzeb, Sher Shah Suri, Vijayanagara & Marathas.',
    descriptionHi: 'सल्तनत वंश, मुग़ल शासक, शेरशाह सूरी, विजयनगर, मराठा और भक्ति-सूफ़ी संत।',
    coverImageUrl: '/assets/ncert/history.jpg',
    defaultTopics: [
      { slug: 'sultanate-mughal-battles', titleEn: 'Major Battles & Administration', titleHi: 'प्रमुख युद्ध, सल्तनत व मुग़ल प्रशासन' },
    ],
  },
  {
    subjectSlug: 'history',
    slug: 'modern-india-freedom-struggle',
    order: 4,
    titleEn: 'Revolt of 1857 & Indian Freedom Struggle (1885–1947)',
    titleHi: '1857 की क्रांति और भारतीय स्वतंत्रता संग्राम (1885–1947)',
    descriptionEn: '1857 Revolt, INC sessions, Gandhian movements (Champaran, Non-Cooperation, Dandi, Quit India).',
    descriptionHi: '1857 विद्रोह, कांग्रेस अधिवेशन, गांधी युग (चंपारण, असहयोग, दांडी मार्च, भारत छोड़ो आंदोलन)।',
    coverImageUrl: '/assets/ncert/history.jpg',
    defaultTopics: [
      { slug: 'revolt-1857-gandhian-era', titleEn: '1857 Revolt & Gandhian Mass Movements', titleHi: '1857 क्रांति और गांधीवादी आंदोलन' },
    ],
  },

  // ==================== ECONOMY ====================
  {
    subjectSlug: 'economy',
    slug: 'national-income-gdp-planning',
    order: 1,
    titleEn: 'National Income, GDP & NITI Aayog Planning',
    titleHi: 'राष्ट्रीय आय (GDP/GNP), पंचवर्षीय योजनाएँ व NITI Aayog',
    descriptionEn: 'GDP, GNP, NNP, Per Capita Income, Five-Year Plans, and NITI Aayog structure.',
    descriptionHi: 'GDP, GNP, NNP, प्रति व्यक्ति आय, Five-Year Plans और NITI Aayog की संरचना।',
    coverImageUrl: '/assets/ncert/economy.jpg',
    defaultTopics: [
      { slug: 'gdp-gnp-niti-aayog', titleEn: 'GDP vs GNP & Planning in India', titleHi: 'GDP बनाम GNP और भारत में आर्थिक नियोजन' },
    ],
  },
  {
    subjectSlug: 'economy',
    slug: 'rbi-banking-monetary-policy',
    order: 2,
    titleEn: 'RBI, Monetary Policy & Indian Banking System',
    titleHi: 'RBI, मौद्रिक नीति (Monetary Policy) और भारतीय बैंकिंग',
    descriptionEn: 'Repo Rate, Reverse Repo, CRR, SLR, Inflation (CPI/WPI), NABARD, SEBI & Digital UPI.',
    descriptionHi: 'Repo Rate, CRR, SLR, मुद्रास्फीति (CPI/WPI), NABARD, SEBI और Banking सुधार।',
    coverImageUrl: '/assets/ncert/economy.jpg',
    defaultTopics: [
      { slug: 'rbi-tools-repo-crr-slr', titleEn: 'RBI Monetary Tools: Repo, CRR, SLR', titleHi: 'RBI के उपकरण: Repo Rate, CRR और SLR' },
    ],
  },
  {
    subjectSlug: 'economy',
    slug: 'union-budget-gst-taxation',
    order: 3,
    titleEn: 'Union Budget, Fiscal Policy & GST System',
    titleHi: 'केंद्रीय बजट (Union Budget), राजकोषीय नीति और GST',
    descriptionEn: 'Revenue vs Capital Budget, Fiscal Deficit, Direct/Indirect Taxes & GST Council (Art. 279A).',
    descriptionHi: 'राजस्व व पूँजीगत बजट, राजकोषीय घाटा, प्रत्यक्ष-अप्रत्यक्ष कर और GST Council।',
    coverImageUrl: '/assets/ncert/economy.jpg',
    defaultTopics: [
      { slug: 'budget-deficits-gst', titleEn: 'Fiscal Deficit & GST Structure', titleHi: 'राजकोषीय घाटा और GST संरचना' },
    ],
  },
  {
    subjectSlug: 'economy',
    slug: 'poverty-unemployment-external-sector',
    order: 4,
    titleEn: 'Poverty, Unemployment, BOP & Global Institutions',
    titleHi: 'गरीबी, बेरोज़गारी, भुगतान संतुलन (BOP) व अंतर्राष्ट्रीय संस्थान',
    descriptionEn: 'Tendulkar/Rangarajan committees, types of unemployment, IMF, World Bank, WTO & BRICS.',
    descriptionHi: 'गरीबी समितियाँ, बेरोज़गारी के प्रकार, IMF, World Bank, WTO और विदेशी व्यापार।',
    coverImageUrl: '/assets/ncert/economy.jpg',
    defaultTopics: [
      { slug: 'imf-world-bank-wto', titleEn: 'IMF, World Bank, WTO & Poverty Metrics', titleHi: 'IMF, World Bank, WTO और गरीबी सूचकांक' },
    ],
  },

  // ==================== REASONING ====================
  {
    subjectSlug: 'reasoning',
    slug: 'number-and-alphabet-series',
    order: 1,
    titleEn: 'Number Series, Alphabet Series & Missing Terms',
    titleHi: 'Number Series, Alphabet Series और लुप्त पद (Missing Terms)',
    descriptionEn: 'Difference, prime, square/cube, alternating number series, EJOTY position tricks & letter series.',
    descriptionHi: 'अंतर, अभाज्य, वर्ग-घन, Alternating Series, EJOTY अक्षर क्रम और लुप्त संख्या के RRB/SSC ट्रिक्स।',
    coverImageUrl: '/assets/ncert/reasoning.jpg',
    defaultTopics: [
      { slug: 'number-series-patterns', titleEn: 'Number Series & Difference Patterns', titleHi: 'Number Series और Difference पैटर्न' },
      { slug: 'alphabet-ejoty-position', titleEn: 'Alphabet Series & EJOTY Opposite Pairs', titleHi: 'Alphabet Series और EJOTY विपरीत अक्षर' },
    ],
  },
  {
    subjectSlug: 'reasoning',
    slug: 'coding-decoding-and-analogy',
    order: 2,
    titleEn: 'Coding-Decoding, Analogy & Classification',
    titleHi: 'Coding-Decoding, सादृश्यता (Analogy) और वर्गीकरण',
    descriptionEn: 'Letter shifting, opposite-letter coding, Chinese coding, number/word analogy & odd-one-out.',
    descriptionHi: 'Letter Shifting, विपरीत अक्षर कोडिंग, Chinese Coding, संख्या-शब्द Analogy और Odd-One-Out।',
    coverImageUrl: '/assets/ncert/reasoning.jpg',
    defaultTopics: [
      { slug: 'letter-number-coding', titleEn: 'Letter Shifting & Number Coding', titleHi: 'Letter Shifting और Number Coding' },
      { slug: 'analogy-odd-one-out', titleEn: 'Analogy & Classification (Odd One Out)', titleHi: 'Analogy और वर्गीकरण (Odd One Out)' },
    ],
  },
  {
    subjectSlug: 'reasoning',
    slug: 'blood-relations-and-direction-sense',
    order: 3,
    titleEn: 'Blood Relations & Direction Sense Test',
    titleHi: 'रक्त संबंध (Blood Relations) और दिशा परीक्षण (Direction Sense)',
    descriptionEn: 'Family tree symbols, pointing-to-photograph puzzles, Pythagoras shortest distance & shadow rules.',
    descriptionHi: 'Family Tree चिह्न, तस्वीर वाले प्रश्न, Pythagoras न्यूनतम दूरी और परछाई (Shadow) के नियम।',
    coverImageUrl: '/assets/ncert/reasoning.jpg',
    defaultTopics: [
      { slug: 'family-tree-coded-relations', titleEn: 'Family Tree & Coded Blood Relations', titleHi: 'Family Tree और Coded रक्त संबंध' },
      { slug: 'direction-pythagoras-shadow', titleEn: 'Direction Turns, Pythagoras & Shadow Tricks', titleHi: 'दिशा मोड़, Pythagoras व Shadow ट्रिक्स' },
    ],
  },
  {
    subjectSlug: 'reasoning',
    slug: 'syllogism-and-venn-diagrams',
    order: 4,
    titleEn: 'Syllogism, Venn Diagrams & Statement-Conclusion',
    titleHi: 'न्याय निगमन (Syllogism), Venn Diagram व कथन-निष्कर्ष',
    descriptionEn: 'All/Some/No Venn diagrams, Either-Or rules, Possibility cases, Logical Venn & Statement Assumptions.',
    descriptionHi: 'All/Some/No Venn Diagram, Either-Or शर्तें, संभावना (Possibility) व कथन-पूर्वधारणा।',
    coverImageUrl: '/assets/ncert/reasoning.jpg',
    defaultTopics: [
      { slug: 'syllogism-venn-either-or', titleEn: 'Syllogism Venn Method & Either-Or Rules', titleHi: 'Syllogism Venn विधि और Either-Or नियम' },
      { slug: 'logical-venn-diagrams', titleEn: 'Logical Venn Diagrams (3-Circle Sets)', titleHi: 'Logical Venn Diagrams (3-वृत्त संबंध)' },
    ],
  },
  {
    subjectSlug: 'reasoning',
    slug: 'seating-arrangement-and-puzzles',
    order: 5,
    titleEn: 'Seating Arrangement, Ranking & Order Puzzles',
    titleHi: 'बैठक व्यवस्था (Seating Arrangement), Ranking और Puzzles',
    descriptionEn: 'Linear row, circular inward/outward facing, floor/box puzzles, and total-rank formulas.',
    descriptionHi: 'रेखीय व वृत्ताकार बैठक व्यवस्था, Floor/Box Puzzles और Ranking के सूत्र ($T = L + R - 1$)।',
    coverImageUrl: '/assets/ncert/reasoning.jpg',
    defaultTopics: [
      { slug: 'circular-linear-seating', titleEn: 'Linear & Circular Seating Arrangement', titleHi: 'रेखीय व वृत्ताकार बैठक व्यवस्था' },
      { slug: 'order-ranking-formulas', titleEn: 'Order & Ranking Shortcuts', titleHi: 'Order और Ranking शॉर्टकट सूत्र' },
    ],
  },
  {
    subjectSlug: 'reasoning',
    slug: 'non-verbal-mirror-dice-figures',
    order: 6,
    titleEn: 'Non-Verbal: Mirror/Water Image, Dice & Figure Counting',
    titleHi: 'Non-Verbal: दर्पण/जल प्रतिबिंब, पासा (Dice) व आकृति गणना',
    descriptionEn: 'Standard vs ordinary dice, open cube folding, mirror & water image reflection, triangle/square counting.',
    descriptionHi: 'मानक व साधारण पासा (Dice), खुला घन, Mirror/Water Image और त्रिभुज-वर्ग गिनने की ट्रिक्स।',
    coverImageUrl: '/assets/ncert/reasoning.jpg',
    defaultTopics: [
      { slug: 'mirror-water-image-rules', titleEn: 'Mirror Image & Water Image Rules', titleHi: 'Mirror Image और Water Image के नियम' },
      { slug: 'dice-cube-figure-counting', titleEn: 'Dice Opposite Faces & Triangle Counting', titleHi: 'पासा विपरीत फलक और त्रिभुज गणना' },
    ],
  },
];

export function buildDefaultSubjectChapters(nowIso: string): SubjectChapter[] {
  return NCERT_CORE_CHAPTER_SEEDS.map((seed) => ({
    id: `chap_${seed.subjectSlug}_${seed.slug}`,
    subjectSlug: seed.subjectSlug,
    slug: seed.slug,
    order: seed.order,
    titleEn: seed.titleEn,
    titleHi: seed.titleHi,
    descriptionEn: seed.descriptionEn,
    descriptionHi: seed.descriptionHi,
    coverImageUrl: seed.coverImageUrl || undefined,
    coverAlt: `${seed.titleEn} — ${isNcertCoreSubject(seed.subjectSlug) ? 'NCERT Chapter' : 'Chapter'}`,
    defaultTopics: seed.defaultTopics,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));
}

export interface SynthesizedSubjectChapter extends SubjectChapter {
  itemCount: number;
  topicCount: number;
  lastUpdatedAt: string | null;
  synthesized?: boolean;
}

function slugifySimple(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

/**
 * Universal 3-Level Photo Card Chapter Synthesizer:
 * Guarantees 100% visual & structural parity between built-in subjects and ANY dynamically
 * AI-created subject (e.g., Mathematics, Computer, Static GK) — EVEN IF the AI published
 * chapters/one-liners/important/quizzes directly via `subject_publish_study_item` or
 * `subject_bulk_publish_items` without explicitly calling `subject_upsert_chapter`.
 */
export function synthesizeSubjectChapterCatalog<T extends Omit<SubjectStudyItem, 'aiModel'>>(
  subjectSlug: string,
  explicitChapters: SubjectChapter[],
  items: T[]
): {
  chapterCatalog: SynthesizedSubjectChapter[];
  normalizedItems: T[];
} {
  const cleanSub = String(subjectSlug || '').trim().toLowerCase();
  const defaultCover = getSubjectDefaultCoverUrl(cleanSub) || undefined;
  const nonClassItems = items.filter((it) => it.contentType !== 'class_notes');

  // Step 1: Clone explicit chapters keyed by slug
  const chapterMap = new Map<string, SubjectChapter>();
  const chapterByNumber = new Map<number, string>();
  let maxOrder = 0;

  for (const ch of explicitChapters) {
    const chSlug = slugifySimple(ch.slug || ch.titleEn);
    if (!chSlug) continue;
    const order = typeof ch.order === 'number' && ch.order > 0 ? ch.order : maxOrder + 1;
    if (order > maxOrder) maxOrder = order;
    chapterMap.set(chSlug, {
      ...ch,
      slug: chSlug,
      order,
      coverImageUrl: ch.coverImageUrl || defaultCover,
      defaultTopics: Array.isArray(ch.defaultTopics) ? [...ch.defaultTopics] : [],
    });
    if (!chapterByNumber.has(order)) {
      chapterByNumber.set(order, chSlug);
    }
  }

  // Step 2: Normalize every non-class_notes study item to belong to a real or synthesized chapter
  const synthesizedSlugs = new Set<string>();
  const normalizedItems = items.map((item) => {
    if (item.contentType === 'class_notes') return item;

    let resolvedChapterSlug = item.chapterSlug ? slugifySimple(item.chapterSlug) : '';
    if (!resolvedChapterSlug && typeof item.chapterNumber === 'number' && item.chapterNumber > 0) {
      resolvedChapterSlug = chapterByNumber.get(item.chapterNumber) || '';
    }
    if (!resolvedChapterSlug) {
      // Match existing chapter if slug matches item slug
      const itemSlugNorm = slugifySimple(item.slug || item.titleEn);
      if (chapterMap.has(itemSlugNorm)) {
        resolvedChapterSlug = itemSlugNorm;
      } else {
        // Synthesize a clean Chapter Photo Card directly from this study item!
        resolvedChapterSlug = itemSlugNorm || `chapter-${maxOrder + 1}`;
      }
    }

    const resolvedTopicSlug = slugifySimple(item.topicSlug || item.slug || item.titleEn) || resolvedChapterSlug;

    let ch = chapterMap.get(resolvedChapterSlug);
    if (!ch) {
      const nextOrder =
        typeof item.chapterNumber === 'number' && item.chapterNumber > 0
          ? Math.floor(item.chapterNumber)
          : maxOrder + 1;
      if (nextOrder > maxOrder) maxOrder = nextOrder;
      const niceFromSlug = resolvedChapterSlug
        .split('-')
        .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
        .join(' ');
      const useItemTitle = !item.chapterSlug || resolvedChapterSlug === slugifySimple(item.slug || item.titleEn);
      ch = {
        id: `chap_auto_${cleanSub}_${resolvedChapterSlug}`,
        subjectSlug: cleanSub,
        slug: resolvedChapterSlug,
        order: nextOrder,
        titleEn: useItemTitle ? item.titleEn : niceFromSlug || item.titleEn,
        titleHi: useItemTitle ? item.titleHi || item.titleEn : item.titleHi || niceFromSlug || item.titleEn,
        descriptionEn: item.summaryEn || `${item.titleEn} — Complete notes, Q-A one-liners & exam practice.`,
        descriptionHi: item.summaryHi || item.summaryEn || `${item.titleHi || item.titleEn} — संपूर्ण नोट्स, One-Liners व अभ्यास।`,
        coverImageUrl: item.coverImageUrl || item.imageUrl || defaultCover,
        coverAlt: item.coverAlt || item.imageAlt || `${item.titleEn} Cover`,
        defaultTopics: [],
        createdAt: item.createdAt || item.updatedAt,
        updatedAt: item.updatedAt || item.createdAt,
      };
      chapterMap.set(resolvedChapterSlug, ch);
      synthesizedSlugs.add(resolvedChapterSlug);
      if (!chapterByNumber.has(nextOrder)) {
        chapterByNumber.set(nextOrder, resolvedChapterSlug);
      }
    } else if (!ch.coverImageUrl && (item.coverImageUrl || item.imageUrl)) {
      ch.coverImageUrl = item.coverImageUrl || item.imageUrl;
    }

    // Ensure the topic appears inside chapter's defaultTopics if not already present
    const existingTopics = ch.defaultTopics || (ch.defaultTopics = []);
    if (!existingTopics.some((t) => t.slug === resolvedTopicSlug)) {
      existingTopics.push({
        slug: resolvedTopicSlug,
        titleEn: item.topicTitleEn || item.titleEn,
        titleHi: item.topicTitleHi || item.titleHi || item.titleEn,
        ...(item.coverImageUrl || item.imageUrl ? { coverImageUrl: item.coverImageUrl || item.imageUrl } : {}),
      });
    }

    if (item.chapterSlug === resolvedChapterSlug && item.topicSlug === resolvedTopicSlug) {
      return item;
    }
    return {
      ...item,
      chapterSlug: resolvedChapterSlug,
      chapterNumber: item.chapterNumber ?? ch.order,
      topicSlug: resolvedTopicSlug,
      topicTitleEn: item.topicTitleEn || item.titleEn,
      topicTitleHi: item.topicTitleHi || item.titleHi || item.titleEn,
    };
  });

  // Step 3: Build sorted enriched catalog with exact itemCount, topicCount & lastUpdatedAt
  const normalizedNonClass = normalizedItems.filter((it) => it.contentType !== 'class_notes');
  const sortedChapters = Array.from(chapterMap.values()).sort(
    (a, b) => a.order - b.order || a.titleEn.localeCompare(b.titleEn)
  );

  const chapterCatalog: SynthesizedSubjectChapter[] = sortedChapters.map((ch) => {
    const matching = normalizedNonClass.filter(
      (it) => it.chapterSlug === ch.slug || (Boolean(ch.order) && it.chapterNumber === ch.order && !it.chapterSlug)
    );
    const topicSlugs = new Set<string>();
    for (const t of ch.defaultTopics || []) topicSlugs.add(t.slug);
    for (const it of matching) {
      topicSlugs.add(it.topicSlug || it.slug);
    }
    let bestMs = Date.parse(ch.updatedAt || '') || 0;
    let lastUpdatedAt: string | null = ch.updatedAt || null;
    for (const it of matching) {
      const iso = it.updatedAt || it.publishedAt || it.createdAt;
      const ms = Date.parse(iso || '') || 0;
      if (ms > bestMs) {
        bestMs = ms;
        lastUpdatedAt = iso;
      }
    }
    return {
      ...ch,
      itemCount: matching.length,
      topicCount: Math.max(topicSlugs.size, matching.length > 0 ? 1 : 0),
      lastUpdatedAt,
      ...(synthesizedSlugs.has(ch.slug) ? { synthesized: true } : {}),
    };
  });

  // Ensure nonClassItems variable is used cleanly (lint cleanliness)
  void nonClassItems.length;

  return { chapterCatalog, normalizedItems };
}
