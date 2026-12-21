// Content-Security-Policy construction, shared by next.config.ts (the static
// policy for the prerendered /docs pages) and src/proxy.ts (the per-request
// nonce policy for every route the proxy covers).
//
// Why two policies (hivecommons/docs#916): the docs pages under /docs are
// prerendered at build time (generateStaticParams in
// src/app/docs/[...slug]/page.tsx), so their HTML — including the inline
// hydration scripts Next.js bakes into it — is fixed before any request
// arrives and cannot carry a per-request nonce. Those pages keep the static
// policy, whose script-src still allows 'unsafe-inline'.
//
// Every route the proxy covers (the /[locale] tree, including the /skins
// storefront) is server-rendered on demand, so the proxy replaces
// 'unsafe-inline' with a fresh nonce per request: Next.js reads the nonce
// back out of the request's Content-Security-Policy header and stamps it on
// its own inline scripts, and the GA bootstrap in the [locale] layout reads
// the x-nonce request header. A sanitizer bypass in content mirrored from
// the sibling repositories therefore cannot execute script on those pages
// even if it survives sanitizeHtmlForMdx.
import { locales } from "../i18n/settings";
import { KAPA_CSP_SOURCES, getKapaWebsiteId } from "./kapa";

// The hub host the /skins/* storefront embeds (skin preview iframe) and
// calls (marketplace session and mutations) — the hub's own CSP allows this
// origin with credentials for those routes.
export const SKINS_HUB_ORIGIN = "https://hive.hivecommons.dev";

// The storefront is served both at bare /skins/* (src/proxy.ts rewrites it to
// /en/skins/*) and at every locale-prefixed /<locale>/skins/*. The CSP for
// those paths widens frame-src and connect-src with the hub origin, so the
// match must cover both forms, limited to the configured locales.
const SKINS_PATH_REGEX = new RegExp(
  `^/(?:(?:${locales.join("|")})/)?skins(?:/|$)`
);

export function isSkinsStorefrontPath(pathname: string): boolean {
  return SKINS_PATH_REGEX.test(pathname);
}

// Opaque per-request value. crypto.randomUUID() is available in both the
// Node.js and Edge runtimes and its alphabet (hex plus hyphens) is valid in
// a CSP nonce source.
export function generateNonce(): string {
  return crypto.randomUUID();
}

type CspOptions = {
  // When set, script-src allows this nonce instead of 'unsafe-inline'.
  nonce?: string;
  // Extra sources appended to frame-src (the /skins/* hub allowance).
  frameSrcExtra?: string[];
  // Extra sources appended to connect-src (the /skins/* hub allowance).
  connectSrcExtra?: string[];
};

export function buildCsp({
  nonce,
  frameSrcExtra = [],
  connectSrcExtra = [],
}: CspOptions = {}): string {
  const kapa = getKapaWebsiteId() ? KAPA_CSP_SOURCES : undefined;
  const extra = (directive: keyof typeof KAPA_CSP_SOURCES) =>
    kapa ? ` ${kapa[directive].join(" ")}` : "";
  // Browsers ignore 'unsafe-inline' when a nonce is present in the same
  // directive, so the nonce variant is never weaker than the static one.
  // 'unsafe-eval' is excluded either way (not needed by any current
  // dependency); 'wasm-unsafe-eval' allows the Mermaid WASM renderer.
  const scriptSrc = nonce
    ? `script-src 'self' 'nonce-${nonce}' 'wasm-unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com${extra("script-src")}`
    : `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com${extra("script-src")}`;
  return [
    // default-src 'self': blocks all unlisted resource types by default.
    "default-src 'self'",
    scriptSrc,
    // style-src 'unsafe-inline': required by Tailwind CSS and the inline
    // <style> blocks Mermaid injects into rendered SVGs (#916 recommends
    // addressing it separately — it is low-risk by comparison).
    "style-src 'self' 'unsafe-inline'",
    // img-src: data: for base64-encoded diagrams, blob: for canvas
    // snapshots, https: for external avatars/badges in docs content.
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    // connect-src: the docs search API, GitHub API (version data),
    // img.shields.io (navbar GitHub stats), the production docs host
    // (shared.json fetched on preview deploys), and analytics (including
    // regional collect endpoints). The Kapa proxy hosts are appended only
    // when NEXT_PUBLIC_KAPA_WEBSITE_ID is set at build time (src/lib/kapa.ts).
    `connect-src 'self' https://api.github.com https://img.shields.io https://docs.hivecommons.dev https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com${extra("connect-src")}${connectSrcExtra.map(src => ` ${src}`).join("")}`,
    // worker-src blob: is required by the Mermaid diagram renderer.
    "worker-src blob:",
    // frame-src: the YouTube embed on the meetings page uses the nocookie
    // host; the /skins/* storefront adds the hub origin for its read-only
    // skin preview iframe and the marketplace API calls the browser makes
    // (session, votes, ratings, publish — RFC hivecommons/hive#22969 §10,
    // hivecommons/docs#833, #836-#840).
    `frame-src https://www.youtube-nocookie.com${extra("frame-src")}${frameSrcExtra.map(src => ` ${src}`).join("")}`,
    // frame-ancestors 'none' replaces X-Frame-Options: DENY (equivalent but
    // CSP-native; X-Frame-Options kept for older browser compat).
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}
