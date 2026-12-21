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
