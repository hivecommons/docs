/**
 * Store for docs pages compiled at build time (hivecommons/docs#1079).
 *
 * Every /docs response is rendered on demand because its HTML carries a CSP
 * nonce (src/lib/csp.ts), so it can never come from a cache. Compiling the
 * markdown is what made that slow: the largest pages took 10 to 15 seconds per
 * request. The compiled form holds no nonce, so scripts/compile-docs.ts writes
 * it once per build and the page only reads and evaluates it.
 *
 * Each entry starts with the hash of the markdown it came from. A page whose
 * markdown no longer matches ignores the entry and compiles it itself.
 */
import { createHash } from "crypto";
import fs from "fs";
import path from "path";
import { gunzipSync, gzipSync } from "zlib";

// Listed in next.config.ts outputFileTracingIncludes, which is what ships it
// with the server function.
export const COMPILED_DOCS_DIR = path.join(process.cwd(), "compiled-docs");

function header(source: string): string {
  return `// source sha256 ${createHash("sha256").update(source).digest("hex")}\n`;
}

function entryPath(file: string): string {
  return path.join(COMPILED_DOCS_DIR, `${file}.js.gz`);
}

export function writeCompiledDoc(
  file: string,
  source: string,
  compiled: string
): void {
  const target = entryPath(file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, gzipSync(header(source) + compiled));
}

/** The compiled form of `source`, or null when the build has none for it. */
export function readCompiledDoc(file: string, source: string): string | null {
  try {
    const entry = gunzipSync(fs.readFileSync(entryPath(file))).toString(
      "utf-8"
    );
    return entry.startsWith(header(source)) ? entry : null;
  } catch {
    // Missing or unreadable: the caller compiles the page and logs it.
    return null;
  }
}
