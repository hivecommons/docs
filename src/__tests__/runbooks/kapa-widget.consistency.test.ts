// Pins runbooks/kapa-widget.md to the widget it documents. The runbook's
// only actionable facts are the build-time variable, the script URL, the
// CSP sources and the deploy that applies a change; if one of them drifts,
// on-call would set the wrong Netlify variable or curl for the wrong host.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { KAPA_CSP_SOURCES, KAPA_WIDGET_SCRIPT_SRC } from "@/lib/kapa";

const repoRoot = path.resolve(__dirname, "..", "..", "..");
const read = (...parts: string[]) =>
  readFileSync(path.join(repoRoot, ...parts), "utf8");

const runbook = read("runbooks", "kapa-widget.md");
const runbookIndex = read("runbooks", "README.md");
const readme = read("README.md");
const kapaSource = read("src", "lib", "kapa.ts");
const widgetSource = read("src", "components", "KapaWidget.tsx");
const cspSource = read("src", "lib", "csp.ts");
const layoutSource = read("src", "app", "docs", "layout.tsx");
const deployWorkflow = read(".github", "workflows", "deploy-production.yml");

describe("runbooks/kapa-widget.md matches the widget", () => {
  it("is linked from the runbook index and the README", () => {
    expect(runbookIndex).toContain("(kapa-widget.md)");
    expect(readme).toContain("runbooks/kapa-widget.md");
  });

  it("names the build-time variable the widget reads", () => {
    expect(runbook).toContain("`NEXT_PUBLIC_KAPA_WEBSITE_ID`");
    expect(kapaSource).toContain("NEXT_PUBLIC_KAPA_WEBSITE_ID");
    // The README is where an operator looks for Netlify build-time
    // variables, so it must name it too (the issue this fixes).
    expect(readme).toContain("`NEXT_PUBLIC_KAPA_WEBSITE_ID`");
  });

  it("quotes the widget script and the off-by-default behaviour", () => {
    expect(runbook).toContain(`\`${KAPA_WIDGET_SCRIPT_SRC}\``);
    expect(widgetSource).toContain("KAPA_WIDGET_SCRIPT_SRC");
    expect(widgetSource).toContain("if (!websiteId) return null;");
    expect(runbook).toContain("renders nothing unless");
    expect(runbook).toContain("off by");
  });

  it("lists every CSP source the flag widens the policy with", () => {
    expect(cspSource).toContain(
      "getKapaWebsiteId() ? KAPA_CSP_SOURCES : undefined"
    );
    expect(runbook).toContain("widened with the sources in `KAPA_CSP_SOURCES`");
    for (const hosts of Object.values(KAPA_CSP_SOURCES)) {
      for (const host of hosts) {
        expect(runbook).toContain(host);
      }
    }
  });

  it("names the source files it tells on-call to open", () => {
    for (const file of [
      "src/components/KapaWidget.tsx",
      "src/app/docs/layout.tsx",
      "src/lib/kapa.ts",
      "src/lib/csp.ts",
    ]) {
      expect(runbook).toContain(`\`${file}\``);
    }
    expect(layoutSource).toContain("KapaWidget");
  });

  it("names the deploy that applies an environment change", () => {
    expect(runbook).toContain("**Deploy production**");
    expect(runbook).toContain("`.github/workflows/deploy-production.yml`");
    expect(deployWorkflow).toContain("name: Deploy production");
    expect(deployWorkflow).toContain("workflow_dispatch:");
    // Build-time variable: the runbook must say a redeploy is required.
    expect(runbook).toContain("takes effect only on the");
    expect(runbook).toContain("`hivecommons-docs`");
  });
});
