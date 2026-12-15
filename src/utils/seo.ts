export interface RouteSeoConfig {
  title: string;
  description: string;
  canonicalPath?: string;
  keywords?: string;
  jsonLd?: Record<string, unknown> | null;
}

const DEFAULT_TITLE = 'NextGenEra AI Cyber — Govt/Private Jobs, PYQ Mock Tests & Free AI Hub';
const DEFAULT_DESCRIPTION =
  '100% Authentic Verified Portal in Simple Hindi-English Mix: Sarkari & Private Jobs, New Recruitments, Daily Current Affairs, PYQ Mock Tests, and Free AI Hub (42+ AI Models & 520+ Topics).';

function upsertMetaTag(attrName: 'name' | 'property', attrValue: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertDynamicJsonLd(payload: Record<string, unknown> | null | undefined): void {
  if (typeof document === 'undefined') return;
  const id = 'nx-dynamic-route-jsonld';
  const existing = document.getElementById(id);
  if (!payload) {
    if (existing) existing.remove();
    return;
  }
  let script = existing as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(payload);
}

/**
 * Updates client-side SPA SEO meta tags, OpenGraph tags, canonical URL, and optional JSON-LD cleanly.
 */
export function applyRouteSeo(config: RouteSeoConfig): void {
  if (typeof document === 'undefined') return;
  const fullTitle = config.title.includes('NextGenEra')
    ? config.title
    : `${config.title} | NextGenEra AI Cyber`;
  const desc = (config.description || DEFAULT_DESCRIPTION).slice(0, 300);

  document.title = fullTitle || DEFAULT_TITLE;
  upsertMetaTag('name', 'description', desc);
  if (config.keywords) {
    upsertMetaTag('name', 'keywords', config.keywords);
  }
  upsertMetaTag('property', 'og:title', fullTitle);
  upsertMetaTag('property', 'og:description', desc);
  upsertMetaTag('name', 'twitter:title', fullTitle);
  upsertMetaTag('name', 'twitter:description', desc);

  if (typeof window !== 'undefined') {
    const path = config.canonicalPath || window.location.pathname;
    const canonicalUrl = `${window.location.origin}${path.startsWith('/') ? path : `/${path}`}`;
    upsertCanonical(canonicalUrl);
    upsertMetaTag('property', 'og:url', canonicalUrl);
  }

  if (config.jsonLd !== undefined) {
    upsertDynamicJsonLd(config.jsonLd);
  }
}
