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
const nextConfig = read("next.config.ts");
const compileDocsScript = read("scripts", "compile-docs.ts");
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

  it("splits the syncs that catch their own failure from those that exit non-zero", () => {
    // The triage step splits the prebuild syncs by exit code, because only
    // a non-zero exit makes run-sync-step raise the `Docs sync fell back`
    // annotation under DOCS_SYNC_OPTIONAL=1. The runbook once listed
    // sync-widget-sources.ts and sync-skin-goldens.ts among the exit-0
    // syncs; both exit 1 on HTTP errors, so on Netlify they DO raise the
    // annotation (hivecommons/docs#1041). Pin each side of the split to
    // the script behaviour it claims so the enumeration cannot drift again.
    const runbookText = runbook.replace(/\s+/g, " ");
    const widgetSources = read("scripts", "sync-widget-sources.ts");
    const skinGoldens = read("scripts", "sync-skin-goldens.ts");
    const skinSchema = read("scripts", "sync-skin-schema.ts");
    const builtinSkins = read("scripts", "sync-builtin-skins.ts");
    const siblingDocs = read("scripts", "sync-sibling-docs.ts");

    // Exit-1 side: a widget missing at the pinned ref (404) is an error,
    // never a warning, by design; any other non-2xx fetch throws; both
    // scripts end in main().catch(... process.exit(1)).
    expect(widgetSources).toContain("an error, never a warning");
    expect(widgetSources).toContain("(404)");
    expect(widgetSources).toMatch(/process\.exit\(1\)/);
    expect(skinGoldens).toContain("failed to fetch");
    expect(skinGoldens).toMatch(/process\.exit\(1\)/);
    // Their internal fallback covers only a thrown network error while a
    // committed copy exists — an HTTP error status never falls back.
    expect(widgetSources).toContain("keeping the committed copy");
    expect(skinGoldens).toContain("keeping the committed copy");

    // Exit-0 side: these catch their own failure whenever the committed
    // copy exists, so run-sync-step never sees a non-zero exit from them.
    expect(skinSchema).toContain("keeping the committed schema");
    expect(builtinSkins).toContain("keeping the committed manifest");
    // sync-sibling-docs exits 0 only for optional pages; a required page
    // that cannot be fetched throws.
    expect(siblingDocs).toMatch(/if \(f\.required\) throw/);

    // The runbook must keep naming all five with that split, and must not
    // put widget sources or skin goldens back in an exit-0 enumeration.
    expect(runbookText).toContain(
      "`sync-widget-sources.ts` and `sync-skin-goldens.ts` do exit non-zero on HTTP errors"
    );
    expect(runbookText).toContain(
      "`sync-skin-schema.ts` and `sync-builtin-skins.ts` catch their own failure and exit 0"
    );
    expect(runbookText).toContain(
      "`sync-sibling-docs.ts` does so for optional pages"
    );
    expect(runbookText).not.toContain(
      "`sync-skin-schema.ts`, `sync-builtin-skins.ts`,"
    );

    // CI's build sets no DOCS_SYNC_OPTIONAL, but that strictens only the
    // steps without their own fallback: the runbook must not claim every
    // failed sync fails CI's build, nor call the meeting-recordings
    // refresh the only internal fallback (#1090) — README cites this
    // runbook as the authority for that split.
    expect(runbookText).toContain(
      "failed sync fails the build unless the step catches that failure itself"
    );
    expect(runbookText).not.toMatch(/Only the meeting-recordings refresh/);
  });

  it("runs every prebuild sync step through run-sync-step.ts", () => {
    // "Every sync step in `prebuild` runs through
    // `scripts/run-sync-step.ts`." The config generator and the docs compiler at the
    // end are not sync steps; anything else in prebuild must be a wrapped sync script.
    expect(runbook).toContain("`scripts/run-sync-step.ts`");
    const commands = packageJson.scripts.prebuild
      .split("&&")
      .map(command => command.trim());
    const unwrapped = commands.filter(
      command => !command.startsWith("tsx scripts/run-sync-step.ts ")
    );
    expect(unwrapped).toEqual([
      "tsx scripts/generate-shared-config.ts",
      "tsx scripts/compile-docs.ts",
    ]);
  });

  it("pins the always-falling-back meeting-recordings refresh", () => {
    // "The meeting-recordings refresh always falls back to committed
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

  it("says the search-index skip line names its files, and the route caps that list", () => {
    // "Its `files` lists those pages (up to 10, as `project/path`)": an
    // operator acts on the named pages, so the line must keep listing them
    // and the runbook must keep stating the cap the code enforces.
    expect(runbook).toContain("its `files` lists those");
    expect(searchRoute).toContain("MAX_SKIPPED_LOG_FILES = 10");
    expect(searchRoute).toContain("files,");
  });

  it("names the docs-page compile-failure log line and its route", () => {
    expect(runbook).toContain("`docs page MDX compilation failed`");
    expect(docsPage).toContain("'docs page MDX compilation failed'");
    // The runbook reads it "in the function logs (route `docs`)": the docs
    // page must still label its log route `docs`.
    expect(docsPage).toContain("route: 'docs'");
  });

  it("names the on-demand-compile log line and its route", () => {
    // "Search the function logs for `docs page compiled on demand` (route
    // `docs`)": a page that answers 200 but is slow because its build-time
    // copy is missing or stale. The page emits the line, the Build workflow
    // fails on it, and the runbook must keep telling on-call to grep for it.
    expect(runbook).toContain("`docs page compiled on demand`");
    expect(docsPage).toContain("'docs page compiled on demand'");
    expect(docsPage).toContain("route: 'docs'");
    expect(buildWorkflow).toContain("'docs page compiled on demand'");
  });

  it("pins how the build-time copies reach the deployed function", () => {
    // "The copies are written by the last `prebuild` step,
    // `scripts/compile-docs.ts`, and shipped with the server function
    // through `outputFileTracingIncludes` in `next.config.ts`": without the
    // tracing entry every deploy would serve slow pages, and the runbook's
    // stated cause would be wrong.
    expect(runbook).toContain("`scripts/compile-docs.ts`");
    expect(runbook).toContain("`compiled-docs/`");
    expect(nextConfig).toContain('"./compiled-docs/**/*"');
    // "Check the run's build log for the `compile-docs: compiled` line": the
    // script must keep printing it, and must stay the last prebuild step so
    // it compiles the content the syncs wrote.
    expect(compileDocsScript).toContain("compile-docs: compiled");
    const commands = packageJson.scripts.prebuild
      .split("&&")
      .map(command => command.trim());
    expect(commands[commands.length - 1]).toBe("tsx scripts/compile-docs.ts");
  });

  it("pins the 10-second largest-page smoke criterion", () => {
    // "It requires `/docs/hive/contributor-relay`, the largest page, to load
    // within 10 seconds (`large_page_ok` in its retry lines)": that check is
    // the only gate that the compiled copies reached the deployed function,
    // so the runbook must keep quoting the page, the limit and the flag.
    expect(runbook).toContain("`/docs/hive/contributor-relay`");
    expect(runbook).toContain("within 10 seconds");
    expect(runbook).toContain("`large_page_ok`");
    expect(deployWorkflow).toContain(
      '--max-time 10 "$base/docs/hive/contributor-relay"'
    );
    expect(deployWorkflow).toContain('large_page_ok="true"');
    expect(deployWorkflow).toContain("did not load in 10 seconds");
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

  it("routes a smoke-check relay 503 to the config fix, not a rollback", () => {
    // Section 5: an unset NPS_RELAY_HUB_SECRET_SHA256 makes the deploy smoke
    // check fail (unauthenticated /api/nps/pending answers 503, not 401)
    // after the site is already published, so the runbook must keep sending
    // on-call to restore the variable and redeploy, never to roll back
    // (hivecommons/docs#1074).
    expect(runbook).toContain("configuration issue, not a deploy regression");
    expect(runbook).toContain("`/api/nps/pending`");
    expect(runbook).toContain("[nps-relay.md](nps-relay.md)");
    expect(deployWorkflow).toContain('"$base/api/nps/pending"');
  });

  it("links the postmortem template and names the 404 page that renders", () => {
    expect(runbook).toContain("[postmortem template](postmortem-template.md)");
    expect(
      existsSync(join(repoRoot, "runbooks", "postmortem-template.md"))
    ).toBe(true);
    // The verification step once told on-call that a 404 URL renders
    // public/404.html. With @netlify/plugin-nextjs every path routes to the
    // Next server function, so that static file is only served at its
    // literal path and the check could never pass (hivecommons/docs#1083).
    // The runbook must name the not-found route that actually renders, and
    // may mention the static file only to disclaim it as the error page.
    expect(runbook).not.toContain("`public/404.html` should render");
    expect(runbook).toContain("never as the error page");
    expect(runbook).toContain("`src/app/[locale]/not-found.tsx`");
    expect(runbook).toContain("`NotFoundUI`");
    expect(runbook).toContain('"Page not found"');
    const localeNotFound = read("src", "app", "[locale]", "not-found.tsx");
    expect(localeNotFound).toContain("NotFoundUI");
    // The heading the runbook tells on-call to look for on the rendered page.
    const notFoundUI = read("src", "components", "NotFoundUI.tsx");
    expect(notFoundUI).toContain("Page not found");
    // netlify.toml's error-page comment must not claim the static pages are
    // what a 404 URL serves either; it names the Next.js not-found route.
    expect(netlifyToml).toContain("src/app/[locale]/not-found.tsx");
    expect(netlifyToml).not.toContain("render correctly even");
  });
});
