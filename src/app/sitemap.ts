import type { MetadataRoute } from "next";
import fs from "fs";
import path from "path";
import { PROJECTS, type ProjectId } from "@/config/versions";
import {
  buildPageMap,
  CANONICAL_ROUTE_OVERRIDES,
  docsContentPath,
} from "@/app/docs/page-map";
import { canonicalUpstreamUrl } from "@/lib/canonicalUpstream";

const SITE_URL = "https://docs.hivecommons.dev";

/** Weekly update frequency for docs content */
const DOCS_CHANGE_FREQ = "weekly" as const;

/** Priority for the effective site landing page */
const HOMEPAGE_PRIORITY = 1.0;
/** Priority for project landing pages */
const DOCS_ROOT_PRIORITY = 0.9;
/** Priority for individual docs pages */
const DOCS_PAGE_PRIORITY = 0.7;
/** Priority for the skins marketplace storefront (docs#837-#840) */
const SKINS_PRIORITY = 0.8;

/**
 * `/`, `/en`, `/docs` and `/docs/<project>` only redirect, so the canonical
 * redirect targets carry their priority instead.
 */
const PRIORITY_OVERRIDES = new Map<string, number>([
  [`${SITE_URL}/docs/community/what-is-hive-commons`, HOMEPAGE_PRIORITY],
  ...Object.values(PROJECTS).map(
    project =>
      [
        `${SITE_URL}/docs/${project.basePath}/overview/introduction`,
        DOCS_ROOT_PRIORITY,
      ] as [string, number]
  ),
]);

type PageMapNode = {
  route?: string;
  children?: PageMapNode[];
  kind?: string;
};

/** Collect routes of real pages (not folders/meta) that the navigation links to. */
function collectPageRoutes(nodes: PageMapNode[], routes: string[] = []) {
  for (const node of nodes) {
    if (node.children) {
      collectPageRoutes(node.children, routes);
    } else if (node.kind === "MdxPage" && node.route?.startsWith("/docs/")) {
      routes.push(node.route);
    }
  }
  return routes;
}

/**
 * True when the source file declares a cross-domain canonical (a 1:1 mirror of
 * a page published on a sibling project's site). Those URLs belong in that
 * site's sitemap, not this one; listing them here advertises a page whose own
 * <link rel="canonical"> points elsewhere, which is the contradiction Search
 * Console reports as "Duplicate, Google chose different canonical than user".
 */
function isMirrorOfUpstream(contentPath: string, file: string): boolean {
  for (const base of [contentPath, docsContentPath]) {
    const full = path.join(base, file);
    if (!fs.existsSync(full)) continue;
    return canonicalUpstreamUrl(fs.readFileSync(full, "utf-8")) !== undefined;
  }
  return false;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];
  const seen = new Set<string>();

  // --- Skins marketplace storefront ---
  // Served at the bare /skins URL via the proxy rewrite to the default
  // locale; subpages (skins, studio, submit, leaderboard, schema, creator
  // profiles) are all reachable from these entries. Static literals, so
  // they cannot duplicate each other or a docs route.
  for (const url of [
    `${SITE_URL}/skins`,
    `${SITE_URL}/skins/studio`,
    `${SITE_URL}/skins/submit`,
    `${SITE_URL}/skins/leaderboard`,
    `${SITE_URL}/skins/schema`,
  ]) {
    entries.push({
      url,
      changeFrequency: DOCS_CHANGE_FREQ,
      priority: SKINS_PRIORITY,
    });
  }

  // --- Project-specific docs ---
  const projectIds = Object.keys(PROJECTS) as ProjectId[];

  for (const projectId of projectIds) {
    const { pageMap, routeMap, contentPath } = buildPageMap(projectId);
    const projectPrefix = `/docs/${PROJECTS[projectId].basePath}/`;

    for (const route of collectPageRoutes(pageMap as PageMapNode[])) {
      const isProjectRoute = route.startsWith(projectPrefix);
      const key = route.slice(
        isProjectRoute ? projectPrefix.length : "/docs/".length
      );
      const file = routeMap[key];
      const url = `${SITE_URL}${CANONICAL_ROUTE_OVERRIDES.get(route) ?? route}`;
      // General sections appear in every project's nav; list them once.
      if (!file || seen.has(url)) continue;
      // Mirrors are listed by the site they canonicalise to.
      if (isMirrorOfUpstream(contentPath, file)) continue;
      seen.add(url);

      entries.push({
        url,
        changeFrequency: DOCS_CHANGE_FREQ,
        priority: PRIORITY_OVERRIDES.get(url) ?? DOCS_PAGE_PRIORITY,
      });
    }
  }

  return entries;
}
