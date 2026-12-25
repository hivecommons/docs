/**
 * NUL-delimited placeholder swap/restore — the one shared implementation of
 * the "mask regions, transform the rest, restore byte-for-byte" idiom used
 * by the MDX preprocessing passes (code-span protection in the sanitizer,
 * preserved bare-tag mentions, stray-brace escaping).
 *
 * `mask` swaps the regions it wants untouched for placeholders by calling
 * `put`, which records the region and returns `\u0000MARKER_index\u0000`;
 * `fn` runs on the masked text; the placeholders are then expanded back to
 * the recorded regions. `mask` also receives the NUL-stripped input, since
 * it is the stage that decides where the placeholders go.
 *
 * NUL is dropped from the input before `mask` runs: a pre-existing
 * `\u0000MARKER_n\u0000` in the content would otherwise be expanded at
 * restore time (placeholder forgery), and the callers that run before
 * sanitizeHtmlForMdx's control-character strip cannot rely on it having
 * run.
 *
 * `marker` must be literal regex text (letters, digits, underscore).
 */

type NulPut = (text: string) => string;

// The restore pattern's shape never changes for a given marker, and the
// passes run on every docs-page render, so build each one only once.
const restorePatterns = new Map<string, RegExp>();

function restorePattern(marker: string): RegExp {
  let pattern = restorePatterns.get(marker);
  if (!pattern) {
    pattern = new RegExp(`\\u0000${marker}_(\\d+)\\u0000`, "g");
    restorePatterns.set(marker, pattern);
  }
  return pattern;
}

export function withNulPlaceholders(
  content: string,
  marker: string,
  mask: (put: NulPut, clean: string) => string,
  fn: (masked: string) => string
): string {
  const clean = content.replace(/\u0000/g, "");
  const parts: string[] = [];
  const put: NulPut = text => {
    parts.push(text);
    return `\u0000${marker}_${parts.length - 1}\u0000`;
  };
  return fn(mask(put, clean)).replace(
    restorePattern(marker),
    (_m, i) => parts[Number(i)]
  );
}
