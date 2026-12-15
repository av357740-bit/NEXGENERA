export type ReadingThemeMode = 'paper' | 'soft_grey' | 'night';
export type ReadingFontScale = 'sm' | 'md' | 'lg' | 'xl';

export const READING_THEME_STORAGE_KEY = 'nx_ncert_reading_theme_v2';
export const READING_FONT_STORAGE_KEY = 'nx_reading_font_scale_v1';

export const READING_FONT_ORDER: readonly ReadingFontScale[] = ['sm', 'md', 'lg', 'xl'] as const;

export interface ReadingThemeTokens {
  mode: ReadingThemeMode;
  bgHex: string;
  barBgHex: string;
  sheetBgHex: string;
  canvas: string;
  bar: string;
  sheet: string;
  subCard: string;
  border: string;
  divider: string;
  heading: string;
  subHeading: string;
  prose: string;
  muted: string;
  accentText: string;
  controlGroup: string;
  controlInactive: string;
  dropdown: string;
  dropdownItemHover: string;
  dropdownItemActive: string;
  optionBase: string;
  optionCorrect: string;
  optionWrong: string;
  calloutDefinition: string;
  calloutSource: string;
  calloutTip: string;
  calloutLabelDefinition: string;
  calloutLabelSource: string;
  calloutLabelTip: string;
  figureBox: string;
  figureFallback: string;
  figureImgBg: string;
  takeawaysBox: string;
  takeawaysHeading: string;
  takeawaysIcon: string;
  staticGkBox: string;
  staticGkHeading: string;
  examAngleBox: string;
  examAngleHeading: string;
  resumeBar: string;
  exitBtn: string;
  progressTrack: string;
  progressFill: string;
}

/**
 * Isolated Reading Mode theme tokens with explicit hex classes and ZERO `dark:*` overrides,
 * so Paper (#FFFFFF), Soft Grey (#DCE2EA matte), and Night (#0F141E) always render authentically
 * even when the global site is in dark mode.
 */
export function getReadingThemeTokens(theme: ReadingThemeMode): ReadingThemeTokens {
  if (theme === 'night') {
    return {
      mode: 'night',
      bgHex: '#0F141E',
      barBgHex: '#141C2B',
      sheetBgHex: '#161F31',
      canvas: 'bg-[#0F141E] text-[#E2E8F0]',
      bar: 'border-[#253147] bg-[#141C2B]/95 text-[#F1F5F9]',
      sheet: 'border-[#26334B] bg-[#161F31] text-[#E2E8F0]',
      subCard: 'border-[#253147] bg-[#0F172A] text-[#E2E8F0]',
      border: 'border-[#253147]',
      divider: 'divide-[#253147]',
      heading: 'text-[#F8FAFC]',
      subHeading: 'text-[#38BDF8]',
      prose: 'text-[#CBD5E1]',
      muted: 'text-[#94A3B8]',
      accentText: 'text-[#38BDF8]',
      controlGroup: 'border-[#334155] bg-[#0F172A]',
      controlInactive: 'text-[#CBD5E1] hover:bg-[#1E293B]',
      dropdown: 'border-[#334155] bg-[#141C2B] text-[#F1F5F9]',
      dropdownItemHover: 'text-[#E2E8F0] hover:bg-[#1E293B]',
      dropdownItemActive: 'bg-[#0C4A6E]/60 font-bold text-[#38BDF8]',
      optionBase: 'border-[#334155] bg-[#141C2B] text-[#E2E8F0] hover:border-[#38BDF8]',
      optionCorrect: 'border-[#10B981] bg-[#064E3B]/60 text-[#D1FAE5] font-semibold',
      optionWrong: 'border-[#F43F5E] bg-[#4C0519]/60 text-[#FFE4E6]',
      calloutDefinition: 'border-[#1F4A3D] bg-[#122620] text-[#ECFDF5]',
      calloutSource: 'border-[#422D57] bg-[#21182B] text-[#F5F3FF]',
      calloutTip: 'border-[#523E1B] bg-[#292011] text-[#FFFBEB]',
      calloutLabelDefinition: 'text-[#34D399]',
      calloutLabelSource: 'text-[#C084FC]',
      calloutLabelTip: 'text-[#FBBF24]',
      figureBox: 'border-[#26334B] bg-[#141B29]',
      figureFallback: 'bg-[#1E293B] text-[#94A3B8]',
      figureImgBg: 'bg-[#0B111C]',
      takeawaysBox: 'border-[#1F4A3D] bg-[#11241E]',
      takeawaysHeading: 'text-[#6EE7B7]',
      takeawaysIcon: 'text-[#34D399]',
      staticGkBox: 'border-[#1F4A3D] bg-[#10241D]',
      staticGkHeading: 'text-[#6EE7B7]',
      examAngleBox: 'border-[#312E81] bg-[#171A38]',
      examAngleHeading: 'text-[#A5B4FC]',
      resumeBar: 'border-[#164E63] bg-[#0B2938] text-[#CFFAFE]',
      exitBtn: 'bg-[#F1F5F9] text-[#0F172A] hover:bg-[#CBD5E1]',
      progressTrack: 'bg-[#1E293B]',
      progressFill: 'bg-[#38BDF8]',
    };
  }

  if (theme === 'soft_grey') {
    return {
      mode: 'soft_grey',
      bgHex: '#DCE2EA',
      barBgHex: '#D1D8E3',
      sheetBgHex: '#E5E9F0',
      canvas: 'bg-[#DCE2EA] text-[#111827]',
      bar: 'border-[#B4C0D0] bg-[#D1D8E3]/95 text-[#0F172A]',
      sheet: 'border-[#B8C3D4] bg-[#E5E9F0] text-[#111827]',
      subCard: 'border-[#B8C3D4] bg-[#D5DCE6] text-[#111827]',
      border: 'border-[#B8C3D4]',
      divider: 'divide-[#BCC6D6]',
      heading: 'text-[#0F172A]',
      subHeading: 'text-[#0B4A6F]',
      prose: 'text-[#1F2937]',
      muted: 'text-[#374151]',
      accentText: 'text-[#0369A1]',
      controlGroup: 'border-[#9AA8BC] bg-[#C8D1DF]',
      controlInactive: 'text-[#1E293B] hover:bg-[#BCC7D7]',
      dropdown: 'border-[#A7B5C8] bg-[#E5E9F0] text-[#0F172A]',
      dropdownItemHover: 'text-[#1E293B] hover:bg-[#D1D8E3]',
      dropdownItemActive: 'bg-[#C2D8E6] font-bold text-[#074E73]',
      optionBase: 'border-[#AEBBD0] bg-[#E5E9F0] text-[#111827] hover:border-[#007DA8]',
      optionCorrect: 'border-[#059669] bg-[#CDE7DB] text-[#064E3B] font-semibold',
      optionWrong: 'border-[#DC2626] bg-[#EED2D5] text-[#7F1D1D]',
      calloutDefinition: 'border-[#8FB8A7] bg-[#D3E4DC] text-[#0F2F24]',
      calloutSource: 'border-[#A8A6CA] bg-[#DAD9EA] text-[#1E1B4B]',
      calloutTip: 'border-[#C5AB7F] bg-[#E8DEC9] text-[#451A03]',
      calloutLabelDefinition: 'text-[#065F46]',
      calloutLabelSource: 'text-[#5B21B6]',
      calloutLabelTip: 'text-[#92400E]',
      figureBox: 'border-[#B8C3D4] bg-[#E5E9F0]',
      figureFallback: 'bg-[#CBD4E1] text-[#475569]',
      figureImgBg: 'bg-[#DCE2EA]',
      takeawaysBox: 'border-[#8FB8A7] bg-[#D3E4DC]',
      takeawaysHeading: 'text-[#065F46]',
      takeawaysIcon: 'text-[#047857]',
      staticGkBox: 'border-[#8FB8A7] bg-[#D3E4DC]',
      staticGkHeading: 'text-[#065F46]',
      examAngleBox: 'border-[#A5B4CF] bg-[#D4DCEF]',
      examAngleHeading: 'text-[#1E3A8A]',
      resumeBar: 'border-[#8EB9CD] bg-[#CCE0EA] text-[#0F2A3A]',
      exitBtn: 'bg-[#1E293B] text-[#F8FAFC] hover:bg-[#0F172A]',
      progressTrack: 'bg-[#B8C3D4]',
      progressFill: 'bg-[#007DA8]',
    };
  }

  return {
    mode: 'paper',
    bgHex: '#FFFFFF',
    barBgHex: '#FFFFFF',
    sheetBgHex: '#F8FAFC',
    canvas: 'bg-[#FFFFFF] text-[#0F172A]',
    bar: 'border-[#E2E8F0] bg-[#FFFFFF]/95 text-[#0F172A]',
    sheet: 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]',
    subCard: 'border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A]',
    border: 'border-[#E2E8F0]',
    divider: 'divide-[#E2E8F0]',
    heading: 'text-[#0B172A]',
    subHeading: 'text-[#0B4A6F]',
    prose: 'text-[#1E293B]',
    muted: 'text-[#475569]',
    accentText: 'text-[#007DA8]',
    controlGroup: 'border-[#CBD5E1] bg-[#F8FAFC]',
    controlInactive: 'text-[#334155] hover:bg-[#E2E8F0]/70',
    dropdown: 'border-[#CBD5E1] bg-[#FFFFFF] text-[#0F172A]',
    dropdownItemHover: 'text-[#1E293B] hover:bg-[#F1F5F9]',
    dropdownItemActive: 'bg-[#E0F2FE] font-bold text-[#0369A1]',
    optionBase: 'border-[#CBD5E1] bg-[#FFFFFF] text-[#0F172A] hover:border-[#007DA8]',
    optionCorrect: 'border-[#10B981] bg-[#ECFDF5] text-[#065F46] font-semibold',
    optionWrong: 'border-[#F43F5E] bg-[#FFF1F2] text-[#881337]',
    calloutDefinition: 'border-[#BFE6D4] bg-[#E9F6F0] text-[#0F172A]',
    calloutSource: 'border-[#DFC7EE] bg-[#F4ECF8] text-[#0F172A]',
    calloutTip: 'border-[#F6D5A3] bg-[#FEF5E7] text-[#0F172A]',
    calloutLabelDefinition: 'text-[#065F46]',
    calloutLabelSource: 'text-[#6B21A8]',
    calloutLabelTip: 'text-[#92400E]',
    figureBox: 'border-[#E2E8F0] bg-[#F8FAFC]',
    figureFallback: 'bg-[#F1F5F9] text-[#64748B]',
    figureImgBg: 'bg-[#FFFFFF]',
    takeawaysBox: 'border-[#BFE6D4] bg-[#E9F6F0]',
    takeawaysHeading: 'text-[#065F46]',
    takeawaysIcon: 'text-[#059669]',
    staticGkBox: 'border-[#A7F3D0] bg-[#ECFDF5]',
    staticGkHeading: 'text-[#065F46]',
    examAngleBox: 'border-[#C7D2FE] bg-[#EEF2FF]',
    examAngleHeading: 'text-[#312E81]',
    resumeBar: 'border-[#A5F3FC] bg-[#ECFEFF] text-[#0F172A]',
    exitBtn: 'bg-[#0F172A] text-[#FFFFFF] hover:bg-[#334155]',
    progressTrack: 'bg-[#E2E8F0]',
    progressFill: 'bg-[#007DA8]',
  };
}

export function getReadingFontClass(scale: ReadingFontScale): string {
  switch (scale) {
    case 'sm':
      return 'text-[14.5px] leading-[1.75]';
    case 'lg':
      return 'text-[18px] leading-[1.86]';
    case 'xl':
      return 'text-[20px] leading-[1.9]';
    case 'md':
    default:
      return 'text-[16px] leading-[1.82]';
  }
}

export function stepReadingFontScale(current: ReadingFontScale, delta: -1 | 1): ReadingFontScale {
  const idx = READING_FONT_ORDER.indexOf(current);
  const safeIdx = idx === -1 ? 1 : idx;
  const nextIdx = Math.min(Math.max(safeIdx + delta, 0), READING_FONT_ORDER.length - 1);
  return READING_FONT_ORDER[nextIdx];
}

export function loadSavedReadingTheme(): ReadingThemeMode {
  try {
    const saved = localStorage.getItem(READING_THEME_STORAGE_KEY) || localStorage.getItem('nx_ncert_reading_theme_v1');
    return saved === 'paper' || saved === 'soft_grey' || saved === 'night' ? saved : 'paper';
  } catch {
    return 'paper';
  }
}

export function saveReadingTheme(mode: ReadingThemeMode): void {
  try {
    localStorage.setItem(READING_THEME_STORAGE_KEY, mode);
    localStorage.setItem('nx_ncert_reading_theme_v1', mode);
  } catch {
    // ignore storage quota errors
  }
}

export function loadSavedReadingFont(): ReadingFontScale {
  try {
    const saved = localStorage.getItem(READING_FONT_STORAGE_KEY);
    return saved === 'sm' || saved === 'md' || saved === 'lg' || saved === 'xl' ? saved : 'md';
  } catch {
    return 'md';
  }
}

export function saveReadingFont(scale: ReadingFontScale): void {
  try {
    localStorage.setItem(READING_FONT_STORAGE_KEY, scale);
  } catch {
    // ignore storage quota errors
  }
}
