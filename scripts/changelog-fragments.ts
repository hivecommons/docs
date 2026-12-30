// The shared shape of a changelog.d/ fragment: a <category>-<slug>.md filename
// and a "- " bullet-list body (changelog.d/README.md). Both the PR-time format
// gate (changelog-fragments.test.ts) and the roll-up consumer
// (rollup-changelog.ts) enforce it, so it lives here rather than in the test.
import { readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const FRAGMENT_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "changelog.d"
);

// README.md and .gitkeep are directory furniture, not fragments. CHANGELOG.md
// is the roll-up's own output: a roll-up can be pointed at a directory that
// holds its changelog (the tests do exactly that), and neither the PR-time
// gate nor the consumer may treat that output as a fragment to consume.
export const EXEMPT = new Set(["README.md", ".gitkeep", "CHANGELOG.md"]);

export const CATEGORIES = [
  "added",
  "changed",
  "deprecated",
  "removed",
  "fixed",
  "security",
] as const;

export type Category = (typeof CATEGORIES)[number];

// The build fails past this many unconsumed fragments
// (changelog-fragments.test.ts): roll them up with `npm run rollup-changelog`
// (runbooks/changelog-rollup.md) so the user-visible change record cannot fall
// indefinitely behind the changes that ship.
export const ROLLUP_THRESHOLD = 25;

export const FRAGMENT_NAME = new RegExp(
  `^(${CATEGORIES.join("|")})-[a-z0-9][a-z0-9-]*\\.md$`
);

export function fragmentNameErrors(name: string): string[] {
  if (EXEMPT.has(name)) return [];
  if (!FRAGMENT_NAME.test(name)) {
    return [
      `${name}: must be named <category>-<slug>.md with category one of ${CATEGORIES.join("/")}`,
    ];
  }
  return [];
}

export function fragmentBodyErrors(name: string, body: string): string[] {
  if (EXEMPT.has(name)) return [];
  const lines = body.split("\n").filter(l => l.trim() !== "");
  if (lines.length === 0) return [`${name}: fragment is empty`];
  const errors: string[] = [];
  for (const line of lines) {
    if (!/^(- | {2})/.test(line)) {
      errors.push(
        `${name}: every line must be a "- " bullet or a two-space continuation: ${JSON.stringify(line)}`
      );
      break;
    }
  }
  if (!body.endsWith("\n")) errors.push(`${name}: missing trailing newline`);
  return errors;
}

// Fragment filenames in a directory: files only, EXEMPT entries (README.md,
// .gitkeep, CHANGELOG.md) left out. Sorted so the count gate and the roll-up
// are reproducible.
export function listFragments(dir: string = FRAGMENT_DIR): string[] {
  return readdirSync(dir)
    .filter(
      name => !statSync(join(dir, name)).isDirectory() && !EXEMPT.has(name)
    )
    .sort();
}
