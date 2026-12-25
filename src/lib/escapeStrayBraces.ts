/**
 * Backslash-escapes `{` and `}` in prose so MDX renders them literally.
 *
 * MDX parses `{…}` as a JavaScript expression while tokenizing, before any
 * remark plugin runs, so a stray Go-template token such as `{{.Mountpoint}}`
 * makes compileMdx throw and drops the whole page to the raw-text fallback.
 * Escaping the braces in the source avoids that.
 *
 * Left untouched: fenced code blocks, inline code spans, JSX/HTML tags (which
 * may carry `prop={…}`; remarkStripMdxJs removes those), and `{/* … *\/}`
 * comments. The regions are swapped for NUL-delimited placeholders and
 * restored byte-for-byte by withNulPlaceholders, shared with the sanitizer's
 * own masking passes.
 */

import { withNulPlaceholders } from "./nulPlaceholder";

export function escapeStrayBraces(input: string): string {
  return withNulPlaceholders(
    input,
    "BRACE_PROTECT",
    (put, clean) => {
      let s = clean;
      // `(?![\s\S])` means end-of-input; a bare `$` under the `m` flag would
      // match at the first newline and cut the fence short after its opening
      // line.
      s = s.replace(
        /^( {0,3})(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n {0,3}\2[`~]*[ \t]*(?=\n|(?![\s\S]))|(?![\s\S]))/gm,
        m => put(m)
      );
      s = s.replace(/(`+)(?!`)[\s\S]*?[^`]\1(?!`)/g, m => put(m));
      s = s.replace(/\{\/\*[\s\S]*?\*\/\}/g, m => put(m));
      s = s.replace(/<\/?[A-Za-z][^<>]*>/g, m => put(m));
      return s;
    },
    s => s.replace(/(?<!\\)([{}])/g, "\\$1")
  );
}
