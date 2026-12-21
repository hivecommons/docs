/**
 * No fenced code block under docs/content may teach piping a remotely
 * fetched script straight into a shell: the command executes whatever the
 * serving host returns at fetch time, with no chance to review it first
 * (hivecommons/docs#919, #921).
 *
 * Prose may still name the antipattern while warning against it
 * (`cli-pins.md`, `redteam.md`), so only fenced code blocks — commands a
 * page actually tells the reader to run — are checked.
 *
 * Synced pages get their content from upstream repositories, so the fix for
 * a synced page lives in the sync pipeline
 * (scripts/harden-install-commands.ts). This gate is what notices an
 * upstream edit that outgrows that rewrite: the unsafe command comes back
 * in the freshly synced, committed copy and fails here instead of silently
 * reverting the fix.
 */
import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { splitFencedSegments } from "../../scripts/markdown-fences";

const CONTENT_ROOT = path.resolve(__dirname, "../../docs/content");

const CURL_PIPE_SHELL = /curl[^\n]*\|\s*(?:bash|zsh|ksh|dash|fish|sh)\b/gi;

function markdownFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return markdownFiles(full);
    return /\.mdx?$/.test(entry.name) ? [full] : [];
  });
}

/** A page's fenced code blocks, concatenated; prose is not included. */
function fencedCode(markdown: string): string {
  return splitFencedSegments(markdown)
    .filter(seg => seg.fenced)
    .map(seg => seg.text)
    .join("");
}

/** Offending `curl … | shell` commands in a page's fenced code blocks. */
export function pipedShellCommands(markdown: string): string[] {
  return [...fencedCode(markdown).matchAll(CURL_PIPE_SHELL)].map(m =>
    m[0].trim()
  );
}

describe("pipedShellCommands", () => {
  it("flags a curl piped into a shell inside a fence, not prose naming it", () => {
    const md = [
      "Never use a `curl | sh` installer, the prose warns.",
      "",
      "```sh",
      "curl -fsSL https://example.com/install.sh | sh",
      "```",
      "",
      "```sh",
      "curl -fsSLO https://example.com/install.sh",
      "sh install.sh",
      "```",
    ].join("\n");
    expect(pipedShellCommands(md)).toEqual([
      "curl -fsSL https://example.com/install.sh | sh",
    ]);
    // The prose mention must not be what tripped the match.
    expect(fencedCode(md)).not.toContain("prose warns");
  });

  it("returns nothing for a page without piped install commands", () => {
    const md = [
      "```bash",
      "curl -fsSLO https://example.com/install.sh",
      "sh install.sh",
      "```",
    ].join("\n");
    expect(pipedShellCommands(md)).toEqual([]);
  });
});

describe("docs/content", () => {
  it("teaches no curl piped into a shell inside a fenced code block", () => {
    const offenders = markdownFiles(CONTENT_ROOT).flatMap(file =>
      pipedShellCommands(fs.readFileSync(file, "utf8")).map(
        hit => `${path.relative(CONTENT_ROOT, file)}: ${hit}`
      )
    );
    expect(
      offenders,
      `fenced code blocks piping curl into a shell — fix in scripts/harden-install-commands.ts so the rewrite survives syncs:\n${offenders.join("\n")}`
    ).toEqual([]);
  });
});
