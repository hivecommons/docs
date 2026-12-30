import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const read = (...parts: string[]) =>
  fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");

const runbook = read("runbooks", "meeting-recordings.md");
const script = read("scripts", "update-meeting-recordings.ts");
const workflow = read(".github", "workflows", "meeting-recordings-refresh.yml");

describe("runbooks/meeting-recordings.md", () => {
  it("names the workflow, its script and its branch", () => {
    expect(runbook).toContain("**Refresh meeting recordings**");
    expect(workflow).toContain("name: Refresh meeting recordings");
    expect(workflow).toContain("schedule:");
    expect(workflow).toContain("workflow_dispatch:");
    expect(workflow).toContain("scripts/update-meeting-recordings.ts");
    expect(runbook).toContain("`automation/meeting-recordings-refresh`");
    expect(workflow).toContain("automation/meeting-recordings-refresh");
  });

  it("quotes the script's log lines", () => {
    for (const line of [
      "meeting recordings feed unavailable",
      "YouTube feed has no entries",
    ]) {
      expect(runbook).toContain(`\`${line}\``);
      expect(script).toContain(line);
    }
  });

  it("names the steps that can fail after the feed read", () => {
    for (const step of [
      "Mint hive App token",
      "Open PR with recording feed snapshot",
      "Trigger Netlify rebuild",
    ]) {
      expect(runbook).toContain(`\`${step}\``);
      expect(workflow).toContain(`name: ${step}`);
    }
    for (const setting of [
      "HIVE_APP_ID",
      "HIVE_APP_PRIVATE_KEY",
      "NETLIFY_BUILD_HOOK_URL",
    ]) {
      expect(runbook).toContain(`\`${setting}\``);
      expect(workflow).toContain(setting);
    }
  });

  it("points rebuilds at the deploy workflow, not the Netlify hook", () => {
    const deploy = read(".github", "workflows", "deploy-production.yml");
    expect(deploy).toContain("name: Deploy production");
    expect(deploy).toContain("workflow_dispatch:");
    expect(deploy).toContain("Uploading blobs to deploy store");
    expect(runbook).toContain(
      "gh workflow run deploy-production.yml -R hivecommons/docs --ref main"
    );
    expect(runbook).toContain("does not publish the site");
    expect(runbook).not.toContain("daily site rebuild");
    expect(workflow).not.toContain("daily site rebuild");
  });

  it("lists the title phrases the script matches", () => {
    for (const phrase of [
      "community meeting",
      "community call",
      "meeting recording",
    ]) {
      expect(runbook).toContain(`\`${phrase}\``);
    }
    expect(script).toContain(
      "/community meeting|community call|meeting recording/i"
    );
  });
});
