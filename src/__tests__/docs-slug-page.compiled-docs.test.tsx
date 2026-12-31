/**
 * The docs route is rendered on demand (CSP nonce), so compiling a page's
 * markdown per request made the largest pages take 10 to 15 seconds
 * (hivecommons/docs#1079). A production render must use the copy compiled at
 * build time, and must say so in the log when it cannot.
 */
import fs from "fs";
import os from "os";
import path from "path";
import { gzipSync } from "zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { compileMdx, evaluate } = vi.hoisted(() => ({
  compileMdx: vi.fn(async () => "/* compiled on demand */"),
  evaluate: vi.fn((_compiled: string) => ({ default: () => null, toc: [] })),
}));
vi.mock("nextra/compile", () => ({ compileMdx }));
vi.mock("nextra/evaluate", () => ({ evaluate }));

const FILE = "hive/governor.md";
const SOURCE = fs.readFileSync(path.resolve("docs/content", FILE), "utf-8");
const PARAMS = { params: Promise.resolve({ slug: ["hive", "governor"] }) };
const PREBUILT = "/* compiled at build time */";

let dir: string;
let store: typeof import("../lib/compiledDocs");
let DocPage: typeof import("../app/docs/[...slug]/page").default;
let errorSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "compiled-docs-"));
  vi.clearAllMocks();
  errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  fs.rmSync(dir, { recursive: true, force: true });
});

// The store resolves its directory from the working directory once, at import.
// Stub NODE_ENV only after this: React picks its JSX runtime when it loads.
async function loadIn(cwd: string) {
  const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(cwd);
  vi.resetModules();
  store = await import("../lib/compiledDocs");
  cwdSpy.mockRestore();
  DocPage = (await import("../app/docs/[...slug]/page")).default;
}

describe("DocPage with docs compiled at build time", () => {
  it("evaluates the build-time copy and never runs the compiler", async () => {
    await loadIn(dir);
    vi.stubEnv("NODE_ENV", "production");
    store.writeCompiledDoc(FILE, SOURCE, PREBUILT);

    await DocPage(PARAMS);

    expect(evaluate.mock.calls[0][0]).toContain(PREBUILT);
    expect(compileMdx).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it.each([
    ["is missing", () => {}],
    [
      "came from other markdown",
      () => store.writeCompiledDoc(FILE, `${SOURCE}\nedited`, PREBUILT),
    ],
    [
      "is corrupt",
      () => {
        store.writeCompiledDoc(FILE, SOURCE, PREBUILT);
        const entry = path.join(store.COMPILED_DOCS_DIR, `${FILE}.js.gz`);
        fs.writeFileSync(entry, gzipSync(PREBUILT).subarray(0, 12));
      },
    ],
  ])("compiles and logs the page when the copy %s", async (_name, arrange) => {
    await loadIn(dir);
    vi.stubEnv("NODE_ENV", "production");
    arrange();

    await DocPage(PARAMS);

    expect(compileMdx).toHaveBeenCalledTimes(1);
    expect(evaluate.mock.calls[0][0]).toBe("/* compiled on demand */");
    expect(JSON.parse(String(errorSpy.mock.calls[0][0]))).toMatchObject({
      message: "docs page compiled on demand",
      file: FILE,
    });
  });

  it("ignores the build-time copy outside production", async () => {
    await loadIn(dir);
    store.writeCompiledDoc(FILE, SOURCE, PREBUILT);

    await DocPage(PARAMS);

    expect(compileMdx).toHaveBeenCalledTimes(1);
    expect(errorSpy).not.toHaveBeenCalled();
  });
});
