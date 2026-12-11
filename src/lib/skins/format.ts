// Small display formatters for the skins storefront.

/** 1200 -> "1.2k", 3400000 -> "3.4M"; small numbers unchanged. */
export function formatCount(value: number): string {
  if (value < 1000) return String(value);
  if (value < 1_000_000) {
    return `${trimZero((value / 1000).toFixed(1))}k`;
  }
  return `${trimZero((value / 1_000_000).toFixed(1))}M`;
}

function trimZero(text: string): string {
  return text.endsWith(".0") ? text.slice(0, -2) : text;
}

/** "4.6" style rating with one decimal. */
export function formatRating(rating: number): string {
  return rating.toFixed(1);
}

/** "2026-12-11" from an RFC 3339 timestamp (stable across timezones). */
export function formatDate(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10);
}
