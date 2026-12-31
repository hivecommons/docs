// Drives scripts/sync-skin-goldens.ts end to end, in process, the same way
// scripts/sync-skin-schema.test.ts does.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { HIVE_SKINMARKET_PINNED_REF } from "../src/lib/skins/source-ref";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const scriptPath = path.join(repoRoot, "scripts", "sync-skin-goldens.ts");
const workRoot = path.join(repoRoot, ".test-work", "sync-skin-goldens");
const NAMES = [
  "detail-remix",
  "detail",
  "list-new",
  "list",
  "requests",
  "reviews",
  "session",
  "week",
];
const BODY = '{\n  "a": 1\n}\n';

let targetDir: string;
let cwdSpy: ReturnType<typeof vi.spyOn>;
let exitSpy: ReturnType<typeof vi.spyOn>;
let logSpy: ReturnType<typeof vi.spyOn>;
let warnSpy: ReturnType<typeof vi.spyOn>;
let errSpy: ReturnType<typeof vi.spyOn>;
let origArgv1: string;
let origFetch: typeof globalThis.fetch;
let requestedUrls: string[];

function stubFetch(status = 200) {
  globalThis.fetch = (async (input: string | URL | Request) => {
    requestedUrls.push(String(input instanceof Request ? input.url : input));
    return new Response(BODY, { status });
  }) as typeof globalThis.fetch;
}

function failFetch(thrown: unknown) {
  globalThis.fetch = (async () => {
    throw thrown;
  }) as typeof globalThis.fetch;
}

function seed(body: string) {
  fs.mkdirSync(targetDir, { recursive: true });
  for (const name of NAMES) {
    fs.writeFileSync(path.join(targetDir, `${name}.golden`), body);
  }
}

function read(name: string): string {
  return fs.readFileSync(path.join(targetDir, `${name}.golden`), "utf8");
}

/** Import with the direct-run guard armed; settles once `done` holds. */
async function runScript(done: () => boolean): Promise<void> {
  process.argv[1] = scriptPath;
  vi.resetModules();
  await import(scriptPath);
  await vi.waitFor(
    () => {
      if (!done()) throw new Error("sync still running");
    },
    { timeout: 5_000, interval: 5 }
  );
}

beforeEach(() => {
  fs.mkdirSync(workRoot, { recursive: true });
  const caseDir = fs.mkdtempSync(path.join(workRoot, "case-"));
  targetDir = path.join(caseDir, "src", "lib", "skins", "goldens");
  cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(caseDir);
  exitSpy = vi
    .spyOn(process, "exit")
    .mockImplementation((() => undefined) as never);
  logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  origArgv1 = process.argv[1];
  origFetch = globalThis.fetch;
  requestedUrls = [];
  vi.stubEnv("HIVE_SKINMARKET_REF", "");
});

afterEach(() => {
  cwdSpy.mockRestore();
  exitSpy.mockRestore();
  logSpy.mockRestore();
  warnSpy.mockRestore();
  errSpy.mockRestore();
  process.argv[1] = origArgv1;
  globalThis.fetch = origFetch;
  vi.unstubAllEnvs();
  fs.rmSync(workRoot, { recursive: true, force: true });
});

describe("sync-skin-goldens main()", () => {
  it("copies every golden byte for byte from the pinned ref", async () => {
    stubFetch();
    await runScript(() => logSpy.mock.calls.length === NAMES.length);
    expect(requestedUrls).toEqual(
      NAMES.map(
        name =>
          `https://raw.githubusercontent.com/hivecommons/hive/${HIVE_SKINMARKET_PINNED_REF}/src/pkg/hub/testdata/skinmarket/${name}.golden`
      )
    );
    for (const name of NAMES) expect(read(name)).toBe(BODY);
  });

  it("leaves current copies alone", async () => {
    seed(BODY);
    stubFetch();
    await runScript(() => logSpy.mock.calls.length === NAMES.length);
    expect(String(logSpy.mock.calls[0][0])).toContain("already current");
  });

  it("honours the HIVE_SKINMARKET_REF override", async () => {
    vi.stubEnv("HIVE_SKINMARKET_REF", "v6.999.0");
    stubFetch();
    await runScript(() => logSpy.mock.calls.length === NAMES.length);
    expect(requestedUrls[0]).toContain("/hivecommons/hive/v6.999.0/");
  });

  it.each([new Error("net down"), "net down"])(
    "keeps the committed copies when the network fails (%s)",
    async thrown => {
      seed("kept");
      failFetch(thrown);
      // Retries off: eight goldens would otherwise each burn the full
      // ~15.5s retry window before falling back to the committed copy.
      vi.stubEnv("DOCS_SYNC_TRANSIENT_RETRIES", "0");
      await runScript(() => warnSpy.mock.calls.length === NAMES.length);
      expect(exitSpy).not.toHaveBeenCalled();
      expect(read("week")).toBe("kept");
    }
  );

  it("fails when the network fails and there is no copy", async () => {
    failFetch(new Error("net down"));
    vi.stubEnv("DOCS_SYNC_TRANSIENT_RETRIES", "0");
    await runScript(() => exitSpy.mock.calls.length > 0);
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it("fails on an HTTP error even with a committed copy", async () => {
    seed("kept");
    stubFetch(404);
    await runScript(() => exitSpy.mock.calls.length > 0);
    expect(exitSpy).toHaveBeenCalledWith(1);
  });
});
