- Authored pages no longer link the Hive repository at the frozen `v5`
  branch while the site serves and syncs `v6`: the community intro, the join
  page, the integrations page, the governor reference and the Spektacular
  runs guide now link this site's own pages for sandbox isolation, OpenBao,
  upstream watch, governor thresholds and the Spektacular stage runner, and
  `ADOPTERS.md` and unsynced Hive files at `v6`; the Spektacular runs guide's
  "which Hive" note now names `v6` (hivecommons/docs#1081). A new claims
  test fails when an authored page links any non-current Hive version
  branch, so the next retarget cannot leave frozen-branch links behind
  again.
