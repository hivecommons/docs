- The development tree no longer locks `qs` 6.15.1 and `minimatch` 10.2.6
  under `@stryker-mutator/core`: the scoped overrides now force `minimatch`
  `^11.0.25` and `typed-rest-client`'s `qs` to `^6.17.1`, clearing the six
  published advisories against those versions (GHSA-4mjr-xmp4-gh2g and
  others); `npm audit` on the lockfile now reports no advisories
  (hivecommons/docs#1076).
