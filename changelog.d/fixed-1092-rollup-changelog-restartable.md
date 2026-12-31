- `npm run rollup-changelog` is now restartable: rerunning after an
  interruption between writing `CHANGELOG.md` and deleting `changelog.d/`
  fragments merges into the existing `## [<title>]` section instead of
  duplicating it (hivecommons/docs#1092).
