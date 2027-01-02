# Skins storefront degraded

Use this when `/skins` pages show the **"Live ... unavailable right now"**
notice ("the hub did not answer"), or when signing in, voting, rating,
reporting or publishing a skin fails from the storefront.

The storefront holds no skin data of its own. Every listing, detail, review,
profile and leaderboard read goes to the hub's public marketplace API at
`https://hive.hivecommons.dev/api/marketplace/skins` (`src/lib/skins/api.ts`),
and every session or write goes there from the reader's browser with the hub
session cookie (`src/lib/skins/session.ts`). The hub is a separate deployment
from the hivecommons/hive repository, so most outages here are hub outages,
not docs deploys.

## 1. Triage (5 minutes)

1. Note which pages show the notice. Pages that read the hub:
   - `/skins` (listings), `/skins/leaderboard`
   - `/skins/<owner>/<slug>` and `/skins/<owner>/<slug>/v/<version>`
   - `/skins/u/<login>`

   `/skins/widgets`, `/skins/schema` and `/skins/studio` read files built into
   the site and do not depend on the hub. If those are broken too, this is a
   site deploy problem: use [site-rollback.md](site-rollback.md).

2. Ask the hub directly:

   ```sh
   curl -sS -o /dev/null -w '%{http_code}\n' \
     https://hive.hivecommons.dev/api/marketplace/skins
   ```

   The storefront treats any non-2xx answer, a network error or a body that is
   not JSON as unavailable. Each failed server read writes one
   `skins hub read failed` line to the Netlify function logs, with `route`
   (`skins:listing`, `skins:detail`, `skins:reviews` or `skins:week`) and
   either the HTTP `status` or the `error` class (`SyntaxError` for a body
   that is not JSON; other names are network errors or timeouts). A 404 on a
   detail or reviews read is not logged: there is no such skin.

3. Decide which case you are in:

   | Hub listing route answers            | Case                                    |
   | ------------------------------------ | --------------------------------------- |
   | Non-2xx, times out or is unreachable | [Hub down](#2a-hub-down)                |
   | 200, but pages still show the notice | [Origin mismatch](#2b-origin-mismatch)  |
   | 200, pages render but look wrong     | [Shape drift](#2c-response-shape-drift) |

## 2a. Hub down

1. Do not roll back the docs site; an older docs build reads the same hub.
2. Report the outage against the hub in hivecommons/hive with the status code
   and time from step 2 of triage.
3. Nothing to do on the docs side to recover: server reads are cached for
   `SKINS_REVALIDATE_SECONDS` (60 seconds), so pages pick up the hub again
   within about a minute of it answering 200.

## 2b. Origin mismatch

Server reads use `NEXT_PUBLIC_HUB_ORIGIN` when it is set at build time and
`https://hive.hivecommons.dev` otherwise (`src/lib/skins/hub.ts`). The `/skins`
Content-Security-Policy emitted by `src/proxy.ts` (built in `src/lib/csp.ts`)
only allows the browser to frame and call `SKINS_HUB_ORIGIN` (`https://hive.hivecommons.dev`).

1. Check the Netlify environment for `NEXT_PUBLIC_HUB_ORIGIN`. If it is set
   on production, confirm it points at the live hub.
2. If it names any other origin, the browser side breaks even when server
   reads work: the skin preview iframe is blank, and sign in, vote, rate,
   report and publish fail. Look for a `connect-src` or `frame-src` CSP
   violation in the browser console.
3. Remove the override (or set it to the live hub) and redeploy. Change
   `SKINS_HUB_ORIGIN` in `src/lib/csp.ts` only when the hub really moves, in a
   DCO-signed PR (`git commit -s`).

## 2c. Response shape drift

The storefront maps the hub's entries field by field (`adaptEntry` in
`src/lib/skins/api.ts`); the listing, detail, reviews and creator reads all
adapt the hub's raw shapes. If the hub renames or nests a field, cards render
with empty names, zero stats or a missing grid rather than the notice.

1. Compare one entry from the hub listing or detail route with the
   `HubIndexEntry` interface in `src/lib/skins/api.ts`.
2. If a recent docs deploy changed the client, roll it back with
   [site-rollback.md](site-rollback.md).
3. Otherwise fix the adapter forward in a DCO-signed PR and add a test with the
   hub's new shape.

## 3. Browser-side failures

The submit flow shows the hub's own error text when the hub refuses a
publish (for example a validation or id-prefix refusal). Three messages come
from the storefront itself:

- `the hub could not be reached`: the request never got an answer. Check the
  hub is up (triage step 2) and look for a CSP violation in the browser
  console ([Origin mismatch](#2b-origin-mismatch)).
- `the hub answered <status>`: the hub refused without an error body. A 401 or
  403 may mean the reader's hub session expired or the CSRF token from
  `/api/marketplace/skins/session` was rejected; ask them to sign in again
  before treating it as an outage.
- `The hub did not answer. Try again.`: the publish button re-checks the hub
  session first (`fetchHubSession()` in `src/components/skins/SubmitFlow.tsx`)
  and shows this when that re-fetch returns no answer — the hub is
  unreachable ([Hub down](#2a-hub-down)) or the session endpoint refused the
  reader's now-expired hub session with a 401/403. Retrying cannot fix an
  expired session: ask them to sign in again as in the
  `the hub answered <status>` case — the sign-in link from the step they
  already passed is not shown in the publish step, so have them sign in at
  `https://hive.hivecommons.dev` and reload the submit page.

Votes, ratings and reports only report success or failure, so ask the reader
for the browser console output.

## 4. Close out

Confirm `/skins` and one skin detail page render without the notice. If the
outage reached readers for more than a few minutes, write a postmortem with
[postmortem-template.md](postmortem-template.md).
