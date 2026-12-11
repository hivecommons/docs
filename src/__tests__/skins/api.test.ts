import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildListingQuery,
  getCreatorProfile,
  getLeaderboard,
  getSkinDetail,
  getSkinReviews,
  listSkins,
  SKINS_REVALIDATE_SECONDS,
} from "@/lib/skins/api";
import { leaderboard, profile, detail, reviews, summary } from "./fixtures";

// hubFetchJson goes through the global fetch with a next.js revalidate
// option; stub it so no request leaves the process.

let fetchMock: ReturnType<typeof vi.fn>;
const originalFetch = globalThis.fetch;

beforeEach(() => {
  fetchMock = vi.fn();
  globalThis.fetch = fetchMock as unknown as typeof globalThis.fetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function respond(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

describe("buildListingQuery", () => {
  it("drops every default", () => {
    expect(buildListingQuery({})).toBe("");
    expect(buildListingQuery({ sort: "featured", page: 1 })).toBe("");
  });

  it("keeps known sorts and non-default filters", () => {
    expect(
      buildListingQuery({
        sort: "top",
        surface: "hub",
        ff: "tv",
        tag: "retro",
        q: "amp",
        page: 2,
      })
    ).toBe("?sort=top&surface=hub&ff=tv&tag=retro&q=amp&page=2");
    expect(buildListingQuery({ sort: "top", surface: "hub", page: 2 })).toBe(
      "?sort=top&surface=hub&page=2"
    );
  });

  it("drops unknown sorts", () => {
    expect(buildListingQuery({ sort: "wildest" as never })).toBe("");
  });
});

describe("hub reads", () => {
  it("lists skins with filters and ISR revalidation", async () => {
    fetchMock.mockResolvedValue(
      respond({ items: [summary], total: 1, page: 1 })
    );
    const result = await listSkins({ sort: "top", q: "amp" });
    expect(result).toEqual({
      ok: true,
      data: { items: [summary], total: 1, page: 1 },
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins?sort=top&q=amp"
    );
    expect(init.next).toEqual({ revalidate: SKINS_REVALIDATE_SECONDS });
  });

  it("fetches a skin detail with encoded path segments", async () => {
    fetchMock.mockResolvedValue(respond(detail));
    const result = await getSkinDetail("clubanderson", "honey-amp");
    expect(result).toEqual({ ok: true, data: detail });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins/clubanderson/honey-amp"
    );
  });

  it("fetches reviews, creator profiles and the leaderboard", async () => {
    fetchMock.mockResolvedValueOnce(respond(reviews));
    fetchMock.mockResolvedValueOnce(respond(profile));
    fetchMock.mockResolvedValueOnce(respond(leaderboard));

    await expect(getSkinReviews("a", "b")).resolves.toEqual({
      ok: true,
      data: reviews,
    });
    await expect(getCreatorProfile("greg")).resolves.toEqual({
      ok: true,
      data: profile,
    });
    await expect(getLeaderboard()).resolves.toEqual({
      ok: true,
      data: leaderboard,
    });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins/a/b/reviews"
    );
    expect(fetchMock.mock.calls[1][0]).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins/u/greg"
    );
    expect(fetchMock.mock.calls[2][0]).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins/leaderboard"
    );
  });

  it("reports unavailable on a non-OK hub response", async () => {
    fetchMock.mockResolvedValue(respond({ error: "nope" }, 404));
    await expect(getLeaderboard()).resolves.toEqual({
      ok: false,
      reason: "unavailable",
    });
  });

  it("reports unavailable when the hub cannot be reached", async () => {
    fetchMock.mockRejectedValue(new Error("network down"));
    await expect(listSkins({})).resolves.toEqual({
      ok: false,
      reason: "unavailable",
    });
  });

  it("honours NEXT_PUBLIC_HUB_ORIGIN", async () => {
    process.env.NEXT_PUBLIC_HUB_ORIGIN = "http://hub.test";
    try {
      fetchMock.mockResolvedValue(respond([]));
      await getLeaderboard();
      expect(fetchMock.mock.calls[0][0]).toBe(
        "http://hub.test/api/marketplace/skins/leaderboard"
      );
    } finally {
      delete process.env.NEXT_PUBLIC_HUB_ORIGIN;
    }
  });
});
