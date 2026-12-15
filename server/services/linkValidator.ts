import dns from 'node:dns/promises';
import net from 'node:net';
import type { JobDirectLinkRow } from '../../shared/types';

export interface LinkAuditResult {
  url: string;
  label: string;
  ok: boolean;
  statusCode?: number;
  isFakeDirectPdf?: boolean;
  isHomepageOnly?: boolean;
  suggestedLabel?: string;
  reason?: string;
}

export interface BatchLinkValidationReport {
  allPassed: boolean;
  blockingErrors: string[];
  warnings: string[];
  results: LinkAuditResult[];
}

const DIRECT_DOCUMENT_LABEL_PATTERN =
  /(download\s+official\s+notification|notification\s*pdf|official\s+notification|download\s+syllabus|syllabus\s*pdf|official\s+syllabus|download\s+admit\s+card|admit\s+card\s+direct|download\s+result\s+pdf|scorecard\s+pdf|answer\s+key\s+pdf|merit\s+list\s+pdf)/i;

const HONEST_PORTAL_LABEL_PATTERN =
  /(official\s+website|official\s+portal|notice\s+board|recruitment\s+portal|careers\s+portal|home\s*page)/i;

function isPrivateOrLocalIp(ip: string): boolean {
  if (!ip) return true;
  if (ip === '::1' || ip === '::' || ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd')) {
    return true;
  }
  const v4 = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  if (net.isIP(v4) !== 4) return false;
  const parts = v4.split('.').map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

export function isBareHomepageUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    const cleanPath = u.pathname.replace(/\/+$/, '').toLowerCase();
    const hasQuery = Array.from(u.searchParams.keys()).length > 0;
    if (hasQuery) return false;
    return (
      cleanPath === '' ||
      cleanPath === '/index.html' ||
      cleanPath === '/index.php' ||
      cleanPath === '/home' ||
      cleanPath === '/default.aspx' ||
      cleanPath === '/en' ||
      cleanPath === '/hi'
    );
  } catch {
    return false;
  }
}

export function detectFakeDirectPdfLabel(label: string, url: string): {
  isFakeDirectPdf: boolean;
  isHomepageOnly: boolean;
  suggestedLabel?: string;
  reason?: string;
} {
  const isHome = isBareHomepageUrl(url);
  if (!isHome) {
    return { isFakeDirectPdf: false, isHomepageOnly: false };
  }
  const claimsDirectDoc = DIRECT_DOCUMENT_LABEL_PATTERN.test(label) && !HONEST_PORTAL_LABEL_PATTERN.test(label);
  if (claimsDirectDoc) {
    return {
      isFakeDirectPdf: true,
      isHomepageOnly: true,
      suggestedLabel: `${label.replace(/pdf|download/gi, '').trim() || 'Official Notice'} — Official Notice Board Portal`,
      reason: `Misleading direct document label "${label}" points only to bare homepage "${url}". Provide the exact deep notification/syllabus PDF URL, or honestly label it "Official Website / Notice Board Portal".`,
    };
  }
  return { isFakeDirectPdf: false, isHomepageOnly: true };
}

/**
 * SSRF-safe live HTTP reachability verifier for external official recruitment URLs.
 * Strictly allows http/https public internet hosts only; blocks localhost, loopback,
 * link-local metadata (169.254.169.254), and RFC1918 private ranges.
 */
export async function validateOfficialUrlLive(
  rawUrl: string,
  label: string,
  options: { performNetworkCheck?: boolean; timeoutMs?: number } = {}
): Promise<LinkAuditResult> {
  const url = String(rawUrl || '').trim();
  const cleanLabel = String(label || 'Official Link').trim();
  const timeoutMs = options.timeoutMs ?? 3500;

  if (!url) {
    return { url, label: cleanLabel, ok: false, reason: 'Empty URL provided.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { url, label: cleanLabel, ok: false, reason: 'Invalid URL syntax.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { url, label: cleanLabel, ok: false, reason: 'Only http:// and https:// URLs are permitted.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    isPrivateOrLocalIp(host)
  ) {
    return { url, label: cleanLabel, ok: false, reason: 'Private or local network URLs are blocked.' };
  }

  // Block known third-party job aggregator mirrors & unofficial blogs instead of official govt/company portals
  const blockedAggregators = [
    'sarkariresult.com',
    'sarkariresult.org.in',
    'freejobalert.com',
    'rojgarresult.com',
    'sarkariexam.com',
    'dshelpingforever.com',
    'biharhelp.in',
    'biharnotice.in',
    'fastjobsearchers.com',
    'sarkariujala.com',
    'sarkarijobfind.com',
    'indgovtjobs.in',
    'freshersnow.com',
    'jagranjosh.com',
    'adda247.com',
    'testbook.com',
    'blogspot.com',
    'wordpress.com',
    't.me',
    'telegram.me',
    'youtube.com',
    'youtu.be',
  ];
  if (blockedAggregators.some((agg) => host === agg || host.endsWith(`.${agg}`))) {
    return {
      url,
      label: cleanLabel,
      ok: false,
      reason: `Third-party aggregator domain "${host}" is not allowed as an Official Link. Use the authentic official board/company portal URL.`,
    };
  }

  const fakeCheck = detectFakeDirectPdfLabel(cleanLabel, url);
  if (fakeCheck.isFakeDirectPdf) {
    return {
      url,
      label: cleanLabel,
      ok: false,
      isFakeDirectPdf: true,
      isHomepageOnly: true,
      suggestedLabel: fakeCheck.suggestedLabel,
      reason: fakeCheck.reason,
    };
  }

  if (options.performNetworkCheck === false) {
    return { url, label: cleanLabel, ok: true, isHomepageOnly: fakeCheck.isHomepageOnly };
  }

  // DNS resolution SSRF check before any outbound fetch
  try {
    const resolved = await dns.lookup(host, { all: true });
    if (!resolved.length || resolved.some((r) => isPrivateOrLocalIp(r.address))) {
      return { url, label: cleanLabel, ok: false, reason: 'Resolved host IP is private or unreachable.' };
    }
  } catch {
    return { url, label: cleanLabel, ok: false, reason: `Domain "${host}" could not be resolved (NXDOMAIN / dead host).` };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let response = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; NextGenEraPortalVerifier/2.3; +https://nexgenera.ai.studio)',
        Accept: 'text/html,application/pdf,*/*;q=0.8',
      },
    });
    // Many Indian govt boards reject HEAD with 405/403 — retry with lightweight ranged GET
    if (response.status === 405 || response.status === 403 || response.status === 501) {
      response = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; NextGenEraPortalVerifier/2.3; +https://nexgenera.ai.studio)',
          Range: 'bytes=0-1023',
        },
      });
    }

    if (response.status === 404 || response.status === 410) {
      return {
        url,
        label: cleanLabel,
        ok: false,
        statusCode: response.status,
        reason: `Broken/Dead link detected (HTTP ${response.status}). Find a verified live official URL instead of a 404 link.`,
      };
    }

    return {
      url,
      label: cleanLabel,
      ok: true,
      statusCode: response.status,
      isHomepageOnly: fakeCheck.isHomepageOnly,
    };
  } catch {
    // Some govt portals throttle or block cloud datacenter IPs (timeout/ECONNRESET); treat timeout as warning rather than hard false-positive block, while keeping DNS & fake-PDF checks strict.
    return {
      url,
      label: cleanLabel,
      ok: true,
      isHomepageOnly: fakeCheck.isHomepageOnly,
      reason: 'Remote server timed out from cloud verifier (domain DNS verified; please double-check in browser).',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function auditJobLinksBundle(
  links: Array<{ label: string; url?: string }>,
  options: { performNetworkCheck?: boolean } = {}
): Promise<BatchLinkValidationReport> {
  const validTargets = links.filter((l) => Boolean(l.url && l.url.trim()));
  const results = await Promise.all(
    validTargets.map((l) =>
      validateOfficialUrlLive(String(l.url), l.label, {
        performNetworkCheck: options.performNetworkCheck ?? true,
      })
    )
  );
  const blockingErrors: string[] = [];
  const warnings: string[] = [];
  for (const r of results) {
    if (!r.ok && r.reason) {
      blockingErrors.push(`[${r.label}] ${r.reason}`);
    } else if (r.reason) {
      warnings.push(`[${r.label}] ${r.reason}`);
    }
  }
  return {
    allPassed: blockingErrors.length === 0,
    blockingErrors,
    warnings,
    results,
  };
}

export function normalizeDirectLinksWithSyllabus(
  directLinks: JobDirectLinkRow[] | undefined,
  fields: {
    applyOnlineUrl?: string;
    officialNotificationUrl?: string;
    officialWebsiteUrl?: string;
    syllabusUrl?: string;
    linkedSyllabusSlug?: string;
    applicationMode?: string;
  }
): JobDirectLinkRow[] {
  const existing = Array.isArray(directLinks) ? [...directLinks] : [];
  const hasLabel = (re: RegExp) => existing.some((r) => re.test(r.label));

  if (fields.applyOnlineUrl && !hasLabel(/apply\s*online|offline\s*form|registration/i)) {
    existing.unshift({
      label: fields.applicationMode === 'offline' ? 'Download Offline Application Form' : 'Apply Online',
      linkText: fields.applicationMode === 'offline' ? 'Download Form' : 'Apply Now',
      url: fields.applyOnlineUrl,
    });
  }

  if (fields.officialNotificationUrl && !hasLabel(/notification|advt|अधिसूचना/i)) {
    const isHome = isBareHomepageUrl(fields.officialNotificationUrl);
    existing.push({
      label: isHome ? 'Official Notification Notice Board' : 'Download Official Notification PDF',
      linkText: isHome ? 'Open Notice Board' : 'Download PDF',
      url: fields.officialNotificationUrl,
    });
  }

  // Mandatory Syllabus row (either official syllabusUrl or auto-synced portal syllabus page!)
  const resolvedSyllabusUrl =
    fields.syllabusUrl || (fields.linkedSyllabusSlug ? `/jobs/${fields.linkedSyllabusSlug}` : '');
  if (resolvedSyllabusUrl && !hasLabel(/syllabus|exam\s*pattern|सिलेबस/i)) {
    const isInternal = resolvedSyllabusUrl.startsWith('/');
    const isHome = !isInternal && isBareHomepageUrl(resolvedSyllabusUrl);
    existing.push({
      label: isInternal
        ? 'Official Syllabus & Exam Pattern (Portal Guide)'
        : isHome
          ? 'Official Syllabus Portal'
          : 'Download Official Syllabus PDF',
      linkText: isInternal ? 'View Full Syllabus' : isHome ? 'Check Syllabus' : 'Download Syllabus',
      url: resolvedSyllabusUrl,
      note: isInternal ? 'Synced with Govt Syllabus Tab' : undefined,
    });
  }

  if (fields.officialWebsiteUrl && !hasLabel(/official\s*website|आधिकारिक\s*वेबसाइट/i)) {
    existing.push({
      label: 'Official Website',
      linkText: 'Visit Official Portal',
      url: fields.officialWebsiteUrl,
    });
  }

  return existing;
}
