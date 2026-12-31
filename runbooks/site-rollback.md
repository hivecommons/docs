# Docs site rollback

Use this when a production deploy of the docs site serves broken pages, wrong
or missing synced content, or broken navigation. The site is hosted on Netlify,
and production is deployed from `main` by the **Deploy production** GitHub
Actions workflow (`.github/workflows/deploy-production.yml`): it builds with
`netlify.toml`, then uploads the result to Netlify. Every deploy is kept and can
be re-published.

## 1. Triage (5 minutes)

1. Confirm the symptom on the live site, not only on a deploy preview.
2. Find the first bad deploy in the Netlify deploy list. A workflow deploy is
   titled `GitHub Actions <short SHA>`, naming the commit it built. The build log
   is not in Netlify: open that commit's **Deploy production** run under the
   repository's Actions tab. A red run does not mean nothing was published: the
   smoke check runs after the deploy.
3. Decide whether the cause is site code in this repo or content synced at
   build time from a project repo (hive, hotshot, pluk, rationguard,
   promptargs, dibs, Crux, Spektacular, Buzzsaw, Quorum). Every sync step in `prebuild` runs
   through `scripts/run-sync-step.ts`. Netlify sets `DOCS_SYNC_OPTIONAL=1` in
   `netlify.toml`, so on Netlify a failed sync (an unreachable project repo)
   **does not fail the deploy**: the build keeps the committed copies and the
   deploy goes green with that content. When the symptom is stale or missing
   synced content, search the run's **Build with Netlify** step log for
   `DOCS_SYNC_OPTIONAL=1 so using committed content`, which names the sync
   script that failed. A **Deploy production** run also raises a
   `Docs sync fell back` warning annotation on its summary page — but only
   when a sync step fails outright (exits non-zero). `sync-widget-sources.ts`
   and `sync-skin-goldens.ts` do exit non-zero on HTTP errors — a widget
   missing at the pinned ref (404) or any other non-2xx response — so on
   Netlify they do raise the annotation; their internal fallback keeps the
   committed copy only for a thrown network error (unreachable egress), and
   only when that copy exists. `sync-skin-schema.ts` and
   `sync-builtin-skins.ts` catch their own failure and exit 0 whenever the
   committed copy exists, and `sync-sibling-docs.ts` does so for optional
   pages; those fall back internally and show up only in the **Build with
   Netlify** log, so a run with no annotation is not proof the content is
   fresh. The exception is a sibling page that could not be fetched, which
   raises a `Sibling docs page not refreshed` annotation. CI's
   build (`.github/workflows/build.yml`) does not set the flag, so there a
   failed sync fails the build unless the step catches that failure itself
   (the split above). The
   meeting-recordings refresh always falls back to committed data.
4. Search the function logs for `search index skipped unreadable pages`
   (route `search`). Its `count` is how many distinct nav source files could
   not be read when the search index was built, and its `files` lists those
   pages (up to 10, as `project/path`); those pages render as not found and
   are missing from `/api/search`, which still answers 200. A nav entry
   whose file was renamed or not synced is the usual cause; fix it in the
   source repo (section 4).
5. Search the function logs for `docs page MDX compilation failed` (route
   `docs`). Its `file` names the content file whose MDX did not compile; the
   page still answers 200 with its raw source, so this line is the only sign
   that it is broken. Pages render per request, so the line repeats once per
   view. Content resynced daily from a project repo is the usual cause — a
   resync can break a page with no change authored here; fix it in the source
   repo (section 4).
6. Search the function logs for `docs page compiled on demand` (route
   `docs`). Its `file` names the page whose build-time compiled copy is
   missing or no longer matches its markdown (`src/lib/compiledDocs.ts`
   hashes each copy against its source). The page still answers 200 and
   renders correctly, but its markdown is compiled inside the request, so it
   takes several seconds for every reader; the largest pages answer in
   roughly 15 seconds. The copies are written by the last `prebuild` step,
   `scripts/compile-docs.ts`, and shipped with the server function through
   `outputFileTracingIncludes` in `next.config.ts`, so the usual cause is a
   deploy whose function bundle does not include `compiled-docs/`. Check the
   run's build log for the `compile-docs: compiled` line, then mitigate
   (section 2) or fix forward (section 3) and redeploy; the content itself is
   not wrong. The deploy smoke check catches the worst case on the way in:
   it requires `/docs/hive/contributor-relay`, the largest page, to load
   within 10 seconds (`large_page_ok` in its retry lines), and its error
   names that page when it does not — but like every smoke check in this
   runbook it runs after the deploy is already published.

## 2. Mitigate: restore the last good deploy

1. In Netlify, open the site's Deploys list and select the last deploy that
   rendered correctly.
2. Choose **Publish deploy**. This switches production to that build without
   a rebuild.
3. From the Deploys list, select **Lock to stop auto publishing**. Publishing an
   older deploy is not enough on its own: the next push to `main` can replace
   it. While the lock is on, the workflow cannot publish, whatever its run
   reports.
4. Verify the live site: the home page, `/docs/hive/overview/introduction`,
   a page from each synced project, and a 404 URL. Use a root path such as
   `/unknown-page`: it answers 404 with the branded not-found page —
   `NotFoundUI`, rendered by `src/app/[locale]/not-found.tsx`, whose heading
   reads "Page not found" — and that page is self-contained (inline styles
   only), so it renders even mid-deploy when hashed asset bundles may be
   unavailable. An unknown `/docs/...` path is not a usable check: it answers
   404 with the Next.js error shell, which carries no branded not-found
   markup. `public/404.html` is a static file served only at its literal
   path, never as the error page (hivecommons/docs#1083).

## 3. Fix forward

1. Revert the offending commit on a branch, or fix it, and open a PR
   (DCO-signed: `git commit -s`).
2. Run the local gates from `CONTRIBUTING.md` (`npm run build`,
   `npm run check-links`, `npx vitest run --coverage`).
3. After the PR merges, select **Unlock to start auto publishing** in Netlify,
   then run the deploy for `main`, because the run started by the merge could not
   publish while locked:

   ```sh
   gh workflow run deploy-production.yml -R hivecommons/docs --ref main
   ```

4. Repeat the checks in step 4 of section 2 once the run finishes.

## 4. If bad content came from a project repo

Fix it in the source repo (content is synced from there), then redeploy this
site with steps 3 and 4 of section 3: select **Unlock to start auto
publishing** before running the `gh workflow run` command. If the site is
still locked from section 2 step 3, that command alone does not publish, and
the site stays on the old deploy. Do not hand-edit synced content under
`docs/`; the next sync overwrites it.

## 5. NPS relay function

`netlify/functions/nps.mts` is deployed with the site, so rolling back the
site also rolls back the function. Hub pull routes answering 503 means the
`NPS_RELAY_HUB_SECRET_SHA256` site environment variable is unset; that is a
configuration issue, not a deploy regression. The deploy smoke check now fails
on it (unauthenticated `/api/nps/pending` returned 503, not 401), but the site
was already published — the check runs after the deploy — so restore the
variable and redeploy ([nps-relay.md](nps-relay.md)); do not roll back for
this.

## 6. After the incident

Record what happened, the time to restore, and the follow-up fixes. Use the
[postmortem template](postmortem-template.md) if the outage reached users.
