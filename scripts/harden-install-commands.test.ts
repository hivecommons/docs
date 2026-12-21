import { describe, expect, it } from "vitest";
import { hardenInstallCommands } from "./harden-install-commands";

// Anchored excerpts of the two pages the rewrite covers
// (hivecommons/docs#921), as they arrive at the transform: raw upstream
// markdown for the hive page, converted markdown for the Spektacular page.
const CORTEX_SNIPPET = `1. Install Cortex:

   \`\`\`sh
   curl -fsSL https://www.rossoctl.dev/cortex/install.sh | sh
   \`\`\`
`;

const OMP_SNIPPET = `Install [oh-my-pi](https://omp.sh) using its official installer:

\`\`\`bash
curl -fsSL https://omp.sh/install.sh | bash
omp --version
\`\`\`
`;

describe("hardenInstallCommands", () => {
  it("rewrites the Cortex installer to download, review, then run", () => {
    const out = hardenInstallCommands(
      "hive",
      "integrations/clanker-cortex.md",
      CORTEX_SNIPPET
    );
    expect(out).not.toContain("| sh");
    expect(out).toContain(
      "curl -fsSLO https://www.rossoctl.dev/cortex/install.sh"
    );
    expect(out).toContain("sh install.sh");
  });

  it("rewrites the oh-my-pi installer to download, review, then run", () => {
    const out = hardenInstallCommands(
      "spektacular",
      "getting-started.md",
      OMP_SNIPPET
    );
    expect(out).not.toContain("| bash");
    expect(out).toContain("curl -fsSLO https://omp.sh/install.sh");
    expect(out).toContain("sh install.sh");
    // The version check must survive the rewrite.
    expect(out).toContain("omp --version");
  });

  it("returns other pages' and other projects' content unchanged", () => {
    const content = "```sh\ncurl -fsSL https://example.com/x.sh | sh\n```";
    const untouchedHive = hardenInstallCommands(
      "hive",
      "integrations/cline.md",
      content
    );
    expect(untouchedHive).toBe(content);
    const untouchedHotshot = hardenInstallCommands(
      "hotshot",
      "getting-started.md",
      content
    );
    expect(untouchedHotshot).toBe(content);
  });

  it("is idempotent: a rewritten page is left as it is", () => {
    const once = hardenInstallCommands(
      "spektacular",
      "getting-started.md",
      OMP_SNIPPET
    );
    const twice = hardenInstallCommands(
      "spektacular",
      "getting-started.md",
      once
    );
    expect(twice).toBe(once);
  });
});
