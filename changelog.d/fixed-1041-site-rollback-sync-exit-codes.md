- The `runbooks/site-rollback.md` triage section no longer lists
  `sync-widget-sources.ts` and `sync-skin-goldens.ts` among the syncs that
  catch their own failure and exit 0: both exit 1 on HTTP errors (a widget
  missing at the pinned ref, any non-2xx fetch), so on Netlify they do raise
  the `Docs sync fell back` annotation. The runbook's claims test now pins
  that split so the enumeration cannot drift again (hivecommons/docs#1041).
