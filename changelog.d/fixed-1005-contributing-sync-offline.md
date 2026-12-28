- `CONTRIBUTING.md` no longer says `npm run sync-hive-docs` and
  `npm run sync-sibling-docs` fall back to committed content offline: both exit
  1 without network access, so offline contributors are told to run
  `npm run check-links` alone (hivecommons/docs#1005). A claims test keeps the
  sentence and the npm scripts in step.
