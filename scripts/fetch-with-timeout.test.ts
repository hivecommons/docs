import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FetchTimeoutError,
  fetchBytesWithTimeout,
  fetchTextWithTimeout,
  parseTimeoutMs,
  parseTransientRetries,
  retryTransientFetchFailures,
} from "./fetch-with-timeout";

// A fetch that never resolves but rejects when its signal aborts.
const hanging = vi.fn(
  (_url: string, init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () =>
        reject(new DOMException("aborted", "AbortError"))
      );
    })
) as unknown as typeof fetch;

// A fetch that answers 200 with headers right away but whose body stream
// never closes and ignores the abort signal (the "never completes the
// response" case from #394).
const stalledBody = vi.fn(
  async () =>
    new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("partial"));
        },
      }),
      { status: 200 }
    )
) as unknown as typeof fetch;

afterEach(() => {
  vi.useRealTimers();
});

describe("fetchTextWithTimeout", () => {
  it("returns status fields and the body text", async () => {
    const fake = vi.fn(
      async () => new Response("ok", { status: 200, statusText: "OK" })
    ) as unknown as typeof fetch;
    await expect(
      fetchTextWithTimeout("https://x.test/a", {}, 1000, fake)
    ).resolves.toEqual({ ok: true, status: 200, statusText: "OK", body: "ok" });
  });

  it("reports non-2xx responses without throwing", async () => {
    const fake = vi.fn(
      async () =>
        new Response("missing", { status: 404, statusText: "Not Found" })
    ) as unknown as typeof fetch;
    const res = await fetchTextWithTimeout("https://x.test/a", {}, 1000, fake);
    expect(res.ok).toBe(false);
    expect(res.status).toBe(404);
    expect(res.statusText).toBe("Not Found");
  });

  it("passes an AbortSignal to fetch", async () => {
    const fake = vi.fn(async () => new Response("ok"));
    await fetchTextWithTimeout(
      "https://x.test/a",
      {},
      1000,
      fake as unknown as typeof fetch
    );
    const init = (fake.mock.calls[0] as unknown[])[1] as RequestInit;
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("rejects with a timeout message naming the URL when headers never arrive", async () => {
    vi.useFakeTimers();
    const p = fetchTextWithTimeout("https://x.test/slow", {}, 5000, hanging);
    const assertion = expect(p).rejects.toThrow(
      /timed out after 5s fetching https:\/\/x\.test\/slow/
    );
    await vi.advanceTimersByTimeAsync(5000);
    await assertion;
  });

  it("times out when the body stalls after headers were received", async () => {
    vi.useFakeTimers();
    const p = fetchTextWithTimeout(
      "https://x.test/stall",
      {},
      5000,
      stalledBody
    );
    const assertion = expect(p).rejects.toThrow(
      /timed out after 5s fetching https:\/\/x\.test\/stall/
    );
    await vi.advanceTimersByTimeAsync(5000);
    await assertion;
  });

  it("does not mask non-timeout errors", async () => {
    const fake = vi.fn(async () => {
      throw new Error("boom");
    }) as unknown as typeof fetch;
    await expect(
      fetchTextWithTimeout("https://x.test/a", {}, 1000, fake)
    ).rejects.toThrow("boom");
  });
});

describe("fetchBytesWithTimeout", () => {
  it("returns the body as a Buffer", async () => {
    const fake = vi.fn(
      async () => new Response(new Uint8Array([1, 2, 3]))
    ) as unknown as typeof fetch;
    const res = await fetchBytesWithTimeout("https://x.test/b", {}, 1000, fake);
    expect(res.ok).toBe(true);
    expect(Buffer.isBuffer(res.body)).toBe(true);
    expect([...res.body]).toEqual([1, 2, 3]);
  });

  it("times out when the body stalls after headers were received", async () => {
    vi.useFakeTimers();
    const p = fetchBytesWithTimeout(
      "https://x.test/stall",
      {},
      5000,
      stalledBody
    );
    const assertion = expect(p).rejects.toThrow(
      /timed out after 5s fetching https:\/\/x\.test\/stall/
    );
    await vi.advanceTimersByTimeAsync(5000);
    await assertion;
  });
});

describe("FetchTimeoutError", () => {
  it("is thrown for a fetch that exceeds its deadline", async () => {
    vi.useFakeTimers();
    const p = fetchTextWithTimeout("https://x.test/slow", {}, 5000, hanging);
    const assertion = expect(p).rejects.toBeInstanceOf(FetchTimeoutError);
    await vi.advanceTimersByTimeAsync(5000);
    await assertion;
  });
});

describe("retryTransientFetchFailures", () => {
  const noSleep = async () => {};

  afterEach(() => {
    // The DOCS_SYNC_TRANSIENT_RETRIES test below stubs the environment; a
    // leaked value would change the default-retry tests' attempt counts.
    vi.unstubAllEnvs();
  });

  it("returns the first non-transient response without retrying", async () => {
    const attempt = vi.fn(async () => ({
      ok: true,
      status: 200,
      statusText: "OK",
      body: "fine",
    }));
    await expect(
      retryTransientFetchFailures(attempt, { sleep: noSleep })
    ).resolves.toEqual({
      ok: true,
      status: 200,
      statusText: "OK",
      body: "fine",
    });
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it("does not retry non-transient statuses such as 404", async () => {
    const attempt = vi.fn(
      async () =>
        new Response("missing", { status: 404, statusText: "Not Found" })
    );
    const res = await retryTransientFetchFailures(
      () =>
        attempt().then(r => ({
          ok: r.ok,
          status: r.status,
          statusText: r.statusText,
          body: "x",
        })),
      { sleep: noSleep }
    );
    expect(res.status).toBe(404);
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it("retries a transient 503 and returns the next response", async () => {
    // The Fastly "Backend.max_conn reached" flake from hivecommons/docs#975.
    const attempt = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        statusText: "Service Unavailable",
        body: "",
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        statusText: "OK",
        body: "recovered",
      });
    await expect(
      retryTransientFetchFailures(attempt, { sleep: noSleep })
    ).resolves.toEqual({
      ok: true,
      status: 200,
      statusText: "OK",
      body: "recovered",
    });
    expect(attempt).toHaveBeenCalledTimes(2);
  });

  it("outlasts a 503 that persists through three tries by default", async () => {
    const busy = {
      ok: false,
      status: 503,
      statusText: "Service Unavailable",
      body: "",
    };
    const attempt = vi
      .fn()
      .mockResolvedValueOnce(busy)
      .mockResolvedValueOnce(busy)
      .mockResolvedValueOnce(busy)
      .mockResolvedValueOnce({ ...busy, ok: true, status: 200 });
    await expect(
      retryTransientFetchFailures(attempt, { sleep: noSleep })
    ).resolves.toMatchObject({ status: 200 });
    expect(attempt).toHaveBeenCalledTimes(4);
  });

  it("waits 15.5s in total by default before giving up on a 503", async () => {
    // The 3.5s window of three retries was too short for a busy CDN.
    const sleeps: number[] = [];
    const sleep = async (ms: number) => {
      sleeps.push(ms);
    };
    const attempt = vi.fn(async () => ({
      ok: false,
      status: 503,
      statusText: "Service Unavailable",
      body: "",
    }));
    await retryTransientFetchFailures(attempt, { sleep });
    expect(sleeps).toEqual([500, 1000, 2000, 4000, 8000]);
    expect(attempt).toHaveBeenCalledTimes(6);
  });

  it("returns the last transient response when retries are exhausted", async () => {
    const attempt = vi.fn(async () => ({
      ok: false,
      status: 503,
      statusText: "Service Unavailable",
      body: "",
    }));
    const res = await retryTransientFetchFailures(attempt, {
      retries: 2,
      sleep: noSleep,
    });
    expect(res.status).toBe(503);
    expect(attempt).toHaveBeenCalledTimes(3);
  });

  it("retries thrown network errors but rethrows the last one", async () => {
    const attempt = vi
      .fn()
      .mockRejectedValueOnce(new Error("ECONNRESET"))
      .mockRejectedValueOnce(new Error("ECONNRESET again"));
    await expect(
      retryTransientFetchFailures(attempt, { retries: 1, sleep: noSleep })
    ).rejects.toThrow("ECONNRESET again");
    expect(attempt).toHaveBeenCalledTimes(2);
  });

  it("does not retry a timeout error", async () => {
    const attempt = vi
      .fn()
      .mockRejectedValue(new FetchTimeoutError("timed out"));
    await expect(
      retryTransientFetchFailures(attempt, { sleep: noSleep })
    ).rejects.toThrow("timed out");
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it("backs off, doubling the delay after each attempt", async () => {
    const sleeps: number[] = [];
    const sleep = async (ms: number) => {
      sleeps.push(ms);
    };
    const attempt = vi.fn(async () => ({
      ok: false,
      status: 503,
      statusText: "Service Unavailable",
      body: "",
    }));
    await retryTransientFetchFailures(attempt, {
      retries: 2,
      backoffMs: 100,
      sleep,
    });
    expect(sleeps).toEqual([100, 200]);
  });

  it("sleeps for real between attempts when no sleep is injected", async () => {
    vi.useFakeTimers();
    const attempt = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        statusText: "Service Unavailable",
        body: "",
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        statusText: "OK",
        body: "ok",
      });
    const p = retryTransientFetchFailures(attempt);
    await vi.advanceTimersByTimeAsync(499);
    expect(attempt).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(p).resolves.toMatchObject({ status: 200 });
    expect(attempt).toHaveBeenCalledTimes(2);
  });

  it("reads the retry count from DOCS_SYNC_TRANSIENT_RETRIES", async () => {
    vi.stubEnv("DOCS_SYNC_TRANSIENT_RETRIES", "1");
    const attempt = vi.fn(async () => ({
      ok: false,
      status: 503,
      statusText: "Service Unavailable",
      body: "",
    }));
    const res = await retryTransientFetchFailures(attempt, { sleep: noSleep });
    expect(res.status).toBe(503);
    expect(attempt).toHaveBeenCalledTimes(2);
  });
});

describe("parseTimeoutMs", () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;
  let logSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
    logSpy.mockRestore();
  });

  it("falls back to the default for missing or invalid values", () => {
    expect(parseTimeoutMs({})).toBe(30000);
    expect(parseTimeoutMs({ DOCS_SYNC_FETCH_TIMEOUT_MS: "abc" })).toBe(30000);
    expect(parseTimeoutMs({ DOCS_SYNC_FETCH_TIMEOUT_MS: "0" })).toBe(30000);
    expect(parseTimeoutMs({ DOCS_SYNC_FETCH_TIMEOUT_MS: "-5" })).toBe(30000);
    expect(parseTimeoutMs({ DOCS_SYNC_FETCH_TIMEOUT_MS: "1.5" })).toBe(30000);
  });

  it("accepts a positive integer", () => {
    expect(parseTimeoutMs({ DOCS_SYNC_FETCH_TIMEOUT_MS: "1500" })).toBe(1500);
  });

  it("warns when a set value is rejected, naming the variable, value and fallback", () => {
    expect(parseTimeoutMs({ DOCS_SYNC_FETCH_TIMEOUT_MS: "10s" })).toBe(30000);
    expect(warnSpy).toHaveBeenCalledWith(
      'DOCS_SYNC_FETCH_TIMEOUT_MS="10s" is not a positive integer of milliseconds; using the default 30000 ms'
    );
    // Whitespace-only counts as set-and-rejected too, and the raw value is
    // quoted so the emptiness is visible in the warning.
    expect(parseTimeoutMs({ DOCS_SYNC_FETCH_TIMEOUT_MS: "  " })).toBe(30000);
    expect(warnSpy).toHaveBeenLastCalledWith(
      'DOCS_SYNC_FETCH_TIMEOUT_MS="  " is not a positive integer of milliseconds; using the default 30000 ms'
    );
  });

  it("does not warn when the variable is unset or valid", () => {
    parseTimeoutMs({});
    parseTimeoutMs({ DOCS_SYNC_FETCH_TIMEOUT_MS: "1500" });
    expect(warnSpy).not.toHaveBeenCalled();
    expect(logSpy).not.toHaveBeenCalled();
  });

  it("raises the rejection as a GitHub Actions annotation under Actions", () => {
    parseTimeoutMs({ DOCS_SYNC_FETCH_TIMEOUT_MS: "0", GITHUB_ACTIONS: "true" });
    expect(logSpy).toHaveBeenCalledWith(
      '::warning title=Docs sync fetch timeout::DOCS_SYNC_FETCH_TIMEOUT_MS="0" is not a positive integer of milliseconds; using the default 30000 ms'
    );
  });
});

describe("parseTransientRetries", () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;
  let logSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
    logSpy.mockRestore();
  });

  it("falls back to the default for missing or invalid values", () => {
    expect(parseTransientRetries({})).toBe(5);
    expect(parseTransientRetries({ DOCS_SYNC_TRANSIENT_RETRIES: "abc" })).toBe(
      5
    );
    expect(parseTransientRetries({ DOCS_SYNC_TRANSIENT_RETRIES: "-1" })).toBe(
      5
    );
    expect(parseTransientRetries({ DOCS_SYNC_TRANSIENT_RETRIES: "1.5" })).toBe(
      5
    );
    // Beyond Number.MAX_SAFE_INTEGER: an integer the runtime cannot count.
    expect(
      parseTransientRetries({ DOCS_SYNC_TRANSIENT_RETRIES: "9007199254740993" })
    ).toBe(5);
  });

  it("accepts a non-negative integer, including 0 to disable retrying", () => {
    expect(parseTransientRetries({ DOCS_SYNC_TRANSIENT_RETRIES: "3" })).toBe(3);
    expect(parseTransientRetries({ DOCS_SYNC_TRANSIENT_RETRIES: "0" })).toBe(0);
  });

  it("warns when a set value is rejected, naming the variable, value and fallback", () => {
    expect(parseTransientRetries({ DOCS_SYNC_TRANSIENT_RETRIES: "nope" })).toBe(
      5
    );
    expect(warnSpy).toHaveBeenCalledWith(
      'DOCS_SYNC_TRANSIENT_RETRIES="nope" is not a non-negative integer; using the default 5 retries'
    );
    // Whitespace-only counts as set-and-rejected too, and the raw value is
    // quoted so the emptiness is visible in the warning.
    expect(parseTransientRetries({ DOCS_SYNC_TRANSIENT_RETRIES: "  " })).toBe(
      5
    );
    expect(warnSpy).toHaveBeenLastCalledWith(
      'DOCS_SYNC_TRANSIENT_RETRIES="  " is not a non-negative integer; using the default 5 retries'
    );
  });

  it("does not warn when the variable is unset or valid", () => {
    parseTransientRetries({});
    parseTransientRetries({ DOCS_SYNC_TRANSIENT_RETRIES: "0" });
    expect(warnSpy).not.toHaveBeenCalled();
    expect(logSpy).not.toHaveBeenCalled();
  });

  it("raises the rejection as a GitHub Actions annotation under Actions", () => {
    parseTransientRetries({
      DOCS_SYNC_TRANSIENT_RETRIES: "-1",
      GITHUB_ACTIONS: "true",
    });
    expect(logSpy).toHaveBeenCalledWith(
      '::warning title=Docs sync transient retries::DOCS_SYNC_TRANSIENT_RETRIES="-1" is not a non-negative integer; using the default 5 retries'
    );
  });
});
