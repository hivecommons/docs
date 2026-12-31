// Claims test: authored (non-synced) pages under docs/content/ must not link
// the Hive repository at a version branch other than the current line.
//
// The v5→v6 retarget (#932) left reader-facing pages pointing at the frozen v5
// branch while this site served and synced v6 (hivecommons/docs#1081); #1042
// had already fixed the same staleness in a workflow comment and missed these
// files. src/config/versions.ts (latest.branch) is the only place that names
// the current line — this test fails the next retarget's leftovers at PR time
// instead of shipping them.
//
// Synced pages start with the "> **Synced from …**" banner both sync scripts
// prepend; their links are authored in the source repository and rewritten at
// sync time, so they are out of scope here.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { mapProse } from "./markdown-fences";
import { PROJECTS } from "../src/config/versions";

const contentRoot = join(__dirname, "..", "docs", "content");

const latestBranch = PROJECTS.hive.versions.latest.branch;
// Every branch the version table knows except the current line (frozen or
// edge). `HEAD` (the default branch) and pinned commit SHAs are not in the
// table and never go stale, so they pass.
const staleBranches = new Set(
  Object.values(PROJECTS.hive.versions)
    .map(v => v.branch)
    .filter(branch => branch !== latestBranch)
);

// A GitHub blob URL for the Hive repository with an explicit branch ref, as
// it appears in a markdown link target or bare prose.
const HIVE_BLOB_LINK =
  /https:\/\/github\.com\/hivecommons\/hive\/blob\/([^/\s)"'`]+)/g;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap(entry => {
    const full = join(dir, entry);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

function staleBranchLinks(file: string): string[] {
  const content = readFileSync(file, "utf8");
  // The sync banner is the first line of every synced page.
  if (content.startsWith("> **Synced from ")) return [];
  const stale: string[] = [];
  // Same prose model as the sync link rewriter: links inside fenced code
  // blocks and code spans are example text, not reader-facing links.
  mapProse(content, prose => {
    for (const match of prose.matchAll(HIVE_BLOB_LINK)) {
      if (staleBranches.has(match[1])) stale.push(match[0]);
    }
    return prose;
  });
  return stale;
}

describe("authored pages link the current Hive branch", () => {
  it("no authored page links a frozen or non-current version branch", () => {
    const offenders = walk(contentRoot)
      .filter(file => /\.mdx?$/i.test(file))
      .flatMap(file =>
        staleBranchLinks(file).map(
          link => `${file.slice(contentRoot.length + 1)}: ${link}`
        )
      );

    expect(
      offenders,
      `This site serves and syncs Hive ${latestBranch} (src/config/versions.ts ` +
        "latest.branch). Link the site's own page where one exists, or " +
        `https://github.com/hivecommons/hive/blob/${latestBranch}/… for files ` +
        "without one; synced pages are fixed in their source repository."
    ).toEqual([]);
  });
});
