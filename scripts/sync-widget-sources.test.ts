// Drives scripts/sync-widget-sources.ts main() end to end, in process, the same
// way scripts/sync-skin-schema.test.ts does: point process.cwd() at a
// throwaway dir, set process.argv[1] so the direct-run guard fires, replace
// globalThis.fetch with a stub, and dynamic-import the module after
// vi.resetModules(). Each case waits for the closing log line or process.exit.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const scriptPath = path.join(repoRoot, "scripts", "sync-widget-sources.ts");
const workRoot = path.join(repoRoot, ".test-work", "sync-widget-sources");

const WIDGET_NAMES = [
  "activity",
  "cost",
  "governor",
  "contributors",
  "customers",
] as const;

const WIDGET_BODIES: Record<string, string> = {
  activity: "// activity.widget.jsx\nconsole.log('activity');\n",
  cost: "// cost.widget.jsx\nconsole.log('cost');\n",
  governor: "// governor.widget.jsx\nconsole.log('governor');\n",
  contributors: "// contributors.widget.jsx\nconsole.log('contributors');\n",
  customers: "// customers.widget.jsx\nconsole.log('customers');\n",
};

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

function warns(): string {
  return warnSpy.mock.calls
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
  statusForWidget = {
    activity: 200,
    cost: 200,
    governor: 200,
    contributors: 200,
    customers: 200,
  };
  delete process.env.HIVE_WIDGET_REF;
});

afterEach(() => {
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
  it("writes all five widget files fetched at the pinned v6 ref", async () => {
    stubFetch();
    await runScript();
    expect(requestedUrls).toEqual(
      WIDGET_NAMES.map(
        name =>
          `https://raw.githubusercontent.com/hivecommons/hive/v6.143.0/dashboard/ubersicht/${name}.widget.jsx`
      )
    );
    for (const name of WIDGET_NAMES) {
      const targetPath = path.join(
        caseDir,
        "public",
        "widgets",
        "download",
        `${name}.widget.jsx`
      );
      expect(fs.readFileSync(targetPath, "utf8")).toBe(WIDGET_BODIES[name]);
    }
    expect(logs()).toContain(
      "synced activity.widget.jsx from hivecommons/hive@v6"
    );
    expect(logs()).toContain("synced cost.widget.jsx from hivecommons/hive@v6");
    expect(logs()).toContain(
      "synced governor.widget.jsx from hivecommons/hive@v6"
    );
    expect(logs()).toContain(
      "synced contributors.widget.jsx from hivecommons/hive@v6"
    );
    expect(logs()).toContain(
      "synced customers.widget.jsx from hivecommons/hive@v6"
    );
  });

  it("keeps unchanged widget files without rewriting them", async () => {
    stubFetch();
    // Pre-create all widget files with the expected content
    for (const name of WIDGET_NAMES) {
      fs.mkdirSync(path.join(caseDir, "public", "widgets", "download"), {
        recursive: true,
      });
      fs.writeFileSync(
        path.join(
          caseDir,
          "public",
          "widgets",
          "download",
          `${name}.widget.jsx`
        ),
        WIDGET_BODIES[name]
      );
    }
    await runScript();
    for (const name of WIDGET_NAMES) {
      expect(logs()).toContain(
        `${name}.widget.jsx already current at hivecommons/hive@v6`
      );
    }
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

  it("warns and removes stale files when a widget 404s (pre-merge tolerance)", async () => {
    // Only activity exists; others 404
    statusForWidget = {
      activity: 200,
      cost: 404,
      governor: 404,
      contributors: 404,
      customers: 404,
    };
    stubFetch();
    // Pre-create all files so we can verify stale removal
    for (const name of WIDGET_NAMES) {
      fs.mkdirSync(path.join(caseDir, "public", "widgets", "download"), {
        recursive: true,
      });
      fs.writeFileSync(
        path.join(
          caseDir,
          "public",
          "widgets",
          "download",
          `${name}.widget.jsx`
        ),
        `// stale ${name}\n`
      );
    }
    await runScript();
    // Only activity should remain
    expect(
      fs.existsSync(
        path.join(
          caseDir,
          "public",
          "widgets",
          "download",
          "activity.widget.jsx"
        )
      )
    ).toBe(true);
    for (const name of ["cost", "governor", "contributors", "customers"]) {
      expect(
        fs.existsSync(
          path.join(
            caseDir,
            "public",
            "widgets",
            "download",
            `${name}.widget.jsx`
          )
        )
      ).toBe(false);
    }
    expect(warns()).toContain("not found at hivecommons/hive@v6.143.0 (404)");
    expect(logs()).toContain("removed stale");
  });

  it("exits non-zero when fetch fails with non-404 error (strict CI behaviour)", async () => {
    statusForWidget = {
      activity: 500,
      cost: 200,
      governor: 200,
      contributors: 200,
      customers: 200,
    };
    stubFetch();
    await runScript();
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it("exits non-zero on partial sync (some widgets found, others missing)", async () => {
    // activity and cost exist; others 404
    statusForWidget = {
      activity: 200,
      cost: 200,
      governor: 404,
      contributors: 404,
      customers: 404,
    };
    stubFetch();
    await runScript();
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(errSpy).toHaveBeenCalled();
    const errOutput = errSpy.mock.calls
      .map((call: unknown[]) => call.map(String).join(" "))
      .join("\n");
    expect(errOutput).toContain("partial widget sync");
  });
});
