- `sanitizeHtmlForMdx` now strips inline event handlers whose quoted value
  never closes (for example `<div onmouseover="evil(`) as well as truncated
  bare `on*=` fragments; the removal pattern previously required a
  well-formed attribute value, so a truncated handler survived sanitization.
  Found by the repository's fuzz harness, which existed but was never
  executed by any workflow or script — it now runs in CI through a new
  `npm run fuzz` script with a pinned seed, so mutation-based XSS bypasses
  fail the build (hivecommons/docs#928).
