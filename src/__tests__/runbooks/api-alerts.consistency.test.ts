// Pins runbooks/api-alerts.md to the alerts, metrics and health check it
// documents. monitoring-alerts.consistency.test.ts guards the rule file
// against the metrics registry and the runbook anchors; this test guards
// the runbook's own prose — the thresholds it quotes, the route labels it
// lists, the failure modes behind a 503 healthz and who requests it at all
// — so the numbers an operator triages on cannot drift from the source
// (hivecommons/docs#966).
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ApiRoutes } from "@/lib/metrics";

const repoRoot = join(__dirname, "..", "..", "..");
const read = (...parts: string[]) =>
  readFileSync(join(repoRoot, ...parts), "utf8");

const runbook = read("runbooks", "api-alerts.md");
const runbookIndex = read("runbooks", "README.md");
const rules = read("monitoring", "docs-api-alerts.yml");
const healthzRoute = read("src", "app", "api", "healthz", "route.ts");
const pageMap = read("src", "app", "docs", "page-map.ts");
const searchRoute = read("src", "app", "api", "search", "route.ts");
const navbar = read("src", "components", "docs", "DocsNavbar.tsx");
const notFoundUI = read("src", "components", "NotFoundUI.tsx");
const siteRollback = read("runbooks", "site-rollback.md");

describe("runbooks/api-alerts.md matches the alerts and routes", () => {
  it("is linked from the runbook index with the alert names", () => {
    expect(runbookIndex).toContain("(api-alerts.md)");
    const alertNames = [...rules.matchAll(/- alert: (\S+)/g)].map(m => m[1]);
    expect(alertNames.length).toBeGreaterThan(0);
    for (const name of alertNames) {
      expect(runbookIndex).toContain(`\`${name}\``);
    }
  });

  it("names the rules file it triages", () => {
    expect(runbook).toContain("`monitoring/docs-api-alerts.yml`");
    expect(
      existsSync(join(repoRoot, "monitoring", "docs-api-alerts.yml"))
    ).toBe(true);
  });

  it("quotes the error-rate threshold the rule fires at", () => {
    // "More than 5% of requests on one `route` label are returning 5xx."
    expect(runbook).toContain("More than 5%");
    expect(rules).toContain("> 0.05");
  });

  it("quotes the latency threshold and hold time of the slow alert", () => {
    // "p95 latency on a route has exceeded 2.5s for 15 minutes."
    expect(runbook).toContain("2.5s");
    expect(runbook).toContain("15 minutes");
    const slowRule = rules.slice(rules.indexOf("DocsApiSlowRequests"));
    expect(slowRule).toContain("> 2.5");
    expect(slowRule).toContain("for: 15m");
  });

  it("names the metrics endpoint and its source module", () => {
    expect(runbook).toContain("`/api/metrics`");
    expect(runbook).toContain("`src/lib/metrics.ts`");
    expect(
      existsSync(join(repoRoot, "src", "app", "api", "metrics", "route.ts"))
    ).toBe(true);
    expect(existsSync(join(repoRoot, "src", "lib", "metrics.ts"))).toBe(true);
  });

  it("lists every route label the metrics registry can produce", () => {
    // "the alert label (`search`, `healthz`, `docs-image`)"
    for (const route of ApiRoutes) {
      expect(runbook).toContain(`\`${route}\``);
    }
  });

  it("names the content tree healthz checks and its failure modes", () => {
    expect(runbook).toContain("`docsContentPath`");
    expect(runbook).toContain("`src/app/docs/page-map.ts`");
    expect(pageMap).toContain("export const docsContentPath");
    expect(runbook).toContain("missing, not a directory, empty, or unreadable");
    for (const reason of [
      "docs content path is not a directory",
      "docs content path is empty",
      "docs content path is unreadable",
    ]) {
      expect(healthzRoute).toContain(reason);
    }
    expect(runbook).toContain("returns 503");
    expect(healthzRoute).toContain("status: 503");
    expect(runbook).toContain("`healthz check failed`");
    expect(healthzRoute).toContain("healthz check failed");
    expect(runbook).toContain("`reason`");
    expect(healthzRoute).toContain("reason");
  });

  it("only the build and deploy smoke checks request healthz", () => {
    // "nothing in this repository does so periodically (only the build and
    // deploy smoke checks call it)"
    const workflows = readdirSync(join(repoRoot, ".github", "workflows"))
      .filter(file => file.endsWith(".yml"))
      .sort();
    const callers = workflows.filter(file =>
      read(".github", "workflows", file).includes("api/healthz")
    );
    expect(callers).toEqual(["build.yml", "deploy-production.yml"]);
  });

  it("describes how a failed search route reads to readers", () => {
    // The runbook triages a masked search outage from user reports, so the
    // log line it tells on-call to grep for and the message the UI shows
    // must both still exist (#1109).
    expect(runbook).toContain("`search request failed`");
    expect(searchRoute).toContain("search request failed");
    expect(searchRoute).toContain("status: 500");
    expect(runbook).toContain('"Search is temporarily unavailable."');
    expect(navbar).toContain("Search is temporarily unavailable.");
    expect(notFoundUI).toContain("Search is temporarily unavailable.");
    expect(runbook).toContain('`{error: "Search failed"}`');
    expect(searchRoute).toContain('"Search failed"');
    // The incomplete-index symptom it contrasts the failure with.
    expect(runbook).toContain("`search index skipped unreadable pages`");
    expect(siteRollback).toContain("search index skipped unreadable pages");
  });
});
