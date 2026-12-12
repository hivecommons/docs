/**
 * Syncs the Hive Übersicht widget source files into this repo for self-contained
 * downloads on the /skins/widgets gallery (hivecommons/docs#841 follow-up).
 *
 * The widget files live in hivecommons/hive at dashboard/ubersicht/*.widget.jsx.
 * This script copies them at the SAME pinned v6 ref used by
 * src/lib/skins/source-ref.ts (HIVE_SKIN_PINNED_REF) into
 * public/widgets/download/<name>.widget.jsx, mirroring the skin schema sync
 * pattern (scripts/sync-skin-schema.ts).
 *
 * Runs as a prebuild step via scripts/run-sync-step.ts: a failed fetch fails
 * the build (CI and Netlify) unless DOCS_SYNC_OPTIONAL=1 keeps the committed
 * copy for offline local work. The strict check activates only when the files
 * exist at the pinned tag — until the hive widgets PR merges, the sync is
 * tolerant in dev (logs a warning) but strict in CI once the files are present.
 */
import fs from "node:fs";
import path from "node:path";

import { fetchTextWithTimeout } from "./fetch-with-timeout";
import { HIVE_SKIN_PINNED_REF } from "../src/lib/skins/source-ref";

/** Hive ref the widget sources are copied from. Same pin as the skin schema. */
export const HIVE_WIDGET_REF =
  process.env.HIVE_WIDGET_REF || HIVE_SKIN_PINNED_REF;

const WIDGET_NAMES = [
  "activity",
  "cost",
  "governor",
  "contributors",
  "customers",
] as const;

const BASE_SOURCE =
  "https://raw.githubusercontent.com/hivecommons/hive/" +
  `${HIVE_WIDGET_REF}/dashboard/ubersicht/`;

const TARGET_DIR = path.join(process.cwd(), "public", "widgets", "download");

interface FetchResult {
  ok: boolean;
  body?: string;
  status: number;
  statusText: string;
}

async function fetchWidget(name: string): Promise<FetchResult> {
  const url = `${BASE_SOURCE}${name}.widget.jsx`;
  return fetchTextWithTimeout(url);
}

function ensureTargetDir(): void {
  fs.mkdirSync(TARGET_DIR, { recursive: true });
}

async function main(): Promise<void> {
  ensureTargetDir();

  let anyMissing = false;
  let anyFetched = false;

  for (const name of WIDGET_NAMES) {
    const targetPath = path.join(TARGET_DIR, `${name}.widget.jsx`);

    const response = await fetchWidget(name);
    if (!response.ok) {
      if (response.status === 404) {
        anyMissing = true;
        console.warn(
          `widget ${name}.widget.jsx not found at hivecommons/hive@${HIVE_WIDGET_REF} (404) — will skip`
        );
        // Remove any stale file so we don't serve outdated content
        if (fs.existsSync(targetPath)) {
          fs.unlinkSync(targetPath);
          console.log(`removed stale ${targetPath}`);
        }
      } else {
        throw new Error(
          `failed to fetch ${BASE_SOURCE}${name}.widget.jsx: ${response.status} ${response.statusText}`
        );
      }
      continue;
    }

    anyFetched = true;
    const previous = fs.existsSync(targetPath)
      ? fs.readFileSync(targetPath, "utf8")
      : undefined;
    if (previous !== response.body) {
      fs.writeFileSync(targetPath, response.body!);
      console.log(
        `synced ${name}.widget.jsx from hivecommons/hive@${HIVE_WIDGET_REF} -> ${path.relative(process.cwd(), targetPath)}`
      );
    } else {
      console.log(
        `${name}.widget.jsx already current at hivecommons/hive@${HIVE_WIDGET_REF}`
      );
    }
  }

  // Strictness logic:
  // - If NO widgets were fetched (all 404), we're in pre-merge state: tolerate in
  //   dev (DOCS_SYNC_OPTIONAL=1 keeps old files) but the run-sync-step wrapper
  //   will still fail the build unless optional. This mirrors the schema sync.
  // - If SOME widgets were fetched but others 404, that's an inconsistency —
  //   fail loudly so we don't ship a partial set.
  // - If all fetched, success.
  if (anyMissing && anyFetched) {
    throw new Error(
      `partial widget sync: some widgets found at hivecommons/hive@${HIVE_WIDGET_REF} but others missing. ` +
        `All ${WIDGET_NAMES.length} widgets must be present at the pinned tag.`
    );
  }

  if (!anyFetched && !anyMissing) {
    // This shouldn't happen but guard anyway
    console.log("no widgets processed");
  }
}

const isDirectRun =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  /sync-widget-sources\.ts$/.test(process.argv[1] ?? "");

if (isDirectRun) {
  main().catch(error => {
    console.error(error);
    process.exit(1);
  });
}
