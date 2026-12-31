- The site-rollback runbook's post-restore verification step no longer tells
  on-call that a 404 URL renders `public/404.html`, which production never
  serves as an error page; it now names the branded not-found page
  (`NotFoundUI`) that a root 404 URL actually renders, so the acceptance
  check can be executed as written (hivecommons/docs#1083).
