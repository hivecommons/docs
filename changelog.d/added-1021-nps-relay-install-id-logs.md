- The NPS relay now logs the verified `installId` on `nps` and `nps-register`
  request lines and lists the evicted entries' `installIds` (up to 10) on the
  `nps relay evicted unpulled entries` line, so an operator can trace one
  hive's submission across the hive, relay and hub (hivecommons/docs#1021).
