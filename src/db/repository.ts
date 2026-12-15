// src/db/repository.ts
import { desc, eq, lt, sql } from 'drizzle-orm';
import { db, isCloudSqlConfigured, withSqlRetry } from './index.ts';
import {
  aiActivitySummaries,
  caVerbatimHtml,
  portalState,
  trashItems,
  users,
} from './schema.ts';

export { isCloudSqlConfigured };

export async function pingCloudSqlHealth(): Promise<{
  configured: boolean;
  connected: boolean;
  latencyMs: number;
  error?: string;
}> {
  if (!isCloudSqlConfigured()) {
    return { configured: false, connected: false, latencyMs: 0, error: 'SQL environment variables not configured.' };
  }
  const start = Date.now();
  try {
    await withSqlRetry(() => db.execute(sql`SELECT 1`));
    return { configured: true, connected: true, latencyMs: Date.now() - start };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : 'Cloud SQL ping failed.',
    };
  }
}

export async function getOrCreateUser(uid: string, email: string) {
  if (!isCloudSqlConfigured()) return null;
  try {
    const result = await db
      .insert(users)
      .values({ uid, email })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();
    return result[0] || null;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function loadPortalStateRow(key: string): Promise<{
  key: string;
  payloadJson: string;
  sha1: string;
  revision: number;
  updatedAt: Date;
} | null> {
  if (!isCloudSqlConfigured()) return null;
  try {
    const rows = await withSqlRetry(() => db.select().from(portalState).where(eq(portalState.key, key)).limit(1));
    return rows[0] || null;
  } catch (error) {
    console.error(`Database state read failed (${key}):`, error);
    throw new Error('Database read failed. Please try again later.', { cause: error });
  }
}

export async function loadPortalStateMeta(key: string): Promise<{
  sha1: string;
  revision: number;
  updatedAt: Date;
} | null> {
  if (!isCloudSqlConfigured()) return null;
  try {
    const rows = await withSqlRetry(() =>
      db
        .select({
          sha1: portalState.sha1,
          revision: portalState.revision,
          updatedAt: portalState.updatedAt,
        })
        .from(portalState)
        .where(eq(portalState.key, key))
        .limit(1)
    );
    return rows[0] || null;
  } catch (error) {
    console.error(`Database state meta read failed (${key}):`, error);
    return null;
  }
}

export async function savePortalStateRow(params: {
  key: string;
  payloadJson: string;
  sha1: string;
  revision: number;
}): Promise<void> {
  if (!isCloudSqlConfigured()) return;
  try {
    const now = new Date();
    await withSqlRetry(() =>
      db
        .insert(portalState)
        .values({
          key: params.key,
          payloadJson: params.payloadJson,
          sha1: params.sha1,
          revision: params.revision,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: portalState.key,
          set: {
            payloadJson: params.payloadJson,
            sha1: params.sha1,
            revision: params.revision,
            updatedAt: now,
          },
        })
    );
  } catch (error) {
    console.error(`Database state write failed (${params.key}):`, error);
    throw new Error('Database write failed. Please try again later.', { cause: error });
  }
}

export async function upsertTrashItemRow(row: {
  id: string;
  entityType: string;
  entityId: string;
  slug: string;
  titleEn: string;
  titleHi: string;
  originalSection: string;
  originalStatus: string;
  payloadJson: string;
  deletedBy: string;
  deletedAt: Date;
  expiresAt: Date;
}): Promise<void> {
  if (!isCloudSqlConfigured()) return;
  try {
    await db
      .insert(trashItems)
      .values(row)
      .onConflictDoUpdate({
        target: trashItems.id,
        set: {
          payloadJson: row.payloadJson,
          deletedBy: row.deletedBy,
          deletedAt: row.deletedAt,
          expiresAt: row.expiresAt,
        },
      });
  } catch (error) {
    console.error('Database trash write failed:', error);
    throw new Error('Database trash operation failed.', { cause: error });
  }
}

export async function listTrashItemRows(limit = 200) {
  if (!isCloudSqlConfigured()) return [];
  try {
    return await db
      .select()
      .from(trashItems)
      .orderBy(desc(trashItems.deletedAt))
      .limit(limit);
  } catch (error) {
    console.error('Database trash list failed:', error);
    throw new Error('Database trash query failed.', { cause: error });
  }
}

export async function deleteTrashItemRow(id: string): Promise<void> {
  if (!isCloudSqlConfigured()) return;
  try {
    await db.delete(trashItems).where(eq(trashItems.id, id));
  } catch (error) {
    console.error('Database trash delete failed:', error);
    throw new Error('Database trash delete failed.', { cause: error });
  }
}

export async function purgeExpiredTrashRows(now = new Date()): Promise<void> {
  if (!isCloudSqlConfigured()) return;
  try {
    await db.delete(trashItems).where(lt(trashItems.expiresAt, now));
  } catch (error) {
    console.error('Database trash auto-purge failed:', error);
    throw new Error('Database trash auto-purge failed.', { cause: error });
  }
}

export async function insertAiSummaryRow(row: {
  id: string;
  aiModel: string;
  keyLabel: string;
  section: string;
  summaryText: string;
  createdAt: Date;
}): Promise<void> {
  if (!isCloudSqlConfigured()) return;
  try {
    await db
      .insert(aiActivitySummaries)
      .values(row)
      .onConflictDoNothing({ target: aiActivitySummaries.id });
  } catch (error) {
    console.error('Database AI summary insert failed:', error);
    throw new Error('Database AI summary write failed.', { cause: error });
  }
}

export async function listAiSummaryRows(limit = 50) {
  if (!isCloudSqlConfigured()) return [];
  try {
    return await db
      .select()
      .from(aiActivitySummaries)
      .orderBy(desc(aiActivitySummaries.createdAt))
      .limit(limit);
  } catch (error) {
    console.error('Database AI summary list failed:', error);
    throw new Error('Database AI summary query failed.', { cause: error });
  }
}

export async function upsertVerbatimHtmlRow(row: {
  id: string;
  scopeKey: string;
  dateOrPeriod: string;
  fileName: string;
  htmlContent: string;
  articleCount: number;
  uploadedBy: string;
  updatedAt: Date;
}): Promise<void> {
  if (!isCloudSqlConfigured()) return;
  try {
    await db
      .insert(caVerbatimHtml)
      .values(row)
      .onConflictDoUpdate({
        target: caVerbatimHtml.scopeKey,
        set: {
          dateOrPeriod: row.dateOrPeriod,
          fileName: row.fileName,
          htmlContent: row.htmlContent,
          articleCount: row.articleCount,
          uploadedBy: row.uploadedBy,
          updatedAt: row.updatedAt,
        },
      });
  } catch (error) {
    console.error('Database verbatim HTML upsert failed:', error);
    throw new Error('Database HTML storage failed.', { cause: error });
  }
}

export async function listVerbatimHtmlRows(limit = 200) {
  if (!isCloudSqlConfigured()) return [];
  try {
    return await db
      .select()
      .from(caVerbatimHtml)
      .orderBy(desc(caVerbatimHtml.updatedAt))
      .limit(limit);
  } catch (error) {
    console.error('Database verbatim HTML list failed:', error);
    throw new Error('Database HTML query failed.', { cause: error });
  }
}
