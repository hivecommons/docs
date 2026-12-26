/**
 * Backslash-escapes `{` and `}` in prose so MDX renders them literally.
 *
 * MDX parses `{…}` as a JavaScript expression while tokenizing, before any
 * remark plugin runs, so a stray Go-template token such as `{{.Mountpoint}}`
 * makes compileMdx throw and drops the whole page to the raw-text fallback.
 * Escaping the braces in the source avoids that.
 *
 * Left untouched: fenced code blocks and code spans (as maskCodeNodes finds
 * them, which also puts a wrapped span on one line), JSX/HTML tags (which may
 * carry `prop={…}`; remarkStripMdxJs removes those), and `{/* … *\/}` comments.
 * The regions are swapped for NUL-delimited placeholders and restored by
 * withNulPlaceholders, shared with the sanitizer's own masking passes.
 */

import { maskCodeNodes } from "./markdownCode";
import { withNulPlaceholders } from "./nulPlaceholder";

export function escapeStrayBraces(input: string): string {
  return withNulPlaceholders(
    input,
    "BRACE_PROTECT",
    (put, clean) => {
      let s = maskCodeNodes(clean, put);
      s = s.replace(/\{\/\*[\s\S]*?\*\/\}/g, m => put(m));
      s = s.replace(/<\/?[A-Za-z][^<>]*>/g, m => put(m));
      return s;
    },
    s => s.replace(/(?<!\\)([{}])/g, "\\$1")
  );
}
