import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PROJECTS } from "../../config/versions";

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
    // longer reads (v5 lingered after the v6 retarget, #1042). The sync
    // default is single-sourced from versions.ts (hivecommons/docs#1067),
    // so pin the comment to the branch that table presents as latest.
    expect(workflow).toContain(
      `hivecommons/hive@${PROJECTS.hive.versions.latest.branch}`
    );
  });

  it("names every mirror the sibling sync covers", () => {
    // The header comment is what an operator reading a failed run sees
    // first, and #598 wrote it to name every mirror the refresh syncs —
    // the enumeration is load-bearing. Buzzsaw and Quorum joined PROJECTS
    // in #982 and both lists lagged behind (#1047), so pin them to the
    // PROJECTS entries: the first list is the docs/content/ mirror set
    // (hive plus the siblings), the second the sibling repos.
    const siblings = [
      ...siblingSync.matchAll(/^ {4}project: "([a-z0-9-]+)",$/gm),
    ].map(m => m[1]);
    expect(siblings.length).toBeGreaterThan(1);
    const headerComment = workflow
      .slice(0, workflow.indexOf("\non:"))
      .split("\n")
      .filter(line => line.startsWith("#"))
      .map(line => line.replace(/^# ?/, ""))
      .join(" ");
    // Groups of bare project names; "(#496)" and other prose
    // parentheses fail the bare-name filter.
    const projectLists = [...headerComment.matchAll(/\(([^()]*)\)/g)]
      .map(m => m[1].split(",").map(item => item.trim()))
      .filter(items => items.every(item => /^[a-z0-9-]+$/.test(item)));
    expect(projectLists).toHaveLength(2);
    expect([...projectLists[0]].sort()).toEqual([...siblings, "hive"].sort());
    expect([...projectLists[1]].sort()).toEqual([...siblings].sort());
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

  it("keeps issue references out of the generated PR body", () => {
    // The supersession sweep reads a `Refs #N` line as a claim on issue N
    // and closes the PR unmerged once that issue is closed; the template
    // ended `Refs #496` and every daily refresh PR was closed unmerged
    // while the workflow stayed green (#1069). The body is regenerated
    // verbatim on every run, so any issue number it mentions becomes a
    // false claim the day that issue closes — including this fix's own.
    const body = workflow.slice(workflow.indexOf("body: |"));
    expect(body).not.toMatch(/#\d+/);
    expect(body).not.toMatch(/Refs\s+#/);
  });

  it("covers a refresh PR closed unmerged by the supersession sweep", () => {
    // The run is green while it happens, so only the runbook tells the
    // operator where to look (#1069).
    for (const fact of [
      "supersession sweep",
      "hivecommons-hive[bot]",
      "Supersession sweep found that this PR's claimed issue is already closed",
      "bot/hive-docs-refresh",
    ]) {
      expect(runbook).toContain(fact);
    }
  });
});
