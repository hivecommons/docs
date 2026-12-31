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
import { brotliCompressSync, brotliDecompressSync, constants } from "zlib";

// Listed in next.config.ts outputFileTracingIncludes, which is what ships it
// with the server function.
export const COMPILED_DOCS_DIR = path.join(process.cwd(), "compiled-docs");

// The copies add to the size of the server function, which Netlify limits.
// Brotli at this level is a third smaller than gzip; the maximum level (11)
// saves little more and adds most of a minute to the build.
const BROTLI_QUALITY = 9;

function header(source: string): string {
  return `// source sha256 ${createHash("sha256").update(source).digest("hex")}\n`;
}

function entryPath(file: string): string {
  return path.join(COMPILED_DOCS_DIR, `${file}.js.br`);
}

export function writeCompiledDoc(
  file: string,
  source: string,
  compiled: string
): void {
  const target = entryPath(file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(
    target,
    brotliCompressSync(header(source) + compiled, {
      params: { [constants.BROTLI_PARAM_QUALITY]: BROTLI_QUALITY },
    })
  );
}

/** The compiled form of `source`, or null when the build has none for it. */
export function readCompiledDoc(file: string, source: string): string | null {
  try {
    const entry = brotliDecompressSync(
      fs.readFileSync(entryPath(file))
    ).toString("utf-8");
    return entry.startsWith(header(source)) ? entry : null;
  } catch {
    // Missing or unreadable: the caller compiles the page and logs it.
    return null;
  }
}
