import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const messagesDir = path.join(process.cwd(), "messages");

function load(file: string): Record<string, string> {
  const parsed: unknown = JSON.parse(
    fs.readFileSync(path.join(messagesDir, file), "utf8")
  );
  const out: Record<string, string> = {};
  function flatten(value: unknown, prefix = "") {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      for (const [key, child] of Object.entries(value)) {
        flatten(child, prefix ? `${prefix}.${key}` : key);
      }
    } else {
      out[prefix] = String(value);
    }
  }
  flatten(parsed);
  return out;
}

const files = fs
  .readdirSync(messagesDir)
  .filter(f => f.endsWith(".json"))
  .sort();

// A command that pipes curl output straight into a shell executes whatever
// the server returns, with no chance to review it first, and a
// raw.githubusercontent.com URL on refs/heads/ serves whatever sits at the
// tip of a mutable branch at fetch time (hivecommons/docs#919). Message
// catalogs must not teach either pattern in any locale.
const CURL_PIPE_SHELL = /curl[^\n]*\|\s*(?:bash|zsh|ksh|dash|fish|sh)\b/i;
const RAW_GITHUB_MUTABLE_REF =
  /raw\.githubusercontent\.com\/[^\s']*\/refs\/heads\//;

function offenders(
  file: string,
  pattern: RegExp
): [key: string, text: string][] {
  return Object.entries(load(file)).filter(([, text]) => pattern.test(text));
}

describe("message catalogs never teach unsafe install commands", () => {
  it.each(files)("%s pipes no curl output into a shell", file => {
    const hits = offenders(file, CURL_PIPE_SHELL);
    expect(
      hits.map(([key]) => key),
      `curl piped into a shell in ${file}:\n${hits
        .map(([key, text]) => `${key}: ${text}`)
        .join("\n")}`
    ).toEqual([]);
  });

  it.each(files)(
    "%s fetches no raw.githubusercontent mutable branch refs",
    file => {
      const hits = offenders(file, RAW_GITHUB_MUTABLE_REF);
      expect(
        hits.map(([key]) => key),
        `mutable refs/heads URL in ${file}:\n${hits
          .map(([key, text]) => `${key}: ${text}`)
          .join("\n")}`
      ).toEqual([]);
    }
  );
});
