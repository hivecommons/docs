// Content-Security-Policy construction for src/proxy.ts, which sets a
// per-request nonce policy on every HTML route (hivecommons/docs#916, #922).
//
// Next.js reads the nonce back out of the request's Content-Security-Policy
// header and stamps it on its own inline scripts; the layouts read the
// x-nonce request header for the scripts they render themselves. An inline
// script in content mirrored from the sibling repositories has no nonce, so
// it cannot execute even if it survives sanitizeHtmlForMdx.
//
// This only works for routes rendered on demand: prerendered or cached HTML
// would carry no nonce, or a stale one, and its hydration scripts would be
// blocked. That is why src/app/docs/[...slug]/page.tsx is force-dynamic.
// Build-time script hashes are not an alternative for /docs: the inline
// scripts hold streamed page data whose chunking differs between renders.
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
  // The only inline scripts script-src allows are those carrying this nonce.
  nonce: string;
  // Extra sources appended to frame-src (the /skins/* hub allowance).
  frameSrcExtra?: string[];
  // Extra sources appended to connect-src (the /skins/* hub allowance).
  connectSrcExtra?: string[];
};

export function buildCsp({
  nonce,
  frameSrcExtra = [],
  connectSrcExtra = [],
}: CspOptions): string {
  const kapa = getKapaWebsiteId() ? KAPA_CSP_SOURCES : undefined;
  const extra = (directive: keyof typeof KAPA_CSP_SOURCES) =>
    kapa ? ` ${kapa[directive].join(" ")}` : "";
  // 'unsafe-inline' and 'unsafe-eval' are never allowed for scripts;
  // 'wasm-unsafe-eval' allows the Mermaid WASM renderer.
  const scriptSrc = `script-src 'self' 'nonce-${nonce}' 'wasm-unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com${extra("script-src")}`;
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
    // object-src 'none': no plugin content (<object>, <embed>); without it
    // the policy would fall back to default-src 'self'.
    "object-src 'none'",
  ].join("; ");
}
