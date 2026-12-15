import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  Image as ImageIcon,
  List,
  Maximize2,
  Minimize2,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  getReadingFontClass,
  getReadingThemeTokens,
  loadSavedReadingFont,
  loadSavedReadingTheme,
  saveReadingFont,
  saveReadingTheme,
  stepReadingFontScale,
  type ReadingFontScale,
  type ReadingThemeMode,
  type ReadingThemeTokens,
} from '../../shared/readingThemes';
import type { NcertCalloutBox, NcertMediaBlock, SubjectStudyItem } from '../../shared/types';
import { isHindiLike, useApp } from '../context/AppContext';
import { MathRichText } from './MathRichText';

interface ResumeRecord {
  scrollTop: number;
  heading: string;
  savedAt: string;
}

const RESUME_STORAGE_KEY = 'nx_ncert_resume_v1';

function readResumeRecord(key: string): ResumeRecord | null {
  try {
    const raw = localStorage.getItem(RESUME_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, ResumeRecord>;
    return map[key] || null;
  } catch {
    return null;
  }
}

function saveResumeRecord(key: string, rec: ResumeRecord): void {
  try {
    const raw = localStorage.getItem(RESUME_STORAGE_KEY);
    const map: Record<string, ResumeRecord> = raw ? (JSON.parse(raw) as Record<string, ResumeRecord>) : {};
    map[key] = rec;
    const keys = Object.keys(map);
    if (keys.length > 60) {
      delete map[keys[0]];
    }
    localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

interface ParsedParagraph {
  id: string;
  kind: 'heading' | 'paragraph';
  text: string;
  index: number;
}

function parseNcertBody(raw: string): ParsedParagraph[] {
  const lines = String(raw || '')
    .split(/\n{2,}/)
    .map((s) => s.trim())
    .filter(Boolean);
  const blocks: ParsedParagraph[] = [];
  let paraIdx = 0;
  lines.forEach((chunk, rawIdx) => {
    const clean = chunk.replace(/^#+\s*/, '').trim();
    const isHeading =
      /^#{1,4}\s+/.test(chunk) ||
      (chunk.length <= 92 && !chunk.endsWith('.') && !chunk.endsWith('।') && /^[0-9A-Za-z\u0900-\u097F].*$/.test(chunk) && chunk.split('\n').length === 1 && rawIdx > 0 && (chunk.includes(':') || chunk.endsWith('?') || /^[0-9]+\./.test(chunk)));
    blocks.push({
      id: `ncert-sec-${rawIdx}`,
      kind: isHeading ? 'heading' : 'paragraph',
      text: clean,
      index: paraIdx,
    });
    if (!isHeading) paraIdx += 1;
  });
  return blocks;
}

const CALLOUT_STYLES: Record<
  NcertCalloutBox['variant'],
  { light: string; night: string; labelColor: string; defaultLabelEn: string; defaultLabelHi: string }
> = {
  definition: {
    light: 'bg-[#E9F6F0] border-[#BFE6D4] text-slate-900 dark:bg-emerald-950/35 dark:border-emerald-800/60 dark:text-emerald-50',
    night: 'bg-[#122620] border-[#1F4A3D] text-emerald-50',
    labelColor: 'text-emerald-800 dark:text-emerald-300',
    defaultLabelEn: 'Key Term / Definition',
    defaultLabelHi: 'मुख्य परिभाषा (Definition)',
  },
  source: {
    light: 'bg-[#F4ECF8] border-[#DFC7EE] text-slate-900 dark:bg-purple-950/35 dark:border-purple-800/60 dark:text-purple-50',
    night: 'bg-[#21182B] border-[#422D57] text-purple-50',
    labelColor: 'text-purple-800 dark:text-purple-300',
    defaultLabelEn: 'Source / NCERT Box',
    defaultLabelHi: 'स्रोत / NCERT बॉक्स',
  },
  tip: {
    light: 'bg-[#FEF5E7] border-[#F6D5A3] text-slate-900 dark:bg-amber-950/35 dark:border-amber-800/60 dark:text-amber-50',
    night: 'bg-[#292011] border-[#523E1B] text-amber-50',
    labelColor: 'text-amber-800 dark:text-amber-300',
    defaultLabelEn: 'Exam Tip / Activity',
    defaultLabelHi: 'Exam Tip / याद रखें',
  },
};

const ResilientNcertFigure: React.FC<{
  media: NcertMediaBlock;
  index: number;
  isHi: boolean;
  fullscreenTokens?: ReadingThemeTokens | null;
}> = ({ media, index, isHi, fullscreenTokens }) => {
  const [failed, setFailed] = useState(false);
  const effectivePlacement =
    media.align || (index % 2 === 0 ? 'right' : 'left');
  const floatClass =
    effectivePlacement === 'center'
      ? 'my-5 w-full clear-both'
      : effectivePlacement === 'left'
        ? 'my-4 md:float-left md:mr-6 md:mb-3 md:w-[44%] md:max-w-[380px]'
        : 'my-4 md:float-right md:ml-6 md:mb-3 md:w-[44%] md:max-w-[380px]';

  const caption = isHi ? media.captionHi || media.captionEn : media.captionEn || media.captionHi;
  const figLabel = media.figureLabel || `Fig. ${index + 1}`;

  return (
    <figure
      className={`${floatClass} max-w-full overflow-hidden rounded-xl border p-2.5 ${
        fullscreenTokens
          ? fullscreenTokens.figureBox
          : 'border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/60'
      }`}
    >
      {failed ? (
        <div
          className={`flex h-40 w-full flex-col items-center justify-center gap-1.5 rounded-lg ${
            fullscreenTokens ? fullscreenTokens.figureFallback : 'bg-slate-100 text-slate-400 dark:bg-slate-800'
          }`}
        >
          <ImageIcon className="h-6 w-6" />
          <span className="text-xs font-medium">{media.alt || figLabel}</span>
        </div>
      ) : (
        <img
          src={media.url}
          alt={media.alt || caption || figLabel}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`h-auto max-h-[480px] w-full rounded-lg object-contain ${
            fullscreenTokens ? fullscreenTokens.figureImgBg : 'bg-white/60 dark:bg-slate-950/40'
          }`}
        />
      )}
      {(caption || media.figureLabel) && (
        <figcaption
          className={`mt-2 break-words text-xs italic leading-relaxed ${
            fullscreenTokens ? fullscreenTokens.muted : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <span className="font-semibold not-italic">{figLabel}</span>
          {caption ? ` — ${caption}` : ''}
        </figcaption>
      )}
    </figure>
  );
};

export interface NcertChapterTopicLink {
  slug: string;
  titleEn: string;
  titleHi?: string;
}

export interface NcertTextbookReaderProps {
  item: SubjectStudyItem;
  subjectLabel?: string;
  onLaunchMock?: (item: SubjectStudyItem) => void;
  exportHtmlUrl?: string;
  /** Optional custom actions rendered in the reader header (e.g. Owner Live Edit buttons). */
  ownerActions?: React.ReactNode;
  /** Optional list of all topics in the parent chapter so Reading Mode's Topics drawer can jump chapter-wide. */
  chapterTopics?: NcertChapterTopicLink[];
  activeTopicSlug?: string;
  onSelectChapterTopic?: (topicSlug: string) => void;
}

export const NcertTextbookReader: React.FC<NcertTextbookReaderProps> = ({
  item,
  subjectLabel,
  onLaunchMock,
  exportHtmlUrl,
  ownerActions,
  chapterTopics,
  activeTopicSlug,
  onSelectChapterTopic,
}) => {
  const { lang, setLang } = useApp();
  const isHi = isHindiLike(lang);
  const [readingMode, setReadingMode] = useState(false);
  const [readingTheme, setReadingTheme] = useState<ReadingThemeMode>(loadSavedReadingTheme);
  const [fontScale, setFontScale] = useState<ReadingFontScale>(loadSavedReadingFont);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [tocOpen, setTocOpen] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [resumeBanner, setResumeBanner] = useState<ResumeRecord | null>(null);

  const inlineContainerRef = useRef<HTMLDivElement | null>(null);
  const modalScrollRef = useRef<HTMLDivElement | null>(null);
  const resumeKey = `${item.subjectSlug}:${item.slug}`;

  const title = isHi ? item.titleHi || item.titleEn : item.titleEn || item.titleHi;
  const summary = isHi ? item.summaryHi || item.summaryEn : item.summaryEn || item.summaryHi;
  const body = isHi ? item.bodyHi || item.bodyEn : item.bodyEn || item.bodyHi;
  const keyPoints = isHi
    ? item.keyPointsHi?.length
      ? item.keyPointsHi
      : item.keyPointsEn || []
    : item.keyPointsEn?.length
      ? item.keyPointsEn
      : item.keyPointsHi || [];

  const blocks = useMemo(() => parseNcertBody(body || ''), [body]);
  const headings = useMemo(() => {
    const list: Array<{ id: string; label: string }> = blocks
      .filter((b) => b.kind === 'heading')
      .map((b) => ({ id: b.id, label: b.text }));
    if (keyPoints.length > 0) {
      list.push({ id: 'ncert-keypoints', label: isHi ? 'मुख्य बिंदु (Key Takeaways)' : 'Key Takeaways' });
    }
    if (item.qaPairs && item.qaPairs.length > 0) {
      list.push({ id: 'ncert-qa', label: isHi ? 'Q-A One-Liners' : 'Q-A One-Liners' });
    }
    if (item.mcqs && item.mcqs.length > 0) {
      list.push({ id: 'ncert-mcqs', label: isHi ? 'अभ्यास प्रश्न (Practice MCQs)' : 'Practice MCQs' });
    }
    return list;
  }, [blocks, keyPoints.length, item.qaPairs, item.mcqs, isHi]);

  const mediaList = useMemo<NcertMediaBlock[]>(() => {
    if (item.mediaBlocks && item.mediaBlocks.length > 0) return item.mediaBlocks;
    const fallbackUrl = item.imageUrl || item.coverImageUrl;
    if (!fallbackUrl) return [];
    return [
      {
        id: 'primary-fig',
        figureLabel: 'Fig. 1',
        url: fallbackUrl,
        alt: item.imageAlt || item.coverAlt || item.titleEn,
        captionEn: item.imageAlt || item.titleEn,
        captionHi: item.titleHi || item.titleEn,
        align: 'right',
        sectionIndex: 0,
      },
    ];
  }, [item.mediaBlocks, item.imageUrl, item.coverImageUrl, item.imageAlt, item.coverAlt, item.titleEn, item.titleHi]);

  const callouts = useMemo<NcertCalloutBox[]>(() => item.calloutBoxes || [], [item.calloutBoxes]);

  // Check saved Continue Reading progress on chapter mount
  useEffect(() => {
    const saved = readResumeRecord(resumeKey);
    if (saved && saved.scrollTop > 120) {
      setResumeBanner(saved);
    } else {
      setResumeBanner(null);
    }
  }, [resumeKey]);

  // Save theme & font preferences
  useEffect(() => {
    saveReadingTheme(readingTheme);
  }, [readingTheme]);

  useEffect(() => {
    saveReadingFont(fontScale);
  }, [fontScale]);

  // Escape key closes Full-Screen Reading Mode
  useEffect(() => {
    if (!readingMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setReadingMode(false);
        setTocOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [readingMode]);

  // Detect nearest visible heading in the active scroll container for accurate Continue Reading toast
  const detectCurrentHeading = useCallback(
    (container: HTMLElement | null): string => {
      if (!container) return title.slice(0, 70);
      const headingEls = Array.from(
        container.querySelectorAll<HTMLElement>('h3[id^="ncert-sec-"], #ncert-keypoints h3, #ncert-qa h3, #ncert-mcqs h3')
      );
      if (headingEls.length === 0) return title.slice(0, 70);
      const rootTop = readingMode && modalScrollRef.current
        ? modalScrollRef.current.getBoundingClientRect().top + 96
        : 140;
      let activeLabel = title.slice(0, 70);
      for (const el of headingEls) {
        const top = el.getBoundingClientRect().top;
        if (top <= rootTop) {
          const txt = (el.textContent || '').trim();
          if (txt) activeLabel = txt.slice(0, 70);
        } else {
          break;
        }
      }
      return activeLabel;
    },
    [readingMode, title]
  );

  // Persist scroll progress in Reading Mode (and inline page scroll)
  const persistProgress = useCallback(
    (scrollTop: number, container?: HTMLElement | null) => {
      if (scrollTop < 100) return;
      const detectedHeading = detectCurrentHeading(
        container || (readingMode ? modalScrollRef.current : inlineContainerRef.current)
      );
      saveResumeRecord(resumeKey, {
        scrollTop,
        heading: detectedHeading,
        savedAt: new Date().toISOString(),
      });
    },
    [resumeKey, detectCurrentHeading, readingMode]
  );

  useEffect(() => {
    if (readingMode) return;
    let timer: number | null = null;
    const onScroll = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!inlineContainerRef.current) return;
        const rect = inlineContainerRef.current.getBoundingClientRect();
        const scrolledInside = Math.max(0, -rect.top);
        if (scrolledInside > 140) {
          persistProgress(scrolledInside, inlineContainerRef.current);
        }
      }, 400);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (timer) window.clearTimeout(timer);
    };
  }, [readingMode, persistProgress]);

  const jumpToSection = (sectionId: string) => {
    setTocOpen(false);
    const root = readingMode ? modalScrollRef.current : document;
    const el = root ? (root as Document | HTMLElement).querySelector(`#${sectionId}`) : null;
    if (el && typeof (el as HTMLElement).scrollIntoView === 'function') {
      (el as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleResumeReading = () => {
    if (!resumeBanner) return;
    if (readingMode && modalScrollRef.current) {
      modalScrollRef.current.scrollTo({ top: resumeBanner.scrollTop, behavior: 'smooth' });
    } else if (inlineContainerRef.current) {
      const top = inlineContainerRef.current.getBoundingClientRect().top + window.scrollY + resumeBanner.scrollTop;
      window.scrollTo({ top, behavior: 'smooth' });
    }
    setResumeBanner(null);
  };

  const fsTokens = useMemo(() => getReadingThemeTokens(readingTheme), [readingTheme]);
  const fsFontClass = useMemo(() => getReadingFontClass(fontScale), [fontScale]);

  const renderArticleCanvas = (isFullscreen: boolean) => {
    const t = isFullscreen ? fsTokens : null;
    const renderedMediaIds = new Set<string>();
    const renderedCalloutIds = new Set<string>();

    const textBodyClass = t ? t.prose : 'text-slate-800 dark:text-slate-200';
    const mutedClass = t ? t.muted : 'text-slate-600 dark:text-slate-400';
    const headingClass = t ? t.heading : 'text-slate-950 dark:text-white';
    const subHeadingClass = t ? t.subHeading : 'text-[#0B4A6F] dark:text-[#38BDF8]';
    const accentClass = t ? t.accentText : 'text-[#007DA8] dark:text-[#01E8FC]';
    const borderClass = t ? t.border : 'border-slate-200 dark:border-slate-800';
    const sheetClass = t ? t.sheet : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70';
    const subCardClass = t ? t.subCard : 'border-slate-200/80 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/50';
    const dividerClass = t ? t.divider : 'divide-slate-200/80 dark:divide-slate-800';

    const getCalloutClasses = (variant: NcertCalloutBox['variant']) => {
      if (t) {
        if (variant === 'source') return { box: t.calloutSource, label: t.calloutLabelSource };
        if (variant === 'tip') return { box: t.calloutTip, label: t.calloutLabelTip };
        return { box: t.calloutDefinition, label: t.calloutLabelDefinition };
      }
      const tone = CALLOUT_STYLES[variant] || CALLOUT_STYLES.definition;
      return { box: tone.light, label: tone.labelColor };
    };

    return (
      <article className="min-w-0 space-y-5">
        {/* NCERT Textbook Chapter Banner Header */}
        <header className={`border-b pb-4 ${borderClass}`}>
          <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium ${mutedClass}`}>
            {subjectLabel && (
              <span className={`font-bold uppercase tracking-wider ${accentClass}`}>
                {subjectLabel}
              </span>
            )}
            {item.chapterNumber && (
              <>
                <span>·</span>
                <span className="font-mono-tabular">Chapter {item.chapterNumber}</span>
              </>
            )}
            {item.classNumber && (
              <>
                <span>·</span>
                <span className="font-mono-tabular">Class #{item.classNumber}</span>
              </>
            )}
            {item.teacherName && (
              <>
                <span>·</span>
                <span>{item.teacherName}</span>
              </>
            )}
            {item.examTags && item.examTags.length > 0 && (
              <>
                <span>·</span>
                <span className="break-words">{item.examTags.slice(0, 4).join(' · ')}</span>
              </>
            )}
            {mediaList.length > 0 && (
              <>
                <span>·</span>
                <span className="font-mono-tabular">
                  {mediaList.length} {mediaList.length === 1 ? 'Figure' : 'Figures'}
                </span>
              </>
            )}
            {body && body.length > 200 && (
              <>
                <span>·</span>
                <span className="font-mono-tabular">
                  ~{Math.max(2, Math.ceil(body.split(/\s+/).length / 180))} min read
                </span>
              </>
            )}
          </div>

          <h2 className={`mt-2 break-words font-display text-2xl font-bold leading-snug tracking-tight sm:text-[1.75rem] ${headingClass}`}>
            {title}
          </h2>

          {summary && (
            <p className={`mt-2 text-sm leading-relaxed sm:text-[15px] ${mutedClass}`}>
              <MathRichText text={summary} inline />
            </p>
          )}
        </header>

        {/* Smart Continue Reading Resume Bar */}
        {resumeBanner && (
          <div
            data-testid="ncert-continue-reading-bar"
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
              t
                ? t.resumeBar
                : 'border-cyan-200 bg-cyan-50/80 text-slate-800 dark:border-cyan-900/60 dark:bg-cyan-950/40 dark:text-cyan-100'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              <RotateCcw className={`h-3.5 w-3.5 shrink-0 ${accentClass}`} />
              <span className="truncate font-medium">
                {isHi
                  ? `आपने पिछली बार "${resumeBanner.heading}" तक पढ़ा था — यहीं से जारी रखें`
                  : `Last read up to "${resumeBanner.heading}" — Continue from here`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResumeReading}
                className="rounded-md bg-[#007DA8] px-2.5 py-1 font-bold text-white hover:bg-[#006589] cursor-pointer"
              >
                {isHi ? 'जारी रखें' : 'Resume'}
              </button>
              <button
                type="button"
                onClick={() => setResumeBanner(null)}
                aria-label="Dismiss resume bar"
                className={`rounded-md p-1 hover:opacity-80 cursor-pointer ${mutedClass}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Main Textbook Body with Uncropped Alternating Figures & Styled NCERT Callout Boxes */}
        <div
          className={`clearfix space-y-4 break-words ${
            isFullscreen ? fsFontClass : 'text-[15.5px] leading-[1.82] sm:text-[16.5px]'
          } ${textBodyClass}`}
        >
          {blocks.map((block) => {
            const matchedMedia =
              block.kind === 'paragraph'
                ? mediaList.filter((m, idx) => {
                    const mediaKey = m.id || `${m.url}-${idx}`;
                    const target = m.sectionIndex ?? idx * 2;
                    return target === block.index && !renderedMediaIds.has(mediaKey);
                  })
                : [];
            matchedMedia.forEach((m, idx) => renderedMediaIds.add(m.id || `${m.url}-${idx}`));

            const matchedCallouts =
              block.kind === 'paragraph'
                ? callouts.filter((c, idx) => {
                    const boxKey = c.id || `box-${idx}-${c.titleEn}`;
                    const target = c.sectionIndex ?? idx * 2 + 1;
                    return target === block.index && !renderedCalloutIds.has(boxKey);
                  })
                : [];
            matchedCallouts.forEach((c, idx) => renderedCalloutIds.add(c.id || `box-${idx}-${c.titleEn}`));

            return (
              <React.Fragment key={block.id}>
                {block.kind === 'heading' ? (
                  <h3
                    id={block.id}
                    className={`clear-both scroll-mt-24 pt-2 font-display text-lg font-bold tracking-tight sm:text-xl ${subHeadingClass}`}
                  >
                    {block.text}
                  </h3>
                ) : (
                  <p className="whitespace-pre-line">
                    <MathRichText text={block.text} inline />
                  </p>
                )}

                {matchedMedia.map((media, idx) => (
                  <ResilientNcertFigure
                    key={media.id || `${media.url}-${idx}`}
                    media={media}
                    index={idx}
                    isHi={isHi}
                    fullscreenTokens={t}
                  />
                ))}

                {matchedCallouts.map((box, idx) => {
                  const tone = CALLOUT_STYLES[box.variant] || CALLOUT_STYLES.definition;
                  const cc = getCalloutClasses(box.variant);
                  const label = isHi ? tone.defaultLabelHi : tone.defaultLabelEn;
                  const boxTitle = isHi ? box.titleHi || box.titleEn : box.titleEn || box.titleHi;
                  const boxBody = isHi ? box.bodyHi || box.bodyEn : box.bodyEn || box.bodyHi;
                  return (
                    <aside
                      key={box.id || `box-${idx}-${box.titleEn}`}
                      className={`my-4 clear-none rounded-xl border p-4 text-sm leading-relaxed ${cc.box}`}
                    >
                      <p className={`text-[11px] font-extrabold uppercase tracking-wider ${cc.label}`}>
                        {label}
                      </p>
                      <p className="mt-1 font-display text-base font-bold">{boxTitle}</p>
                      <p className="mt-1.5 whitespace-pre-line">
                        <MathRichText text={boxBody} inline />
                      </p>
                    </aside>
                  );
                })}
              </React.Fragment>
            );
          })}

          {/* Any remaining unplaced Media / Callouts rendered cleanly at end of prose */}
          {mediaList
            .filter((m, idx) => !renderedMediaIds.has(m.id || `${m.url}-${idx}`))
            .map((media, idx) => (
              <ResilientNcertFigure
                key={media.id || `${media.url}-rem-${idx}`}
                media={media}
                index={idx + 1}
                isHi={isHi}
                fullscreenTokens={t}
              />
            ))}

          {callouts
            .filter((c, idx) => !renderedCalloutIds.has(c.id || `box-${idx}-${c.titleEn}`))
            .map((box, idx) => {
              const tone = CALLOUT_STYLES[box.variant] || CALLOUT_STYLES.definition;
              const cc = getCalloutClasses(box.variant);
              const label = isHi ? tone.defaultLabelHi : tone.defaultLabelEn;
              const boxTitle = isHi ? box.titleHi || box.titleEn : box.titleEn || box.titleHi;
              const boxBody = isHi ? box.bodyHi || box.bodyEn : box.bodyEn || box.bodyHi;
              return (
                <aside
                  key={box.id || `box-rem-${idx}-${box.titleEn}`}
                  className={`clear-both my-4 rounded-xl border p-4 text-sm leading-relaxed ${cc.box}`}
                >
                  <p className={`text-[11px] font-extrabold uppercase tracking-wider ${cc.label}`}>
                    {label}
                  </p>
                  <p className="mt-1 font-display text-base font-bold">{boxTitle}</p>
                  <p className="mt-1.5 whitespace-pre-line">
                    <MathRichText text={boxBody} inline />
                  </p>
                </aside>
              );
            })}
        </div>

        {/* Key Takeaways Box */}
        {keyPoints.length > 0 && (
          <section
            id="ncert-keypoints"
            className={`clear-both scroll-mt-24 rounded-xl border p-4 sm:p-5 ${
              t
                ? t.takeawaysBox
                : 'border-[#BFE6D4] bg-[#E9F6F0]/70 dark:border-emerald-900/60 dark:bg-emerald-950/25'
            }`}
          >
            <h3
              className={`flex items-center gap-2 font-display text-base font-bold ${
                t ? t.takeawaysHeading : 'text-emerald-900 dark:text-emerald-200'
              }`}
            >
              <Sparkles className={`h-4 w-4 ${t ? t.takeawaysIcon : 'text-emerald-600 dark:text-emerald-400'}`} />
              {isHi ? 'Exam के लिए मुख्य बिंदु (Key Takeaways)' : 'High-Yield Key Takeaways'}
            </h3>
            <ul className={`mt-3 space-y-2 text-sm leading-relaxed ${textBodyClass}`}>
              {keyPoints.map((pt, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className={`mt-0.5 h-4 w-4 shrink-0 ${t ? t.takeawaysIcon : 'text-emerald-600 dark:text-emerald-400'}`} />
                  <span>
                    <MathRichText text={pt} inline />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Q-A One-Liners */}
        {item.qaPairs && item.qaPairs.length > 0 && (
          <section
            id="ncert-qa"
            data-testid={isFullscreen ? 'ncert-fs-qa-section' : undefined}
            className={`scroll-mt-24 rounded-xl border p-4 sm:p-5 ${sheetClass}`}
          >
            <h3 className={`font-display text-base font-bold ${headingClass}`}>
              {isHi ? `Exam Q-A One-Liners (${item.qaPairs.length})` : `Exam Q-A One-Liners (${item.qaPairs.length})`}
            </h3>
            <div className={`mt-3 divide-y ${dividerClass}`}>
              {item.qaPairs.map((qa, idx) => (
                <div key={idx} className="py-2.5 text-sm">
                  <p className={`font-semibold ${headingClass}`}>
                    <span className={`font-mono-tabular mr-1.5 ${accentClass}`}>Q{idx + 1}.</span>
                    <MathRichText text={isHi ? qa.questionHi || qa.questionEn : qa.questionEn || qa.questionHi} inline />
                  </p>
                  <p className={`mt-1 pl-6 ${mutedClass}`}>
                    <span className={`font-bold ${t ? t.takeawaysHeading : 'text-emerald-700 dark:text-emerald-400'}`}>
                      Ans:{' '}
                    </span>
                    <MathRichText text={isHi ? qa.answerHi || qa.answerEn : qa.answerEn || qa.answerHi} inline />
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Practice MCQs */}
        {item.mcqs && item.mcqs.length > 0 && (
          <section
            id="ncert-mcqs"
            data-testid={isFullscreen ? 'ncert-fs-mcq-section' : undefined}
            className={`scroll-mt-24 rounded-xl border p-4 sm:p-5 ${sheetClass}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className={`font-display text-base font-bold ${headingClass}`}>
                {isHi ? `अभ्यास MCQs (${item.mcqs.length})` : `Practice MCQs (${item.mcqs.length})`}
              </h3>
              {onLaunchMock && (
                <button
                  type="button"
                  onClick={() => {
                    setReadingMode(false);
                    onLaunchMock(item);
                  }}
                  className="rounded-lg bg-[#007DA8] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#006589] cursor-pointer"
                >
                  {isHi ? 'Timed CBT Mock Test दें' : 'Start Timed CBT Mock'}
                </button>
              )}
            </div>
            <div className="mt-4 space-y-4">
              {item.mcqs.map((q, qIdx) => {
                const chosen = selectedAnswers[q.id];
                const answered = typeof chosen === 'number';
                const opts = isHi && q.optionsHi?.length ? q.optionsHi : q.optionsEn;
                return (
                  <div
                    key={q.id || qIdx}
                    className={`rounded-xl border p-3.5 ${subCardClass}`}
                  >
                    <p className={`text-sm font-semibold ${headingClass}`}>
                      <span className={`font-mono-tabular mr-1.5 ${accentClass}`}>{qIdx + 1}.</span>
                      <MathRichText text={isHi ? q.questionHi || q.questionEn : q.questionEn || q.questionHi} inline />
                    </p>
                    <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                      {opts.map((opt, oIdx) => {
                        const isSelected = chosen === oIdx;
                        const isRight = oIdx === q.correctIndex;
                        let style = t
                          ? t.optionBase
                          : 'border-slate-200 bg-white text-slate-800 hover:border-[#007DA8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
                        if (answered) {
                          if (isRight) {
                            style = t
                              ? t.optionCorrect
                              : 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200';
                          } else if (isSelected && !isRight) {
                            style = t
                              ? t.optionWrong
                              : 'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200';
                          }
                        }
                        return (
                          <button
                            key={oIdx}
                            type="button"
                            onClick={() => setSelectedAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                            className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${style}`}
                          >
                            <span className="font-mono-tabular mr-1.5 font-bold">
                              {String.fromCharCode(65 + oIdx)}.
                            </span>
                            <MathRichText text={opt} inline />
                          </button>
                        );
                      })}
                    </div>
                    {answered && (q.explanationHi || q.explanationEn) && (
                      <p className={`mt-2.5 text-xs leading-relaxed ${mutedClass}`}>
                        <strong className={t ? t.takeawaysHeading : 'text-emerald-700 dark:text-emerald-400'}>
                          {isHi ? 'व्याख्या: ' : 'Explanation: '}
                        </strong>
                        <MathRichText
                          text={isHi ? q.explanationHi || q.explanationEn : q.explanationEn || q.explanationHi}
                          inline
                        />
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </article>
    );
  };

  return (
    <div
      ref={inlineContainerRef}
      data-testid="ncert-textbook-reader"
      className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#0F172A] sm:p-6"
    >
      {/* Top Action Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#007DA8] dark:text-[#01E8FC]">
            <BookOpen className="h-4 w-4" />
            {isHi ? 'NCERT Textbook Format' : 'NCERT Textbook Format'}
          </span>
          {item.videoUrl && (
            <a
              href={item.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-700 dark:text-slate-200"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {isHi ? 'Video Class' : 'Video Class'}
            </a>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {ownerActions}
          {exportHtmlUrl && (
            <a
              href={exportHtmlUrl}
              download
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              {isHi ? 'Offline HTML' : 'Offline HTML'}
            </a>
          )}
          <button
            type="button"
            data-testid="enter-reading-mode-btn"
            onClick={() => {
              setScrollProgress(0);
              setReadingMode(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#007DA8] px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#006589] cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            {isHi ? 'Reading Mode' : 'Reading Mode'}
          </button>
        </div>
      </div>

      {renderArticleCanvas(false)}

      {/* Full-Screen Distraction-Free Reading Mode Overlay (Dark-Mode Isolated) */}
      {readingMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full-Screen Reading Mode"
          data-testid="ncert-fullscreen-reading-mode"
          data-reading-theme={readingTheme}
          className={`fixed inset-0 z-[90] flex flex-col ${fsTokens.canvas}`}
        >
          {/* Slim Top Reader Control Bar + Live Reading Progress Bar */}
          <div className={`sticky top-0 z-10 border-b backdrop-blur-md ${fsTokens.bar}`}>
            <div className={`h-1 w-full ${fsTokens.progressTrack}`}>
              <div
                className={`h-full transition-[width] duration-150 ${fsTokens.progressFill}`}
                style={{ width: `${scrollProgress}%` }}
              />
            </div>

            <div className="mx-auto flex max-w-4xl flex-col gap-2 px-3 py-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6 sm:py-2.5">
              <div className="flex w-full min-w-0 items-center justify-between gap-2 sm:w-auto sm:flex-1">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <BookOpen className={`h-4 w-4 shrink-0 ${fsTokens.accentText}`} />
                  <span className="truncate text-xs font-bold sm:text-sm">{title}</span>
                </div>
                <button
                  type="button"
                  data-testid="exit-reading-mode-btn-mobile"
                  onClick={() => {
                    setReadingMode(false);
                    setTocOpen(false);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer sm:hidden ${fsTokens.exitBtn}`}
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                  Exit
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {/* 3 Isolated Eye-Comfort Themes */}
                <div
                  role="group"
                  aria-label="Reading Background Theme"
                  className={`inline-flex items-center gap-0.5 rounded-lg border p-0.5 text-[11px] font-semibold ${fsTokens.controlGroup}`}
                >
                  <button
                    type="button"
                    data-testid="reading-theme-paper"
                    onClick={() => setReadingTheme('paper')}
                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 sm:px-2 cursor-pointer ${
                      readingTheme === 'paper' ? 'bg-[#007DA8] text-white' : fsTokens.controlInactive
                    }`}
                  >
                    <Sun className="h-3 w-3" />
                    Paper
                  </button>
                  <button
                    type="button"
                    data-testid="reading-theme-soft-grey"
                    onClick={() => setReadingTheme('soft_grey')}
                    className={`rounded-md px-1.5 py-1 sm:px-2 cursor-pointer whitespace-nowrap ${
                      readingTheme === 'soft_grey' ? 'bg-[#007DA8] text-white' : fsTokens.controlInactive
                    }`}
                  >
                    Soft Grey
                  </button>
                  <button
                    type="button"
                    data-testid="reading-theme-night"
                    onClick={() => setReadingTheme('night')}
                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 sm:px-2 cursor-pointer ${
                      readingTheme === 'night' ? 'bg-[#01E8FC] text-[#0F172A]' : fsTokens.controlInactive
                    }`}
                  >
                    <Moon className="h-3 w-3" />
                    Night
                  </button>
                </div>

                {/* Font Size A- / A+ */}
                <div
                  role="group"
                  aria-label="Reading Font Size"
                  className={`inline-flex items-center rounded-lg border p-0.5 text-[11px] font-bold ${fsTokens.controlGroup}`}
                >
                  <button
                    type="button"
                    data-testid="reading-font-dec"
                    aria-label="Decrease font size"
                    disabled={fontScale === 'sm'}
                    onClick={() => setFontScale((s) => stepReadingFontScale(s, -1))}
                    className={`rounded-md px-1.5 py-1 sm:px-2 cursor-pointer disabled:opacity-40 ${fsTokens.controlInactive}`}
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    data-testid="reading-font-inc"
                    aria-label="Increase font size"
                    disabled={fontScale === 'xl'}
                    onClick={() => setFontScale((s) => stepReadingFontScale(s, 1))}
                    className={`rounded-md px-1.5 py-1 sm:px-2 cursor-pointer disabled:opacity-40 ${fsTokens.controlInactive}`}
                  >
                    A+
                  </button>
                </div>

                {/* Language Switcher */}
                <div className={`inline-flex items-center rounded-lg border p-0.5 text-[11px] font-semibold ${fsTokens.controlGroup}`}>
                  {(['mix', 'hi', 'en'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLang(code)}
                      className={`rounded-md px-1.5 py-1 sm:px-2 cursor-pointer ${
                        lang === code ? 'bg-[#007DA8] text-white' : fsTokens.controlInactive
                      }`}
                    >
                      {code === 'mix' ? 'Mix' : code === 'hi' ? 'हिंदी' : 'EN'}
                    </button>
                  ))}
                </div>

                {/* Topics Jump Menu (In-Topic Sections + Chapter-Wide Sibling Topics) */}
                {(headings.length > 0 || (chapterTopics && chapterTopics.length > 1)) && (
                  <div className="relative">
                    <button
                      type="button"
                      data-testid="reading-mode-topics-btn"
                      onClick={() => setTocOpen((o) => !o)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold sm:px-2.5 sm:py-1.5 cursor-pointer ${fsTokens.controlGroup} ${fsTokens.controlInactive}`}
                    >
                      <List className="h-3.5 w-3.5" />
                      <span>Topics</span>
                      <ChevronDown className="h-3 w-3" />
                    </button>
                    {tocOpen && (
                      <div
                        data-testid="reading-mode-topics-menu"
                        className={`absolute right-0 top-full mt-1.5 max-h-[70vh] w-72 max-w-[85vw] overflow-y-auto rounded-xl border p-1.5 shadow-2xl ${fsTokens.dropdown}`}
                      >
                        {headings.length > 0 && (
                          <div className="pb-1">
                            <p className={`px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider ${fsTokens.muted}`}>
                              {isHi ? 'इस Topic के भाग' : 'Sections in this Topic'}
                            </p>
                            {headings.map((h) => (
                              <button
                                key={h.id}
                                type="button"
                                onClick={() => jumpToSection(h.id)}
                                className={`block w-full truncate rounded-lg px-3 py-2 text-left text-xs font-medium cursor-pointer ${fsTokens.dropdownItemHover}`}
                              >
                                {h.label}
                              </button>
                            ))}
                          </div>
                        )}
                        {chapterTopics && chapterTopics.length > 1 && onSelectChapterTopic && (
                          <div className={headings.length > 0 ? `mt-1 border-t pt-1 ${fsTokens.border}` : ''}>
                            <p className={`px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider ${fsTokens.accentText}`}>
                              {isHi ? 'पूरे Chapter के Topics' : 'All Chapter Topics'}
                            </p>
                            {chapterTopics.map((ct, idx) => {
                              const isCurrent = ct.slug === activeTopicSlug;
                              return (
                                <button
                                  key={ct.slug}
                                  type="button"
                                  onClick={() => {
                                    setTocOpen(false);
                                    onSelectChapterTopic(ct.slug);
                                  }}
                                  className={`flex w-full items-center gap-2 truncate rounded-lg px-3 py-2 text-left text-xs font-medium cursor-pointer ${
                                    isCurrent ? fsTokens.dropdownItemActive : fsTokens.dropdownItemHover
                                  }`}
                                >
                                  <span className="font-mono-tabular shrink-0 text-[11px] opacity-70">{idx + 1}.</span>
                                  <span className="truncate">{isHi ? ct.titleHi || ct.titleEn : ct.titleEn}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  data-testid="exit-reading-mode-btn"
                  onClick={() => {
                    setReadingMode(false);
                    setTocOpen(false);
                  }}
                  className={`hidden sm:inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${fsTokens.exitBtn}`}
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                  Exit
                </button>
              </div>
            </div>
          </div>

          {/* Scrollable Reading Canvas */}
          <div
            ref={modalScrollRef}
            onScroll={(e) => {
              const el = e.currentTarget as HTMLDivElement;
              persistProgress(el.scrollTop, el);
              const maxScroll = Math.max(el.scrollHeight - el.clientHeight, 1);
              setScrollProgress(Math.min(Math.max(Math.round((el.scrollTop / maxScroll) * 100), 0), 100));
            }}
            className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8"
          >
            <div className="mx-auto max-w-[78ch]">{renderArticleCanvas(true)}</div>
          </div>
        </div>
      )}
    </div>
  );
};
