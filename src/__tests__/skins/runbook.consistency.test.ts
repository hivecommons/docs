// Pins runbooks/skins-storefront.md to the storefront it documents. The
// runbook quotes the hub origin, the marketplace route, the cache window, the
// notice text and the browser-side error strings; if one of them changes,
// on-call would curl the wrong host or wait for the wrong recovery window.
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SKINS_REVALIDATE_SECONDS } from "@/lib/skins/api";
import { hubOrigin, marketplaceApiBase } from "@/lib/skins/hub";

const repoRoot = path.resolve(__dirname, "..", "..", "..");
const read = (...parts: string[]) =>
  readFileSync(path.join(repoRoot, ...parts), "utf8");

const runbook = read("runbooks", "skins-storefront.md");
const runbookIndex = read("runbooks", "README.md");
const sessionSource = read("src", "lib", "skins", "session.ts");
const submitFlowSource = read("src", "components", "skins", "SubmitFlow.tsx");
const apiSource = read("src", "lib", "skins", "api.ts");
const noticeSource = read(
  "src",
  "components",
  "skins",
  "UnavailableNotice.tsx"
);
const cspSource = read("src", "lib", "csp.ts");

describe("runbooks/skins-storefront.md matches the storefront", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is linked from the runbook index", () => {
    expect(runbookIndex).toContain("(skins-storefront.md)");
  });

  it("names the default hub origin and marketplace route", () => {
    vi.stubEnv("NEXT_PUBLIC_HUB_ORIGIN", undefined);
    expect(runbook).toContain(`\`${hubOrigin()}\``);
    expect(runbook).toContain(`\`${marketplaceApiBase()}\``);
    expect(runbook).toContain("`NEXT_PUBLIC_HUB_ORIGIN`");
  });

  it("names the CSP origin the proxy allows under /skins", () => {
    // src/lib/csp.ts builds the policy src/proxy.ts emits (#916); the
    // constant moved there from next.config.ts.
    const match = cspSource.match(/const SKINS_HUB_ORIGIN = "([^"]+)";/);
    expect(match).not.toBeNull();
    expect(runbook).toContain(`\`SKINS_HUB_ORIGIN\` (\`${match![1]}\`)`);
    expect(runbook).toContain("`src/lib/csp.ts`");
  });

  it("quotes the current cache window", () => {
    expect(runbook).toContain(
      `\`SKINS_REVALIDATE_SECONDS\` (${SKINS_REVALIDATE_SECONDS} seconds)`
    );
  });

  it("quotes the notice and error strings the storefront shows", () => {
    expect(noticeSource).toContain("unavailable right now");
    expect(noticeSource).toContain("the hub did not answer");
    expect(runbook).toContain("unavailable right now");
    expect(runbook).toContain("the hub did not answer");
    for (const quoted of [
      "the hub could not be reached",
      "the hub answered ",
    ]) {
      expect(runbook).toContain(quoted);
      expect(sessionSource).toContain(quoted);
    }
    // The publish step re-checks the hub session before publishing and has
    // its own storefront-authored error when that re-fetch returns no answer
    // (#1108); pin it, and the component the runbook names for it, the same
    // way so a wording change fails here instead of drifting.
    expect(runbook).toContain("The hub did not answer. Try again.");
    expect(submitFlowSource).toContain(
      'setPublishError("The hub did not answer. Try again.")'
    );
    expect(runbook).toContain("`src/components/skins/SubmitFlow.tsx`");
    expect(submitFlowSource).toContain("fetchHubSession");
    expect(runbook).toContain("`fetchHubSession()`");
  });

  it("names the adapter it tells on-call to compare against", () => {
    for (const name of ["adaptEntry", "HubIndexEntry"]) {
      expect(runbook).toContain(`\`${name}\``);
      expect(apiSource).toContain(name);
    }
  });
});
