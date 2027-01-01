> **Synced from Hive.** This page is pulled from [hivecommons/hive@v6](https://github.com/hivecommons/hive/blob/v6/src/docs/knowledge/trusted-scripts-tree-repin.md) during the docs build. Edit the canonical source in the Hive repository.

---
title: Editing src/scripts/ requires re-pinning trusted-scripts.pin
type: gotcha
layer: project
state: approved
tags: [repo:hivecommons/hive, ci, governance, scripts]
source: AGENTS.md (moved 2026-11-07, hivecommons/hive#17047)
scope:
  paths: [src/scripts/**, .github/scripts/integration-governance.cjs, .github/scripts/trusted-scripts.pin]
  labels: []
  lanes: []
---

A PR that adds, removes or changes a file under `src/scripts/` must update that file's line in `.github/scripts/trusted-scripts.pin` (one `<mode> <blob> <path>` line per file, sorted by path); otherwise `build-and-test` fails, and the message names the file. Regenerate it with `.github/scripts/trusted-scripts-pin.sh > .github/scripts/trusted-scripts.pin`. One line per file means two PRs that edit different scripts do not conflict on the pin.
