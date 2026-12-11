// Install helpers for the skin detail page (RFC hivecommons/hive#22969 §10
// "Install on my hive", hivecommons/docs#838).
//
// A verified install always goes through the spoke: the owner sees the
// manifest, tier and a diff at
// https://<hive>/settings/skins/install?skin=<id@version> and the spoke
// checks the bundle digest the hub signed before applying.

/** Splits "<owner>/<slug>" into its parts, or null when malformed. */
export function parseSkinId(
  id: string
): { owner: string; slug: string } | null {
  const match = /^([a-z0-9-]{1,39})\/([a-z0-9-]{2,48})$/.exec(id);
  return match ? { owner: match[1], slug: match[2] } : null;
}

/** The spoke settings URL that starts a verified install on one hive. */
export function installUrl(
  hiveUrl: string,
  id: string,
  version: string
): string {
  const base = hiveUrl.replace(/\/+$/, "");
  return `${base}/settings/skins/install?skin=${encodeURIComponent(`${id}@${version}`)}`;
}

/** True for "sha256:" followed by exactly 64 lowercase hex characters. */
export function isDigestFormat(digest: string): boolean {
  return /^sha256:[0-9a-f]{64}$/.test(digest);
}

/** Short display form: "sha256:0f1e2d3c4b5a…" (keeps the algorithm visible). */
export function shortDigest(digest: string): string {
  return `${digest.slice(0, 19)}…`;
}
