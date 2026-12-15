// src/db/schema.ts
import { integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

// Users table linked to Firebase Auth UID
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Durable canonical JSON key-value store (portal_store, auth_registry, ai_playbook_notes)
export const portalState = pgTable('portal_state', {
  key: text('key').primaryKey(),
  payloadJson: text('payload_json').notNull(),
  sha1: text('sha1').notNull(),
  revision: integer('revision').notNull().default(1),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 15-Day Developer Trash / Recycle Bin (never loaded into public RAM cache)
export const trashItems = pgTable('trash_items', {
  id: text('id').primaryKey(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  slug: text('slug').notNull(),
  titleEn: text('title_en').notNull(),
  titleHi: text('title_hi').notNull(),
  originalSection: text('original_section').notNull(),
  originalStatus: text('original_status').notNull(),
  payloadJson: text('payload_json').notNull(),
  deletedBy: text('deleted_by').notNull(),
  deletedAt: timestamp('deleted_at').defaultNow().notNull(),
  expiresAt: timestamp('expires_at').notNull(),
});

// Owner/Developer Portal private Last AI Activity Summary feed (strictly non-public)
export const aiActivitySummaries = pgTable('ai_activity_summaries', {
  id: text('id').primaryKey(),
  aiModel: text('ai_model').notNull(),
  keyLabel: text('key_label').notNull(),
  section: text('section').notNull(),
  summaryText: text('summary_text').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Verbatim user-uploaded Current Affairs HTML files stored for exact offline download
export const caVerbatimHtml = pgTable('ca_verbatim_html', {
  id: text('id').primaryKey(),
  scopeKey: text('scope_key').notNull().unique(), // e.g. "date:2026-11-24" or "period:monthly:2026-11"
  dateOrPeriod: text('date_or_period').notNull(),
  fileName: text('file_name').notNull(),
  htmlContent: text('html_content').notNull(),
  articleCount: integer('article_count').notNull().default(0),
  uploadedBy: text('uploaded_by').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
