# Changelog

All notable user-visible changes to docs.hivecommons.dev are documented in
this file. The format is based on Keep a Changelog; each dated section is
rolled up from `changelog.d/` fragments by `npm run rollup-changelog`
(see `changelog.d/README.md` and `runbooks/changelog-rollup.md`).

## [2026-12-31]

### Added

- `CHANGELOG.md` now exists: the 230 `changelog.d/` fragments accumulated
  since #253 are rolled up into a dated Keep-a-Changelog section, and
  `npm run rollup-changelog` (`runbooks/changelog-rollup.md`) assembles future
  fragments into new sections and deletes the ones it consumed. `npm test`
  now fails once more than 25 unconsumed fragments accumulate, so the
  user-visible change record can no longer fall indefinitely behind the
  changes that ship (hivecommons/docs#1019).
- The NPS relay's request log line and internal-error line now share a short
  `requestId`, and the internal-error line is single-line JSON with route,
  method and status, so a 500 can be joined to its request
  (hivecommons/docs#1020).
- The NPS relay now logs the verified `installId` on `nps` and `nps-register`
  request lines and lists the evicted entries' `installIds` (up to 10) on the
  `nps relay evicted unpulled entries` line, so an operator can trace one
  hive's submission across the hive, relay and hub (hivecommons/docs#1021).
- The Kapa.ai "Ask AI" widget's only switch, the build-time
  `NEXT_PUBLIC_KAPA_WEBSITE_ID` Netlify variable, is now documented: the
  README Development section names it, and `runbooks/kapa-widget.md` covers
  enabling, disabling (Kapa outage or CSP incident) and verifying the widget,
  pinned by a claims test like every other runbook
  (hivecommons/docs#1031).
- The repository README now documents the site's build-time environment
  variables (`NEXT_PUBLIC_BRANCH`, `NEXT_PUBLIC_BASE_URL`, `HIVE_DOCS_PATH`)
  in a "Build-time environment variables" list under Development, and a new
  consistency test fails a PR that reads a `process.env.*` variable under
  `src/` without accounting for it, so a variable cannot be added
  undocumented (hivecommons/docs#1032).
- The `search index skipped unreadable pages` line now lists the skipped
  pages themselves (up to 10 `project/path` values, alongside the existing
  `count`), so an operator can fix the missing nav files without
  reproducing the index build locally; the site-rollback runbook step and
  its claims test pin the new field (hivecommons/docs#1045).
- The production deploy smoke check now probes the NPS relay: an
  unauthenticated `GET /api/nps/pending` must return `401`, so an unset or
  malformed `NPS_RELAY_HUB_SECRET_SHA256` (503) or a missing `nps` function
  (404) fails the deploy instead of silently evicting unpulled responses
  (hivecommons/docs#1074).

### Changed

- The ESLint gate now fails on any warning: `npm run lint` runs with
  `--max-warnings 0`, taking the interim `--max-warnings 68` ratchet from
  hivecommons/docs#1059 to zero by clearing the 68 warnings it still allowed —
  stale `eslint-disable` directives and unused imports removed,
  `no-explicit-any` turned off for `src/__tests__/**` test doubles, and the
  intentional `<img>` uses and hover-only dropdown wrappers now carry inline
  disables that state the reason (hivecommons/docs#1050).

### Fixed

- `npm run sync-sibling-docs` now warns (and raises a GitHub Actions annotation
  on the run) when a Spek style replacement no longer matches the current
  upstream Spektacular prose, instead of silently skipping the rotted pair
  (hivecommons/docs#1017).
- The navbar GitHub stats now show "–" until live shields.io data loads, and keep it if the fetch fails, instead of showing made-up star/fork/watcher counts (hivecommons/docs#1027).
- Links in synced Hive pages to `inception.md` now open that page on GitHub, not the unrelated Inception API reference page that has the same file name, so their section anchors work again (hivecommons/docs#1028).
- Setting `DOCS_SYNC_FETCH_TIMEOUT_MS` to a value that is not a positive
  integer of milliseconds now prints a warning naming the rejected value and
  the 30s default actually used, instead of silently falling back to it
  (hivecommons/docs#1030).
- The `runbooks/site-rollback.md` triage section no longer lists
  `sync-widget-sources.ts` and `sync-skin-goldens.ts` among the syncs that
  catch their own failure and exit 0: both exit 1 on HTTP errors (a widget
  missing at the pinned ref, any non-2xx fetch), so on Netlify they do raise
  the `Docs sync fell back` annotation. The runbook's claims test now pins
  that split so the enumeration cannot drift again (hivecommons/docs#1041).
- The `Refresh docs/content mirrors` workflow no longer says in its source
  comment that the syncs fetch `hivecommons/hive@v5`: they have fetched `v6`
  since the docs source retarget in #932. A claims test now asserts the
  workflow comment and the `sync-hive-docs.ts` default branch stay in sync,
  so a future retarget cannot leave the comment behind again
  (hivecommons/docs#1042).
- The meeting-recordings runbook no longer presents the Netlify build hook as the daily site rebuild; it names dispatching `deploy-production.yml` as the way to republish (#1046).
- The `Refresh docs/content mirrors` workflow's source comment no longer
  omits Buzzsaw and Quorum from its two project lists: both have been
  synced into `docs/content/` daily since #982, and an operator reading a
  failed run was told those mirrors were covered elsewhere. The workflow's
  claims test now pins both lists to `PROJECTS` in
  `scripts/sync-sibling-docs.ts`, so the next project addition cannot
  leave the comment behind again (hivecommons/docs#1047).
- The README "How content is sourced" section now documents
  `DOCS_SYNC_FETCH_TIMEOUT_MS` (30s default, a positive integer of
  milliseconds), so the section the "Build-time environment variables"
  subsection points at as the list of content-sync variables names every
  `DOCS_SYNC_*` knob instead of leaving the sync fetch timeout documented
  only in CONTRIBUTING.md (hivecommons/docs#1048). A consistency test now
  fails a PR that reads a new `DOCS_SYNC_*` variable under `scripts/`
  without naming it in that section.
- The Spek style-replacement tables for the Spektacular README and its two
  tutorials no longer carry the 63 entries (22 readme, 35 getting-started,
  6 unknown-criteria) whose upstream prose was reworded to use the Spek
  nickname natively, so production deploys stop raising a standing wall of
  "style replacement no longer matches upstream" annotations that buried the
  `Docs sync fell back` signals the rollback runbook triages on
  (hivecommons/docs#1049).
- `npm run lint` now fails when ESLint reports more than 68 warnings
  (`--max-warnings 68`), so warn-severity rules can no longer accumulate
  unnoticed; lower the cap as existing warnings are fixed
  (hivecommons/docs#1050).
- The daily **Refresh docs/content mirrors** pull request body no longer ends
  `Refs #496`: the hive supersession sweep read that as a claim on the
  long-closed drift issue and closed each day's resync PR unmerged while the
  workflow stayed green, so the committed mirrors under `docs/content/` — the
  production rollback fallback — silently stopped updating. The
  `docs-mirror-refresh` runbook now covers recognizing and recovering from a
  refresh PR closed unmerged (hivecommons/docs#1069).
- The GitHub Agentic Workflows reference (`.github/aw/github-agentic-workflows.md`)
  renders as documentation again: a stray four-backtick fence swallowed 374
  lines of the `jobs:`, `engine:` and `safe-outputs:` schema reference into one
  unlabeled code block (hivecommons/docs#1073).
- `npm run lint:md` and the Markdown Lint workflow now also cover
  `.github/**/*.md`, so markdown under `.github/` is checked by the same
  markdown lint as the rest of the repository and this corruption class is
  caught before merge (hivecommons/docs#1073).
- Authored pages no longer link the Hive repository at the frozen `v5`
  branch while the site serves and syncs `v6`: the community intro, the join
  page, the integrations page, the governor reference and the Spektacular
  runs guide now link this site's own pages for sandbox isolation, OpenBao,
  upstream watch, governor thresholds and the Spektacular stage runner, and
  `ADOPTERS.md` and unsynced Hive files at `v6`; the Spektacular runs guide's
  "which Hive" note now names `v6` (hivecommons/docs#1081). A new claims
  test fails when an authored page links any non-current Hive version
  branch, so the next retarget cannot leave frozen-branch links behind
  again.
- The site-rollback runbook's post-restore verification step no longer tells
  on-call that a 404 URL renders `public/404.html`, which production never
  serves as an error page; it now names the branded not-found page
  (`NotFoundUI`) that a root 404 URL actually renders, so the acceptance
  check can be executed as written (hivecommons/docs#1083).
- All prebuild sync fetches now retry transient failures (HTTP 5xx/429/408
  and thrown network errors) with a doubling backoff, not just the hive and
  sibling-project doc syncs (hivecommons/docs#1087). A sub-second CDN flake
  from `raw.githubusercontent.com` could previously fail the whole Build job
  — or silently skip a skin schema/goldens/widget/catalogue refresh or the
  meeting-recordings refresh — with no automatic re-run. The retry count is
  tunable via `DOCS_SYNC_TRANSIENT_RETRIES` (default 5 retries after the
  first attempt, ~15.5s in total; `0` fails on the first attempt).

### Security

- The `/docs` Content-Security-Policy now sets `object-src 'none'` explicitly
  instead of inheriting `default-src 'self'`, and the baseline tests pin it
  (hivecommons/docs#1058).
- The development tree no longer locks `qs` 6.15.1 and `minimatch` 10.2.6
  under `@stryker-mutator/core`: the scoped overrides now force `minimatch`
  `^11.0.25` and `typed-rest-client`'s `qs` to `^6.17.1`, clearing the six
  published advisories against those versions (GHSA-4mjr-xmp4-gh2g and
  others); `npm audit` on the lockfile now reports no advisories
  (hivecommons/docs#1076).

## [2026-12-30 — initial roll-up]

### Added

- Published the Hive dashboard section help page, the dashboard glossary and
  the labels and control signals reference under a new "Dashboard" sidebar
  group (hivecommons/docs#253).
- `netlify.toml` is now covered by the vitest gate (hivecommons/docs#332): every
  project in `src/config/versions.ts` must have its `/docs/<id>` and
  `/docs/<id>/` landing redirects, stale or duplicate `/docs/*` rules fail, and
  re-adding the documented catch-all `/*` 404 rule fails the PR instead of
  taking the deployed site down.
- ADRs 0018–0020 and 0022–0024 from hivecommons/hive v5 are now synced to the docs site
  (`/docs/hive/adr/…`) instead of linking out to GitHub (hivecommons/docs#358).
- The dibs docs now include the Roadmap, Credit-wall API and MCP registry pages, synced from the dibs repo (hivecommons/docs#441).
- `llms.txt` now lists the community meetings page and the mailing list,
  Discord and meeting-recordings links in its Community section
  (hivecommons/docs#484), matching the sidebar and the Join Hive Commons page.
- Added a Crux section to the docs site (`/docs/crux/`), synced from `hivecommons/crux`, with sidebar, footer, llms.txt and project-list entries (hivecommons/docs#489).
- The Hive trust levels vs Copilot assisted permissions page is now mirrored at
  `/docs/hive/copilot-permissions-comparison` and listed in the Security
  sidebar (hivecommons/docs#501).
- The docs site now links the Hive Commons Twitch live stream
  (https://www.twitch.tv/hivecommons) in the footer Community column, the Join
  Hive Commons page, `llms.txt` and the issue-template contact links, matching
  hivecommons/hive#15637 (hivecommons/docs#578).
- Site footer now carries the LF/CNCF Sandbox notice, with the Apache 2.0 licence statement and security contact
  (hivecommons/docs#595).
- Docs site now syncs and lists the rationguard roadmap, matching the existing pattern for hotshot, pluk, and dibs
  (hivecommons/docs#601). The roadmap was added upstream in hivecommons/rationguard#409 and is now discoverable under `/docs/rationguard/roadmap`.
- `scripts/sync-hive-docs.ts` now reports file-list drift after every sync:
  upstream `src/docs/<dir>/*.md` pages next to synced pages, and `src/docs`
  pages that synced pages link to, that are missing from the list (now in
  `scripts/sync-hive-docs.files.json`). It is report-only in builds (stdout and
  `$GITHUB_STEP_SUMMARY`, exit 0); `SYNC_HIVE_DOCS_HEAL=1` or `--heal` appends
  the drift to the list and syncs the new pages. Intentional omissions go in
  `scripts/sync-hive-docs.unsynced-allowlist.txt` (hivecommons/docs#612).
- The "What is Hive Commons?" page now answers "Who already runs Hive?" and links Hive's ADOPTERS.md from its FAQ and "Where next" list (#622).
- The "What is Hive Commons?" page links the "How Hive works" video on the
  Hive Commons YouTube channel, under "What Hive is" and in "Where next"
  (hivecommons/docs#634).
- `llms.txt` now links Hive's ADOPTERS.md and the "How Hive works" video in
  its Community section (hivecommons/docs#659), matching the What is Hive
  Commons page, and a test keeps every community link in place.
- `CONTRIBUTING.md` now points newcomers at the `good first issue` and `help wanted`
  labels, the documentation-issue and feature-request forms, Discord and the
  community meeting, and the issue chooser links the community meeting
  (hivecommons/docs#702).
- The Hive docs now include a Forgejo page (Integrating with Hive), synced from hivecommons/hive#19674, and the Supported integrations page has a Forges section with the official Forgejo logo (Caesar Schinas, CC BY-SA 4.0). Forgejo is marked partial, in progress until hivecommons/hive#19494 closes.
- Added `runbooks/nps-relay.md` (hivecommons/docs#807) for the NPS relay at `/api/nps`: hub pull
  failures that silently drop responses past the 1000-entry window, hub pull
  secret rotation, and what each status code means for a hive.
- The NPS relay now logs an error-level `nps relay evicted unpulled entries`
  line with a `count` when a new submission pushes responses the hub has not
  pulled out of its 1000-entry window (hivecommons/docs#810). Before, those responses were dropped
  with no trace in the function log.
- Skins section: the navbar, footer and Hive sidebar link to the skins design
  record (ADR-0102), synced from hive `v6`. `scripts/sync-hive-docs.files.json`
  entries accept an optional per-page `ref`, so v6-only pages sync from `v6`
  while everything else stays on the default branch. Pages under `/skins/*`
  get the site CSP with `frame-src https://hive.hivecommons.dev` added for the
  hub skin preview (hivecommons/docs#833).
- Added the Hive skins marketplace storefront at `docs.hivecommons.dev/skins` (hivecommons/hive#22969): a gallery with
  filters and sorts, skin detail pages with live preview, ratings, votes, reviews, versions with release channels and
  verified-install digests, remix trees, a web Skin Studio and submit flow with hub sign-in, creator profiles with badges,
  a leaderboard, and a JSON schema reference shared with the hive skins package via a pinned v6 sync
  (hivecommons/docs#836, #837, #838, #839, #840).
- Added `runbooks/skins-storefront.md` (hivecommons/docs#853) for the `/skins`
  storefront when the hub marketplace API is down, the hub origin and the
  `/skins` CSP disagree, or the hub's response shape drifts from the
  storefront client.
- The API routes and generated endpoints now get runtime coverage: the PR
  build workflow serves the production build with `next start` and asserts
  `/api/healthz`, `/sitemap.xml`, `/robots.txt`, `/api/search` and
  `/api/metrics` answer before merge, and the post-deploy smoke check asserts
  the same routes on the production host before a deploy counts as healthy
  (hivecommons/docs#929). A regression that only shows up when the routes run
  inside the real server runtime now fails CI instead of surfacing as
  user-facing breakage.
- The skins storefront now logs one line for each failed read of the hub's
  marketplace API, with the read name and the HTTP status or error class.
- The rollback and API-alerts runbooks are now pinned to the code they describe
  by claims tests in the vitest gate (hivecommons/docs#966), joining the nps-relay
  and skins storefront ones; `runbooks/README.md` documents the gate and when to
  extend it.
- Added Buzzsaw (`/docs/buzzsaw`) and Quorum (`/docs/quorum`) sections to the
  docs site, synced from `hivecommons/buzzsaw` and `hivecommons/quorum`, with
  sidebar, footer, redirect and `llms.txt` entries (hivecommons/docs#981).
- Sync Hive ADR 0025 (central stage engine) to the docs site and list it in the ADR nav.
- Sync Hive ADR 0026 (sandbox runtime selection) to the docs site and list it in the ADR nav (#550).
- Add a "The agent Terminal window" page documenting how to copy and paste from the dashboard's browser terminal (hivecommons/hive#9941).
- Added a runbook for the docs API alerts and a `runbook_url` annotation on each alert rule in `monitoring/docs-api-alerts.yml`.
- Built-in skins now appear in the `/skins` gallery from a synced manifest, and the widgets gallery lists all seven focused widgets (including the new activity-detail panel) with site-hosted downloads synced from hive.
- `npm test` now fails on a `changelog.d/` fragment whose filename is not `<category>-<slug>.md` (category one of added/changed/deprecated/removed/fixed/security) or whose body is empty, not a `- ` bullet list, or missing its trailing newline, and `changelog.d/README.md` documents the format.
- Add end-to-end tests for `scripts/check-internal-links.ts` `main()` (flat route collection, nav-alias registration with content-root fallback, inline/reference link resolution, asset/anchor skipping, broken-link report and exit code).
- Default page: new "Contributor relay" section on donated compute/tokens, no secrets shared, no forge permission changes.
- Docs site now mirrors the crux operator pages (`crux-cli`, `crux-serve`, `crux-publish`) from hive `src/docs` and lists them under the hive Operations nav, so links from the Crux README and documentation map stay on site
  (hivecommons/docs#604).
- Add Prometheus alert rules (`monitoring/docs-api-alerts.yml`) for docs API 5xx rate, `/api/healthz` failures, and p95 latency, built on the existing bounded `docs_api_*` metrics.
- Add tests for the docs root layout's site-wide `metadata` export (canonical, Open Graph/Twitter parity, robots, keywords) and the schema.org JSON-LD graph it embeds (Hive, Spektacular, Hive Commons sponsors).
- Add behavior tests for the DocsNavbar command palette (Ctrl/⌘K toggle, arrow-key and Enter result navigation, debounce, blank-query reset, API error recovery, backdrop/Escape teardown) and the shared `useHoverDropdown` hover-menu lifecycle.
- A docs page whose MDX fails to compile now logs one line naming the content
  file and the compiler message. The page still falls back to its raw source;
  `runbooks/site-rollback.md` says how to follow up.
- Add behavior tests for the DocsSidebar component (mount-time collapse state, folder and project row toggles, scroll offset throttling).
- Add unit tests for DocsSourceActions: synced-source edit URL rewriting and rejection of non-GitHub sources, shared-config edit-base override and validation, path sanitisation, and the compact variant.
- Record `/api/healthz` request count, status class, and duration in the existing bounded `/api/metrics` registry so readiness failures can be alerted on.
- The Hive integrations page gains an "Isolation and secrets" section with OpenShell, Agent Substrate, OpenBao, the built-in keystore, Podman and Kubernetes, using each project's own logo (hivecommons/hive#18217).
- Hive **Workflows** section gains "DAG workflows", the reference for
  authoring a DAG of agent steps that hive runs itself (spec, `depends_on`
  fan-out and fan-in, validation, execution, retries and `on_failure`, and a
  worked example), listed next to the GitHub Actions and Tekton import guides
  as an equal option. The workflows overview, both import guides, the task
  workflows guide and the task workflows design are refreshed from
  `hivecommons/hive` `src/docs/`.
- Publish the Hive dashboard UI map and the guides linked from dashboard settings, including hub onboarding, deployment, and review evidence.
- Published the Hive dashboard page reference, Dashboard settings explained,
  Hosted Hive Hub onboarding, Self-hosted hub deployment and Data collection
  and telemetry pages, which the dashboard help links and the Ask AI answers
  rely on. Hive design records and ADRs now carry a hidden
  `data-docs-kind="design-record"` marker so the Kapa source can exclude them,
  and the remaining unsynced design records are listed as deliberate
  omissions. Corrected the CNCF Sandbox acceptance date to September 2026
  (hivecommons/hive#19182).
- Publish Hive's third-party Integration guide (work-source providers, Clanker/Flue-style interface, Spektacular project inception) under a new "Integrating with Hive" nav section, synced from `hivecommons/hive` `src/docs/`.
- The Hive docs now include a Kick refusals page (Operations section), synced from hivecommons/hive#18695, explaining `kick_refusal` and every reason a kick is refused.
- Hive **Workflows** section gains "Task workflows" (the user guide, with a
  worked regression pipeline) and "Task workflow notifications" (signed run
  and step notifications), and Reference gains "Task workflows design", all
  synced from `hivecommons/hive` `src/docs/`. The workflows overview and
  import guides are refreshed: task workflows are available, and an imported
  pipeline can become a task workflow draft.
- Sync the Hive "GitHub webhooks and the hub relay key" page (hosted relay key setup, self-hosted secret setup, and the 503 "no secret configured" fix) into the docs site and link it under Hive > Operations.
- Hive sidebar gains a **Workflows** section: "Workflows in hive" (lifecycle
  models, imported CI pipelines, DAG task workflows), "Importing GitHub
  Actions workflows" and "Importing Tekton pipelines", synced from
  `hivecommons/hive` `src/docs/workflows/`.
- Optional Kapa.ai "Ask AI" widget on the docs pages, off by default. It loads only when
  `NEXT_PUBLIC_KAPA_WEBSITE_ID` (the public integration ID) is set at build time, and the
  Content-Security-Policy gains the Kapa hosts only in that case.
- `llms.txt` now links the introduction page of every documented project
  (Hive, hotshot, pluk, rationguard, promptargs, dibs, Spektacular) and the
  community pages, so LLM crawlers can find all seven projects' docs.
- Add tests for the localized root layout `src/app/[locale]/layout.tsx` (per-locale metadata/canonical/Open Graph locale mapping, unknown-locale 404 guard, `<html lang>`, font variables, provider stack).
- Add in-process tests for the Netlify NPS relay entry point `netlify/functions/nps.mts` (route list, strong-consistency store, hub-secret env var, client-IP precedence for rate limiting).
- Emit one bounded structured log line per NPS relay request (route, method, status, duration) so rate-limit and auth rejections are visible in Netlify function logs.
- Add in-process tests for the prebuild scripts `scripts/generate-shared-config.ts` and `scripts/update-meeting-recordings.ts` so coverage attributes them (previously only exercised through a spawned `tsx` child), and ratchet the Vitest coverage thresholds.
- Document Hive's public, read-only Knowledge MCP endpoint and publish the Hive environment variable reference in site navigation.
- Quorum, the Hive Commons meeting MCP server, is now listed with the other
  projects in the What is Hive Commons Projects table, the README and
  `llms.txt`, linking its repository and the Hive meetings guide.
- Add contributor and community links to the repository README.
- The scheduled refresh workflows' `REQUIRED_CHECK_WORKFLOWS` lists are now
  covered by the vitest gate: every listed CI workflow must exist and declare
  `workflow_dispatch` (so `gh workflow run` on the bot PR branch is accepted)
  and `pull_request`, and both refresh workflows must list the same checks.
- Add an OpenSSF Scorecard workflow (SARIF upload, published results) and an npm audit workflow that runs on PRs, pushes to main and weekly. The audit gate (`scripts/npm-audit-gate.ts`) fails on high/critical production advisories unless they are acknowledged with a reason and expiry in `.github/npm-audit-exceptions.json`.
- `/api/search` now logs one `search index skipped unreadable pages` error line,
  with the number of distinct files, when nav pages have no readable source
  file. Those pages were left out of search silently while the route answered
  200; `runbooks/site-rollback.md` says how to follow up.
- Publish Hive's first-time operator security guide under Security, synced from `hivecommons/hive@v5`, and keep links to it from the Introduction and Security model pages on the documentation site.
- Add a docs site rollback runbook under `runbooks/` covering Netlify deploy restore and fix-forward steps.
- Add end-to-end tests for `scripts/sync-hive-docs.ts` `main()` (canonical header, `target` renames and nested output dirs, link rewriting + legacy-branding scrub + fence normalisation, `HIVE_DOCS_*` overrides, fetch-failure exit).
- Sync and link `pluk` and `hotshot` `ROADMAP.md` on docs.hivecommons.dev.
- Add end-to-end tests for `scripts/sync-sibling-docs.ts` `main()` (required/optional page handling, link rewriting, `*_DOCS_REF` overrides, MDX asset copying and traversal guard) and unit tests for `introduceSpekStyle`.
- The widgets gallery now explains exactly how to connect a widget to a hive — where to find the hive URL, how to export a read-only widget token (Settings → Widgets → Export token), and which two constants (HIVE_URL, WIDGET_TOKEN) to set in the downloaded file.
- Add widget submission flow to /skins/submit: users can now submit Übersicht widgets (.widget.jsx) alongside skins. The flow includes client-side static validation (empty HIVE_URL/WIDGET_TOKEN constants, refreshFrequency export, default React component, no non-Hive fetch, no secrets, no dangerouslySetInnerHTML/eval), a preview step with optional image upload, and submission via a prefilled GitHub issue on hivecommons/hive. The /skins/widgets gallery page gains a "Submit your widget" CTA linking to /skins/submit?type=widget.
- Added Übersicht desktop widgets gallery at `/skins/widgets` showcasing five widgets (activity, cost, governor, contributors, customers) with SVG previews, GitHub source links and site-hosted download links; sync script `scripts/sync-widget-sources.ts` copies widget sources from hivecommons/hive at the pinned skin-schema ref into `public/widgets/download/` wired into prebuild

### Changed

- The Hive docs sync default ref moved from `v5` to `v6`, the branch that has owned the `stable` release channel since 2026-11-07, so the published site documents the code `stable`-channel operators run (hivecommons/hive#26042, the same move the v4→v5 cutover made in hivecommons/docs#13). The version selector now offers v6 (Latest), v7 (Edge) and the frozen v5/v4 lines, and the two pages that exist only on v5 (ADR-0029, working-alongside-hive) keep syncing via a pinned `ref`.
- The daily meeting-recordings refresh PR is now opened with a GitHub App
  token when `MEETING_REFRESH_APP_ID` / `MEETING_REFRESH_APP_PRIVATE_KEY` are
  provisioned, so `Lint and build` and `npm audit` run on its head SHA
  (hivecommons/docs#296). Until then it falls back to `GITHUB_TOKEN`.
- The daily meeting-recordings refresh workflow no longer needs a GitHub App
  (`MEETING_REFRESH_APP_ID` / `MEETING_REFRESH_APP_PRIVATE_KEY`). After pushing
  the PR branch it dispatches Build, TypeScript & Lint Check, Vitest and npm
  audit on that branch via `workflow_dispatch`, so the required status checks
  land on the head SHA even though the PR is opened with `GITHUB_TOKEN`
  (hivecommons/docs#335, hivecommons/docs#337).
- The Internal Links CI gate now re-syncs sibling-project docs (new
  `sync-sibling-docs` npm script) before checking links, with the same
  non-fatal offline fallback as the Hive sync, so a link regression inside a
  re-rendered sibling page (e.g. an upstream README now pointing at a page
  that no longer exists) is caught on the PR instead of after merge
  (hivecommons/docs#413). A sync source that is itself missing upstream is
  not gated here: the fallback keeps the committed snapshot and the gate
  stays green.
- The "What is Hive Commons?" family table and the "Join Hive Commons" page now
  name Crux alongside the other Hive Commons projects (hivecommons/docs#509).
- The "What is Hive Commons?" page now says Hive Commons is a CNCF Sandbox
  project, linking the TOC vote (cncf/sandbox#516) and the onboarding issue
  (cncf/sandbox#545), instead of pointing to the Sandbox "application"
  (hivecommons/docs#575).
- The docs-content double-brace test now derives its `config.*` macro allowlist
  from the template variables page.tsx substitutes (hivecommons/docs#648)
  instead of keeping a hand-copied list that could drift.
- Refresh the Hive integrations page with current backend support tiers, OpenHands, inference gateways, and related ecosystem positioning.
- Default page: list Codex and Antigravity (replacing the retired Gemini CLI) among the agent CLIs Hive drives.
- Bring `scripts/` and `netlify/` into the Vitest coverage gate and ratchet the thresholds (lines 68→78, functions 65→79, branches 54→74, statements 67→77) to match measured coverage.
- Show Crux beside Hive in project navigation and explain when to use each, with Crux visible without expanding the secondary-project list.
- Moved the Dashboard UI map into the Dashboard sidebar group so people can find the words on screen next to the section guides (hivecommons/hive#19182).
- A production deploy that keeps committed content because a docs sync step
  failed (exited non-zero) now shows a `Docs sync fell back` warning
  annotation on the Actions run, instead of only a line in the build log.
  Syncs that catch their own failure and exit 0 still fall back without an
  annotation, so a run without one is not proof the content is fresh.
- Document the required Node.js version (22.19 or newer) in README and CONTRIBUTING (hivecommons/docs#230).
- Enforce Prettier in CI by running `npm run format:check` in the TypeScript & Lint workflow, after a one-time repository reformat.
- Move the Level 6 operating guide from the Security to the Operations section of the Hive docs navigation, completing the publication of the operator's guide.
- Every page footer (docs layout, site footer and 404 page) now shows the LF Projects legal notice
  linking to lfprojects.org/policies/, replacing the earlier Linux Foundation copyright line.
- Run ESLint over `scripts/` and `netlify/` as well as `src/` (`npm run lint`), parse `.mts` files with the TypeScript parser, and allow `console` output in those CLI/serverless entry points (#218).
- Remove dead `EditPageLink.tsx` and its test, which duplicated security-sensitive URL-validation and path-sanitization logic already live in `DocsSourceActions.tsx`.
- Remove the unreachable Legacy Components group from DocsSidebar (empty project list, uncalled renderer, dangling /docs/legacy-components link).
- Resynced the committed Hive and sibling-project mirrors (41 pages) with
  their current sources and committed ADRs 0018–0025, which were in the
  sidebar and sync list but missing from the repository.
- Fill the served Simplified Chinese locale (`messages/SC.json`, 72 → 608 keys) from the orphaned `messages/zh-CN.json` translation, keeping every existing `SC` string; `zh-CN.json`, which was never loaded, is removed.
- Run the `scripts/sync-sibling-docs.ts` `main()` tests in process instead of spawning `tsx`, so the v8 coverage gate sees `main()`, `copyAssets()` and `renderPage()` (40% → 100% lines); add converter-note and image-dedupe cases; ratchet coverage thresholds to 82 / 82 / 77 / 81.
- Follow-ups from the CNCF TechDocs analysis of Hive Commons (cncf/techdocs#424, tracked in
  hivecommons/hive#20715): the README links the org-wide GOVERNANCE.md, `llms.txt` opens with a
  one-line summary, CODEOWNERS mirrors OWNERS again (it listed a reviewer GitHub rejects for lack of
  write access), and the unused `footer.copyright` message, which still read "Hive. All rights
  reserved.", is gone from every locale.
- "What is Hive Commons?" opening reworded per community feedback: Hive Commons/Hive framing in one sentence; "Hive is a co-maintainer system … run governed agents … continuously"; bold on "Agents do the chores, while you decide what matters."
- "What is Hive Commons?" FAQ: the AI-reviewer answer now says Hive also ships a Reviewer agent (advisory, never merges) rather than claiming Hive is not a reviewer.
- Rewrote the Hive Commons landing page with a plain-language Hive introduction, hub/spoke explanation, and project-fit FAQ.
- "What is Hive Commons?" now spells out ACMM as the AI Codebase Maturity Model on first use and links the paper.
- Toned down the widget card call to action: download is a quiet outlined button and the source is a plain link, rather than a bright filled button.
- `/skins/widgets` leads with the widget gallery again: the long install, credential and update instructions are now three collapsed-by-default `<details>` sections, one each for macOS Übersicht, GNOME Shell and KDE Plasma, and a card's GNOME or KDE download link opens the collapsed section that holds its anchor.
- `/skins/widgets` now covers all three desktop hosts: each section gives the Übersicht, GNOME Shell 45+ and KDE Plasma 6 requirements, install and enable steps, the read-only token or per-widget key export, and the host's own update path (Übersicht self-updates in place; GNOME and Plasma are re-exported and reinstalled), with links to the Linux widget sources at a pinned v6 ref.
- `/skins/widgets`: every widget card now carries a download for each of the
  three desktop hosts. Übersicht keeps the synced `.widget.jsx` file; the GNOME
  and KDE Plasma links open that widget's own
  `GET /api/widget/export?target=gnome|kde&widget=<name>` command, because a
  Linux package carries a per-hive read-only key and so cannot be a fixed file.

### Fixed

- `CONTRIBUTING.md` no longer says `npm run sync-hive-docs` and
  `npm run sync-sibling-docs` fall back to committed content offline: both exit
  1 without network access, so offline contributors are told to run
  `npm run check-links` alone (hivecommons/docs#1005). A claims test keeps the
  sentence and the npm scripts in step.
- The meeting recordings runbook now covers a refresh run that fails after the
  feed read: opening the snapshot pull request or triggering the Netlify
  rebuild (hivecommons/docs#1010).
- `/api/search` now indexes sibling-project pages (pluk, dibs, hotshot,
  rationguard, promptargs, spektacular) at `/docs/<project>/...`, builds its
  index once per process, and caps `q` at 200 characters
  (hivecommons/docs#262).
- Redirect the bare `/docs/dibs` root to its introduction page like every other project; previously it returned 404.
- The workflow applier now accepts a `/hive approve` from a person with the maintain role (hivecommons/hive#27129). It read the legacy `permission` field, which reports maintain as `write`, so those approvals were refused.
- The workflow-applier doc page no longer documents that refusal as a live limitation that only `admin` approvals pass; maintainers no longer need to escalate a maintain-role approval to an admin.
- Fixed the "Compose a PR", "View Source" and "Open Issue" links on general-section docs pages (community, contributing, news) to target the docs repository instead of a project repository.
- `/api/search` no longer leaks image alt text as a stray `!alt` token into
  indexed content and snippets: images are stripped before links, whose
  pattern also matched the tail of `![alt](src)` (hivecommons/docs#283).
- Synced sibling-project pages (hotshot, pluk, rationguard, promptargs, dibs,
  Spektacular) now resolve `../` links against the source file, keep `?query`
  suffixes, and rewrite reference-style `[id]: target` links, matching the
  Hive docs sync (hivecommons/docs#339). Previously such links pointed at
  wrong GitHub URLs.
- `scripts/sync-sibling-docs.ts` now strips `.mdx` as well as `.md` when
  mapping a synced page to its `/docs/<project>/…` route, so links to pages
  synced as MDX no longer resolve to `/docs/<project>/<page>.mdx`
  (hivecommons/docs#355).
- Fixed `rewriteRelativeImagePaths` so `../` image references resolve inside docs/content (instead of 403) and titled images (`![alt](img.png "Title")`) no longer 404.
- The "What is Hive Commons?" family table now links dibs to its docs page
  instead of the GitHub README, and "Join Hive Commons" names Spektacular and
  rationguard among the projects that work without Hive (hivecommons/docs#366).
- `sitemap.xml` no longer lists redirect-only URLs (`/`, `/en`, `/docs` and
  `/docs/<project>`); their priority moved to the canonical targets
  (hivecommons/docs#387).
- List ADRs 0018–0024 in the hive docs sidebar and add a test that fails when the ADR sync list and sidebar navigation drift apart.
- Internal link checks now match sidebar routes, including nested Hive reference pages, and the obsolete Hive intro redirects to the synced introduction.
- Skip Netlify deploy previews for bot branches (`scanner/*`, `quality/*`, `hive/*`, `dependabot/*`) to reduce build-minute quota consumption (#419).
- Upgrade `next` to 16.4.1 so the production dependency audit gate passes (#420).
- Skip Netlify deploy previews for `sec/*`, `outreach/*`, `ops/*` and `automation/*` bot branches as well (#426).
- Bump transitive zod to 4.6.7 to clear GHSA-mrhx-c7xc-m3w5 in the production dependency audit.
- CI now rejects Bot-authored PRs whose head branch is not skipped by the Netlify
  deploy-preview ignore rule. The rule also covers `reviewer/*`, `feat/*`,
  `fix/*`, `generated/*`, and `docs-rot-*` branches (#439).
- Synced sibling-project pages now only route relative links to synced pages from the same source repository (hivecommons/docs#445). Previously a same-named path in another repo could capture the link.
- Bump transitive undici to 8.12.3 (via jsdom, dev-only) to clear GHSA-4qv8-2p9j-2685, GHSA-f72v-6w45-q472 and GHSA-xjj6-f33q-929c from `npm audit`.
- Search now keeps identifiers such as `HIVE_DOCS_REF` intact in the index, so
  they can be found by their real names (hivecommons/docs#451). Previously the
  underscores were stripped as if they were italics.
- The npm audit gate now fails when `npm audit` itself errors (registry outage, network failure) instead of passing on the error document npm writes to stdout (hivecommons/docs#459).
- Community meeting recording cards' "Watch on YouTube" link now opens that recording's own video instead of the channel page (hivecommons/docs#462).
- fix(navbar): clear the pending hide timer before rescheduling in useNavDropdowns so leaving via the menu and re-entering no longer closes the dropdown (#475).
- Evaluate npm audit advisories separately for each affected package so shared
  GHSA IDs preserve severity and package-scoped exceptions do not hide findings.
- The docs sidebar now highlights rationguard, promptargs and dibs on their own pages instead of Hive; the current project is derived from the project hrefs (hivecommons/docs#482).
- Relative links in doc pages (e.g. `[Architecture](architecture.md)`) are now
  resolved to absolute `/docs/...` routes, so they no longer 404 when a page is
  viewed at its nav-alias route such as `/docs/hive/operations/governor`
  (hivecommons/docs#487).
- `runbooks/site-rollback.md`: corrected step 3 to match `scripts/run-sync-step.ts` — sync failures fail the build (unless `DOCS_SYNC_OPTIONAL=1`, local-only); added Crux and Spektacular to the synced-project list (hivecommons/docs#493).
- Skip Netlify deploy previews for the `bot/*` lane so the daily Hive docs
  mirror resync PR no longer requests a deploy preview on every run
  (hivecommons/docs#506).
- Refresh PRs now dispatch Internal Links and Markdown Lint alongside the other
  required checks, avoiding missing checks that stall automated merges (#513).
- Floor the transitive `re2js` (pulled in by `markdownlint-cli2`) at 2.8.7 via `overrides` to clear GHSA-gg6h-894w-4m9c (#515).
- Honour every package-scoped npm audit exception when one GHSA is listed for
  several packages instead of keeping only the last entry.
- The npm audit gate documents the optional `package` exception field, treats an
  empty `package` as unscoped, and names the package in unused-exception
  warnings (hivecommons/docs#523, #524, #525).
- The navbar GitHub stats (stars, forks, watchers) now load in production:
  `connect-src` allows `https://img.shields.io` (and the production docs host
  used for `shared.json` on preview deploys), and the header test pins both
  (hivecommons/docs#532).
- `sync-sibling-docs` now removes a previously synced optional page when its
  upstream source answers 404 (hivecommons/docs#542). Previously the stale page
  stayed published indefinitely. Any other non-OK answer (rate limit, 5xx)
  still keeps the committed copy.
- `sync-sibling-docs` now also deletes the images copied for an optional page
  when it removes that page after an upstream 404 (hivecommons/docs#545),
  unless another synced page still references them. Only files under the
  project's content folder are touched.
- The Hive introduction, documentation map and landscape pages now link to the on-site Supported agents & inference engines page (/docs/hive/integrations) instead of the GitHub copy of integrations.md (#552).
- The NPS relay no longer consumes the per-IP rate slot when the per-install limit
  refuses a submission (hivecommons/docs#554).
- The NPS relay no longer consumes the per-IP registration slot when the daily
  registration cap refuses a registration (hivecommons/docs#557).
- Release NPS relay rate-limit reservations when registration or submission fails
  before commit, while retaining quotas for committed operations.
- The daily meeting-recordings refresh no longer rewrites `data/meeting-recordings.json` (and opens a PR) when only a recording's feed `updatedAt` moved (hivecommons/docs#565).
- Doc sync link rewriting and the internal-link check now skip fenced code
  blocks (hivecommons/docs#567). Markdown link examples inside code blocks are
  no longer rewritten to blob URLs or reported as broken links.
- The MDX-to-Markdown sync conversion now uses the same fenced-code-block
  rule as the other sync scripts (hivecommons/docs#569): a backtick run whose
  info string contains a backtick is no longer mistaken for a fence opener, so
  it can no longer hide a component's closing tag.
- The MDX-to-Markdown sync's link, image and brace pass now finds fenced code
  with the shared fence rule (hivecommons/docs#571), so it agrees with the
  block pass: a backtick run with a backtick in its info string, or a fence
  closed by a longer marker run, no longer hides the prose links after it
  from rewriting.
- `sitemap.xml` no longer emits a `<lastmod>` for every page: the value was always the build time because the prebuild sync rewrites each synced page, so it told crawlers every page changed on every deploy (#573).
- Relative image paths inside fenced code blocks and inline code spans are no longer rewritten to `/docs-images/`, so documented Markdown examples render as written (#587).
- `sanitizeHtmlForMdx`, `removeCommentPatterns` and the sync `rewriteMarkdownLinks` pass no longer rewrite fenced code blocks and inline code (for example `class=` shown as `className=` in published HTML examples, or a documented `[x](rel.md)` turned into a GitHub URL); a new fence-invariance test covers every markdown transform (#594).
- `withCodeProtected` drops NUL bytes before masking code spans, so a placeholder-shaped sequence in raw synced markdown is no longer expanded or rendered as `undefined` by `removeCommentPatterns` (#599).
- The hive sidebar now lists the synced "Crux durable lanes" and "Work sources"
  pages under Operations (hivecommons/docs#614). Both were served but missing
  from the navigation.
- Route sibling-project documentation reports to the project directory and use existing labels in issue forms.
- The docs renderer no longer deletes arbitrary `{{…}}` tokens, so promptargs
  blanks and `podman --format '{{.Mountpoint}}'` strings render intact
  (hivecommons/docs#642).
- Render stray `{`/`}` in prose (e.g. a Go-template `{{.Mountpoint}}`) literally instead of failing MDX compilation and dropping the whole page to the raw-text fallback.
- nps-relay: keep seen nonces for the full inclusive skew window so a replay at the exact retention boundary is rejected (#668).
- Relative images in general-section pages (`community/`, `contributing/`, `news/`) now load at project alias routes such as `/docs/hive/community/...` (hivecommons/docs#694).
- Removed 30 orphan translation keys from the de, es, fr, hi, pt, it and ja
  message bundles and added a vitest parity guard that fails when a locale
  carries a key or ICU placeholder set that `messages/en.json` lacks
  (hivecommons/docs#699). Missing translations still fall back to English.
- `/api/search` no longer indexes the "Synced from ..." provenance banner, so
  snippets start at the page's first real sentence and banner phrases such as
  "canonical source" no longer match every synced page (hivecommons/docs#705).
- Fix documentation version macros to use the main branch and avoid double-prefixed release tags (hivecommons/docs#708).
- GA4 `/g/collect` beacons to regional hosts (`region1.google-analytics.com`,
  `*.analytics.google.com`, `*.googletagmanager.com`) are now allowed in CSP
  `connect-src` (hivecommons/docs#711). Previously only `www.google-analytics.com`
  was listed, so regional beacons were CSP-blocked; same pattern as #532.
- The docs sync no longer leaves GitHub-relative links unrewritten when a synced page has a stray or mismatched backtick: inline code spans are now matched per paragraph and by backtick run length, which unbreaks the `Check internal doc links` gate on `main` (hivecommons/docs#737).
- Fixed the /skins gallery 500 and the reviews/leaderboard pages by adapting the storefront client to the hub's shipped marketplace API shape (skins array, flat stats, wrapped reviews, leaderboard derived from the installs-sorted catalogue).
- Fixed the `/skins/widgets` gallery linking to five widget files that hive does not ship: it now lists only `hive-status.widget.jsx`, pinned to hive v6.157.0 (`HIVE_WIDGET_PINNED_REF`), and `scripts/sync-widget-sources.ts` now fails when a linked widget is missing at the pinned ref instead of warning
- The /skins Studio and submit flow no longer reject `spec.charts` or
  `spec.layouts.*.*.widgets` in a skin (hivecommons/docs#850). The skin schema
  pin moved from v6.143.0 to v6.164.5, and a new test fails when the schema
  uses a keyword the browser validator does not implement.
- The prebuild syncs for the skin schema, widget sources and built-in skins keep the committed artifacts when the build environment has unreliable egress, so a Netlify build no longer fails on a catalogue refresh (missing local artifacts and 404s still fail).
- The skins storefront's live preview and its session, vote, rating, report
  and publish actions now work on locale-prefixed URLs such as `/en/skins` and
  `/de/skins/<owner>/<slug>` (hivecommons/docs#857). Previously only bare
  `/skins/*` URLs got the storefront's Content-Security-Policy, so the browser
  blocked those calls elsewhere.
- Production deploys now run from GitHub Actions instead of Netlify's Git
  integration (hivecommons/docs#871). The workflow builds with
  `@netlify/plugin-nextjs`, removes the generated Netlify Blobs payload before
  deploying, and deploys the prebuilt `.netlify/static` output with
  `--no-build`; the Netlify Blobs store for this site currently answers 403 on
  upload, which is a platform-side fault. A post-deploy smoke check fails the
  job if the site root or its `/_next/static/*.css` assets are not served.
- The widget submission hand-off no longer names a `widget_submission.yml`
  template that the hive repository does not have, and it now sizes the prefilled
  issue URL by its encoded length so widgets the size of the built-in ones stay
  under GitHub's limit; truncated sources close their code fence before the
  "source too long" note (hivecommons/docs#873).
- Pinned skin version pages (`/skins/<owner>/<slug>/v/<version>`) no longer
  return 404, and they now carry the nonce Content-Security-Policy, with or
  without a locale prefix (hivecommons/docs#938).
- The skins storefront's vote, rating, report and publish requests now match
  the hub API: the session's `user`/`csrf` fields, the `X-Hive-CSRF` header and
  the rating's `review` body are used, and the Downvote button is gone because
  the hub records upvotes only (hivecommons/docs#939). Previously every
  mutation was refused and a downvote would have been counted as an upvote.
- The skins storefront now adapts the hub's real API shapes on the detail,
  review and creator reads (hivecommons/docs#940): skin detail pages build
  from the hub's version entries (previously any published skin would have
  thrown rendering the remix tree), reviews render anonymously as the hub
  serves them (stars and text, no login), and creator profiles are derived
  from the catalogue listing instead of a hub route that does not exist, so
  `/skins/u/<login>` pages render instead of showing "unavailable".
- Skin pages now show the text of saved reviews (hivecommons/docs#943).
  Previously the storefront read field names the hub does not send, so each
  review appeared as stars only.
- The skin creator leaderboard counts each skin once instead of once per
  published version, and reads past the first catalogue page, so its skins,
  installs and active totals match the creator profile (hivecommons/docs#947).
- Inline code that names a bare `<script>`, `<style>` or `<iframe>` tag (for example "no `<script>`, no `javascript:` URLs") is no longer deleted from published pages. The sanitizer now preserves exactly that mention form in inline code while still stripping every other occurrence, including longer spans, attribute-bearing tags and fenced blocks (hivecommons/docs#956).
- Note in the docs API alert runbook that a quiet `DocsApiHealthzFailing` alert is not proof of health, and how to check `/api/healthz` directly.
- Buzzsaw, forager and Quorum Companion are now linked from the README, the
  What is Hive Commons Projects table and `llms.txt` (hivecommons/docs#964).
- Fixed nine Hive docs pages, including `/docs/hive/hive-merge` and
  `/docs/hive/dashboard-chat`, showing their raw markdown instead of a
  formatted page (hivecommons/docs#973). A code span that wraps over a line, or
  holds a `|` in a table cell, no longer breaks the page, and neither does a `<`
  in prose such as `<=4`.
- The docs build no longer fails when raw.githubusercontent.com briefly
  answers a prebuild sync fetch with a transient 503 (hivecommons/docs#975).
  The Hive docs sync now retries transient statuses and network errors twice
  with a short backoff before failing; real outages and 404s still fail the
  build as before.
- Code examples containing `<meta>`, `<link>`, `<base>`, `<sub>`, CDATA, `<?...?>`
  or `<!DOCTYPE>` are no longer silently deleted from published pages. The
  sanitizer still removes these forms from prose (hivecommons/docs#980).
- The advisory Mutation workflow can no longer block a merge by timing out: the
  Stryker step has its own 20-minute bound and is `continue-on-error`, so the
  job concludes success and reports `mutation score not measured` as a warning
  and in the job summary. Pull requests now mutate only the changed line ranges
  (hivecommons/docs#983). Previously a run cancelled by the job timeout left a
  cancelled check that the merge automation counted as failed.
- Corrected the `DocsApiHealthzFailing` runbook to name the `reason` field that `/api/healthz` actually returns.
- Bump `dompurify` to 3.4.16 and `brace-expansion` to 2.1.7 in the lockfile via `overrides`, picking up the latest patch releases for both.
- Docs pages now declare their own canonical URL, `og:url` and title instead
  of inheriting `/docs` (which only redirects) and the generic site title.
  Flat and navigation-alias routes for the same file share one canonical, the
  URL `sitemap.xml` lists; the integrations page stays at
  `/docs/hive/integrations`, which the sitemap now lists instead of its nav
  alias.
- A docs build now keeps retrying a transient fetch error for about 15 seconds
  instead of about 4, so a busy raw.githubusercontent.com is less likely to
  fail it.
- The `/docs-images` route now serves only its image extension allowlist (other files under `docs/content` return 404) and attaches a sandboxing Content-Security-Policy to SVG responses.
- Fixed stale Hive content on the site-authored pages: agent-definition YAML
  (v5 `src/examples/agents/` path, `hive.kubestellar.io/v1` apiVersion,
  `kick` is the only channel type), governor (mode is issues + open PRs with
  per-repo threshold scaling), macOS launchd (current Docker Compose
  quickstart, `install -m 600`, `examples/kubestellar-fixer.md`) and
  Spektacular runs (hivecommons install commands, v5 references,
  `just runs-e2e`, spektacular#50 shipped).
- Fixed the footer "Apache 2.0 License", "Security Policy" and "Security
  Contacts" links, which pointed at unpublished `/docs/contributing/...`
  routes; they now open the canonical files on GitHub.
- Fixed relative `<img src="...">` logos in synced sibling READMEs (Dibs,
  Pluk, Promptargs, RationGuard) rendering broken by rewriting them to raw
  GitHub URLs like markdown images.
- Public knowledge MCP page is now synced from `hivecommons/hive@v5` instead of
  a stale local copy.
- Added OpenHands to `llms.txt`; removed unreferenced KubeStellar-era images,
  icons and `common-subs` placeholder pages.
- Footer back-to-top effect now removes its scroll/click listeners on unmount.
- Return a fixed reason from `/api/healthz` when the content path is unreadable; the underlying filesystem error stays in the server log.
- Added the synced Cline and Forges integration pages to the Hive docs sidebar; drift tests now use synthetic page names instead of real upstream ones.
- MDX-to-Markdown sync now rewrites a linked image (`[![alt](/images/x.png)](/docs/...)`) as an image plus a link, so the asset is self-hosted and the link target points at the sibling site (hivecommons/docs#368).
- The scheduled meeting-recordings refresh now fails when the YouTube feed
  cannot be read, instead of passing while the meetings page goes stale. A new
  runbook covers it (`runbooks/meeting-recordings.md`).
- Check out live `main` in the meeting-recordings refresh workflow so the scheduled auto-commit no longer fails with a non-fast-forward push when the job is queued.
- Netlify builds keep the committed schema, widget and built-in skin artifacts (DOCS_SYNC_OPTIONAL=1), so a deploy no longer depends on build-time network; CI still enforces freshness with the strict sync.
- README, CONTRIBUTING and `runbooks/site-rollback.md` now say Netlify builds with `DOCS_SYNC_OPTIONAL=1` (a failed sync keeps the committed copies instead of failing the deploy), and the README lists `scripts/sync-builtin-skins.ts`.
- Bump `@netlify/blobs` to 10.x and make the NPS relay update its rate-limit, nonce and install records with conditional (ETag-guarded) writes, so concurrent requests are bounded by the same caps as sequential ones.
- The NPS relay no longer consumes the per-IP registration slot or the daily
  registration count when a racing registration loses the create-only write
  (hivecommons/docs#559).
- Removed unreachable bare-string and external-link branches from the docs page-map nav builder; `NavItem` now rejects bare strings (hivecommons/docs#285).
- The incident postmortem issue template now points at the existing `runbooks/site-rollback.md` instead of a runbook that does not exist.
- Make `prebuild` fail the build when a content sync step fails instead of masking it with `|| echo`; set `DOCS_SYNC_OPTIONAL=1` to keep the offline fallback to committed content for local development.
- README no longer claims an unreachable doc-sync source silently falls back to
  committed content; the build fails unless `DOCS_SYNC_OPTIONAL=1` is set.
- Fixed the `/docs/hive/operations/release-channels` page rendering as raw Markdown instead of a formatted page: `sanitizeHtmlForMdx`'s ambiguous-angle-bracket escape only matched bare `<word>` placeholders, so a placeholder with embedded text like `<branch tip>` reached the MDX compiler unescaped, was parsed as an unclosed JSX element, and failed compilation, triggering the raw-markdown fallback (hivecommons/docs#162).
- Fixed `/api/search` silently excluding every hive-project page (including release-channels) from results: it read page content from the shared `docs/content/` root only, but hive-project pages live under `docs/content/hive/`, so `existsSync` always failed for them and they never reached the search index (hivecommons/docs#155).
- The site rollback runbook now matches the GitHub Actions production deploy:
  where to find build logs, locking auto publishing during a rollback, and how to
  redeploy afterwards.
- `sanitizeHtmlForMdx` no longer deletes prose words that start with `on` (once, only, onto, ...); only `on*=` handler attributes are stripped
- `/api/search` no longer indexes HTML comments or shows prose braces as HTML
  entities in snippets.
- The docs search box no longer lets an older, slower response replace newer
  results or bring results back after the box is cleared.
- `/api/search` highlights snippets before HTML-encoding, so queries like `amp` no longer inject `<mark>` inside entities
- Self-host IBM Plex Sans, Fraunces and JetBrains Mono via `next/font/local` instead of `next/font/google`, removing the build-time fetch to fonts.googleapis.com that was causing intermittent Build workflow failures.
- A sibling docs page that the sync skips or removes is now raised as a warning
  annotation on the GitHub Actions run, not only in the step log.
- The docs build now retries transient statuses and network errors when it
  fetches sibling project pages, as the Hive docs sync already did, and a
  required page that still fails reports the HTTP status it got.
- `sitemap.ts` now derives the project list from `PROJECTS` instead of a hardcoded copy,
  ensuring all projects in `src/config/versions.ts` are included in the sitemap. Updated
  the test suite to verify completeness (hivecommons/docs#443).
- `sitemap.xml` now lists the routes the docs navigation actually links to (including the community general section) instead of file-path routes that were never linked
- Docs pages now strip MDX JavaScript nodes (top-level `import`/`export`, `{expressions}`, JSX attribute expressions) from content before compiling it, so markdown synced from other repositories can no longer run code in the build.
- Fix the CONTRIBUTING instruction for mutation testing bracketed Next.js route files: quoting the path mutates nothing, so use `*` for the bracketed folder.
- Prebuild content sync steps now fail fast with a clear "timed out" error instead of hanging the build when a remote host stalls; tune with `DOCS_SYNC_FETCH_TIMEOUT_MS` (default 30000).
- A docs build now waits longer before it gives up on a project page that
  answers with a transient error, so a brief GitHub outage is less likely to
  fail it.
- Restored the five widget preview images the gallery links to, with a test that fails when any widget card's preview or download file is missing.

### Security

- The docs site no longer sends `x-powered-by: Next.js` on responses
  (`poweredByHeader: false` in `next.config.ts`, hivecommons/docs#370).
- Upgrade `next` 16.3.8 → 16.4.1 to clear the production dependency audit (GHSA-2464-fhr4-w9xw, GHSA-p3m5-59mp-jv5r).
- Raise the `dompurify` `package.json` override `>=3.4.16` → `>=3.4.17` so the transitive dependency is on the patched line for GHSA-cg2g-xh64-v4q7 (critical) and GHSA-mrv2-3pqr-j5jr (high), which the production `npm audit` gate also flags.
- Content-Security-Policy on the dynamically rendered pages (the skins
  storefront and the other `/[locale]` routes) now uses a per-request nonce
  instead of allowing `'unsafe-inline'` scripts, so an inline script injected
  through mirrored docs content can no longer execute even if it survives the
  HTML sanitizer (hivecommons/docs#916). The prerendered `/docs` pages keep
  the previous policy until they can carry nonces.
- The quick-installation FAQ answer no longer recommends piping a script
  fetched from the mutable `refs/heads/main` branch straight into `bash`
  (hivecommons/docs#919). The documented `hivecommons/hivecommons` URL never
  resolved (no such repository exists), so the answer now points at the
  prerequisite check script at a tagged release of the repository that
  actually hosts it and tells readers to download, review, and then run it.
  All nine locale catalogs were updated, and a new message-catalog test keeps
  `curl | shell` commands and mutable `refs/heads` URLs out of every locale.
- The Spektacular getting-started tutorial and the Clanker Cortex
  integration page no longer tell readers to pipe a third-party installer
  (`omp.sh`, `rossoctl.dev`) straight into a shell
  (hivecommons/docs#921). Both pages now download the installer, ask the
  reader to review it, and only then run it — the download-review-run
  discipline `cli-pins.md` and `redteam.md` already teach. Because both
  pages are synced from other repositories, the rewrite is applied by the
  docs sync pipeline so it survives future syncs, and a new content test
  fails if a `curl | shell` command reappears in any fenced code block
  under `docs/content/`.
- The `/docs` pages now use the same per-request nonce
  Content-Security-Policy as the rest of the site instead of allowing
  `'unsafe-inline'` scripts, so an inline script injected through mirrored docs
  content can no longer execute even if it survives the HTML sanitizer
  (hivecommons/docs#922). These pages are now rendered on demand rather than
  prerendered.
- The theme script on the skins storefront and the other `/[locale]` pages now
  carries the CSP nonce; it was blocked since the nonce policy was introduced.
- Forced `parse5` to `>=8.1.1` via an npm override, closing the
  high-severity denial-of-service advisory GHSA-wp8c-jm64-5g84 in the
  production dependency tree (reached through `nextra` → `rehype-raw` →
  `hast-util-raw` and `rehype-parse` → `hast-util-from-html`). Malformed
  HTML with incorrectly paired low surrogates could previously crash page
  rendering and `next build`; the patched parser reports a parse error
  instead (hivecommons/docs#925).
- `sanitizeHtmlForMdx` now strips inline event handlers whose quoted value
  never closes (for example `<div onmouseover="evil(`) as well as truncated
  bare `on*=` fragments; the removal pattern previously required a
  well-formed attribute value, so a truncated handler survived sanitization.
  Found by the repository's fuzz harness, which existed but was never
  executed by any workflow or script — it now runs in CI through a new
  `npm run fuzz` script with a pinned seed, so mutation-based XSS bypasses
  fail the build (hivecommons/docs#928).
- Redirects from `hivecommons.si` now always go to `hivecommons.dev` or
  `docs.hivecommons.dev`: a path starting with `//` can no longer send the
  visitor to another site (hivecommons/docs#949).
- Enforced the safe-tag allowlist on the compiled page itself: an element
  like `<form>` or `<object>` that reaches the MDX compiler as a live
  element — possible when the sanitizer's code-span pairing disagrees with
  the compiler's, e.g. a backtick inside a JSX attribute value — now renders
  as escaped text there too, matching what the sanitizer already does in
  prose (hivecommons/docs#975 review). The check is case-sensitive, so a
  capitalized variant of an allowlisted name (`<Div>`, `<Code>`), which the
  sanitizer leaves live and MDX would compile to an undefined component
  reference that errors the page, renders as escaped text as well. Also
  stopped a mid-line triple-backtick pair from hiding a pathologically
  nested list from the nesting guard, which errored the page instead of
  falling back to raw text.
- Forced `es-toolkit` to `>=1.53.1` via an npm override, closing the
  high-severity advisory GHSA-mc5p-3gj7-h877 (`compat`/`template` compile
  attacker-controlled options into executable source) in the production
  dependency tree, reached through `@theguild/remark-mermaid` → `mermaid`.
  The locked 1.50.0 sat inside the affected `>=1.26.0 <1.53.1` range; the
  tree now resolves 1.54.0 and both audit gates (production and development)
  report zero advisories.
- Bump `katex` 0.16.47 → 0.18.10 via a `package.json` override so the transitive KaTeX dependency is on a patched line and the production `npm audit` gate stays clean.
- Bump `sharp` 0.35.4 → 0.35.5 (lockfile only) so the production `npm audit` gate stays green.
- Verify the SHA-256 of the `typos` release tarball in `typecheck.yml` before extracting it, so a replaced release asset can no longer run in CI.
