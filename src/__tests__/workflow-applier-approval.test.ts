import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The "Verify the approval" step is the only authorization check between a
// repository_dispatch payload and a workflow diff marked ready for a
// maintainer to push. Run the step exactly as the workflow ships it, with a
// fake gh on PATH serving the issue, its comments and the approver's
// permission.
const workflow = readFileSync(
  join(__dirname, "../../.github/workflows/hive-workflow-applier.yml"),
  "utf8"
);
const step = workflow.split("      - name: Verify the approval\n")[1];
const command = step
  .split("        run: |\n")[1]
  .split("\n\n")[0]
  .split("\n")
  .map(line => line.slice(10))
  .join("\n");

const ISSUE_REPO = "hivecommons/hive";
const ISSUE = "42";
const SOURCE_URL = `https://github.com/${ISSUE_REPO}/issues/${ISSUE}#issuecomment-1001`;
const DIFF =
  "--- a/.github/workflows/x.yml\n+++ b/.github/workflows/x.yml\n@@ -1 +1 @@\n-a\n+b";

const sha = (diff: string) =>
  createHash("sha256").update(`${diff}\n`).digest("hex");

const fence = (body: string, open = "```diff", close = "```") =>
  `${open}\n${body}\n${close}`;

type Comment = {
  login?: string;
  type?: string;
  created_at?: string;
  body: string;
};

type Case = {
  sourceBody?: string;
  sourceUrl?: string;
  sourceCreated?: string;
  edited?: string;
  comments?: Comment[];
  role?: string;
  env?: Record<string, string>;
};

function run(c: Case = {}) {
  const dir = mkdtempSync(join(tmpdir(), "applier-approval-"));
  try {
    const source = {
      html_url: c.sourceUrl ?? SOURCE_URL,
      node_id: "IC_kwSource",
      created_at: c.sourceCreated ?? "2026-12-01T00:00:00Z",
      body: c.sourceBody ?? `Proposed change:\n\n${fence(DIFF)}\n`,
    };
    const comments = (
      c.comments ?? [
        { body: "/hive approve", created_at: "2026-12-01T01:00:00Z" },
      ]
    ).map((comment, n) => ({
      html_url: `https://github.com/${ISSUE_REPO}/issues/${ISSUE}#issuecomment-${2000 + n}`,
      user: {
        login: comment.login ?? "Maintainer",
        type: comment.type ?? "User",
      },
      created_at: comment.created_at ?? "2026-12-01T01:00:00Z",
      body: comment.body,
    }));
    writeFileSync(join(dir, "source.json"), JSON.stringify(source));
    // gh api --paginate --slurp wraps each page in an outer array.
    writeFileSync(join(dir, "comments.json"), JSON.stringify([comments]));
    writeFileSync(
      join(dir, "gh"),
      `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$FAKE/calls"
case "$*" in
  *collaborators*"--jq .role_name") printf '%s\\n' "$ROLE" ;;
  *collaborators*"--jq .permission")
    # The legacy field folds maintain into write and triage into read.
    case "$ROLE" in
      maintain) echo write ;;
      triage) echo read ;;
      *) printf '%s\\n' "$ROLE" ;;
    esac ;;
  *graphql*) printf '%s\\n' "$EDITED" ;;
  *"/issues/comments/"*) cat "$FAKE/source.json" ;;
  *"/comments?per_page"*) cat "$FAKE/comments.json" ;;
  *"/issues/"*) cat "$FAKE/source.json" ;;
  *) echo "unexpected gh call: $*" >&2; exit 99 ;;
esac
`,
      { mode: 0o755 }
    );
    writeFileSync(join(dir, "calls"), "");
    const result = spawnSync("bash", ["-c", command], {
      encoding: "utf8",
      env: {
        PATH: `${dir}:${process.env.PATH}`,
        FAKE: dir,
        RUNNER_TEMP: dir,
        GITHUB_REPOSITORY: "hivecommons/docs",
        ROLE: c.role ?? "maintain",
        EDITED: c.edited ?? "",
        APPLY_ISSUE: ISSUE,
        APPLY_ISSUE_REPO: ISSUE_REPO,
        APPLY_COMMENT_URL: SOURCE_URL,
        APPLY_APPROVER: "maintainer",
        APPLY_DIFF_SHA256: sha(DIFF),
        ...c.env,
      },
    });
    return {
      status: result.status,
      out: `${result.stdout}${result.stderr}`,
      calls: readFileSync(join(dir, "calls"), "utf8"),
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const NO_APPROVAL =
  "no /hive approve by maintainer on the issue after the diff was posted or last edited";

describe("hive workflow applier: Verify the approval", () => {
  it("accepts a /hive approve by a maintainer posted after the diff", () => {
    const { status, out } = run();
    expect(out).toContain(
      `Verified approval: https://github.com/${ISSUE_REPO}/issues/${ISSUE}#issuecomment-2000`
    );
    expect(status).toBe(0);
  });

  it.each([
    "/hive decision approve",
    "/hive decision LGTM",
    "/hive decision yes",
    "/HIVE Approve now",
  ])("accepts %j as the approval command", body => {
    expect(run({ comments: [{ body }] }).status).toBe(0);
  });

  it.each([
    ["a quoted command", "> /hive approve"],
    ["a command after the first line", "looks fine\n/hive approve"],
    ["a longer word", "/hive approved"],
    ["decision with other text", "/hive decision yes but later"],
    ["no command", "lgtm"],
  ])("refuses %s", (_name, body) => {
    const { status, out } = run({ comments: [{ body }] });
    expect(status).not.toBe(0);
    expect(out).toContain(NO_APPROVAL);
  });

  it("refuses an approval by someone other than the named approver", () => {
    const { status, out } = run({
      comments: [{ body: "/hive approve", login: "someone-else" }],
    });
    expect(status).not.toBe(0);
    expect(out).toContain(NO_APPROVAL);
  });

  it("refuses an approval from a bot account with the approver's login", () => {
    const { status } = run({
      comments: [{ body: "/hive approve", type: "Bot" }],
    });
    expect(status).not.toBe(0);
  });

  it("refuses an approval posted before the diff", () => {
    const { status } = run({
      comments: [{ body: "/hive approve", created_at: "2026-11-30T23:59:59Z" }],
    });
    expect(status).not.toBe(0);
  });

  it("refuses an approval older than the diff's last edit", () => {
    const { status, out } = run({ edited: "2026-12-01T02:00:00Z" });
    expect(status).not.toBe(0);
    expect(out).toContain(NO_APPROVAL);
  });

  it("refuses an approval posted in the same second as the last edit", () => {
    expect(run({ edited: "2026-12-01T01:00:00Z" }).status).not.toBe(0);
  });

  it("accepts a later approval when an earlier one predates the last edit", () => {
    const { status, out } = run({
      edited: "2026-12-01T02:00:00Z",
      comments: [
        { body: "/hive approve", created_at: "2026-12-01T01:00:00Z" },
        { body: "/hive approve", created_at: "2026-12-01T03:00:00Z" },
      ],
    });
    expect(status).toBe(0);
    expect(out).toContain("#issuecomment-2001");
  });

  it("refuses a digest that does not match the comment's diff", () => {
    const { status, out } = run({
      env: { APPLY_DIFF_SHA256: sha(`${DIFF}\n+c`) },
    });
    expect(status).not.toBe(0);
    expect(out).toContain(
      "diff_sha256 does not match the last diff block in comment_url"
    );
  });

  it("checks the digest against the last closed diff block only", () => {
    const later = "--- a/y\n+++ b/y";
    const sourceBody = [
      fence(DIFF),
      fence("ignored", "```yaml"),
      fence(later, "~~~~ diff", "~~~~"),
      "```diff\nan unclosed block is not a diff",
    ].join("\n\n");
    expect(run({ sourceBody }).status).not.toBe(0);
    expect(
      run({ sourceBody, env: { APPLY_DIFF_SHA256: sha(later) } }).status
    ).toBe(0);
  });

  it("normalises CRLF line endings before hashing", () => {
    const sourceBody = fence(DIFF).replace(/\n/g, "\r\n");
    expect(run({ sourceBody }).status).toBe(0);
  });

  it("refuses when the fetched comment is not the one named in comment_url", () => {
    const { status, out } = run({
      sourceUrl: `https://github.com/${ISSUE_REPO}/issues/${ISSUE}#issuecomment-9999`,
    });
    expect(status).not.toBe(0);
    expect(out).toContain("comment_url is not a comment on the source issue");
  });

  it.each(["write", "triage", "read", "none"])(
    "refuses an approver with the %s role",
    role => {
      const { status, out } = run({ role });
      expect(status).not.toBe(0);
      expect(out).toContain(`maintainer has '${role}' on hivecommons/docs`);
    }
  );

  it.each(["admin", "maintain"])(
    "accepts an approver with the %s role",
    role => {
      expect(run({ role }).status).toBe(0);
    }
  );

  it("refuses an issue repo outside the hivecommons org before calling GitHub", () => {
    const { status, out, calls } = run({
      env: {
        APPLY_ISSUE_REPO: "evil/hive",
        APPLY_COMMENT_URL: "https://github.com/evil/hive/issues/42",
      },
    });
    expect(status).not.toBe(0);
    expect(out).toContain("issue_repo must be in the hivecommons org");
    expect(calls).toBe("");
  });

  it.each([
    [
      "another issue",
      `https://github.com/${ISSUE_REPO}/issues/43#issuecomment-1001`,
    ],
    [
      "another repository",
      "https://github.com/hivecommons/hivexdocs/issues/42",
    ],
    ["a non-GitHub host", `https://example.com/${ISSUE_REPO}/issues/42`],
    ["a trailing suffix", `${SOURCE_URL}/extra`],
  ])("refuses a comment_url on %s before calling GitHub", (_name, url) => {
    const { status, out, calls } = run({
      env: {
        APPLY_COMMENT_URL: url,
        APPLY_ISSUE_REPO: url.includes("hivexdocs")
          ? "hivecommons/hive.docs"
          : ISSUE_REPO,
      },
    });
    expect(status).not.toBe(0);
    expect(out).toContain("comment_url must be");
    expect(calls).toBe("");
  });

  it("reads the issue body when comment_url names the issue itself", () => {
    const url = `https://github.com/${ISSUE_REPO}/issues/${ISSUE}`;
    const { status, calls } = run({
      sourceUrl: url,
      env: { APPLY_COMMENT_URL: url },
    });
    expect(status).toBe(0);
    expect(calls).toContain(`api repos/${ISSUE_REPO}/issues/${ISSUE}\n`);
    expect(calls).not.toContain("issues/comments/");
  });

  it("accepts a comment_url on a pull request", () => {
    const url = `https://github.com/${ISSUE_REPO}/pull/${ISSUE}#issuecomment-1001`;
    const { status, calls } = run({
      sourceUrl: url,
      env: { APPLY_COMMENT_URL: url },
    });
    expect(status).toBe(0);
    expect(calls).toContain(`api repos/${ISSUE_REPO}/issues/comments/1001\n`);
  });

  it("reads the named comment when comment_url carries a comment id", () => {
    expect(run().calls).toContain(
      `api repos/${ISSUE_REPO}/issues/comments/1001\n`
    );
  });
});
