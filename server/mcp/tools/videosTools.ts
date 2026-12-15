import type { ContentStatus, VideoChapter } from '../../../shared/types';
import {
  normalizeAiModelName,
  parseVideoUrl,
  sanitizeStringArray,
  sanitizeText,
  sanitizeUrl,
} from '../../../shared/utils';
import { findDuplicateVideo } from '../../services/dedupService';
import { type McpToolBundle, requireMasterDev, sortNewestFirst } from './types';

function sanitizeChapter(raw: Record<string, unknown>): VideoChapter {
  const time = sanitizeText(raw.time || '00:00', 20);
  const titleEn = sanitizeText(raw.titleEn, 160);
  if (!titleEn) throw new Error('Video chapter requires titleEn.');
  let seconds = Number(raw.seconds);
  if (!Number.isFinite(seconds) || seconds < 0) {
    const parts = time.split(':').map(Number);
    seconds = parts.length === 2 && parts.every(Number.isFinite) ? parts[0] * 60 + parts[1] : 0;
  }
  return {
    time,
    seconds: Math.max(0, Math.round(seconds)),
    titleEn,
    titleHi: sanitizeText(raw.titleHi || titleEn, 200),
  };
}

export const videosToolsBundle: McpToolBundle = {
  definitions: [
    {
      name: 'video_list_all',
      description: 'List Explainer Videos newest-first with optional topic, status, and limit filters.',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: {
          topic: { type: 'string' },
          status: { type: 'string', enum: ['all', 'published', 'draft', 'archived'] },
          limit: { type: 'number' },
        },
      },
    },
    {
      name: 'video_get_detail',
      description: 'Fetch full Explainer Video record including chapters, bilingual written notes, and cross-linked slugs.',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: { identifier: { type: 'string' } },
        required: ['identifier'],
      },
    },
    {
      name: 'video_check_duplicate',
      description: 'Check if a YouTube/Vimeo video URL or normalized videoId already exists in the portal.',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: { videoUrl: { type: 'string' }, slug: { type: 'string' } },
        required: ['videoUrl'],
      },
    },
    {
      name: 'video_get_topic_stats',
      description: 'Return video counts grouped by topic, provider, status, total chapters, and written notes coverage.',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'video_publish_or_update',
      description: 'Publish or safely merge-update an Explainer Video with YouTube/Vimeo embed normalization, chapters, and written notes.',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          videoUrl: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          topic: { type: 'string' },
          duration: { type: 'string' },
          thumbnailUrl: { type: 'string' },
          writtenNotesEn: { type: 'array' },
          writtenNotesHi: { type: 'array' },
          chapters: { type: 'array' },
          relatedJobSlugs: { type: 'array' },
          relatedCurrentAffairSlugs: { type: 'array' },
          pinned: { type: 'boolean' },
        },
        required: ['videoUrl', 'titleEn'],
      },
    },
    {
      name: 'video_bulk_publish',
      description: 'Batch publish or update up to 15 Explainer Videos in one tool call.',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          videos: { type: 'array', description: 'Array of explainer video objects (max 15).' },
        },
        required: ['videos'],
      },
    },
    {
      name: 'video_update_metadata',
      description: 'Patch videoUrl, topic, duration, or thumbnailUrl on an existing Explainer Video.',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          videoUrl: { type: 'string' },
          topic: { type: 'string' },
          duration: { type: 'string' },
          thumbnailUrl: { type: 'string' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'video_update_bilingual_copy',
      description: 'Update English & Hindi titles and summaries on an Explainer Video.',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'video_pin_or_feature',
      description: 'Pin or unpin a featured Explainer Video to the top of the Videos page and Home hub.',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          pinned: { type: 'boolean' },
        },
        required: ['identifier', 'pinned'],
      },
    },
    {
      name: 'video_add_chapter',
      description: 'Add a timestamped bilingual chapter (auto-sorted by seconds) to an Explainer Video.',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          time: { type: 'string', description: 'e.g. 04:30' },
          seconds: { type: 'number' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
        },
        required: ['identifier', 'time', 'titleEn'],
      },
    },
    {
      name: 'video_replace_chapters',
      description: 'Replace the complete chapter timeline (max 20) on an Explainer Video.',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          chapters: { type: 'array' },
        },
        required: ['identifier', 'chapters'],
      },
    },
    {
      name: 'video_remove_chapter',
      description: 'Remove a chapter by 0-based index or timestamp string from an Explainer Video.',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          index: { type: 'number' },
          time: { type: 'string' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'video_add_written_notes',
      description: 'Append bilingual study notes bullets to an Explainer Video (max 20).',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          writtenNotesEn: { type: 'array' },
          writtenNotesHi: { type: 'array' },
        },
        required: ['identifier', 'writtenNotesEn'],
      },
    },
    {
      name: 'video_replace_written_notes',
      description: 'Replace all bilingual written study notes on an Explainer Video.',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          writtenNotesEn: { type: 'array' },
          writtenNotesHi: { type: 'array' },
        },
        required: ['identifier', 'writtenNotesEn'],
      },
    },
    {
      name: 'video_link_related_jobs',
      description: 'Set or append related Job slugs shown under an Explainer Video.',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          jobSlugs: { type: 'array' },
          mode: { type: 'string', enum: ['replace', 'append'] },
        },
        required: ['identifier', 'jobSlugs'],
      },
    },
    {
      name: 'video_link_related_current_affairs',
      description: 'Set or append related Current Affairs slugs shown under an Explainer Video.',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          currentAffairSlugs: { type: 'array' },
          mode: { type: 'string', enum: ['replace', 'append'] },
        },
        required: ['identifier', 'currentAffairSlugs'],
      },
    },
    {
      name: 'video_audit_missing_assets',
      description: 'Audit videos for missing chapters, missing Hindi notes, missing thumbnails, or missing cross-links.',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: { includeDrafts: { type: 'boolean' } },
      },
    },
    {
      name: 'video_set_status',
      description: 'Change Explainer Video status (draft/archived for Content AI; published requires Master Dev).',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          status: { type: 'string', enum: ['published', 'draft', 'archived'] },
        },
        required: ['identifier', 'status'],
      },
    },
    {
      name: 'video_get_revision_history',
      description: 'Inspect saved revision snapshots for an Explainer Video.',
      tier: 'content_ai',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: {
          identifier: { type: 'string' },
          limit: { type: 'number' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'video_rollback_revision',
      description: 'MASTER DEV ONLY: Roll back an Explainer Video to an earlier revision.',
      tier: 'master_dev',
      section: 'videos',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          revisionId: { type: 'string' },
        },
        required: ['identifier'],
      },
    },
  ],
  handlers: {
    video_list_all(args, { store }) {
      const topic = String(args.topic || '').trim().toLowerCase();
      const status = String(args.status || 'all');
      const limit = Math.min(Math.max(Number(args.limit) || 20, 1), 50);
      let list = sortNewestFirst(store.getAllVideos(true));
      if (status !== 'all') list = list.filter((v) => v.status === status);
      if (topic) list = list.filter((v) => v.topic.toLowerCase() === topic);
      return {
        total: list.length,
        items: list.slice(0, limit).map((v) => ({
          id: v.id,
          slug: v.slug,
          topic: v.topic,
          duration: v.duration,
          titleEn: v.titleEn,
          titleHi: v.titleHi,
          status: v.status,
          pinned: Boolean(v.pinned),
          chaptersCount: v.chapters.length,
          notesCount: v.writtenNotesEn.length,
          updatedAt: v.updatedAt,
        })),
      };
    },
    video_get_detail(args, { store }) {
      const id = sanitizeText(args.identifier, 140);
      const video = store.getAllVideos(true).find((v) => v.id === id || v.slug === id);
      if (!video) throw new Error(`Video not found: ${id}`);
      return { ok: true, video };
    },
    video_check_duplicate(args, { store }) {
      const safeUrl = sanitizeUrl(args.videoUrl);
      const parsed = parseVideoUrl(safeUrl);
      const dup = findDuplicateVideo(store.getAllVideos(true), {
        slug: args.slug as string | undefined,
        videoUrl: safeUrl,
        videoId: parsed.videoId,
      });
      return dup
        ? { duplicateFound: true, match: { id: dup.id, slug: dup.slug, titleEn: dup.titleEn, videoId: dup.videoId } }
        : { duplicateFound: false, match: null };
    },
    video_get_topic_stats(_args, { store }) {
      const all = store.getAllVideos(true);
      const byTopic: Record<string, number> = {};
      const byProvider: Record<string, number> = {};
      let totalChapters = 0;
      let withNotes = 0;
      for (const v of all) {
        byTopic[v.topic] = (byTopic[v.topic] || 0) + 1;
        byProvider[v.provider] = (byProvider[v.provider] || 0) + 1;
        totalChapters += v.chapters.length;
        if (v.writtenNotesEn.length > 0) withNotes += 1;
      }
      return {
        total: all.length,
        published: all.filter((v) => v.status === 'published').length,
        drafts: all.filter((v) => v.status === 'draft').length,
        totalChapters,
        notesCoveragePct: all.length ? Math.round((withNotes / all.length) * 100) : 100,
        byTopic,
        byProvider,
      };
    },
    video_publish_or_update(args, { store, principal }) {
      const videoUrl = sanitizeText(args.videoUrl, 400);
      const titleEn = sanitizeText(args.titleEn, 220);
      if (!videoUrl || !titleEn) throw new Error('videoUrl and titleEn are required.');
      const res = store.upsertVideo(
        {
          videoUrl,
          titleEn,
          titleHi: args.titleHi as string | undefined,
          summaryEn: args.summaryEn as string | undefined,
          summaryHi: args.summaryHi as string | undefined,
          topic: args.topic as string | undefined,
          duration: args.duration as string | undefined,
          thumbnailUrl: args.thumbnailUrl as string | undefined,
          writtenNotesEn: Array.isArray(args.writtenNotesEn) ? (args.writtenNotesEn as string[]) : undefined,
          writtenNotesHi: Array.isArray(args.writtenNotesHi) ? (args.writtenNotesHi as string[]) : undefined,
          chapters: Array.isArray(args.chapters)
            ? (args.chapters as Array<Record<string, unknown>>).slice(0, 20).map(sanitizeChapter)
            : undefined,
          relatedJobSlugs: Array.isArray(args.relatedJobSlugs) ? (args.relatedJobSlugs as string[]) : undefined,
          relatedCurrentAffairSlugs: Array.isArray(args.relatedCurrentAffairSlugs)
            ? (args.relatedCurrentAffairSlugs as string[])
            : undefined,
        },
        String(args.aiModel || ''),
        principal.label
      );
      if (typeof args.pinned === 'boolean') {
        store.mutateVideo(res.video.id, String(args.aiModel || ''), principal.label, 'Set pinned flag', (v) => {
          v.pinned = Boolean(args.pinned);
        });
      }
      return {
        ok: true,
        action: res.action,
        id: res.video.id,
        slug: res.video.slug,
        videoId: res.video.videoId,
        status: res.video.status,
        routedToDraftReason: res.routedToDraftReason || null,
        publicUrl: `/videos/${res.video.slug}`,
      };
    },
    video_bulk_publish(args, { store, principal }) {
      const items = Array.isArray(args.videos) ? (args.videos as Array<Record<string, unknown>>).slice(0, 15) : [];
      if (!items.length) throw new Error('videos array with at least 1 item required.');
      const results: Array<{ id: string; slug: string; action: string; status: string }> = [];
      for (const item of items) {
        const videoUrl = sanitizeText(item.videoUrl, 400);
        const titleEn = sanitizeText(item.titleEn, 220);
        if (!videoUrl || !titleEn) continue;
        const r = store.upsertVideo(
          {
            videoUrl,
            titleEn,
            titleHi: item.titleHi as string | undefined,
            summaryEn: item.summaryEn as string | undefined,
            summaryHi: item.summaryHi as string | undefined,
            topic: item.topic as string | undefined,
            duration: item.duration as string | undefined,
            writtenNotesEn: Array.isArray(item.writtenNotesEn) ? (item.writtenNotesEn as string[]) : undefined,
            writtenNotesHi: Array.isArray(item.writtenNotesHi) ? (item.writtenNotesHi as string[]) : undefined,
          },
          String(args.aiModel || ''),
          principal.label
        );
        results.push({ id: r.video.id, slug: r.video.slug, action: r.action, status: r.video.status });
      }
      return { ok: true, processed: results.length, results };
    },
    video_update_metadata(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const updated = store.mutateVideo(id, String(args.aiModel || ''), principal.label, 'Update video metadata', (v) => {
        if (typeof args.videoUrl === 'string' && args.videoUrl.trim()) {
          const safeUrl = sanitizeUrl(args.videoUrl);
          const parsed = parseVideoUrl(safeUrl);
          v.videoUrl = safeUrl;
          v.videoId = parsed.videoId;
          v.provider = parsed.provider;
          if (!v.thumbnailUrl && parsed.thumbnailUrl) v.thumbnailUrl = parsed.thumbnailUrl;
        }
        if (typeof args.topic === 'string' && args.topic.trim()) v.topic = sanitizeText(args.topic, 60);
        if (typeof args.duration === 'string' && args.duration.trim()) v.duration = sanitizeText(args.duration, 20);
        if (typeof args.thumbnailUrl === 'string') v.thumbnailUrl = sanitizeUrl(args.thumbnailUrl);
      });
      if (!updated) throw new Error(`Video not found: ${id}`);
      return { ok: true, slug: updated.slug, topic: updated.topic, duration: updated.duration };
    },
    video_update_bilingual_copy(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const updated = store.mutateVideo(id, String(args.aiModel || ''), principal.label, 'Update video bilingual copy', (v) => {
        if (typeof args.titleEn === 'string' && args.titleEn.trim()) v.titleEn = sanitizeText(args.titleEn, 220);
        if (typeof args.titleHi === 'string' && args.titleHi.trim()) v.titleHi = sanitizeText(args.titleHi, 260);
        if (typeof args.summaryEn === 'string' && args.summaryEn.trim()) v.summaryEn = sanitizeText(args.summaryEn, 800);
        if (typeof args.summaryHi === 'string' && args.summaryHi.trim()) v.summaryHi = sanitizeText(args.summaryHi, 900);
      });
      if (!updated) throw new Error(`Video not found: ${id}`);
      return { ok: true, slug: updated.slug, version: updated.version };
    },
    video_pin_or_feature(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const pinned = Boolean(args.pinned);
      const updated = store.mutateVideo(id, String(args.aiModel || ''), principal.label, `Set pinned=${pinned}`, (v) => {
        v.pinned = pinned;
      });
      if (!updated) throw new Error(`Video not found: ${id}`);
      return { ok: true, slug: updated.slug, pinned: Boolean(updated.pinned) };
    },
    video_add_chapter(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const chapter = sanitizeChapter(args);
      const updated = store.mutateVideo(id, String(args.aiModel || ''), principal.label, 'Add video chapter', (v) => {
        v.chapters = [...v.chapters, chapter].sort((a, b) => a.seconds - b.seconds).slice(0, 20);
      });
      if (!updated) throw new Error(`Video not found: ${id}`);
      return { ok: true, slug: updated.slug, chaptersCount: updated.chapters.length };
    },
    video_replace_chapters(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const chapters = Array.isArray(args.chapters)
        ? (args.chapters as Array<Record<string, unknown>>).slice(0, 20).map(sanitizeChapter).sort((a, b) => a.seconds - b.seconds)
        : [];
      const updated = store.mutateVideo(id, String(args.aiModel || ''), principal.label, 'Replace video chapters', (v) => {
        v.chapters = chapters;
      });
      if (!updated) throw new Error(`Video not found: ${id}`);
      return { ok: true, slug: updated.slug, chaptersCount: updated.chapters.length };
    },
    video_remove_chapter(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const updated = store.mutateVideo(id, String(args.aiModel || ''), principal.label, 'Remove video chapter', (v) => {
        if (typeof args.time === 'string' && args.time.trim()) {
          v.chapters = v.chapters.filter((c) => c.time !== args.time);
        } else {
          const idx = Number(args.index);
          if (!Number.isInteger(idx) || idx < 0 || idx >= v.chapters.length) {
            throw new Error('Chapter not found by index or time.');
          }
          v.chapters.splice(idx, 1);
        }
      });
      if (!updated) throw new Error(`Video not found: ${id}`);
      return { ok: true, slug: updated.slug, chaptersCount: updated.chapters.length };
    },
    video_add_written_notes(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const en = sanitizeStringArray(args.writtenNotesEn, 20, 400);
      const hi = Array.isArray(args.writtenNotesHi) ? sanitizeStringArray(args.writtenNotesHi, 20, 450) : en;
      const updated = store.mutateVideo(id, String(args.aiModel || ''), principal.label, 'Append written notes', (v) => {
        v.writtenNotesEn = [...v.writtenNotesEn, ...en].slice(0, 20);
        v.writtenNotesHi = [...v.writtenNotesHi, ...hi].slice(0, 20);
      });
      if (!updated) throw new Error(`Video not found: ${id}`);
      return { ok: true, slug: updated.slug, notesCount: updated.writtenNotesEn.length };
    },
    video_replace_written_notes(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const en = sanitizeStringArray(args.writtenNotesEn, 20, 400);
      const hi = Array.isArray(args.writtenNotesHi) ? sanitizeStringArray(args.writtenNotesHi, 20, 450) : en;
      const updated = store.mutateVideo(id, String(args.aiModel || ''), principal.label, 'Replace written notes', (v) => {
        v.writtenNotesEn = en;
        v.writtenNotesHi = hi;
      });
      if (!updated) throw new Error(`Video not found: ${id}`);
      return { ok: true, slug: updated.slug, notesCount: updated.writtenNotesEn.length };
    },
    video_link_related_jobs(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const slugs = sanitizeStringArray(args.jobSlugs, 8, 140);
      const mode = args.mode === 'append' ? 'append' : 'replace';
      const updated = store.mutateVideo(id, String(args.aiModel || ''), principal.label, 'Link related jobs', (v) => {
        v.relatedJobSlugs = mode === 'append' ? Array.from(new Set([...v.relatedJobSlugs, ...slugs])).slice(0, 8) : slugs;
      });
      if (!updated) throw new Error(`Video not found: ${id}`);
      return { ok: true, slug: updated.slug, relatedJobSlugs: updated.relatedJobSlugs };
    },
    video_link_related_current_affairs(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const slugs = sanitizeStringArray(args.currentAffairSlugs, 8, 140);
      const mode = args.mode === 'append' ? 'append' : 'replace';
      const updated = store.mutateVideo(id, String(args.aiModel || ''), principal.label, 'Link related CA', (v) => {
        v.relatedCurrentAffairSlugs =
          mode === 'append' ? Array.from(new Set([...v.relatedCurrentAffairSlugs, ...slugs])).slice(0, 8) : slugs;
      });
      if (!updated) throw new Error(`Video not found: ${id}`);
      return { ok: true, slug: updated.slug, relatedCurrentAffairSlugs: updated.relatedCurrentAffairSlugs };
    },
    video_audit_missing_assets(args, { store }) {
      const vids = store.getAllVideos(Boolean(args.includeDrafts));
      const findings = vids
        .map((v) => {
          const gaps: string[] = [];
          if (!v.chapters.length) gaps.push('missing_chapters');
          if (!v.writtenNotesEn.length) gaps.push('missing_written_notes');
          if (!v.titleHi || v.titleHi === v.titleEn) gaps.push('missing_hindi_title');
          return { id: v.id, slug: v.slug, status: v.status, gaps };
        })
        .filter((f) => f.gaps.length > 0);
      return { auditedCount: vids.length, videosWithGaps: findings.length, findings };
    },
    video_set_status(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const status = args.status as ContentStatus;
      if (status === 'published') requireMasterDev(principal, 'video_set_status(published)');
      const action = status === 'published' ? 'approve' : status === 'archived' ? 'archive' : 'unpublish';
      return store.moderateEntry({
        entityType: 'video',
        identifier: id,
        action,
        actor: normalizeAiModelName(String(args.aiModel || ''), principal.label),
      });
    },
    video_get_revision_history(args, { store }) {
      const id = sanitizeText(args.identifier, 140);
      const revisions = store.getEntityRevisions('video', id, Number(args.limit) || 15);
      return {
        identifier: id,
        count: revisions.length,
        revisions: revisions.map((r) => ({ id: r.id, version: r.version, savedAt: r.savedAt, aiModel: r.aiModel, reason: r.reason })),
      };
    },
    video_rollback_revision(args, { store, principal }) {
      requireMasterDev(principal, 'video_rollback_revision');
      const id = sanitizeText(args.identifier, 140);
      const revisionId = args.revisionId ? sanitizeText(args.revisionId, 100) : undefined;
      return store.moderateEntry({
        entityType: 'video',
        identifier: id,
        action: 'rollback',
        revisionId,
        actor: normalizeAiModelName(String(args.aiModel || ''), principal.label),
      });
    },
  },
};
