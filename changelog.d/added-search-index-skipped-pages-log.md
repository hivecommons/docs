- `/api/search` now logs one `search index skipped unreadable pages` error line,
  with the number of distinct files, when nav pages have no readable source
  file. Those pages were left out of search silently while the route answered
  200; `runbooks/site-rollback.md` says how to follow up.
