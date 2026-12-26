/**
 * The only element names the docs pipeline lets reach the MDX compiler as
 * live JSX.
 *
 * Synced markdown is untrusted (it is pulled from other repositories), and
 * the compiler turns every HTML-shaped tag into a real element that
 * `evaluate()` renders. Both defenses read this one list so they cannot
 * disagree about what is allowed:
 *
 *  - `sanitizeHtml.ts` escapes the `<` of every other tag-shaped run in
 *    prose before compilation;
 *  - `remarkStripMdxJs.ts` turns any element that still parses with a name
 *    outside this list back into literal text at compile time — the last
 *    line of defense for when the sanitizer's own grammar guesses wrong
 *    about where code ends and prose begins (hivecommons/docs#975 review).
 *
 * Uppercase names never appear here: MDX reads those as component
 * references rather than host elements, so one that reaches the compiler
 * live is undefined at render and errors the page. The sanitizer's prose
 * pass matches names case-insensitively and leaves a capitalized variant
 * (`<Div>`) live; the compile-time allowlist in `remarkStripMdxJs.ts`
 * compares against this list case-sensitively, so such a tag is treated
 * exactly like a stray `<form>` and becomes literal text.
 */
export const MDX_SAFE_TEXT_TAGS = new Set([
  "a",
  "blockquote",
  "br",
  "code",
  "details",
  "div",
  "em",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "img",
  "kbd",
  "li",
  "ol",
  "p",
  "pre",
  "span",
  "strong",
  "summary",
  "table",
  "tbody",
  "td",
  "th",
  "thead",
  "tr",
  "ul",
]);
