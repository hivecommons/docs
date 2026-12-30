- The `search index skipped unreadable pages` log line from `/api/search` now
  lists the skipped pages in a bounded `files` field (up to 10
  `<project>/<file>` content paths) alongside the exact `count`, so on-call
  can identify the nav source files missing from search from the log line
  alone instead of rebuilding the index locally; the
  `runbooks/site-rollback.md` triage step and the pinned tests were extended
  to match (hivecommons/docs#1045).
