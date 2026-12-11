// Hub origin and URL builders for the skins marketplace.
//
// The hub (hive.hivecommons.dev) keeps the catalogue, signs bundles and
// renders the read-only skin preview this storefront embeds (RFC
// hivecommons/hive#22969 §10). Override the origin for previews and tests
// with NEXT_PUBLIC_HUB_ORIGIN.

import type { FormFactor, SkinSurface } from "./types";

/** The hub's public origin. */
export function hubOrigin(): string {
  return process.env.NEXT_PUBLIC_HUB_ORIGIN ?? "https://hive.hivecommons.dev";
}

/** Base path of the hub's public marketplace API. */
export function marketplaceApiBase(): string {
  return `${hubOrigin()}/api/marketplace/skins`;
}

/**
 * Read-only preview dashboard the storefront embeds in an iframe
 * (hub route GET /skins/preview/{owner}/{slug}/{version}).
 */
export function skinPreviewUrl(
  id: string,
  version: string,
  surface: SkinSurface = "spoke",
  ff: FormFactor = "desktop",
  mode: "dark" | "light" = "dark"
): string {
  const params = new URLSearchParams({ surface, ff, mode });
  return `${hubOrigin()}/skins/preview/${id}/${version}?${params.toString()}`;
}

/** Signed, immutable bundle download for one version. */
export function skinBundleUrl(id: string, version: string): string {
  return `${marketplaceApiBase()}/${id}/${version}/bundle`;
}

/** Reviews (ratings and 280-character texts) for one skin. */
export function skinReviewsUrl(id: string): string {
  return `${marketplaceApiBase()}/${id}/reviews`;
}
