// Security rewrites for synced pages whose upstream repositories still teach
// piping a remotely-fetched third-party installer straight into a shell
// (hivecommons/docs#921). Both pages below are synced into docs/content at
// build time, so a hand edit of the committed copies would be overwritten by
// the next sync; the rewrite therefore lives in the sync pipeline itself,
// next to scrubLegacyBranding, and the committed copies carry the same
// rewritten text.
//
// Each anchor below must match the page exactly as it exists when this
// transform runs: raw upstream markdown for hive pages (before link
// rewriting) and converted markdown for sibling pages. If upstream rewords a
// section, the anchor stops matching and the unsafe command comes back in
// the next synced copy — src/__tests__/docs-content-install-safety.test.ts
// fails on that copy instead of letting the fix revert silently.

const REWRITES: Record<string, Array<[string, string]>> = {
  // docs/content/hive/integrations/clanker-cortex.md
  "hive/integrations/clanker-cortex.md": [
    [
      `1. Install Cortex:

   \`\`\`sh
   curl -fsSL https://www.rossoctl.dev/cortex/install.sh | sh
   \`\`\``,
      `1. Install Cortex. Download the installer and read it before running
   it, rather than piping it straight into a shell — \`rossoctl.dev\` is a
   third-party domain outside this project's control, so review the bytes
   you actually fetched:

   \`\`\`sh
   curl -fsSLO https://www.rossoctl.dev/cortex/install.sh
   \`\`\`

   Read the downloaded \`install.sh\`, then run it:

   \`\`\`sh
   sh install.sh
   \`\`\``,
    ],
  ],

  // docs/content/spektacular/getting-started.md
  "spektacular/getting-started.md": [
    [
      `Install [oh-my-pi](https://omp.sh) using its official installer:

\`\`\`bash
curl -fsSL https://omp.sh/install.sh | bash
omp --version
\`\`\``,
      `Install [oh-my-pi](https://omp.sh) from its official site. Download
the installer and read it before running it, rather than piping it
straight into a shell — you are about to configure your model
provider's credentials on this machine, and \`omp.sh\` is a third-party
domain outside this project's control:

\`\`\`bash
curl -fsSLO https://omp.sh/install.sh
\`\`\`

Read the downloaded \`install.sh\`, then install and check the version:

\`\`\`bash
sh install.sh
omp --version
\`\`\``,
    ],
  ],
};

/**
 * Replace a documented `curl … | sh` installer invocation with the
 * download-review-run pattern this project's own security pages teach
 * (docs/content/hive/cli-pins.md, docs/content/hive/redteam.md). Keys are
 * `<project>/<target>`; any other page's content is returned unchanged.
 */
export function hardenInstallCommands(
  project: string,
  target: string,
  content: string
): string {
  let result = content;
  for (const [from, to] of REWRITES[`${project}/${target}`] ?? []) {
    result = result.replaceAll(from, to);
  }
  return result;
}
