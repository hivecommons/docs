// Canonical JSON and digests for skin bundles, mirroring
// src/pkg/dashboard/skin/digest.go on hive v6 (RFC hivecommons/hive#22969 §2):
// object keys sorted, no insignificant whitespace, no HTML escaping, null
// values dropped and the digest field left out. The same skin always yields
// the same bytes whatever key order it was written in.
//
// The hub recomputes and signs the digest on publish; this is what the web
// Studio shows on export so authors can compare before submitting.

/** Removes null members so an unset field and an absent field hash the same. */
function dropNulls(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(dropNulls);
  if (typeof value === "object" && value !== null) {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (entry === null) continue;
      out[key] = dropNulls(entry);
    }
    return out;
  }
  return value;
}

/** Stable stringify: recursively sorted keys, compact, no HTML escaping. */
function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }
  if (typeof value === "object" && value !== null) {
    const keys = Object.keys(value as Record<string, unknown>).sort();
    return `{${keys
      .map(
        key =>
          `${JSON.stringify(key)}:${stableStringify((value as Record<string, unknown>)[key])}`
      )
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

/**
 * The canonical JSON form of a skin: the document without its digest field,
 * nulls dropped, keys sorted, no whitespace. Byte-compatible with hive's
 * Canonical() for the JSON the storefront produces.
 */
export function canonicalSkinJson(doc: Record<string, unknown>): string {
  const { digest: _digest, ...rest } = doc;
  return stableStringify(dropNulls(rest));
}

/** "sha256:<hex>" over the canonical JSON, computed with WebCrypto. */
export async function computeSkinDigest(
  doc: Record<string, unknown>
): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalSkinJson(doc));
  const sum = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(sum))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
  return `sha256:${hex}`;
}
