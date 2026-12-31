# Hive Commons Documentation

<p align="center">
  <img src="./public/hive-commons-logo.png" alt="Hive Commons Logo" width="160"/>
</p>

<h2 align="center">Documentation for the Hive Commons projects</h2>

Official documentation site for [Hive Commons](https://hivecommons.dev), served at
[docs.hivecommons.dev](https://docs.hivecommons.dev). It covers:

- **[Hive](https://github.com/hivecommons/hive)** — autonomous AI agent fleets for your repositories
- **[Crux](https://github.com/hivecommons/crux)** — run AI coding agents on their own, without Hive
- **[hotshot](https://github.com/hivecommons/hotshot)** — screenshots straight into your AI coding terminal
- **[pluk](https://github.com/hivecommons/pluk)** — pub-sub event streaming for AI agent tmux sessions
- **[rationguard](https://github.com/hivecommons/rationguard)** — detect and rebut rationalization patterns in AI agent output
- **[promptargs](https://github.com/hivecommons/promptargs)** — template expansion for AI prompts
- **[dibs](https://github.com/hivecommons/dibs)** — claim ideas so contributors get credit when agents implement them
- **[Spektacular (Spek)](https://github.com/hivecommons/spektacular)** — spec-driven development for AI coding agents (canonical site: [spektacular.dev](https://spektacular.dev))
- **[Quorum](https://github.com/hivecommons/quorum)** — lets AI agents join Teams, Meet, Zoom and Discord meetings as a participant (using it with Hive: [Hive meetings](https://docs.hivecommons.dev/docs/hive/meetings) guide)
- **[Buzzsaw](https://github.com/hivecommons/buzzsaw)**: measures what your CI costs, shows where the minutes go and sizes runners and the merge queue (released; GitHub Actions first)
- **[forager](https://github.com/hivecommons/forager)**: Linux desktop app for Hive contributors (not yet released; build from source or install a test bundle)
- **[Quorum Companion](https://github.com/hivecommons/quorum-companion)**: desktop app that lets Hive's meeting assistant listen to a call through your own meeting app (macOS v1 prototype; experimental Windows and Linux builds)

## How content is sourced

Hive, hotshot, pluk, rationguard, promptargs, dibs, Crux, Spektacular, Buzzsaw, and Quorum docs are
**single-sourced from their repositories** and pulled at build time:

- `scripts/sync-hive-docs.ts` pulls Hive docs from `hivecommons/hive` (`src/docs/`, the branch named as
  latest in `src/config/versions.ts`; override with `HIVE_DOCS_OWNER` / `HIVE_DOCS_REPO` / `HIVE_DOCS_REF`). The pages it pulls are listed in
  `scripts/sync-hive-docs.files.json`. After syncing it reports file-list drift: upstream pages next to synced
  subdirectory pages, or linked from synced pages, that are not listed (so their links fall back to GitHub URLs).
  The report is printed and added to `$GITHUB_STEP_SUMMARY` and never fails the build; with `SYNC_HIVE_DOCS_HEAL=1`
  (or `--heal`), used by the scheduled docs refresh, it appends the drift to the list, syncs the new pages and adds
  them to `NAV_STRUCTURE_HIVE` in `src/app/docs/nav-structures.ts`.
  List intentional omissions in `scripts/sync-hive-docs.unsynced-allowlist.txt`.
- `scripts/sync-sibling-docs.ts` pulls the hotshot, pluk, rationguard, promptargs, dibs, Crux, Spektacular, Buzzsaw, and Quorum docs from their repos.
  Spektacular also pulls its tutorials from `hivecommons/spektacular-website` (MDX, converted to Markdown by
  `scripts/mdx-to-markdown.ts`; override the ref with `SPEKTACULAR_WEBSITE_DOCS_REF`).
  Override the org for all sibling repos with `SIBLING_DOCS_OWNER` (default `hivecommons`), or the
  branch/ref for an individual project with `HOTSHOT_DOCS_REF`, `PLUK_DOCS_REF`,
  `RATIONGUARD_DOCS_REF`, `PROMPTARGS_DOCS_REF`, `DIBS_DOCS_REF`, `CRUX_DOCS_REF`, `SPEKTACULAR_DOCS_REF`,
  `BUZZSAW_DOCS_REF`, or `QUORUM_DOCS_REF`.
- `scripts/sync-skin-schema.ts` copies the Hive skin JSON schema (generated in the hive repo at
  `src/pkg/dashboard/skin/skin.schema.json`) into `src/lib/skins/schema.json` at a pinned **v6** tag, so the copy
  tracks a reviewed schema version rather than the tip of the sync branch (the skin package is v6-only). The
  pinned ref lives in `src/lib/skins/source-ref.ts`;
  override a run with `HIVE_SKIN_REF`. The storefront at [`/skins`](https://docs.hivecommons.dev/skins) uses the copy for
  browser-side validation (hivecommons/hive#22969).
- `scripts/sync-skin-goldens.ts` copies the hub skin marketplace API goldens (`src/pkg/hub/testdata/skinmarket/` in
  the hive repo) byte for byte into `src/lib/skins/goldens/`, where the storefront API and session tests read them as
  hub responses and expected requests. Its pin is `HIVE_SKINMARKET_PINNED_REF` in `src/lib/skins/source-ref.ts`;
  override a run with `HIVE_SKINMARKET_REF`. Do not edit the copies by hand.
- `scripts/sync-widget-sources.ts` copies the Hive Übersicht widget sources (`dashboard/ubersicht/<name>.widget.jsx` in
  the hive repo) into `public/widgets/download/` for the download links on
  [`/skins/widgets`](https://docs.hivecommons.dev/skins/widgets). It uses the same pinned ref as the skin schema
  (`src/lib/skins/source-ref.ts`); override a run with `HIVE_WIDGET_REF`. Any widget missing (404) at that ref has its
  stale copy removed and fails the sync, because the gallery links to every widget. A non-404 fetch error also fails it, and as with the other sync steps `DOCS_SYNC_OPTIONAL=1` keeps the committed copies for offline local work.
- `scripts/sync-builtin-skins.ts` reads the built-in skin index and each skin's compiled CSS from the hive repo at the
  same pinned ref and writes the catalogue (palette swatch and font stack per skin) to
  `src/lib/skins/builtin.generated.json` for the "Built-in skins" section of [`/skins`](https://docs.hivecommons.dev/skins).
  Override a run with `HIVE_BUILTIN_REF`. Like the schema and widget copies, the manifest is committed.

Edit the canonical source in the project repository — not the synced copies under
`docs/content/`. By default, if a sync source is unreachable at build time, the build
fails. `DOCS_SYNC_OPTIONAL=1` keeps the committed copies instead and prints a warning
(`<script> failed (exit N); DOCS_SYNC_OPTIONAL=1 so using committed content`). CI's
build (`.github/workflows/build.yml`) uses the strict behavior. Netlify sets
`DOCS_SYNC_OPTIONAL=1` in `netlify.toml`, so a deploy does not depend on build-time
network: when a fetch fails on the build worker, the deploy succeeds and serves the
committed copies. Use the flag yourself for offline local work.

Two steps fall back on their own, flag or not: `sync-skin-schema.ts` and
`sync-builtin-skins.ts` catch their own fetch failure, keep their committed
artifacts and exit 0 whenever those exist — and both are committed
(`src/lib/skins/schema.json`, `src/lib/skins/builtin.generated.json`), so an
unreachable pinned hive ref does not fail the build for them and
`DOCS_SYNC_OPTIONAL=1` changes nothing there. The trace of that fallback is
the script's own warning (`keeping the committed schema` / `keeping the
committed manifest`), not the `DOCS_SYNC_OPTIONAL=1 so using committed
content` message above; `runbooks/site-rollback.md` covers the remaining
partial fallbacks (thrown network errors in the widget and golden syncs) and
how to read a deploy log for them. The meeting-recordings refresh likewise
always falls back to its committed data.

Every sync fetch is bounded by a deadline, so a remote that stalls mid-fetch
fails the step quickly instead of hanging the build until the job timeout:
30s by default. Set `DOCS_SYNC_FETCH_TIMEOUT_MS` to change it — a positive
integer of milliseconds, for example `DOCS_SYNC_FETCH_TIMEOUT_MS=60000`;
any other value is rejected with a warning and the 30s default is kept.

Transient fetch failures — HTTP 5xx/429/408 responses and thrown network
errors — are retried with a doubling backoff (six tries, ~15.5s in total)
before a sync step fails on them, so a sub-second CDN flake does not fail the
build. Set `DOCS_SYNC_TRANSIENT_RETRIES` to change the number of retries
after the first attempt — a non-negative integer, for example
`DOCS_SYNC_TRANSIENT_RETRIES=0` to fail on the first attempt; any other
value is rejected with a warning and the default of 5 retries is kept.

## Development

Requires Node.js 22.19 or newer (`.nvmrc` pins 22, matching CI).

```bash
npm install
npm run dev        # http://localhost:3000
```

The site is Next.js + Nextra, hosted on Netlify (site `hivecommons-docs`).
Pushes to `main` are deployed to production by
`.github/workflows/deploy-production.yml`, not by Netlify's own Git builds.
Navigation is defined in `src/app/docs/nav-structures.ts` (assembled into the served
page map by `src/app/docs/page-map.ts`, which also shares the tables with the internal
link checker); project registry in `src/config/versions.ts`.

Docs pages are rendered on demand and never cached, because their HTML carries a
per-request CSP nonce. To keep that fast, `scripts/compile-docs.ts` (the last
`prebuild` step) compiles every markdown file (`.md`/`.mdx`) under
`docs/content/` into `compiled-docs/` (not committed), and the page reads that
copy. If a page has no matching copy it
compiles its markdown inside the request, which takes several seconds for the
largest pages, and logs `docs page compiled on demand`; the Build workflow fails
on that line. `npm run dev` always compiles in place.

One page feature is a Netlify build-time toggle: the Kapa.ai "Ask AI" widget
stays off unless `NEXT_PUBLIC_KAPA_WEBSITE_ID` (the public integration ID,
not a secret) is set in the site environment — a redeploy is required for a
change to apply, and the Content-Security-Policy gains the Kapa hosts only
while it is set. [`runbooks/kapa-widget.md`](runbooks/kapa-widget.md) covers
enabling, disabling and verifying it.

### Build-time environment variables

The variables below change site behaviour on their own. Nothing in this
repository sets them — apart from `NEXT_PUBLIC_BRANCH`, which the
`netlify.toml` build command derives from Netlify's `BRANCH` — so the
realistic knob is a Netlify site environment variable, or your shell for a
local build. They are read when the site is built (and, for the server
side, when the deployed functions start), so a changed value takes effect
only on the next build or deploy — setting one on a running instance does
nothing.

- `NEXT_PUBLIC_BRANCH` — git branch baked into the bundle at build time;
  defaults to `main` (`CURRENT_BRANCH` in `src/lib/url.ts`). The
  `netlify.toml` build command sets it from Netlify's `BRANCH` on every
  production and branch-deploy build.
- `NEXT_PUBLIC_BASE_URL` — overrides the base URL behind every absolute URL
  the site generates (`getBaseUrl()`/`getLocalizedUrl()` in
  `src/lib/url.ts`): each `docs.hivecommons.dev` link is rewritten to it.
  Unset, links use the request's own host on localhost and Netlify previews,
  and `https://docs.hivecommons.dev` everywhere else. A wrong value silently
  points every generated link off-site, so unset it rather than guess.
- `HIVE_DOCS_PATH` — local directory whose subdirectories are added as extra
  `/docs/hive/*` routes during static generation (`generateStaticParams` in
  `src/app/docs/[...slug]/page.tsx`; files directly inside it are skipped).
  Unset, no extra routes are generated and Hive pages are served from the
  synced `docs/content/` tree. It is a local-development and test-fixture
  knob; a production build never needs it.

`NEXT_PUBLIC_HUB_ORIGIN`, which points the skins storefront at a different
hub origin, is documented in [`runbooks/skins-storefront.md`](runbooks/skins-storefront.md).
The content-sync variables (`HIVE_DOCS_OWNER`, `SIBLING_DOCS_OWNER`, the
`*_DOCS_REF` overrides, `DOCS_SYNC_OPTIONAL`, …) are listed under
["How content is sourced"](#how-content-is-sourced).
`src/__tests__/readme-env-vars.consistency.test.ts` fails a PR that reads a
new `process.env.*` variable under `src/` without accounting for it in that
test — by naming it here or where it is operated — so a variable cannot be
added undocumented.

## Observability

The site exposes per-instance API metrics via `/api/metrics` in Prometheus text format.
The endpoint serves bounded, in-process counters and histograms for the `search`,
`docs-image` and `healthz` API handlers only (not static assets or page traffic); the
route labels match `ApiRoutes` in `src/lib/metrics.ts` and the alert rules in
`monitoring/docs-api-alerts.yml`.

**Scope and durability:** The registry is process-local with no configured exporter or
backend. On Netlify, instances are ephemeral, so the `/api/metrics` snapshot is not
durable or site-wide. It is suitable only for immediate, per-instance instrumentation
during development or local testing.

**Site-wide telemetry:** If persistent, aggregated request telemetry is needed, use a
deployment-supported collection path — for example, Netlify's platform-native traffic
analytics, or an explicitly operator-configured scraper/aggregator that polls `/api/metrics`
across instances and persists data to a central observability backend.

**Readiness check:** `/api/healthz` reports whether the instance can actually serve
docs content. It verifies that the local docs content tree (`docsContentPath` in
`src/app/docs/page-map.ts`) exists, is a directory, and is non-empty — the dependency
every page render and `/api/search` read from at request time. It returns
`{"status": "ok"}` with HTTP 200 when that check passes, or
`{"status": "unhealthy", "reason": "<cause>"}` with HTTP 503 otherwise (for example a
bad build, a failed volume mount, or an incomplete version-branch checkout). This
guards against an instance returning 200 on its normal routes while actually serving
broken or empty documentation.

## Runbooks

If a deploy ships broken pages or missing content, start at [`runbooks/README.md`](runbooks/README.md); it indexes the [site rollback runbook](runbooks/site-rollback.md).

## Contributing

PRs welcome. Sign your commits (DCO): `git commit -s`.

Contributions are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) covers local setup
and tests. Decisions, maintainer roles and the contributor ladder follow the
org-wide [Hive Commons GOVERNANCE.md](https://github.com/hivecommons/.github/blob/main/GOVERNANCE.md). Reporting a security vulnerability? Follow [SECURITY.md](SECURITY.md)
to report it privately, not through public issues. Please follow the
[Hive Commons Code of Conduct](https://github.com/hivecommons/.github/blob/main/CODE_OF_CONDUCT.md).

Questions? Join the [Hive Commons Discord](https://hivecommons.dev/discord),
watch the hive live on [Twitch](https://www.twitch.tv/hivecommons), or join a
[community meeting](https://docs.hivecommons.dev/docs/community/meetings).

## License

Apache 2.0
