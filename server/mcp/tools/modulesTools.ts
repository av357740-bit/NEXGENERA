import type { ContentStatus } from '../../../shared/types';
import {
  isValidExternalUrl,
  normalizeAiModelName,
  normalizeForDedup,
  sanitizeStringArray,
  sanitizeText,
  sanitizeUrl,
} from '../../../shared/utils';
import { type McpToolBundle, requireMasterDev, sortNewestFirst } from './types';

export const modulesToolsBundle: McpToolBundle = {
  definitions: [
    {
      name: 'module_list_all',
      description: 'List all registered Dynamic Portal Modules (enabled & disabled) with live entry counts.',
      tier: 'content_ai',
      section: 'modules',
      inputSchema: {
        type: 'object',
        properties: { onlyEnabled: { type: 'boolean' } },
      },
    },
    {
      name: 'module_register_or_update',
      description: 'Create or configure a Dynamic Portal Module (e.g., govt-schemes, scholarships, notes, tools).',
      tier: 'content_ai',
      section: 'modules',
      inputSchema: {
        type: 'object',
        properties: {
          key: { type: 'string', description: 'URL-safe slug e.g. govt-schemes.' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          descriptionEn: { type: 'string' },
          descriptionHi: { type: 'string' },
          icon: { type: 'string' },
          accentColor: { type: 'string' },
          enabled: { type: 'boolean' },
          order: { type: 'number' },
        },
        required: ['key', 'titleEn'],
      },
    },
    {
      name: 'module_toggle_visibility',
      description: 'Enable or disable a Dynamic Module on the public navigation menu.',
      tier: 'content_ai',
      section: 'modules',
      inputSchema: {
        type: 'object',
        properties: {
          key: { type: 'string' },
          enabled: { type: 'boolean' },
        },
        required: ['key', 'enabled'],
      },
    },
    {
      name: 'module_reorder_navigation',
      description: 'Set display order of Dynamic Modules in PC dropdown and Mobile More sheet.',
      tier: 'content_ai',
      section: 'modules',
      inputSchema: {
        type: 'object',
        properties: { orderedKeys: { type: 'array', description: 'Ordered array of module keys.' } },
        required: ['orderedKeys'],
      },
    },
    {
      name: 'module_update_bilingual_info',
      description: 'Update English/Hindi title, description, icon, or accent color on an existing Dynamic Module.',
      tier: 'content_ai',
      section: 'modules',
      inputSchema: {
        type: 'object',
        properties: {
          key: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          descriptionEn: { type: 'string' },
          descriptionHi: { type: 'string' },
          icon: { type: 'string' },
          accentColor: { type: 'string' },
        },
        required: ['key'],
      },
    },
    {
      name: 'module_get_stats',
      description: 'Get per-module counts of published, draft, and archived entries.',
      tier: 'content_ai',
      section: 'modules',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'module_list_entries',
      description: 'List Dynamic Module entries newest-first filtered by moduleKey and status.',
      tier: 'content_ai',
      section: 'modules',
      inputSchema: {
        type: 'object',
        properties: {
          moduleKey: { type: 'string' },
          status: { type: 'string', enum: ['all', 'published', 'draft', 'archived'] },
          limit: { type: 'number' },
        },
      },
    },
    {
      name: 'module_get_entry_detail',
      description: 'Fetch full bilingual detail of a Dynamic Module entry by ID or slug.',
      tier: 'content_ai',
      section: 'modules',
      inputSchema: {
        type: 'object',
        properties: { identifier: { type: 'string' } },
        required: ['identifier'],
      },
    },
    {
      name: 'module_publish_entry',
      description: 'Publish or merge-update a bilingual entry inside a Dynamic Module with highlights, metadata pairs, and official URL.',
      tier: 'content_ai',
      section: 'modules',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          moduleKey: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          bodyEn: { type: 'string' },
          bodyHi: { type: 'string' },
          highlightsEn: { type: 'array' },
          highlightsHi: { type: 'array' },
          metadata: { type: 'object' },
          officialUrl: { type: 'string' },
          pinned: { type: 'boolean' },
        },
        required: ['moduleKey', 'titleEn'],
      },
    },
    {
      name: 'module_bulk_publish_entries',
      description: 'Batch publish or update up to 20 entries inside a Dynamic Module in one call.',
      tier: 'content_ai',
      section: 'modules',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          moduleKey: { type: 'string' },
          entries: { type: 'array', description: 'Array of entry objects (max 20).' },
        },
        required: ['moduleKey', 'entries'],
      },
    },
    {
      name: 'module_update_entry_fields',
      description: 'Patch bilingual title, summary, or body content on an existing Dynamic Module entry.',
      tier: 'content_ai',
      section: 'modules',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          titleEn: { type: 'string' },
          titleHi: { type: 'string' },
          summaryEn: { type: 'string' },
          summaryHi: { type: 'string' },
          bodyEn: { type: 'string' },
          bodyHi: { type: 'string' },
        },
        required: ['identifier'],
      },
    },
    {
      name: 'module_pin_or_feature_entry',
      description: 'Pin or unpin an important Dynamic Module entry (e.g., flagship scheme) to the top of its module page.',
      tier: 'content_ai',
      section: 'modules',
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
      name: 'module_update_highlights',
      description: 'Replace or append bilingual key highlights bullet list on a Dynamic Module entry.',
      tier: 'content_ai',
      section: 'modules',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          mode: { type: 'string', enum: ['replace', 'append'] },
          highlightsEn: { type: 'array' },
          highlightsHi: { type: 'array' },
        },
        required: ['identifier', 'highlightsEn'],
      },
    },
    {
      name: 'module_update_metadata_pairs',
      description: 'Merge or replace structured key-value metadata table pairs (Ministry, Eligibility, Benefit, Mode) on a Dynamic Module entry.',
      tier: 'content_ai',
      section: 'modules',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          mode: { type: 'string', enum: ['merge', 'replace'] },
          metadata: { type: 'object' },
        },
        required: ['identifier', 'metadata'],
      },
    },
    {
      name: 'module_verify_official_url',
      description: 'Update and verify the official https:// portal URL on a Dynamic Module entry.',
      tier: 'content_ai',
      section: 'modules',
      inputSchema: {
        type: 'object',
        properties: {
          aiModel: { type: 'string' },
          identifier: { type: 'string' },
          officialUrl: { type: 'string' },
        },
        required: ['identifier', 'officialUrl'],
      },
    },
    {
      name: 'module_search_entries',
      description: 'Search entries across one or all Dynamic Modules by keyword, metadata, or official URL.',
      tier: 'content_ai',
      section: 'modules',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string' },
          moduleKey: { type: 'string' },
          limit: { type: 'number' },
        },
        required: ['query'],
      },
    },
    {
      name: 'module_audit_quality_gaps',
      description: 'Audit Dynamic Module entries for missing official URLs, missing Hindi titles, or empty highlights/metadata.',
      tier: 'content_ai',
      section: 'modules',
      inputSchema: {
        type: 'object',
        properties: {
          moduleKey: { type: 'string' },
          includeDrafts: { type: 'boolean' },
        },
      },
    },
    {
      name: 'module_set_entry_status',
      description: 'Set Dynamic Module entry status (draft/archived for Content AI; published requires Master Dev).',
      tier: 'content_ai',
      section: 'modules',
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
      name: 'module_get_entry_revisions',
      description: 'Inspect saved revision snapshots for a Dynamic Module entry.',
      tier: 'content_ai',
      section: 'modules',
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
      name: 'module_rollback_entry_revision',
      description: 'MASTER DEV ONLY: Roll back a Dynamic Module entry to a prior revision snapshot.',
      tier: 'master_dev',
      section: 'modules',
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
    module_list_all(args, { store }) {
      const mods = store.getModules(Boolean(args.onlyEnabled));
      const allEntries = store.getDynamicEntries(undefined, true);
      return {
        total: mods.length,
        modules: mods.map((m) => ({
          ...m,
          publishedEntries: allEntries.filter((e) => e.moduleKey === m.key && e.status === 'published').length,
          draftEntries: allEntries.filter((e) => e.moduleKey === m.key && e.status === 'draft').length,
        })),
      };
    },
    module_register_or_update(args, { store }) {
      const key = sanitizeText(args.key, 60);
      const titleEn = sanitizeText(args.titleEn, 80);
      if (!key || !titleEn) throw new Error('key and titleEn are required.');
      const mod = store.upsertModule({
        key,
        titleEn,
        titleHi: args.titleHi as string | undefined,
        descriptionEn: args.descriptionEn as string | undefined,
        descriptionHi: args.descriptionHi as string | undefined,
        icon: args.icon as string | undefined,
        accentColor: args.accentColor as string | undefined,
        enabled: typeof args.enabled === 'boolean' ? args.enabled : undefined,
        order: typeof args.order === 'number' ? args.order : undefined,
      });
      return { ok: true, module: mod, publicUrl: `/m/${mod.key}` };
    },
    module_toggle_visibility(args, { store }) {
      const key = sanitizeText(args.key, 60);
      const existing = store.getModules(false).find((m) => m.key === key);
      if (!existing) throw new Error(`Module not found: ${key}`);
      const mod = store.upsertModule({ key, titleEn: existing.titleEn, enabled: Boolean(args.enabled) });
      return { ok: true, key: mod.key, enabled: mod.enabled };
    },
    module_reorder_navigation(args, { store }) {
      const orderedKeys = Array.isArray(args.orderedKeys) ? args.orderedKeys.map(String) : [];
      if (!orderedKeys.length) throw new Error('orderedKeys array is required.');
      const modules = store.reorderModules(orderedKeys);
      return { ok: true, modules: modules.map((m) => ({ key: m.key, order: m.order })) };
    },
    module_update_bilingual_info(args, { store }) {
      const key = sanitizeText(args.key, 60);
      const existing = store.getModules(false).find((m) => m.key === key);
      if (!existing) throw new Error(`Module not found: ${key}`);
      const mod = store.upsertModule({
        key,
        titleEn: typeof args.titleEn === 'string' && args.titleEn.trim() ? args.titleEn : existing.titleEn,
        titleHi: args.titleHi as string | undefined,
        descriptionEn: args.descriptionEn as string | undefined,
        descriptionHi: args.descriptionHi as string | undefined,
        icon: args.icon as string | undefined,
        accentColor: args.accentColor as string | undefined,
      });
      return { ok: true, module: mod };
    },
    module_get_stats(_args, { store }) {
      const mods = store.getModules(false);
      const entries = store.getDynamicEntries(undefined, true);
      return {
        totalModules: mods.length,
        enabledModules: mods.filter((m) => m.enabled).length,
        totalEntries: entries.length,
        perModule: mods.map((m) => {
          const list = entries.filter((e) => e.moduleKey === m.key);
          return {
            key: m.key,
            titleEn: m.titleEn,
            enabled: m.enabled,
            published: list.filter((e) => e.status === 'published').length,
            drafts: list.filter((e) => e.status === 'draft').length,
            archived: list.filter((e) => e.status === 'archived').length,
          };
        }),
      };
    },
    module_list_entries(args, { store }) {
      const moduleKey = args.moduleKey ? sanitizeText(args.moduleKey, 60) : undefined;
      const status = String(args.status || 'all');
      const limit = Math.min(Math.max(Number(args.limit) || 20, 1), 50);
      let list = sortNewestFirst(store.getDynamicEntries(moduleKey, true));
      if (status !== 'all') list = list.filter((e) => e.status === status);
      return {
        total: list.length,
        items: list.slice(0, limit).map((e) => ({
          id: e.id,
          moduleKey: e.moduleKey,
          slug: e.slug,
          titleEn: e.titleEn,
          titleHi: e.titleHi,
          status: e.status,
          pinned: Boolean(e.pinned),
          sourceVerified: e.sourceVerified,
          updatedAt: e.updatedAt,
        })),
      };
    },
    module_get_entry_detail(args, { store }) {
      const id = sanitizeText(args.identifier, 140);
      const entry = store.getDynamicEntries(undefined, true).find((e) => e.id === id || e.slug === id);
      if (!entry) throw new Error(`Module entry not found: ${id}`);
      return { ok: true, entry };
    },
    module_publish_entry(args, { store, principal }) {
      const moduleKey = sanitizeText(args.moduleKey, 60);
      const titleEn = sanitizeText(args.titleEn, 200);
      if (!moduleKey || !titleEn) throw new Error('moduleKey and titleEn are required.');
      const res = store.upsertDynamicEntry(
        {
          moduleKey,
          titleEn,
          titleHi: args.titleHi as string | undefined,
          summaryEn: args.summaryEn as string | undefined,
          summaryHi: args.summaryHi as string | undefined,
          bodyEn: args.bodyEn as string | undefined,
          bodyHi: args.bodyHi as string | undefined,
          highlightsEn: Array.isArray(args.highlightsEn) ? (args.highlightsEn as string[]) : undefined,
          highlightsHi: Array.isArray(args.highlightsHi) ? (args.highlightsHi as string[]) : undefined,
          metadata: (args.metadata && typeof args.metadata === 'object' ? args.metadata : undefined) as Record<string, string> | undefined,
          officialUrl: args.officialUrl as string | undefined,
        },
        String(args.aiModel || ''),
        principal.label
      );
      if (typeof args.pinned === 'boolean') {
        store.mutateDynamicEntry(res.entry.id, String(args.aiModel || ''), principal.label, 'Set pinned flag', (e) => {
          e.pinned = Boolean(args.pinned);
        });
      }
      return {
        ok: true,
        action: res.action,
        id: res.entry.id,
        slug: res.entry.slug,
        moduleKey: res.entry.moduleKey,
        status: res.entry.status,
        routedToDraftReason: res.routedToDraftReason || null,
        publicUrl: `/m/${res.entry.moduleKey}/${res.entry.slug}`,
      };
    },
    module_bulk_publish_entries(args, { store, principal }) {
      const moduleKey = sanitizeText(args.moduleKey, 60);
      const entries = Array.isArray(args.entries) ? (args.entries as Array<Record<string, unknown>>).slice(0, 20) : [];
      if (!moduleKey || !entries.length) throw new Error('moduleKey and entries array required.');
      const results: Array<{ id: string; slug: string; action: string; status: string }> = [];
      for (const item of entries) {
        const titleEn = sanitizeText(item.titleEn, 200);
        if (!titleEn) continue;
        const r = store.upsertDynamicEntry(
          {
            moduleKey,
            titleEn,
            titleHi: item.titleHi as string | undefined,
            summaryEn: item.summaryEn as string | undefined,
            summaryHi: item.summaryHi as string | undefined,
            bodyEn: item.bodyEn as string | undefined,
            bodyHi: item.bodyHi as string | undefined,
            highlightsEn: Array.isArray(item.highlightsEn) ? (item.highlightsEn as string[]) : undefined,
            highlightsHi: Array.isArray(item.highlightsHi) ? (item.highlightsHi as string[]) : undefined,
            metadata: (item.metadata && typeof item.metadata === 'object' ? item.metadata : undefined) as Record<string, string> | undefined,
            officialUrl: item.officialUrl as string | undefined,
          },
          String(args.aiModel || ''),
          principal.label
        );
        results.push({ id: r.entry.id, slug: r.entry.slug, action: r.action, status: r.entry.status });
      }
      return { ok: true, moduleKey, processed: results.length, results };
    },
    module_update_entry_fields(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const updated = store.mutateDynamicEntry(id, String(args.aiModel || ''), principal.label, 'Update module entry fields', (e) => {
        if (typeof args.titleEn === 'string' && args.titleEn.trim()) e.titleEn = sanitizeText(args.titleEn, 200);
        if (typeof args.titleHi === 'string' && args.titleHi.trim()) e.titleHi = sanitizeText(args.titleHi, 240);
        if (typeof args.summaryEn === 'string' && args.summaryEn.trim()) e.summaryEn = sanitizeText(args.summaryEn, 800);
        if (typeof args.summaryHi === 'string' && args.summaryHi.trim()) e.summaryHi = sanitizeText(args.summaryHi, 900);
        if (typeof args.bodyEn === 'string' && args.bodyEn.trim()) e.bodyEn = sanitizeText(args.bodyEn, 4000);
        if (typeof args.bodyHi === 'string' && args.bodyHi.trim()) e.bodyHi = sanitizeText(args.bodyHi, 4500);
      });
      if (!updated) throw new Error(`Module entry not found: ${id}`);
      return { ok: true, slug: updated.slug, version: updated.version };
    },
    module_pin_or_feature_entry(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const pinned = Boolean(args.pinned);
      const updated = store.mutateDynamicEntry(id, String(args.aiModel || ''), principal.label, `Set pinned=${pinned}`, (e) => {
        e.pinned = pinned;
      });
      if (!updated) throw new Error(`Module entry not found: ${id}`);
      return { ok: true, slug: updated.slug, pinned: Boolean(updated.pinned) };
    },
    module_update_highlights(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const mode = args.mode === 'append' ? 'append' : 'replace';
      const en = sanitizeStringArray(args.highlightsEn, 12, 260);
      const hi = Array.isArray(args.highlightsHi) ? sanitizeStringArray(args.highlightsHi, 12, 300) : en;
      const updated = store.mutateDynamicEntry(id, String(args.aiModel || ''), principal.label, `Highlights ${mode}`, (e) => {
        if (mode === 'append') {
          e.highlightsEn = [...e.highlightsEn, ...en].slice(0, 12);
          e.highlightsHi = [...e.highlightsHi, ...hi].slice(0, 12);
        } else {
          e.highlightsEn = en;
          e.highlightsHi = hi;
        }
      });
      if (!updated) throw new Error(`Module entry not found: ${id}`);
      return { ok: true, slug: updated.slug, highlightsCount: updated.highlightsEn.length };
    },
    module_update_metadata_pairs(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const mode = args.mode === 'replace' ? 'replace' : 'merge';
      const raw = args.metadata && typeof args.metadata === 'object' ? (args.metadata as Record<string, unknown>) : {};
      const clean: Record<string, string> = {};
      for (const [k, v] of Object.entries(raw).slice(0, 20)) {
        const ck = sanitizeText(k, 60);
        const cv = sanitizeText(v, 220);
        if (ck && cv) clean[ck] = cv;
      }
      const updated = store.mutateDynamicEntry(id, String(args.aiModel || ''), principal.label, `Metadata ${mode}`, (e) => {
        e.metadata = mode === 'replace' ? clean : { ...e.metadata, ...clean };
      });
      if (!updated) throw new Error(`Module entry not found: ${id}`);
      return { ok: true, slug: updated.slug, metadataKeys: Object.keys(updated.metadata) };
    },
    module_verify_official_url(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const officialUrl = sanitizeUrl(args.officialUrl);
      const verified = isValidExternalUrl(officialUrl);
      const updated = store.mutateDynamicEntry(id, String(args.aiModel || ''), principal.label, 'Verify official URL', (e) => {
        e.officialUrl = officialUrl;
        e.sourceVerified = verified;
      });
      if (!updated) throw new Error(`Module entry not found: ${id}`);
      return { ok: true, slug: updated.slug, officialUrl: updated.officialUrl, sourceVerified: verified };
    },
    module_search_entries(args, { store }) {
      const q = normalizeForDedup(String(args.query || ''));
      const moduleKey = args.moduleKey ? sanitizeText(args.moduleKey, 60) : undefined;
      const limit = Math.min(Math.max(Number(args.limit) || 15, 1), 40);
      const matches = sortNewestFirst(store.getDynamicEntries(moduleKey, true)).filter((e) => {
        const hay = normalizeForDedup(
          `${e.titleEn} ${e.titleHi} ${e.summaryEn} ${e.moduleKey} ${e.officialUrl} ${Object.values(e.metadata).join(' ')}`
        );
        return !q || hay.includes(q);
      });
      return {
        total: matches.length,
        results: matches.slice(0, limit).map((e) => ({
          id: e.id,
          moduleKey: e.moduleKey,
          slug: e.slug,
          titleEn: e.titleEn,
          status: e.status,
        })),
      };
    },
    module_audit_quality_gaps(args, { store }) {
      const moduleKey = args.moduleKey ? sanitizeText(args.moduleKey, 60) : undefined;
      const entries = store.getDynamicEntries(moduleKey, Boolean(args.includeDrafts));
      const findings = entries
        .map((e) => {
          const gaps: string[] = [];
          if (!e.sourceVerified) gaps.push('unverified_official_url');
          if (!e.titleHi || e.titleHi === e.titleEn) gaps.push('missing_hindi_title');
          if (!e.highlightsEn.length) gaps.push('missing_highlights');
          if (!Object.keys(e.metadata || {}).length) gaps.push('missing_metadata_pairs');
          return { id: e.id, moduleKey: e.moduleKey, slug: e.slug, status: e.status, gaps };
        })
        .filter((f) => f.gaps.length > 0);
      return { auditedCount: entries.length, entriesWithGaps: findings.length, findings };
    },
    module_set_entry_status(args, { store, principal }) {
      const id = sanitizeText(args.identifier, 140);
      const status = args.status as ContentStatus;
      if (status === 'published') requireMasterDev(principal, 'module_set_entry_status(published)');
      const action = status === 'published' ? 'approve' : status === 'archived' ? 'archive' : 'unpublish';
      return store.moderateEntry({
        entityType: 'dynamic_entry',
        identifier: id,
        action,
        actor: normalizeAiModelName(String(args.aiModel || ''), principal.label),
      });
    },
    module_get_entry_revisions(args, { store }) {
      const id = sanitizeText(args.identifier, 140);
      const revisions = store.getEntityRevisions('dynamic_entry', id, Number(args.limit) || 15);
      return {
        identifier: id,
        count: revisions.length,
        revisions: revisions.map((r) => ({ id: r.id, version: r.version, savedAt: r.savedAt, aiModel: r.aiModel, reason: r.reason })),
      };
    },
    module_rollback_entry_revision(args, { store, principal }) {
      requireMasterDev(principal, 'module_rollback_entry_revision');
      const id = sanitizeText(args.identifier, 140);
      const revisionId = args.revisionId ? sanitizeText(args.revisionId, 100) : undefined;
      return store.moderateEntry({
        entityType: 'dynamic_entry',
        identifier: id,
        action: 'rollback',
        revisionId,
        actor: normalizeAiModelName(String(args.aiModel || ''), principal.label),
      });
    },
  },
};
