# Runbooks

Start here when the docs site (docs.hivecommons.dev) is broken after a deploy.

| Symptom                                                                                                             | Runbook                                          |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| A deploy shipped broken pages, missing content, or a failed build is blocking updates                               | [site-rollback.md](site-rollback.md)             |
| A docs API alert (`DocsApiHealthzFailing`, `DocsApiHighErrorRate`, `DocsApiSlowRequests`) is firing                 | [api-alerts.md](api-alerts.md)                   |
| Hives report NPS responses not arriving, the hub cannot pull from `/api/nps`, or the hub pull secret needs rotating | [nps-relay.md](nps-relay.md)                     |
| `/skins` pages say "Live ... unavailable", or sign in, votes, ratings or publishing fail on the skins storefront    | [skins-storefront.md](skins-storefront.md)       |
| An incident is resolved and needs a blameless postmortem                                                            | [postmortem-template.md](postmortem-template.md) |
