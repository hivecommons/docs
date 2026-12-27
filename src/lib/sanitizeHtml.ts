/**
 * HTML sanitization utilities for MDX content.
 *
 * This module is the primary XSS defense for user-supplied markdown content
 * rendered on the docs site. It MUST remain free of JSX/React imports so that
 * it can be unit-tested directly with Vitest without needing a JSX transform.
 */

import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { gfm } from "micromark-extension-gfm";
import { mdxFromMarkdown } from "mdast-util-mdx";
import { mdxjs } from "micromark-extension-mdxjs";

import { MDX_SAFE_TEXT_TAGS } from "./mdxSafeTags";
import {
  MARKDOWN_FENCE,
  blockIsNestingHazard,
  maskCodeNodes,
} from "./markdownCode";
import { withNulPlaceholders } from "./nulPlaceholder";

// Apply a regex removal repeatedly until the output is stable.
// Prevents bypass of multi-character patterns via nested/interleaved input
// (e.g. <scr<script>ipt> → after one pass → <script>; loop catches the remainder).
export function stripUntilStable(content: string, pattern: RegExp): string {
  let prev = "";
  while (content !== prev) {
    prev = content;
    content = content.replace(pattern, "");
  }
  return content;
}

export function removeCommentPatterns(content: string): string {
  return withCodeProtected(content, stripCommentsOutsideCode);
}

function stripCommentsOutsideCode(masked: string): string {
  let cleaned = masked;

  // Remove all HTML comments — loop until stable to prevent partial-comment bypass
  let prev = "";
  while (cleaned !== prev) {
    prev = cleaned;
    cleaned = cleaned.replace(/<!--[\s\S]*?-->/g, "");
  }
  // Remove any residual comment openers that were not closed (loop until stable)
  prev = "";
  while (cleaned !== prev) {
    prev = cleaned;
    cleaned = cleaned.replace(/<!--[\s\S]*/g, "");
  }

  // Remove Jinja-style comments
  cleaned = cleaned.replace(/\{#[\s\S]*?#\}/g, "");

  // Remove JSX-style comments that aren't valid
  cleaned = cleaned.replace(/\{\/[^}]*\/\}/g, "");

  return cleaned;
}

// Escape HTML special characters so that extracted attribute values cannot
// re-introduce HTML tags or break out of attribute context.
function escapeAngle(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Fenced code blocks and inline code spans are literal in MDX, so `<name>`
// placeholders inside them must survive untouched; escaping them renders as
// a visible `&lt;name&gt;` in the published page.
const MARKDOWN_INLINE_CODE = /`[^`\n]*`/g;
const TABLE_ROW = /^\s*\|/;

// GFM splits table cells on `|` even inside backticks, so on such a row the
// code-span boundaries the regex sees are not the ones the parser will use.
// Leave those rows to the escaping pass rather than protect the wrong span.
/**
 * Run `fn` on `content` with fenced blocks and reliable inline code spans
 * swapped for NUL-delimited placeholders (withNulPlaceholders), then
 * restore them byte-for-byte.
 */
export function withCodeProtected(
  content: string,
  fn: (masked: string) => string
): string {
  return withNulPlaceholders(
    content,
    "MDX_CODE",
    (put, clean) =>
      clean
        .replace(MARKDOWN_FENCE, put)
        .split("\n")
        .map(line =>
          inlineCodeIsReliable(line)
            ? line.replace(MARKDOWN_INLINE_CODE, put)
            : line
        )
        .join("\n"),
    fn
  );
}

function inlineCodeIsReliable(line: string): boolean {
  if (!TABLE_ROW.test(line)) return true;
  return !(line.match(MARKDOWN_INLINE_CODE) ?? []).some(span =>
    span.includes("|")
  );
}

// Inline code spans that consist of exactly one bare, attribute-less
// dangerous tag — `` `<script>` ``, `` `</style>` ``, `` `<iframe>` `` — are
// documentation mentions of the tag, not markup: they render as text on the
// published page. Mask exactly that form — and only where the markdown
// parser actually pairs the backticks as inline code — around the strip
// passes, so those mentions stop being deleted; they are restored as an
// inert entity-encoded `<code>` element (see inertBareTagMention), so no
// later backtick re-pairing can publish them as a live element. Everything
// else keeps the strip behaviour: longer spans, attribute-bearing tags,
// fenced blocks and table rows whose cells shift the span boundaries are
// still stripped (hivecommons/docs#956, #958).
// The regex is anchored (and has no `g` flag) because it is tested against a
// whole inlineCode node's value, never searched inside a line.
const BARE_DANGEROUS_TAG_VALUE = /^<\/?(?:script|style|iframe)>$/i;
// The same three tag names as BARE_DANGEROUS_TAG_VALUE, tested against a
// single captured tag name.
const DANGEROUS_TAG_NAME = /^(?:script|style|iframe)$/i;

// The tag shape the angle-escaping pass recognizes: `<` or `</`, a tag
// name, an optional attribute-like run, and a closing `>`. The tag-name
// group is followed by an optional `\s[^<>]*` run so that placeholders with
// embedded spaces or attribute-like text (e.g. the prose `<branch tip>`)
// are recognized too — not just bare `<word>` forms. Without this, such a
// placeholder reaches the MDX/JSX parser unescaped, which reads it as an
// opening JSX element with a shorthand boolean attribute and fails to
// compile when no matching closing tag follows. Shared with the mention
// scan's escaped-shape retry so the two can never disagree about which
// tags the escaping pass would neutralize.
const MDX_AMBIGUOUS_TAG = /<\/?([A-Za-z][A-Za-z0-9_-]*)(?:\s[^<>]*)?>/g;

interface MdastNodeLike {
  type: string;
  value?: string;
  position?: { start?: { offset?: number }; end?: { offset?: number } };
  children?: MdastNodeLike[];
}

// Parse `block` with the same syntax the site compiles it with —
// @mdx-js/mdx is remark-parse plus remark-mdx, and the site layers
// remark-gfm on top — so "which backticks pair as inline code" is decided
// exactly the way the published page decides it. No character-class regex
// can substitute for that parse: the parser ignores backticks inside link
// destinations and image titles, restarts pairing at every GFM table cell,
// and MDX additionally consumes them inside `{...}` expressions and JSX
// attribute values (hivecommons/docs#958 review).
// A block this syntax cannot parse — an unclosed JSX tag in prose, an
// invalid expression — is retried once on its "escaped shape": the tags the
// angle-escaping pass at the end of sanitizeHtmlForMdx escapes get their
// `<` swapped for `(`, a same-length substitution so offsets hold. The
// escaped shape parses with the site syntax too, so expressions and JSX
// attributes still consume backticks there exactly as they will at publish
// time; a plain-GFM retry would ignore them and could mask a mention the
// page renders as a live <script>/<iframe> element (hivecommons/docs#958
// review). A block that fails both parses masks nothing and keeps the
// strip-everything behaviour.
// The extension instances are built once and reused across parses — the same
// way a unified processor reuses them across documents — because
// constructing the MDX syntax extensions (acorn included) is far more
// expensive than the parse itself.
const SITE_FLAVOR = {
  extensions: [mdxjs(), gfm()],
  mdastExtensions: [mdxFromMarkdown(), gfmFromMarkdown()],
};

// The escaped shape a block takes after the angle-escaping pass has run:
// exactly the tags that pass would escape (everything not in
// MDX_SAFE_TEXT_TAGS and not a dangerous tag) have their `<` swapped for
// `(`. Same length as the input, so offsets into the shape are offsets
// into the block. Dangerous tags keep their `<` so the bare-tag mention
// form is still recognizable inside code spans; MDX-safe tags keep theirs
// because the pass leaves them as real elements, so the compiler sees the
// same shape the parse does.
function escapedShapeForParse(block: string): string {
  return block.replace(MDX_AMBIGUOUS_TAG, (match, tagName: string) =>
    MDX_SAFE_TEXT_TAGS.has(tagName.toLowerCase()) ||
    DANGEROUS_TAG_NAME.test(tagName)
      ? match
      : `(${match.slice(1)}`
  );
}

function parseForMentionScan(block: string): MdastNodeLike | null {
  try {
    return fromMarkdown(block, SITE_FLAVOR) as unknown as MdastNodeLike;
  } catch {
    // Unclosed JSX or an invalid expression: retry on the escaped shape.
  }
  try {
    return fromMarkdown(
      escapedShapeForParse(block),
      SITE_FLAVOR
    ) as unknown as MdastNodeLike;
  } catch {
    // Unparseable either way: mask nothing (strip-everything).
    return null;
  }
}

// Walk the tree with an explicit stack: a deeply nested block can produce a
// tree thousands of levels deep, and a recursive walk would overflow the
// call stack where the parser itself did not.
function collectBareTagMentionRanges(
  tree: MdastNodeLike,
  block: string,
  blockOffset: number,
  ranges: Array<[number, number]>
): void {
  const stack: MdastNodeLike[] = [tree];
  while (stack.length > 0) {
    const node = stack.pop() as MdastNodeLike;
    if (node.type === "inlineCode") {
      const start = node.position?.start?.offset;
      const end = node.position?.end?.offset;
      if (start === undefined || end === undefined) continue;
      if (!BARE_DANGEROUS_TAG_VALUE.test(node.value ?? "")) continue;
      // GFM splits table cells on `|` even inside backticks, so on such a
      // row the span boundaries any line-based scan sees are not the ones
      // the published table will use: keep those rows stripped (#956
      // scopes preservation to reliable lines).
      const lineStart = block.lastIndexOf("\n", start - 1) + 1;
      const lineEnd = block.indexOf("\n", end);
      if (
        !inlineCodeIsReliable(
          block.slice(lineStart, lineEnd === -1 ? block.length : lineEnd)
        )
      )
        continue;
      ranges.push([blockOffset + start, blockOffset + end]);
      continue;
    }
    for (const child of node.children ?? []) stack.push(child);
  }
}

// Cheap pre-filter: a block can only contain a bare-tag mention if it holds
// both a backtick and a dangerous-tag substring, so blocks without both
// (the overwhelming majority on a real page) skip the parse entirely.
const DANGEROUS_TAG_TEXT = /<\/?(?:script|style|iframe)>/i;

// Docs pages render per request (`force-dynamic`) from content that only
// changes on deploy, and each sanitize call parses the document twice, so
// remember the ranges per input text: the first request pays for the parse
// and the rest reuse it. Bounded — past the cap the cache resets, keeping
// memory tied to the largest pages only. The arrays are shared by reference
// and must be treated as read-only.
const MENTION_RANGES_CACHE_MAX = 128;
const mentionRangesCache = new Map<string, Array<[number, number]>>();

// Source ranges into `doc` of the bare dangerous-tag mentions the site's
// parser renders as inline code. Fenced regions are blanked out first (a
// fence containing blank lines would otherwise be parsed as loose
// paragraphs, and mentions inside fences are stripped by policy), and each
// blank-line-separated block is parsed on its own so one unparseable block
// cannot disable masking for the rest of the document. Offsets are stable:
// blanking replaces characters with spaces and keeps newlines, so the
// scanned text has the same length as `doc`; on the escaped-shape retry
// path the `<` → `(` swap is same-length for the same reason. Exported for
// the fuzz harness, so the sanitizer and the harness can never disagree
// about what counts as a legitimately preserved mention.
export function preservedBareTagMentionRanges(
  doc: string
): Array<[number, number]> {
  const cached = mentionRangesCache.get(doc);
  if (cached) return cached;
  const scanDoc = doc.replace(MARKDOWN_FENCE, fence =>
    fence.replace(/[^\n\r]/g, " ")
  );
  const ranges: Array<[number, number]> = [];
  let offset = 0;
  for (const part of scanDoc.split(/(\n[ \t\r]*\n)/)) {
    const start = offset;
    offset += part.length;
    if (!part.trim()) continue; // separator or blanked fence interior
    if (!part.includes("`")) continue;
    if (!DANGEROUS_TAG_TEXT.test(part)) continue;
    if (blockIsNestingHazard(part)) continue;
    const tree = parseForMentionScan(part);
    if (!tree) continue;
    collectBareTagMentionRanges(tree, part, start, ranges);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  if (mentionRangesCache.size >= MENTION_RANGES_CACHE_MAX)
    mentionRangesCache.clear();
  mentionRangesCache.set(doc, ranges);
  return ranges;
}

// The form a preserved mention is restored as: a `<code>` element whose text
// is the entity-encoded tag — never the original backtick span. The mask's
// parse decides backtick pairing on the text it sees, but the compiler sees
// the text later stages produce, and those can re-pair: escapeStrayBraces
// (page.tsx) re-masks code spans after sanitization through the same
// parser-based maskCodeNodes (which joins a wrapped span to one line), and
// the escaped-shape retry pairs the shape the angle-escape will publish,
// not the shape a surviving link destination or expression keeps. A
// byte-for-byte restore could therefore hand a raw `<script>` to
// the compiler outside any code span (#958 review). Restoring with no
// backticks and no raw angle brackets makes every later pairing divergence
// able to affect appearance only: whatever pairs around it, an entity can
// only ever render as literal text. `<code>` is what a markdown code span
// compiles to anyway, and the angle-escaping pass leaves it (it is in
// MDX_SAFE_TEXT_TAGS), so the mention keeps its code-span styling.
// The span is `` ` + `` a value BARE_DANGEROUS_TAG_VALUE anchored-matches +
// `` ` ``, so stripping backticks yields exactly the tag and the value's
// anchored charset (`</?:script|style|iframe>`, any case) contains no `&`
// that would need double-encoding.
function inertBareTagMention(span: string): string {
  return `<code>${span
    .replace(/`/g, "")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")}</code>`;
}

// Run `fn` on `content` with parser-confirmed bare dangerous-tag code spans
// swapped for NUL-delimited placeholders (withNulPlaceholders), then restore
// them as inert entity-encoded `<code>` elements (inertBareTagMention).
function withBareTagMentionsPreserved(
  content: string,
  fn: (masked: string) => string
): string {
  return withNulPlaceholders(
    content,
    "MDX_TAG_SPAN",
    (put, doc) => {
      let masked = "";
      let at = 0;
      for (const [start, end] of preservedBareTagMentionRanges(doc)) {
        if (start < at) continue;
        masked +=
          doc.slice(at, start) +
          put(inertBareTagMention(doc.slice(start, end)));
        at = end;
      }
      return masked + doc.slice(at);
    },
    fn
  );
}

// Allowed URL schemes for href/src attribute values. Scheme-relative,
// path-relative and fragment URLs (no scheme at all) are always allowed.
const ALLOWED_URL_SCHEMES = new Set(["http", "https", "mailto"]);
const URL_ATTR = /(\s(?:href|src)\s*=\s*)("[^"]*"|'[^']*')/gi;

// Decide whether an href/src attribute value resolves to an allowed scheme.
// The value is normalized first — numeric character references and named
// entities that can encode a scheme separator are decoded, and control/space
// characters (which browsers strip from scheme parsing) are removed — so
// obfuscated forms like `java\tscript:` or `&#106;avascript:` cannot slip an
// executable scheme past the check.
function urlAttrValueIsAllowed(raw: string): boolean {
  let value = raw;
  try {
    value = value
      .replace(/&#x([0-9a-f]+);?/gi, (_m, hex: string) =>
        String.fromCodePoint(parseInt(hex, 16))
      )
      .replace(/&#(\d+);?/g, (_m, dec: string) =>
        String.fromCodePoint(Number(dec))
      );
  } catch {
    return false; // out-of-range character reference — treat as hostile
  }
  value = value
    .replace(/&colon;/gi, ":")
    .replace(/&tab;/gi, "\t")
    .replace(/&newline;/gi, "\n")
    // Strip characters browsers ignore when parsing a scheme
    .replace(
      /[\u0000-\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u205f\u3000]/g,
      ""
    );
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(value);
  if (!scheme) return true; // relative, fragment or scheme-relative URL
  return ALLOWED_URL_SCHEMES.has(scheme[1].toLowerCase());
}

// Rewrite href/src attributes whose value carries a disallowed scheme
// (javascript:, data:, vbscript:, …) to an inert fragment. Code fences and
// inline code spans are placeholder-protected so documentation examples
// remain untouched.
function neutralizeDangerousUrlAttributes(content: string): string {
  return withCodeProtected(content, rewriteUrlAttributes);
}

function rewriteUrlAttributes(withPlaceholders: string): string {
  const rewritten = withPlaceholders.replace(
    URL_ATTR,
    (match, prefix: string, quoted: string) => {
      const quote = quoted[0];
      const value = quoted.slice(1, -1);
      return urlAttrValueIsAllowed(value)
        ? match
        : `${prefix}${quote}#${quote}`;
    }
  );
  return rewritten;
}

// A tag the MDX compiler accepts as JSX: a name in MDX_SAFE_TEXT_TAGS and,
// on an opening tag, only attributes that are bare, quoted or `{...}` (the
// last are dropped by remarkStripMdxJs).
const SAFE_TAG_NAMES = [...MDX_SAFE_TEXT_TAGS].join("|");
const JSX_BRACES = String.raw`\{(?:[^{}]|\{[^{}]*\})*\}`;
const JSX_ATTRIBUTE = String.raw`\s+(?:${JSX_BRACES}|[a-z_][\w-]*(?::[\w-]+)?(?:\s*=\s*(?:"[^"]*"|'[^']*'|${JSX_BRACES}))?)`;

// Every `<` in prose, plus the forms in which one may stay: a backslash
// escape, an `[x](<url>)` destination, and a well-formed safe tag. `<`
// before whitespace is already literal in MDX. Runs after MDX_AMBIGUOUS_TAG
// for what that pattern does not recognize but MDX still reads as the start
// of a tag: `<=4`, `<10s`, `<sha|tag>`, `<owner/repo>`, an unclosed `<name`.
const PROSE_ANGLE = new RegExp(
  [
    String.raw`\\[\s\S]`,
    String.raw`\[[^\[\]<\n]*\]\(<[^<>\n]*>\)`,
    String.raw`<\/(?:${SAFE_TAG_NAMES})\s*>`,
    String.raw`<(?:${SAFE_TAG_NAMES})(?:${JSX_ATTRIBUTE})*\s*\/?>`,
    String.raw`<(?![ \t\r\n])`,
  ].join("|"),
  "gi"
);

// Markup removed from prose: <meta>, <link> and <base> tags, CDATA sections,
// processing instructions, DOCTYPE declarations, and <sub> tags (their text
// stays). No pattern matches across a NUL, the delimiter of a code
// placeholder, so an unclosed `<meta` or `<?` in prose cannot delete the code
// after it. A form left behind that way is escaped by
// escapeMdxAmbiguousAngles, so it is never live.
const NON_CONTENT_MARKUP = [
  /<meta\b[^>\u0000]*>/gi,
  /<link\b[^>\u0000]*>/gi,
  /<base\b[^>\u0000]*>/gi,
  /<!\[CDATA\[[^\u0000]*?\]\]>/g,
  /<\?[^\u0000]*?\?>/g,
  /<!DOCTYPE[^>\u0000]*>/gi,
  /<\/?sub>/gi,
];
const NON_CONTENT_MARKUP_START = /<(?:meta|link|base|!|\?|\/?sub>)/i;

// Code is located with maskCodeNodes, as in escapeMdxAmbiguousAngles, and not
// with withCodeProtected, whose line-based backtick pairing can take a live
// tag for code. The escape pass locates code again afterwards because a
// removal can change how the remaining backticks pair.
function removeNonContentMarkup(content: string): string {
  // Skip the parse on pages with nothing to remove.
  if (!NON_CONTENT_MARKUP_START.test(content)) return content;
  return withNulPlaceholders(
    content,
    "MDX_CODE_NODE",
    (put, clean) => maskCodeNodes(clean, put),
    masked =>
      NON_CONTENT_MARKUP.reduce(
        (text, pattern) => text.replace(pattern, ""),
        masked
      )
  );
}

function escapeMdxAmbiguousAngles(content: string): string {
  if (!content.includes("<")) return content;
  return withNulPlaceholders(
    content,
    "MDX_CODE_NODE",
    (put, clean) => maskCodeNodes(clean, put),
    escapeAnglesOutsideCode
  );
}

function escapeAnglesOutsideCode(withPlaceholders: string): string {
  return withPlaceholders
    .replace(/<((?:https?:\/\/|mailto:)[^>\s]+)>/g, "[$1]($1)")
    .replace(MDX_AMBIGUOUS_TAG, (match, tagName: string) => {
      return MDX_SAFE_TEXT_TAGS.has(tagName.toLowerCase())
        ? match
        : escapeAngle(match);
    })
    .replace(PROSE_ANGLE, match => (match === "<" ? "&lt;" : match));
}

/**
 * Strip all security-critical patterns in a single pass, looping until the
 * output is stable.
 *
 * Running this as a unified loop — rather than as independent sequential
 * stripUntilStable() calls — prevents "spacer" exploits where one removal
 * operation reconstructs a dangerous pattern that an earlier operation already
 * finished processing.  For example:
 *
 *   <sty<script>…</script>le> → (remove <script>…</script>) → <style>
 *   <scri<iframe …>pt>…</script> → (remove <iframe>) → <script>…</script>
 *   o<script>…</script>nclick="x" → (remove <script>) → onclick="x"
 *
 * A single-loop approach guarantees that newly-created dangerous fragments are
 * always caught in subsequent iterations (guards nested-tag reintroduction).
 */
/**
 * Remove one category of dangerous tag (identified by `tagName`) until stable.
 *
 * Strategy — two sub-passes per outer iteration, each looped to stability:
 *  1. Remove complete open+close pairs (e.g. <script>…</script>).
 *  2. Remove any remaining lone openers (e.g. <script> with no </script>).
 *
 * Running the pair pass first ensures that intact pairs are fully eliminated
 * before the opener pass executes, preventing the opener pass from stripping
 * only the opening tag and leaving an orphaned </script> in the output.
 */
function stripTagUntilClean(content: string, tagName: string): string {
  const pairRe = new RegExp(
    `<${tagName}[^>]*>[\\s\\S]*?<\\/${tagName}[^>]*>`,
    "gi"
  );
  const openerRe = new RegExp(`<${tagName}\\b[^>]*>`, "gi");
  const partialRe = new RegExp(`<${tagName}\\b[^>]*`, "gi");

  let prev = "";
  while (content !== prev) {
    prev = content;
    // Pass 1: remove complete pairs until no more pairs exist
    content = stripUntilStable(content, pairRe);
    // Pass 2: remove lone openers (those with no matching close tag remaining)
    content = stripUntilStable(content, openerRe);
    // Pass 3: remove partial openers that never have a closing > at all
    // (e.g. <script type="tex — truncated at end of string)
    content = stripUntilStable(content, partialRe);
  }
  return content;
}

/**
 * Strip all security-critical patterns in a unified stability loop.
 *
 * Running all removals in a single outer loop — rather than as independent
 * sequential calls — prevents "spacer" exploits where one removal operation
 * reconstructs a dangerous pattern that an earlier operation already finished
 * processing.  For example:
 *
 *   <sty<script>…</script>le> → (remove <script>…</script>) → <style>
 *   <scri<iframe …>pt>…</script> → (remove <iframe>) → <script>…</script>
 *   o<script>…</script>nclick="x" → (remove <script>) → onclick="x"
 *
 * The outer loop guarantees newly-created dangerous fragments are always
 * caught in subsequent iterations (guards nested-tag reintroduction).
 */
function stripDangerousPatterns(content: string): string {
  let prev = "";
  while (content !== prev) {
    prev = content;

    // Remove <script> tags (complete pairs, then lone openers, then partials).
    content = stripTagUntilClean(content, "script");

    // Remove <style> tags (complete pairs, then lone openers).
    content = stripTagUntilClean(content, "style");

    // Remove <iframe> tags — included here so that iframe-spacer patterns like
    // <scri<iframe …>pt>…</script> are also caught in the same stability loop.
    content = stripUntilStable(content, /<iframe[\s\S]*?<\/iframe>/gi);
    content = stripUntilStable(content, /<iframe\b[^>]*\/?>/gi);

    // Remove inline event handlers. The quoted alternatives accept an
    // unclosed quote (`onmouseover="evil(`) by matching to the next quote or
    // end of input, and the value itself is optional so a truncated bare
    // `on*=` fragment is stripped too — requiring a closing quote or a
    // non-empty value let truncated attributes survive sanitization with
    // the handler intact.
    content = stripUntilStable(
      content,
      /\s+on\w+\s*=\s*(?:"[^"]*"?|'[^']*'?|[^\s>'"]+)?/gi
    );
  }
  return content;
}

// Sanitize HTML for MDX compatibility
export function sanitizeHtmlForMdx(content: string): string {
  let sanitized = content;

  // Strip null bytes and control characters (except \t, \n, \r)
  sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/gu, "");

  // Convert contributors table to a grid of contributor cards
  sanitized = withCodeProtected(sanitized, masked => {
    let sanitized = masked;
    sanitized = sanitized.replace(/<table>[\s\S]*?<\/table>/gi, tableMatch => {
      const contributors: Array<{
        name: string;
        github: string;
        avatar: string;
        profileUrl: string;
      }> = [];
      const tdRegex =
        /<td[^>]*>[\s\S]*?<a href="([^"]+)"[^>]*><img src="([^"]+)"[^>]*\/?><br\s*\/?><sub><b>([^<]+)<\/b><\/sub><\/a>[\s\S]*?<\/td>/gi;

      let tdMatch;
      while ((tdMatch = tdRegex.exec(tableMatch)) !== null) {
        const profileUrl = tdMatch[1];
        const avatar = tdMatch[2];
        const name = tdMatch[3];
        const githubMatch = profileUrl.match(/github\.com\/([^/]+)/);
        const github = githubMatch ? githubMatch[1] : "";

        // No `name && avatar` guard here: every capture group in tdRegex is
        // `+`-quantified (`[^"]+` for href and src, `[^<]+` for the name), so a cell
        // with an empty href, src or name fails to match and never reaches this line.
        // A guard would be unreachable, and coverage would flag it as such.
        contributors.push({ name, github, avatar, profileUrl });
      }

      if (contributors.length === 0) return "";

      const cards = contributors
        .map(
          c =>
            `<a href="${escapeAngle(c.profileUrl)}" className="contributor-card" target="_blank" rel="noopener noreferrer">
        <img src="${escapeAngle(c.avatar)}" alt="${escapeAngle(c.name)}" />
        <span>${escapeAngle(c.name)}</span>
      </a>`
        )
        .join("\n");

      return `<div className="contributors-grid">\n${cards}\n</div>`;
    });

    // Remove leftover tr/td that aren't part of tables we converted
    sanitized = sanitized.replace(/<tr>[\s\S]*?<\/tr>/gi, "");
    sanitized = sanitized.replace(/<td[^>]*>[\s\S]*?<\/td>/gi, "");
    return sanitized;
  });

  // Remove all iframe tags — handles closed, self-closing, and unclosed <iframe> forms.
  // Use stripUntilStable for both patterns to prevent multi-character bypass via
  // nested/interleaved input (e.g. <i<iframe>frame ...) — CWE-116.
  // Iframe removal is included in the stripDangerousPatterns loop below so that
  // iframe-spacer patterns like <scri<iframe …>pt>…</script> are also caught.
  // Bare `<iframe>` mentions in inline code are masked so they survive (see
  // withBareTagMentionsPreserved).
  sanitized = withBareTagMentionsPreserved(sanitized, masked => {
    const stripped = stripUntilStable(masked, /<iframe[\s\S]*?<\/iframe>/gi);
    return stripUntilStable(stripped, /<iframe\b[^>]*\/?>/gi);
  });

  // Normalize all img tags - handle both <img ...> and <img ... />
  sanitized = withCodeProtected(sanitized, masked => {
    let sanitized = masked;
    sanitized = sanitized.replace(/<img\s+([^>]*?)\/?>/gi, (match, attrs) => {
      const srcMatch = attrs.match(/src=["']([^"']+)["']/i);
      const altMatch = attrs.match(/alt=["']([^"']*)["']/i);
      const titleMatch = attrs.match(/title=["']([^"']*)["']/i);

      const src = srcMatch ? srcMatch[1] : "";
      if (!src) return "";
      const alt = altMatch ? altMatch[1] : "";

      return `<img src="${escapeAngle(src)}" alt="${escapeAngle(alt)}"${titleMatch ? ` title="${escapeAngle(titleMatch[1])}"` : ""} />`;
    });

    // Fix self-closing tags
    sanitized = sanitized.replace(/<br\s*\/?>/gi, "<br />");
    sanitized = sanitized.replace(/<hr\s*\/?>/gi, "<hr />");

    // Remove other problematic attributes from remaining tags
    sanitized = sanitized.replace(/\s+align=["']?[^"'\s>]+["']?/gi, "");
    sanitized = sanitized.replace(/\s+width=["']?[^"'\s>]+["']?/gi, "");
    sanitized = sanitized.replace(/\s+height=["']?[^"'\s>]+["']?/gi, "");
    sanitized = sanitized.replace(/\s+frameborder=["']?[^"'\s>]+["']?/gi, "");
    sanitized = sanitized.replace(
      /\s+allowfullscreen(?:=["'][^"']*["'])?/gi,
      ""
    );
    sanitized = sanitized.replace(/\s+scrolling=["']?[^"'\s>]+["']?/gi, "");
    sanitized = sanitized.replace(/\sclass=/gi, " className=");

    // Remove style attributes that might cause issues
    sanitized = sanitized.replace(/\s+style=["'][^"']*["']/gi, "");
    return sanitized;
  });

  // Strip all security-critical patterns (script, style tags, event handlers)
  // in a unified stability loop.  This prevents "spacer" exploits where one
  // removal reconstructs a pattern that an earlier removal already finished
  // processing (e.g. iframe or script fragments reassembling dangerous tags).
  // Bare dangerous-tag mentions in inline code (`<script>`, `</style>`, …) are
  // masked so they survive the strip (hivecommons/docs#956); every other
  // occurrence is stripped exactly as before.
  sanitized = withBareTagMentionsPreserved(sanitized, stripDangerousPatterns);

  // Rewrite href/src attributes with disallowed URL schemes to inert fragments
  sanitized = neutralizeDangerousUrlAttributes(sanitized);

  // Remove tags and declarations that have no place in a docs page body
  sanitized = removeNonContentMarkup(sanitized);

  sanitized = escapeMdxAmbiguousAngles(sanitized);

  return sanitized;
}
