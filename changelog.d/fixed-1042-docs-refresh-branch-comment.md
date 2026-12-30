- The `Refresh docs/content mirrors` workflow no longer says in its source
  comment that the syncs fetch `hivecommons/hive@v5`: they have fetched `v6`
  since the docs source retarget in #932. A claims test now asserts the
  workflow comment and the `sync-hive-docs.ts` default branch stay in sync,
  so a future retarget cannot leave the comment behind again
  (hivecommons/docs#1042).
