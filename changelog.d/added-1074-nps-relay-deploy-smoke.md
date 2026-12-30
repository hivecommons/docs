- The production deploy smoke check now probes the NPS relay: an
  unauthenticated `GET /api/nps/pending` must return `401`, so an unset or
  malformed `NPS_RELAY_HUB_SECRET_SHA256` (503) or a missing `nps` function
  (404) fails the deploy instead of silently evicting unpulled responses
  (hivecommons/docs#1074).
