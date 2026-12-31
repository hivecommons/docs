/**
 * Syncs the Hive skin JSON schema into this repo for browser-side validation
 * on the /skins storefront (RFC hivecommons/hive#22969 §2, hivecommons/docs#836).
 *
 * The schema is generated in the hive repository at
 * src/pkg/dashboard/skin/skin.schema.json (`go generate`, CI-enforced there).
 * This script copies it at a PINNED v6 tag — the skin package is v6-only, so
 * the copy tracks a reviewed schema version rather than the tip of the
 * sync branch of scripts/sync-hive-docs.ts. The pin moves forward
 * deliberately, like every other sync pin in this repo; bump it in the same
 * PR that needs a newer schema.
 *
 * Runs as a prebuild step via scripts/run-sync-step.ts: a failed fetch falls
 * back to the committed copy below (src/lib/skins/schema.json) and exits 0 —
 * this script catches its own failure, so the build stays green without
 * DOCS_SYNC_OPTIONAL=1 wherever the committed schema exists; only a checkout
 * with no committed copy fails. Spokes and the hub always re-validate in Go;
 * the copied schema is a convenience for the web Studio and submit flow, not
 * the gate.
 */
import fs from "node:fs";
import path from "node:path";

import {
  fetchTextWithTimeout,
  retryTransientFetchFailures,
} from "./fetch-with-timeout";
import { HIVE_SKIN_PINNED_REF } from "../src/lib/skins/source-ref";

/** Hive ref the schema is copied from. v6-only package; newest v6 tag. */
export const HIVE_SKIN_REF = process.env.HIVE_SKIN_REF || HIVE_SKIN_PINNED_REF;

const SCHEMA_SOURCE =
  "https://raw.githubusercontent.com/hivecommons/hive/" +
  `${HIVE_SKIN_REF}/src/pkg/dashboard/skin/skin.schema.json`;

const TARGET = path.join(process.cwd(), "src", "lib", "skins", "schema.json");

/** Normalize the fetched schema to the exact bytes this script writes. */
export function formatSchema(raw: string): string {
  const parsed = JSON.parse(raw) as unknown;
  return `${JSON.stringify(parsed, null, 2)}\n`;
}

async function main() {
  // raw.githubusercontent.com occasionally flakes with a transient 503
  // ("Backend.max_conn reached", #975); retry those before failing the build.
  const response = await retryTransientFetchFailures(() =>
    fetchTextWithTimeout(SCHEMA_SOURCE)
  );
  if (!response.ok) {
    throw new Error(
      `failed to fetch ${SCHEMA_SOURCE}: ${response.status} ${response.statusText}`
    );
  }
  const next = formatSchema(response.body);
  const previous = fs.existsSync(TARGET)
    ? fs.readFileSync(TARGET, "utf8")
    : undefined;
  if (previous !== next) {
    fs.mkdirSync(path.dirname(TARGET), { recursive: true });
    fs.writeFileSync(TARGET, next);
    console.log(
      `synced skin schema from hivecommons/hive@${HIVE_SKIN_REF} -> ${path.relative(process.cwd(), TARGET)}`
    );
  } else {
    console.log(
      `skin schema already current at hivecommons/hive@${HIVE_SKIN_REF}`
    );
  }
}

const isDirectRun =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  /sync-skin-schema\.ts$/.test(process.argv[1] ?? "");

if (isDirectRun) {
  main().catch(error => {
    // A build environment without reliable egress must not fail the site
    // build for a schema refresh: the schema is committed and CI keeps it
    // current. Anything missing locally still fails.
    if (fs.existsSync(TARGET)) {
      console.warn(
        `skin schema sync failed (${error instanceof Error ? error.message : String(error)}); keeping the committed schema`
      );
      return;
    }
    console.error(error);
    process.exit(1);
  });
}
