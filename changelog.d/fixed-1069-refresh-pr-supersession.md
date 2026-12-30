- The daily **Refresh docs/content mirrors** pull request body no longer ends
  `Refs #496`: the hive supersession sweep read that as a claim on the
  long-closed drift issue and closed each day's resync PR unmerged while the
  workflow stayed green, so the committed mirrors under `docs/content/` — the
  production rollback fallback — silently stopped updating. The
  `docs-mirror-refresh` runbook now covers recognizing and recovering from a
  refresh PR closed unmerged (hivecommons/docs#1069).
