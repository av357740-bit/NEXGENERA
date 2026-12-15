// shared/searchEngine.ts
import type {
  CurrentAffairPost,
  DynamicEntry,
  DynamicModule,
  ExplainerVideo,
  JobPost,
  SearchSuggestionItem,
} from './types';

export interface RankedSearchResult {
  query: string;
  tokens: string[];
  jobs: JobPost[];
  currentAffairs: CurrentAffairPost[];
  videos: ExplainerVideo[];
  dynamicEntries: DynamicEntry[];
  modules: DynamicEntry[];
  suggestions: SearchSuggestionItem[];
  totalCount: number;
}

const STOP_WORDS = new Set(['the', 'in', 'of', 'for', 'to', 'and', 'or', 'ka', 'ki', 'ke', 'se', 'on', 'at', 'by']);

export function tokenizeQuery(raw: string): string[] {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]+/gu, ' ')
    .trim();
  if (!cleaned) return [];
  const rawTokens = cleaned.split(/\s+/).filter(Boolean);
  const meaningful = rawTokens.filter((t) => t.length >= 2 || /^\d+$/.test(t));
  const filtered = meaningful.filter((t) => !STOP_WORDS.has(t));
  return filtered.length > 0 ? filtered : rawTokens;
}

function scoreFieldMatch(text: string | undefined, fullQuery: string, tokens: string[], weight: number): number {
  if (!text) return 0;
  const lower = text.toLowerCase();
  let score = 0;

  if (lower === fullQuery) score += weight * 6;
  else if (lower.startsWith(fullQuery)) score += weight * 4.5;
  else if (lower.includes(fullQuery)) score += weight * 3;

  let matchedTokens = 0;
  for (const tok of tokens) {
    if (lower.includes(tok)) {
      matchedTokens += 1;
      // Bonus for word-boundary startsWith match
      const idx = lower.indexOf(tok);
      if (idx === 0 || /[\s\-_/(]/.test(lower[idx - 1])) {
        score += weight * 1.4;
      } else {
        score += weight;
      }
    }
  }

  // Multi-word AND bonus: strongly prefer items matching ALL query tokens
  if (tokens.length > 1 && matchedTokens === tokens.length) {
    score += weight * 3.2;
  }

  return score;
}

/**
 * Tokenized multi-word weighted search + Google-style live autocomplete suggestions (2-5 rows).
 */
export function runPortalSearch(params: {
  query: string;
  jobs: JobPost[];
  currentAffairs: CurrentAffairPost[];
  videos: ExplainerVideo[];
  dynamicEntries: DynamicEntry[];
  modules?: DynamicModule[];
  limitPerSection?: number;
}): RankedSearchResult {
  const fullQuery = String(params.query || '').trim().toLowerCase();
  const tokens = tokenizeQuery(fullQuery);
  const limit = Math.min(Math.max(params.limitPerSection || 12, 4), 30);

  if (!fullQuery || tokens.length === 0) {
    return {
      query: fullQuery,
      tokens: [],
      jobs: [],
      currentAffairs: [],
      videos: [],
      dynamicEntries: [],
      modules: [],
      suggestions: [],
      totalCount: 0,
    };
  }

  const scoredJobs = params.jobs
    .map((j) => {
      const score =
        scoreFieldMatch(j.titleEn, fullQuery, tokens, 10) +
        scoreFieldMatch(j.titleHi, fullQuery, tokens, 9) +
        scoreFieldMatch(j.organizationEn, fullQuery, tokens, 7) +
        scoreFieldMatch(j.organizationHi, fullQuery, tokens, 6) +
        scoreFieldMatch(j.state, fullQuery, tokens, 6) +
        scoreFieldMatch(j.category, fullQuery, tokens, 5) +
        scoreFieldMatch(j.type.replace(/_/g, ' '), fullQuery, tokens, 5) +
        scoreFieldMatch(j.advtNo, fullQuery, tokens, 6) +
        scoreFieldMatch(j.qualification, fullQuery, tokens, 4) +
        scoreFieldMatch(j.summaryEn, fullQuery, tokens, 3) +
        scoreFieldMatch(j.summaryHi, fullQuery, tokens, 3);
      return { item: j, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.item.updatedAt.localeCompare(a.item.updatedAt));

  const scoredCa = params.currentAffairs
    .map((c) => {
      const score =
        scoreFieldMatch(c.headlineEn, fullQuery, tokens, 10) +
        scoreFieldMatch(c.headlineHi, fullQuery, tokens, 9) +
        scoreFieldMatch(c.category, fullQuery, tokens, 6) +
        scoreFieldMatch((c.examTags || []).join(' '), fullQuery, tokens, 6) +
        scoreFieldMatch(c.date, fullQuery, tokens, 5) +
        scoreFieldMatch(c.summaryEn, fullQuery, tokens, 4) +
        scoreFieldMatch(c.summaryHi, fullQuery, tokens, 4) +
        scoreFieldMatch((c.keyTakeawaysEn || []).join(' '), fullQuery, tokens, 2);
      return { item: c, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.item.date.localeCompare(a.item.date));

  const scoredVideos = params.videos
    .map((v) => {
      const score =
        scoreFieldMatch(v.titleEn, fullQuery, tokens, 10) +
        scoreFieldMatch(v.titleHi, fullQuery, tokens, 9) +
        scoreFieldMatch(v.topic, fullQuery, tokens, 6) +
        scoreFieldMatch(v.summaryEn, fullQuery, tokens, 4) +
        scoreFieldMatch(v.summaryHi, fullQuery, tokens, 4);
      return { item: v, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.item.updatedAt.localeCompare(a.item.updatedAt));

  const moduleTitleMap = new Map((params.modules || []).map((m) => [m.key, m.titleEn]));
  const scoredModules = params.dynamicEntries
    .map((d) => {
      const modTitle = moduleTitleMap.get(d.moduleKey) || d.moduleKey;
      const score =
        scoreFieldMatch(d.titleEn, fullQuery, tokens, 10) +
        scoreFieldMatch(d.titleHi, fullQuery, tokens, 9) +
        scoreFieldMatch(modTitle, fullQuery, tokens, 6) +
        scoreFieldMatch(d.summaryEn, fullQuery, tokens, 4) +
        scoreFieldMatch(d.summaryHi, fullQuery, tokens, 4);
      return { item: d, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.item.updatedAt.localeCompare(a.item.updatedAt));

  // Build Google-style live autocomplete suggestions (top 5 distinct, high-relevance rows across sections)
  const rawSuggestions: SearchSuggestionItem[] = [];
  for (const s of scoredJobs.slice(0, 4)) {
    rawSuggestions.push({
      id: `sug_job_${s.item.id}`,
      text: s.item.titleEn,
      subtext: `${s.item.organizationEn} · ${s.item.state}`,
      category: 'job',
      url: `/jobs/${s.item.slug}`,
      score: s.score,
    });
  }
  for (const s of scoredCa.slice(0, 4)) {
    rawSuggestions.push({
      id: `sug_ca_${s.item.id}`,
      text: s.item.headlineEn,
      subtext: `Subjects · ${s.item.category} · ${s.item.date}`,
      category: 'current_affair',
      url: `/current-affairs/${s.item.slug}`,
      score: s.score,
    });
  }
  for (const s of scoredVideos.slice(0, 2)) {
    rawSuggestions.push({
      id: `sug_vid_${s.item.id}`,
      text: s.item.titleEn,
      subtext: `Videos · ${s.item.topic} · ${s.item.duration}`,
      category: 'video',
      url: `/videos/${s.item.slug}`,
      score: s.score,
    });
  }
  for (const s of scoredModules.slice(0, 2)) {
    rawSuggestions.push({
      id: `sug_mod_${s.item.id}`,
      text: s.item.titleEn,
      subtext: `Module · ${moduleTitleMap.get(s.item.moduleKey) || s.item.moduleKey}`,
      category: 'module',
      url: `/m/${s.item.moduleKey}/${s.item.slug}`,
      score: s.score,
    });
  }

  const seenText = new Set<string>();
  const suggestions = rawSuggestions
    .sort((a, b) => b.score - a.score)
    .filter((item) => {
      const k = item.text.toLowerCase();
      if (seenText.has(k)) return false;
      seenText.add(k);
      return true;
    })
    .slice(0, 5);

  const jobs = scoredJobs.slice(0, limit).map((x) => x.item);
  const currentAffairs = scoredCa.slice(0, limit).map((x) => x.item);
  const videos = scoredVideos.slice(0, limit).map((x) => x.item);
  const modules = scoredModules.slice(0, limit).map((x) => x.item);

  return {
    query: fullQuery,
    tokens,
    jobs,
    currentAffairs,
    videos,
    dynamicEntries: modules,
    modules,
    suggestions,
    totalCount: scoredJobs.length + scoredCa.length + scoredVideos.length + scoredModules.length,
  };
}
