import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// mutation.yml turns the changed source files into a comma-separated
// --mutate list. A bracketed route folder such as [...path] must reach
// Stryker as a `*` glob: npm run quotes arguments that contain `*` but not
// ones that contain only `[`, so the old `[&]` escape was shell-expanded back
// to the literal path and Stryker matched no file (#969).
const workflow = readFileSync(
  join(__dirname, "../../.github/workflows/mutation.yml"),
  "utf8"
);

describe("mutation.yml bracketed route folders", () => {
  it("maps bracket segments to a * glob", () => {
    expect(workflow).toContain(
      "            | sed 's/\\[[^]]*\\]/*/g' | paste -sd, -)\n"
    );
  });

  it("no longer uses the bracket escape that npm run undoes", () => {
    expect(workflow).not.toContain("sed 's/[][]/[&]/g'");
  });
});

// A job cancelled by its own timeout-minutes reports a cancelled check, which
// the merge automation counts as a failed context, so an advisory job blocked
// merges (#983). The Stryker step is bounded below the job and is
// continue-on-error, so the job concludes success and says what was not
// measured.
function step(name: string): string {
  const start = workflow.indexOf(`      - name: ${name}\n`);
  expect(
    start,
    `mutation.yml must define the step "${name}"`
  ).toBeGreaterThanOrEqual(0);
  const end = workflow.indexOf("\n      - ", start + 1);
  return workflow.slice(start, end === -1 ? undefined : end);
}

function minutes(block: string, indent: number): number {
  const match = new RegExp(`^ {${indent}}timeout-minutes: (\\d+)$`, "m").exec(
    block
  );
  expect(match, "timeout-minutes must be set").not.toBeNull();
  return Number(match![1]);
}

describe("mutation.yml cannot block a merge by timing out", () => {
  const stryker = step("Mutate changed source lines");
  const report = step("Report an unmeasured mutation score");

  it("bounds the Stryker step below the job timeout, with room for setup", () => {
    const SETUP_MARGIN_MINUTES = 5;
    const jobMinutes = minutes(workflow, 4);
    const stepMinutes = minutes(stryker, 8);
    expect(stepMinutes).toBeLessThanOrEqual(jobMinutes - SETUP_MARGIN_MINUTES);
    expect(report).toContain(
      `timed out at the ${stepMinutes}-minute step bound`
    );
  });

  it("lets the job conclude success when the Stryker step fails or times out", () => {
    expect(stryker).toMatch(/^ {8}id: stryker$/m);
    expect(stryker).toMatch(/^ {8}continue-on-error: true$/m);
  });

  it("reports an unmeasured score as a warning without failing the job", () => {
    expect(report).toMatch(
      /^ {8}if: \$\{\{ !cancelled\(\) && steps\.stryker\.outcome == 'failure' \}\}$/m
    );
    expect(report).toContain(
      "::warning title=Mutation (advisory)::mutation score not measured:"
    );
    expect(report).toContain('>> "$GITHUB_STEP_SUMMARY"');
    expect(report).not.toMatch(/exit [1-9]/);
  });

  it("runs on pull requests only, so there is no scheduled run to keep strict", () => {
    const triggers = workflow.slice(
      workflow.indexOf("\non:\n"),
      workflow.indexOf("\npermissions:\n")
    );
    expect(triggers).toMatch(/^ {2}pull_request:$/m);
    expect(triggers).not.toMatch(/^ {2}(schedule|workflow_dispatch|push):/m);
  });
});

// Pull requests mutate the changed line ranges, not whole files (#983).
// Stryker refuses a line range on a glob, so a file under a bracketed route
// folder is listed once, whole.
describe("mutation.yml changed line ranges", () => {
  const AWK_OPEN = "            | awk '\n";
  const start = workflow.indexOf(AWK_OPEN) + AWK_OPEN.length;
  const program = workflow.slice(start, workflow.indexOf("}' \\\n", start) + 1);

  function ranges(diff: string[]): string[] {
    const result = spawnSync("awk", [program], {
      input: diff.join("\n") + "\n",
      encoding: "utf8",
    });
    expect(result.status, result.stderr).toBe(0);
    return result.stdout.split("\n").filter(Boolean);
  }

  it("asks git for a zero-context diff", () => {
    expect(workflow).toContain(
      'ranges=$(git diff --no-color --no-ext-diff -U0 --diff-filter=AMR "origin/$BASE_REF...HEAD" \\\n'
    );
  });

  it("prints file:first-last for each hunk that adds lines", () => {
    expect(
      ranges([
        "+++ b/src/lib/a.ts",
        "@@ -3,0 +4,2 @@ context",
        "@@ -9 +11 @@",
        "@@ -20,3 +21,0 @@",
        "+++ b/scripts/new.ts",
        "@@ -0,0 +1,40 @@",
      ])
    ).toEqual([
      "src/lib/a.ts:4-5",
      "src/lib/a.ts:11-11",
      "scripts/new.ts:1-40",
    ]);
  });

  it("lists a bracketed route file once, without a range", () => {
    expect(
      ranges([
        "+++ b/src/app/[locale]/skins/[owner]/page.tsx",
        "@@ -3,0 +4,2 @@",
        "@@ -9 +11 @@",
        "+++ b/src/lib/b.ts",
        "@@ -1 +1 @@",
      ])
    ).toEqual(["src/app/[locale]/skins/[owner]/page.tsx", "src/lib/b.ts:1-1"]);
  });

  it("skips a file whose hunks only delete lines", () => {
    expect(
      ranges(["+++ b/src/app/[locale]/page.tsx", "@@ -5,2 +4,0 @@"])
    ).toEqual([]);
  });
});
