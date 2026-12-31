/**
 * Vendors the hub skin marketplace API goldens into this repo so the
 * storefront tests read what the hub really serves (hivecommons/docs#954).
 *
 * The goldens are written by a Go test in the hive repository at
 * src/pkg/hub/testdata/skinmarket/ (hivecommons/hive#26996). They are copied
 * byte for byte at the pinned ref in src/lib/skins/source-ref.ts, mirroring
 * scripts/sync-skin-schema.ts.
 *
 * Runs as a prebuild step via scripts/run-sync-step.ts: a failed fetch fails
 * the build unless DOCS_SYNC_OPTIONAL=1 keeps the committed copies. An
 * unreachable network keeps a committed copy; an HTTP error never does.
 */
import fs from "node:fs";
import path from "node:path";

import {
  fetchTextWithTimeout,
  retryTransientFetchFailures,
} from "./fetch-with-timeout";
import { HIVE_SKINMARKET_PINNED_REF } from "../src/lib/skins/source-ref";

/** Hive ref the goldens are copied from. */
export const HIVE_SKINMARKET_REF =
  process.env.HIVE_SKINMARKET_REF || HIVE_SKINMARKET_PINNED_REF;

/** Every golden the hive test writes. */
export const GOLDEN_NAMES = [
  "detail-remix",
  "detail",
  "list-new",
  "list",
  "requests",
  "reviews",
  "session",
  "week",
] as const;

const BASE_SOURCE =
  "https://raw.githubusercontent.com/hivecommons/hive/" +
  `${HIVE_SKINMARKET_REF}/src/pkg/hub/testdata/skinmarket/`;

const TARGET_DIR = path.join(process.cwd(), "src", "lib", "skins", "goldens");

async function syncGolden(name: string): Promise<void> {
  const url = `${BASE_SOURCE}${name}.golden`;
  const target = path.join(TARGET_DIR, `${name}.golden`);
  const previous = fs.existsSync(target)
    ? fs.readFileSync(target, "utf8")
    : undefined;

  let response: Awaited<ReturnType<typeof fetchTextWithTimeout>>;
  try {
    // raw.githubusercontent.com occasionally flakes with a transient 503
    // ("Backend.max_conn reached", #975); retry those before falling back.
    response = await retryTransientFetchFailures(() =>
      fetchTextWithTimeout(url)
    );
  } catch (error) {
    if (previous === undefined) throw error;
    console.warn(
      `${name}.golden fetch failed (${error instanceof Error ? error.message : String(error)}); keeping the committed copy`
    );
    return;
  }
  if (!response.ok) {
    throw new Error(
      `failed to fetch ${url}: ${response.status} ${response.statusText}`
    );
  }
  if (previous !== response.body) {
    fs.writeFileSync(target, response.body);
    console.log(
      `synced ${name}.golden from hivecommons/hive@${HIVE_SKINMARKET_REF}`
    );
  } else {
    console.log(
      `${name}.golden already current at hivecommons/hive@${HIVE_SKINMARKET_REF}`
    );
  }
}

async function main(): Promise<void> {
  fs.mkdirSync(TARGET_DIR, { recursive: true });
  for (const name of GOLDEN_NAMES) {
    await syncGolden(name);
  }
}

const isDirectRun =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  /sync-skin-goldens\.ts$/.test(process.argv[1] ?? "");

if (isDirectRun) {
  main().catch(error => {
    console.error(error);
    process.exit(1);
  });
}
