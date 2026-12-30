- The `search index skipped unreadable pages` log line now also names the
  skipped nav source files in a `files` field (up to 10, sorted), so an
  operator no longer has to diff the nav against the synced content to find
  them; `count` still reports the full total (hivecommons/docs#1045).
