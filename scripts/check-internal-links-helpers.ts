/**
 * Pure helpers extracted from check-internal-links.ts.
 *
 * Keeping these in a side-effect-free module lets the vitest suite import them
 * without triggering the CLI script's top-level filesystem reads (contentRoot
 * walk). The main script re-imports and reuses them.
 *
 * All helpers here are deterministic and have no filesystem side effects.
 */
import path from "node:path";
import type { ProjectId } from "../src/config/versions";
import {
  DOCS_ROUTE_BASE,
  getNavStructure,
  navLeaves,
  navProjectIds,
  projectRouteBase,
  type NavSection,
} from "../src/app/docs/nav-structures";
import { mapProse } from "./markdown-fences";

/**
 * Normalize a route for set-membership comparison.
 *
 * The link checker registers valid routes with and without a trailing slash
 * inconsistently (nav aliases vs flat routes). Comparing normalized forms
 * avoids false-positive "broken" reports for links that only differ by a
 * trailing slash. Root '/' is preserved.
 */
export function normRoute(r: string): string {
  const noSlash = r.replace(/\/+$/, "");
  return noSlash === "" ? "/" : noSlash;
}

/**
 * Should the checker skip this link target entirely?
 *
 * Returns true for:
 *   - the empty string (defensive; usually a preceding `[]()`)
 *   - any URI with an explicit scheme (`http:`, `https:`, `mailto:`, `ftp:`, …)
 *   - protocol-relative URLs (`//host/path`)
 *   - pure in-page anchors (`#section`)
 *
 * These are intentionally out of scope — either external or handled by the
 * browser, and validating them would introduce network flakiness.
 */
export function isExternalOrAnchor(target: string): boolean {
  if (target === "") return true;
  if (/^[a-z][a-z0-9+.-]*:/i.test(target)) return true;
  if (target.startsWith("//")) return true;
  if (target.startsWith("#")) return true;
  return false;
}

/**
 * Extensions treated as assets rather than doc routes.
 *
 * Asset links are served by the `/docs-images/*` rewrite (see
 * rewriteImagePaths in the docs page), not by the docs route table, so they
 * must NOT be validated against the route set.
 */
export const ASSET_EXT =
  /\.(png|jpe?g|gif|svg|webp|avif|ico|pdf|mp4|webm|mov|zip|gz|tgz|css|js|woff2?|ttf|eot)$/i;

/**
 * One nav-alias entry derived from the shared nav structures
 * (src/app/docs/nav-structures.ts): a `{ 'Title': 'file.md' }` pair with
 * the route identity buildPageMap() serves it at.
 */
export interface NavAliasEntry {
  /** Project whose nav the entry came from, e.g. 'hive'. */
  projectId: string;
  /** Route base: 'docs' for general-section files, else 'docs/<project>'. */
  base: string;
  /**
   * Slugified category and folder ancestors, joined with `/`.
   */
  sectionSlug: string;
  /** The slug derived from the entry's title (or file basename). */
  slug: string;
  /** The raw title, before slugification (kept for diagnostics). */
  title: string;
  /** The `.md`/`.mdx` file referenced by the entry, e.g. 'readme.md'. */
  file: string;
}

/**
 * The nav structures the checker validates by default: every project's full
 * nav (its own sections plus the shared general sections), exactly what
 * buildPageMap() walks on the site side. General-section entries repeat per
 * project; callers register routes into a set, so the duplicates collapse.
 */
function defaultNavs(): Record<string, NavSection[]> {
  return Object.fromEntries(
    navProjectIds().map(id => [id, getNavStructure(id)])
  );
}

/**
 * Derive every nav-alias entry from the nav structures, sharing the route
 * model with buildPageMap() instead of re-parsing page-map.ts source
 * (hivecommons/docs#1065): the slug rules, folder ancestry and
 * general-section mapping all come from nav-structures.ts.
 *
 * Entries whose file value is not a relative .md/.mdx path are skipped. The
 * function does NOT filter entries by file existence — callers decide
 * whether an entry is registered as a valid route. That separation makes
 * both halves independently testable.
 */
export function navAliasEntries(
  navs: Record<string, NavSection[]> = defaultNavs(),
  baseFor: (projectId: string) => string = id =>
    projectRouteBase(id as ProjectId)
): NavAliasEntry[] {
  const entries: NavAliasEntry[] = [];
  for (const [projectId, sections] of Object.entries(navs)) {
    const projectBase = baseFor(projectId);
    for (const leaf of navLeaves(sections)) {
      if (
        !/\.mdx?$/.test(leaf.file) ||
        leaf.file.startsWith("http") ||
        leaf.file.startsWith("/")
      ) {
        continue;
      }
      entries.push({
        projectId,
        base: leaf.isGeneralSection ? DOCS_ROUTE_BASE : projectBase,
        sectionSlug: leaf.sectionSlug,
        slug: leaf.slug,
        title: leaf.title,
        file: leaf.file,
      });
    }
  }
  return entries;
}

/**
 * Turn a nav-alias entry into the site route it registers.
 *
 * Kept as a tiny helper so the main script and tests both produce the
 * exact same route string for a given entry, and so a future change to
 * the route shape only has to be made in one place.
 */
export function navEntryRoute(e: NavAliasEntry): string {
  return `/${e.base}/${e.sectionSlug}/${e.slug}`;
}

/**
 * Resolve a raw markdown link target to the absolute site route it should
 * point at, or `null` if the link is not a docs route (external, anchor,
 * asset, or pure query/fragment on the current page).
 *
 * @param raw       The link target exactly as it appears in markdown.
 * @param baseRoute The site route of the file containing the link, e.g.
 *                  '/docs/hive/overview'. Used to resolve relative targets.
 *
 * The returned route is stripped of any `.md`/`.mdx` suffix (never part of a
 * real route) and of any `?query` / `#fragment` suffix, but it is NOT
 * trailing-slash-normalized — call normRoute() before set lookup.
 */
export function resolveInternalLink(
  raw: string,
  baseRoute: string
): string | null {
  if (isExternalOrAnchor(raw)) return null;

  const pathPart = raw.replace(/[?#].*$/, "");
  if (pathPart === "") return null;
  if (ASSET_EXT.test(pathPart)) return null;

  const baseDir = path.posix.dirname(baseRoute);
  let resolved: string;
  if (pathPart.startsWith("/")) {
    resolved = pathPart;
  } else {
    resolved = path.posix.normalize(path.posix.join(baseDir, pathPart));
  }
  return resolved.replace(/\.mdx?$/i, "");
}

const INLINE_LINK = /\]\(\s*([^)\s]+)(?:\s+[^)]*)?\)/g;
const REF_LINK = /^\s*\[[^\]]+\]:\s*(\S+)/gm;

/**
 * Collect inline and reference-definition link targets from markdown,
 * ignoring anything inside fenced code blocks or inline code spans.
 *
 * The scan runs over the same prose runs `rewriteMarkdownLinks` rewrites
 * (mapProse), so the checker and the sync's rewriter always agree on what
 * counts as a link. Without the code-span exclusion, a page documenting
 * markup such as `` `](` `` inside code spans reads as a link whose target is
 * a bare backtick — a false-positive broken link.
 */
export function extractLinkTargets(content: string): string[] {
  const targets: string[] = [];
  mapProse(content, prose => {
    for (const m of prose.matchAll(INLINE_LINK)) targets.push(m[1]);
    for (const m of prose.matchAll(REF_LINK)) targets.push(m[1]);
    return prose;
  });
  return targets;
}
