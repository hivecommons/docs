- The repository README now documents the site's build-time environment
  variables (`NEXT_PUBLIC_BRANCH`, `NEXT_PUBLIC_BASE_URL`, `HIVE_DOCS_PATH`)
  in a "Build-time environment variables" list under Development, and a new
  consistency test fails a PR that reads a `process.env.*` variable under
  `src/` without accounting for it, so a variable cannot be added
  undocumented (hivecommons/docs#1032).
