# NPS relay

Use this when standalone hives report that their NPS responses never reach the
hub, when the hub cannot pull from the relay, or when the hub pull secret has
to be rotated. The relay is the Netlify function `netlify/functions/nps.mts`;
its logic, limits and signing format are in `netlify/nps-relay/relay.ts`.

The relay is not covered by `/api/metrics` or `monitoring/docs-api-alerts.yml`.
The only automated probe is the **Deploy production** smoke check
(`.github/workflows/deploy-production.yml`), which curls an unauthenticated
`GET /api/nps/pending` after every deploy and requires `401`: `503` means the
hub secret hash is unset or malformed and `404` means the function was not
deployed, so either fails the deploy. Between deploys the signal is the
function log: one `nps relay request` line per request with
`route` (`nps`, `nps-register`, `nps-pending`, `nps-ack`), `method`, `status`,
`requestId` and `durationMs` (plus `installId` on `nps` and `nps-register`
lines whose signature verified: the public install UUID, never a secret), plus
a single-line JSON error record (`nps relay: internal error:`) with the same
`requestId` and the error class names for every 500, and an error-level
`nps relay evicted unpulled entries` line with `requestId`, `count` and
`installIds` (when available, the distinct install ids of up to 10 evicted
entries) whenever a submission pushes unpulled responses out of the window.
Read them in the Netlify UI under the site's Functions logs for `nps`. Every
relay response also echoes that request's `requestId` on the
`x-hive-request-id` response header (and a 500 body carries it as a
`requestId` field), so a caller reporting a failure has the exact value to
cite and on-call can search the function log for it.

## Hub pull failing (503 or 401 on `nps-pending`)

This is the urgent case. Submissions keep returning 201 while the hub cannot
pull, and the store is a rolling window of 1000 entries: each new submission
deletes the oldest entries past that cap. A pull outage that lasts long enough
loses responses while every submission still answers 201; the only trace is an
`nps relay evicted unpulled entries` line, whose `count` is how many responses
that submission dropped.

A deploy whose smoke check fails with `503` on `/api/nps/pending` is this same
case caught at deploy time: the secret was lost or malformed before the deploy,
so follow steps 1 and 2 below. The check cannot catch a secret that is lost
between deploys; only the function log (or the hub's pull errors) shows that.

1. Find the failing status on `route=nps-pending` lines.
   - `503` with `relay pull is not configured`: `NPS_RELAY_HUB_SECRET_SHA256`
     is unset or is not a 64-character sha256 hex digest on the site.
   - `401`: the hub's `HIVE_NPS_RELAY_PULL_SECRET` does not hash to the
     configured value, or the hub sends no `Authorization: Bearer` header.
2. If the setting was lost or changed by mistake, restore the known value in
   the site's environment variables, then trigger a production deploy (Netlify
   applies changed environment variables to functions on the next deploy). If
   the value is unknown, rotate the secret (next section).
3. Verify from the hub host:
   `curl -sS -H "Authorization: Bearer $SECRET" "https://docs.hivecommons.dev/api/nps/pending?limit=1"`
   returns `200` with an `entries` array, and new `nps-pending` and `nps-ack`
   lines show `200`.
4. Search the `nps` function logs for `nps relay evicted unpulled entries`.
   If there are none, no response was lost. Otherwise record the time of the
   first and last such line, the sum of their `count` fields and the union of
   their `installIds` in the postmortem
   ([postmortem-template.md](postmortem-template.md)): those
   responses are gone and cannot be recovered. Match each eviction line by
   `requestId` to its `nps relay request` line to identify the triggering
   submission and read its `installId` and `durationMs`.

## Rotating the hub pull secret

Both sides must change together; between the two changes the hub gets 401 and
the window keeps filling, so do this in one sitting.

1. Generate a new secret and its digest:

   ```bash
   SECRET=$(openssl rand -hex 32)
   printf '%s' "$SECRET" | sha256sum
   ```

2. Set the digest (the 64 hex characters only) as `NPS_RELAY_HUB_SECRET_SHA256`
   on the Netlify site and trigger a production deploy.
3. Give `$SECRET` to the hub as `HIVE_NPS_RELAY_PULL_SECRET` and restart or
   reload the hub so it uses it.
4. Verify with the `curl` in the previous section, then discard `$SECRET` from
   your shell. Never paste the secret or its digest into an issue or PR.

## A hive reports its responses never arrive

Ask the hive operator for the status code their hive logs for the relay, or
match it on `route=nps` / `route=nps-register` lines. If the hive saw a 500,
also ask for the `requestId` its error response carried (in the response body,
and on the `x-hive-request-id` header): searching the `nps` function log for
that value finds the request line it names, which pairs with any
internal-error record (see [500 responses](#500-responses)). The hive operator can
read their install id from `nps_relay_identity.json`; search the `nps` logs for
that `installId` to confirm this hive's submission was accepted (a 201 line),
and search `nps relay evicted unpulled entries` lines for it in `installIds` to
see whether its entry was evicted before the hub pulled it.

| Status                                            | Cause                                                                                                   | Action                                                                                                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 201                                               | Accepted and stored.                                                                                    | The problem is on the hub side: check the hub pull (first section).                                                                             |
| 401 with `code: unknown_install`                  | The install id was never registered, or was registered from a key the hive no longer has.               | The hive registers again on its own; if it keeps happening, check the hive's stored install key.                                                |
| 401 `unauthorized`                                | Bad signature, missing signed headers, or a timestamp more than 5 minutes from the relay clock.         | Check the hive host's clock (NTP) first.                                                                                                        |
| 401 `replayed request`                            | A nonce was reused.                                                                                     | A client retry bug on the hive side; file it on hivecommons/hive.                                                                               |
| 409 `install_id is registered to a different key` | The hive lost its key and kept its install id. An install id can never move to a new key.               | The hive must generate a new install id and register again. Do not delete the `install/` record to "fix" it; that would allow a takeover.       |
| 429 on `nps`                                      | Over 1 submission per client IP per 24h, or 10 per install per 24h, or 100 live nonces per install.     | Expected; nothing to do. Hives behind one NAT share the per-IP limit.                                                                           |
| 429 on `nps-register`                             | Over 3 new registrations per client IP per 24h, or the global cap of 500 new registrations per UTC day. | If many unrelated hives hit it at once, the day cap is likely exhausted; it resets at 00:00 UTC. Do not raise the cap to clear a single report. |
| 413 / 400                                         | Body too large or invalid (score outside 1-4, feedback over 500 characters, bad hive id).               | A hive-side bug; file it on hivecommons/hive.                                                                                                   |

## 500 responses

The relay never logs request data on a 500. A thrown error emits two
single-line JSON records for the failed request: `nps relay: internal error:`
(with `route`, `method`, `status` and the error class names in `error`) and the
`nps relay request` line; both carry the same `requestId`, so search the
function log for that value to pair them under concurrent invocations. (A
defensive path that fails to commit a submission answers 500 with only the
request line and no internal-error record.) Every 500 response carries that
`requestId` back to the caller — as a `requestId` field in the JSON body and
on the `x-hive-request-id` header, like every relay response — so a hive
reporting the failure can cite the id that pairs the lines for you. Several
500s in a row usually mean Netlify Blobs is failing or a deploy broke the
function.

1. Check the Netlify status page and the site's Blobs usage.
2. If the 500s started with a deploy, restore the previous deploy with
   [site-rollback.md](site-rollback.md). A deploy whose smoke check fails with
   `404` on `/api/nps/pending` is live without the `nps` function — the smoke
   check runs after the deploy, so every relay route answers 404 in production;
   roll back or redeploy rather than debugging the relay.
3. Otherwise fix forward in a DCO-signed PR (`git commit -s`).

Do not loosen a rate limit, the clock skew window or the body caps to make an
incident go away; each one bounds what an unauthenticated caller can do.
