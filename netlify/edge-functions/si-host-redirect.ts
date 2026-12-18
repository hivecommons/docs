/**
 * Minimal stand-in for Netlify's edge handler context. The repo does not depend
 * on @netlify/edge-functions, and this handler only needs `next()`.
 */
export interface EdgeContext {
  next: () => Promise<Response>;
}

/**
 * Redirect the hivecommons.si host to the same destination its .dev twin serves.
 *
 * netlify.toml already carries domain-scoped redirect rules for these hosts, but
 * the Next.js plugin answers the request first: any path without a locale
 * prefix gets Next's own 307 to /en/..., so the toml rules only ever see
 * /en/... and never the paths users actually request. An edge function runs
 * ahead of the Next handler, so the mapping is decided before anything can
 * rewrite the path.
 */
const WEBSITE_HOST = "hivecommons.dev";
const DOCS_HOST = "docs.hivecommons.dev";
const SI_HOST = "hivecommons.si";
const WWW_PREFIX = "www.";
const DOCS_PATH_PREFIX = "/docs";
const PERMANENT_REDIRECT = 301;

export interface RedirectTarget {
  host: string;
  pathname: string;
  search: string;
}

/**
 * Map a hivecommons.si URL onto its .dev destination. Returns null for hosts
 * this function does not own, so every other site traffic is untouched.
 */
export function siRedirectTarget(
  hostname: string,
  pathname: string,
  search = ""
): RedirectTarget | null {
  const host = hostname.toLowerCase();
  if (host !== SI_HOST && host !== `${WWW_PREFIX}${SI_HOST}`) return null;

  const isDocsPath =
    pathname === DOCS_PATH_PREFIX ||
    pathname.startsWith(`${DOCS_PATH_PREFIX}/`);

  return {
    host: isDocsPath ? DOCS_HOST : WEBSITE_HOST,
    pathname,
    search,
  };
}

export function siRedirectUrl(
  hostname: string,
  pathname: string,
  search = ""
): URL | null {
  const target = siRedirectTarget(hostname, pathname, search);
  if (!target) return null;
  return new URL(
    `${target.pathname}${target.search}`,
    `https://${target.host}`
  );
}

export default async function handler(
  request: Request,
  context: EdgeContext
): Promise<Response> {
  const url = new URL(request.url);
  const destination = siRedirectUrl(url.hostname, url.pathname, url.search);
  if (!destination) return context.next();
  return Response.redirect(destination.toString(), PERMANENT_REDIRECT);
}

export const config = { path: "/*" };
