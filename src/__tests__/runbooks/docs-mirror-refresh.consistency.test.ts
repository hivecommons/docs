import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const read = (...parts: string[]) =>
  fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");

const runbook = read("runbooks", "docs-mirror-refresh.md");
const workflow = read(".github", "workflows", "hive-docs-refresh.yml");
const hiveSync = read("scripts", "sync-hive-docs.ts");
const siblingSync = read("scripts", "sync-sibling-docs.ts");

describe("runbooks/docs-mirror-refresh.md", () => {
  it("is listed in the runbook index", () => {
    expect(read("runbooks", "README.md")).toContain("(docs-mirror-refresh.md)");
  });

  it("names the workflow, its steps, branch and credentials", () => {
    expect(runbook).toContain("**Refresh docs/content mirrors**");
    expect(workflow).toContain("name: Refresh docs/content mirrors");
    expect(workflow).toContain("schedule:");
    expect(workflow).toContain("workflow_dispatch:");
    for (const fact of [
      "npm run sync-hive-docs",
      "npm run sync-sibling-docs",
      "bot/hive-docs-refresh",
      "HIVE_APP_ID",
      "HIVE_APP_PRIVATE_KEY",
    ]) {
      expect(runbook).toContain(fact);
      expect(workflow).toContain(fact);
    }
  });

  it("names the same hive branch the sync script defaults to", () => {
    // The workflow comment is what an operator reading the run after a
    // failed run sees first; it must not point at a branch the sync no
    // longer reads (v5 lingered after the v6 retarget, #1042).
    const match = hiveSync.match(
      /const branch = process\.env\.HIVE_DOCS_REF \|\| "([^"]+)"/,
    );
    expect(match).not.toBeNull();
    expect(workflow).toContain(`hivecommons/hive@${match![1]}`);
  });

  it("quotes the sync scripts' log lines", () => {
    for (const line of ["failed to fetch", "failed to list"]) {
      expect(runbook).toContain(`\`${line}\``);
      expect(hiveSync).toContain(line);
    }
    expect(runbook).toContain("`not found (HTTP ...)`");
    expect(siblingSync).toContain("(HTTP ${status})");
    for (const line of ["skipped", "removed stale"]) {
      expect(runbook).toContain(`\`${line}\``);
      expect(siblingSync).toContain(`— ${line}`);
    }
  });

  it("quotes the annotation titles the sibling sync raises", () => {
    // The titles are passed to syncWarning(), which renders them into the
    // `::warning` annotation below.
    expect(siblingSync).toContain("::warning title=${title}::");
    for (const title of [
      "Sibling docs page not refreshed",
      "Spek style replacement no longer matches upstream",
    ]) {
      expect(runbook).toContain(`\`${title}\``);
      expect(siblingSync).toContain(`"${title}"`);
    }
  });

  it("still describes what an unreadable page does", () => {
    // Required pages fail the run; optional ones are removed on 404 only.
    expect(siblingSync).toContain("if (f.required) throw new Error(");
    expect(siblingSync).toContain("status === 404 && fs.existsSync(stale)");
  });
});
