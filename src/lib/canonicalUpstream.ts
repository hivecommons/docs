/**
 * Cross-domain canonical for mirror pages.
 *
 * Some docs routes are a 1:1 mirror of a page that is also published on the
 * sibling project's own site (currently: the Spektacular tutorials, whose
 * canonical home is spektacular.dev). `scripts/sync-sibling-docs.ts` stamps
 * the upstream URL onto the synced banner as an HTML comment so this module —
 * and `src/app/sitemap.ts` — can read it back from the raw content without
 * parsing prose.
 *
 * The marker is only emitted for files that declare a `sitePath` (an exact
 * page on the sibling site). A project's `canonicalSite` alone is not enough:
 * it points at that site's landing page, which is not the same document, and
 * canonicalising to it would tell Google a different page is this one.
 *
 * Why this exists: two near-identical copies that each declare themselves
 * canonical are a contradiction. Google resolves it by picking its own
 * canonical, and Search Console reports the loser as
 * "Duplicate, Google chose different canonical than user".
 */
export const CANONICAL_UPSTREAM_RE =
  /<!--\s*canonical-upstream:\s*(https:\/\/[^\s>]+)\s*-->/;

/** The absolute URL this page is canonically published at, if it is a mirror. */
export function canonicalUpstreamUrl(content: string): string | undefined {
  return CANONICAL_UPSTREAM_RE.exec(content)?.[1];
}
