import { describe, it, expect } from "vitest";
import { sanitizeHtmlForMdx, removeCommentPatterns } from "../lib/sanitizeHtml";
import { rewriteRelativeDocLinks } from "../lib/rewriteDocLinks";
import { rewriteRelativeImagePaths } from "../lib/rewriteImagePaths";
import { rewriteMarkdownLinks } from "../../scripts/link-rewrite";
import { scrubLegacyBranding } from "../../scripts/scrub-legacy-branding";
import { convertMdxToMarkdown } from "../../scripts/mdx-to-markdown";
import { splitFencedSegments } from "../../scripts/markdown-fences";

// Forms sanitizeHtmlForMdx removes from prose and must keep in code.
const REMOVED_IN_PROSE = [
  '<meta name="theme-color" content="#000">',
  '<link rel="stylesheet" href="a.css">',
  '<base href="https://example.dev/">',
  "<![CDATA[ cdata text ]]>",
  '<?xml version="1.0"?>',
  "<!DOCTYPE html>",
  "H<sub>2</sub>O",
];

// Every construct the markdown transforms touch, placed where a transform must
// leave it alone: inside backtick fences, tilde fences and inline code.
const FIXTURE = [
  "# Title",
  "",
  'Inline `<button class="ham-lead-act" style="x:y">` and `![a](rel.png)` and `[x](rel.md)`.',
  "",
  ...REMOVED_IN_PROSE.map(form => `Inline \`${form}\` form.`),
  "",
  "```html",
  ...REMOVED_IN_PROSE,
  '<button class="ham-lead-act" style="color:red" align="left" width="10">',
  '<img src="rel.png" width="5"><br>',
  "<hr>",
  "![alt](images/rel.png) [x](rel.md)",
  "<table><tr><td>cell</td></tr></table>",
  "<!-- comment --> {# jinja #}",
  "<name> kubestellar",
  "```",
  "",
  "~~~md",
  '<div class="a" frameborder="0">![a](rel.png)</div> <br>',
  "[x](./rel.md) <name>",
  ...REMOVED_IN_PROSE,
  "~~~",
  "",
  "Prose after.",
  "",
].join("\n");

// Fenced segments plus inline code spans: the text no transform may change.
function protectedSpans(text: string): string[] {
  return splitFencedSegments(text).flatMap(seg =>
    seg.fenced ? [seg.text] : (seg.text.match(/`[^`\n]*`/g) ?? [])
  );
}

const TRANSFORMS: Array<[string, (md: string) => string]> = [
  ["sanitizeHtmlForMdx", sanitizeHtmlForMdx],
  ["removeCommentPatterns", removeCommentPatterns],
  ["rewriteRelativeDocLinks", md => rewriteRelativeDocLinks(md, "guide")],
  ["rewriteRelativeImagePaths", md => rewriteRelativeImagePaths(md, "guide")],
  [
    "rewriteMarkdownLinks",
    md =>
      rewriteMarkdownLinks(md, {
        sourceRepoPath: "docs/a.md",
        blobBase: "https://github.com/o/r/blob/main",
        rawBase: "https://raw.githubusercontent.com/o/r/main",
        resolveSyncedRoute: () => "/docs/x",
      }),
  ],
  [
    "convertMdxToMarkdown",
    md =>
      convertMdxToMarkdown(md, { siteBase: "https://example.dev" }).markdown,
  ],
];

describe("fenced and inline code survive every markdown transform", () => {
  it("fixture actually contains protected spans", () => {
    expect(protectedSpans(FIXTURE).length).toBeGreaterThanOrEqual(4);
  });

  it.each(TRANSFORMS)("%s leaves code byte-identical", (_name, transform) => {
    expect(protectedSpans(transform(FIXTURE))).toEqual(protectedSpans(FIXTURE));
  });

  it("sanitizeHtmlForMdx still rewrites real HTML outside code", () => {
    const out = sanitizeHtmlForMdx('<p class="a" style="x:y">hi<br></p>');
    expect(out).toContain('className="a"');
    expect(out).not.toContain("style=");
    expect(out).toContain("<br />");
  });

  it.each(REMOVED_IN_PROSE)(
    "sanitizeHtmlForMdx removes %s from prose next to the same form in code",
    form => {
      const out = sanitizeHtmlForMdx(`Before ${form} after \`${form}\`.`);
      const kept = form.startsWith("H<sub>") ? "H2O" : "";
      expect(out).toBe(`Before ${kept} after \`${form}\`.`);
    }
  );

  it("sanitizeHtmlForMdx keeps a removed form in a span that wraps", () => {
    expect(sanitizeHtmlForMdx("Use `<meta\nname=x>` here.")).toBe(
      "Use `<meta name=x>` here."
    );
  });

  it.each(["<meta", "<link", "<base", "<![CDATA[", "<?php", "<!DOCTYPE"])(
    "an unclosed %s in prose is escaped and does not delete the code after it",
    opener => {
      const code = "```html\n<p>a</p> ]]> ?>\n```";
      const out = sanitizeHtmlForMdx(
        `An unclosed ${opener} here.\n\n${code}\n\nEnd > ]]> ?> of page.`
      );
      expect(out).toContain(code);
      expect(out).toContain(`&lt;${opener.slice(1)} here.`);
    }
  );

  // A line-based scan pairs the first two backticks and takes the tag for
  // code; the escaped backtick means the parser does not.
  it("sanitizeHtmlForMdx removes a tag that only looks like code", () => {
    const out = sanitizeHtmlForMdx("Tick \\` <meta charset=x> ` end.");
    expect(out).not.toContain("meta");
  });

  it("sanitizeHtmlForMdx still strips scripts and event handlers", () => {
    expect(sanitizeHtmlForMdx("<script>alert(1)</script>ok")).not.toContain(
      "script"
    );
    expect(sanitizeHtmlForMdx('<b onclick="x()">t</b>')).not.toContain(
      "onclick"
    );
  });

  // Explicit opt-out: branding migration is intentionally content-level and
  // must also rewrite examples inside fences.
  it("scrubLegacyBranding is the documented opt-out", () => {
    const md = "```sh\ngit clone https://github.com/kubestellar/hive\n```\n";
    expect(scrubLegacyBranding(md)).toContain("github.com/hivecommons/hive");
  });
});
