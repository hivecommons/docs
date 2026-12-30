- The `Refresh docs/content mirrors` workflow's source comment no longer
  omits Buzzsaw and Quorum from its two project lists: both have been
  synced into `docs/content/` daily since #982, and an operator reading a
  failed run was told those mirrors were covered elsewhere. The workflow's
  claims test now pins both lists to `PROJECTS` in
  `scripts/sync-sibling-docs.ts`, so the next project addition cannot
  leave the comment behind again (hivecommons/docs#1047).
