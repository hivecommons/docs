- `CHANGELOG.md` now exists: the 230 `changelog.d/` fragments accumulated
  since #253 are rolled up into a dated Keep-a-Changelog section, and
  `npm run rollup-changelog` (`runbooks/changelog-rollup.md`) assembles future
  fragments into new sections and deletes the ones it consumed. `npm test`
  now fails once more than 25 unconsumed fragments accumulate, so the
  user-visible change record can no longer fall indefinitely behind the
  changes that ship (hivecommons/docs#1019).
