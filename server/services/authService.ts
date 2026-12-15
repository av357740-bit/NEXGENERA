import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  ApiKeyRecord,
  ApiKeyTier,
  AuthPersistenceHealth,
  EncryptedSecretBox,
  McpTabScope,
  PortalSectionKey,
  ScheduleMemberBinding,
  TeamMemberLiveView,
} from '../../shared/types';
import {
  getAssignedTeamMemberIds,
  getTeamMemberById,
  isTeamMemberOnline,
  NEXTGENERA_TEAM_DIRECTORY,
} from '../../shared/teamDirectory';
import { normalizeAiModelName, sanitizeText } from '../../shared/utils';
import {
  isCloudSqlConfigured,
  loadPortalStateRow,
  savePortalStateRow,
} from '../../src/db/repository.ts';
import { getMcpPathForScope, parseMcpTabScope } from '../mcp/tools';

/** Returns today's date string in IST (UTC+05:30) as YYYY-MM-DD for midnight IST daily counter resets. */
export function getIstDateKey(nowMs = Date.now()): string {
  const istMs = nowMs + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

const REFRESH_GRACE_WINDOW_MS = 15 * 60 * 1000; // 15-minute idempotent refresh-token grace window
const MAX_PIN_ATTEMPTS = 5;
const PIN_LOCKOUT_MS = 10 * 60 * 1000;
const OWNER_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
// Long-lived persistent MCP OAuth access token (365 days, capped by key expiry, revoked instantaneously on Terminate)
const OAUTH_ACCESS_TTL_MS = 365 * 24 * 60 * 60 * 1000;
const OAUTH_CODE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_PERSISTED_OAUTH_SESSIONS = 1000;
const MAX_SESSIONS_PER_KEY = 50;
const MAX_REVOCATION_ENTRIES = 1000;
const USAGE_PERSIST_THROTTLE_MS = 15 * 1000; // Batch routine call-counter disk writes for 2x faster MCP latency

interface OwnerPinRecord {
  salt: string;
  hash: string;
  updatedAt: string;
}

interface OAuthClientRegistration {
  clientId: string;
  clientSecretHash?: string;
  clientName: string;
  redirectUris: string[];
  linkedKeyId?: string;
  createdAt: string;
}

interface OAuthAuthCode {
  code: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  codeChallengeMethod: 'S256' | 'plain';
  keyId: string;
  label: string;
  tier: ApiKeyTier;
  tabScope: McpTabScope;
  keyExpiresAt: string | null;
  scope: string;
  expiresAt: number;
  jti?: string;
}

/** Disk-persisted OAuth session record (stores ONLY SHA-256 hashes — ZERO plaintext tokens on disk). */
interface PersistedOAuthSession {
  accessTokenHash: string;
  refreshTokenHash: string;
  keyId: string;
  tier: ApiKeyTier;
  clientId: string;
  scope: string;
  expiresAt: number;
  createdAt: number;
  rotatedAt?: number;
}

interface OAuthTokenSession extends PersistedOAuthSession {
  // Ephemeral RAM-only idempotent grace response cache when refresh token runs (never persisted to disk)
  graceResponse?: {
    access_token: string;
    refresh_token: string;
    token_type: 'Bearer';
    expires_in: number;
    scope: string;
  };
}

interface AuthPersistedState {
  ownerPin: OwnerPinRecord | null;
  apiKeys: ApiKeyRecord[];
  oauthClients: OAuthClientRegistration[];
  oauthSessions?: PersistedOAuthSession[];
  revokedKeyIds?: string[];
  revokedKeyHashes?: string[];
  revokedClientIds?: string[];
}

export interface SafeAuthBackupSnapshot {
  version: 1;
  apiKeys: ApiKeyRecord[];
  oauthClients: OAuthClientRegistration[];
  oauthSessions: PersistedOAuthSession[];
  revokedKeyIds: string[];
  revokedKeyHashes: string[];
  revokedClientIds: string[];
}

export type SafeApiKeyView = Omit<
  ApiKeyRecord,
  'keyHash' | 'oauthClientSecretHash' | 'encryptedBearerToken'
> & {
  tabScope: McpTabScope;
  hasStoredBearerToken: boolean;
  bearerPreview: string;
};

export interface VerifiedMcpPrincipal {
  keyId: string;
  label: string;
  tier: ApiKeyTier;
  tabScope: McpTabScope;
  authMethod: 'query_key' | 'bearer' | 'oauth';
  customInstructions?: string;
  assignedTeamMemberId?: string | null;
  assignedTeamMemberIds?: string[];
  scheduleMemberBindings?: ScheduleMemberBinding[];
}

interface StatelessApiKeyPayload {
  k: 'ak';
  id: string;
  l: string;
  t: ApiKeyTier;
  s: McpTabScope;
  e: number | null; // epoch ms expiry or null
  i: number; // issuedAt epoch ms
  n: string; // random nonce
}

interface StatelessOAuthTokenPayload {
  k: 'at' | 'rt';
  id: string;
  l: string;
  t: ApiKeyTier;
  s: McpTabScope;
  c: string; // clientId
  sc: string; // scope
  e: number; // token expiry epoch ms (for 'rt', 0 means perpetual until key expiry/revoke)
  ke: number | null; // parent key expiry epoch ms or null
  i: number; // issuedAt epoch ms
  n: string; // unique nonce so every issued access_token is distinct
}

interface StatelessAuthCodePayload {
  k: 'ac';
  id: string;
  l: string;
  t: ApiKeyTier;
  s: McpTabScope;
  c: string;
  ru: string;
  cc: string;
  cm: 'S256' | 'plain';
  sc: string;
  ke: number | null;
  e: number;
  jti: string;
}

interface StatelessOwnerSessionPayload {
  k: 'own';
  i: number;
  e: number;
  n: string;
}

/**
 * Extracts raw Bearer token cleanly with RFC 6750 case-insensitive scheme parsing.
 */
export function extractBearerToken(authHeader: string | undefined): string {
  if (!authHeader || typeof authHeader !== 'string') return '';
  const match = authHeader.trim().match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

/**
 * Normalizes pasted API key inputs on /oauth/authorize or query params:
 * strips accidental "Bearer " prefix, surrounding quotes, or extracts ?key= from a pasted full MCP URL.
 */
export function normalizeApiKeyInput(raw: string | undefined): string {
  let clean = (raw || '').trim().replace(/^["']+|["']+$/g, '');
  if (!clean) return '';
  const bearerMatch = clean.match(/^Bearer\s+(.+)$/i);
  if (bearerMatch) {
    clean = bearerMatch[1].trim();
  }
  if (/^https?:\/\//i.test(clean)) {
    try {
      const parsed = new URL(clean);
      const qKey = parsed.searchParams.get('key');
      if (qKey) return qKey.trim();
    } catch {
      // Fall through to raw string
    }
  }
  return clean;
}

export class AuthService {
  private readonly filePath: string;
  private readonly ephemeralSigningKey: Buffer;
  private state: AuthPersistedState;
  private revokeListeners = new Set<(keyId: string, label: string) => void>();
  private lastUsagePersistAt = 0;
  private cloudHydrated = false;
  private cloudRevision = 1;
  private cloudWriteChain: Promise<void> = Promise.resolve();

  // Ephemeral runtime maps (never written as plaintext secrets)
  private ownerSessions = new Map<string, { expiresAt: number; issuedAt: number }>();
  private revokedOwnerSessionHashes = new Set<string>();
  private pinAttempts = new Map<string, { count: number; lockedUntil: number }>();
  private oauthCodes = new Map<string, OAuthAuthCode>();
  private usedAuthCodeJtis = new Map<string, number>(); // jti -> expiresAt (replay protection)
  private oauthSessions = new Map<string, OAuthTokenSession>(); // accessTokenHash -> session
  private refreshLookup = new Map<string, OAuthTokenSession>(); // refreshTokenHash -> session

  constructor(dataDir: string) {
    fs.mkdirSync(dataDir, { recursive: true });
    this.filePath = path.join(dataDir, 'v1_auth_registry.json');
    this.ephemeralSigningKey = crypto.randomBytes(32);
    this.state = this.loadState();
    this.hydrateOAuthSessionsFromState();
  }

  public async hydrateFromCloudSql(): Promise<void> {
    if (this.cloudHydrated || !isCloudSqlConfigured()) {
      this.cloudHydrated = true;
      return;
    }
    try {
      const row = await loadPortalStateRow('auth_registry');
      if (row && row.payloadJson) {
        const parsed = JSON.parse(row.payloadJson) as AuthPersistedState;
        if (parsed && typeof parsed === 'object') {
          this.state = {
            ownerPin: parsed.ownerPin || this.state.ownerPin || null,
            apiKeys: Array.isArray(parsed.apiKeys) ? parsed.apiKeys : this.state.apiKeys,
            oauthClients: Array.isArray(parsed.oauthClients) ? parsed.oauthClients : this.state.oauthClients,
            oauthSessions: Array.isArray(parsed.oauthSessions) ? parsed.oauthSessions : this.state.oauthSessions,
            revokedKeyIds: Array.isArray(parsed.revokedKeyIds) ? parsed.revokedKeyIds : this.state.revokedKeyIds,
            revokedKeyHashes: Array.isArray(parsed.revokedKeyHashes) ? parsed.revokedKeyHashes : this.state.revokedKeyHashes,
            revokedClientIds: Array.isArray(parsed.revokedClientIds) ? parsed.revokedClientIds : this.state.revokedClientIds,
          };
          this.cloudRevision = Math.max(1, row.revision || 1);
          this.oauthSessions.clear();
          this.refreshLookup.clear();
          this.hydrateOAuthSessionsFromState();
        }
      } else if (this.state.ownerPin || this.state.apiKeys.length > 0) {
        const serialized = JSON.stringify(this.state);
        const sha1 = crypto.createHash('sha1').update(serialized).digest('hex');
        await savePortalStateRow({
          key: 'auth_registry',
          payloadJson: serialized,
          sha1,
          revision: this.cloudRevision,
        });
      }
      this.cloudHydrated = true;
    } catch (err) {
      console.error('[AuthService] Cloud SQL hydration warning:', err);
      this.cloudHydrated = true;
    }
  }

  public onKeyRevoked(listener: (keyId: string, label: string) => void): () => void {
    this.revokeListeners.add(listener);
    return () => {
      this.revokeListeners.delete(listener);
    };
  }

  /**
   * Resolves primary server-side HMAC signing key and all valid verification keys.
   * Priority 1: process.env.OWNER_SESSION_SECRET (>= 16 chars) -> 100% Cloud Run cold-start & multi-instance proof
   * Priority 2: process.env.OWNER_PIN (>= 6 chars)             -> 100% Cloud Run cold-start & multi-instance proof
   * Priority 3: in-memory crypto.randomBytes(32)               -> zero hardcoded secrets, never written to local files
   */
  private getSigningKeyBundle(): {
    primary: Buffer;
    verifyKeys: Buffer[];
    source: AuthPersistenceHealth['signingSource'];
    coldStartProof: boolean;
  } {
    const verifyKeys: Buffer[] = [];
    const envSecret = (process.env.OWNER_SESSION_SECRET || '').trim();
    const envPin = (process.env.OWNER_PIN || '').trim();

    let primary: Buffer | null = null;
    let source: AuthPersistenceHealth['signingSource'] = 'ephemeral_memory';
    let coldStartProof = false;

    if (envSecret.length >= 16) {
      const k = crypto.createHash('sha256').update(`nexgen_hmac_v2:env_secret:${envSecret}`).digest();
      primary = k;
      verifyKeys.push(k);
      source = 'env_session_secret';
      coldStartProof = true;
    }
    if (envPin.length >= 6) {
      const k = crypto.createHash('sha256').update(`nexgen_hmac_v2:env_pin:${envPin}`).digest();
      if (!primary) {
        primary = k;
        source = 'env_owner_pin';
        coldStartProof = true;
      }
      verifyKeys.push(k);
    }
    if (!primary) {
      primary = this.ephemeralSigningKey;
      source = 'ephemeral_memory';
      coldStartProof = false;
    }
    verifyKeys.push(this.ephemeralSigningKey);

    return { primary, verifyKeys, source, coldStartProof };
  }

  private signV2Token(prefix: string, payload: object): string {
    const { primary } = this.getSigningKeyBundle();
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const signingInput = `${prefix}${encoded}`;
    const sig = crypto.createHmac('sha256', primary).update(signingInput).digest('base64url');
    return `${prefix}${encoded}.${sig}`;
  }

  private verifyV2Token<T>(rawToken: string, expectedPrefix: string): T | null {
    if (!rawToken || !rawToken.startsWith(expectedPrefix)) return null;
    const rest = rawToken.slice(expectedPrefix.length);
    const dotIdx = rest.lastIndexOf('.');
    if (dotIdx <= 0 || dotIdx >= rest.length - 1) return null;

    const encoded = rest.slice(0, dotIdx);
    const providedSigB64 = rest.slice(dotIdx + 1);
    let providedSigBuf: Buffer;
    try {
      providedSigBuf = Buffer.from(providedSigB64, 'base64url');
    } catch {
      return null;
    }
    if (providedSigBuf.length !== 32) return null;

    const signingInput = `${expectedPrefix}${encoded}`;
    const { verifyKeys } = this.getSigningKeyBundle();
    let sigValid = false;
    for (const key of verifyKeys) {
      const expectedBuf = crypto.createHmac('sha256', key).update(signingInput).digest();
      if (expectedBuf.length === providedSigBuf.length && crypto.timingSafeEqual(expectedBuf, providedSigBuf)) {
        sigValid = true;
        break;
      }
    }
    if (!sigValid) return null;

    try {
      const jsonStr = Buffer.from(encoded, 'base64url').toString('utf8');
      const parsed = JSON.parse(jsonStr);
      if (!parsed || typeof parsed !== 'object') return null;
      return parsed as T;
    } catch {
      return null;
    }
  }

  public getAuthPersistenceHealth(): AuthPersistenceHealth {
    const { source, coldStartProof } = this.getSigningKeyBundle();
    return {
      coldStartProof,
      signingSource: source,
      statelessV2Enabled: true,
      nonRotatingRefreshEnabled: true,
      activeKeys: this.state.apiKeys.filter((k) => !k.revokedAt).length,
      activeOAuthSessions: this.oauthSessions.size,
      revokedKeysCount: Math.max(
        this.state.revokedKeyIds?.length || 0,
        this.state.revokedKeyHashes?.length || 0
      ),
    };
  }

  private loadState(): AuthPersistedState {
    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as AuthPersistedState;
        return {
          ownerPin: parsed.ownerPin || null,
          apiKeys: Array.isArray(parsed.apiKeys)
            ? parsed.apiKeys.map((k) => ({
                ...k,
                connectedAt: k.connectedAt ?? k.lastUsedAt ?? null,
              }))
            : [],
          oauthClients: Array.isArray(parsed.oauthClients) ? parsed.oauthClients : [],
          oauthSessions: Array.isArray(parsed.oauthSessions) ? parsed.oauthSessions : [],
          revokedKeyIds: Array.isArray(parsed.revokedKeyIds) ? parsed.revokedKeyIds : [],
          revokedKeyHashes: Array.isArray(parsed.revokedKeyHashes) ? parsed.revokedKeyHashes : [],
          revokedClientIds: Array.isArray(parsed.revokedClientIds) ? parsed.revokedClientIds : [],
        };
      }
    } catch {
      // Fresh state
    }
    return {
      ownerPin: null,
      apiKeys: [],
      oauthClients: [],
      oauthSessions: [],
      revokedKeyIds: [],
      revokedKeyHashes: [],
      revokedClientIds: [],
    };
  }

  /**
   * Restores hashed OAuth access & refresh sessions from disk on server startup/cold-start
   * so connected AI models NEVER lose access or get asked to re-authenticate after restarts.
   */
  private hydrateOAuthSessionsFromState(): void {
    const now = Date.now();
    const persisted = Array.isArray(this.state.oauthSessions) ? this.state.oauthSessions : [];
    const validPersisted: PersistedOAuthSession[] = [];

    for (const s of persisted) {
      if (!s || !s.accessTokenHash || !s.refreshTokenHash || !s.keyId) continue;
      if (this.isKeyIdRevoked(s.keyId) || this.isClientRevoked(s.clientId)) continue;
      const keyRec = this.state.apiKeys.find((k) => k.id === s.keyId && !k.revokedAt);
      if (!keyRec) continue;
      if (keyRec.expiresAt && Date.parse(keyRec.expiresAt) < now) continue;
      if (s.expiresAt < now) continue;

      const session: OAuthTokenSession = {
        accessTokenHash: s.accessTokenHash,
        refreshTokenHash: s.refreshTokenHash,
        keyId: s.keyId,
        tier: keyRec.tier,
        clientId: s.clientId,
        scope: s.scope || 'mcp:tools',
        expiresAt: s.expiresAt,
        createdAt: s.createdAt || now,
        rotatedAt: s.rotatedAt,
      };
      this.oauthSessions.set(session.accessTokenHash, session);
      // Keep the newest session bound to each perpetual refreshTokenHash
      const existingRef = this.refreshLookup.get(session.refreshTokenHash);
      if (!existingRef || session.createdAt >= existingRef.createdAt) {
        this.refreshLookup.set(session.refreshTokenHash, session);
      }
      validPersisted.push(s);
    }

    this.state.oauthSessions = validPersisted.slice(-MAX_PERSISTED_OAUTH_SESSIONS);
  }

  private syncOAuthSessionsToState(): void {
    const now = Date.now();
    const uniqueByAccess = new Map<string, PersistedOAuthSession>();
    for (const sess of this.oauthSessions.values()) {
      if (sess.expiresAt < now) continue;
      if (this.isKeyIdRevoked(sess.keyId) || this.isClientRevoked(sess.clientId)) continue;
      const keyRec = this.state.apiKeys.find((k) => k.id === sess.keyId && !k.revokedAt);
      if (!keyRec) continue;
      uniqueByAccess.set(sess.accessTokenHash, {
        accessTokenHash: sess.accessTokenHash,
        refreshTokenHash: sess.refreshTokenHash,
        keyId: sess.keyId,
        tier: sess.tier,
        clientId: sess.clientId,
        scope: sess.scope,
        expiresAt: sess.expiresAt,
        createdAt: sess.createdAt,
        rotatedAt: sess.rotatedAt,
      });
    }
    const list = Array.from(uniqueByAccess.values())
      .sort((a, b) => a.createdAt - b.createdAt)
      .slice(-MAX_PERSISTED_OAUTH_SESSIONS);
    this.state.oauthSessions = list;
  }

  private persist(): void {
    this.syncOAuthSessionsToState();
    const serialized = JSON.stringify(this.state);
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, serialized, 'utf8');
    fs.renameSync(tmp, this.filePath);
    this.lastUsagePersistAt = Date.now();

    if (this.cloudHydrated && isCloudSqlConfigured()) {
      this.cloudRevision += 1;
      const rev = this.cloudRevision;
      const sha1 = crypto.createHash('sha1').update(serialized).digest('hex');
      this.cloudWriteChain = this.cloudWriteChain
        .then(() =>
          savePortalStateRow({
            key: 'auth_registry',
            payloadJson: serialized,
            sha1,
            revision: rev,
          })
        )
        .catch((err) => {
          console.error('[AuthService] Cloud SQL persist warning:', err);
        });
    }
  }

  private hashSecret(secret: string): string {
    return crypto.createHash('sha256').update(secret).digest('hex');
  }

  private hashPin(pin: string, salt: string): string {
    return crypto.scryptSync(pin, salt, 64).toString('hex');
  }

  private timingSafeHexEqual(a: string, b: string): boolean {
    if (a.length !== b.length) return false;
    try {
      return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
    } catch {
      return false;
    }
  }

  private isKeyIdRevoked(keyId?: string): boolean {
    if (!keyId) return false;
    return Boolean(this.state.revokedKeyIds?.includes(keyId));
  }

  /**
   * Rehydrates a lightweight ApiKeyRecord in RAM/disk after a Cloud Run cold start
   * ONLY when a valid, non-revoked, HMAC-signed v2 token proves ownership.
   */
  private ensureRehydratedKeyRecord(meta: {
    keyId: string;
    label: string;
    tier: ApiKeyTier;
    tabScope: McpTabScope;
    expiresAtMs: number | null;
    rawApiKey?: string;
    clientId?: string;
  }): ApiKeyRecord | null {
    if (this.isKeyIdRevoked(meta.keyId)) return null;
    const existing = this.state.apiKeys.find((k) => k.id === meta.keyId);
    if (existing) {
      if (existing.revokedAt) return null;
      return existing;
    }

    const nowIso = new Date().toISOString();
    const prefix = meta.tier === 'master_dev' ? 'cp_dev_' : 'cp_ai_';
    const record: ApiKeyRecord = {
      id: meta.keyId,
      label: normalizeAiModelName(sanitizeText(meta.label || 'Connected AI', 60)),
      labelLocked: true,
      tier: meta.tier === 'master_dev' ? 'master_dev' : 'content_ai',
      tabScope: parseMcpTabScope(meta.tabScope),
      keyHash: meta.rawApiKey ? this.hashSecret(meta.rawApiKey) : `rehydrated_${meta.keyId}`,
      oauthClientId: meta.clientId || `cp_cid_${meta.keyId.slice(-12)}`,
      oauthClientSecretHash: '',
      encryptedBearerToken: meta.rawApiKey ? this.encryptBearerToken(meta.rawApiKey) : undefined,
      bearerPreview: meta.rawApiKey ? this.buildMaskedPreview(meta.rawApiKey) : `${prefix}••••••••••••`,
      createdAt: nowIso,
      expiresAt: meta.expiresAtMs ? new Date(meta.expiresAtMs).toISOString() : null,
      revokedAt: null,
      connectedAt: nowIso,
      lastUsedAt: nowIso,
      totalCalls: 0,
      lastModelName: null,
    };
    this.state.apiKeys.unshift(record);
    this.persist();
    return record;
  }

  // ==================== SAFE AUTH BACKUP SNAPSHOT (ZERO PLAINTEXT TOKENS) ====================

  public exportSafeAuthSnapshot(): SafeAuthBackupSnapshot {
    this.syncOAuthSessionsToState();
    return {
      version: 1,
      apiKeys: this.state.apiKeys.map((k) => ({ ...k })),
      oauthClients: this.state.oauthClients.map((c) => ({ ...c })),
      oauthSessions: (this.state.oauthSessions || []).map((s) => ({ ...s })),
      revokedKeyIds: [...(this.state.revokedKeyIds || [])],
      revokedKeyHashes: [...(this.state.revokedKeyHashes || [])],
      revokedClientIds: [...(this.state.revokedClientIds || [])],
    };
  }

  public mergeSafeAuthSnapshot(snapshot: Partial<SafeAuthBackupSnapshot> | undefined): {
    restoredKeys: number;
    restoredRevocations: number;
  } {
    if (!snapshot || typeof snapshot !== 'object') {
      return { restoredKeys: 0, restoredRevocations: 0 };
    }

    this.state.revokedKeyIds = this.state.revokedKeyIds || [];
    this.state.revokedKeyHashes = this.state.revokedKeyHashes || [];
    this.state.revokedClientIds = this.state.revokedClientIds || [];

    let restoredRevocations = 0;
    for (const id of Array.isArray(snapshot.revokedKeyIds) ? snapshot.revokedKeyIds : []) {
      if (typeof id === 'string' && id && !this.state.revokedKeyIds.includes(id)) {
        this.state.revokedKeyIds.push(id);
        restoredRevocations++;
      }
    }
    for (const h of Array.isArray(snapshot.revokedKeyHashes) ? snapshot.revokedKeyHashes : []) {
      if (typeof h === 'string' && h && !this.state.revokedKeyHashes.includes(h)) {
        this.state.revokedKeyHashes.push(h);
        restoredRevocations++;
      }
    }
    for (const cid of Array.isArray(snapshot.revokedClientIds) ? snapshot.revokedClientIds : []) {
      if (typeof cid === 'string' && cid && !this.state.revokedClientIds.includes(cid)) {
        this.state.revokedClientIds.push(cid);
        restoredRevocations++;
      }
    }

    this.state.revokedKeyIds = this.state.revokedKeyIds.slice(-MAX_REVOCATION_ENTRIES);
    this.state.revokedKeyHashes = this.state.revokedKeyHashes.slice(-MAX_REVOCATION_ENTRIES);
    this.state.revokedClientIds = this.state.revokedClientIds.slice(-MAX_REVOCATION_ENTRIES);

    let restoredKeys = 0;
    const existingIds = new Set(this.state.apiKeys.map((k) => k.id));
    for (const k of Array.isArray(snapshot.apiKeys) ? snapshot.apiKeys : []) {
      if (!k || typeof k.id !== 'string' || !k.keyHash) continue;
      if (this.isKeyIdRevoked(k.id) || this.state.revokedKeyHashes.includes(k.keyHash) || k.revokedAt) {
        continue;
      }
      if (!existingIds.has(k.id)) {
        this.state.apiKeys.push({ ...k });
        existingIds.add(k.id);
        restoredKeys++;
      }
    }

    const existingClients = new Set(this.state.oauthClients.map((c) => c.clientId));
    for (const c of Array.isArray(snapshot.oauthClients) ? snapshot.oauthClients : []) {
      if (!c || typeof c.clientId !== 'string' || this.isClientRevoked(c.clientId)) continue;
      if (!existingClients.has(c.clientId)) {
        this.state.oauthClients.push({ ...c });
        existingClients.add(c.clientId);
      }
    }

    if (Array.isArray(snapshot.oauthSessions)) {
      this.state.oauthSessions = [...(this.state.oauthSessions || []), ...snapshot.oauthSessions];
    }

    // Remove any currently active sessions that are now blocked by restored revocations
    for (const [accHash, sess] of this.oauthSessions.entries()) {
      if (this.isKeyIdRevoked(sess.keyId) || this.isClientRevoked(sess.clientId)) {
        this.oauthSessions.delete(accHash);
      }
    }
    for (const [refHash, sess] of this.refreshLookup.entries()) {
      if (this.isKeyIdRevoked(sess.keyId) || this.isClientRevoked(sess.clientId)) {
        this.refreshLookup.delete(refHash);
      }
    }

    this.hydrateOAuthSessionsFromState();
    this.persist();
    return { restoredKeys, restoredRevocations };
  }

  // ==================== AES-256-GCM BEARER TOKEN VAULT ====================

  /**
   * Derives a stable 32-byte AES-256-GCM key exclusively from server-side material
   * (process.env.OWNER_SESSION_SECRET -> process.env.OWNER_PIN -> persisted scrypt Owner PIN hash).
   * Zero hardcoded keys and zero plaintext secrets on disk.
   */
  private deriveVaultKey(pinOverride?: OwnerPinRecord | null): Buffer | null {
    const envSecret = (process.env.OWNER_SESSION_SECRET || '').trim();
    if (envSecret.length >= 16) {
      return crypto.createHash('sha256').update(`nexgen_vault_v1:env:${envSecret}`).digest();
    }
    const envPin = (process.env.OWNER_PIN || '').trim();
    if (envPin.length >= 6) {
      return crypto.createHash('sha256').update(`nexgen_vault_v1:pin:${envPin}`).digest();
    }
    const pinRec = pinOverride !== undefined ? pinOverride : this.state.ownerPin;
    if (pinRec && pinRec.salt && pinRec.hash) {
      return crypto
        .createHash('sha256')
        .update(`nexgen_vault_v1:owner:${pinRec.salt}:${pinRec.hash}`)
        .digest();
    }
    return null;
  }

  private encryptBearerToken(rawToken: string, pinOverride?: OwnerPinRecord | null): EncryptedSecretBox | undefined {
    const key = this.deriveVaultKey(pinOverride);
    if (!key) return undefined;
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const ct = Buffer.concat([cipher.update(rawToken, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return {
      v: 1,
      iv: iv.toString('base64url'),
      tag: tag.toString('base64url'),
      ct: ct.toString('base64url'),
    };
  }

  private decryptBearerToken(box: EncryptedSecretBox | undefined, pinOverride?: OwnerPinRecord | null): string | null {
    if (!box || box.v !== 1 || !box.iv || !box.tag || !box.ct) return null;
    const key = this.deriveVaultKey(pinOverride);
    if (!key) return null;
    try {
      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        key,
        Buffer.from(box.iv, 'base64url')
      );
      decipher.setAuthTag(Buffer.from(box.tag, 'base64url'));
      const plain = Buffer.concat([
        decipher.update(Buffer.from(box.ct, 'base64url')),
        decipher.final(),
      ]).toString('utf8');
      return plain || null;
    } catch {
      return null;
    }
  }

  private buildMaskedPreview(rawToken: string): string {
    const prefix = rawToken.startsWith('cp_dev_') ? 'cp_dev_' : 'cp_ai_';
    const tail = rawToken.slice(-4);
    return `${prefix}••••••••••••${tail}`;
  }

  public isOwnerPinConfigured(): { configured: boolean; viaEnv: boolean } {
    const envPin = (process.env.OWNER_PIN || '').trim();
    if (envPin.length >= 6) {
      return { configured: true, viaEnv: true };
    }
    return { configured: Boolean(this.state.ownerPin), viaEnv: false };
  }

  /**
   * First-run atomic Owner PIN claim (locks once claimed or if process.env.OWNER_PIN is set).
   */
  public claimInitialOwnerPin(pin: string): { ok: boolean; error?: string; token?: string } {
    const status = this.isOwnerPinConfigured();
    if (status.configured) {
      return { ok: false, error: 'Owner PIN is already configured.' };
    }
    const clean = (pin || '').trim();
    if (clean.length < 6 || clean.length > 64) {
      return { ok: false, error: 'PIN must be between 6 and 64 characters.' };
    }
    const salt = crypto.randomBytes(16).toString('hex');
    this.state.ownerPin = {
      salt,
      hash: this.hashPin(clean, salt),
      updatedAt: new Date().toISOString(),
    };
    this.persist();
    return { ok: true, token: this.issueOwnerSessionToken() };
  }

  public unlockOwner(pin: string, clientIp: string): { ok: boolean; error?: string; token?: string; retryAfterSec?: number } {
    const now = Date.now();
    const attempt = this.pinAttempts.get(clientIp);
    if (attempt && attempt.lockedUntil > now) {
      return {
        ok: false,
        error: 'Too many failed attempts. Please wait before retrying.',
        retryAfterSec: Math.ceil((attempt.lockedUntil - now) / 1000),
      };
    }

    const clean = (pin || '').trim();
    const envPin = (process.env.OWNER_PIN || '').trim();
    let valid = false;

    if (envPin.length >= 6) {
      const h1 = this.hashSecret(clean);
      const h2 = this.hashSecret(envPin);
      valid = this.timingSafeHexEqual(h1, h2);
    } else if (this.state.ownerPin) {
      const candidateHash = this.hashPin(clean, this.state.ownerPin.salt);
      valid = this.timingSafeHexEqual(candidateHash, this.state.ownerPin.hash);
    } else {
      return { ok: false, error: 'Owner PIN not claimed yet. Please set your initial Owner PIN.' };
    }

    if (!valid) {
      const nextCount = (attempt?.count || 0) + 1;
      this.pinAttempts.set(clientIp, {
        count: nextCount,
        lockedUntil: nextCount >= MAX_PIN_ATTEMPTS ? now + PIN_LOCKOUT_MS : 0,
      });
      return { ok: false, error: 'Invalid Owner PIN.' };
    }

    this.pinAttempts.delete(clientIp);
    return { ok: true, token: this.issueOwnerSessionToken() };
  }

  public changeOwnerPin(currentPin: string, newPin: string): { ok: boolean; error?: string } {
    if ((process.env.OWNER_PIN || '').trim().length >= 6) {
      return {
        ok: false,
        error: 'OWNER_PIN is managed via environment secrets. Update it in Settings -> Secrets.',
      };
    }
    if (!this.state.ownerPin) {
      return { ok: false, error: 'Owner PIN not initialized.' };
    }
    const currentHash = this.hashPin((currentPin || '').trim(), this.state.ownerPin.salt);
    if (!this.timingSafeHexEqual(currentHash, this.state.ownerPin.hash)) {
      return { ok: false, error: 'Current PIN is incorrect.' };
    }
    const cleanNew = (newPin || '').trim();
    if (cleanNew.length < 6 || cleanNew.length > 64) {
      return { ok: false, error: 'New PIN must be between 6 and 64 characters.' };
    }

    const oldPinRec = this.state.ownerPin;
    const salt = crypto.randomBytes(16).toString('hex');
    const nextPinRec: OwnerPinRecord = {
      salt,
      hash: this.hashPin(cleanNew, salt),
      updatedAt: new Date().toISOString(),
    };

    // Atomically re-encrypt all active stored Bearer tokens with the new PIN-derived wrapping key
    const reencrypted = new Map<string, EncryptedSecretBox>();
    for (const k of this.state.apiKeys) {
      if (!k.revokedAt && k.encryptedBearerToken) {
        const plain = this.decryptBearerToken(k.encryptedBearerToken, oldPinRec);
        if (plain) {
          const nextBox = this.encryptBearerToken(plain, nextPinRec);
          if (nextBox) reencrypted.set(k.id, nextBox);
        }
      }
    }

    this.state.ownerPin = nextPinRec;
    for (const k of this.state.apiKeys) {
      const nextBox = reencrypted.get(k.id);
      if (nextBox) {
        k.encryptedBearerToken = nextBox;
      }
    }
    this.persist();
    return { ok: true };
  }

  private issueOwnerSessionToken(): string {
    const now = Date.now();
    const expiresAt = now + OWNER_SESSION_TTL_MS;
    const payload: StatelessOwnerSessionPayload = {
      k: 'own',
      i: now,
      e: expiresAt,
      n: crypto.randomBytes(10).toString('base64url'),
    };
    const token = this.signV2Token('own_v2.', payload);
    this.ownerSessions.set(this.hashSecret(token), {
      issuedAt: now,
      expiresAt,
    });
    return token;
  }

  public verifyOwnerSession(authHeader: string | undefined): boolean {
    const token = extractBearerToken(authHeader);
    if (!token || !token.startsWith('own_')) return false;
    const hashed = this.hashSecret(token);
    if (this.revokedOwnerSessionHashes.has(hashed)) return false;

    const session = this.ownerSessions.get(hashed);
    if (session) {
      if (Date.now() > session.expiresAt) {
        this.ownerSessions.delete(hashed);
        return false;
      }
      return true;
    }

    // Stateless v2 verification across Cloud Run cold starts / multi-instance replicas
    if (token.startsWith('own_v2.')) {
      const payload = this.verifyV2Token<StatelessOwnerSessionPayload>(token, 'own_v2.');
      if (payload && payload.k === 'own' && typeof payload.e === 'number' && payload.e > Date.now()) {
        this.ownerSessions.set(hashed, { issuedAt: payload.i || Date.now(), expiresAt: payload.e });
        return true;
      }
    }
    return false;
  }

  public revokeOwnerSession(authHeader: string | undefined): void {
    const token = extractBearerToken(authHeader);
    if (!token) return;
    const hashed = this.hashSecret(token);
    this.ownerSessions.delete(hashed);
    this.revokedOwnerSessionHashes.add(hashed);
    if (this.revokedOwnerSessionHashes.size > 500) {
      const first = this.revokedOwnerSessionHashes.values().next().value;
      if (first) this.revokedOwnerSessionHashes.delete(first);
    }
  }

  // ==================== 2-TIER MCP API KEY REGISTRY ====================

  private buildSignedApiKey(params: {
    id: string;
    label: string;
    tier: ApiKeyTier;
    tabScope: McpTabScope;
    expiresAtMs: number | null;
    issuedAtMs: number;
  }): string {
    const prefix = params.tier === 'master_dev' ? 'cp_dev_v2.' : 'cp_ai_v2.';
    const payload: StatelessApiKeyPayload = {
      k: 'ak',
      id: params.id,
      l: params.label,
      t: params.tier,
      s: params.tabScope,
      e: params.expiresAtMs,
      i: params.issuedAtMs,
      n: crypto.randomBytes(8).toString('base64url'),
    };
    return this.signV2Token(prefix, payload);
  }

  public createApiKey(params: {
    label: string;
    tier: ApiKeyTier;
    tabScope?: McpTabScope;
    expiryHours?: number | null; // null = Always Valid
    baseUrl: string;
  }): {
    record: SafeApiKeyView;
    connector: {
      customName: string;
      tabScope: McpTabScope;
      remoteMcpUrl: string;
      remoteMcpUrlAlias: string;
      oauthDiscoveryUrl: string;
      oauthClientId: string;
      oauthClientSecret: string;
      directFullLink: string;
      directFullLinkAlias: string;
      bearerToken: string;
    };
  } {
    const cleanLabel = normalizeAiModelName(sanitizeText(params.label || 'Connected AI', 60));
    const tabScope = parseMcpTabScope(params.tabScope);
    const now = new Date();
    const nowMs = now.getTime();
    const expiresAtMs =
      params.expiryHours && params.expiryHours > 0
        ? nowMs + params.expiryHours * 60 * 60 * 1000
        : null;
    const expiresAt = expiresAtMs ? new Date(expiresAtMs).toISOString() : null;

    const keyId = `key_${nowMs}_${crypto.randomBytes(3).toString('hex')}`;
    const rawKey = this.buildSignedApiKey({
      id: keyId,
      label: cleanLabel,
      tier: params.tier,
      tabScope,
      expiresAtMs,
      issuedAtMs: nowMs,
    });
    const oauthClientId = `cp_cid_${crypto.randomBytes(12).toString('hex')}`;
    const oauthClientSecret = `cp_csec_${crypto.randomBytes(24).toString('base64url')}`;

    const encryptedBearerToken = this.encryptBearerToken(rawKey);
    const record: ApiKeyRecord = {
      id: keyId,
      label: cleanLabel,
      labelLocked: true,
      tier: params.tier,
      tabScope,
      keyHash: this.hashSecret(rawKey),
      oauthClientId,
      oauthClientSecretHash: this.hashSecret(oauthClientSecret),
      encryptedBearerToken,
      bearerPreview: this.buildMaskedPreview(rawKey),
      createdAt: now.toISOString(),
      expiresAt,
      revokedAt: null,
      connectedAt: null,
      lastUsedAt: null,
      totalCalls: 0,
      lastModelName: null,
    };

    this.state.apiKeys.unshift(record);
    this.persist();

    const cleanBase = params.baseUrl.replace(/\/+$/, '');
    const remoteMcpUrl = `${cleanBase}${getMcpPathForScope(tabScope, false)}`;
    const remoteMcpUrlAlias = `${cleanBase}${getMcpPathForScope(tabScope, true)}`;
    return {
      record: this.toSafeKeyView(record),
      connector: {
        customName: record.label,
        tabScope,
        remoteMcpUrl,
        remoteMcpUrlAlias,
        oauthDiscoveryUrl: `${cleanBase}/.well-known/oauth-authorization-server`,
        oauthClientId,
        oauthClientSecret,
        directFullLink: `${remoteMcpUrl}?key=${encodeURIComponent(rawKey)}`,
        directFullLinkAlias: `${remoteMcpUrlAlias}?key=${encodeURIComponent(rawKey)}`,
        bearerToken: rawKey,
      },
    };
  }

  private toSafeKeyView(r: ApiKeyRecord): SafeApiKeyView {
    const prefix = r.tier === 'master_dev' ? 'cp_dev_' : 'cp_ai_';
    const todayIst = getIstDateKey();
    const dailyCalls = r.dailyCallsDateIst === todayIst ? Math.max(0, Number(r.dailyCalls || 0)) : 0;
    return {
      id: r.id,
      label: r.label,
      labelLocked: r.labelLocked,
      tier: r.tier,
      tabScope: parseMcpTabScope(r.tabScope),
      oauthClientId: r.oauthClientId,
      bearerPreview: r.bearerPreview || `${prefix}••••••••••••`,
      hasStoredBearerToken: Boolean(r.encryptedBearerToken && !r.revokedAt),
      createdAt: r.createdAt,
      expiresAt: r.expiresAt,
      revokedAt: r.revokedAt,
      connectedAt: r.connectedAt ?? null,
      lastUsedAt: r.lastUsedAt,
      totalCalls: r.totalCalls,
      dailyCalls,
      dailyCallsDateIst: todayIst,
      customInstructions: r.customInstructions || '',
      customInstructionsUpdatedAt: r.customInstructionsUpdatedAt ?? null,
      assignedTeamMemberId: r.assignedTeamMemberId ?? null,
      assignedTeamMemberIds: getAssignedTeamMemberIds(r),
      scheduleMemberBindings: Array.isArray(r.scheduleMemberBindings) ? r.scheduleMemberBindings : [],
      lastActiveByTeamMember: r.lastActiveByTeamMember || {},
      lastModelName: r.lastModelName,
      reportedClientInfo: r.reportedClientInfo ?? null,
      lastDirectivesReadAt: r.lastDirectivesReadAt ?? null,
      acknowledgedDirectiveIds: Array.isArray(r.acknowledgedDirectiveIds) ? r.acknowledgedDirectiveIds : [],
    };
  }

  public listApiKeys(): SafeApiKeyView[] {
    return this.state.apiKeys.filter((k) => !k.revokedAt).map((k) => this.toSafeKeyView(k));
  }

  public getKeyById(keyId: string): SafeApiKeyView | null {
    const rec = this.state.apiKeys.find((k) => k.id === keyId && !k.revokedAt);
    return rec ? this.toSafeKeyView(rec) : null;
  }

  public getKeyDirectiveAckState(keyId: string): { lastDirectivesReadAt: string | null; acknowledgedDirectiveIds: string[] } {
    const rec = this.state.apiKeys.find((k) => k.id === keyId && !k.revokedAt);
    if (!rec) return { lastDirectivesReadAt: null, acknowledgedDirectiveIds: [] };
    return {
      lastDirectivesReadAt: rec.lastDirectivesReadAt ?? null,
      acknowledgedDirectiveIds: Array.isArray(rec.acknowledgedDirectiveIds) ? rec.acknowledgedDirectiveIds : [],
    };
  }

  public acknowledgeKeyDirectives(
    keyId: string,
    messageIds: string[]
  ): { lastDirectivesReadAt: string; acknowledgedCount: number; totalAcknowledged: number } | null {
    const rec = this.state.apiKeys.find((k) => k.id === keyId && !k.revokedAt);
    if (!rec) return null;
    const nowIso = new Date().toISOString();
    const existing = new Set(Array.isArray(rec.acknowledgedDirectiveIds) ? rec.acknowledgedDirectiveIds : []);
    let added = 0;
    for (const rawId of messageIds || []) {
      const cleanId = String(rawId || '').trim();
      if (cleanId && !existing.has(cleanId)) {
        existing.add(cleanId);
        added += 1;
      }
    }
    rec.acknowledgedDirectiveIds = Array.from(existing).slice(-300);
    rec.lastDirectivesReadAt = nowIso;
    this.persist();
    return {
      lastDirectivesReadAt: nowIso,
      acknowledgedCount: added,
      totalAcknowledged: rec.acknowledgedDirectiveIds.length,
    };
  }

  public updateKeyCustomInstructions(keyId: string, instructions: string): SafeApiKeyView | null {
    const rec = this.state.apiKeys.find((k) => k.id === keyId && !k.revokedAt);
    if (!rec) return null;
    const cleaned = String(instructions || '')
      .replace(/\r\n/g, '\n')
      .trim()
      .slice(0, 6000);
    rec.customInstructions = cleaned;
    rec.customInstructionsUpdatedAt = cleaned ? new Date().toISOString() : null;
    this.persist();
    return this.toSafeKeyView(rec);
  }

  public assignKeyTeamMember(keyId: string, teamMemberId: string | null): SafeApiKeyView | null {
    return this.assignKeyTeamMembers(keyId, teamMemberId ? [teamMemberId] : []);
  }

  /**
   * Assigns one or multiple NextGenEra Team Members to an AI connector key.
   * Preserves legacy `assignedTeamMemberId` synced to the first assigned member for backward compatibility.
   */
  public assignKeyTeamMembers(keyId: string, teamMemberIds: string[]): SafeApiKeyView | null {
    const rec = this.state.apiKeys.find((k) => k.id === keyId && !k.revokedAt);
    if (!rec) return null;
    const validUnique: string[] = [];
    for (const rawId of teamMemberIds || []) {
      const cleanId = String(rawId || '').trim();
      if (!cleanId) continue;
      const member = getTeamMemberById(cleanId);
      if (member && !validUnique.includes(member.id)) {
        validUnique.push(member.id);
      }
    }
    rec.assignedTeamMemberIds = validUnique;
    rec.assignedTeamMemberId = validUnique[0] ?? null;
    this.persist();
    return this.toSafeKeyView(rec);
  }

  /**
   * 1-Schedule-1-Team-Member Binding Updater (v2.5.0):
   * Maps each AI schedule (with expectedTimeIst e.g. "08:00") strictly to 1 Team Member
   * so only that exact member turns Online when that schedule connects or runs.
   */
  public updateKeyScheduleBindings(
    keyId: string,
    rawBindings: Array<Partial<ScheduleMemberBinding>>
  ): SafeApiKeyView | null {
    const rec = this.state.apiKeys.find((k) => k.id === keyId && !k.revokedAt);
    if (!rec) return null;

    const validSections = new Set<PortalSectionKey>([
      'jobs',
      'current_affairs',
      'exam_subjects',
      'videos',
      'modules',
      'portal',
    ]);

    const normalized: ScheduleMemberBinding[] = [];
    const seenCodes = new Set<string>();
    for (const raw of Array.isArray(rawBindings) ? rawBindings : []) {
      const teamMemberId = String(raw?.teamMemberId || '').trim();
      const member = getTeamMemberById(teamMemberId);
      if (!member) continue;

      const scheduleCode = sanitizeText(raw?.scheduleCode || '', 60)
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '');
      if (!scheduleCode || seenCodes.has(scheduleCode)) continue;
      seenCodes.add(scheduleCode);

      const scheduleTitle = sanitizeText(raw?.scheduleTitle || scheduleCode.replace(/_/g, ' '), 100);
      const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(String(raw?.expectedTimeIst || '').trim());
      const expectedTimeIst = timeMatch
        ? `${String(Math.min(23, Math.max(0, Number(timeMatch[1])))).padStart(2, '0')}:${String(
            Math.min(59, Math.max(0, Number(timeMatch[2])))
          ).padStart(2, '0')}`
        : '09:00';
      const graceMinutes = Math.min(180, Math.max(5, Number(raw?.graceMinutes ?? 20) || 20));
      const sectionHint =
        typeof raw?.sectionHint === 'string' && validSections.has(raw.sectionHint as PortalSectionKey)
          ? (raw.sectionHint as PortalSectionKey)
          : undefined;

      normalized.push({
        id: sanitizeText(raw?.id || `sb_${scheduleCode}_${member.id}`, 80),
        scheduleCode,
        scheduleTitle,
        teamMemberId: member.id,
        expectedTimeIst,
        graceMinutes,
        sectionHint,
      });
    }

    rec.scheduleMemberBindings = normalized;
    // Automatically ensure every bound member is included in assignedTeamMemberIds so live presence tracks them
    const existingAssigned = getAssignedTeamMemberIds(rec);
    const mergedAssigned = Array.from(new Set([...existingAssigned, ...normalized.map((b) => b.teamMemberId)]));
    rec.assignedTeamMemberIds = mergedAssigned;
    rec.assignedTeamMemberId = mergedAssigned[0] ?? null;

    this.persist();
    return this.toSafeKeyView(rec);
  }

  public getAllScheduleMemberBindings(): Array<
    ScheduleMemberBinding & { keyId: string; keyLabel: string; aiModelHint?: string; teamMemberName?: string }
  > {
    const out: Array<
      ScheduleMemberBinding & { keyId: string; keyLabel: string; aiModelHint?: string; teamMemberName?: string }
    > = [];
    for (const k of this.state.apiKeys) {
      if (k.revokedAt) continue;
      for (const b of k.scheduleMemberBindings || []) {
        const member = getTeamMemberById(b.teamMemberId);
        out.push({
          ...b,
          keyId: k.id,
          keyLabel: k.label,
          aiModelHint: k.lastModelName || k.label,
          teamMemberName: member?.name,
        });
      }
    }
    return out;
  }

  /**
   * Records exact active-member heartbeat when a multi-team AI key runs a specific tool/schedule.
   * Ensures ONLY the actively working team member turns Online for 30 minutes.
   */
  public recordTeamMemberActivity(keyId: string, activeMemberId: string | null): void {
    if (!keyId || !activeMemberId) return;
    const rec = this.state.apiKeys.find((k) => k.id === keyId && !k.revokedAt);
    if (!rec) return;
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    rec.lastActiveByTeamMember = rec.lastActiveByTeamMember || {};
    const prevIso = rec.lastActiveByTeamMember[activeMemberId];
    rec.lastActiveByTeamMember[activeMemberId] = nowIso;
    if (!prevIso || nowMs - this.lastUsagePersistAt >= USAGE_PERSIST_THROTTLE_MS) {
      this.persist();
    }
  }

  /**
   * Live 30-minute Online/Offline presence for all 11 NextGenEra Team members.
   * Supports both single-member keys and multi-member / 1-schedule-1-member keys (tracking per-member active heartbeat).
   */
  public getTeamLivePresence(nowMs = Date.now()): TeamMemberLiveView[] {
    const activeKeys = this.state.apiKeys.filter((k) => !k.revokedAt);
    const todayIst = getIstDateKey(nowMs);
    return NEXTGENERA_TEAM_DIRECTORY.map((member) => {
      const linkedKeys = activeKeys.filter(
        (k) =>
          getAssignedTeamMemberIds(k).includes(member.id) ||
          (k.scheduleMemberBindings || []).some((b) => b.teamMemberId === member.id)
      );
      let latestLastUsedAt: string | null = null;
      let latestMs = 0;
      let totalDailyCalls = 0;
      for (const k of linkedKeys) {
        if (k.dailyCallsDateIst === todayIst) {
          totalDailyCalls += Math.max(0, Number(k.dailyCalls || 0));
        }
        const assignedIds = getAssignedTeamMemberIds(k);
        const bindingsCount = (k.scheduleMemberBindings || []).length;
        // Prefer exact per-member heartbeat; fall back to key.lastUsedAt ONLY if strictly 1 member & <=1 schedule on this key
        const candidateTs =
          k.lastActiveByTeamMember?.[member.id] ||
          (assignedIds.length <= 1 && bindingsCount <= 1 ? k.lastUsedAt : null);
        if (candidateTs) {
          const ts = Date.parse(candidateTs);
          if (Number.isFinite(ts) && ts > latestMs) {
            latestMs = ts;
            latestLastUsedAt = candidateTs;
          }
        }
      }
      return {
        ...member,
        isOnline: isTeamMemberOnline(latestLastUsedAt, nowMs),
        lastActiveAt: latestLastUsedAt,
        dailyCalls: totalDailyCalls,
        activeKeyCount: linkedKeys.length,
        assignedKeyCount: linkedKeys.length,
      };
    });
  }

  /**
   * Owner-only retrieval of `6. Bearer Token` for an active (non-revoked) AI key.
   * Decrypts from the server-side AES-256-GCM vault and verifies hash integrity.
   */
  public revealApiKeyBearerToken(
    keyId: string,
    baseUrl?: string
  ): {
    ok: boolean;
    error?: string;
    keyId?: string;
    label?: string;
    tabScope?: McpTabScope;
    remoteMcpUrl?: string;
    bearerToken?: string;
    directFullLink?: string;
    directFullLinkAlias?: string;
    oauthClientId?: string;
  } {
    const rec = this.state.apiKeys.find((k) => k.id === keyId && !k.revokedAt);
    if (!rec) {
      return { ok: false, error: 'Active AI connector key not found or already terminated.' };
    }
    if (rec.expiresAt && Date.parse(rec.expiresAt) < Date.now()) {
      return { ok: false, error: 'This AI connector key has expired.' };
    }
    if (!rec.encryptedBearerToken) {
      return {
        ok: false,
        error:
          'This legacy key was created before v1.5.1 one-way vault upgrade. Click "Refresh 6. Bearer Token" once to enable reusable copy.',
      };
    }
    const plain = this.decryptBearerToken(rec.encryptedBearerToken);
    if (!plain || !this.timingSafeHexEqual(this.hashSecret(plain), rec.keyHash)) {
      return {
        ok: false,
        error:
          'Stored Bearer Token could not be unlocked with current Owner key. Click "Refresh 6. Bearer Token" to issue a fresh copyable token.',
      };
    }
    const cleanBase = (baseUrl || '').replace(/\/+$/, '');
    const scope = parseMcpTabScope(rec.tabScope);
    const mcpPath = getMcpPathForScope(scope, false);
    const mcpAlias = getMcpPathForScope(scope, true);
    return {
      ok: true,
      keyId: rec.id,
      label: rec.label,
      tabScope: scope,
      remoteMcpUrl: cleanBase ? `${cleanBase}${mcpPath}` : undefined,
      bearerToken: plain,
      oauthClientId: rec.oauthClientId,
      directFullLink: cleanBase ? `${cleanBase}${mcpPath}?key=${encodeURIComponent(plain)}` : undefined,
      directFullLinkAlias: cleanBase ? `${cleanBase}${mcpAlias}?key=${encodeURIComponent(plain)}` : undefined,
    };
  }

  /**
   * Rotates ONLY the `6. Bearer Token` on an active key (useful for pre-v1.5.1 legacy keys),
   * permanently blacklisting the old keyHash while preserving the existing OAuth Client ID and label.
   */
  public rotateApiKeyBearerToken(
    keyId: string,
    baseUrl: string
  ): {
    ok: boolean;
    error?: string;
    key?: SafeApiKeyView;
    bearerToken?: string;
    remoteMcpUrl?: string;
    directFullLink?: string;
    directFullLinkAlias?: string;
  } {
    const rec = this.state.apiKeys.find((k) => k.id === keyId && !k.revokedAt);
    if (!rec) {
      return { ok: false, error: 'Active AI connector key not found.' };
    }
    this.state.revokedKeyHashes = this.state.revokedKeyHashes || [];
    if (!this.state.revokedKeyHashes.includes(rec.keyHash)) {
      this.state.revokedKeyHashes.push(rec.keyHash);
      if (this.state.revokedKeyHashes.length > MAX_REVOCATION_ENTRIES) {
        this.state.revokedKeyHashes = this.state.revokedKeyHashes.slice(-MAX_REVOCATION_ENTRIES);
      }
    }

    const scope = parseMcpTabScope(rec.tabScope);
    const nextRawKey = this.buildSignedApiKey({
      id: rec.id,
      label: rec.label,
      tier: rec.tier,
      tabScope: scope,
      expiresAtMs: rec.expiresAt ? Date.parse(rec.expiresAt) : null,
      issuedAtMs: Date.now(),
    });
    rec.keyHash = this.hashSecret(nextRawKey);
    rec.encryptedBearerToken = this.encryptBearerToken(nextRawKey);
    rec.bearerPreview = this.buildMaskedPreview(nextRawKey);
    this.persist();

    const cleanBase = baseUrl.replace(/\/+$/, '');
    const mcpPath = getMcpPathForScope(scope, false);
    const mcpAlias = getMcpPathForScope(scope, true);
    return {
      ok: true,
      key: this.toSafeKeyView(rec),
      bearerToken: nextRawKey,
      remoteMcpUrl: `${cleanBase}${mcpPath}`,
      directFullLink: `${cleanBase}${mcpPath}?key=${encodeURIComponent(nextRawKey)}`,
      directFullLinkAlias: `${cleanBase}${mcpAlias}?key=${encodeURIComponent(nextRawKey)}`,
    };
  }

  public renameApiKeyLabel(keyId: string, newLabel: string): SafeApiKeyView | null {
    const rec = this.state.apiKeys.find((k) => k.id === keyId && !k.revokedAt);
    if (!rec) return null;
    rec.label = normalizeAiModelName(sanitizeText(newLabel, 60));
    rec.labelLocked = true;
    this.persist();
    return this.toSafeKeyView(rec);
  }

  /**
   * Permanent Complete Termination:
   * - ALWAYS permanently blacklists keyId, keyHash & ALL linked OAuth client IDs on disk (even if purgeRecord=true)
   * - Blocks both stateful AND stateless v2 tokens (access, refresh, auth code, bearer key) immediately
   * - Immediately wipes encryptedBearerToken so 6. Bearer Token is gone forever
   * - Purges ALL active OAuth access tokens, refresh tokens (including grace responses), auth codes, and persisted sessions
   * - Purges dynamic OAuth clients linked to this key
   * - Fires onKeyRevoked listeners to immediately close live MCP SSE streams & clear banners
   */
  public revokeApiKey(keyId: string, purgeRecord = false): boolean {
    const idx = this.state.apiKeys.findIndex((k) => k.id === keyId);
    if (idx === -1) return false;
    const rec = this.state.apiKeys[idx];

    this.state.revokedKeyIds = this.state.revokedKeyIds || [];
    this.state.revokedKeyHashes = this.state.revokedKeyHashes || [];
    this.state.revokedClientIds = this.state.revokedClientIds || [];

    if (!this.state.revokedKeyIds.includes(keyId)) {
      this.state.revokedKeyIds.push(keyId);
    }
    if (rec.keyHash && !this.state.revokedKeyHashes.includes(rec.keyHash)) {
      this.state.revokedKeyHashes.push(rec.keyHash);
    }
    if (rec.oauthClientId && !this.state.revokedClientIds.includes(rec.oauthClientId)) {
      this.state.revokedClientIds.push(rec.oauthClientId);
    }

    // Immediately destroy encrypted Bearer Token vault entry
    rec.encryptedBearerToken = undefined;
    rec.revokedAt = new Date().toISOString();

    if (purgeRecord) {
      this.state.apiKeys.splice(idx, 1);
    }

    // Collect every dynamic OAuth client ID used by sessions, auth codes, or registered clients for this key
    const dynamicClientIds = new Set<string>();
    for (const c of this.state.oauthClients) {
      if (c.linkedKeyId === keyId && c.clientId) {
        dynamicClientIds.add(c.clientId);
      }
    }
    for (const [code, codeRec] of this.oauthCodes.entries()) {
      if (codeRec.keyId === keyId) {
        if (codeRec.clientId) dynamicClientIds.add(codeRec.clientId);
        this.oauthCodes.delete(code);
      }
    }
    for (const [accHash, sess] of this.oauthSessions.entries()) {
      if (sess.keyId === keyId) {
        if (sess.clientId) dynamicClientIds.add(sess.clientId);
        sess.graceResponse = undefined;
        this.oauthSessions.delete(accHash);
      }
    }
    for (const [refHash, sess] of this.refreshLookup.entries()) {
      if (sess.keyId === keyId) {
        if (sess.clientId) dynamicClientIds.add(sess.clientId);
        sess.graceResponse = undefined;
        this.refreshLookup.delete(refHash);
      }
    }

    // Purge persisted OAuth sessions belonging to this key
    this.state.oauthSessions = (this.state.oauthSessions || []).filter((s) => s.keyId !== keyId);

    // Remove linked dynamic clients & permanently block every single one of them
    this.state.oauthClients = this.state.oauthClients.filter(
      (c) => c.linkedKeyId !== keyId && !dynamicClientIds.has(c.clientId)
    );
    for (const cid of dynamicClientIds) {
      if (cid && !this.state.revokedClientIds.includes(cid)) {
        this.state.revokedClientIds.push(cid);
      }
    }

    // Keep blocklists bounded cleanly
    if (this.state.revokedKeyIds.length > MAX_REVOCATION_ENTRIES) {
      this.state.revokedKeyIds = this.state.revokedKeyIds.slice(-MAX_REVOCATION_ENTRIES);
    }
    if (this.state.revokedKeyHashes.length > MAX_REVOCATION_ENTRIES) {
      this.state.revokedKeyHashes = this.state.revokedKeyHashes.slice(-MAX_REVOCATION_ENTRIES);
    }
    if (this.state.revokedClientIds.length > MAX_REVOCATION_ENTRIES) {
      this.state.revokedClientIds = this.state.revokedClientIds.slice(-MAX_REVOCATION_ENTRIES);
    }

    this.persist();

    for (const listener of this.revokeListeners) {
      try {
        listener(keyId, rec.label);
      } catch {
        // Ignore listener errors
      }
    }
    return true;
  }

  public isClientRevoked(clientId?: string): boolean {
    if (!clientId) return false;
    return Boolean(this.state.revokedClientIds?.includes(clientId));
  }

  public verifyMcpAuth(params: {
    authHeader?: string;
    queryKey?: string;
    reportedModel?: string;
    reportedClientInfo?: string;
  }): VerifiedMcpPrincipal | null {
    const nowMs = Date.now();
    let candidateToken = '';
    let authMethod: VerifiedMcpPrincipal['authMethod'] = 'bearer';

    const bearerFromHeader = extractBearerToken(params.authHeader);
    if (bearerFromHeader) {
      candidateToken = bearerFromHeader;
      authMethod = 'bearer';
    } else if (params.queryKey) {
      candidateToken = normalizeApiKeyInput(params.queryKey);
      authMethod = 'query_key';
    }

    if (!candidateToken) return null;
    const tokenHash = this.hashSecret(candidateToken);

    // Permanent termination blocklist check (ALWAYS checked first!)
    if (this.state.revokedKeyHashes?.includes(tokenHash)) {
      return null;
    }

    // 1. Check stateful OAuth 2.1 access token table first (fast path, disk-hydrated)
    const oauthSess = this.oauthSessions.get(tokenHash);
    if (oauthSess) {
      if (
        oauthSess.expiresAt < nowMs ||
        this.isKeyIdRevoked(oauthSess.keyId) ||
        this.isClientRevoked(oauthSess.clientId)
      ) {
        this.oauthSessions.delete(tokenHash);
        return null;
      }
      const keyRec = this.state.apiKeys.find((k) => k.id === oauthSess.keyId);
      if (!keyRec || keyRec.revokedAt || (keyRec.expiresAt && Date.parse(keyRec.expiresAt) < nowMs)) {
        this.oauthSessions.delete(tokenHash);
        return null;
      }
      this.touchKeyUsage(keyRec, params.reportedModel, false, params.reportedClientInfo);
      return {
        keyId: keyRec.id,
        label: keyRec.label,
        tier: keyRec.tier,
        tabScope: parseMcpTabScope(keyRec.tabScope),
        authMethod: 'oauth',
        customInstructions: keyRec.customInstructions || '',
        assignedTeamMemberId: keyRec.assignedTeamMemberId ?? null,
        assignedTeamMemberIds: getAssignedTeamMemberIds(keyRec),
        scheduleMemberBindings: Array.isArray(keyRec.scheduleMemberBindings) ? keyRec.scheduleMemberBindings : [],
      };
    }

    // 2. Check Direct API Key in registry (fast path for both v1 & v2 keys)
    const keyRec = this.state.apiKeys.find(
      (k) => !k.revokedAt && this.timingSafeHexEqual(k.keyHash, tokenHash)
    );
    if (keyRec) {
      if (this.isKeyIdRevoked(keyRec.id)) return null;
      if (keyRec.expiresAt && Date.parse(keyRec.expiresAt) < nowMs) {
        return null;
      }
      this.touchKeyUsage(keyRec, params.reportedModel, false, params.reportedClientInfo);
      return {
        keyId: keyRec.id,
        label: keyRec.label,
        tier: keyRec.tier,
        tabScope: parseMcpTabScope(keyRec.tabScope),
        authMethod,
        customInstructions: keyRec.customInstructions || '',
        assignedTeamMemberId: keyRec.assignedTeamMemberId ?? null,
        assignedTeamMemberIds: getAssignedTeamMemberIds(keyRec),
        scheduleMemberBindings: Array.isArray(keyRec.scheduleMemberBindings) ? keyRec.scheduleMemberBindings : [],
      };
    }

    // 3. Stateless v2 OAuth Access Token (`oat_v2.*`) — survives Cloud Run cold starts & scale-to-zero wipes!
    if (candidateToken.startsWith('oat_v2.')) {
      const payload = this.verifyV2Token<StatelessOAuthTokenPayload>(candidateToken, 'oat_v2.');
      if (!payload || payload.k !== 'at' || !payload.id) return null;
      if (this.isKeyIdRevoked(payload.id) || this.isClientRevoked(payload.c)) return null;
      if (payload.e && payload.e < nowMs) return null;
      if (payload.ke && payload.ke < nowMs) return null;

      const rehydrated = this.ensureRehydratedKeyRecord({
        keyId: payload.id,
        label: payload.l,
        tier: payload.t,
        tabScope: payload.s,
        expiresAtMs: payload.ke,
        clientId: payload.c,
      });
      if (!rehydrated) return null;
      if (rehydrated.expiresAt && Date.parse(rehydrated.expiresAt) < nowMs) return null;

      // Cache into oauthSessions so subsequent calls hit fast-path RAM
      this.oauthSessions.set(tokenHash, {
        accessTokenHash: tokenHash,
        refreshTokenHash: `stateless_${payload.id}_${payload.c}`,
        keyId: rehydrated.id,
        tier: rehydrated.tier,
        clientId: payload.c,
        scope: payload.sc || 'mcp:tools',
        expiresAt: payload.e || nowMs + OAUTH_ACCESS_TTL_MS,
        createdAt: payload.i || nowMs,
      });
      this.touchKeyUsage(rehydrated, params.reportedModel);
      return {
        keyId: rehydrated.id,
        label: rehydrated.label,
        tier: rehydrated.tier,
        tabScope: parseMcpTabScope(rehydrated.tabScope),
        authMethod: 'oauth',
        customInstructions: rehydrated.customInstructions || '',
        assignedTeamMemberId: rehydrated.assignedTeamMemberId ?? null,
        assignedTeamMemberIds: getAssignedTeamMemberIds(rehydrated),
        scheduleMemberBindings: Array.isArray(rehydrated.scheduleMemberBindings) ? rehydrated.scheduleMemberBindings : [],
      };
    }

    // 4. Stateless v2 Direct API Key (`cp_ai_v2.*` / `cp_dev_v2.*`) — survives Cloud Run cold starts!
    const v2Prefix = candidateToken.startsWith('cp_dev_v2.')
      ? 'cp_dev_v2.'
      : candidateToken.startsWith('cp_ai_v2.')
      ? 'cp_ai_v2.'
      : null;
    if (v2Prefix) {
      const payload = this.verifyV2Token<StatelessApiKeyPayload>(candidateToken, v2Prefix);
      if (!payload || payload.k !== 'ak' || !payload.id) return null;
      if (this.isKeyIdRevoked(payload.id)) return null;
      if (payload.e && payload.e < nowMs) return null;

      // If key exists in state (e.g. rotated or revoked), enforce current record's keyHash/revokedAt!
      // If it was previously partially rehydrated from an OAuth token (`rehydrated_...`), upgrade it with the authentic keyHash & vault entry!
      const existingRec = this.state.apiKeys.find((k) => k.id === payload.id);
      if (existingRec) {
        if (existingRec.revokedAt) return null;
        if (existingRec.keyHash.startsWith('rehydrated_')) {
          existingRec.keyHash = tokenHash;
          existingRec.encryptedBearerToken = this.encryptBearerToken(candidateToken);
          existingRec.bearerPreview = this.buildMaskedPreview(candidateToken);
          this.persist();
        } else if (!this.timingSafeHexEqual(existingRec.keyHash, tokenHash)) {
          return null;
        }
      }

      const rehydrated = this.ensureRehydratedKeyRecord({
        keyId: payload.id,
        label: payload.l,
        tier: payload.t,
        tabScope: payload.s,
        expiresAtMs: payload.e,
        rawApiKey: candidateToken,
      });
      if (!rehydrated) return null;
      if (rehydrated.expiresAt && Date.parse(rehydrated.expiresAt) < nowMs) return null;

      this.touchKeyUsage(rehydrated, params.reportedModel, false, params.reportedClientInfo);
      return {
        keyId: rehydrated.id,
        label: rehydrated.label,
        tier: rehydrated.tier,
        tabScope: parseMcpTabScope(rehydrated.tabScope),
        authMethod,
        customInstructions: rehydrated.customInstructions || '',
        assignedTeamMemberId: rehydrated.assignedTeamMemberId ?? null,
        assignedTeamMemberIds: getAssignedTeamMemberIds(rehydrated),
        scheduleMemberBindings: Array.isArray(rehydrated.scheduleMemberBindings) ? rehydrated.scheduleMemberBindings : [],
      };
    }

    return null;
  }

  private touchKeyUsage(
    keyRec: ApiKeyRecord,
    reportedModel?: string,
    forcePersist = false,
    reportedClientInfo?: string
  ): void {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const todayIst = getIstDateKey(nowMs);
    const wasUnconnected = !keyRec.connectedAt;
    if (wasUnconnected) {
      keyRec.connectedAt = nowIso;
    }
    keyRec.lastUsedAt = nowIso;
    keyRec.totalCalls += 1;

    // Auto-reset Today's Calls at midnight IST (00:00 IST)
    if (keyRec.dailyCallsDateIst !== todayIst) {
      keyRec.dailyCallsDateIst = todayIst;
      keyRec.dailyCalls = 1;
    } else {
      keyRec.dailyCalls = Math.max(0, Number(keyRec.dailyCalls || 0)) + 1;
    }

    let modelChanged = false;
    if (reportedModel) {
      const normalized = normalizeAiModelName(reportedModel, keyRec.label);
      if (keyRec.lastModelName !== normalized) {
        keyRec.lastModelName = normalized;
        modelChanged = true;
      }
    }
    if (reportedClientInfo) {
      const cleanClient = sanitizeText(reportedClientInfo, 80);
      if (cleanClient && keyRec.reportedClientInfo !== cleanClient) {
        keyRec.reportedClientInfo = cleanClient;
        modelChanged = true;
      }
    }

    // Immediately persist on first connection, model update, or explicit force;
    // throttle routine call-counter flushes to eliminate per-request disk I/O latency.
    if (
      forcePersist ||
      wasUnconnected ||
      modelChanged ||
      nowMs - this.lastUsagePersistAt >= USAGE_PERSIST_THROTTLE_MS
    ) {
      this.persist();
    }
  }

  // ==================== OAUTH 2.1 + PKCE SERVER ====================

  public registerDynamicOAuthClient(params: {
    client_name?: string;
    redirect_uris?: string[];
    token_endpoint_auth_method?: string;
    grant_types?: string[];
    response_types?: string[];
    scope?: string;
  }): {
    client_id: string;
    client_secret?: string;
    client_id_issued_at: number;
    client_secret_expires_at?: number;
    client_name: string;
    redirect_uris: string[];
    token_endpoint_auth_method: string;
    grant_types: string[];
    response_types: string[];
    scope: string;
  } {
    const clientId = `dcr_${crypto.randomBytes(12).toString('hex')}`;
    const clientName = sanitizeText(params.client_name || 'External AI Client', 80);
    const redirectUris = Array.isArray(params.redirect_uris)
      ? params.redirect_uris
          .filter((u) => typeof u === 'string' && /^(https?:\/\/|http:\/\/localhost|http:\/\/127\.0\.0\.1)/i.test(u))
          .slice(0, 12)
      : [];

    const allowedAuthMethods = ['none', 'client_secret_post', 'client_secret_basic'];
    const requestedMethod = String(params.token_endpoint_auth_method || 'none').trim();
    const tokenEndpointAuthMethod = allowedAuthMethods.includes(requestedMethod) ? requestedMethod : 'none';

    const needsSecret =
      tokenEndpointAuthMethod === 'client_secret_post' || tokenEndpointAuthMethod === 'client_secret_basic';
    const rawClientSecret = needsSecret ? `dcr_sec_${crypto.randomBytes(24).toString('base64url')}` : undefined;

    const supportedGrants = ['authorization_code', 'refresh_token', 'client_credentials'];
    const grantTypes =
      Array.isArray(params.grant_types) && params.grant_types.length > 0
        ? params.grant_types.filter((g) => supportedGrants.includes(String(g)))
        : ['authorization_code', 'refresh_token'];
    const finalGrants = grantTypes.length > 0 ? grantTypes : ['authorization_code', 'refresh_token'];
    const responseTypes =
      Array.isArray(params.response_types) && params.response_types.includes('code') ? ['code'] : ['code'];
    const scope = sanitizeText(params.scope || 'mcp:tools', 120) || 'mcp:tools';

    this.state.oauthClients.push({
      clientId,
      clientSecretHash: rawClientSecret ? this.hashSecret(rawClientSecret) : undefined,
      clientName,
      redirectUris,
      createdAt: new Date().toISOString(),
    });
    if (this.state.oauthClients.length > 100) {
      this.state.oauthClients = this.state.oauthClients.slice(-100);
    }
    this.persist();

    return {
      client_id: clientId,
      ...(rawClientSecret ? { client_secret: rawClientSecret, client_secret_expires_at: 0 } : {}),
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_name: clientName,
      redirect_uris: redirectUris,
      token_endpoint_auth_method: tokenEndpointAuthMethod,
      grant_types: finalGrants,
      response_types: responseTypes,
      scope,
    };
  }

  public createAuthorizationCode(params: {
    clientId: string;
    redirectUri: string;
    codeChallenge: string;
    codeChallengeMethod?: string;
    apiKeyRaw: string;
    scope?: string;
  }): { ok: boolean; code?: string; error?: string } {
    if (this.isClientRevoked(params.clientId)) {
      return { ok: false, error: 'This OAuth client has been permanently terminated.' };
    }
    const normalizedKey = normalizeApiKeyInput(params.apiKeyRaw);
    const principal = this.verifyMcpAuth({ queryKey: normalizedKey });
    if (!principal) {
      return { ok: false, error: 'Invalid or permanently terminated API key for authorization.' };
    }
    const dcr = this.state.oauthClients.find((c) => c.clientId === params.clientId);
    if (dcr) {
      dcr.linkedKeyId = principal.keyId;
      this.persist();
    }

    const keyRec = this.state.apiKeys.find((k) => k.id === principal.keyId);
    const keyExpiresAtMs = keyRec?.expiresAt ? Date.parse(keyRec.expiresAt) : null;
    const expiresAt = Date.now() + OAUTH_CODE_TTL_MS;
    const jti = crypto.randomBytes(10).toString('base64url');
    const cm: 'S256' | 'plain' = params.codeChallengeMethod === 'plain' ? 'plain' : 'S256';
    const scope = params.scope || 'mcp:tools';

    // Signed stateless auth code (`ac_v2.*`) works seamlessly even if /oauth/authorize and /oauth/token hit different Cloud Run instances!
    const codePayload: StatelessAuthCodePayload = {
      k: 'ac',
      id: principal.keyId,
      l: principal.label,
      t: principal.tier,
      s: principal.tabScope,
      c: params.clientId,
      ru: params.redirectUri,
      cc: params.codeChallenge,
      cm,
      sc: scope,
      ke: keyExpiresAtMs,
      e: expiresAt,
      jti,
    };
    const code = this.signV2Token('ac_v2.', codePayload);

    this.oauthCodes.set(code, {
      code,
      clientId: params.clientId,
      redirectUri: params.redirectUri,
      codeChallenge: params.codeChallenge,
      codeChallengeMethod: cm,
      keyId: principal.keyId,
      label: principal.label,
      tier: principal.tier,
      tabScope: principal.tabScope,
      keyExpiresAt: keyRec?.expiresAt ?? null,
      scope,
      expiresAt,
      jti,
    });
    return { ok: true, code };
  }

  private pruneExpiredAuthCodeJtis(now: number): void {
    if (this.usedAuthCodeJtis.size < 200) return;
    for (const [jti, exp] of this.usedAuthCodeJtis.entries()) {
      if (exp < now) this.usedAuthCodeJtis.delete(jti);
    }
  }

  private issueOAuthTokenPair(
    keyRec: ApiKeyRecord,
    clientId: string,
    scope: string,
    existingRefreshToken?: string
  ) {
    const now = Date.now();
    const tabScope = parseMcpTabScope(keyRec.tabScope);
    const keyExpiresAtMs = keyRec.expiresAt ? Date.parse(keyRec.expiresAt) : null;

    // Persistent 365-day OAuth access TTL (capped by key expiry if owner configured a finite key duration)
    let ttlMs = OAUTH_ACCESS_TTL_MS;
    if (keyExpiresAtMs) {
      const remaining = keyExpiresAtMs - now;
      if (remaining > 0) {
        ttlMs = Math.min(ttlMs, remaining);
      }
    }
    const accessExpiresAt = now + ttlMs;

    const accessPayload: StatelessOAuthTokenPayload = {
      k: 'at',
      id: keyRec.id,
      l: keyRec.label,
      t: keyRec.tier,
      s: tabScope,
      c: clientId,
      sc: scope,
      e: accessExpiresAt,
      ke: keyExpiresAtMs,
      i: now,
      n: crypto.randomBytes(10).toString('base64url'),
    };
    const accessToken = this.signV2Token('oat_v2.', accessPayload);

    // Perpetual Non-Rotating Refresh Token: reuse existingRefreshToken on refresh_token grants
    // so AI clients never lose sync across concurrent workers or repeated refreshes!
    const refreshToken =
      existingRefreshToken ||
      this.signV2Token('ort_v2.', {
        k: 'rt',
        id: keyRec.id,
        l: keyRec.label,
        t: keyRec.tier,
        s: tabScope,
        c: clientId,
        sc: scope,
        e: 0, // perpetual until key expiry or permanent termination
        ke: keyExpiresAtMs,
        i: now,
        n: crypto.randomBytes(10).toString('base64url'),
      } satisfies StatelessOAuthTokenPayload);

    const accessHash = this.hashSecret(accessToken);
    const refreshHash = this.hashSecret(refreshToken);

    const session: OAuthTokenSession = {
      accessTokenHash: accessHash,
      refreshTokenHash: refreshHash,
      keyId: keyRec.id,
      tier: keyRec.tier,
      clientId,
      scope,
      createdAt: now,
      expiresAt: accessExpiresAt,
    };

    // Keep per-key access session table bounded cleanly (50 active access sessions per key),
    // trimming ONLY old access tokens — NEVER evicting active perpetual refresh tokens!
    const keySessions = Array.from(this.oauthSessions.values())
      .filter((s) => s.keyId === keyRec.id)
      .sort((a, b) => a.createdAt - b.createdAt);
    while (keySessions.length >= MAX_SESSIONS_PER_KEY) {
      const oldest = keySessions.shift();
      if (oldest) {
        this.oauthSessions.delete(oldest.accessTokenHash);
        const currentRefEntry = this.refreshLookup.get(oldest.refreshTokenHash);
        if (currentRefEntry && currentRefEntry.accessTokenHash === oldest.accessTokenHash && oldest.refreshTokenHash !== refreshHash) {
          // Only prune orphaned legacy refresh hash if it differs from the active perpetual refresh hash
          this.refreshLookup.delete(oldest.refreshTokenHash);
        }
      }
    }

    this.oauthSessions.set(accessHash, session);
    this.refreshLookup.set(refreshHash, session);
    // Persist hashed OAuth session immediately so server restarts/cold-starts NEVER drop the AI connection!
    this.persist();

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: 'Bearer' as const,
      expires_in: Math.max(60, Math.floor(ttlMs / 1000)),
      scope,
    };
  }

  public exchangeOAuthToken(body: {
    grant_type?: string;
    code?: string;
    redirect_uri?: string;
    code_verifier?: string;
    refresh_token?: string;
    client_id?: string;
    client_secret?: string;
    scope?: string;
    resource?: string;
  }): { status: number; payload: Record<string, unknown>; connectedPrincipal?: { keyId: string; label: string } } {
    const grant = body.grant_type;
    const now = Date.now();

    if (grant === 'client_credentials') {
      const cid = (body.client_id || '').trim();
      const csec = (body.client_secret || '').trim();
      if (this.isClientRevoked(cid)) {
        return { status: 401, payload: { error: 'invalid_client', error_description: 'OAuth client has been permanently terminated.' } };
      }
      const keyRec = this.state.apiKeys.find(
        (k) =>
          !k.revokedAt &&
          !this.isKeyIdRevoked(k.id) &&
          k.oauthClientId === cid &&
          this.timingSafeHexEqual(k.oauthClientSecretHash, this.hashSecret(csec))
      );
      if (!keyRec) {
        return { status: 401, payload: { error: 'invalid_client', error_description: 'Invalid OAuth client credentials.' } };
      }
      if (keyRec.expiresAt && Date.parse(keyRec.expiresAt) < now) {
        return { status: 401, payload: { error: 'invalid_client', error_description: 'API key expired.' } };
      }
      this.touchKeyUsage(keyRec, undefined, false);
      const pair = this.issueOAuthTokenPair(keyRec, cid, body.scope || 'mcp:tools');
      return { status: 200, payload: pair, connectedPrincipal: { keyId: keyRec.id, label: keyRec.label } };
    }

    if (grant === 'authorization_code') {
      const rawCode = (body.code || '').trim();
      let authCode = rawCode ? this.oauthCodes.get(rawCode) : undefined;

      // Cross-instance fallback: verify signed `ac_v2.*` code if /oauth/authorize ran on another Cloud Run replica
      if (!authCode && rawCode.startsWith('ac_v2.')) {
        const parsed = this.verifyV2Token<StatelessAuthCodePayload>(rawCode, 'ac_v2.');
        if (parsed && parsed.k === 'ac' && parsed.jti && !this.usedAuthCodeJtis.has(parsed.jti)) {
          authCode = {
            code: rawCode,
            clientId: parsed.c,
            redirectUri: parsed.ru,
            codeChallenge: parsed.cc,
            codeChallengeMethod: parsed.cm === 'plain' ? 'plain' : 'S256',
            keyId: parsed.id,
            label: parsed.l,
            tier: parsed.t,
            tabScope: parseMcpTabScope(parsed.s),
            keyExpiresAt: parsed.ke ? new Date(parsed.ke).toISOString() : null,
            scope: parsed.sc || 'mcp:tools',
            expiresAt: parsed.e,
            jti: parsed.jti,
          };
        }
      }

      if (!authCode || authCode.expiresAt < now) {
        if (authCode) this.oauthCodes.delete(authCode.code);
        return { status: 400, payload: { error: 'invalid_grant', error_description: 'Authorization code invalid or expired.' } };
      }
      if (authCode.jti && this.usedAuthCodeJtis.has(authCode.jti)) {
        this.oauthCodes.delete(authCode.code);
        return { status: 400, payload: { error: 'invalid_grant', error_description: 'Authorization code already used.' } };
      }
      if (this.isClientRevoked(authCode.clientId) || this.isKeyIdRevoked(authCode.keyId)) {
        this.oauthCodes.delete(authCode.code);
        return { status: 401, payload: { error: 'invalid_grant', error_description: 'Associated client or key has been permanently terminated.' } };
      }

      let keyRec = this.state.apiKeys.find((k) => k.id === authCode.keyId);
      if (keyRec?.revokedAt) {
        this.oauthCodes.delete(authCode.code);
        return { status: 401, payload: { error: 'invalid_grant', error_description: 'Associated key has been permanently terminated.' } };
      }
      if (!keyRec) {
        keyRec = this.ensureRehydratedKeyRecord({
          keyId: authCode.keyId,
          label: authCode.label,
          tier: authCode.tier,
          tabScope: authCode.tabScope,
          expiresAtMs: authCode.keyExpiresAt ? Date.parse(authCode.keyExpiresAt) : null,
          clientId: authCode.clientId,
        }) || undefined;
      }
      if (!keyRec) {
        this.oauthCodes.delete(authCode.code);
        return { status: 401, payload: { error: 'invalid_grant', error_description: 'Associated key has been permanently terminated.' } };
      }
      if (keyRec.expiresAt && Date.parse(keyRec.expiresAt) < now) {
        this.oauthCodes.delete(authCode.code);
        return { status: 401, payload: { error: 'invalid_grant', error_description: 'Associated key has expired.' } };
      }
      if (body.redirect_uri && authCode.redirectUri && body.redirect_uri !== authCode.redirectUri) {
        return { status: 400, payload: { error: 'invalid_grant', error_description: 'Redirect URI mismatch.' } };
      }
      // Verify DCR client_secret if this dynamically registered client requested confidential auth
      const dcrClient = this.state.oauthClients.find((c) => c.clientId === authCode.clientId);
      if (dcrClient?.clientSecretHash) {
        const providedSec = (body.client_secret || '').trim();
        if (!providedSec || !this.timingSafeHexEqual(dcrClient.clientSecretHash, this.hashSecret(providedSec))) {
          return {
            status: 401,
            payload: { error: 'invalid_client', error_description: 'Invalid OAuth client_secret.' },
          };
        }
      }
      if (authCode.codeChallenge) {
        const verifier = (body.code_verifier || '').trim();
        const computed =
          authCode.codeChallengeMethod === 'S256'
            ? crypto.createHash('sha256').update(verifier).digest('base64url')
            : verifier;
        if (!verifier || computed !== authCode.codeChallenge) {
          return { status: 400, payload: { error: 'invalid_grant', error_description: 'PKCE code_verifier verification failed.' } };
        }
      }

      this.oauthCodes.delete(authCode.code);
      if (authCode.jti) {
        this.usedAuthCodeJtis.set(authCode.jti, authCode.expiresAt);
        this.pruneExpiredAuthCodeJtis(now);
      }
      this.touchKeyUsage(keyRec, undefined, false);
      const pair = this.issueOAuthTokenPair(keyRec, authCode.clientId, authCode.scope);
      return { status: 200, payload: pair, connectedPrincipal: { keyId: keyRec.id, label: keyRec.label } };
    }

    if (grant === 'refresh_token') {
      const rawRefresh = (body.refresh_token || '').trim();
      if (!rawRefresh) {
        return { status: 400, payload: { error: 'invalid_request', error_description: 'Missing refresh_token.' } };
      }
      const refHash = this.hashSecret(rawRefresh);
      if (this.state.revokedKeyHashes?.includes(refHash)) {
        return { status: 401, payload: { error: 'invalid_grant', error_description: 'Refresh token has been permanently terminated.' } };
      }

      let existing = this.refreshLookup.get(refHash);
      let keyRec: ApiKeyRecord | undefined;

      if (existing) {
        if (this.isKeyIdRevoked(existing.keyId) || this.isClientRevoked(existing.clientId)) {
          this.refreshLookup.delete(refHash);
          return { status: 401, payload: { error: 'invalid_grant', error_description: 'Associated client or key has been permanently terminated.' } };
        }
        keyRec = this.state.apiKeys.find((k) => k.id === existing!.keyId && !k.revokedAt);
        if (!keyRec) {
          this.refreshLookup.delete(refHash);
          return { status: 401, payload: { error: 'invalid_grant', error_description: 'Associated key has been permanently terminated.' } };
        }
      } else if (rawRefresh.startsWith('ort_v2.')) {
        // Stateless v2 Perpetual Refresh Token fallback — survives Cloud Run cold starts & scale-to-zero wipes!
        const parsed = this.verifyV2Token<StatelessOAuthTokenPayload>(rawRefresh, 'ort_v2.');
        if (!parsed || parsed.k !== 'rt' || !parsed.id) {
          return { status: 401, payload: { error: 'invalid_grant', error_description: 'Unknown or permanently terminated refresh token.' } };
        }
        if (this.isKeyIdRevoked(parsed.id) || this.isClientRevoked(parsed.c)) {
          return { status: 401, payload: { error: 'invalid_grant', error_description: 'Associated client or key has been permanently terminated.' } };
        }
        if (parsed.ke && parsed.ke < now) {
          return { status: 401, payload: { error: 'invalid_grant', error_description: 'Associated key has expired.' } };
        }
        const rehydrated = this.ensureRehydratedKeyRecord({
          keyId: parsed.id,
          label: parsed.l,
          tier: parsed.t,
          tabScope: parsed.s,
          expiresAtMs: parsed.ke,
          clientId: parsed.c,
        });
        if (!rehydrated) {
          return { status: 401, payload: { error: 'invalid_grant', error_description: 'Associated key has been permanently terminated.' } };
        }
        keyRec = rehydrated;
        existing = {
          accessTokenHash: '',
          refreshTokenHash: refHash,
          keyId: rehydrated.id,
          tier: rehydrated.tier,
          clientId: parsed.c,
          scope: parsed.sc || 'mcp:tools',
          createdAt: parsed.i || now,
          expiresAt: now + OAUTH_ACCESS_TTL_MS,
        };
      }

      if (!existing || !keyRec) {
        return { status: 401, payload: { error: 'invalid_grant', error_description: 'Unknown or permanently terminated refresh token.' } };
      }
      if (keyRec.expiresAt && Date.parse(keyRec.expiresAt) < now) {
        this.refreshLookup.delete(refHash);
        return { status: 401, payload: { error: 'invalid_grant', error_description: 'Associated key has expired.' } };
      }

      // 15-Minute Idempotent Refresh-Token Grace Window (prevents multi-worker race disconnects!)
      if (existing.rotatedAt && existing.graceResponse && now - existing.rotatedAt <= REFRESH_GRACE_WINDOW_MS) {
        return { status: 200, payload: existing.graceResponse };
      }

      // Issue a fresh access_token while keeping the EXACT SAME perpetual non-rotating refresh_token
      // until the Owner explicitly revokes/terminates the key!
      const nextPair = this.issueOAuthTokenPair(keyRec, existing.clientId, existing.scope, rawRefresh);
      const latestSession = this.refreshLookup.get(refHash);
      if (latestSession) {
        latestSession.rotatedAt = now;
        latestSession.graceResponse = nextPair;
      }
      return { status: 200, payload: nextPair, connectedPrincipal: { keyId: keyRec.id, label: keyRec.label } };
    }

    return { status: 400, payload: { error: 'unsupported_grant_type', error_description: 'Supported grants: authorization_code, refresh_token, client_credentials.' } };
  }
}
