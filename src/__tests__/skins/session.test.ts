import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  fetchHubSession,
  publishSkin,
  rateSkin,
  reportSkin,
  voteSkin,
} from "@/lib/skins/session";
import type { HubSession } from "@/lib/skins/types";
import { hubGolden, validSkinDoc } from "./fixtures";

let fetchMock: ReturnType<typeof vi.fn>;
const originalFetch = globalThis.fetch;

beforeEach(() => {
  fetchMock = vi.fn();
  globalThis.fetch = fetchMock as unknown as typeof globalThis.fetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function ok(body: unknown) {
  return { ok: true, status: 200, json: async () => body };
}

describe("fetchHubSession", () => {
  it("returns the session with credentials included", async () => {
    fetchMock.mockResolvedValue(
      ok({ user: "greg", csrf: "tok", votes: {}, ratings: {} })
    );
    await expect(fetchHubSession()).resolves.toEqual({
      user: "greg",
      csrf: "tok",
      votes: {},
      ratings: {},
    });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins/session"
    );
    expect(fetchMock.mock.calls[0][1].credentials).toBe("include");
  });

  it("returns null when the hub refuses or is unreachable", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 401 });
    await expect(fetchHubSession()).resolves.toBeNull();
    fetchMock.mockRejectedValueOnce(new Error("down"));
    await expect(fetchHubSession()).resolves.toBeNull();
  });
});

describe("mutations", () => {
  it("votes with a bodyless PUT and the hub CSRF header", async () => {
    fetchMock.mockResolvedValue(ok({}));
    await expect(voteSkin("a/b", true, "tok")).resolves.toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins/a/b/vote"
    );
    expect(init.method).toBe("PUT");
    expect(init.headers["X-Hive-CSRF"]).toBe("tok");
    expect(init.body).toBeUndefined();
  });

  it("retracts a vote with DELETE", async () => {
    fetchMock.mockResolvedValue(ok({}));
    await expect(voteSkin("a/b", false, "tok")).resolves.toBe(true);
    expect(fetchMock.mock.calls[0][1].method).toBe("DELETE");
  });

  it("rates with stars and review text", async () => {
    fetchMock.mockResolvedValue(ok({}));
    await expect(rateSkin("a/b", 5, "great", "tok")).resolves.toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins/a/b/rating"
    );
    expect(JSON.parse(init.body)).toEqual({ stars: 5, review: "great" });
  });

  it("reports to the moderation queue", async () => {
    fetchMock.mockResolvedValue(ok({}));
    await expect(reportSkin("a/b", "trademark", "tok")).resolves.toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins/a/b/report"
    );
    expect(init.method).toBe("POST");
  });

  it("returns false when a mutation fails", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 403 });
    await expect(voteSkin("a/b", true, "tok")).resolves.toBe(false);
    fetchMock.mockRejectedValueOnce(new Error("down"));
    await expect(rateSkin("a/b", 5, "", "tok")).resolves.toBe(false);
  });
});

describe("publishSkin", () => {
  it("posts the document with the session CSRF token", async () => {
    fetchMock.mockResolvedValue(ok({ id: "greg/skin" }));
    await expect(publishSkin(validSkinDoc, "tok")).resolves.toEqual({
      ok: true,
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://hive.hivecommons.dev/api/marketplace/skins");
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.headers["X-Hive-CSRF"]).toBe("tok");
    expect(JSON.parse(init.body)).toEqual(validSkinDoc);
  });

  it("surfaces the hub's refusal reason", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ error: "id prefix must equal your login" }),
    });
    await expect(publishSkin(validSkinDoc, "tok")).resolves.toEqual({
      ok: false,
      error: "id prefix must equal your login",
    });
  });

  it("falls back to the status code and to unreachable", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error("no body");
      },
    });
    await expect(publishSkin(validSkinDoc, "tok")).resolves.toEqual({
      ok: false,
      error: "the hub answered 500",
    });
    fetchMock.mockRejectedValueOnce(new Error("down"));
    await expect(publishSkin(validSkinDoc, "tok")).resolves.toEqual({
      ok: false,
      error: "the hub could not be reached",
    });
  });
});

// The session the hive's real handler served and the writes it accepted
// (hivecommons/docs#954).
describe("the vendored hub goldens", () => {
  interface Recorded {
    name: string;
    method: string;
    path: string;
    headers: Record<string, string>;
    body?: Record<string, unknown>;
    status: number;
    response: unknown;
  }
  const { requests } = hubGolden<{ requests: Recorded[] }>("requests");
  const session = hubGolden<HubSession>("session");

  it("reads the session the storefront renders", async () => {
    fetchMock.mockResolvedValue(ok(session));
    // Assert the fields the UI reads (VoteWidget.tsx `next.votes[id]` /
    // `next.ratings[id]`, SubmitFlow.tsx `session?.user`) rather than the
    // golden itself: a hub-side rename of user, votes or ratings must fail
    // here when the golden pin moves (hivecommons/docs#954).
    await expect(fetchHubSession()).resolves.toMatchObject({
      user: "alice",
      votes: { "clubanderson/honey-amp": 1 },
      ratings: { "clubanderson/honey-amp": 5 },
    });
  });

  const id = "clubanderson/honey-amp";
  const writes: Record<string, (rq: Recorded) => Promise<unknown>> = {
    publish: rq => publishSkin(rq.body!, session.csrf),
    rate: rq =>
      rateSkin(
        id,
        rq.body!.stars as number,
        rq.body!.review as string,
        session.csrf
      ),
    vote: () => voteSkin(id, true, session.csrf),
    unvote: () => voteSkin(id, false, session.csrf),
    report: rq => reportSkin(id, rq.body!.reason as string, session.csrf),
  };

  it("covers every recorded write", () => {
    expect(requests.map(rq => rq.name).sort()).toEqual(
      Object.keys(writes).sort()
    );
  });

  it.each(requests)("sends the $name request the hub accepts", async rq => {
    fetchMock.mockResolvedValue({
      ok: rq.status < 300,
      status: rq.status,
      json: async () => rq.response,
    });
    await expect(writes[rq.name](rq)).resolves.toEqual(
      rq.name === "publish" ? { ok: true } : true
    );
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`https://hive.hivecommons.dev${rq.path}`);
    expect(init.method).toBe(rq.method);
    expect(init.headers).toEqual(rq.headers);
    // The recorded report also names a version, which the hub treats as
    // optional and the storefront does not send.
    const body = rq.name === "report" ? { reason: rq.body!.reason } : rq.body;
    expect(init.body ? JSON.parse(init.body) : undefined).toEqual(body);
  });
});
