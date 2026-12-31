// README "How content is sourced", CONTRIBUTING's offline note and the
// sync-skin-schema.ts header all said a failed prebuild sync fails the build
// unless DOCS_SYNC_OPTIONAL=1 keeps the committed copy. For the skin-schema
// and built-in-skins steps the opposite is true and intended: both catch
// their own failure and exit 0 whenever their committed artifact exists
// (both artifacts are committed, so in practice always), so the flag changes
// nothing there (#1090; the wording landed through #1097). The runbook side
// of that split is pinned in
// src/__tests__/runbooks/site-rollback.consistency.test.ts; this test pins
// the three documents that drifted, so the claim cannot grow back.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

// The body of the "## How content is sourced" section, whitespace collapsed
// so a reflow does not break the assertions. Same section as
// contentSourcingSection() in readme-env-vars.consistency.test.ts.
function sourcingSection(markdown: string): string {
  const match = markdown.match(
    /^## How content is sourced\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m
  );
  return match ? match[1].replace(/\s+/g, " ").trim() : "";
}

const FALLBACK_STEPS = ["sync-skin-schema.ts", "sync-builtin-skins.ts"];

describe("README and CONTRIBUTING state the skin syncs' internal fallback", () => {
  const section = sourcingSection(read("README.md"));
  const contributing = read("CONTRIBUTING.md").replace(/\s+/g, " ");
  const skinSchema = read("scripts/sync-skin-schema.ts");
  const builtinSkins = read("scripts/sync-builtin-skins.ts");

  it("has the How content is sourced section", () => {
    expect(section).not.toBe("");
  });

  it("names both skin sync steps and their exit-0 fallback in README", () => {
    for (const step of FALLBACK_STEPS) {
      expect(section).toContain(step);
    }
    expect(section).toContain("fall back on their own");
    expect(section).toContain("exit 0 whenever those exist");
    // The flag matters only for the steps without an internal fallback.
    expect(section).toContain("`DOCS_SYNC_OPTIONAL=1` changes nothing there");
    // README points readers at the runbook for the remaining partial
    // fallbacks, so the two documents cannot drift apart silently.
    expect(section).toContain("runbooks/site-rollback.md");
  });

  it("no longer calls the meeting-recordings refresh the only internal fallback", () => {
    expect(section).not.toMatch(/Only the meeting-recordings refresh/);
    expect(section).toContain("The meeting-recordings refresh likewise");
  });

  it("mirrors the exception in CONTRIBUTING's offline paragraph", () => {
    for (const step of FALLBACK_STEPS) {
      expect(contributing).toContain(step);
    }
    expect(contributing).toContain("need no flag to stay green offline");
    expect(contributing).toContain(
      "keep their committed artifacts on any fetch failure and exit 0"
    );
  });

  it("keeps the claim true: both scripts fall back while the artifact exists", () => {
    // The code side of the claim, the same lines the runbook test pins.
    expect(skinSchema).toContain("keeping the committed schema");
    expect(skinSchema).toMatch(/if \(fs\.existsSync\(TARGET\)\)/);
    expect(builtinSkins).toContain("keeping the committed manifest");
    expect(builtinSkins).toMatch(/!fs\.existsSync\(TARGET_FILE\)/);
    // Both artifacts are committed, so the exists-condition always holds in
    // practice — the README says "both are committed" on that basis.
    for (const artifact of [
      "src/lib/skins/schema.json",
      "src/lib/skins/builtin.generated.json",
    ]) {
      expect(
        existsSync(join(ROOT, artifact)),
        `${artifact} is gone, so the fallback condition no longer always holds`
      ).toBe(true);
    }
  });

  it("keeps the sync-skin-schema.ts header from reclaiming a failed fetch fails the build", () => {
    // Collapse whitespace and the block-comment `*` markers so the wording
    // is compared across line breaks.
    const header = skinSchema
      .slice(0, skinSchema.indexOf("import"))
      .replace(/[*\s]+/g, " ");
    expect(header).toContain("falls back to the committed copy");
    expect(header).toContain("exits 0");
    expect(header).not.toContain("a failed fetch fails the build");
  });
});
