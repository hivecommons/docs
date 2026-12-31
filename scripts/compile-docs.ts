#!/usr/bin/env node
/**
 * Compiles every markdown file under docs/content into compiled-docs/, so the
 * docs page does not compile it again on each request (hivecommons/docs#1079).
 *
 * Runs as the last prebuild step, after the syncs have written the content.
 * A file that does not compile is reported and skipped: the page then serves
 * its raw-text fallback, as it does without this step, and the docs-content
 * compile tests and the Build workflow's render check fail on it.
 */
import fs from "node:fs";
import path from "node:path";
import { compileDocSource, prepareDocSource } from "../src/lib/compileDoc";
import { COMPILED_DOCS_DIR, writeCompiledDoc } from "../src/lib/compiledDocs";

const CONTENT_ROOT = path.join(process.cwd(), "docs", "content");

export async function compileDocs(
  contentRoot: string = CONTENT_ROOT
): Promise<{ compiled: number; failed: string[] }> {
  fs.rmSync(COMPILED_DOCS_DIR, { recursive: true, force: true });

  const files = fs
    .readdirSync(contentRoot, { recursive: true, encoding: "utf-8" })
    .filter(file => /\.mdx?$/.test(file))
    .map(file => file.split(path.sep).join("/"))
    .sort();

  const failed: string[] = [];
  for (const file of files) {
    const source = fs.readFileSync(path.join(contentRoot, file), "utf-8");
    try {
      const compiled = await compileDocSource(prepareDocSource(source, file));
      writeCompiledDoc(file, source, compiled);
    } catch (error) {
      failed.push(file);
      console.warn(`compile-docs: ${file} does not compile: ${String(error)}`);
    }
  }
  return { compiled: files.length - failed.length, failed };
}

if (process.argv[1]?.endsWith("compile-docs.ts")) {
  compileDocs().then(({ compiled, failed }) => {
    console.log(`compile-docs: compiled ${compiled}, failed ${failed.length}`);
  });
}
