/**
 * Rolls changelog.d/ fragments up into the root CHANGELOG.md — the consumer
 * the fragment pipeline was missing (hivecommons/docs#1019).
 *
 * Every user-visible PR lands a bullet-list fragment under changelog.d/ and
 * `npm test` validates its shape, but nothing assembled or published them:
 * fragments accumulated with no CHANGELOG.md, no releases and no site route.
 * This script groups the fragments by filename prefix into Keep-a-Changelog
 * headings under one `## [<title>]` section at the top of CHANGELOG.md
 * (newest first), then deletes the fragments it consumed, so the next PR
 * starts from an empty directory and the accumulation gate in
 * changelog-fragments.test.ts stays green.
 *
 * Usage (see runbooks/changelog-rollup.md):
 *   npm run rollup-changelog                  # section titled by today's date
 *   npm run rollup-changelog -- --dry-run     # print the section, change nothing
 *   npm run rollup-changelog -- --date 2026-01-02
 *   npm run rollup-changelog -- --title "2026-01-02 — label"
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  CATEGORIES,
  Category,
  FRAGMENT_DIR,
  fragmentBodyErrors,
  fragmentNameErrors,
  listFragments,
} from "./changelog-fragments";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
export const DEFAULT_CHANGELOG_PATH = join(REPO_ROOT, "CHANGELOG.md");

// Keep-a-Changelog heading for each fragment filename prefix; sections appear
// in a rolled-up entry in CATEGORIES order.
const HEADINGS: Record<Category, string> = {
  added: "Added",
  changed: "Changed",
  deprecated: "Deprecated",
  removed: "Removed",
  fixed: "Fixed",
  security: "Security",
};

const PREAMBLE =
  "# Changelog\n" +
  "\n" +
  "All notable user-visible changes to docs.hivecommons.dev are documented in\n" +
  "this file. The format is based on Keep a Changelog; each dated section is\n" +
  "rolled up from `changelog.d/` fragments by `npm run rollup-changelog`\n" +
  "(see `changelog.d/README.md` and `runbooks/changelog-rollup.md`).\n";

export interface Fragment {
  name: string;
  body: string;
}

export interface RollupResult {
  sectionTitle: string;
  section: string;
  changelogPath: string;
  rolledUp: number;
  byCategory: Partial<Record<Category, number>>;
  consumed: string[];
  wroteChangelog: boolean;
}

export function fragmentCategory(name: string): Category {
  return name.slice(0, name.indexOf("-")) as Category;
}

// Assembles the fragments into one `## [<title>]` section: categories in
// CATEGORIES order, fragments in the order given (rollupChangelog passes them
// sorted by filename, so a roll-up is reproducible), bodies verbatim.
export function buildSection(fragments: Fragment[], title: string): string {
  const byCategory = new Map<Category, Fragment[]>();
  for (const fragment of fragments) {
    const category = fragmentCategory(fragment.name);
    const bucket = byCategory.get(category) ?? [];
    bucket.push(fragment);
    byCategory.set(category, bucket);
  }
  const parts: string[] = [`## [${title}]`];
  for (const category of CATEGORIES) {
    const bucket = byCategory.get(category);
    if (!bucket) continue;
    parts.push("", `### ${HEADINGS[category]}`, "");
    parts.push(bucket.map(f => f.body.trimEnd()).join("\n"));
  }
  return parts.join("\n");
}

// Places the section above the existing dated sections (newest first), or
// after the preamble when CHANGELOG.md has no dated section yet.
export function insertSection(existing: string, section: string): string {
  const lines = existing.split("\n");
  const firstDated = lines.findIndex(line => /^## \[/.test(line));
  if (firstDated === -1) {
    // Strip any trailing newlines first: appending after them would emit a
    // blank-line run, and keeping them would leave the section glued to the
    // preamble when the changelog does not end in a newline.
    return `${existing.replace(/\n+$/, "")}\n\n${section}\n`;
  }
  const head = lines.slice(0, firstDated).join("\n").replace(/\n+$/, "");
  const tail = lines.slice(firstDated).join("\n").replace(/\n+$/, "\n");
  return `${head}\n\n${section}\n\n${tail}`;
}

export function rollupChangelog(options: {
  fragmentDir?: string;
  changelogPath?: string;
  date?: string;
  title?: string;
  dryRun?: boolean;
}): RollupResult {
  const fragmentDir = options.fragmentDir ?? FRAGMENT_DIR;
  const changelogPath = options.changelogPath ?? DEFAULT_CHANGELOG_PATH;
  const date = options.date ?? new Date().toISOString().slice(0, 10);
  const title = options.title ?? date;
  const names = listFragments(fragmentDir);
  const fragments = names.map(name => ({
    name,
    body: readFileSync(join(fragmentDir, name), "utf8"),
  }));
  const errors = fragments.flatMap(fragment => [
    ...fragmentNameErrors(fragment.name),
    ...fragmentBodyErrors(fragment.name, fragment.body),
  ]);
  if (errors.length > 0) {
    throw new Error(
      `refusing to roll up malformed fragments; fix them in ${fragmentDir}:\n` +
        errors.join("\n")
    );
  }
  const byCategory: Partial<Record<Category, number>> = {};
  for (const fragment of fragments) {
    const category = fragmentCategory(fragment.name);
    byCategory[category] = (byCategory[category] ?? 0) + 1;
  }
  const section = buildSection(fragments, title);
  const result: RollupResult = {
    sectionTitle: title,
    section,
    changelogPath,
    rolledUp: fragments.length,
    byCategory,
    consumed: names,
    wroteChangelog: false,
  };
  if (fragments.length === 0 || options.dryRun) return result;

  const existing = existsSync(changelogPath)
    ? readFileSync(changelogPath, "utf8")
    : undefined;
  const updated =
    existing === undefined
      ? `${PREAMBLE}\n${section}\n`
      : insertSection(existing, section);
  writeFileSync(changelogPath, updated);
  for (const name of names) rmSync(join(fragmentDir, name));
  result.wroteChangelog = true;
  return result;
}

export function main(
  argv: string[] = process.argv.slice(2),
  paths: { fragmentDir?: string; changelogPath?: string } = {}
): number {
  let date: string | undefined;
  let title: string | undefined;
  let dryRun = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--date" || arg === "--title") {
      const value = argv[++i];
      if (value === undefined) {
        console.error(`${arg} needs a value.`);
        return 1;
      }
      if (arg === "--date") date = value;
      else title = value;
    } else {
      console.error(`Unknown argument: ${arg}`);
      console.error(
        "Usage: npm run rollup-changelog [--date YYYY-MM-DD] [--title TEXT] [--dry-run]"
      );
      return 1;
    }
  }
  if (date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    console.error(`--date must be YYYY-MM-DD, got: ${date}`);
    return 1;
  }
  let result: RollupResult;
  try {
    result = rollupChangelog({ ...paths, date, title, dryRun });
  } catch (error) {
    console.error(String(error));
    return 1;
  }
  if (result.rolledUp === 0) {
    console.log("No fragments to roll up; changelog.d/ is already consumed.");
    return 0;
  }
  if (dryRun) {
    console.log(
      `Dry run: would roll up ${result.rolledUp} fragment(s) into ${result.changelogPath}:`
    );
    console.log(result.section);
    console.log(`\nWould delete: ${result.consumed.join(", ")}`);
    return 0;
  }
  console.log(
    `Rolled up ${result.rolledUp} fragment(s) into ${result.changelogPath}:`
  );
  for (const [category, count] of Object.entries(result.byCategory)) {
    console.log(`  ${category}: ${count}`);
  }
  console.log(
    `Deleted ${result.consumed.length} fragment file(s). Commit CHANGELOG.md and the deletions together (git commit -s).`
  );
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = main();
}
