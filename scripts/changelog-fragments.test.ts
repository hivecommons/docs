// Guards changelog.d/ fragments so a malformed one fails the PR that adds it.
// Fragments are rolled up into Keep-a-Changelog headings by their filename
// prefix, and each file is expected to BE the bullet entry; a fragment with an
// unknown prefix, an empty body, or a prose (non-bullet) body would be dropped
// or mis-sectioned at roll-up time. See changelog.d/README.md.
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  FRAGMENT_DIR,
  ROLLUP_THRESHOLD,
  fragmentBodyErrors,
  fragmentNameErrors,
  listFragments,
} from "./changelog-fragments";

// Re-exported for anything importing the helpers from this test's module.
export {
  CATEGORIES,
  FRAGMENT_NAME,
  fragmentBodyErrors,
  fragmentNameErrors,
} from "./changelog-fragments";

function fragmentEntries(): string[] {
  return readdirSync(FRAGMENT_DIR).filter(
    n => !statSync(join(FRAGMENT_DIR, n)).isDirectory()
  );
}

describe("changelog.d fragments", () => {
  it("contain no directories", () => {
    const dirs = readdirSync(FRAGMENT_DIR).filter(n =>
      statSync(join(FRAGMENT_DIR, n)).isDirectory()
    );
    expect(dirs).toEqual([]);
  });

  it("are named <category>-<slug>.md", () => {
    const errors = fragmentEntries().flatMap(fragmentNameErrors);
    expect(errors).toEqual([]);
  });

  it("are non-empty markdown bullet lists ending in a newline", () => {
    const errors = fragmentEntries().flatMap(name =>
      fragmentBodyErrors(name, readFileSync(join(FRAGMENT_DIR, name), "utf8"))
    );
    expect(errors).toEqual([]);
  });

  it(`are rolled up into CHANGELOG.md before reaching ${ROLLUP_THRESHOLD} unconsumed fragments`, () => {
    // The consumer of the fragment pipeline: without a roll-up the record
    // users see falls behind the changes that ship (hivecommons/docs#1019).
    const fragments = listFragments();
    expect(
      fragments.length,
      "changelog.d/ holds unconsumed fragments; run `npm run rollup-changelog` " +
        "(runbooks/changelog-rollup.md) and commit the new CHANGELOG.md section " +
        "together with the fragment deletions."
    ).toBeLessThanOrEqual(ROLLUP_THRESHOLD);
  });
});

describe("listFragments", () => {
  it("lists only fragment files, sorted, exempting README and .gitkeep", () => {
    const dir = mkdtempSync(join(tmpdir(), "changelog-fragments-"));
    try {
      writeFileSync(join(dir, "fixed-b.md"), "- B.\n");
      writeFileSync(join(dir, "added-a.md"), "- A.\n");
      writeFileSync(join(dir, "README.md"), "not a fragment\n");
      writeFileSync(join(dir, ".gitkeep"), "");
      mkdirSync(join(dir, "ignored-dir"));
      expect(listFragments(dir)).toEqual(["added-a.md", "fixed-b.md"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("defaults to the repository's changelog.d", () => {
    expect(listFragments()).toEqual(
      readdirSync(FRAGMENT_DIR)
        .filter(
          n =>
            !statSync(join(FRAGMENT_DIR, n)).isDirectory() &&
            n !== "README.md" &&
            n !== ".gitkeep"
        )
        .sort()
    );
  });
});

describe("fragmentNameErrors", () => {
  it("accepts valid names and exempt files", () => {
    expect(fragmentNameErrors("fixed-147.md")).toEqual([]);
    expect(fragmentNameErrors("security-sharp-0-35-5.md")).toEqual([]);
    expect(fragmentNameErrors("README.md")).toEqual([]);
    expect(fragmentNameErrors(".gitkeep")).toEqual([]);
  });

  it("rejects unknown categories and bad slugs", () => {
    for (const bad of [
      "feature-foo.md",
      "fixed-Foo.md",
      "fixed-.md",
      "fixed-foo.txt",
      "fixed.md",
      "fixed-_foo.md",
    ]) {
      expect(fragmentNameErrors(bad)).toHaveLength(1);
    }
  });
});

describe("fragmentBodyErrors", () => {
  it("accepts bullet lists with continuations", () => {
    expect(fragmentBodyErrors("fixed-a.md", "- One line (#1).\n")).toEqual([]);
    expect(
      fragmentBodyErrors("fixed-a.md", "- First.\n  continued.\n\n- Second.\n")
    ).toEqual([]);
    expect(fragmentBodyErrors("README.md", "anything goes\n")).toEqual([]);
  });

  it("rejects empty, prose and unterminated fragments", () => {
    expect(fragmentBodyErrors("fixed-a.md", "")).toEqual([
      "fixed-a.md: fragment is empty",
    ]);
    expect(fragmentBodyErrors("fixed-a.md", "\n\n")).toEqual([
      "fixed-a.md: fragment is empty",
    ]);
    expect(fragmentBodyErrors("fixed-a.md", "Fixed a thing.\n")).toHaveLength(
      1
    );
    expect(fragmentBodyErrors("fixed-a.md", "- No newline")).toEqual([
      "fixed-a.md: missing trailing newline",
    ]);
  });
});
