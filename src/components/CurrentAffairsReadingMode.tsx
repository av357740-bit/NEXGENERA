import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Compass,
  ExternalLink,
  List,
  Minimize2,
  Moon,
  Sun,
  User,
  XCircle,
} from 'lucide-react';
import { formatReadableDigestDate } from '../../shared/currentAffairs';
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
} from '../../shared/readingThemes';
import type { CurrentAffairPost } from '../../shared/types';
import { isHindiLike, useApp } from '../context/AppContext';
import { CaArticlePhoto } from './CaTemplateBanner';

export interface CurrentAffairsReadingModeProps {
  open: boolean;
  onClose: () => void;
  articles: CurrentAffairPost[];
  headingTitle?: string;
  initialReadBoth?: boolean;
}

export const CurrentAffairsReadingMode: React.FC<CurrentAffairsReadingModeProps> = ({
  open,
  onClose,
  articles,
  headingTitle,
  initialReadBoth = false,
}) => {
  const { lang, setLang } = useApp();
  const isHi = isHindiLike(lang);
  const [readingTheme, setReadingTheme] = useState<ReadingThemeMode>(loadSavedReadingTheme);
  const [fontScale, setFontScale] = useState<ReadingFontScale>(loadSavedReadingFont);
  const [bilingualBoth, setBilingualBoth] = useState<boolean>(initialReadBoth);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setBilingualBoth(initialReadBoth);
  }, [initialReadBoth]);

  useEffect(() => {
    saveReadingTheme(readingTheme);
  }, [readingTheme]);

  useEffect(() => {
    saveReadingFont(fontScale);
  }, [fontScale]);

  useEffect(() => {
    if (!open) return;
    setScrollProgress(0);
    setJumpOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || articles.length === 0) return null;

  const tokens = getReadingThemeTokens(readingTheme);
  const fontClass = getReadingFontClass(fontScale);
  const showEnglish = bilingualBoth || lang === 'en';
  const showHindi = bilingualBoth || isHi;

  const headerLabel =
    headingTitle ||
    (articles.length === 1
      ? isHi
        ? articles[0].headlineHi || articles[0].headlineEn
        : articles[0].headlineEn
      : isHi
        ? `करंट अफेयर्स रीडिंग मोड (${articles.length} लेख)`
        : `Current Affairs Reading Mode (${articles.length} Articles)`);

  const handleScroll = (el: HTMLDivElement) => {
    const maxScroll = Math.max(el.scrollHeight - el.clientHeight, 1);
    const pct = Math.min(Math.max(Math.round((el.scrollTop / maxScroll) * 100), 0), 100);
    setScrollProgress(pct);
  };

  const jumpToArticle = (index: number) => {
    setJumpOpen(false);
    const target = scrollContainerRef.current?.querySelector(`#ca-rm-article-${index}`);
    if (target && typeof (target as HTMLElement).scrollIntoView === 'function') {
      (target as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Current Affairs Full-Screen Reading Mode"
      data-testid="ca-fullscreen-reading-mode"
      data-reading-theme={readingTheme}
      className={`fixed inset-0 z-[90] flex flex-col ${tokens.canvas}`}
    >
      {/* Slim Top Control Bar + Live Reading Progress */}
      <div className={`sticky top-0 z-20 border-b backdrop-blur-md ${tokens.bar}`}>
        <div className={`h-1 w-full ${tokens.progressTrack}`}>
          <div
            className={`h-full transition-[width] duration-150 ${tokens.progressFill}`}
            style={{ width: `${scrollProgress}%` }}
          />
        </div>

        <div className="mx-auto flex max-w-4xl flex-col gap-2 px-3 py-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6 sm:py-2.5">
          <div className="flex w-full min-w-0 items-center justify-between gap-2 sm:w-auto sm:flex-1">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <BookOpen className={`h-4 w-4 shrink-0 ${tokens.accentText}`} />
              <span className="truncate text-xs font-bold sm:text-sm">{headerLabel}</span>
            </div>
            <button
              type="button"
              data-testid="ca-exit-reading-mode-btn-mobile"
              onClick={onClose}
              className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer sm:hidden ${tokens.exitBtn}`}
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span>Exit</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* 3 Isolated Eye-Comfort Themes */}
            <div
              role="group"
              aria-label="Reading Background Theme"
              className={`inline-flex items-center gap-0.5 rounded-lg border p-0.5 text-[11px] font-semibold ${tokens.controlGroup}`}
            >
              <button
                type="button"
                data-testid="ca-reading-theme-paper"
                onClick={() => setReadingTheme('paper')}
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 sm:px-2 cursor-pointer ${
                  readingTheme === 'paper' ? 'bg-[#007DA8] text-white' : tokens.controlInactive
                }`}
              >
                <Sun className="h-3 w-3" />
                <span>Paper</span>
              </button>
              <button
                type="button"
                data-testid="ca-reading-theme-soft-grey"
                onClick={() => setReadingTheme('soft_grey')}
                className={`rounded-md px-1.5 py-1 sm:px-2 cursor-pointer whitespace-nowrap ${
                  readingTheme === 'soft_grey' ? 'bg-[#007DA8] text-white' : tokens.controlInactive
                }`}
              >
                Soft Grey
              </button>
              <button
                type="button"
                data-testid="ca-reading-theme-night"
                onClick={() => setReadingTheme('night')}
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 sm:px-2 cursor-pointer ${
                  readingTheme === 'night' ? 'bg-[#01E8FC] text-[#0F172A]' : tokens.controlInactive
                }`}
              >
                <Moon className="h-3 w-3" />
                <span>Night</span>
              </button>
            </div>

            {/* Font Size A- / A+ */}
            <div
              role="group"
              aria-label="Reading Font Size"
              className={`inline-flex items-center rounded-lg border p-0.5 text-[11px] font-bold ${tokens.controlGroup}`}
            >
              <button
                type="button"
                data-testid="ca-reading-font-dec"
                aria-label="Decrease font size"
                disabled={fontScale === 'sm'}
                onClick={() => setFontScale((s) => stepReadingFontScale(s, -1))}
                className={`rounded-md px-1.5 py-1 sm:px-2 cursor-pointer disabled:opacity-40 ${tokens.controlInactive}`}
              >
                A-
              </button>
              <button
                type="button"
                data-testid="ca-reading-font-inc"
                aria-label="Increase font size"
                disabled={fontScale === 'xl'}
                onClick={() => setFontScale((s) => stepReadingFontScale(s, 1))}
                className={`rounded-md px-1.5 py-1 sm:px-2 cursor-pointer disabled:opacity-40 ${tokens.controlInactive}`}
              >
                A+
              </button>
            </div>

            {/* Language + Bilingual Toggle */}
            <div
              className={`inline-flex items-center rounded-lg border p-0.5 text-[11px] font-semibold ${tokens.controlGroup}`}
            >
              {(['mix', 'hi', 'en'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setBilingualBoth(false);
                    setLang(code);
                  }}
                  className={`rounded-md px-1.5 py-1 sm:px-2 cursor-pointer ${
                    !bilingualBoth && lang === code ? 'bg-[#007DA8] text-white' : tokens.controlInactive
                  }`}
                >
                  {code === 'mix' ? 'Mix' : code === 'hi' ? 'हिंदी' : 'EN'}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setBilingualBoth((b) => !b)}
                className={`rounded-md px-1.5 py-1 sm:px-2 cursor-pointer ${
                  bilingualBoth ? 'bg-[#007DA8] text-white' : tokens.controlInactive
                }`}
              >
                Both
              </button>
            </div>

            {/* Multi-Article Jump Drawer (#1..#N) */}
            {articles.length > 1 && (
              <div className="relative">
                <button
                  type="button"
                  data-testid="ca-reading-articles-btn"
                  onClick={() => setJumpOpen((o) => !o)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold sm:px-2.5 sm:py-1.5 cursor-pointer ${tokens.controlGroup} ${tokens.controlInactive}`}
                >
                  <List className="h-3.5 w-3.5" />
                  <span>#{articles.length}</span>
                  <ChevronDown className="h-3 w-3" />
                </button>
                {jumpOpen && (
                  <div
                    data-testid="ca-reading-articles-menu"
                    className={`absolute right-0 top-full mt-1.5 max-h-[70vh] w-72 max-w-[85vw] overflow-y-auto rounded-xl border p-1.5 shadow-2xl ${tokens.dropdown}`}
                  >
                    <p className={`px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider ${tokens.muted}`}>
                      {isHi ? `सभी ${articles.length} लेखों पर जाएँ` : `Jump to Any of ${articles.length} Articles`}
                    </p>
                    {articles.map((art, idx) => (
                      <button
                        key={art.id}
                        type="button"
                        onClick={() => jumpToArticle(idx)}
                        className={`flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium cursor-pointer ${tokens.dropdownItemHover}`}
                      >
                        <span className={`font-mono-tabular shrink-0 font-bold ${tokens.accentText}`}>
                          #{idx + 1}
                        </span>
                        <span className="line-clamp-2 break-words">
                          {isHi ? art.headlineHi || art.headlineEn : art.headlineEn}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              data-testid="ca-exit-reading-mode-btn"
              onClick={onClose}
              className={`hidden sm:inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${tokens.exitBtn}`}
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span>Exit</span>
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable Reading Canvas */}
      <div
        ref={scrollContainerRef}
        onScroll={(e) => handleScroll(e.currentTarget)}
        className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8"
      >
        <div className="mx-auto max-w-[78ch] space-y-10">
          {articles.map((post, idx) => {
            const readableDate = formatReadableDigestDate(post.date, lang === 'en' ? 'en' : 'hi');
            const takeaways =
              showHindi && !showEnglish && post.keyTakeawaysHi?.length
                ? post.keyTakeawaysHi
                : post.keyTakeawaysEn || post.keyTakeawaysHi || [];
            const staticGk =
              showHindi && !showEnglish && post.staticGkHi?.length
                ? post.staticGkHi
                : post.staticGkEn?.length
                  ? post.staticGkEn
                  : post.staticGkHi || [];

            return (
              <article
                key={post.id}
                id={`ca-rm-article-${idx}`}
                className={`scroll-mt-24 space-y-5 ${
                  idx > 0 ? `border-t pt-8 ${tokens.border}` : ''
                }`}
              >
                <header className={`border-b pb-4 ${tokens.border}`}>
                  <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold ${tokens.muted}`}>
                    {articles.length > 1 && (
                      <span className={`font-mono-tabular font-extrabold ${tokens.accentText}`}>
                        #{idx + 1} / {articles.length}
                      </span>
                    )}
                    <span className={`font-bold ${tokens.accentText}`}>{post.category}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 font-mono-tabular">
                      <Calendar className="h-3.5 w-3.5" />
                      {readableDate}
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <User className="h-3.5 w-3.5" />
                      {isHi ? post.authorNameHi || 'प्रवेज अहमद' : post.authorName || 'Pravej Ahmad'}
                    </span>
                    {post.examTags.length > 0 && (
                      <>
                        <span>·</span>
                        <span className="break-words">{post.examTags.join(', ')}</span>
                      </>
                    )}
                  </p>

                  <h1 className={`mt-2 font-display text-2xl font-extrabold leading-snug sm:text-[1.75rem] ${tokens.heading}`}>
                    {showEnglish ? post.headlineEn : post.headlineHi || post.headlineEn}
                  </h1>
                  {bilingualBoth && post.headlineHi && post.headlineHi !== post.headlineEn && (
                    <p className={`mt-1.5 font-display text-lg font-bold ${tokens.prose}`}>{post.headlineHi}</p>
                  )}
                </header>

                {/* Related News Photo */}
                <figure className={`overflow-hidden rounded-xl border p-2 ${tokens.figureBox}`}>
                  <CaArticlePhoto
                    imageUrl={post.imageUrl}
                    imageAlt={post.imageAlt || post.headlineEn}
                    imageOverlayText={post.imageOverlayText}
                    category={post.category}
                    headline={isHi ? post.headlineHi || post.headlineEn : post.headlineEn}
                    date={post.date}
                  />
                  {post.imageCaption && (
                    <figcaption className={`mt-2 text-xs italic ${tokens.muted}`}>
                      {post.imageCaption}
                      {post.imageEventYear ? ` (${post.imageEventYear})` : ''}
                    </figcaption>
                  )}
                </figure>

                {/* Summary */}
                <div className={`space-y-3 font-medium ${fontClass} ${tokens.prose}`}>
                  {showEnglish && post.summaryEn && <p>{post.summaryEn}</p>}
                  {showHindi && (post.summaryHi || !showEnglish) && <p>{post.summaryHi || post.summaryEn}</p>}
                </div>

                {/* Detailed Analysis */}
                {(post.analysisEn || post.analysisHi) && (
                  <section className={`border-t pt-5 ${tokens.border}`}>
                    <h2 className={`flex items-center gap-2 font-display text-lg font-bold ${tokens.subHeading}`}>
                      <BookOpen className="h-4 w-4" />
                      <span>{isHi ? 'विस्तृत परीक्षा विश्लेषण' : 'Detailed News Analysis'}</span>
                    </h2>
                    <div className={`mt-3 space-y-3 whitespace-pre-line ${fontClass} ${tokens.prose}`}>
                      {showEnglish && post.analysisEn && <p>{post.analysisEn}</p>}
                      {showHindi && (post.analysisHi || !showEnglish) && <p>{post.analysisHi || post.analysisEn}</p>}
                    </div>
                  </section>
                )}

                {/* Key Exam Takeaways */}
                {takeaways.length > 0 && (
                  <section className={`rounded-xl border p-4 sm:p-5 ${tokens.takeawaysBox}`}>
                    <h2 className={`font-display text-base font-bold ${tokens.takeawaysHeading}`}>
                      {isHi ? 'प्रमुख परीक्षा बिंदु (Key Takeaways)' : 'Key Exam Takeaways'}
                    </h2>
                    <ul className={`mt-3 space-y-2 ${fontClass} ${tokens.prose}`}>
                      {takeaways.map((point, pIdx) => (
                        <li key={pIdx} className="flex items-start gap-2.5">
                          <CheckCircle2 className={`mt-1 h-4 w-4 shrink-0 ${tokens.takeawaysIcon}`} />
                          <span>
                            {point}
                            {bilingualBoth &&
                              post.keyTakeawaysHi?.[pIdx] &&
                              post.keyTakeawaysHi[pIdx] !== point && (
                                <span className={`mt-0.5 block text-sm ${tokens.muted}`}>
                                  {post.keyTakeawaysHi[pIdx]}
                                </span>
                              )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {/* Static GK */}
                {staticGk.length > 0 && (
                  <section className={`rounded-xl border p-4 sm:p-5 ${tokens.staticGkBox}`}>
                    <h2 className={`font-display text-base font-bold ${tokens.staticGkHeading}`}>
                      {isHi ? 'स्टैटिक जीके व महत्वपूर्ण तथ्य (Static GK)' : 'Static GK & Background Facts'}
                    </h2>
                    <ul className={`mt-3 space-y-2 ${fontClass} ${tokens.prose}`}>
                      {staticGk.map((fact, gIdx) => (
                        <li key={gIdx} className="flex items-start gap-2.5">
                          <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-current ${tokens.staticGkHeading}`} />
                          <span>{fact}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {/* Prelims / Mains Exam Angle */}
                {(post.examAngleEn || post.examAngleHi) && (
                  <section className={`rounded-xl border p-4 sm:p-5 ${tokens.examAngleBox}`}>
                    <h2 className={`flex items-center gap-2 font-display text-base font-bold ${tokens.examAngleHeading}`}>
                      <Compass className="h-4 w-4" />
                      <span>{isHi ? 'प्रिलिम्स एवं मेन्स परीक्षा दृष्टिकोण' : 'Prelims & Mains Exam Angle'}</span>
                    </h2>
                    <p className={`mt-2 ${fontClass} ${tokens.prose}`}>
                      {showHindi && !showEnglish ? post.examAngleHi || post.examAngleEn : post.examAngleEn}
                    </p>
                    {bilingualBoth && post.examAngleHi && post.examAngleHi !== post.examAngleEn && (
                      <p className={`mt-2 ${fontClass} ${tokens.muted}`}>{post.examAngleHi}</p>
                    )}
                  </section>
                )}

                {/* Verified Source */}
                {post.sourceUrl && (
                  <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs ${tokens.sheet}`}>
                    <span className={tokens.muted}>
                      {isHi ? 'सत्यापित स्रोत:' : 'Verified Source:'}{' '}
                      <strong className={tokens.heading}>{post.sourceName}</strong>
                    </span>
                    <a
                      href={post.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1 font-bold hover:underline ${tokens.accentText}`}
                    >
                      <span>{isHi ? 'आधिकारिक पृष्ठ खोलें' : 'Open Official Reference'}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}

                {/* Practice MCQs */}
                {post.mcqs.length > 0 && (
                  <section className={`rounded-xl border p-4 sm:p-5 ${tokens.sheet}`}>
                    <h2 className={`font-display text-base font-bold ${tokens.heading}`}>
                      {isHi
                        ? `अभ्यास प्रश्न (Practice MCQs — ${post.mcqs.length})`
                        : `Practice MCQs (${post.mcqs.length} Questions)`}
                    </h2>
                    <div className="mt-4 space-y-4">
                      {post.mcqs.map((mcq, qIdx) => {
                        const ansKey = `${post.id}:${mcq.id || qIdx}`;
                        const picked = answers[ansKey];
                        const answered = typeof picked === 'number';
                        const opts = isHi && mcq.optionsHi?.length ? mcq.optionsHi : mcq.optionsEn;
                        return (
                          <div key={ansKey} className={`rounded-xl border p-3.5 ${tokens.subCard}`}>
                            <p className={`text-sm font-bold ${tokens.heading}`}>
                              Q{qIdx + 1}. {isHi ? mcq.questionHi || mcq.questionEn : mcq.questionEn}
                            </p>
                            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                              {opts.map((opt, oIdx) => {
                                const isCorrect = oIdx === mcq.correctIndex;
                                const isChosen = picked === oIdx;
                                let cls = tokens.optionBase;
                                if (answered) {
                                  if (isCorrect) cls = tokens.optionCorrect;
                                  else if (isChosen) cls = tokens.optionWrong;
                                }
                                return (
                                  <button
                                    key={oIdx}
                                    type="button"
                                    disabled={answered}
                                    onClick={() => setAnswers((prev) => ({ ...prev, [ansKey]: oIdx }))}
                                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                                  >
                                    <span>
                                      <strong className="mr-1.5 font-mono-tabular">
                                        ({String.fromCharCode(65 + oIdx)})
                                      </strong>
                                      {opt}
                                    </span>
                                    {answered && isCorrect && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
                                    {answered && isChosen && !isCorrect && <XCircle className="h-4 w-4 shrink-0 text-rose-600" />}
                                  </button>
                                );
                              })}
                            </div>
                            {answered && (mcq.explanationHi || mcq.explanationEn) && (
                              <p className={`mt-2.5 text-xs leading-relaxed ${tokens.muted}`}>
                                <strong className={tokens.heading}>
                                  {isHi ? 'व्याख्या: ' : 'Explanation: '}
                                </strong>
                                {isHi ? mcq.explanationHi || mcq.explanationEn : mcq.explanationEn}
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
          })}
        </div>
      </div>
    </div>
  );
};
