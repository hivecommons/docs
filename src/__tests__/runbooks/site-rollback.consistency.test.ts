// Pins runbooks/site-rollback.md to the deploy it documents. The runbook
// tells on-call which workflow ships production, when it triggers, what a
// workflow deploy is titled in Netlify, which log line names a failed sync
// and which env var backs the NPS relay — each of those facts drifted
// before (#765, #870 and the post-#890 Netlify-Git-deploys wording) and was
// only found by reading the runbook against the code by hand. This test is
// the accepted gate for that class (hivecommons/docs#966): changing the
// deploy without the runbook, or quoting a fact the code no longer has,
// fails the build instead of drifting.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const repoRoot = join(__dirname, "..", "..", "..");
const read = (...parts: string[]) =>
  readFileSync(join(repoRoot, ...parts), "utf8");

const runbook = read("runbooks", "site-rollback.md");
const runbookIndex = read("runbooks", "README.md");
const deployWorkflow = read(".github", "workflows", "deploy-production.yml");
const buildWorkflow = read(".github", "workflows", "build.yml");
const netlifyToml = read("netlify.toml");
const runSyncStep = read("scripts", "run-sync-step.ts");
const meetingRecordings = read("scripts", "update-meeting-recordings.ts");
const searchRoute = read("src", "app", "api", "search", "route.ts");
const docsPage = read("src", "app", "docs", "[...slug]", "page.tsx");
const relaySource = read("netlify", "nps-relay", "relay.ts");
const packageJson = JSON.parse(read("package.json")) as {
  scripts: { prebuild: string };
};

describe("runbooks/site-rollback.md matches the deploy", () => {
  it("is linked from the runbook index", () => {
    expect(runbookIndex).toContain("(site-rollback.md)");
  });

  it("names the shipping workflow, its trigger and its rerun", () => {
    expect(runbook).toContain("**Deploy production**");
    expect(runbook).toContain("`.github/workflows/deploy-production.yml`");
    expect(deployWorkflow).toContain("name: Deploy production");
    // "production is deployed from `main`", and the `gh workflow run`
    // command in section 3 needs the workflow to stay manually runnable.
    expect(deployWorkflow).toMatch(/branches:\s*\[main\]/);
    expect(deployWorkflow).toContain("workflow_dispatch:");
    expect(runbook).toContain("gh workflow run deploy-production.yml");
  });

  it("titles a workflow deploy with the short SHA it built", () => {
    // "A workflow deploy is titled `GitHub Actions <short SHA>`" — that is
    // the deploy message the workflow passes to the Netlify CLI.
    expect(runbook).toContain("`GitHub Actions <short SHA>`");
    expect(deployWorkflow).toContain(
      '--message "GitHub Actions ${GITHUB_SHA::7}"'
    );
  });

  it("runs the smoke check after the deploy", () => {
    // "A red run does not mean nothing was published: the smoke check runs
    // after the deploy."
    const deployStep = deployWorkflow.indexOf("Deploy prebuilt output");
    const smokeStep = deployWorkflow.indexOf(
      "Smoke check that the deployed site is served and styled"
    );
    expect(deployStep).toBeGreaterThanOrEqual(0);
    expect(smokeStep).toBeGreaterThan(deployStep);
  });

  it("keeps Netlify's sync fallback on and CI's build strict", () => {
    // "Netlify sets `DOCS_SYNC_OPTIONAL=1` in `netlify.toml`" while "CI's
    // build (`.github/workflows/build.yml`) does not set the flag". The
    // build workflow mentions the flag in comments only.
    expect(netlifyToml).toContain('DOCS_SYNC_OPTIONAL = "1"');
    const uncommented = buildWorkflow
      .split("\n")
      .filter(line => !/^\s*#/.test(line))
      .join("\n");
    expect(uncommented).not.toContain("DOCS_SYNC_OPTIONAL");
  });

  it("quotes the fallback line the runbook tells on-call to search for", () => {
    expect(runbook).toContain(
      "DOCS_SYNC_OPTIONAL=1 so using committed content"
    );
    expect(runSyncStep).toContain(
      "DOCS_SYNC_OPTIONAL=1 so using committed content"
    );
    // The runbook says to read it in the run's "Build with Netlify" step
    // log, so that step must still exist by that name.
    expect(runbook).toContain("**Build with Netlify**");
    expect(deployWorkflow).toContain("Build with Netlify");
  });

  it("names the warning annotation the sync wrapper raises", () => {
    expect(runbook).toContain("`Docs sync fell back` warning annotation");
    expect(runSyncStep).toContain("::warning title=Docs sync fell back::");
  });

  it("runs every prebuild sync step through run-sync-step.ts", () => {
    // "Every sync step in `prebuild` runs through
    // `scripts/run-sync-step.ts`." The config generator at the end is not a
    // sync step; anything else in prebuild must be a wrapped sync script.
    expect(runbook).toContain("`scripts/run-sync-step.ts`");
    const commands = packageJson.scripts.prebuild
      .split("&&")
      .map(command => command.trim());
    const unwrapped = commands.filter(
      command => !command.startsWith("tsx scripts/run-sync-step.ts ")
    );
    expect(unwrapped).toEqual(["tsx scripts/generate-shared-config.ts"]);
  });

  it("pins the always-falling-back meeting-recordings refresh", () => {
    // "Only the meeting-recordings refresh always falls back to committed
    // data": its fallback is its own catch, not the DOCS_SYNC_OPTIONAL gate.
    expect(runbook).toContain(
      "meeting-recordings refresh always falls back to committed data"
    );
    expect(meetingRecordings).toContain("keeping committed data");
  });

  it("names the search-index log line and its metrics route", () => {
    expect(runbook).toContain("`search index skipped unreadable pages`");
    expect(searchRoute).toContain('"search index skipped unreadable pages"');
    // The runbook reads it "in the function logs (route `search`)": the
    // search route must still label its metrics `search`.
    expect(searchRoute).toContain('recordApiRequest("search"');
  });

  it("names the docs-page compile-failure log line and its route", () => {
    expect(runbook).toContain("`docs page MDX compilation failed`");
    expect(docsPage).toContain("'docs page MDX compilation failed'");
    // The runbook reads it "in the function logs (route `docs`)": the docs
    // page must still label its log route `docs`.
    expect(docsPage).toContain("route: 'docs'");
  });

  it("names the NPS function shipped with the site and its secret", () => {
    expect(runbook).toContain("`netlify/functions/nps.mts`");
    expect(existsSync(join(repoRoot, "netlify", "functions", "nps.mts"))).toBe(
      true
    );
    expect(netlifyToml).toContain('directory = "netlify/functions"');
    expect(runbook).toContain("`NPS_RELAY_HUB_SECRET_SHA256`");
    expect(relaySource).toContain("NPS_RELAY_HUB_SECRET_SHA256");
  });

  it("links the postmortem template and the branded 404 page", () => {
    expect(runbook).toContain("[postmortem template](postmortem-template.md)");
    expect(
      existsSync(join(repoRoot, "runbooks", "postmortem-template.md"))
    ).toBe(true);
    expect(runbook).toContain("`public/404.html`");
    expect(existsSync(join(repoRoot, "public", "404.html"))).toBe(true);
  });
});
