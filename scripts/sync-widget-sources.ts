/**
 * Syncs the Hive Übersicht widget source files into this repo for self-contained
 * downloads on the /skins/widgets gallery (hivecommons/docs#841 follow-up).
 *
 * The widget files live in hivecommons/hive at dashboard/ubersicht/*.widget.jsx.
 * This script copies them at the pinned v6 ref in
 * src/lib/skins/source-ref.ts (HIVE_WIDGET_PINNED_REF) into
 * public/widgets/download/<name>.widget.jsx, mirroring the skin schema sync
 * pattern (scripts/sync-skin-schema.ts).
 *
 * Runs as a prebuild step via scripts/run-sync-step.ts: a failed fetch fails
 * the build (CI and Netlify) unless DOCS_SYNC_OPTIONAL=1 keeps the committed
 * copy for offline local work. A widget the gallery links to that is missing
 * at the pinned ref (404) is an error, never a warning (hivecommons/docs#844).
 */
import fs from "node:fs";
import path from "node:path";

import {
  fetchTextWithTimeout,
  retryTransientFetchFailures,
} from "./fetch-with-timeout";
import { HIVE_WIDGET_PINNED_REF } from "../src/lib/skins/source-ref";

/** Hive ref the widget sources are copied from. Same pin as the skin schema. */
export const HIVE_WIDGET_REF =
  process.env.HIVE_WIDGET_REF || HIVE_WIDGET_PINNED_REF;

/** Widgets the gallery links to; every one must exist at the pinned ref. */
const WIDGET_NAMES = [
  "hive-status",
  "activity",
  "cost",
  "governor",
  "contributors",
  "customers",
  "activity-detail",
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
  // raw.githubusercontent.com occasionally flakes with a transient 503
  // ("Backend.max_conn reached", #975); retry those before failing the build.
  return retryTransientFetchFailures(() => fetchTextWithTimeout(url));
}

function ensureTargetDir(): void {
  fs.mkdirSync(TARGET_DIR, { recursive: true });
}

async function main(): Promise<void> {
  ensureTargetDir();

  const missing: string[] = [];

  for (const name of WIDGET_NAMES) {
    const targetPath = path.join(TARGET_DIR, `${name}.widget.jsx`);

    let response: FetchResult;
    try {
      response = await fetchWidget(name);
    } catch (error) {
      // Unreachable egress (a build environment without reliable network)
      // must not fail a site build while the committed copy is present; the
      // copy is current because CI runs the strict path. A missing local copy
      // still fails the build.
      if (fs.existsSync(targetPath)) {
        console.warn(
          `${name}.widget.jsx fetch failed (${error instanceof Error ? error.message : String(error)}); keeping the committed copy`
        );
        continue;
      }
      throw error;
    }
    if (!response.ok) {
      if (response.status === 404) {
        // Do not serve a stale copy of a file that no longer exists upstream
        if (fs.existsSync(targetPath)) {
          fs.unlinkSync(targetPath);
          console.log(`removed stale ${targetPath}`);
        }
        missing.push(name);
      } else {
        throw new Error(
          `failed to fetch ${BASE_SOURCE}${name}.widget.jsx: ${response.status} ${response.statusText}`
        );
      }
      continue;
    }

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

  // The gallery links to every name in WIDGET_NAMES, so any missing file would
  // ship a 404 download. Fail instead of warning.
  if (missing.length > 0) {
    throw new Error(
      `widget sources missing at hivecommons/hive@${HIVE_WIDGET_REF} (404): ${missing
        .map(name => `${name}.widget.jsx`)
        .join(", ")}. The widgets gallery links to them.`
    );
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
