// Drives scripts/sync-widget-sources.ts main() end to end, in process, the same
// way scripts/sync-skin-schema.test.ts does: point process.cwd() at a
// throwaway dir, set process.argv[1] so the direct-run guard fires, replace
// globalThis.fetch with a stub, and dynamic-import the module after
// vi.resetModules(). Each case waits for the closing log line or process.exit.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { HIVE_WIDGET_PINNED_REF } from "../src/lib/skins/source-ref";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const scriptPath = path.join(repoRoot, "scripts", "sync-widget-sources.ts");
const workRoot = path.join(repoRoot, ".test-work", "sync-widget-sources");

const WIDGET_NAMES = [
  "hive-status",
  "activity",
  "cost",
  "governor",
  "contributors",
  "customers",
  "activity-detail",
] as const;

const WIDGET_BODIES: Record<string, string> = Object.fromEntries(
  WIDGET_NAMES.map(name => [
    name,
    `// ${name}.widget.jsx\nconsole.log('${name}');\n`,
  ])
);

// The pinned ref comes from source-ref.ts so the tests track the real pin.
const EXPECTED_PIN = HIVE_WIDGET_PINNED_REF;

let caseDir: string;
let cwdSpy: ReturnType<typeof vi.spyOn>;
let exitSpy: ReturnType<typeof vi.spyOn>;
let logSpy: ReturnType<typeof vi.spyOn>;
let warnSpy: ReturnType<typeof vi.spyOn>;
let errSpy: ReturnType<typeof vi.spyOn>;
let origArgv1: string | undefined;
let origEnvRef: string | undefined;
let origFetch: typeof globalThis.fetch;
let statusForWidget: Record<string, number>;
let requestedUrls: string[];

function stubFetch() {
  requestedUrls = [];
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input instanceof Request ? input.url : input);
    requestedUrls.push(url);
    // Extract widget name from URL
    const match = url.match(/\/([^/]+)\.widget\.jsx$/);
    const widgetName = match ? match[1] : "unknown";
    const status = statusForWidget[widgetName] ?? 404;
    const body = WIDGET_BODIES[widgetName] ?? "missing";
    return new Response(status === 200 ? body : "missing", {
      status,
      statusText: status === 200 ? "OK" : "Not Found",
    });
  }) as typeof globalThis.fetch;
}

/** Import the script with the direct-run guard armed; settles once the run
 * logs its closing line or exits, like the sync-skin-schema main test. */
async function runScript(): Promise<void> {
  process.argv[1] = scriptPath;
  vi.resetModules();
  await import(scriptPath);
  await vi.waitFor(
    () => {
      const done =
        exitSpy.mock.calls.length > 0 ||
        logSpy.mock.calls.length > 0 ||
        warnSpy.mock.calls.length > 0;
      if (!done) throw new Error("sync still running");
    },
    { timeout: 5_000, interval: 5 }
  );
  // Let the remaining loop iterations settle against this test's mocks, so a
  // pending exit cannot land in a later test after the mocks are restored.
  await new Promise(resolve => setTimeout(resolve, 250));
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
  warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  origArgv1 = process.argv[1];
  origEnvRef = process.env.HIVE_WIDGET_REF;
  origFetch = globalThis.fetch;
  statusForWidget = Object.fromEntries(WIDGET_NAMES.map(name => [name, 200]));
  delete process.env.HIVE_WIDGET_REF;
});

afterEach(() => {
  vi.unstubAllEnvs();
  cwdSpy.mockRestore();
  exitSpy.mockRestore();
  logSpy.mockRestore();
  warnSpy.mockRestore();
  errSpy.mockRestore();
  if (origArgv1 === undefined) {
    delete (process.argv as unknown as Record<number, string>)[1];
  } else {
    process.argv[1] = origArgv1;
  }
  if (origEnvRef === undefined) delete process.env.HIVE_WIDGET_REF;
  else process.env.HIVE_WIDGET_REF = origEnvRef;
  globalThis.fetch = origFetch;
  fs.rmSync(workRoot, { recursive: true, force: true });
});

describe("sync-widget-sources main()", () => {
  it("writes the widget file fetched at the pinned v6 tag", async () => {
    stubFetch();
    await runScript();
    expect(requestedUrls).toEqual(
      WIDGET_NAMES.map(
        name =>
          `https://raw.githubusercontent.com/hivecommons/hive/${EXPECTED_PIN}/dashboard/ubersicht/${name}.widget.jsx`
      )
    );
    const targetPath = path.join(
      caseDir,
      "public",
      "widgets",
      "download",
      "hive-status.widget.jsx"
    );
    expect(fs.readFileSync(targetPath, "utf8")).toBe(
      WIDGET_BODIES["hive-status"]
    );
    expect(logs()).toContain(
      `synced hive-status.widget.jsx from hivecommons/hive@${EXPECTED_PIN}`
    );
  });

  it("keeps an unchanged widget file without rewriting it", async () => {
    stubFetch();
    fs.mkdirSync(path.join(caseDir, "public", "widgets", "download"), {
      recursive: true,
    });
    fs.writeFileSync(
      path.join(
        caseDir,
        "public",
        "widgets",
        "download",
        "hive-status.widget.jsx"
      ),
      WIDGET_BODIES["hive-status"]
    );
    await runScript();
    expect(logs()).toContain(
      `hive-status.widget.jsx already current at hivecommons/hive@${EXPECTED_PIN}`
    );
  });

  it("honours the HIVE_WIDGET_REF override", async () => {
    stubFetch();
    process.env.HIVE_WIDGET_REF = "v6.999.0";
    await runScript();
    expect(requestedUrls).toEqual(
      WIDGET_NAMES.map(
        name =>
          `https://raw.githubusercontent.com/hivecommons/hive/v6.999.0/dashboard/ubersicht/${name}.widget.jsx`
      )
    );
  });

  it("exits non-zero and removes the stale file when a linked widget 404s", async () => {
    statusForWidget = { "hive-status": 404 };
    // The remaining widgets still resolve so the failure is scoped to one.
    for (const name of WIDGET_NAMES) {
      if (name !== "hive-status") statusForWidget[name] = 200;
    }
    stubFetch();
    const dir = path.join(caseDir, "public", "widgets", "download");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "hive-status.widget.jsx"), "// stale\n");
    await runScript();
    await vi.waitFor(
      () => {
        if (exitSpy.mock.calls.length === 0) {
          throw new Error("exit not yet called");
        }
      },
      { timeout: 5_000, interval: 10 }
    );
    expect(exitSpy).toHaveBeenCalledWith(1);
    const errOutput = errSpy.mock.calls
      .map((call: unknown[]) => call.map(String).join(" "))
      .join("\n");
    expect(errOutput).toContain("widget sources missing");
    expect(errOutput).toContain("hive-status.widget.jsx");
    expect(fs.existsSync(path.join(dir, "hive-status.widget.jsx"))).toBe(false);
  });

  it("removes nothing when a 404 has no stale file", async () => {
    statusForWidget = { "hive-status": 404 };
    for (const name of WIDGET_NAMES) {
      if (name !== "hive-status") statusForWidget[name] = 200;
    }
    stubFetch();
    await runScript();
    await vi.waitFor(
      () => {
        if (exitSpy.mock.calls.length === 0) {
          throw new Error("exit not yet called");
        }
      },
      { timeout: 5_000, interval: 10 }
    );
    expect(exitSpy).toHaveBeenCalledWith(1);
    const output = errSpy.mock.calls
      .map((call: unknown[]) => call.map(String).join(" "))
      .join("\n");
    expect(output).toContain("hive-status.widget.jsx");
  });

  it("no-ops when argv has no script entry", async () => {
    stubFetch();
    delete (process.argv as unknown as Record<number, string>)[1];
    vi.resetModules();
    await import(scriptPath);
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(exitSpy).not.toHaveBeenCalled();
  });

  it("keeps committed copies when the network fails", async () => {
    const dir = path.join(caseDir, "public", "widgets", "download");
    fs.mkdirSync(dir, { recursive: true });
    for (const name of WIDGET_NAMES) {
      fs.writeFileSync(path.join(dir, `${name}.widget.jsx`), "// kept\n");
    }
    globalThis.fetch = (async () => {
      throw new Error("net down");
    }) as typeof globalThis.fetch;
    // Retries off: seven widgets would otherwise each burn the full ~15.5s
    // retry window before falling back to the committed copy.
    vi.stubEnv("DOCS_SYNC_TRANSIENT_RETRIES", "0");
    await runScript();
    expect(exitSpy).not.toHaveBeenCalled();
    expect(fs.readFileSync(path.join(dir, "activity.widget.jsx"), "utf8")).toBe(
      "// kept\n"
    );
  });

  it("fails when the network fails and there is no committed copy", async () => {
    globalThis.fetch = (async () => {
      throw new Error("net down");
    }) as typeof globalThis.fetch;
    vi.stubEnv("DOCS_SYNC_TRANSIENT_RETRIES", "0");
    await runScript();
    await vi.waitFor(() => expect(exitSpy).toHaveBeenCalledWith(1));
    // The build must fail on the fetch error itself: deleting the rethrow in
    // main() would still exit 1 via a TypeError on the undefined response.
    expect(errSpy).toHaveBeenCalledWith(
      expect.objectContaining({ message: "net down" })
    );
  });

  it("does nothing when imported outside a direct run", async () => {
    stubFetch();
    process.argv[1] = path.join(repoRoot, "scripts", "someone-else.ts");
    vi.resetModules();
    await import(scriptPath);
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(exitSpy).not.toHaveBeenCalled();
  });

  it("exits non-zero when fetch fails with non-404 error", async () => {
    statusForWidget = { "hive-status": 500 };
    for (const name of WIDGET_NAMES) {
      if (name !== "hive-status") statusForWidget[name] = 200;
    }
    stubFetch();
    // Retries off: a persistent 500 is transient-class, so the retry window
    // would sleep ~15.5s before the script gives up and exits 1.
    vi.stubEnv("DOCS_SYNC_TRANSIENT_RETRIES", "0");
    await runScript();
    expect(exitSpy).toHaveBeenCalledWith(1);
  });
});
