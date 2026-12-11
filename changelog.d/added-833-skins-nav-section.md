- Skins section: the navbar, footer and Hive sidebar link to the skins design
  record (ADR-0102), synced from hive `v6`. `scripts/sync-hive-docs.files.json`
  entries accept an optional per-page `ref`, so v6-only pages sync from `v6`
  while everything else stays on the default branch. Pages under `/skins/*`
  get the site CSP with `frame-src https://hive.hivecommons.dev` added for the
  hub skin preview (hivecommons/docs#833).
