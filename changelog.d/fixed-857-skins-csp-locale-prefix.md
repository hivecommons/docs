- The skins storefront's live preview and its session, vote, rating, report
  and publish actions now work on locale-prefixed URLs such as `/en/skins` and
  `/de/skins/<owner>/<slug>` (hivecommons/docs#857). Previously only bare
  `/skins/*` URLs got the storefront's Content-Security-Policy, so the browser
  blocked those calls elsewhere.
