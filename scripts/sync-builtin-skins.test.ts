// Drives scripts/sync-builtin-skins.ts end to end, in process, mirroring
// scripts/sync-widget-sources.test.ts: throwaway cwd, argv[1] armed for the
// direct-run guard, fetch stubbed, module re-imported per case.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const scriptPath = path.join(repoRoot, "scripts", "sync-builtin-skins.ts");
const workRoot = path.join(repoRoot, ".test-work", "sync-builtin-skins");

export const BUILTIN_REF = "v6.165.0";

const INDEX = {
  skins: [
    {
      id: "hive/basic-view",
      version: "1.0.0",
      digest: "sha256:aaa",
      file: "hive__basic-view.css",
      surfaces: ["spoke"],
    },
    {
      id: "hive/zeta",
      version: "1.0.0",
      digest: "sha256:bbb",
      file: "hive__zeta.css",
    },
  ],
};

const SIDECARS: Record<string, string> = {
  "hive__basic-view.css":
    ":root{ --brand: #2f7d6e; --accent: #d97706; --chart-1: #2f7d6e; --chart-2: #d97706; --surface-0: #f7f9f8; --text: #182524; --font-ui: 'Avenir Next', system-ui; }",
  "hive__zeta.css": ":root{ --brand: #111; }",
};

let caseDir: string;
let cwdSpy: ReturnType<typeof vi.spyOn>;
let exitSpy: ReturnType<typeof vi.spyOn>;
let logSpy: ReturnType<typeof vi.spyOn>;
let errSpy: ReturnType<typeof vi.spyOn>;
let warnSpy: ReturnType<typeof vi.spyOn>;
let origArgv1: string | undefined;
let origFetch: typeof globalThis.fetch;
let statusForFile: Record<string, number>;

function stubFetch() {
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input instanceof Request ? input.url : input);
    const name = url.split("/").pop() ?? "";
    const status = statusForFile[name] ?? 404;
    let body = "missing";
    if (status === 200) {
      body = name === "index.json" ? JSON.stringify(INDEX) : SIDECARS[name];
    }
    return new Response(body, {
      status,
      statusText: status === 200 ? "OK" : "Not Found",
    });
  }) as typeof globalThis.fetch;
}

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
}

function logs(): string {
  return logSpy.mock.calls
    .map((call: unknown[]) => call.map(String).join(" "))
    .join("\n");
}

function errOutput(): string {
  return errSpy.mock.calls
    .map((call: unknown[]) => call.map(String).join(" "))
    .join("\n");
}

function generatedPath(): string {
  return path.join(caseDir, "src", "lib", "skins", "builtin.generated.json");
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
  origFetch = globalThis.fetch;
  statusForFile = {
    "index.json": 200,
    "hive__basic-view.css": 200,
    "hive__zeta.css": 200,
  };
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
  globalThis.fetch = origFetch;
  fs.rmSync(workRoot, { recursive: true, force: true });
});

describe("sync-builtin-skins helpers", () => {
  it("displayName title-cases the slug after the owner", async () => {
    const mod = await import(scriptPath);
    expect(mod.displayName("hive/boomstick-96")).toBe("Boomstick 96");
    expect(mod.displayName("hive/basic-view")).toBe("Basic View");
    expect(mod.displayName("bare")).toBe("Bare");
  });

  it("extractSwatch keeps only present tokens, in order", async () => {
    const mod = await import(scriptPath);
    const swatch = mod.extractSwatch(SIDECARS["hive__basic-view.css"]);
    expect(swatch).toEqual([
      "#2f7d6e",
      "#d97706",
      "#2f7d6e",
      "#d97706",
      "#f7f9f8",
      "#182524",
    ]);
    expect(mod.extractSwatch(SIDECARS["hive__zeta.css"])).toEqual(["#111"]);
    expect(mod.extractSwatch("no tokens here")).toEqual([]);
  });

  it("displayName tolerates empty segments", async () => {
    const mod = await import(scriptPath);
    expect(mod.displayName("hive/a--b")).toBe("A  B");
  });

  it("extractFontUi returns the stack or empty", async () => {
    const mod = await import(scriptPath);
    expect(mod.extractFontUi(SIDECARS["hive__basic-view.css"])).toContain(
      "Avenir Next"
    );
    expect(mod.extractFontUi(SIDECARS["hive__zeta.css"])).toBe("");
  });
});

describe("sync-builtin-skins main()", () => {
  it("writes the manifest, sorted by id, with swatches and fonts", async () => {
    stubFetch();
    await runScript();
    const written = JSON.parse(fs.readFileSync(generatedPath(), "utf8"));
    expect(written.ref).toBe(BUILTIN_REF);
    expect(written.skins.map((s: { id: string }) => s.id)).toEqual([
      "hive/basic-view",
      "hive/zeta",
    ]);
    expect(written.skins[0].name).toBe("Basic View");
    expect(written.skins[0].swatch.length).toBe(6);
    expect(written.skins[1].swatch).toEqual(["#111"]);
    expect(logs()).toContain("synced 2 built-in skins");
  });

  it("keeps an unchanged manifest without rewriting it", async () => {
    stubFetch();
    await runScript();
    const before = fs.readFileSync(generatedPath(), "utf8");
    const mtimeBefore = fs.statSync(generatedPath()).mtimeMs;
    logSpy.mockClear();
    await runScript();
    expect(fs.readFileSync(generatedPath(), "utf8")).toBe(before);
    expect(fs.statSync(generatedPath()).mtimeMs).toBe(mtimeBefore);
    expect(logs()).toContain("already current");
  });

  it("exits non-zero when the index is missing at the pin", async () => {
    statusForFile["index.json"] = 404;
    stubFetch();
    await runScript();
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(errOutput()).toContain("built-in skin index missing");
  });

  it("treats a helper result with no body as missing", async () => {
    vi.doMock("./fetch-with-timeout", () => ({
      fetchTextWithTimeout: async () => ({ ok: true, status: 200 }),
      // The script routes fetchTextWithTimeout through the retry helper;
      // pass it through so this case still exercises the missing body.
      retryTransientFetchFailures: async (attempt: () => unknown) => attempt(),
    }));
    try {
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
      expect(exitSpy).toHaveBeenCalledWith(1);
      expect(errOutput()).toContain("built-in skin index missing");
    } finally {
      vi.doUnmock("./fetch-with-timeout");
    }
  });

  it("writes an empty manifest when the index carries no skins key", async () => {
    globalThis.fetch = (async () =>
      new Response("{}", { status: 200 })) as typeof globalThis.fetch;
    await runScript();
    const written = JSON.parse(fs.readFileSync(generatedPath(), "utf8"));
    expect(written.skins).toEqual([]);
  });

  it("no-ops when argv has no script entry", async () => {
    stubFetch();
    delete (process.argv as unknown as Record<number, string>)[1];
    vi.resetModules();
    await import(scriptPath);
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(exitSpy).not.toHaveBeenCalled();
  });

  it("keeps the committed manifest when the network fails", async () => {
    fs.mkdirSync(path.dirname(generatedPath()), { recursive: true });
    fs.writeFileSync(generatedPath(), '{"ref":"x","skins":[]}\n');
    globalThis.fetch = (async () => {
      throw new Error("net down");
    }) as typeof globalThis.fetch;
    // Retries off: this case asserts the fallback, not the ~15.5s retry
    // window the fetch would otherwise sleep through before failing.
    vi.stubEnv("DOCS_SYNC_TRANSIENT_RETRIES", "0");
    await runScript();
    expect(exitSpy).not.toHaveBeenCalled();
    expect(fs.readFileSync(generatedPath(), "utf8")).toBe(
      '{"ref":"x","skins":[]}\n'
    );
  });

  it("keeps the committed manifest when a non-Error value is thrown", async () => {
    fs.mkdirSync(path.dirname(generatedPath()), { recursive: true });
    fs.writeFileSync(generatedPath(), '{"ref":"x","skins":[]}\n');
    globalThis.fetch = (async () => {
      throw "net down";
    }) as typeof globalThis.fetch;
    vi.stubEnv("DOCS_SYNC_TRANSIENT_RETRIES", "0");
    await runScript();
    expect(exitSpy).not.toHaveBeenCalled();
  });

  it("does nothing when imported outside a direct run", async () => {
    stubFetch();
    process.argv[1] = path.join(repoRoot, "scripts", "someone-else.ts");
    vi.resetModules();
    await import(scriptPath);
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(exitSpy).not.toHaveBeenCalled();
    expect(logSpy).not.toHaveBeenCalled();
  });

  it("exits non-zero when a sidecar is missing at the pin", async () => {
    statusForFile["hive__zeta.css"] = 404;
    stubFetch();
    await runScript();
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(errOutput()).toContain("hive__zeta.css");
  });
});
