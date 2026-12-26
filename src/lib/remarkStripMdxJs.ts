/**
 * Remark plugin that removes every node through which MDX can run JavaScript
 * or render an unvetted element.
 *
 * The docs pages compile markdown that is largely synced from other
 * repositories at build time, and `evaluate()` executes whatever the compiler
 * emits. HTML sanitization does not cover MDX's own JS surface, so this plugin
 * drops it from the syntax tree before compilation:
 *
 *   - `mdxjsEsm`            top-level `import` / `export` statements
 *   - `mdxFlowExpression`   `{expression}` on its own line
 *   - `mdxTextExpression`   `{expression}` inside a paragraph
 *   - JSX attribute expressions `<Tag prop={expression}>` and `{...spread}`
 *
 * It also enforces the element allowlist (`MDX_SAFE_TEXT_TAGS`) on the tree
 * the compiler itself parsed: any `mdxJsxFlowElement` / `mdxJsxTextElement`
 * with a name outside that list becomes literal text. The sanitizer escapes
 * those tags in prose, but it locates code with a plain-markdown grammar
 * while the compiler parses with the MDX one, and the two can disagree — a
 * backtick inside a JSX attribute value is attribute text to the compiler
 * yet can open a code span for the sanitizer, hiding everything up to a
 * later backtick from the escaping pass. Enforcing the allowlist here, on
 * the compiler's own tree, closes that gap without depending on the two
 * grammars agreeing (hivecommons/docs#975 review).
 *
 * It must run before nextra's own remark plugins (user `remarkPlugins` do),
 * since those add the `metadata` / `toc` ESM exports the layout relies on.
 *
 * Kept free of mdast/unist type imports: those packages are transitive
 * dependencies of nextra, and a structural subset is all that is needed.
 */

import { MDX_SAFE_TEXT_TAGS } from "./mdxSafeTags";

export const MDX_JS_NODE_TYPES = new Set([
  "mdxjsEsm",
  "mdxFlowExpression",
  "mdxTextExpression",
]);

export const MDX_JSX_NODE_TYPES = new Set([
  "mdxJsxFlowElement",
  "mdxJsxTextElement",
]);

interface JsxAttributeLike {
  type: string;
  value?: unknown;
}

interface NodeLike {
  type: string;
  name?: string;
  value?: string;
  children?: NodeLike[];
  attributes?: JsxAttributeLike[];
  position?: { start?: { offset?: number }; end?: { offset?: number } };
}

// A vfile as a remark plugin receives it: `value` is the markdown source the
// tree was parsed from, which the plugins' `position` offsets index into.
// (A vfile can also carry a Uint8Array; the offsets are only meaningful for
// the string case, which is the only one the compile pipeline produces.)
export interface VFileLike {
  value?: string | Uint8Array;
}

/** True for a JSX attribute whose value is JavaScript rather than a literal. */
function isJsAttribute(attr: JsxAttributeLike): boolean {
  if (attr.type === "mdxJsxExpressionAttribute") return true;
  const value = attr.value;
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { type?: unknown }).type === "mdxJsxAttributeValueExpression"
  );
}

/**
 * The literal-text stand-in for a disallowed JSX element, or `null` when the
 * element should be kept (its name is allowlisted, or it is a fragment).
 *
 * The stand-in carries the element's own source as plain text, recovered from
 * the file the tree was parsed from, so the page shows what main has always
 * shown for such a tag: escaped text, never a live element. Without the file
 * (or positions) the source cannot be recovered and the element is dropped —
 * content loss is confined to direct `stripMdxJs` callers that pass no file,
 * which the compile pipeline never does.
 */
function textifyDisallowedElement(
  node: NodeLike,
  file?: VFileLike
): NodeLike | null {
  if (typeof node.name !== "string") return null; // fragment `<>…</>`
  // Case-sensitive on purpose. The list holds only lowercase host-element
  // names, and MDX reads a capitalized variant (`<Div>`, `<Code>`) as a
  // component reference, not a host element: the compiler emits a bare
  // identifier that is undefined at render and throws a ReferenceError
  // outside the page's compile try/catch. The sanitizer's prose pass
  // matches those names case-insensitively and leaves the tag live, so this
  // check is what upholds the "no live element outside the list" invariant
  // for them (hivecommons/docs#975 review).
  if (MDX_SAFE_TEXT_TAGS.has(node.name)) return null;
  const start = node.position?.start?.offset;
  const end = node.position?.end?.offset;
  const value = file?.value;
  const source =
    typeof start === "number" &&
    typeof end === "number" &&
    typeof value === "string" &&
    start >= 0 &&
    end <= value.length
      ? value.slice(start, end)
      : "";
  // A flow element is block content; a bare text node is not valid there.
  return node.type === "mdxJsxFlowElement"
    ? { type: "paragraph", children: [{ type: "text", value: source }] }
    : { type: "text", value: source };
}

/** Strips MDX JS nodes from `tree` in place and returns it. */
export function stripMdxJs<T extends NodeLike>(tree: T, file?: VFileLike): T {
  if (MDX_JSX_NODE_TYPES.has(tree.type) && Array.isArray(tree.attributes)) {
    tree.attributes = tree.attributes.filter(attr => !isJsAttribute(attr));
  }
  if (Array.isArray(tree.children)) {
    tree.children = tree.children
      .filter(child => !MDX_JS_NODE_TYPES.has(child.type))
      .map(child => {
        if (!MDX_JSX_NODE_TYPES.has(child.type)) return child;
        return textifyDisallowedElement(child, file) ?? child;
      });
    for (const child of tree.children) stripMdxJs(child, file);
  }
  return tree;
}

/** Remark plugin form of {@link stripMdxJs}. */
export function remarkStripMdxJs() {
  return (tree: NodeLike, file?: VFileLike) => {
    stripMdxJs(tree, file);
  };
}
