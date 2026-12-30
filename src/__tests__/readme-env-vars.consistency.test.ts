// The README "Development" section lists the site's build-time environment
// variables (#1032 added the list after NEXT_PUBLIC_BASE_URL and
// HIVE_DOCS_PATH had been read by the code for months with no markdown
// documentation at all). Nothing else reads that prose, so the same drift
// would grow back silently. This test fails the PR instead: every
// process.env read under src/ (outside src/__tests__/) must be accounted
// for — named as inline code in the README list, allowlisted as a Next.js
// builtin, or mapped in DOCUMENTED_ELSEWHERE to the file that documents it.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const REPO_ROOT = join(__dirname, "..", "..");
const README_TEXT = readFileSync(join(REPO_ROOT, "README.md"), "utf8");

// Variables Next.js itself manages (not operator-settable site knobs).
const FRAMEWORK_VARS = new Set(["NODE_ENV"]);

// Build-time variables the README "Development" section must name as inline
// code in its "Build-time environment variables" subsection.
const README_LISTED = [
  "NEXT_PUBLIC_BRANCH",
  "NEXT_PUBLIC_BASE_URL",
  "HIVE_DOCS_PATH",
];

// Variables documented outside the README: each maps to the repository file
// that must mention it, so an allowlist entry cannot outlive its document.
const DOCUMENTED_ELSEWHERE: Record<string, string> = {
  // Skins storefront hub origin, operated via the skins runbook (which has
  // its own claims test in src/__tests__/skins/runbook.consistency.test.ts).
  NEXT_PUBLIC_HUB_ORIGIN: "runbooks/skins-storefront.md",
  // Kapa "Ask AI" widget flag, described in the src/lib/kapa.ts header
  // comment; its markdown documentation is tracked separately (#1031).
  NEXT_PUBLIC_KAPA_WEBSITE_ID: "src/lib/kapa.ts",
};

// Returns the body of the "## Development" section: from its heading up to
// the next H2 heading (or EOF). Same shape as observabilitySection() in
// readme-observability.consistency.test.ts.
export function developmentSection(markdown: string): string {
  const match = markdown.match(
    /^## Development\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m
  );
  return match ? match[1] : "";
}

// Returns the body of the "## How content is sourced" section, same shape
// as developmentSection() above.
export function contentSourcingSection(markdown: string): string {
  const match = markdown.match(
    /^## How content is sourced\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m
  );
  return match ? match[1] : "";
}

// Every .ts/.tsx file under dir/, excluding __tests__ directories.
export function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__") continue;
      out.push(...listSourceFiles(p));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(p);
    }
  }
  return out.sort();
}

// Environment variable names a source file reads. Literal reads
// (process.env.NAME) are collected directly; a file that takes the whole
// process.env object (a parameter defaulting to it, as src/lib/kapa.ts
// does) hides its reads behind that parameter, so its SCREAMING_CASE
// `env.NAME` property reads are collected too.
export function extractEnvReads(text: string): string[] {
  const names = new Set<string>();
  for (const m of text.matchAll(/\bprocess\.env\.([A-Za-z_][A-Za-z0-9_]*)/g)) {
    names.add(m[1]);
  }
  if (/\bprocess\.env\b(?!\s*[.[])/.test(text)) {
    for (const m of text.matchAll(/\benv\.([A-Z][A-Z0-9_]*[A-Z0-9])/g)) {
      names.add(m[1]);
    }
  }
  return [...names].sort();
}

function envReadsUnderSrc(): Set<string> {
  const reads = new Set<string>();
  for (const file of listSourceFiles(join(REPO_ROOT, "src"))) {
    for (const name of extractEnvReads(readFileSync(file, "utf8"))) {
      reads.add(name);
    }
  }
  return reads;
}

// DOCS_SYNC_* variables read under scripts/: the cross-step content-sync
// knobs. The README "Build-time environment variables" subsection points at
// "How content is sourced" as the list of content-sync variables, so that
// section must name each of them. The src/ guard above cannot see them: the
// sync scripts live under scripts/ and read the environment through their
// SyncEnv parameter (scripts/run-sync-step.ts), which is exactly how
// DOCS_SYNC_FETCH_TIMEOUT_MS stayed documented only in CONTRIBUTING.md
// while README claimed the section listed it (#1048). Co-located
// *.test.ts files are skipped: tests reference knobs, they do not read them
// on an operator's behalf.
function docsSyncReadsUnderScripts(): Set<string> {
  const reads = new Set<string>();
  for (const file of listSourceFiles(join(REPO_ROOT, "scripts"))) {
    if (/\.test\.ts$/.test(file)) continue;
    for (const name of extractEnvReads(readFileSync(file, "utf8"))) {
      if (name.startsWith("DOCS_SYNC_")) reads.add(name);
    }
  }
  return reads;
}

describe("README build-time environment variables vs src/ reads", () => {
  const section = developmentSection(README_TEXT);

  it("has a Build-time environment variables subsection in Development", () => {
    expect(section).not.toBe("");
    expect(section).toContain("### Build-time environment variables");
    // The section must keep saying that a changed value needs a rebuild —
    // the non-obvious half of the claim (#1032).
    expect(section).toMatch(/rebuild|next build or deploy/i);
  });

  it("names every README-documented variable as inline code", () => {
    for (const name of README_LISTED) {
      expect(section, `README Development section omits \`${name}\``).toContain(
        `\`${name}\``
      );
    }
  });

  it("accounts for every process.env read under src/", () => {
    const reads = envReadsUnderSrc();
    expect(reads.size).toBeGreaterThan(0);
    for (const name of reads) {
      if (FRAMEWORK_VARS.has(name)) continue;
      const accounted =
        README_LISTED.includes(name) || name in DOCUMENTED_ELSEWHERE;
      expect(
        accounted,
        `src/ reads \`${name}\` but it is documented nowhere: name it in the README "Development" → "Build-time environment variables" list, or add it to DOCUMENTED_ELSEWHERE in this test if it is documented where it is operated`
      ).toBe(true);
    }
  });

  it("documents each elsewhere-documented variable in the file that claims it", () => {
    for (const [name, relPath] of Object.entries(DOCUMENTED_ELSEWHERE)) {
      const text = readFileSync(join(REPO_ROOT, relPath), "utf8");
      expect(text, `${relPath} does not mention \`${name}\``).toContain(name);
    }
  });

  it("keeps no README or allowlist entry for a variable src/ no longer reads", () => {
    const reads = envReadsUnderSrc();
    for (const name of README_LISTED) {
      expect(
        reads.has(name),
        `README lists \`${name}\` but src/ no longer reads it — remove the entry`
      ).toBe(true);
    }
    for (const name of Object.keys(DOCUMENTED_ELSEWHERE)) {
      expect(
        reads.has(name),
        `DOCUMENTED_ELSEWHERE lists \`${name}\` but src/ no longer reads it — remove the entry`
      ).toBe(true);
    }
  });
});

describe("README content-sync variables vs scripts/ reads", () => {
  const section = contentSourcingSection(README_TEXT);

  it("has a How content is sourced section", () => {
    expect(section).not.toBe("");
  });

  it("names every DOCS_SYNC_* variable read under scripts/ as inline code", () => {
    const reads = docsSyncReadsUnderScripts();
    expect(reads.size).toBeGreaterThan(0);
    for (const name of reads) {
      // A knob counts as named whether the section quotes it standalone
      // (`NAME`) or in assignment form (`NAME=1`), the way it quotes usage
      // flags such as `DOCS_SYNC_OPTIONAL=1`.
      const named =
        section.includes(`\`${name}\``) || section.includes(`\`${name}=`);
      expect(
        named,
        `scripts/ reads \`${name}\` but the README "How content is sourced" section omits it — the "Build-time environment variables" subsection points there as the list of content-sync variables`
      ).toBe(true);
    }
  });
});

describe("section and extraction helpers", () => {
  it("returns an empty section when the heading is missing", () => {
    expect(developmentSection("# Title\n\n## Other\n\ntext\n")).toBe("");
  });

  it("stops the Development section at the next H2 heading", () => {
    const md = "## Development\n\n`NEXT_PUBLIC_BRANCH`\n\n## Next\n\n`OTHER`\n";
    expect(developmentSection(md)).not.toContain("`OTHER`");
  });

  it("stops the How content is sourced section at the next H2 heading", () => {
    const md =
      "## How content is sourced\n\n`DOCS_SYNC_OPTIONAL`\n\n## Next\n\n`OTHER`\n";
    expect(contentSourcingSection(md)).not.toContain("`OTHER`");
  });

  it("collects literal process.env reads", () => {
    expect(
      extractEnvReads(
        "const a = process.env.NEXT_PUBLIC_BRANCH;\nconst b = process.env.HIVE_DOCS_PATH ?? '';\n"
      )
    ).toEqual(["HIVE_DOCS_PATH", "NEXT_PUBLIC_BRANCH"]);
  });

  it("collects env.NAME reads only in files that take the whole process.env", () => {
    const wholeObject =
      "function f(env = process.env) {\n  return env.NEXT_PUBLIC_KAPA_WEBSITE_ID;\n}\n";
    expect(extractEnvReads(wholeObject)).toEqual([
      "NEXT_PUBLIC_KAPA_WEBSITE_ID",
    ]);
    // Without the whole-object handoff, env.NAME is not an env read.
    expect(extractEnvReads("return env.SOME_LOCAL_CONSTANT;\n")).toEqual([]);
  });

  it("ignores a process.env read that appears only in a comment-free string", () => {
    // A bare mention of "process.env" with no property and no env.NAME
    // reads yields nothing (it may be a comment; the guard below still
    // catches real reads added around it).
    expect(extractEnvReads("// process.env is read elsewhere\n")).toEqual([]);
  });
});
