# Docs mirrors not updating

Use this when a page synced from a project repo is out of date or has
disappeared, or the **Refresh docs/content mirrors** workflow
(`.github/workflows/hive-docs-refresh.yml`) fails.

The workflow runs daily: `npm run sync-hive-docs`, then
`npm run sync-sibling-docs`, then opens a pull request from the
`bot/hive-docs-refresh` branch when the mirrors changed. A failed run leaves
the committed copies under `docs/content/` as they are. A site build syncs
again from the project repos, so production can be newer than the committed
copies, and falls back to them when a sync fails (see
[site-rollback.md](site-rollback.md), section 1).

## The scheduled run failed

1. Open the run's log and find the failed step.
   - `npm run sync-hive-docs`: `failed to fetch` or `failed to list` names the
     URL and HTTP status. It reads `hivecommons/hive`.
   - `npm run sync-sibling-docs`: `sync-sibling-docs:` followed by
     `not found (HTTP ...)` means a required page (a project's `README.md`)
     could not be read. The status is the real cause: it is printed for rate
     limits and server errors too, not only for a missing file.
   - The App token or pull request step: the mirrors synced, but the pull
     request was not opened. Check the `HIVE_APP_ID` variable and the
     `HIVE_APP_PRIVATE_KEY` secret.
2. Re-run it. Fetches already retry rate limits and server errors, so a
   second failure is unlikely to be a blip:

   ```sh
   gh workflow run hive-docs-refresh.yml -R hivecommons/docs --ref main
   ```

3. If a source file moved or was renamed, fix the file list in a DCO-signed PR
   (`git commit -s`): `scripts/sync-hive-docs.files.json` for hive pages,
   `PROJECTS` in `scripts/sync-sibling-docs.ts` for the others.

## The run is green but a page is stale or gone

A green run does not prove every page was refreshed. `sync-sibling-docs`
keeps going when an optional page cannot be read.

1. A page that could not be fetched is listed on the run's summary page as a
   `Sibling docs page not refreshed` warning annotation (GitHub shows only the
   first few per step). The `npm run sync-sibling-docs` step log has them all:
   - `skipped`: nothing was changed. If a copy exists under `docs/content/`,
     re-run the workflow. If the page is already gone, check that the source
     path in `PROJECTS` still exists upstream.
   - `removed stale`: the source returned 404, so the mirror was deleted and
     the deletion is in the pull request. If the page was moved rather than
     retired, update `PROJECTS` before that pull request merges, or restore
     the page if it already has.
2. A `Spek style replacement no longer matches upstream` warning annotation
   means a `[from, to]` pair in `introduceSpekStyle`
   (`scripts/sync-sibling-docs.ts`) no longer matches the current upstream
   Spektacular or spektacular-website prose, so that pair silently no-ops and
   the synced page keeps a mix of "Spek" and "Spektacular" wording. Compare
   the quoted `from` snippet with the current upstream wording and update the
   pair — or drop it if the passage is gone — in a DCO-signed PR.
3. Check for an open pull request from `bot/hive-docs-refresh`: the committed
   mirrors change only after it merges.
4. If the content itself is wrong, fix it in the project repo. Hand edits
   under `docs/content/` are overwritten by the next sync.

## The run is green but the refresh PR was closed unmerged

The supersession sweep (`hivecommons-hive[bot]`) can close the pull request
the run opened, so the run stays green while the committed mirrors silently
stop updating — no failing check, no notification. This ran for seven
consecutive days in December 2026: the generated PR body ended `Refs #496`,
the sweep read that as a claim on the long-closed drift issue, and it closed
every daily refresh PR as superseded within minutes (#1069).

1. Recognize it: the PR from `bot/hive-docs-refresh` is `CLOSED`, not
   merged, and its closing comment from `hivecommons-hive[bot]` starts with
   "Supersession sweep found that this PR's claimed issue is already closed
   by another merged PR."
2. Recover: the body template no longer references an issue, so re-run the
   workflow — the new PR is not swept and merges once CI is green:

   ```sh
   gh workflow run hive-docs-refresh.yml -R hivecommons/docs --ref main
   ```

3. If it recurs with a different issue number in the generated body, remove
   that reference from the `body:` template in
   `.github/workflows/hive-docs-refresh.yml` in a DCO-signed PR. The sweep
   itself lives in hivecommons/hive and should treat a `Refs #N` mention as
   prose, not a claim, so report a recurrence there.
