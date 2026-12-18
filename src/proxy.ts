import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { locales, defaultLocale } from "./i18n/settings";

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

export function proxy(request: NextRequest) {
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
    const destination = new URL(
      `${pathname}${search}`,
      `https://${isDocsPath ? DOCS_HOST : WEBSITE_HOST}`
    );
    return NextResponse.redirect(destination, PERMANENT_REDIRECT);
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
    return NextResponse.redirect(url, 307);
  }

  // The docs are the site: send the root straight to the documentation.
  if (request.nextUrl.pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/docs";
    return NextResponse.redirect(url, 307); // Use 307 to avoid aggressive caching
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
    return NextResponse.rewrite(url);
  }

  // Run the i18n middleware for everything else
  return intlMiddleware(request);
}

export const config = {
  matcher: ["/((?!docs|api|_next|_vercel|code|.*\\..*).*)", "/"],
};
