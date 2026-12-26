import { describe, expect, it } from "vitest";
import { compileMdx } from "nextra/compile";
import { escapeStrayBraces } from "@/lib/escapeStrayBraces";
import { maskCodeNodes } from "@/lib/markdownCode";
import { remarkStripMdxJs } from "@/lib/remarkStripMdxJs";
import { sanitizeHtmlForMdx } from "@/lib/sanitizeHtml";

// The first MDX compile is slow (~10s cold start in CI), well past vitest's
// 5s default timeout.
const COMPILE_TIMEOUT_MS = 60_000;

const prepare = (src: string) => escapeStrayBraces(sanitizeHtmlForMdx(src));
const compile = (src: string) =>
  compileMdx(src, { mdxOptions: { remarkPlugins: [remarkStripMdxJs] } });
const mask = (src: string) => maskCodeNodes(src, () => "#");
const table = (row: string) => `| a | b |\n| --- | --- |\n${row}`;

describe("maskCodeNodes", () => {
  it("pairs a code span that wraps over a newline", () => {
    expect(mask("a `b\nc` <d> `e`")).toBe("a # <d> #");
  });

  it("does not pair backticks across a table cell boundary", () => {
    expect(mask(table('| `{x: "y"|"z"}` | `ok` |'))).toBe(
      table('| `{x: "y"|"z"}` | # |')
    );
  });

  it("does not pair an unmatched backtick with the next paragraph", () => {
    expect(mask("a ` b {c}\n\nd `e`")).toBe("a ` b {c}\n\nd #");
  });

  it("masks fences, whatever their indentation inside", () => {
    expect(mask("```\n" + " ".repeat(120) + "x\n```\n\n`y`")).toBe("#\n\n#");
  });

  it("puts a wrapped code span on one line, without quote markers", () => {
    expect(maskCodeNodes("> a `b\n> <c/d>` e", text => text)).toBe(
      "> a `b <c/d>` e"
    );
  });

  it("masks nothing in a pathologically nested document", () => {
    const src = "- ".repeat(150) + "`x`";
    expect(mask(src)).toBe(src);
  });
});

// The shapes that broke the nine pages in hivecommons/docs#973.
describe("content shapes that used to break the page", () => {
  it.each([
    ["wrapped span, `<a/b>`", "The `[ci] <check> in\n<o/r>` row `<!-- x -->`."],
    ["wrapped span, `<a+b>`", "Adds `Co-authored-by: X\n<id+x@y.z>` lines."],
    ["nested backticks", "`Run <k>\nx `!runs <reason>` y\nz`."],
    ["wrapped span, `{a b}`", "Read `GET\n{a b}` now."],
    ["pipe in a cell, braces", table('| `{k: "a"|"b", f?}` | `{r, n}` |')],
    ["pipe in a cell, tag", table('| `{"t": "<sha|tag>"}` | x |')],
    ["pipe in a cell, comment", table("| `a|b <!-- c` | x |")],
    ["`<=` in prose", "Hives with <=4 publish."],
    ["`<` before a digit", "The <10s acknowledgement."],
    ["`<` at the end", "a <"],
    ["unquoted attribute", "an <a href=x> tag"],
  ])(
    "compiles: %s",
    async (_name, src) => {
      await expect(compile(prepare(src))).resolves.toBeTruthy();
    },
    COMPILE_TIMEOUT_MS
  );

  it("does not escape inside a wrapped code span", () => {
    expect(prepare("Row `[ci] <check> in\n<o/r> {n}` ends.")).toBe(
      "Row `[ci] <check> in <o/r> {n}` ends."
    );
  });

  it("escapes prose between two wrapped code spans", () => {
    expect(prepare("`a\nb` <c/d> {alert(1)} `e\nf`")).toBe(
      "`a b` &lt;c/d> \\{alert(1)\\} `e f`"
    );
  });

  it("leaves the forms of `<` that MDX accepts", () => {
    const src =
      'a < b, \\<c\\>, [d](<./e f.md>), <a id="g"></a><br /><p hidden>h</p>';
    expect(sanitizeHtmlForMdx(src)).toBe(src);
  });
});
