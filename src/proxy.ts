import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { locales, defaultLocale } from "./i18n/settings";
import {
  SKINS_HUB_ORIGIN,
  buildCsp,
  generateNonce,
  isSkinsStorefrontPath,
} from "./lib/csp";

// hivecommons.si and www.hivecommons.si are aliases of this site. Their own
// netlify.toml redirect rules never see the requested path for routed pages,
// because this proxy answers first, so the host mapping lives here.
const SI_HOST = "hivecommons.si";
const WWW_PREFIX = "www.";
const WEBSITE_HOST = "hivecommons.dev";
const DOCS_HOST = "docs.hivecommons.dev";
const DOCS_PATH_PREFIX = "/docs";
const PERMANENT_REDIRECT = 301;

const intlMiddleware = createMiddleware({
  locales,
  defaultLocale,
  localePrefix: "always",
});

// Per-request Content-Security-Policy for every route this proxy covers
// (hivecommons/docs#916, #922). These routes are server-rendered on demand,
// so their inline scripts can carry a nonce. The nonce is
// forwarded to the renderer through the request headers: Next.js reads
// 'nonce-…' back out of the request's Content-Security-Policy header and
// stamps it on its own hydration scripts, and user code (the layouts' GA
// bootstrap and theme script) reads x-nonce. The returned value is the policy to
// set on the response.
function nonceCsp(request: NextRequest): string {
  const nonce = generateNonce();
  const skins = isSkinsStorefrontPath(request.nextUrl.pathname);
  const csp = buildCsp({
    nonce,
    frameSrcExtra: skins ? [SKINS_HUB_ORIGIN] : [],
    connectSrcExtra: skins ? [SKINS_HUB_ORIGIN] : [],
  });
  request.headers.set("x-nonce", nonce);
  request.headers.set("content-security-policy", csp);
  return csp;
}

function withCsp(response: NextResponse, csp: string): NextResponse {
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export function proxy(request: NextRequest) {
  // Every response this proxy returns carries the nonce policy — redirects
  // included, where it is inert but keeps the rule uniform.
  const csp = nonceCsp(request);

  // Map the .si alias onto the same destination its .dev twin serves.
  const host = (
    request.nextUrl.hostname ||
    request.headers.get("host") ||
    ""
  ).toLowerCase();
  if (host === SI_HOST || host === `${WWW_PREFIX}${SI_HOST}`) {
    const { pathname, search } = request.nextUrl;
    const isDocsPath =
      pathname === DOCS_PATH_PREFIX ||
      pathname.startsWith(`${DOCS_PATH_PREFIX}/`);
    // Assign the path onto a fixed origin: passed to new URL() as a relative
    // reference, a leading "//" would name a different host.
    const destination = new URL(
      `https://${isDocsPath ? DOCS_HOST : WEBSITE_HOST}`
    );
    destination.pathname = pathname;
    destination.search = search;
    return withCsp(NextResponse.redirect(destination, PERMANENT_REDIRECT), csp);
  }

  // Canonical docs URLs carry no locale, so they skip the i18n middleware and
  // only need the nonce forwarded to the renderer (#922).
  const { pathname } = request.nextUrl;
  if (
    pathname === DOCS_PATH_PREFIX ||
    pathname.startsWith(`${DOCS_PATH_PREFIX}/`)
  ) {
    return withCsp(
      NextResponse.next({ request: { headers: request.headers } }),
      csp
    );
  }

  // Redirect localized docs URLs to non-localized version
  // e.g., /es/docs/... -> /docs/...
  const docsPathMatch = request.nextUrl.pathname.match(
    /^\/([a-z]{2}(?:-[A-Z]{2})?|SC)\/docs(?:\/|$)/
  );
  if (docsPathMatch) {
    const url = request.nextUrl.clone();
    // Remove the locale prefix from the pathname
    url.pathname = url.pathname.replace(
      /^\/(?:[a-z]{2}(?:-[A-Z]{2})?|SC)\/docs(?=\/|$)/,
      "/docs"
    );
    return withCsp(NextResponse.redirect(url, 307), csp);
  }

  // The docs are the site: send the root straight to the documentation.
  if (request.nextUrl.pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/docs";
    return withCsp(NextResponse.redirect(url, 307), csp); // Use 307 to avoid aggressive caching
  }

  // The skins storefront lives in the [locale] tree (like every localized
  // page) but keeps its canonical bare URL: hive.hivecommons.dev/skins
  // redirects here (RFC hivecommons/hive#22969 §10), so rewrite /skins[...]
  // to the default locale instead of bouncing the visitor to /en/skins.
  // Locale-prefixed paths (/de/skins) flow through the i18n middleware
  // untouched.
  if (
    request.nextUrl.pathname === "/skins" ||
    request.nextUrl.pathname.startsWith("/skins/")
  ) {
    const url = request.nextUrl.clone();
    url.pathname = `/en${request.nextUrl.pathname}`;
    // Forward the nonce request headers to the rewrite target: without the
    // explicit request headers the renderer would not see x-nonce or the
    // nonce-bearing policy.
    return withCsp(
      NextResponse.rewrite(url, { request: { headers: request.headers } }),
      csp
    );
  }

  // Run the i18n middleware for everything else. It copies the (mutated)
  // request headers into its own rewrite/next response, carrying the nonce
  // through to the renderer.
  return withCsp(intlMiddleware(request), csp);
}

export const config = {
  matcher: [
    "/((?!docs|api|_next|_vercel|code|.*\\..*).*)",
    "/",
    // Listed separately so that docs slugs containing a dot, which the
    // file-extension exclusion above skips, still get the CSP.
    "/docs/:path*",
    // Same for pinned skin versions, whose semver segment has dots (#938).
    // Not "/skins/:path*": the images under public/skins/ must stay excluded,
    // or the /en rewrite would 404 them.
    "/skins/:owner/:slug/v/:version",
    "/:locale/skins/:owner/:slug/v/:version",
  ],
};
