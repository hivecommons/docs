- Setting `DOCS_SYNC_FETCH_TIMEOUT_MS` to a value that is not a positive
  integer of milliseconds now prints a warning naming the rejected value and
  the 30s default actually used, instead of silently falling back to it
  (hivecommons/docs#1030).
