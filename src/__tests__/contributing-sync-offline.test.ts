// CONTRIBUTING.md tells contributors how the doc sync scripts behave offline
// before they reproduce the Internal Links gate. It once said they "fall back
// to the committed content offline"; they exit 1 instead, because the
// DOCS_SYNC_OPTIONAL fallback lives only in scripts/run-sync-step.ts, which
// prebuild uses and these npm scripts do not (#1005). This test pins the
// sentence to the scripts it describes.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

const SCRIPTS = {
  "sync-hive-docs": "scripts/sync-hive-docs.ts",
  "sync-sibling-docs": "scripts/sync-sibling-docs.ts",
} as const;

// The paragraph that introduces the sync scripts for the link gate, with its
// whitespace collapsed so a reflow does not break the assertions.
export function internalLinksParagraph(markdown: string): string {
  const paragraph = markdown
    .split(/\n\s*\n/)
    .find(p => p.includes("The Internal Links CI gate"));
  return paragraph ? paragraph.replace(/\s+/g, " ").trim() : "";
}

describe("CONTRIBUTING.md doc sync offline claim", () => {
  const scripts: Record<string, string> = JSON.parse(
    read("package.json")
  ).scripts;
  const paragraph = internalLinksParagraph(read("CONTRIBUTING.md"));

  it("has the Internal Links paragraph", () => {
    expect(paragraph).not.toBe("");
  });

  it.each(Object.entries(SCRIPTS))(
    "npm run %s runs its script directly, without the optional-sync wrapper",
    (name, script) => {
      expect(scripts[name]).toBe(`tsx ${script}`);
      expect(scripts[name]).not.toContain("run-sync-step");
    }
  );

  it.each(Object.values(SCRIPTS))("%s exits 1 when the sync fails", script => {
    const source = read(script);
    expect(source).toContain("process.exit(1)");
    expect(source).not.toContain("DOCS_SYNC_OPTIONAL");
  });

  it("names both scripts and says they fail without network access", () => {
    for (const name of Object.keys(SCRIPTS)) {
      expect(paragraph).toContain(`npm run ${name}`);
    }
    expect(paragraph).toContain(
      "both require network access and fail without it"
    );
    expect(paragraph).not.toMatch(/fall back/i);
  });

  it("points offline contributors at check-links alone", () => {
    expect(paragraph).toContain(
      "to check the committed snapshot offline, skip them and run `npm run check-links` alone"
    );
    expect(scripts["check-links"]).toBeDefined();
  });
});
