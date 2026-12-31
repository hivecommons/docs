# Contributing to Hive Commons Docs

Thank you for helping improve the Hive Commons documentation site
([docs.hivecommons.dev](https://docs.hivecommons.dev)).

- Hive, hotshot, pluk, rationguard, promptargs, dibs, Crux, Spektacular, Buzzsaw, and Quorum page content is
  synced from the project repositories at build time — edit it there (see
  README "How content is sourced").
- Site code, navigation, and layout changes belong in this repository.
- Sign your commits with the DCO: `git commit -s`.
- Operating the deployed site (for example rolling back a bad deploy): see [`runbooks/`](runbooks/README.md).
- Changing a runbook, or the workflow, alert or function it describes? Extend its claims test in the same PR: see [Claims tests](runbooks/README.md#claims-tests).
- Open an issue at <https://github.com/hivecommons/docs/issues> for anything unclear.

## Finding something to work on

- Issues labelled [`good first issue`](https://github.com/hivecommons/docs/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) are scoped for a first PR; [`help wanted`](https://github.com/hivecommons/docs/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22) issues are open to anyone.
- Spotted a problem on the site? File a [documentation issue](https://github.com/hivecommons/docs/issues/new?template=doc_issue.yaml); ideas for the site go in a [feature request](https://github.com/hivecommons/docs/issues/new?template=feature_request.yaml).
- Not sure where to start, or want to check an approach before writing code? Ask in the [Hive Commons Discord](https://hivecommons.dev/discord) or bring it to the biweekly [Hive Commons community meeting](https://docs.hivecommons.dev/docs/community/meetings).

## Before you open a PR

From a fresh checkout, install the exact dependency set and run the local
validation commands that cover the PR gates. You need Node.js 22.19 or newer
(the `engines` field in `package.json`; `.nvmrc` pins 22, which CI also uses):

```bash
npm ci
npm run lint:md      # markdownlint: all default rules for first-party markdown, fence rules for synced docs
npm run type-check    # TypeScript without emitting files
npm test              # Vitest unit tests
npx vitest run --coverage   # what CI runs: tests plus the coverage gate
npm run test:mutation -- --mutate src/lib/foo.ts   # advisory Stryker mutation score of the files you changed; what the Mutation workflow runs
npm run check-links   # internal docs links
npm run lint          # ESLint for src/, scripts/, netlify/, .github/fuzzing/, the root *.config.{ts,mjs} files and mdx-components.js; fails on any warning (--max-warnings 0)
npm run format        # Prettier; CI runs format:check, so run this before pushing
npm run format:check  # what CI runs: Prettier in check-only mode
npm run fuzz          # MDX sanitizer fuzz harness with a pinned seed; the TypeScript & Lint Check workflow runs it
npm audit --omit=dev --json > npm-audit.json || true   # production audit report; npm audit exits non-zero on any advisory
npx tsx scripts/npm-audit-gate.ts npm-audit.json --level=high   # high-severity audit gate CI runs on that report
npm audit --json > npm-audit-dev.json || true   # same for the full tree, devDependencies included
npx tsx scripts/npm-audit-gate.ts npm-audit-dev.json --level=high   # dev-tree audit gate CI runs
npx tsx scripts/check-deploy-preview-ignore.ts   # deploy-preview ignore check CI runs
npx tsx scripts/update-meeting-recordings.ts   # meeting recordings refresh, run by a scheduled workflow
npx tsx scripts/sync-skin-goldens.ts   # re-vendor the hub skin API goldens at their pin; a prebuild step, needs network
npm run build         # production build and doc-sync scripts
npx netlify-cli build   # what the production deploy workflow runs; runs @netlify/plugin-nextjs
typos                 # spell check (https://github.com/crate-ci/typos); not an npm script
```

The audit gate reads the JSON report, so generate it with `npm audit` first, as
above. The two report files are not gitignored; delete `npm-audit.json` and
`npm-audit-dev.json` before you commit.

The Markdown Lint gate (`npm run lint:md`) applies every markdownlint default
rule to first-party markdown — `README.md`, `CONTRIBUTING.md`, `.github/`,
`src/` and `docs/content/community/` — with the exceptions listed, each with
its reason, in the root `.markdownlint.yaml`. A broken in-page anchor link
(MD051) or a repeated sibling heading (MD024) fails the PR. Synced project
pages under `docs/content/` are checked only for the two fence rules in
`docs/content/.markdownlint.yaml`; fix anything else in their source
repository.

The TypeScript & Lint Check workflow also runs `typos` with the configuration in
`_typos.toml`. Synced docs under `docs/content/` are excluded there — fix their
spelling in the project repository. Add genuine false positives to
`[default.extend-words]`.

The Vitest `npm test` also validates synced content: every `{{…}}` in
docs/content prose must be a `config.*` template macro (outside fenced code
blocks and code spans). Wrap any other token in backticks in the source
repository to escape it; do not edit `docs/content/` directly.

The Internal Links CI gate re-syncs Hive docs with `npm run sync-hive-docs` and sibling-project docs with `npm run sync-sibling-docs` before running `npm run check-links`, so a local `check-links` alone validates only the committed snapshot. To reproduce the gate exactly, run the sync scripts first (both require network access and fail without it; to check the committed snapshot offline, skip them and run `npm run check-links` alone).

The ESLint gate blocks on warnings, not just errors: `npm run lint` passes
`--max-warnings 0`, so a warn-severity rule (`@typescript-eslint/no-explicit-any`,
`@next/next/no-img-element`, the jsx-a11y rules, …) fails the PR exactly like an
error (#1050). `@typescript-eslint/no-explicit-any` is off for `src/__tests__/**`
only — test doubles may use `any` — and the handful of intentional `<img>` uses
and hover-only dropdown wrappers carry inline disables with the reason in the
comment. Prefer fixing a warning over disabling it.

The Vitest workflow runs `npx vitest run --coverage`, which fails if coverage
falls below the thresholds in `vitest.config.ts` (lines, functions, branches,
statements) across `src/`, `scripts/` and `netlify/`. Add tests alongside new
code in those directories.

The Mutation workflow additionally runs Stryker (`npm run test:mutation`) on
the source lines a PR changes and reports a mutation score to the job summary.
It passes `--mutate` the changed line ranges (`src/lib/foo.ts:10-24`), so an
edit to a large file does not mutate all of it. It is advisory and never blocks
a merge: the Stryker step is `continue-on-error` with a 20-minute bound, so a
run that times out or crashes still concludes success and reports `mutation
score not measured` as a warning and in the job summary (#983). A low score
means a covered branch no test asserts — the exact gap that hid unasserted
behaviour in the skins hub adapters (#962). Pass the files to mutate with
`--mutate` as above. Brackets in Next.js route folder names are glob syntax to
Stryker, and quoting the path does not change that: replace each bracketed folder
name with `*`, for example `--mutate 'src/app/docs/*/page.tsx'` for
`src/app/docs/[...slug]/page.tsx`. The `*` also matches sibling folders that hold
the same file name, and Stryker refuses a line range on a glob, so the workflow
mutates such a file whole. A `did not result in any files` warning means that pattern
mutated nothing.

To preview the docs locally while editing, run:

```bash
npm run dev
```

Then open the local URL printed by Next.js, usually
<http://localhost:3000>. For a production-style preview, run
`npm run build` followed by `npm run start`.

User-visible changes also need a changelog fragment under `changelog.d/`
(`<category>-<slug>.md`, body a list of `-` bullets — see
`changelog.d/README.md`); `npm test` rejects malformed fragments. Fragments
are published by rolling them up: `npm run rollup-changelog` assembles them
into a dated Keep-a-Changelog section of the root `CHANGELOG.md` and deletes
the consumed fragments (`runbooks/changelog-rollup.md`); `npm test` also
fails once more than 25 unconsumed fragments accumulate.

`npm run build` fails if a doc-sync step in `prebuild` fails. When working
offline, set `DOCS_SYNC_OPTIONAL=1` (for example
`DOCS_SYNC_OPTIONAL=1 npm run build`) to keep the committed content instead.
CI's build uses the strict behavior; Netlify sets `DOCS_SYNC_OPTIONAL=1` in
`netlify.toml`, so production deploys keep the committed content when a fetch fails.
Two prebuild steps need no flag to stay green offline: `sync-skin-schema.ts`
and `sync-builtin-skins.ts` keep their committed artifacts on any fetch
failure and exit 0 (printing `keeping the committed schema` / `keeping the
committed manifest`), so `DOCS_SYNC_OPTIONAL=1` matters only for the other
steps. Sync fetches time out after 30s by default; set `DOCS_SYNC_FETCH_TIMEOUT_MS`
to change that — a positive integer of milliseconds, for example
`DOCS_SYNC_FETCH_TIMEOUT_MS=60000`. Any other value is rejected with a
warning and the 30s default is kept. Transient fetch failures (HTTP
5xx/429/408 and thrown network errors) are retried with a doubling backoff
before a sync step fails on them; set `DOCS_SYNC_TRANSIENT_RETRIES` to
change the number of retries after the first attempt — a non-negative
integer, `0` to fail on the first attempt. Any other value is rejected with
a warning and the default of 5 retries is kept.

## Code review requirements

A PR merges once it passes the CI gates defined in `.github/workflows/` — Build,
Internal Links, Markdown Lint, TypeScript & Lint Check, and Vitest — and every
commit is DCO-signed (`git commit -s`).

Four more checks run on every PR to `main`:

- **npm audit** runs the two audit gates listed above, on production and
  development dependencies. If it fails, update the affected package. If no
  patched release exists yet, add the advisory to
  `.github/npm-audit-exceptions.json` with a reason and an `expires` date.
- **Contributing drift** fails when a command that CI runs is not mentioned in
  `CONTRIBUTING.md` or `README.md`. If you add a command to a workflow, document
  it in "Before you open a PR" in the same PR.
- **FOSSA license scan** checks dependency licenses. It is skipped when the
  `FOSSA_API_KEY` secret is not available, for example on PRs from forks.
- **AI credit check** (`ai-credit / No AI credit lines in commits`) fails when a
  commit message credits an AI tool, for example in a co-author line. Its log
  names the commit and prints the commands that remove the line.

Build also checks that a Bot-authored PR's head branch is skipped by
`netlify.toml`'s `[context.deploy-preview].ignore` rule. If a new bot lane fails
this check, add its pattern to that rule and a case to
`src/__tests__/netlify-deploy-preview-ignore.test.ts`. Human-authored PRs are
exempt from the CI gate; Netlify itself still matches branch patterns regardless
of author. This check detects drift but cannot cancel a preview already started
by Netlify's PR integration.

The PR template's Security Considerations checklist is scoped to this repo's
actual security-sensitive surface: the Netlify serverless function in
`netlify/nps-relay/` (the NPS relay — see the `[functions]` comment in
`netlify.toml`), and dependency bumps (`npm audit`, Dependabot PRs). This repo
has no Dockerfiles or Kubernetes manifests, so those checklist items do not
apply here — leave them unchecked as the template instructs.
