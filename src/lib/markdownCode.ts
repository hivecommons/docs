/**
 * Locates code in markdown the way the docs compiler does.
 *
 * Which backticks pair as a code span cannot be decided line by line: a span
 * may wrap over a newline, and GFM ends a table cell at an unescaped `|` even
 * inside backticks. An escaping pass that guesses wrong inverts code and prose
 * for the rest of the paragraph, so a `<` or `{` it left alone as "code"
 * reaches the MDX compiler as syntax and the page fails to compile
 * (hivecommons/docs#973).
 */

import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { gfm } from "micromark-extension-gfm";

export const MARKDOWN_FENCE = /`{3,}[\s\S]*?`{3,}|~{3,}[\s\S]*?~{3,}/g;

// MARKDOWN_FENCE also matches a mid-line backtick run, which the grammar
// reads as a code-span delimiter, not a fence. The nesting guard below must
// not use it as-is: a mid-line ``` … ``` pair would hide the list markers
// between them from the check, and the parse would then overflow on the
// nested list those markers build (hivecommons/docs#975 review). This
// pattern only matches runs that start a line, as a fence must.
const LINE_START_FENCE =
  /(?:^|\n)[ \t]{0,3}(?:`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^|\n)[ \t]{0,3}(?:`{3,}|~{3,})[^\n]*/g;

// Deeply nested lists and blockquotes are quadratic in the markdown parser
// (a 5000-marker block costs tens of seconds) and eventually overflow its
// recursion, while a legitimate block never nests anywhere near this deep:
// callers skip the parse for such blocks.
const MARKER_OR_QUOTE = /(?:[-*+]|\d{1,9}[.)])[ \t]|>(?=[ \t>]|$)/g;
const MAX_MARKER_RUN_PER_LINE = 100;
const MAX_LEADING_INDENT = 100;

export function blockIsNestingHazard(block: string): boolean {
  return block
    .split("\n")
    .some(
      line =>
        (line.length >= MAX_LEADING_INDENT &&
          line.slice(0, MAX_LEADING_INDENT).trim() === "") ||
        (line.match(MARKER_OR_QUOTE) ?? []).length >= MAX_MARKER_RUN_PER_LINE
    );
}

// GFM plus the constructs MDX turns off (micromark-extension-mdx-md). The MDX
// additions, `{...}` and JSX, are left out on purpose: they are what makes an
// unescaped document throw, and once the callers have escaped every stray `<`
// and `{` the compiler no longer sees them either.
const MDX_MARKDOWN = {
  extensions: [
    gfm(),
    {
      disable: { null: ["autolink", "codeIndented", "htmlFlow", "htmlText"] },
    },
  ],
  mdastExtensions: [gfmFromMarkdown()],
};

// A line break inside a code span, with the blockquote markers and indentation
// of the line after it. Neither is part of the code: the break renders as a
// space.
const CODE_SPAN_BREAK = /\r?\n[ \t>]*/g;

interface PositionedNode {
  type: string;
  position: { start: { offset: number }; end: { offset: number } };
  children?: PositionedNode[];
}

/**
 * Replace every fenced block and code span in `doc` with `put(source)`.
 *
 * A code span that wraps is put on one line first, which renders the same.
 * MDX tries each line of a paragraph as block-level JSX or an expression
 * before it looks for code spans, so a continuation line that starts with
 * `<owner/repo>` or `{` is a syntax error even though it is inside backticks.
 *
 * A document that is a nesting hazard is returned unmasked. Callers then
 * escape its code too, which can show an entity in a code span but never
 * leaves a stray `<` or `{` for the compiler. A document whose parse itself
 * overflows is returned unmasked for the same reason: the caller's escape
 * pass may show an entity, but the page renders instead of erroring.
 */
export function maskCodeNodes(
  doc: string,
  put: (text: string) => string
): string {
  // Indentation inside a fence (ASCII diagrams) is not nesting.
  if (blockIsNestingHazard(doc.replace(LINE_START_FENCE, ""))) return doc;

  let parsed: PositionedNode;
  try {
    parsed = fromMarkdown(doc, MDX_MARKDOWN) as unknown as PositionedNode;
  } catch {
    // The guard's heuristics cannot foresee every shape the grammar parses
    // recursively (a fence it does not recognize hiding the markers, say);
    // an overflowing parse must degrade to the unmasked fallback, not throw
    // out of the sanitize pass the page calls outside its try/catch.
    return doc;
  }
  const nodes: PositionedNode[] = [];
  const stack = [parsed];
  while (stack.length > 0) {
    const node = stack.pop() as PositionedNode;
    if (node.type === "code" || node.type === "inlineCode") {
      nodes.push(node);
    }
    stack.push(...(node.children ?? []));
  }
  nodes.sort((a, b) => a.position.start.offset - b.position.start.offset);

  let masked = "";
  let at = 0;
  for (const { type, position } of nodes) {
    const source = doc.slice(position.start.offset, position.end.offset);
    masked +=
      doc.slice(at, position.start.offset) +
      put(type === "code" ? source : source.replace(CODE_SPAN_BREAK, " "));
    at = position.end.offset;
  }
  return masked + doc.slice(at);
}
