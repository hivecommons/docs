/**
 * fetch() with a deadline for the prebuild sync scripts, so a stalled remote
 * fails the step quickly instead of hanging the build until the job timeout.
 * The deadline covers the whole exchange, including reading the body, so a
 * remote that sends headers and then stalls mid-body is bounded too.
 * Override the default with DOCS_SYNC_FETCH_TIMEOUT_MS (positive integer, ms).
 */
import type { SyncEnv } from "./run-sync-step";

const FALLBACK_TIMEOUT_MS = 30000;

export function parseTimeoutMs(env: SyncEnv = process.env): number {
  const raw = env.DOCS_SYNC_FETCH_TIMEOUT_MS;
  const trimmed = raw?.trim();
  if (trimmed && /^\d+$/.test(trimmed)) {
    const value = Number(trimmed);
    if (Number.isSafeInteger(value) && value > 0) return value;
  }
  // A set-but-unusable value must not fall back invisibly: the operator tuned
  // the timeout for a reason (slow-remote incident), so say the value was
  // rejected and which deadline actually applies — the same way run-sync-step
  // warns on a DOCS_SYNC_OPTIONAL fallback.
  if (raw !== undefined) {
    const message = `DOCS_SYNC_FETCH_TIMEOUT_MS=${JSON.stringify(raw)} is not a positive integer of milliseconds; using the default ${FALLBACK_TIMEOUT_MS} ms`;
    console.warn(message);
    if (env.GITHUB_ACTIONS === "true") {
      console.log(`::warning title=Docs sync fetch timeout::${message}`);
    }
  }
  return FALLBACK_TIMEOUT_MS;
}

export const DEFAULT_SYNC_FETCH_TIMEOUT_MS = parseTimeoutMs();

export interface TimedResponse<T> {
  ok: boolean;
  status: number;
  statusText: string;
  body: T;
}

/**
 * Thrown when a fetch exceeds its deadline. Retry helpers must not re-attempt
 * these: each attempt already costs a full fetch timeout, and a remote slow
 * enough to time out is not the sub-second CDN flake retrying is for.
 */
export class FetchTimeoutError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "FetchTimeoutError";
  }
}

async function fetchWithDeadline<T>(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  fetchImpl: typeof fetch,
  read: (response: Response) => Promise<T>
): Promise<TimedResponse<T>> {
  const controller = new AbortController();
  let timedOut = false;
  // Raced against both the fetch and the body read: the body stream of a
  // fetch stub may ignore the abort signal, and the deadline must hold anyway.
  const { promise: deadline, reject: expire } = Promise.withResolvers<never>();
  deadline.catch(() => {});
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
    expire(controller.signal.reason);
  }, timeoutMs);
  let response: Response | undefined;
  try {
    response = await Promise.race([
      fetchImpl(url, { ...init, signal: controller.signal }),
      deadline,
    ]);
    const body = await Promise.race([read(response), deadline]);
    return {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
      body,
    };
  } catch (error) {
    if (timedOut) {
      response?.body?.cancel().catch(() => {});
      throw new FetchTimeoutError(
        `timed out after ${timeoutMs / 1000}s fetching ${url}`,
        { cause: error }
      );
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export function fetchTextWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = DEFAULT_SYNC_FETCH_TIMEOUT_MS,
  fetchImpl: typeof fetch = fetch
): Promise<TimedResponse<string>> {
  return fetchWithDeadline(url, init, timeoutMs, fetchImpl, r => r.text());
}

export function fetchBytesWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = DEFAULT_SYNC_FETCH_TIMEOUT_MS,
  fetchImpl: typeof fetch = fetch
): Promise<TimedResponse<Buffer>> {
  return fetchWithDeadline(url, init, timeoutMs, fetchImpl, async r =>
    Buffer.from(await r.arrayBuffer())
  );
}

// ---------------------------------------------------------------------------
// Transient-failure retries
// ---------------------------------------------------------------------------
//
// raw.githubusercontent.com sometimes answers a prebuild sync fetch with a
// Fastly "503 Backend.max_conn reached" that is gone again milliseconds later
// (hivecommons/docs#975). Sync steps fail the build on a failed fetch, so one
// such flake fails the whole "Lint and build" job. Retrying transient statuses
// and thrown network errors a few times with a doubling backoff rides them
// out; everything else — 4xx responses, timeouts, a genuinely down remote —
// fails exactly as before. Override the retry count with
// DOCS_SYNC_TRANSIENT_RETRIES (non-negative integer; 0 disables retrying).

/** HTTP statuses a retry can plausibly fix: request-timeout and 5xx/429. */
export function isTransientHttpStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

export interface TransientRetryOptions {
  /**
   * Attempts after the first; 0 disables retrying. Defaults to
   * DOCS_SYNC_TRANSIENT_RETRIES, itself 5 (6 tries) when unset.
   */
  retries?: number;
  /** Delay before the first retry in ms; doubles each attempt. Default 500. */
  backoffMs?: number;
  /** Injectable sleep so tests need no fake timers. Defaults to real sleep. */
  sleep?: (ms: number) => Promise<void>;
}

export const DEFAULT_TRANSIENT_RETRIES = 5;
export const DEFAULT_TRANSIENT_RETRY_BACKOFF_MS = 500;

/**
 * The retry count from DOCS_SYNC_TRANSIENT_RETRIES, mirroring parseTimeoutMs:
 * a non-negative integer of retries after the first attempt (0 disables
 * retrying), any other value rejected with a warning that keeps the default.
 */
export function parseTransientRetries(env: SyncEnv = process.env): number {
  const raw = env.DOCS_SYNC_TRANSIENT_RETRIES;
  const trimmed = raw?.trim();
  if (trimmed && /^\d+$/.test(trimmed)) {
    const value = Number(trimmed);
    if (Number.isSafeInteger(value)) return value;
  }
  // A set-but-unusable value must not fall back invisibly: the operator tuned
  // the retry window for a reason (a sustained remote incident), so say the
  // value was rejected and which count actually applies — the same way
  // parseTimeoutMs warns on a DOCS_SYNC_FETCH_TIMEOUT_MS fallback.
  if (raw !== undefined) {
    const message = `DOCS_SYNC_TRANSIENT_RETRIES=${JSON.stringify(raw)} is not a non-negative integer; using the default ${DEFAULT_TRANSIENT_RETRIES} retries`;
    console.warn(message);
    if (env.GITHUB_ACTIONS === "true") {
      console.log(`::warning title=Docs sync transient retries::${message}`);
    }
  }
  return DEFAULT_TRANSIENT_RETRIES;
}

/**
 * Runs `attempt` until it yields a non-transient response, retrying transient
 * statuses and network errors. When the retries are exhausted the last
 * transient response is returned (or the last error rethrown) so the caller
 * reports the failure exactly as it would have without retrying.
 */
export async function retryTransientFetchFailures<T>(
  attempt: () => Promise<TimedResponse<T>>,
  opts: TransientRetryOptions = {}
): Promise<TimedResponse<T>> {
  const retries = Math.max(0, opts.retries ?? parseTransientRetries());
  const backoffMs = opts.backoffMs ?? DEFAULT_TRANSIENT_RETRY_BACKOFF_MS;
  const sleep =
    opts.sleep ?? (ms => new Promise<void>(resolve => setTimeout(resolve, ms)));
  let lastResponse: TimedResponse<T> | undefined;
  let lastError: unknown;
  for (let tries = 0; ; tries++) {
    try {
      const response = await attempt();
      if (!isTransientHttpStatus(response.status)) return response;
      lastResponse = response;
    } catch (error) {
      // Timeouts are final (see FetchTimeoutError); other thrown errors are
      // network-level flakes worth one more attempt.
      if (error instanceof FetchTimeoutError) throw error;
      lastResponse = undefined;
      lastError = error;
    }
    if (tries >= retries) {
      if (lastResponse) return lastResponse;
      throw lastError;
    }
    await sleep(backoffMs * 2 ** tries);
  }
}
