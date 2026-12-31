// Pins runbooks/changelog-rollup.md to the roll-up mechanism it describes:
// the command, its flags, the accumulation threshold that decides urgency,
// and the CHANGELOG.md the fragments are rolled up into, so the next change
// to the consumer fails the build instead of drifting silently
// (hivecommons/docs#1019).
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (...parts: string[]) =>
  fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");

const runbook = read("runbooks", "changelog-rollup.md");
const fragmentsShared = read("scripts", "changelog-fragments.ts");
const fragmentsTest = read("scripts", "changelog-fragments.test.ts");
const rollupScript = read("scripts", "rollup-changelog.ts");
const changelog = read("CHANGELOG.md");

describe("runbooks/changelog-rollup.md", () => {
  it("is listed in the runbook index", () => {
    expect(read("runbooks", "README.md")).toContain("(changelog-rollup.md)");
  });

  it("names the command the runbook's steps run", () => {
    for (const fact of [
      "npm run rollup-changelog",
      "--dry-run",
      "--date",
      "--title",
    ]) {
      expect(runbook).toContain(fact);
    }
    expect(read("package.json")).toContain(
      '"rollup-changelog": "tsx scripts/rollup-changelog.ts"'
    );
    expect(rollupScript).toContain('from "./changelog-fragments"');
  });

  it("quotes the flags the script parses", () => {
    for (const flag of ['"--dry-run"', '"--date"', '"--title"']) {
      expect(rollupScript).toContain(flag);
    }
  });

  it("states the threshold the fragment gate enforces", () => {
    const threshold = fragmentsShared.match(/ROLLUP_THRESHOLD = (\d+)/)?.[1];
    expect(threshold).toBeDefined();
    // The gate reads the constant, and the docs quote the same number.
    expect(fragmentsTest).toContain("ROLLUP_THRESHOLD");
    for (const doc of [
      runbook,
      read("changelog.d", "README.md"),
      read("CONTRIBUTING.md"),
    ]) {
      expect(doc).toContain(`more than ${threshold} unconsumed fragments`);
    }
  });

  it("describes the consumer and its commit shape", () => {
    for (const fact of [
      "Keep-a-Changelog",
      "CHANGELOG.md",
      "changelog.d/",
      "git commit -s",
      "npm test",
      "## [2026-12-30]",
    ]) {
      expect(runbook).toContain(fact);
    }
  });

  it("has a CHANGELOG.md to roll up into", () => {
    expect(changelog.startsWith("# Changelog\n")).toBe(true);
    expect(changelog).toMatch(/^## \[.*\]$/m);
  });

  it("is reachable from the fragment authoring docs", () => {
    expect(read("changelog.d", "README.md")).toContain(
      "runbooks/changelog-rollup.md"
    );
    expect(read("CONTRIBUTING.md")).toContain("npm run rollup-changelog");
  });

  it("documents recovery for an interrupted roll-up matching mergeSection", () => {
    expect(runbook).toContain("## Interrupted roll-up");
    expect(runbook).toContain("restartable");
    expect(rollupScript).toContain("export function mergeSection");
  });
});
