import { describe, it, expect } from "vitest";
import {
  sanitizeHtmlForMdx,
  removeCommentPatterns,
  stripUntilStable,
  preservedBareTagMentionRanges,
} from "../lib/sanitizeHtml";

/**
 * Unit tests for the sanitizeHtmlForMdx() function.
 *
 * This function is the primary XSS defense for user-supplied markdown
 * content rendered on the docs site. It MUST be tested for bypass vectors.
 *
 * Tests cover:
 * - Script tag removal (CodeQL #190: attribute-bearing close tags)
 * - Unclosed comment loop (CodeQL #188: incomplete multi-char sanitization)
 * - Style/meta/link/base/iframe removal
 * - Null byte and control character stripping
 * - CDATA/processing instruction/DOCTYPE removal
 * - Nested tag reconstruction bypass prevention (stripUntilStable)
 */

// ═══════════════════════════════════════════════════════════════════════
// Script tag removal (CodeQL #190: js/bad-tag-filter)
// ═══════════════════════════════════════════════════════════════════════

describe("sanitizeHtmlForMdx — script removal", () => {
  it("strips basic <script>...</script>", () => {
    const result = sanitizeHtmlForMdx(
      "<p>Hello</p><script>alert(1)</script><p>World</p>"
    );
    expect(result).toContain("<p>Hello</p>");
    expect(result).toContain("<p>World</p>");
    expect(result).not.toContain("script");
    expect(result).not.toContain("alert");
  });

  it("strips script with attributes", () => {
    const result = sanitizeHtmlForMdx(
      '<script type="text/javascript" src="evil.js"></script>'
    );
    expect(result).not.toContain("script");
    expect(result).not.toContain("evil");
  });

  it("strips </script > with trailing whitespace in close tag", () => {
    const result = sanitizeHtmlForMdx("<script>x</script >");
    expect(result).not.toContain("script");
  });

  it("strips </script/foo> attribute-bearing close tag (CodeQL #190 bypass)", () => {
    const result = sanitizeHtmlForMdx('<script>alert(1)</script foo="bar">');
    expect(result).not.toContain("script");
    expect(result).not.toContain("alert");
  });

  it("strips </script\\n> with newline in close tag", () => {
    const result = sanitizeHtmlForMdx("<script>x</script\n>");
    expect(result).not.toContain("script");
  });

  it("strips nested script reconstruction (stripUntilStable)", () => {
    const result = sanitizeHtmlForMdx(
      "<scr<script>y</script>ipt>alert(1)</script>"
    );
    expect(result).not.toContain("alert");
    expect(result).not.toContain("script");
  });

  it("strips deeply nested reconstruction", () => {
    const result = sanitizeHtmlForMdx(
      "<scr<scr<script></script>ipt></script>ipt>evil</script>"
    );
    expect(result).not.toContain("evil");
    expect(result).not.toContain("script");
  });

  it("strips multiple script tags", () => {
    const result = sanitizeHtmlForMdx(
      "<script>a()</script>text<script>b()</script>"
    );
    expect(result).toBe("text");
  });
});

// ═══════════════════════════════════════════════════════════════════════
// Comment removal (CodeQL #188: incomplete multi-character sanitization)
// ═══════════════════════════════════════════════════════════════════════

describe("sanitizeHtmlForMdx — comment removal (via removeCommentPatterns)", () => {
  it("removes a normal closed comment", () => {
    const result = removeCommentPatterns("before<!-- comment -->after");
    expect(result).toBe("beforeafter");
  });

  it("removes an unclosed comment (residual opener) via loop", () => {
    const result = removeCommentPatterns("safe<!-- this never closes");
    expect(result).toBe("safe");
  });

  it("removes nested comment reconstruction", () => {
    const result = removeCommentPatterns("start<!-<!--x-->end");
    expect(result).not.toContain("<!--");
  });

  it("removes multiple comments", () => {
    const result = removeCommentPatterns("a<!-- one -->b<!-- two -->c");
    expect(result).toBe("abc");
  });

  it("does not expand a placeholder-shaped sequence present in raw input", () => {
    const forged = removeCommentPatterns(
      "x \u0000MDX_CODE_0\u0000 y `code` <!-- c -->"
    );
    expect(forged).toBe("x MDX_CODE_0 y `code` ");

    const outOfRange = removeCommentPatterns("x \u0000MDX_CODE_5\u0000 y");
    expect(outOfRange).toBe("x MDX_CODE_5 y");
    expect(outOfRange).not.toContain("undefined");
  });

  it("removes multiline comments", () => {
    const result = removeCommentPatterns(
      "before<!--\nmultiline\ncomment\n-->after"
    );
    expect(result).toBe("beforeafter");
  });

  it("removes Jinja-style comments", () => {
    const result = removeCommentPatterns("text{# jinja comment #}more");
    expect(result).toBe("textmore");
  });
});

// ═══════════════════════════════════════════════════════════════════════
// Style tag removal
// ═══════════════════════════════════════════════════════════════════════

describe("sanitizeHtmlForMdx — style removal", () => {
  it("strips <style>...</style>", () => {
    const result = sanitizeHtmlForMdx(
      "<style>body{display:none}</style><p>text</p>"
    );
    expect(result).not.toContain("style");
    expect(result).toContain("<p>text</p>");
  });

  it("strips nested style reconstruction", () => {
    const result = sanitizeHtmlForMdx("<sty<style>x</style>le>.evil{}</style>");
    expect(result).not.toContain("style");
    expect(result).not.toContain(".evil");
  });
});

// ═══════════════════════════════════════════════════════════════════════
// Null bytes and control characters
// ═══════════════════════════════════════════════════════════════════════

describe("sanitizeHtmlForMdx — control character removal", () => {
  it("strips null bytes", () => {
    const result = sanitizeHtmlForMdx("he\x00llo");
    expect(result).toBe("hello");
  });

  it("strips control characters but preserves whitespace", () => {
    const result = sanitizeHtmlForMdx("line1\n\tline2\x01\x02");
    expect(result).toBe("line1\n\tline2");
  });

  it("strips DEL character (0x7F)", () => {
    const result = sanitizeHtmlForMdx("test\x7Fvalue");
    expect(result).toBe("testvalue");
  });
});

// ═══════════════════════════════════════════════════════════════════════
// CDATA, processing instructions, DOCTYPE
// ═══════════════════════════════════════════════════════════════════════

describe("sanitizeHtmlForMdx — structural HTML removal", () => {
  it("strips CDATA sections", () => {
    const result = sanitizeHtmlForMdx(
      "before<![CDATA[malicious content]]>after"
    );
    expect(result).toBe("beforeafter");
  });

  it("strips processing instructions", () => {
    const result = sanitizeHtmlForMdx('before<?xml version="1.0"?>after');
    expect(result).toBe("beforeafter");
  });

  it("strips DOCTYPE declarations", () => {
    const result = sanitizeHtmlForMdx("<!DOCTYPE html><p>content</p>");
    expect(result).toContain("<p>content</p>");
    expect(result).not.toContain("DOCTYPE");
  });
});

// ═══════════════════════════════════════════════════════════════════════
// Meta, link, base tag removal
// ═══════════════════════════════════════════════════════════════════════

describe("sanitizeHtmlForMdx — dangerous tag removal", () => {
  it("strips <meta> tags", () => {
    const result = sanitizeHtmlForMdx(
      '<meta http-equiv="refresh" content="0;url=evil.com"><p>safe</p>'
    );
    expect(result).not.toContain("meta");
    expect(result).toContain("<p>safe</p>");
  });

  it("strips <link> tags", () => {
    const result = sanitizeHtmlForMdx(
      '<link rel="stylesheet" href="evil.css"><p>safe</p>'
    );
    expect(result).not.toContain("link");
    expect(result).toContain("<p>safe</p>");
  });

  it("strips <base> tags", () => {
    const result = sanitizeHtmlForMdx(
      '<base href="https://evil.com/"><a href="/login">Click</a>'
    );
    expect(result).not.toContain("base");
    expect(result).toContain('<a href="/login">Click</a>');
  });

  it("strips <sub> tags (content preserved)", () => {
    const result = sanitizeHtmlForMdx("H<sub>2</sub>O");
    expect(result).toBe("H2O");
  });
});

// ═══════════════════════════════════════════════════════════════════════
// stripUntilStable helper
// ═══════════════════════════════════════════════════════════════════════

describe("stripUntilStable", () => {
  it("removes pattern in one pass when no nesting", () => {
    const result = stripUntilStable("hello world", /world/g);
    expect(result).toBe("hello ");
  });

  it("removes patterns that emerge after first removal", () => {
    // '<scr<script>ipt>' → pass 1 removes '<script>' → '<script>' → pass 2 removes it → ''
    const result = stripUntilStable("<scr<script>ipt>", /<script>/gi);
    expect(result).toBe("");
  });
});

// ═══════════════════════════════════════════════════════════════════════
// Edge cases
// ═══════════════════════════════════════════════════════════════════════

describe("sanitizeHtmlForMdx — edge cases", () => {
  it("handles empty input", () => {
    expect(sanitizeHtmlForMdx("")).toBe("");
  });

  it("passes through clean markdown-like content", () => {
    const clean =
      "# Hello\n\nThis is **bold** and *italic* text.\n\n- item 1\n- item 2";
    expect(sanitizeHtmlForMdx(clean)).toBe(clean);
  });

  it("handles mixed attack vectors in one payload", () => {
    const payload =
      '<script>a()</script><!-- hidden --><style>.x{}</style><meta charset="utf-8">safe';
    const result = sanitizeHtmlForMdx(payload);
    expect(result).not.toContain("script");
    expect(result).not.toContain("style");
    expect(result).not.toContain("meta");
    expect(result).toContain("safe");
  });

  it("preserves safe HTML tags", () => {
    const safe = "<p>paragraph</p><div>block</div><strong>bold</strong>";
    const result = sanitizeHtmlForMdx(safe);
    expect(result).toContain("<p>paragraph</p>");
    expect(result).toContain("<div>block</div>");
    expect(result).toContain("<strong>bold</strong>");
  });

  it("escapes shell-style placeholders in prose that MDX would parse as JSX, but not inside code", () => {
    const result = sanitizeHtmlForMdx(
      "Run `tool <prompt>` against <owner>/<repo>."
    );
    expect(result).toContain("`tool <prompt>`");
    expect(result).toContain("&lt;owner&gt;/&lt;repo&gt;");
  });

  it("escapes multi-word placeholders in prose that look like a JSX opening tag with an attribute", () => {
    // A bare `<branch tip>` (no attributes regex previously required an
    // immediate `>` after the tag name) reached the MDX compiler unescaped
    // and was parsed as an unclosed JSX element, failing compilation.
    const result = sanitizeHtmlForMdx(
      "Upgrade available \u2192 <branch tip> while running."
    );
    expect(result).toContain("&lt;branch tip&gt;");
  });

  it("preserves safe tags that carry real attributes", () => {
    const result = sanitizeHtmlForMdx('<a href="https://example.com">link</a>');
    expect(result).toBe('<a href="https://example.com">link</a>');
  });

  it("normalizes angle-bracket autolinks for MDX", () => {
    const result = sanitizeHtmlForMdx(
      "See <https://github.com/settings/copilot>."
    );
    expect(result).toBe(
      "See [https://github.com/settings/copilot](https://github.com/settings/copilot)."
    );
  });

  it("handles very long content without hanging (performance)", () => {
    const longContent = "<p>safe</p>".repeat(1000);
    const start = Date.now();
    const result = sanitizeHtmlForMdx(longContent);
    const elapsed = Date.now() - start;
    expect(result).toContain("<p>safe</p>");
    expect(elapsed).toBeLessThan(5000);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// Angle-bracket placeholders inside code are literal, not escaped
// ═══════════════════════════════════════════════════════════════════════

describe("sanitizeHtmlForMdx — code spans keep <placeholder> literal", () => {
  it("leaves <name> untouched inside a fenced code block", () => {
    const input =
      "1. Step:\n\n   ```bash\n   cd <repo>\n   spektacular spec status <name>\n   ```\n";
    const result = sanitizeHtmlForMdx(input);
    expect(result).toContain("cd <repo>");
    expect(result).toContain("status <name>");
    expect(result).not.toContain("&lt;repo&gt;");
  });

  it("leaves <name> untouched inside inline code", () => {
    const result = sanitizeHtmlForMdx(
      "Run `spektacular plan status <name>` first."
    );
    expect(result).toContain("`spektacular plan status <name>`");
  });

  it("still escapes unknown tags in prose outside code", () => {
    const result = sanitizeHtmlForMdx("Replace <repo> with your path.");
    expect(result).toContain("&lt;repo&gt;");
  });

  it("falls back to escaping on a table row whose code span contains a pipe", () => {
    // GFM only splits cells inside a table, so the row needs its header.
    const row =
      "| CLI | Notes |\n| --- | --- |\n" +
      '| `muse` | Muse (`curl -fsSL https://x/install.sh | bash`). Use `muse exec "<prompt>"`. |';
    const result = sanitizeHtmlForMdx(row);
    expect(result).toContain("&lt;prompt&gt;");
  });

  it("keeps <name> literal in a table row whose code spans have no pipe", () => {
    // GFM only splits cells inside a table, so the row needs its header.
    const result = sanitizeHtmlForMdx(
      "| verb | notes |\n| --- | --- |\n| verb | `spektacular spec status <name>` |"
    );
    expect(result).toContain("status <name>`");
  });

  it("still strips script tags that appear inside a fence-like span", () => {
    const result = sanitizeHtmlForMdx("```\n<script>alert(1)</script>\n```");
    expect(result).not.toContain("<script>");
  });
});

// ═══════════════════════════════════════════════════════════════════════
// Bare dangerous-tag mentions in inline code (hivecommons/docs#956)
// ═══════════════════════════════════════════════════════════════════════

describe("sanitizeHtmlForMdx — bare dangerous-tag mentions in inline code", () => {
  // Preserved mentions are restored as an inert entity-encoded <code>
  // element, never as the raw backtick span: later stages (escapeStrayBraces
  // re-pairs backticks after sanitization; the escaped-shape parse can pair
  // a shape the published text no longer has) could otherwise hand the raw
  // tag to the compiler outside any code span (hivecommons/docs#958 review).
  it("keeps a `<script>` mention as literal inline code", () => {
    const result = sanitizeHtmlForMdx(
      "Skins must ship no `<script>`, no `javascript:` URLs."
    );
    expect(result).toContain(
      "no <code>&lt;script&gt;</code>, no `javascript:` URLs."
    );
  });

  it("keeps `<style>` and `<iframe>` mentions", () => {
    const result = sanitizeHtmlForMdx(
      "The page allows no `<style>` block and no `<iframe>` embed."
    );
    expect(result).toContain("no <code>&lt;style&gt;</code> block");
    expect(result).toContain("no <code>&lt;iframe&gt;</code> embed");
  });

  it("keeps closing-tag mentions", () => {
    const result = sanitizeHtmlForMdx(
      "Remember to close with `</script>` in raw HTML."
    );
    expect(result).toContain("<code>&lt;/script&gt;</code>");
  });

  it("keeps the mention next to a real script tag that is still stripped", () => {
    const result = sanitizeHtmlForMdx(
      "no `<script>` allowed<script>alert(1)</script>"
    );
    expect(result).toContain("<code>&lt;script&gt;</code>");
    expect(result).not.toContain("alert");
    // No raw script tag may survive anywhere, not even the preserved mention.
    expect(result).not.toMatch(/<script[\s>]/i);
  });

  it("keeps the mention in a table row whose code spans have no pipe", () => {
    // GFM only splits cells inside a table, so the row needs its header.
    const result = sanitizeHtmlForMdx(
      "| rule | note |\n| --- | --- |\n| rule | no `<script>` |"
    );
    expect(result).toContain("no <code>&lt;script&gt;</code>");
  });

  it("still strips the mention on a table row whose spans contain a pipe", () => {
    // GFM only splits cells inside a table, so the row needs its header. The
    // pipe inside `x | y` shifts the cell boundaries GFM will use, so the
    // regex-detected `<script>` span is not trusted on this line.
    const result = sanitizeHtmlForMdx(
      "| rule | note |\n| --- | --- |\n| no `<script>` | `x | y` |"
    );
    expect(result).not.toContain("<script>");
  });

  it("still strips a longer span that names a script tag", () => {
    const result = sanitizeHtmlForMdx(
      "Never write `<script>alert(1)</script>` in a skin."
    );
    expect(result).not.toContain("<script>");
    expect(result).not.toContain("alert");
  });

  it("still strips a mention with attributes", () => {
    const result = sanitizeHtmlForMdx('See `<script src="a.js">` in the docs.');
    expect(result).not.toContain("script");
  });

  it("still strips a bare tag in prose outside code", () => {
    const result = sanitizeHtmlForMdx("No <script> tags in prose.");
    expect(result).not.toContain("<script>");
  });

  it("still strips a bare-tag mention inside a fenced block", () => {
    const result = sanitizeHtmlForMdx("```\n`<script>`\n```");
    expect(result).not.toContain("<script>");
  });

  it("still strips a bare-tag mention inside a fence-like span", () => {
    const result = sanitizeHtmlForMdx("`` `\n<script>\n` ``");
    expect(result).not.toMatch(/<script[\s>]/);
  });

  // Backtick pairing the per-line regex cannot see (hivecommons/docs#958
  // review): an escaped backtick, a multi-backtick run or a span opened on a
  // previous line makes the markdown parser treat a backtick-delimited tag
  // as raw markup, so the mask must not preserve it.
  it("still strips a tag preceded by an escaped backtick (script)", () => {
    const result = sanitizeHtmlForMdx("\\`<script>` alert(1) \\`</script>`");
    expect(result).not.toMatch(/<script[\s>]/i);
    expect(result).not.toContain("alert");
  });

  it("still strips a tag preceded by an escaped backtick (style)", () => {
    const result = sanitizeHtmlForMdx(
      "\\`<style>` body{display:none} \\`</style>`"
    );
    expect(result).not.toMatch(/<style[\s>]/i);
    expect(result).not.toContain("display:none");
  });

  it("still strips a mention whose backtick pairs with the previous line", () => {
    // The first backtick opens a span that swallows the newline, so the
    // parser reads `<script>` as raw text, not as a code span.
    const result = sanitizeHtmlForMdx("Use the ` key or\n`<script>` to run");
    expect(result).not.toContain("<script>");
  });

  // A mention the markdown parser genuinely pairs as inline code is kept
  // even when the block also contains backticks a line-based regex would
  // miscount: the mask decision comes from a parse with the site's own
  // MDX + GFM syntax, not from a per-line regex (hivecommons/docs#958
  // review), and the parser ignores escaped backticks and pairs multi-
  // backtick runs among themselves.
  it("keeps a mention in a paragraph that also has an escaped backtick", () => {
    const result = sanitizeHtmlForMdx("no `<script>` and an escaped \\` tick");
    expect(result).toContain("<code>&lt;script&gt;</code>");
  });

  it("keeps a mention in a paragraph that also has a double backtick", () => {
    const result = sanitizeHtmlForMdx("no `<script>` and a `` double `` tick");
    expect(result).toContain("<code>&lt;script&gt;</code>");
  });

  it("still strips a mention wrapped in double backticks", () => {
    // `` `<script>` `` is a code span whose content is " `<script>` " — not
    // the exact single-backtick mention form, so it is not preserved.
    const result = sanitizeHtmlForMdx("no `` `<script>` `` here");
    expect(result).not.toContain("<script>");
  });

  it("keeps a mention in a simply-paired paragraph spanning lines", () => {
    const result = sanitizeHtmlForMdx(
      "Skins must ship no `<script>`,\nno `javascript:` URLs."
    );
    expect(result).toContain("no <code>&lt;script&gt;</code>,");
    expect(result).toContain("no `javascript:` URLs.");
  });

  it("keeps a mention in a block whose prose has unclosed JSX-like tags", () => {
    // The MDX parse of this block fails (unclosed <github-login>/<slug>),
    // so the mention scan retries the block's escaped shape — the tags the
    // angle-escaping pass escapes are neutralized with a same-length
    // substitution, and the site syntax then sees the backtick pairing the
    // published block will have. Real shape of the skins-agents list
    // (hivecommons/docs#956).
    const result = sanitizeHtmlForMdx(
      "1. Set `metadata.id` to `<github-login>/<slug>`\n2. Never include scripts — no `<script>`, no `javascript:` URLs"
    );
    expect(result).toContain("`<github-login>/<slug>`");
    expect(result).toContain("no <code>&lt;script&gt;</code>");
  });

  // Backtick pairing a per-line regex cannot see (hivecommons/docs#958
  // review, second round): the parser ignores backticks inside link
  // destinations, image titles and {...} expressions, so a regex that counts
  // every backtick pairs the wrong spans and would mask a real tag.
  it("still strips a tag shielded by a backtick in a link destination", () => {
    const result = sanitizeHtmlForMdx(
      "[l](/a`) `x`<script>`y` alert(1) `z`</script>`w` [l](/a`)"
    );
    expect(result).not.toMatch(/<script[\s>]/i);
    expect(result).not.toContain("alert");
  });

  it("still strips a tag shielded by a backtick in an image title", () => {
    const result = sanitizeHtmlForMdx('![l](/a "b`") `x`<iframe>`y` [l](/a`)');
    expect(result).not.toMatch(/<iframe[\s>]/i);
  });

  it("still strips a tag shielded by a backtick inside an MDX expression", () => {
    // The parser consumes the backtick inside {...} as JavaScript, so the
    // remaining backticks pair differently from any left-to-right count.
    const result = sanitizeHtmlForMdx("{ '`' } w` x `<script>` y `</script>`");
    expect(result).not.toMatch(/<script[\s>]/i);
  });

  // The mention scan's retry for blocks the site syntax cannot parse used
  // to be a plain-GFM parse (hivecommons/docs#958 review, third round):
  // GFM ignores {...} expressions and JSX attributes, so it paired
  // backticks the published block — which keeps those constructs after the
  // angle-escaping pass escapes only the unclosed tag — does not, and the
  // mention it masked reached the page as a live element. The retry now
  // re-parses the block's escaped shape with the site syntax, where those
  // constructs still consume backticks.
  it("still strips a mention shielded by an expression after an unclosed tag", () => {
    const result = sanitizeHtmlForMdx(
      "<foo> { '`' } w` x `<script>` y `</script>`"
    );
    expect(result).not.toMatch(/<script[\s>]/i);
  });

  it("still strips an iframe mention shielded by an expression after an unclosed tag", () => {
    const result = sanitizeHtmlForMdx(
      "<foo> { '`' } w` x `<iframe>` y `</iframe>`"
    );
    expect(result).not.toMatch(/<iframe[\s>]/i);
  });

  it("still strips a mention shielded by a JSX attribute after an unclosed tag", () => {
    // <a.b t="`"/> is not a tag the escaping pass recognizes, so the
    // escaped shape keeps it and stays unparseable: nothing is masked.
    const result = sanitizeHtmlForMdx(
      '<foo> <a.b t="`"/> w` x `<script>` y `</script>`'
    );
    expect(result).not.toMatch(/<script[\s>]/i);
  });

  it("still strips a bare-tag mention in a fence containing blank lines", () => {
    // A fence with blank lines inside must not be parsed as loose
    // paragraphs: its contents stay subject to the strips.
    const result = sanitizeHtmlForMdx("```\nfoo\n\n`<script>`\n\n```");
    expect(result).not.toContain("<script>");
  });

  it("keeps a mention in a document whose other blocks have no backticks or tags", () => {
    // Blocks without a backtick or without a dangerous-tag substring skip
    // the parse entirely; only the block that can hold a mention is scanned.
    const result = sanitizeHtmlForMdx(
      "A plain introductory paragraph.\n\nUse `code spans` freely.\n\nBut never `<script>` tags."
    );
    expect(result).toContain("never <code>&lt;script&gt;</code> tags");
  });

  it("keeps a mention in a table whose header rows have no code spans", () => {
    // Rows without any backtick still flow through the line-based
    // code-protection gates; the mention row is scanned and preserved.
    const result = sanitizeHtmlForMdx(
      "| col | val |\n| --- | --- |\n| rule | no `<script>` |"
    );
    expect(result).toContain("| col | val |");
    expect(result).toContain("no <code>&lt;script&gt;</code>");
  });

  it("still strips a mention in a pathologically nested block without hanging or crashing", () => {
    // Thousands of list markers on one line are quadratic in the markdown
    // parser and overflow its recursion: the block is a nesting hazard, so
    // the scan skips it and the mention keeps main's strip behaviour.
    const input = "- ".repeat(5000) + "no `<script>`";
    let result = "";
    expect(() => {
      result = sanitizeHtmlForMdx(input);
    }).not.toThrow();
    expect(result).not.toContain("<script>");
  });

  it("still strips a mention in a block with pathological indentation", () => {
    // A nesting hazard can also come from indent-growing multiline lists:
    // any line indented a hundred columns or more skips the parse, so the
    // mention in that block keeps main's strip behaviour.
    const input =
      "- shallow\n" + " ".repeat(120) + "- very deep, no `<script>` here";
    let result = "";
    expect(() => {
      result = sanitizeHtmlForMdx(input);
    }).not.toThrow();
    expect(result).not.toContain("<script>");
  });

  it("treats a forged tag-span placeholder as literal text", () => {
    // NUL is dropped before the mention placeholders are inserted, so a
    // pre-existing \u0000MDX_TAG_SPAN_n\u0000 in the content is literal
    // text by restore time and cannot inject a stored span.
    const result = sanitizeHtmlForMdx(
      "x \u0000MDX_TAG_SPAN_0\u0000 y no `<script>`"
    );
    expect(result).toContain("no <code>&lt;script&gt;</code>");
    expect(result).toContain("MDX_TAG_SPAN_0");
  });

  // hivecommons/docs#958 review, fourth round: the mask's parse and the
  // compiler can disagree about backtick pairing even when the parse is
  // right, because later stages re-pair — escapeStrayBraces re-masks code
  // spans after sanitization through the same parser-based maskCodeNodes,
  // and the escaped-shape retry pairs a link destination the published
  // text no longer has. Both shapes below reached the compiler as a live
  // <script> element when the mask restored the raw backtick form; the
  // restore is now an entity-encoded <code> element, so no pairing can
  // publish a tag.
  it("keeps the mention inert when the escaped shape pairs a destination backtick", () => {
    const result = sanitizeHtmlForMdx(
      "[x](/u`)\n[a]<b>`)\n`<script>` alert(1) `</script>`"
    );
    expect(result).toContain("<code>&lt;script&gt;</code>");
    expect(result).not.toMatch(/<\/?(?:script|style|iframe)[\s>]/i);
  });

  it("keeps the mention inert when escapeStrayBraces frees an expression backtick", () => {
    const result = sanitizeHtmlForMdx(
      "x { /* ` */ 1 }\n`<script>` y `</script>`"
    );
    expect(result).toContain("<code>&lt;script&gt;</code>");
    expect(result).not.toMatch(/<\/?(?:script|style|iframe)[\s>]/i);
  });
});

describe("preservedBareTagMentionRanges", () => {
  it("reports the ranges of parser-confirmed mentions", () => {
    const doc = "no `<script>`, no `javascript:` URLs";
    const ranges = preservedBareTagMentionRanges(doc);
    expect(ranges).toHaveLength(1);
    const [start, end] = ranges[0];
    expect(doc.slice(start, end)).toBe("`<script>`");
  });

  it("evicts the range cache once it exceeds its cap", () => {
    // The scan is memoized per input text; past the cap the cache resets
    // and the next scan repopulates it, with identical results.
    for (let i = 0; i < 130; i++) {
      preservedBareTagMentionRanges(`variant ${i}: no \`<script>\``);
    }
    const ranges = preservedBareTagMentionRanges("still no `<script>`");
    expect(ranges).toHaveLength(1);
    const [start, end] = ranges[0];
    expect("still no `<script>`".slice(start, end)).toBe("`<script>`");
  });
});

describe("URL scheme neutralization in href/src attributes", () => {
  it("rewrites javascript: hrefs to an inert fragment", () => {
    const result = sanitizeHtmlForMdx(
      '<a href="javascript:alert(document.cookie)">click me</a>'
    );
    expect(result).toBe('<a href="#">click me</a>');
  });

  it("is case-insensitive on the scheme", () => {
    const result = sanitizeHtmlForMdx('<a href="JaVaScRiPt:alert(1)">x</a>');
    expect(result).toBe('<a href="#">x</a>');
  });

  it("rewrites data: and vbscript: URLs", () => {
    expect(sanitizeHtmlForMdx('<a href="vbscript:msgbox(1)">x</a>')).toBe(
      '<a href="#">x</a>'
    );
    expect(
      sanitizeHtmlForMdx('<a href="data:text/html;base64,PHNjcmlwdD4=">x</a>')
    ).toBe('<a href="#">x</a>');
  });

  it("catches whitespace- and control-character-obfuscated schemes", () => {
    expect(sanitizeHtmlForMdx('<a href="java\tscript:alert(1)">x</a>')).toBe(
      '<a href="#">x</a>'
    );
    expect(sanitizeHtmlForMdx('<a href=" javascript:alert(1)">x</a>')).toBe(
      '<a href="#">x</a>'
    );
    expect(
      sanitizeHtmlForMdx('<a href="jav&#x0A;ascript:alert(1)">x</a>')
    ).toBe('<a href="#">x</a>');
  });

  it("catches character-reference-encoded schemes", () => {
    expect(sanitizeHtmlForMdx('<a href="&#106;avascript:alert(1)">x</a>')).toBe(
      '<a href="#">x</a>'
    );
    expect(sanitizeHtmlForMdx('<a href="&#x6A;avascript:alert(1)">x</a>')).toBe(
      '<a href="#">x</a>'
    );
    expect(
      sanitizeHtmlForMdx('<a href="javascript&colon;alert(1)">x</a>')
    ).toBe('<a href="#">x</a>');
  });

  it("neutralizes disallowed schemes flowing into contributor cards", () => {
    const table =
      '<table><tr><td><a href="javascript:alert(1)"><img src="https://avatars.githubusercontent.com/u/1"/><br/><sub><b>Mallory</b></sub></a></td></tr></table>';
    const result = sanitizeHtmlForMdx(table);
    expect(result).not.toContain("javascript:");
    expect(result).toContain('href="#"');
  });

  it("keeps http, https, mailto, relative, fragment and scheme-relative URLs", () => {
    expect(
      sanitizeHtmlForMdx('<a href="https://example.com/a?b=c#d">x</a>')
    ).toContain('href="https://example.com/a?b=c#d"');
    expect(sanitizeHtmlForMdx('<a href="http://example.com">x</a>')).toContain(
      'href="http://example.com"'
    );
    expect(
      sanitizeHtmlForMdx('<a href="mailto:team@example.com">x</a>')
    ).toContain('href="mailto:team@example.com"');
    expect(sanitizeHtmlForMdx('<a href="/docs/hive/overview">x</a>')).toContain(
      'href="/docs/hive/overview"'
    );
    expect(sanitizeHtmlForMdx('<a href="../sibling.md">x</a>')).toContain(
      'href="../sibling.md"'
    );
    expect(sanitizeHtmlForMdx('<a href="#section">x</a>')).toContain(
      'href="#section"'
    );
    expect(sanitizeHtmlForMdx('<a href="//example.com/x">x</a>')).toContain(
      'href="//example.com/x"'
    );
  });

  it("leaves img src URLs with allowed schemes untouched", () => {
    const result = sanitizeHtmlForMdx(
      '<img src="https://raw.githubusercontent.com/o/r/main/a.png" alt="a" />'
    );
    expect(result).toContain(
      'src="https://raw.githubusercontent.com/o/r/main/a.png"'
    );
  });

  it("does not rewrite URLs inside code fences or inline code", () => {
    const fenced = sanitizeHtmlForMdx(
      '```\n<a href="ftp://example.com">x</a>\n```'
    );
    expect(fenced).toContain("ftp://example.com");
    const inline = sanitizeHtmlForMdx('use `<a href="file:///etc">x</a>` here');
    expect(inline).toContain("file:///etc");
  });

  it("treats out-of-range character references as hostile", () => {
    const result = sanitizeHtmlForMdx(
      '<a href="&#x110000;javascript:alert(1)">x</a>'
    );
    expect(result).toContain('href="#"');
  });
});

describe("sanitizeHtmlForMdx prose words starting with 'on'", () => {
  it("keeps once/only/onto in prose", () => {
    const input = "Run this once, only when online. Move onto the next step.";
    expect(sanitizeHtmlForMdx(input)).toBe(input);
  });

  it("still strips real on* handler attributes", () => {
    const result = sanitizeHtmlForMdx('<img src="a.png" onerror="alert(1)">');
    expect(result).not.toContain("onerror");
  });
});

describe("sanitizeHtmlForMdx — truncated on* handler attributes", () => {
  // Found by the fuzz harness (.github/fuzzing/fuzz-mdx-sanitizer.ts): a
  // handler whose quoted value never closes used to survive stripping
  // because the removal pattern required a well-formed attribute value.
  it("strips a handler with an unclosed double-quoted value", () => {
    const result = sanitizeHtmlForMdx('<div onmouseover="evil(iv>');
    expect(result).not.toMatch(/\son\w+\s*=/i);
    expect(result).not.toContain("evil");
  });

  it("strips a handler with an unclosed single-quoted value", () => {
    const result = sanitizeHtmlForMdx("<div onclick='evil(>");
    expect(result).not.toMatch(/\son\w+\s*=/i);
    expect(result).not.toContain("evil");
  });

  it("strips a handler whose value was truncated to nothing", () => {
    const result = sanitizeHtmlForMdx("<p>text</p> onmouseover=");
    expect(result).not.toMatch(/\son\w+\s*=/i);
  });

  it("still strips closed handler values alongside truncated ones", () => {
    const result = sanitizeHtmlForMdx(
      '<img src="x.png" onerror="alert(1)" alt="ok" />"x" onerror='
    );
    expect(result).not.toMatch(/\son\w+\s*=/i);
    expect(result).toContain('alt="ok"');
  });
});
