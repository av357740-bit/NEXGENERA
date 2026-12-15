import type { Request } from 'express';
import { CANONICAL_PORTAL_URL } from '../../shared/version';

function stripTrailingSlash(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

export function normalizeCanonicalDomain(input?: string | null): string {
  const raw = String(input || '').trim();
  if (!raw) return CANONICAL_PORTAL_URL;
  const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return CANONICAL_PORTAL_URL;
    }
    return stripTrailingSlash(`${parsed.protocol}//${parsed.host}`);
  } catch {
    return CANONICAL_PORTAL_URL;
  }
}

export function getIncomingRequestOrigin(req: Request): string {
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto =
    typeof protoHeader === 'string' && protoHeader.trim()
      ? protoHeader.split(',')[0].trim()
      : req.protocol || 'http';
  const hostHeader = req.headers['x-forwarded-host'];
  const host =
    typeof hostHeader === 'string' && hostHeader.trim()
      ? hostHeader.split(',')[0].trim()
      : req.get('host') || 'localhost:3000';
  return stripTrailingSlash(`${proto}://${host}`);
}

/**
 * Resolves the canonical public base URL for MCP, OAuth 2.1 Discovery, and Connector Links.
 * - Localhost / 127.0.0.1 requests keep their local origin when `preferCanonical` is false,
 *   so local integration tests and local OAuth flows succeed seamlessly.
 * - Production / published requests prioritize Owner's configured canonical domain
 *   (defaulting to https://nexgenera.ai.studio) instead of internal preview *.run.app URLs.
 */
export function resolvePublicBaseUrl(
  req: Request,
  canonicalDomain?: string | null,
  options?: { preferCanonical?: boolean; overrideUrl?: string | null }
): string {
  if (options?.overrideUrl && /^https?:\/\//i.test(options.overrideUrl.trim())) {
    return normalizeCanonicalDomain(options.overrideUrl);
  }

  const incoming = getIncomingRequestOrigin(req);
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(incoming);
  const canonical = normalizeCanonicalDomain(canonicalDomain || CANONICAL_PORTAL_URL);

  if (options?.preferCanonical) {
    return canonical;
  }

  if (isLocal) {
    return incoming;
  }

  // If incoming host is already a custom domain (not a temporary run.app container URL), honor it
  if (!/\.run\.app$/i.test(incoming) && !/^https?:\/\/0\.0\.0\.0/i.test(incoming)) {
    return incoming;
  }

  return canonical;
}
