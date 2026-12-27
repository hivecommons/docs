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

  it("masks nothing when a mid-line triple-backtick pair hides the nesting", () => {
    // The guard must only recognize fences that start a line: this pair is
    // a code-span delimiter to the grammar, and the markers between the two
    // build a list deep enough to overflow the parser's recursion
    // (hivecommons/docs#975 review).
    const src = "a ``` b\n" + "- ".repeat(5000) + "x\nc ``` <d>";
    expect(mask(src)).toBe(src);
  });

  it(
    "masks nothing when the parse overflows past the nesting guard",
    () => {
      // A backtick in the info string means the first line opens no fence, but
      // the guard still strips the block as one and never sees the quotes.
      const src = "``` a`b\n" + "> ".repeat(20_000) + "x\n```\n\n`y`";
      expect(mask(src)).toBe(src);
    },
    COMPILE_TIMEOUT_MS
  );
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

// The code mask parses with a plain-markdown grammar, so a backtick inside a
// JSX attribute value can open a "code span" the compiler does not see: MDX
// reads it as attribute text, and everything up to the next backtick —
// including a <form> — stays live prose that the angle-escaping pass has
// already protected as code. remarkStripMdxJs enforces the tag allowlist on
// the compiler's own tree, so the tag renders as text either way
// (hivecommons/docs#975 review).
describe("a code mask that mis-pairs cannot smuggle a live element", () => {
  it.each([
    [
      "wrapped form and input",
      '<span title=">`">a</span>\n<form action="https://evil.example/x"><input name="password" /></form>\n<span title=">`">b</span>',
      "<form",
    ],
    [
      "wrapped form, leading `<`",
      '<a title="<`">x</a>\n<form action="https://evil.example"><input name="password" type="password" /><button>Sign in</button></form>\n<a title="<`">z</a>',
      "<form",
    ],
    [
      "wrapped object",
      '<span title=">`">a</span>\n<object data="https://evil.example/x">y</object>\n<span title=">`">b</span>',
      "<object",
    ],
    [
      "same-line form",
      'text <form action="https://evil.example/x"><input name="p" /></form> more',
      "&lt;form",
    ],
  ])(
    "%s renders as text, not a live element",
    async (_name, src, visible) => {
      const compiled = await compile(prepare(src));
      // A live element compiles to _jsx("form", …) / _components.form(…).
      expect(
        compiled.match(
          /_jsx[s]?\(\s*(?:_components\.)?["']?(form|object|input|button)\b/gi
        )
      ).toBe(null);
      // The tag is still visible, as text like on main.
      expect(compiled).toContain(visible);
    },
    COMPILE_TIMEOUT_MS
  );

  it("survives a nesting hazard hidden behind a mid-line triple-backtick pair", () => {
    const src = "a ``` b\n" + "- ".repeat(5000) + "x\nc ``` <d>";
    expect(() => sanitizeHtmlForMdx(src)).not.toThrow();
  });
});
