- README "How content is sourced", CONTRIBUTING's offline note and the
  `sync-skin-schema.ts` header claimed a failed prebuild sync fails
  `npm run build` unless `DOCS_SYNC_OPTIONAL=1` is set; the skin-schema and
  built-in-skins steps actually fall back to their committed artifacts on
  their own, so those documents now state the exception
  ([#1090](https://github.com/hivecommons/docs/issues/1090)).
