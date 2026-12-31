- The README, CONTRIBUTING and the `sync-skin-schema` header no longer claim a
  failed prebuild sync always fails the build: `sync-skin-schema.ts` and
  `sync-builtin-skins.ts` keep their committed artifacts and exit 0 on any
  fetch failure, so `DOCS_SYNC_OPTIONAL=1` changes behavior only for the
  other sync steps (hivecommons/docs#1090).
