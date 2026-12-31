/**
 * scripts/compile-docs.ts writes the copies the docs page serves instead of
 * compiling markdown on each request (hivecommons/docs#1079).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../next.config";

const COMPILE_TIMEOUT_MS = 60_000;
const COMPILED_DIR = "compiled-docs";
const originalArgv = process.argv;

let root: string;

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "compile-docs-"));
  vi.spyOn(process, "cwd").mockReturnValue(root);
  vi.resetModules();
});

afterEach(() => {
  process.argv = originalArgv;
  vi.restoreAllMocks();
  fs.rmSync(root, { recursive: true, force: true });
});

function writeContent(file: string, source: string) {
  const target = path.join(root, "docs", "content", file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, source);
}

describe("compile-docs", () => {
  it(
    "compiles every page, drops old copies and skips a page that fails",
    async () => {
      const page = "# Guide\n\n[Next](next.md) and ![shot](images/a.png)\n";
      writeContent("hive/guide.md", page);
      writeContent("top.mdx", "# Top\n");
      writeContent("hive/broken.md", "<details>\n\nnever closed\n");
      writeContent("hive/images/notes.txt", "not a page");
      const stale = path.join(root, COMPILED_DIR, "hive", "gone.md.js.gz");
      fs.mkdirSync(path.dirname(stale), { recursive: true });
      fs.writeFileSync(stale, "");
      vi.spyOn(console, "error").mockImplementation(() => {});
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

      const { compileDocs } = await import("./compile-docs");
      const result = await compileDocs();

      expect(result).toEqual({ compiled: 2, failed: ["hive/broken.md"] });
      expect(String(warn.mock.calls[0][0])).toContain("hive/broken.md");
      expect(fs.existsSync(stale)).toBe(false);

      const { readCompiledDoc } = await import("../src/lib/compiledDocs");
      const compiled = readCompiledDoc("hive/guide.md", page);
      // Links and images resolve against the page's own directory.
      expect(compiled).toContain("/docs-images/hive/images/a.png");
      expect(readCompiledDoc("hive/guide.md", `${page}edited`)).toBeNull();
      expect(readCompiledDoc("top.mdx", "# Top\n")).not.toBeNull();
    },
    COMPILE_TIMEOUT_MS
  );

  it(
    "runs as a command and reports the count",
    async () => {
      writeContent("top.md", "# Top\n");
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      process.argv = ["node", "scripts/compile-docs.ts"];

      await import("./compile-docs");

      await vi.waitFor(
        () =>
          expect(log).toHaveBeenCalledWith(
            "compile-docs: compiled 1, failed 0"
          ),
        COMPILE_TIMEOUT_MS
      );
    },
    COMPILE_TIMEOUT_MS
  );

  it("ships the compiled pages with the docs route", () => {
    expect(nextConfig.outputFileTracingIncludes).toEqual({
      "/docs/**": [`./${COMPILED_DIR}/**/*`],
    });
  });
});
