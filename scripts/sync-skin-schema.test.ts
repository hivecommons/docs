// Drives scripts/sync-skin-schema.ts main() end to end, in process, the same
// way scripts/sync-hive-docs.main.test.ts does: point process.cwd() at a
// throwaway dir, set process.argv[1] so the direct-run guard fires, replace
// globalThis.fetch with a stub, and dynamic-import the module after
// vi.resetModules(). Each case waits for the closing log line or
// process.exit.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { HIVE_SKIN_PINNED_REF } from "../src/lib/skins/source-ref";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const scriptPath = path.join(repoRoot, "scripts", "sync-skin-schema.ts");
const workRoot = path.join(repoRoot, ".test-work", "sync-skin-schema");

const SCHEMA_BODY =
  JSON.stringify(
    {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      title: "Hive skin",
    },
    null,
    2
  ) + "\n";

// The script re-serializes what it fetched: same key order (the generated
// schema is already sorted upstream), 2-space indent, trailing newline.
const NORMALIZED = SCHEMA_BODY;

let caseDir: string;
let cwdSpy: ReturnType<typeof vi.spyOn>;
let exitSpy: ReturnType<typeof vi.spyOn>;
let logSpy: ReturnType<typeof vi.spyOn>;
let errSpy: ReturnType<typeof vi.spyOn>;
let origArgv1: string | undefined;
let origEnvRef: string | undefined;
let origFetch: typeof globalThis.fetch;
let statusForUrl: number;
let requestedUrls: string[];

function stubFetch() {
  requestedUrls = [];
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input instanceof Request ? input.url : input);
    requestedUrls.push(url);
    return new Response(statusForUrl === 200 ? SCHEMA_BODY : "missing", {
      status: statusForUrl,
      statusText: statusForUrl === 200 ? "OK" : "Not Found",
    });
  }) as typeof globalThis.fetch;
}

/** Import the script with the direct-run guard armed; settles once the run
 * logs its closing line or exits, like the sync-hive-docs main test. */
async function runScript(): Promise<void> {
  process.argv[1] = scriptPath;
  vi.resetModules();
  await import(scriptPath);
  await vi.waitFor(
    () => {
      const done =
        exitSpy.mock.calls.length > 0 || logSpy.mock.calls.length > 0;
      if (!done) throw new Error("sync still running");
    },
    { timeout: 5_000, interval: 5 }
  );
}

function logs(): string {
  return logSpy.mock.calls
    .map((call: unknown[]) => call.map(String).join(" "))
    .join("\n");
}

beforeEach(() => {
  fs.mkdirSync(workRoot, { recursive: true });
  caseDir = fs.mkdtempSync(path.join(workRoot, "case-"));
  cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(caseDir);
  exitSpy = vi
    .spyOn(process, "exit")
    .mockImplementation((() => undefined) as never);
  logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  origArgv1 = process.argv[1];
  origEnvRef = process.env.HIVE_SKIN_REF;
  origFetch = globalThis.fetch;
  statusForUrl = 200;
  delete process.env.HIVE_SKIN_REF;
});

afterEach(() => {
  vi.unstubAllEnvs();
  cwdSpy.mockRestore();
  exitSpy.mockRestore();
  logSpy.mockRestore();
  errSpy.mockRestore();
  if (origArgv1 === undefined) {
    delete (process.argv as unknown as Record<number, string>)[1];
  } else {
    process.argv[1] = origArgv1;
  }
  if (origEnvRef === undefined) delete process.env.HIVE_SKIN_REF;
  else process.env.HIVE_SKIN_REF = origEnvRef;
  globalThis.fetch = origFetch;
  fs.rmSync(workRoot, { recursive: true, force: true });
});

describe("sync-skin-schema main()", () => {
  it("writes the normalized schema fetched at the pinned v6 ref", async () => {
    stubFetch();
    await runScript();
    expect(requestedUrls).toEqual([
      `https://raw.githubusercontent.com/hivecommons/hive/${HIVE_SKIN_PINNED_REF}/src/pkg/dashboard/skin/skin.schema.json`,
    ]);
    expect(
      fs.readFileSync(
        path.join(caseDir, "src", "lib", "skins", "schema.json"),
        "utf8"
      )
    ).toBe(NORMALIZED);
    expect(logs()).toContain(
      `synced skin schema from hivecommons/hive@${HIVE_SKIN_PINNED_REF}`
    );
  });

  it("keeps an unchanged schema without rewriting it", async () => {
    stubFetch();
    fs.mkdirSync(path.join(caseDir, "src", "lib", "skins"), {
      recursive: true,
    });
    fs.writeFileSync(
      path.join(caseDir, "src", "lib", "skins", "schema.json"),
      NORMALIZED
    );
    await runScript();
    expect(logs()).toContain(
      `already current at hivecommons/hive@${HIVE_SKIN_PINNED_REF}`
    );
  });

  it("no-ops when argv has no script entry", async () => {
    delete (process.argv as unknown as Record<number, string>)[1];
    vi.resetModules();
    await import(scriptPath);
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(exitSpy).not.toHaveBeenCalled();
  });

  it("keeps the committed schema when the network fails", async () => {
    const target = path.join(caseDir, "src", "lib", "skins", "schema.json");
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, '{"kept":true}\n');
    globalThis.fetch = (async () => {
      throw new Error("net down");
    }) as typeof globalThis.fetch;
    // Retries off: this case asserts the fallback, not the retry window the
    // fetch would otherwise spend ~15.5s sleeping through before failing.
    vi.stubEnv("DOCS_SYNC_TRANSIENT_RETRIES", "0");
    process.argv[1] = scriptPath;
    vi.resetModules();
    await import(scriptPath);
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(exitSpy).not.toHaveBeenCalled();
    expect(fs.readFileSync(target, "utf8")).toBe('{"kept":true}\n');
  });

  it("keeps the committed schema when a non-Error value is thrown", async () => {
    const target = path.join(caseDir, "src", "lib", "skins", "schema.json");
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, '{"kept":true}\n');
    globalThis.fetch = (async () => {
      throw "net down";
    }) as typeof globalThis.fetch;
    vi.stubEnv("DOCS_SYNC_TRANSIENT_RETRIES", "0");
    process.argv[1] = scriptPath;
    vi.resetModules();
    await import(scriptPath);
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(exitSpy).not.toHaveBeenCalled();
  });

  it("retries a transient 503 and syncs the schema anyway", async () => {
    // The Fastly "Backend.max_conn reached" flake from hivecommons/docs#975:
    // the first fetch answers 503, the retry succeeds, and the run must not
    // fail (or silently keep the committed copy) on the flake alone.
    let flaked = false;
    requestedUrls = [];
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = String(input instanceof Request ? input.url : input);
      requestedUrls.push(url);
      if (!flaked) {
        flaked = true;
        return new Response("busy", {
          status: 503,
          statusText: "Service Unavailable",
        });
      }
      return new Response(SCHEMA_BODY, { status: 200, statusText: "OK" });
    }) as typeof globalThis.fetch;
    await runScript();
    expect(flaked).toBe(true);
    expect(requestedUrls).toEqual([
      `https://raw.githubusercontent.com/hivecommons/hive/${HIVE_SKIN_PINNED_REF}/src/pkg/dashboard/skin/skin.schema.json`,
      `https://raw.githubusercontent.com/hivecommons/hive/${HIVE_SKIN_PINNED_REF}/src/pkg/dashboard/skin/skin.schema.json`,
    ]);
    expect(
      fs.readFileSync(
        path.join(caseDir, "src", "lib", "skins", "schema.json"),
        "utf8"
      )
    ).toBe(NORMALIZED);
  });

  it("honours the HIVE_SKIN_REF override", async () => {
    stubFetch();
    process.env.HIVE_SKIN_REF = "v6.999.0";
    await runScript();
    expect(requestedUrls).toEqual([
      "https://raw.githubusercontent.com/hivecommons/hive/v6.999.0/src/pkg/dashboard/skin/skin.schema.json",
    ]);
  });

  it("exits non-zero when the fetch fails (strict CI behaviour)", async () => {
    statusForUrl = 404;
    stubFetch();
    await runScript();
    expect(exitSpy).toHaveBeenCalledWith(1);
  });
});

describe("formatSchema", () => {
  it("pretty-prints with a stable 2-space format and trailing newline", async () => {
    process.argv[1] = path.join(repoRoot, "scripts", "something-else.ts");
    vi.resetModules();
    const { formatSchema } = await import(scriptPath);
    expect(formatSchema('{"b":1,"a":{"d":2,"c":3}}')).toBe(
      '{\n  "b": 1,\n  "a": {\n    "d": 2,\n    "c": 3\n  }\n}\n'
    );
  });
});
