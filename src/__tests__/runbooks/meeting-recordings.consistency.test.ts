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
