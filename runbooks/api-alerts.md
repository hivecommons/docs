# Docs API alerts

Use this when one of the rules in `monitoring/docs-api-alerts.yml` fires. The
metrics come from `/api/metrics` (`src/lib/metrics.ts`).

A quiet alert does not mean the site is healthy. The counters move only when a
request reaches an API route, and scraping `/api/metrics` does not run the
health check. `DocsApiHealthzFailing` stays silent unless something requests
`/api/healthz` repeatedly while it is failing, and nothing in this repository
does so periodically (only the build and deploy smoke checks call it). On
Netlify the counters are also per instance, so a scrape can miss the instance
that answered 503. To check health, read the status code directly (200 is
healthy, 503 is not):

```sh
curl -sSL -o /dev/null -w '%{http_code}\n' https://docs.hivecommons.dev/api/healthz
```

## DocsApiHealthzFailing

`/api/healthz` returns 503 when the docs content tree (`docsContentPath` in
`src/app/docs/page-map.ts`) is missing, not a directory, empty, or unreadable.
Pages and `/api/search` read from it, so readers see empty or broken docs.

1. Open `/api/healthz` on the live site and read the `reason` field; the same
   detail is logged as `healthz check failed` (field `error`).
2. If the last deploy introduced it, restore the previous deploy with
   [site-rollback.md](site-rollback.md).
3. If the content tree is incomplete, fix the sync source or the committed
   content and redeploy. Do not hand-edit synced content under `docs/`.
4. Confirm the alert clears once `/api/healthz` returns 200 for 5 minutes.

## DocsApiHighErrorRate

More than 5% of requests on one `route` label are returning 5xx.

1. Identify the route from the alert label (`search`, `healthz`,
   `docs-image`) and find matching error logs.
2. Correlate with the most recent deploy; if it lines up, roll back with
   [site-rollback.md](site-rollback.md).
3. Otherwise fix forward in a DCO-signed PR (`git commit -s`).

On route `search`, a failed request answers 500 with
`{error: "Search failed"}` and logs `search request failed`; the navbar
search then shows "Search is temporarily unavailable." instead of results,
the same message the 404 page's search shows (hivecommons/docs#1109). A
user report of "no results for everything" can still be this failure on a
deploy from before that fix, which masked it as "No results found … check
spelling" — check the function logs for `search request failed` before
treating such a report as a content gap. An index that is merely incomplete
instead answers 200 and logs `search index skipped unreadable pages`
([site-rollback.md](site-rollback.md), section 1).

## DocsApiSlowRequests

p95 latency on a route has exceeded 2.5s for 15 minutes.

1. Check which route is labelled; `search` is the most likely, as it reads
   markdown from disk per request.
2. Check for a recent content-size or dependency change in the last deploy and
   roll back if it correlates.
3. Do not raise the threshold to silence the alert; fix the cause.
