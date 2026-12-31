// Pins the roll-up consumer of changelog.d/ (hivecommons/docs#1019): the
// section it builds, where it lands in CHANGELOG.md, and that it deletes
// exactly the fragments it consumed — unless --dry-run or a malformed
// fragment says otherwise.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_CHANGELOG_PATH,
  buildSection,
  fragmentCategory,
  hasSection,
  insertSection,
  main,
  mergeSection,
  rollupChangelog,
} from "./rollup-changelog";
import { listFragments } from "./changelog-fragments";

let dir: string;
let changelogPath: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "rollup-changelog-"));
  changelogPath = join(dir, "CHANGELOG.md");
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

function addFragment(name: string, body: string): void {
  writeFileSync(join(dir, name), body);
}

function paths(): { fragmentDir: string; changelogPath: string } {
  return { fragmentDir: dir, changelogPath };
}

const lines = (...ls: string[]) => `${ls.join("\n")}\n`;

describe("fragmentCategory", () => {
  it("takes the prefix before the first hyphen", () => {
    expect(fragmentCategory("fixed-938-skins.md")).toBe("fixed");
    expect(fragmentCategory("security-421-next-upgrade.md")).toBe("security");
  });
});

describe("buildSection", () => {
  it("groups fragments under Keep-a-Changelog headings in category order", () => {
    const section = buildSection(
      [
        { name: "fixed-b.md", body: "- Fix B (#2).\n" },
        { name: "added-a.md", body: "- Add A (#1).\n" },
      ],
      "2026-12-30"
    );
    expect(section).toBe(
      lines(
        "## [2026-12-30]",
        "",
        "### Added",
        "",
        "- Add A (#1).",
        "",
        "### Fixed",
        "",
        "- Fix B (#2)."
      ).trimEnd()
    );
  });

  it("keeps fragments in the order given and bodies verbatim", () => {
    const section = buildSection(
      [
        {
          name: "fixed-multi.md",
          body: "- First bullet (#1).\n  continuation line.\n\n- Second bullet.\n",
        },
        { name: "fixed-aaa.md", body: "- Earlier fragment.\n" },
      ],
      "t"
    );
    expect(section).toBe(
      lines(
        "## [t]",
        "",
        "### Fixed",
        "",
        "- First bullet (#1).",
        "  continuation line.",
        "",
        "- Second bullet.",
        "- Earlier fragment."
      ).trimEnd()
    );
  });

  it("skips categories with no fragments", () => {
    const section = buildSection(
      [{ name: "removed-x.md", body: "- Gone.\n" }],
      "t"
    );
    expect(section).toBe(
      lines("## [t]", "", "### Removed", "", "- Gone.").trimEnd()
    );
  });
});

describe("insertSection", () => {
  it("appends after a preamble-only changelog", () => {
    expect(
      insertSection("# Changelog\n\nIntro line.\n", "## [d]\n\n- B.")
    ).toBe(lines("# Changelog", "", "Intro line.", "", "## [d]", "", "- B."));
  });

  it("inserts above existing dated sections so newest comes first", () => {
    const existing = lines(
      "# Changelog",
      "",
      "Intro.",
      "",
      "## [2026-11-01]",
      "",
      "### Fixed",
      "",
      "- Old."
    );
    const updated = insertSection(
      existing,
      "## [2026-12-30]\n\n### Added\n\n- New."
    );
    expect(updated).toBe(
      lines(
        "# Changelog",
        "",
        "Intro.",
        "",
        "## [2026-12-30]",
        "",
        "### Added",
        "",
        "- New.",
        "",
        "## [2026-11-01]",
        "",
        "### Fixed",
        "",
        "- Old."
      )
    );
  });

  it("normalizes a changelog that does not end in a newline", () => {
    expect(insertSection("# Changelog\n\nIntro.", "## [d]\n\n- B.")).toBe(
      lines("# Changelog", "", "Intro.", "", "## [d]", "", "- B.")
    );
  });
});

describe("hasSection and mergeSection", () => {
  it("detects an exact section title match", () => {
    const existing = lines("# Changelog", "", "## [2026-12-31]", "", "- A.");
    expect(hasSection(existing, "2026-12-31")).toBe(true);
    expect(hasSection(existing, "2026-12-30")).toBe(false);
  });

  it("falls back to insertSection when the target section is absent", () => {
    const existing = lines("# Changelog", "", "## [2026-12-30]", "", "- Old.");
    const merged = mergeSection(
      existing,
      [{ name: "added-1.md", body: "- New.\n" }],
      "2026-12-31"
    );
    expect(merged).toBe(
      lines(
        "# Changelog",
        "",
        "## [2026-12-31]",
        "",
        "### Added",
        "",
        "- New.",
        "",
        "## [2026-12-30]",
        "",
        "- Old."
      )
    );
  });

  it("deduplicates existing bullets, inserts missing categories in order, and preserves custom headings and following sections", () => {
    const existing = lines(
      "# Changelog",
      "",
      "## [2026-12-31]",
      "",
      "### Added",
      "",
      "- First bullet.",
      "  continuation.",
      "",
      "### Notes",
      "",
      "- Custom note.",
      "",
      "## [2026-12-30]",
      "",
      "### Fixed",
      "",
      "- Old fix."
    );
    const merged = mergeSection(
      existing,
      [
        {
          name: "added-1.md",
          body: "- First bullet.\n  continuation.\n\n- Second added.\n",
        },
        { name: "fixed-2.md", body: "- New fix.\n" },
      ],
      "2026-12-31"
    );
    expect(merged).toBe(
      lines(
        "# Changelog",
        "",
        "## [2026-12-31]",
        "",
        "### Added",
        "",
        "- First bullet.",
        "  continuation.",
        "- Second added.",
        "",
        "### Fixed",
        "",
        "- New fix.",
        "",
        "### Notes",
        "",
        "- Custom note.",
        "",
        "## [2026-12-30]",
        "",
        "### Fixed",
        "",
        "- Old fix."
      )
    );
  });
});

describe("rollupChangelog", () => {
  it("creates CHANGELOG.md with a preamble and consumes the fragments", () => {
    addFragment("added-1.md", "- One (#1).\n");
    addFragment("fixed-2.md", "- Two (#2).\n");
    addFragment("README.md", "not a fragment\n");
    addFragment(".gitkeep", "");

    const result = rollupChangelog({ ...paths(), date: "2026-12-30" });

    expect(result.rolledUp).toBe(2);
    expect(result.byCategory).toEqual({ added: 1, fixed: 1 });
    expect(result.consumed).toEqual(["added-1.md", "fixed-2.md"]);
    expect(result.wroteChangelog).toBe(true);
    expect(listFragments(dir)).toEqual([]);
    expect(readFileSync(changelogPath, "utf8")).toBe(
      lines(
        "# Changelog",
        "",
        "All notable user-visible changes to docs.hivecommons.dev are documented in",
        "this file. The format is based on Keep a Changelog; each dated section is",
        "rolled up from `changelog.d/` fragments by `npm run rollup-changelog`",
        "(see `changelog.d/README.md` and `runbooks/changelog-rollup.md`).",
        "",
        "## [2026-12-30]",
        "",
        "### Added",
        "",
        "- One (#1).",
        "",
        "### Fixed",
        "",
        "- Two (#2)."
      )
    );
  });

  it("inserts above the previous section on a later roll-up", () => {
    addFragment("added-1.md", "- One (#1).\n");
    rollupChangelog({ ...paths(), date: "2026-12-30" });
    addFragment("fixed-3.md", "- Three (#3).\n");

    const result = rollupChangelog({ ...paths(), date: "2027-01-05" });

    const changelog = readFileSync(changelogPath, "utf8");
    expect(changelog.indexOf("## [2027-01-05]")).toBeLessThan(
      changelog.indexOf("## [2026-12-30]")
    );
    expect(result.consumed).toEqual(["fixed-3.md"]);
    expect(listFragments(dir)).toEqual([]);
  });

  it("is idempotent when rerun after an interruption between writing CHANGELOG.md and deleting fragments", () => {
    addFragment("added-1.md", "- Added the frobnicator.\n");
    addFragment("added-2.md", "- Added more.\n");
    const first = rollupChangelog({ ...paths(), date: "2026-12-31" });
    expect(first.wroteChangelog).toBe(true);
    const afterFirst = readFileSync(changelogPath, "utf8");

    // Simulate interruption before added-2.md was deleted.
    addFragment("added-2.md", "- Added more.\n");
    const rerun = rollupChangelog({ ...paths(), date: "2026-12-31" });

    expect(rerun.wroteChangelog).toBe(false);
    expect(rerun.consumed).toEqual(["added-2.md"]);
    expect(listFragments(dir)).toEqual([]);
    expect(readFileSync(changelogPath, "utf8")).toBe(afterFirst);
  });

  it("merges new fragments into an existing same-dated section without duplicating surviving ones", () => {
    addFragment("added-1.md", "- Added the frobnicator.\n");
    rollupChangelog({ ...paths(), date: "2026-12-31" });

    // Simulate surviving fragment plus a newly landed fragment.
    addFragment("added-1.md", "- Added the frobnicator.\n");
    addFragment("fixed-2.md", "- Fixed a crash.\n");
    const rerun = rollupChangelog({ ...paths(), date: "2026-12-31" });

    expect(rerun.wroteChangelog).toBe(true);
    expect(listFragments(dir)).toEqual([]);
    const changelog = readFileSync(changelogPath, "utf8");
    expect(changelog.match(/## \[2026-12-31\]/g)).toHaveLength(1);
    expect(changelog.match(/- Added the frobnicator\./g)).toHaveLength(1);
    expect(changelog).toContain("### Fixed\n\n- Fixed a crash.");
  });

  it("titles the section from --title over the date", () => {
    addFragment("added-1.md", "- One.\n");
    const result = rollupChangelog({
      ...paths(),
      date: "2026-12-30",
      title: "2026-12-30 — initial roll-up",
    });
    expect(result.section).toContain("## [2026-12-30 — initial roll-up]");
  });

  it("is a no-op when there is nothing to roll up", () => {
    addFragment("README.md", "not a fragment\n");
    const result = rollupChangelog({ ...paths(), date: "2026-12-30" });
    expect(result).toMatchObject({
      rolledUp: 0,
      consumed: [],
      wroteChangelog: false,
    });
    expect(listFragments(dir)).toEqual([]);
  });

  it("writes and deletes nothing in a dry run", () => {
    addFragment("added-1.md", "- One.\n");
    const result = rollupChangelog({
      ...paths(),
      date: "2026-12-30",
      dryRun: true,
    });
    expect(result.wroteChangelog).toBe(false);
    expect(result.consumed).toEqual(["added-1.md"]);
    expect(listFragments(dir)).toEqual(["added-1.md"]);
  });

  it("refuses malformed fragments without touching anything", () => {
    addFragment("added-1.md", "- One.\n");
    addFragment("feature-2.md", "- Bad name.\n");
    addFragment("fixed-3.md", "Bad prose body.\n");

    expect(() =>
      rollupChangelog({ ...paths(), date: "2026-12-30" })
    ).toThrowError(/malformed fragments/);
    expect(listFragments(dir)).toEqual([
      "added-1.md",
      "feature-2.md",
      "fixed-3.md",
    ]);
  });

  it("reads the repository's own fragments when given no paths", () => {
    // Covers the FRAGMENT_DIR / DEFAULT_CHANGELOG_PATH defaults read-only.
    const result = rollupChangelog({ dryRun: true });
    expect(result.changelogPath).toBe(DEFAULT_CHANGELOG_PATH);
    expect(result.rolledUp).toBe(listFragments().length);
    expect(result.consumed).toEqual(listFragments());
    expect(result.wroteChangelog).toBe(false);
  });
});

describe("main", () => {
  let log: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    log = vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("rolls up, reports per category and exits 0", () => {
    addFragment("added-1.md", "- One.\n");
    addFragment("fixed-2.md", "- Two.\n");
    expect(main(["--date", "2026-12-30"], paths())).toBe(0);
    expect(readFileSync(changelogPath, "utf8")).toContain("## [2026-12-30]");
    expect(listFragments(dir)).toEqual([]);
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("Rolled up 2 fragment(s)")
    );
  });

  it("prints the section and deletes nothing on --dry-run", () => {
    addFragment("added-1.md", "- One.\n");
    expect(main(["--date", "2026-12-30", "--dry-run"], paths())).toBe(0);
    expect(log).toHaveBeenCalledWith(expect.stringContaining("Dry run"));
    expect(log).toHaveBeenCalledWith(expect.stringContaining("- One."));
    expect(listFragments(dir)).toEqual(["added-1.md"]);
  });

  it("exits 0 with a message when nothing is pending", () => {
    expect(main(["--date", "2026-12-30"], paths())).toBe(0);
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("No fragments to roll up")
    );
  });

  it("titles the section from --title", () => {
    addFragment("added-1.md", "- One.\n");
    expect(
      main(["--date", "2026-12-30", "--title", "2026-12-30 — label"], paths())
    ).toBe(0);
    expect(readFileSync(changelogPath, "utf8")).toContain(
      "## [2026-12-30 — label]"
    );
  });

  it("accepts --title without --date", () => {
    addFragment("added-1.md", "- One.\n");
    expect(main(["--title", "label-only"], paths())).toBe(0);
    expect(readFileSync(changelogPath, "utf8")).toContain("## [label-only]");
  });

  it("exits 1 on a malformed fragment, a bad date and bad arguments", () => {
    addFragment("feature-1.md", "- Bad name.\n");
    expect(main([], paths())).toBe(1);
    expect(listFragments(dir)).toEqual(["feature-1.md"]);

    expect(main(["--date", "2026-12-30"], paths())).toBe(1);
    expect(main(["--date", "30-12-2026"], paths())).toBe(1);
    expect(main(["--date"], paths())).toBe(1);
    expect(main(["--title"], paths())).toBe(1);
    expect(main(["--nonsense"], paths())).toBe(1);
  });
});
