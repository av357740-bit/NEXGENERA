import React, { useMemo } from 'react';
import katex from 'katex';
import type { PracticeMcqTable } from '../../shared/types';
import { sanitizeFigureSvg } from '../../shared/v24Rules';

interface MathSegment {
  type: 'text' | 'inline' | 'display';
  value: string;
}

/**
 * Splits prose containing LaTeX delimiters (`$$...$$`, `\[...\]`, `$...$`, `\(...\)`)
 * into clean segments while ignoring plain currency amounts like `₹500` or `$50` when unclosed.
 */
function tokenizeMathText(input: string): MathSegment[] {
  if (!input) return [];
  const regex = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)([^$\n]+?)(?<!\s)\$)/g;
  const segments: MathSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: input.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      segments.push({ type: 'display', value: token.slice(2, -2).trim() });
    } else if (token.startsWith('\\[') && token.endsWith('\\]')) {
      segments.push({ type: 'display', value: token.slice(2, -2).trim() });
    } else if (token.startsWith('\\(') && token.endsWith('\\)')) {
      segments.push({ type: 'inline', value: token.slice(2, -2).trim() });
    } else if (token.startsWith('$') && token.endsWith('$')) {
      const inner = token.slice(1, -1).trim();
      const nextChar = input[match.index + token.length] || '';
      // Guard against accidental plain currency ranges like "$10-$20" or "$50/$100"
      const looksLikeCurrencyRange = /^\d+(?:,\d{3})*(?:\.\d+)?(?:\s*[-/,]\s*|\s+(?:and|to|or)\s+.*)$/i.test(inner) && /\d/.test(nextChar);
      if (looksLikeCurrencyRange) {
        segments.push({ type: 'text', value: token });
      } else {
        segments.push({ type: 'inline', value: inner });
      }
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < input.length) {
    segments.push({ type: 'text', value: input.slice(lastIndex) });
  }
  return segments;
}

function renderKatexSafe(tex: string, displayMode: boolean): string | null {
  try {
    return katex.renderToString(tex, {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      trust: false,
      output: 'html',
    });
  } catch {
    return null;
  }
}

/**
 * Renders Hindi/English prose with crisp offline KaTeX LaTeX formulas (`$...$`, `$$...$$`, `\(...\)`, `\[...\]`).
 * Preserves multi-line structure cleanly without ever collapsing Maths/Reasoning into unreadable raw strings.
 */
export const MathRichText: React.FC<{
  text?: string | null;
  className?: string;
  inline?: boolean;
}> = ({ text, className = '', inline = false }) => {
  const rendered = useMemo(() => {
    const raw = String(text ?? '');
    if (!raw) return null;
    const segments = tokenizeMathText(raw);
    return segments.map((seg, idx) => {
      if (seg.type === 'text') {
        return <React.Fragment key={idx}>{seg.value}</React.Fragment>;
      }
      const html = renderKatexSafe(seg.value, seg.type === 'display');
      if (!html) {
        return (
          <code key={idx} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.9em] dark:bg-slate-800">
            {seg.value}
          </code>
        );
      }
      if (seg.type === 'display') {
        return (
          <span
            key={idx}
            className="my-1.5 block max-w-full overflow-x-auto py-0.5 text-center"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      }
      return (
        <span
          key={idx}
          className="inline-block align-middle"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    });
  }, [text]);

  if (!text) return null;
  if (inline) {
    return <span className={className}>{rendered}</span>;
  }
  return <span className={`whitespace-pre-line ${className}`}>{rendered}</span>;
};

/**
 * Renders CBT Figure-Based Questions cleanly for Reasoning (Mirror/Water Image, Paper Folding,
 * Venn Diagrams, Dice, Embedded Figures, Series) and Maths DI/Geometry (Inline SVG, Verified Image, or Table).
 */
export const QuestionFigureRenderer: React.FC<{
  question?: {
    figureSvg?: string;
    figureImageUrl?: string;
    figureAlt?: string;
    figureCaptionEn?: string;
    figureCaptionHi?: string;
    figureTable?: PracticeMcqTable;
  };
  isHi?: boolean;
  figureSvg?: string;
  figureImageUrl?: string;
  figureAlt?: string;
  figureCaption?: string;
  figureTable?: PracticeMcqTable;
  compact?: boolean;
}> = ({
  question,
  isHi = false,
  figureSvg: propSvg,
  figureImageUrl: propImageUrl,
  figureAlt: propAlt,
  figureCaption: propCaption,
  figureTable: propTable,
  compact = false,
}) => {
  const figureSvg = propSvg ?? question?.figureSvg;
  const figureImageUrl = propImageUrl ?? question?.figureImageUrl;
  const figureAlt = propAlt ?? question?.figureAlt;
  const figureCaption =
    propCaption ?? (isHi ? question?.figureCaptionHi || question?.figureCaptionEn : question?.figureCaptionEn || question?.figureCaptionHi);
  const figureTable = propTable ?? question?.figureTable;

  const safeSvg = useMemo(() => sanitizeFigureSvg(figureSvg), [figureSvg]);
  const hasImage = Boolean(figureImageUrl && (/^https?:\/\//i.test(figureImageUrl) || figureImageUrl.startsWith('/')));
  const hasTable = Boolean(figureTable && Array.isArray(figureTable.headers) && figureTable.headers.length > 0);

  if (!safeSvg && !hasImage && !hasTable) return null;

  return (
    <div
      data-testid="question-figure-box"
      className={`figure-box rounded-xl border border-slate-200 bg-slate-50/90 dark:border-slate-700/80 dark:bg-slate-900/70 ${
        compact ? 'my-2.5 p-2.5' : 'my-3.5 p-3.5 sm:p-4'
      }`}
    >
      {safeSvg && (
        <div
          className="mx-auto flex max-w-full items-center justify-center overflow-x-auto rounded-lg bg-white p-2.5 dark:bg-slate-950/90 [&>svg]:h-auto [&>svg]:max-h-[260px] [&>svg]:max-w-full"
          role="img"
          aria-label={figureAlt || figureCaption || 'Question diagram'}
          dangerouslySetInnerHTML={{ __html: safeSvg }}
        />
      )}

      {hasImage && (
        <div className={`${safeSvg ? 'mt-3' : ''} flex justify-center`}>
          <img
            src={figureImageUrl}
            alt={figureAlt || figureCaption || 'Question figure'}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="max-h-[280px] max-w-full rounded-lg border border-slate-200 bg-white object-contain dark:border-slate-700"
          />
        </div>
      )}

      {hasTable && figureTable && (
        <div className={`${safeSvg || hasImage ? 'mt-3' : ''} overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950`}>
          <table className="w-full min-w-[300px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100/90 dark:border-slate-700 dark:bg-slate-800/80">
                {figureTable.headers.map((h, hIdx) => (
                  <th
                    key={hIdx}
                    className="px-3 py-2 font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap"
                  >
                    <MathRichText text={h} inline />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {(figureTable.rows || []).map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50/80 dark:hover:bg-slate-900/50">
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-3 py-1.5 font-mono-tabular text-slate-700 dark:text-slate-200"
                    >
                      <MathRichText text={cell} inline />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {figureCaption && (
        <p className="mt-2 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <MathRichText text={figureCaption} inline />
        </p>
      )}
    </div>
  );
};
