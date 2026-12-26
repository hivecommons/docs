/**
 * Every file under docs/content must compile as MDX.
 *
 * A page that does not compile still answers 200, with its raw markdown in a
 * `<pre>`, so nothing else fails when a content resync breaks one
 * (hivecommons/docs#973). Each file goes through DocPage itself rather than a
 * copy of its preprocessing steps, so this cannot drift from what is served.
 */
import { describe, expect, it, vi } from "vitest";
import fs from "fs";
import path from "path";
import type { ReactElement } from "react";

const { compileErrors } = vi.hoisted(() => ({
  compileErrors: [] as string[],
}));

// The real compiler, with the error DocPage swallows kept for the report.
vi.mock("nextra/compile", async importOriginal => {
  const actual = await importOriginal<typeof import("nextra/compile")>();
  return {
    ...actual,
    compileMdx: async (...args: Parameters<typeof actual.compileMdx>) => {
      try {
        return await actual.compileMdx(...args);
      } catch (error) {
        compileErrors.push(String(error));
        throw error;
      }
    },
  };
});

// Same shim as docs-page-render.test.ts: nextra picks the dev JSX runtime
// whenever NODE_ENV is not "production", which compileMdx's output lacks.
vi.mock("nextra/evaluate", async () => {
  const runtime = await import("react/jsx-runtime");
  return {
    evaluate(rawJs: string, components = {}) {
      const hydrateFn = Reflect.construct(Function, ["$", rawJs]);
      return hydrateFn({ ...runtime, useMDXComponents: () => components });
    },
  };
});

import DocPage from "../app/docs/[...slug]/page";

const CONTENT_ROOT = path.resolve(__dirname, "../../docs/content");
// The largest pages are several hundred kilobytes, and the first compile
// also pays for the cold start.
const COMPILE_TIMEOUT_MS = 120_000;

const files = fs
  .readdirSync(CONTENT_ROOT, { recursive: true, encoding: "utf-8" })
  .filter(file => /\.mdx?$/.test(file))
  .map(file => file.split(path.sep).join("/"))
  .sort();

describe("docs content compiles", () => {
  it("finds the content files", () => {
    expect(files).toContain("hive/hive-merge.md");
  });

  it.each(files)(
    "%s",
    async file => {
      compileErrors.length = 0;
      const slug = file.replace(/\.mdx?$/, "").split("/");
      const page = (await DocPage({
        params: Promise.resolve({ slug }),
      })) as ReactElement<{
        children: ReactElement | ReactElement[];
      }>;

      expect(compileErrors).toEqual([]);
      // The page body is the layout's last child; `<pre>` is the fallback.
      const body = [page.props.children].flat().at(-1);
      expect(body?.type).not.toBe("pre");
    },
    COMPILE_TIMEOUT_MS
  );
});
