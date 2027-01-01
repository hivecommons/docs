> **Synced from Hive.** This page is pulled from [hivecommons/hive@v6](https://github.com/hivecommons/hive/blob/v6/src/docs/api-reference/snapshots-and-style.md) during the docs build. Edit the canonical source in the Hive repository.

# Dashboard REST API reference — Snapshots and style

Part of the [Dashboard REST API reference](https://github.com/hivecommons/hive/blob/v6/src/docs/api-reference.md); see that page for how auth levels and `pkg/<file>.go` source citations (file only, never a line number) are read and checked. Edit this file for routes in this area; run `src/scripts/check-api-reference-citations.sh` to check that each cited file registers its route. A description too long for a table row goes in a `### <METHOD> <path>` section below the table, one sentence per line, linked from the Purpose cell.


| Method | Path | Auth | Purpose | Source |
|---|---|---|---|---|
| `GET` | `/api/style` | Public | Sanitized custom dashboard CSS | `pkg/dashboard/api.go` |
| `GET` | `/branding/custom.css` | Public | Operator branding stylesheet override, read per request, linked only when present at startup (see [branding](https://github.com/hivecommons/hive/blob/v6/src/docs/branding.md)) | `pkg/dashboard/server.go` |
| `GET` | `/api/snapshot/frame-ancestors` | Public | Snapshot framing allowlist | `pkg/dashboard/api.go` |
| `GET` | `/api/snapshot` | Public | Snapshot data | `pkg/dashboard/api.go` |
| `GET` | `/snapshot` | Public | Public read-only snapshot page | `pkg/dashboard/api.go` |
