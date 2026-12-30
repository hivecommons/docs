/**
 * Every file under docs/content must compile as MDX.
 *
 * A page that does not compile still answers 200, with its raw markdown in a
 * `<pre>`, so nothing else fails when a content resync breaks one
 * (hivecommons/docs#973). Each file goes through DocPage itself rather than a
 * copy of its preprocessing steps, so this cannot drift from what is served.
 *
 * The compiles are CPU-bound and independent, so the suite is split across
 * SHARD_COUNT test files (shard-N.test.ts): Vitest runs files in parallel
 * workers but the tests inside one file serially (hivecommons/docs#1029).
 */
import { beforeAll, describe, expect, it, vi } from "vitest";
import fs from "fs";
import path from "path";
import type { ReactElement } from "react";

export const SHARD_COUNT = 8;

const CONTENT_ROOT = path.resolve(__dirname, "../../../docs/content");
// The largest pages are several hundred kilobytes, and the first compile
// also pays for the cold start.
const COMPILE_TIMEOUT_MS = 120_000;

const files = fs
  .readdirSync(CONTENT_ROOT, { recursive: true, encoding: "utf-8" })
  .filter(file => /\.mdx?$/.test(file))
  .map(file => file.split(path.sep).join("/"))
  .sort();

export function describeShard(shard: number): void {
  const bucket = files.filter((_, index) => index % SHARD_COUNT === shard);
  const compileErrors: string[] = [];
  let DocPage: typeof import("../../app/docs/[...slug]/page").default;

  describe(`docs content compiles (shard ${shard}/${SHARD_COUNT})`, () => {
    beforeAll(async () => {
      // The real compiler, with the error DocPage swallows kept for the report.
      vi.doMock("nextra/compile", async () => {
        const actual =
          await vi.importActual<typeof import("nextra/compile")>(
            "nextra/compile"
          );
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
      // Same shim as docs-page-render.test.ts: nextra picks the dev JSX
      // runtime whenever NODE_ENV is not "production", which compileMdx's
      // output lacks.
      vi.doMock("nextra/evaluate", async () => {
        const runtime = await import("react/jsx-runtime");
        return {
          evaluate(rawJs: string, components = {}) {
            const hydrateFn = Reflect.construct(Function, ["$", rawJs]);
            return hydrateFn({
              ...runtime,
              useMDXComponents: () => components,
            });
          },
        };
      });
      DocPage = (await import("../../app/docs/[...slug]/page")).default;
    }, COMPILE_TIMEOUT_MS);

    if (shard === 0) {
      it("finds the content files", () => {
        expect(files).toContain("hive/hive-merge.md");
        expect(files.length).toBeGreaterThanOrEqual(SHARD_COUNT);
      });
    }

    it.each(bucket)(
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
}
