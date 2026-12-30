# Runbooks

Start here when the docs site (docs.hivecommons.dev) is broken after a deploy.

| Symptom                                                                                                             | Runbook                                          |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| A deploy shipped broken pages, missing content, or a failed build is blocking updates                               | [site-rollback.md](site-rollback.md)             |
| A docs API alert (`DocsApiHealthzFailing`, `DocsApiHighErrorRate`, `DocsApiSlowRequests`) is firing                 | [api-alerts.md](api-alerts.md)                   |
| Hives report NPS responses not arriving, the hub cannot pull from `/api/nps`, or the hub pull secret needs rotating | [nps-relay.md](nps-relay.md)                     |
| `/skins` pages say "Live ... unavailable", or sign in, votes, ratings or publishing fail on the skins storefront    | [skins-storefront.md](skins-storefront.md)       |
| The meetings page is missing a recording, or **Refresh meeting recordings** fails                                   | [meeting-recordings.md](meeting-recordings.md)   |
| A page synced from a project repo is stale or gone, or **Refresh docs/content mirrors** fails                       | [docs-mirror-refresh.md](docs-mirror-refresh.md) |
| The changelog fragment gate fails (`npm test`), or `CHANGELOG.md` needs a rolled-up section                         | [changelog-rollup.md](changelog-rollup.md)       |
| The Kapa **Ask AI** widget is missing, must be disabled during a Kapa outage or CSP incident, or needs setup        | [kapa-widget.md](kapa-widget.md)                 |
| An incident is resolved and needs a blameless postmortem                                                            | [postmortem-template.md](postmortem-template.md) |

## Claims tests

Every runbook in this directory is pinned to the code it describes by a
claims test that runs in the CI test job (`.github/workflows/vitest.yml`):
the test asserts the checkable facts the runbook states — workflow names
and triggers, alert names and thresholds, script paths, env var names, log
strings — against the file that defines them, so the next change to the
deploy, the alerts or the relay fails the build instead of drifting
silently (hivecommons/docs#966; the earlier drift in #765, #870 and after
#890 was all found by hand).

- [site-rollback.md](site-rollback.md) —
  `src/__tests__/runbooks/site-rollback.consistency.test.ts`
- [api-alerts.md](api-alerts.md) —
  `src/__tests__/runbooks/api-alerts.consistency.test.ts`
- [meeting-recordings.md](meeting-recordings.md) —
  `src/__tests__/runbooks/meeting-recordings.consistency.test.ts`
- [docs-mirror-refresh.md](docs-mirror-refresh.md) —
  `src/__tests__/runbooks/docs-mirror-refresh.consistency.test.ts`
- [changelog-rollup.md](changelog-rollup.md) —
  `src/__tests__/runbooks/changelog-rollup.consistency.test.ts`
- [nps-relay.md](nps-relay.md) — `netlify/nps-relay/runbook.consistency.test.ts`
- [skins-storefront.md](skins-storefront.md) —
  `src/__tests__/skins/runbook.consistency.test.ts`
- [kapa-widget.md](kapa-widget.md) —
  `src/__tests__/runbooks/kapa-widget.consistency.test.ts`

`src/__tests__/monitoring-alerts.consistency.test.ts` guards the alert
rules in `monitoring/docs-api-alerts.yml` against the metrics registry and
the runbook anchors. `postmortem-template.md` is a template, not a
procedure, so it has no claims test.

When you add or edit a runbook, extend its claims test in the same PR: pick
the facts an operator would act on — the workflow to run, the log line to
grep for, the limit that decides urgency — and assert them against the
source file, the way the tests above do.
