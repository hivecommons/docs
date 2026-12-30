- The README "How content is sourced" section now documents
  `DOCS_SYNC_FETCH_TIMEOUT_MS` (30s default, a positive integer of
  milliseconds), so the section the "Build-time environment variables"
  subsection points at as the list of content-sync variables names every
  `DOCS_SYNC_*` knob instead of leaving the sync fetch timeout documented
  only in CONTRIBUTING.md (hivecommons/docs#1048). A consistency test now
  fails a PR that reads a new `DOCS_SYNC_*` variable under `scripts/`
  without naming it in that section.
