/**
 * Syncs the built-in Hive skins' catalogue metadata from hivecommons/hive into
 * this repo for the storefront's "Built-in skins" section
 * (hivecommons/docs#841 follow-up).
 *
 * Built-in skins (the launch collection, the radical defaults and the
 * first-time skin) compile into every hive and cannot be marketplace
 * published: the `hive/` owner prefix is reserved. The storefront therefore
 * lists them from a synced manifest rather than from the hub catalogue.
 *
 * Source of truth is the committed skin index the hive repo generates
 * (src/pkg/dashboard/webstatic/testdata/skins/index.json) plus each skin's
 * compiled CSS sidecar, from which this script extracts a palette swatch and
 * the font stack. Both are read at HIVE_SKIN_PINNED_REF in
 * src/lib/skins/source-ref.ts, the same pin as the schema and widget syncs.
 *
 * Output: src/lib/skins/builtin.generated.json, committed like the schema so
 * the gallery builds offline; prebuild refreshes it before a real build.
 */
import fs from "node:fs";
import path from "node:path";

import {
  fetchTextWithTimeout,
  retryTransientFetchFailures,
} from "./fetch-with-timeout";
import { HIVE_SKIN_PINNED_REF } from "../src/lib/skins/source-ref";

/** Hive ref the built-in skins are read from. Same pin as the schema. */
export const HIVE_BUILTIN_REF =
  process.env.HIVE_BUILTIN_REF || HIVE_SKIN_PINNED_REF;

const BASE_SOURCE =
  "https://raw.githubusercontent.com/hivecommons/hive/" +
  `${HIVE_BUILTIN_REF}/src/pkg/dashboard/webstatic/testdata/skins/`;

const TARGET_FILE = path.join(
  process.cwd(),
  "src",
  "lib",
  "skins",
  "builtin.generated.json"
);

/** Swatch token order shown in the gallery card. */
const SWATCH_TOKENS = [
  "--brand",
  "--accent",
  "--chart-1",
  "--chart-2",
  "--surface-0",
  "--text",
] as const;

export interface BuiltinSkin {
  id: string;
  name: string;
  version: string;
  digest: string;
  surfaces: string[];
  swatch: string[];
  fontUi: string;
}

interface SkinIndexEntry {
  id: string;
  version: string;
  digest: string;
  file: string;
  surfaces?: string[];
}

interface SkinIndex {
  skins?: SkinIndexEntry[];
}

/** "hive/boomstick-96" -> "Boomstick 96". */
export function displayName(id: string): string {
  const slug = id.includes("/") ? id.slice(id.indexOf("/") + 1) : id;
  return slug
    .split("-")
    .map(part => (part ? part[0].toUpperCase() + part.slice(1) : part))
    .join(" ");
}

/** First value of each swatch token in the sidecar CSS, in order. */
export function extractSwatch(css: string): string[] {
  const swatch: string[] = [];
  for (const token of SWATCH_TOKENS) {
    const match = css.match(new RegExp(`${token}\\s*:\\s*([^;]+);`));
    if (match) {
      swatch.push(match[1].trim());
    }
  }
  return swatch;
}

/** The --font-ui stack when the sidecar defines one. */
export function extractFontUi(css: string): string {
  const match = css.match(/--font-ui\s*:\s*([^;]+);/);
  return match ? match[1].trim() : "";
}

async function fetchText(pathSuffix: string): Promise<string | null> {
  // raw.githubusercontent.com occasionally flakes with a transient 503
  // ("Backend.max_conn reached", #975); retry those so a flake does not
  // silently skip the catalogue refresh.
  const response = await retryTransientFetchFailures(() =>
    fetchTextWithTimeout(`${BASE_SOURCE}${pathSuffix}`)
  );
  if (!response.ok) {
    return null;
  }
  return response.body ?? null;
}

export async function syncBuiltinSkins(): Promise<void> {
  try {
    await syncBuiltinSkinsStrict();
  } catch (error) {
    // A build environment without reliable egress (Netlify) must not fail the
    // whole site build for a catalogue refresh: the generated manifest is
    // committed, so keep it and warn. CI still runs the strict path, and a
    // 404 or schema change still fails there.
    if (!fs.existsSync(TARGET_FILE)) {
      throw error;
    }
    console.warn(
      `built-in skin sync failed (${error instanceof Error ? error.message : String(error)}); keeping the committed manifest`
    );
  }
}

async function syncBuiltinSkinsStrict(): Promise<void> {
  const indexText = await fetchText("index.json");
  if (indexText === null) {
    throw new Error(
      `built-in skin index missing at hivecommons/hive@${HIVE_BUILTIN_REF}`
    );
  }
  const index = JSON.parse(indexText) as SkinIndex;
  const entries = index.skins ?? [];

  const skins: BuiltinSkin[] = [];
  for (const entry of entries) {
    const css = await fetchText(entry.file);
    if (css === null) {
      throw new Error(
        `built-in skin sidecar ${entry.file} missing at hivecommons/hive@${HIVE_BUILTIN_REF}`
      );
    }
    skins.push({
      id: entry.id,
      name: displayName(entry.id),
      version: entry.version,
      digest: entry.digest,
      surfaces: entry.surfaces ?? [],
      swatch: extractSwatch(css),
      fontUi: extractFontUi(css),
    });
  }

  skins.sort((a, b) => a.id.localeCompare(b.id));
  const output = {
    ref: HIVE_BUILTIN_REF,
    skins,
  };
  const rendered = `${JSON.stringify(output, null, 2)}\n`;
  const previous = fs.existsSync(TARGET_FILE)
    ? fs.readFileSync(TARGET_FILE, "utf8")
    : undefined;
  fs.mkdirSync(path.dirname(TARGET_FILE), { recursive: true });
  if (previous !== rendered) {
    fs.writeFileSync(TARGET_FILE, rendered);
    console.log(
      `synced ${skins.length} built-in skins from hivecommons/hive@${HIVE_BUILTIN_REF} -> ${path.relative(process.cwd(), TARGET_FILE)}`
    );
  } else {
    console.log(
      `built-in skins already current at hivecommons/hive@${HIVE_BUILTIN_REF}`
    );
  }
}

const isDirectRun =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  /sync-builtin-skins\.ts$/.test(process.argv[1] ?? "");

if (isDirectRun) {
  syncBuiltinSkins().catch(error => {
    console.error(error);
    process.exit(1);
  });
}
