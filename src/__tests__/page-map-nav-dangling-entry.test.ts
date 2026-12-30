import { describe, expect, it } from "vitest";
import { buildPageMap } from "../app/docs/page-map";
import { getNavStructure, navLeaves } from "../app/docs/nav-structures";
import { PROJECTS, type ProjectId } from "../config/versions";

/**
 * buildPageMap() silently skips a nav entry whose file is not on disk
 * (`if (allDocFiles.includes(value))`), so a NAV_STRUCTURE_* path that
 * points at a page nobody syncs or commits just disappears from the
 * sidebar — no build error, no 404, nothing in CI. page-map-adr-nav-drift
 * covers the other direction (every synced page is in the nav); this pins
 * the reverse: every nav path resolves to a real file.
 *
 * The nav tables are read through the shared nav-structures module (the
 * same data buildPageMap() walks), not re-extracted from source text.
 */

const PROJECT_IDS = Object.keys(PROJECTS) as ProjectId[];

describe("every nav entry resolves to a file buildPageMap can serve", () => {
  it.each(PROJECT_IDS)("%s", projectId => {
    // A project registered in PROJECTS without a nav structure fails here
    // (getNavStructure spreads undefined) rather than silently skipping.
    const files = navLeaves(getNavStructure(projectId)).map(l => l.file);
    expect(files.length).toBeGreaterThan(0);
    const { filePaths } = buildPageMap(projectId);
    const dangling = files.filter(p => !filePaths.includes(p));
    expect(dangling).toEqual([]);
  });
});
