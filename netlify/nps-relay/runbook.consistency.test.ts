// Pins runbooks/nps-relay.md to the relay it documents. The runbook quotes
// limits, the hub secret env var, log route names and error strings from
// relay.ts; if one of them changes, on-call would follow stale numbers (for
// example misjudge how soon a hub pull outage starts dropping responses).
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  EVICTED_LOG_MESSAGE,
  HUB_SECRET_HASH_ENV,
  MAX_ENTRIES,
  MAX_FEEDBACK_CHARS,
  MAX_NONCES_PER_INSTALL,
  MAX_PER_INSTALL_PER_WINDOW,
  MAX_PER_IP_PER_WINDOW,
  MAX_REGISTRATIONS_PER_DAY,
  MAX_REGISTRATIONS_PER_IP_PER_WINDOW,
  PENDING_PATH,
  RATE_WINDOW_MS,
  REQUEST_ID_HEADER,
  SCORE_MAX,
  SCORE_MIN,
  SIGNATURE_MAX_SKEW_MS,
  UNKNOWN_INSTALL_CODE,
} from "./relay";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(here, "..", "..");
const runbook = readFileSync(
  path.join(repoRoot, "runbooks", "nps-relay.md"),
  "utf8"
);
const relaySource = readFileSync(path.join(here, "relay.ts"), "utf8");
const runbookIndex = readFileSync(
  path.join(repoRoot, "runbooks", "README.md"),
  "utf8"
);
const deployWorkflow = readFileSync(
  path.join(repoRoot, ".github", "workflows", "deploy-production.yml"),
  "utf8"
);

describe("runbooks/nps-relay.md matches the relay", () => {
  it("is linked from the runbook index", () => {
    expect(runbookIndex).toContain("(nps-relay.md)");
  });

  it("quotes the current limits", () => {
    expect(RATE_WINDOW_MS).toBe(24 * 60 * 60 * 1000);
    expect(runbook).toContain(`rolling window of ${MAX_ENTRIES} entries`);
    expect(runbook).toContain(
      `${MAX_PER_IP_PER_WINDOW} submission per client IP per 24h`
    );
    expect(runbook).toContain(
      `${MAX_PER_INSTALL_PER_WINDOW} per install per 24h`
    );
    expect(runbook).toContain(`${MAX_NONCES_PER_INSTALL} live nonces`);
    expect(runbook).toContain(
      `${MAX_REGISTRATIONS_PER_IP_PER_WINDOW} new registrations per client IP per 24h`
    );
    expect(runbook).toContain(
      `${MAX_REGISTRATIONS_PER_DAY} new registrations per UTC day`
    );
    expect(runbook).toContain(
      `${SIGNATURE_MAX_SKEW_MS / 60_000} minutes from the relay clock`
    );
    expect(runbook).toContain(`score outside ${SCORE_MIN}-${SCORE_MAX}`);
    expect(runbook).toContain(`feedback over ${MAX_FEEDBACK_CHARS} characters`);
  });

  it("names the real env var, route and error strings", () => {
    expect(runbook).toContain(`\`${HUB_SECRET_HASH_ENV}\``);
    expect(runbook).toContain(`https://docs.hivecommons.dev${PENDING_PATH}`);
    expect(runbook).toContain(`code: ${UNKNOWN_INSTALL_CODE}`);
    expect(runbook).toContain(`\`${EVICTED_LOG_MESSAGE}\``);
    expect(runbook).toContain("`requestId`");
    expect(relaySource).toContain("requestId");
    // The id must cross back to the caller: every response echoes it on the
    // header and both 500 bodies carry it, so a reporting hive can cite it.
    expect(runbook).toContain(`\`${REQUEST_ID_HEADER}\``);
    expect(relaySource).toContain(REQUEST_ID_HEADER);
    for (const quoted of [
      "relay pull is not configured",
      "replayed request",
      "install_id is registered to a different key",
      "nps relay request",
      "nps relay: internal error:",
    ]) {
      expect(runbook).toContain(quoted);
      expect(relaySource).toContain(quoted);
    }
  });

  it("documents how to match an eviction to its submission", () => {
    expect(relaySource).toMatch(
      /logger\.error\(EVICTED_LOG_MESSAGE, \{[^}]*requestId: logCtx\.requestId/
    );
    expect(runbook.replace(/\s+/g, " ")).toContain(
      "Match each eviction line by `requestId` to its `nps relay request` line"
    );
  });

  it("documents the install id log fields the relay emits", () => {
    for (const field of ["installId", "installIds"]) {
      expect(runbook).toContain(`\`${field}\``);
      expect(relaySource).toContain(field);
    }
  });

  it("lists every log route the relay emits", () => {
    const block = relaySource.match(/const LOG_ROUTES[^}]*\}/)?.[0] ?? "";
    const routes = [...block.matchAll(/:\s*"([a-z-]+)"/g)].map(m => m[1]);
    expect(routes).toEqual(["nps", "nps-register", "nps-pending", "nps-ack"]);
    for (const route of routes) expect(runbook).toContain(`\`${route}\``);
  });

  it("is probed by the production deploy smoke check", () => {
    // The hub pull outage is the urgent case and has no metric or alert; the
    // only automated detection is the deploy smoke check's unauthenticated
    // /api/nps/pending probe (hivecommons/docs#1074). Pin both sides: the
    // workflow must keep asserting the exact status the relay's auth gate
    // returns for an unconfigured secret hash, and the runbook must keep
    // telling on-call that the probe exists and what its failures mean.
    expect(relaySource).toContain(
      'return json(503, { error: "relay pull is not configured" });'
    );
    expect(deployWorkflow).toContain('"$base/api/nps/pending"');
    expect(deployWorkflow).toContain('[ "$nps_code" = "401" ]');
    const runbookText = runbook.replace(/\s+/g, " ");
    expect(runbookText).toContain(
      "curls an unauthenticated `GET /api/nps/pending` after every deploy and requires `401`"
    );
    expect(runbookText).toContain(
      "`503` means the hub secret hash is unset or malformed"
    );
    expect(runbookText).toContain(
      "`404` means the function was not deployed, so either fails the deploy"
    );
    // The 404 failure must describe the state production is actually in: the
    // smoke check runs after the deploy, so a 404 means the new deploy is
    // live without the nps function (every relay route 404s), not that the
    // previous deploy is still serving. Pin the state description so it
    // cannot drift back into contradicting site-rollback.md.
    expect(runbookText).toContain(
      "`404` on `/api/nps/pending` is live without the `nps` function"
    );
    expect(runbookText).toContain("every relay route answers 404");
  });
});
