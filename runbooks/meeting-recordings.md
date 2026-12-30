# Meeting recordings not updating

Use this when the community meetings page is missing a recording, or the
**Refresh meeting recordings** workflow
(`.github/workflows/meeting-recordings-refresh.yml`) fails. The page is built
from the committed `data/meeting-recordings.json`, so a failed refresh leaves
the older recordings in place and takes nothing else down.

The workflow runs `scripts/update-meeting-recordings.ts` daily, reads the
channel's YouTube feed and opens a pull request when the data changed.

## The scheduled run failed

1. Open the run's log and search for `meeting recordings feed unavailable`.
   The text after it says why: an HTTP status, a network or timeout error, or
   `YouTube feed has no entries`.
2. Re-run it. A single failure is usually YouTube:

   ```sh
   gh workflow run meeting-recordings-refresh.yml -R hivecommons/docs --ref main
   ```

   A manually started run stays green even when the feed fails, so read its
   log for the same line.

3. If it keeps failing, request the `FEED_URL` from the script. Fix the URL or
   the parser in a DCO-signed PR (`git commit -s`).

A site build (`prebuild`) logs the same line and carries on by design.

## The run failed after reading the feed

If the log does not have that line, look at which step failed.

- `Mint hive App token` or `Open PR with recording feed snapshot`: the feed was
  read, but the pull request was not opened or updated. Check the `HIVE_APP_ID`
  variable and the `HIVE_APP_PRIVATE_KEY` secret, then run the workflow as
  above.
- `Trigger Netlify rebuild`: the request to `NETLIFY_BUILD_HOOK_URL` failed.
  This step does not publish the site: production deploys run from
  `.github/workflows/deploy-production.yml`, because Netlify's own builds fail
  at the blobs upload (see the README "Development" section and the header of
  that workflow, #871 and #890). A fired hook therefore does not put fresh
  synced content on the site, and a failed one costs nothing a deploy does
  not cover. Do not spend time on the hook secret. To republish, for example
  on a day with no merges, dispatch **Deploy production**, which runs the
  prebuild docs syncs and deploys:

  ```bash
  gh workflow run deploy-production.yml -R hivecommons/docs --ref main
  ```

## The run is green but a recording is missing

1. Only videos whose title contains `community meeting`, `community call` or
   `meeting recording` are picked up (`TITLE_RE` in the script, any case).
   Rename the video on YouTube, then run the workflow as above.
2. Check for an open pull request from the
   `automation/meeting-recordings-refresh` branch: the page changes only after
   it merges and the site deploys. For a failed deploy, see
   [site-rollback.md](site-rollback.md).
