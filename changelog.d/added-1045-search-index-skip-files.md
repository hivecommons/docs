- The `search index skipped unreadable pages` line now lists the skipped
  pages themselves (up to 10 `project/path` values, alongside the existing
  `count`), so an operator can fix the missing nav files without
  reproducing the index build locally; the site-rollback runbook step and
  its claims test pin the new field (hivecommons/docs#1045).
