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
import { profile, detail, reviews } from "./fixtures";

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
  // The hub's real listing wire shape (hive src/pkg/hub/skinmarket_store.go):
  // a `skins` array of flat entries with inline stats.
  const hubEntry = {
    id: "clubanderson/honey-amp",
    owner: "clubanderson",
    slug: "honey-amp",
    version: "1.2.0",
    name: "Honey Amp",
    description: "Compact retro skin with an EQ bar for throughput.",
    author: "clubanderson",
    license: "CC-BY-4.0",
    tags: ["retro", "compact", "dark"],
    surfaces: ["spoke", "hub"],
    dark: true,
    tier: "curated",
    channels: ["stable"],
    digest: "sha256:abc",
    remixOf: "hive/cyberpunk@1.0.0",
    downloads: 1234,
    installs: 567,
    rating: 4.6,
    trending: 0,
  };
  const adapted = {
    id: "clubanderson/honey-amp",
    name: "Honey Amp",
    author: "clubanderson",
    description: "Compact retro skin with an EQ bar for throughput.",
    tags: ["retro", "compact", "dark"],
    surfaces: ["spoke", "hub"],
    license: "CC-BY-4.0",
    tier: "curated",
    dark: true,
    version: "1.2.0",
    channel: "stable",
    stats: {
      downloads: 1234,
      installs: 567,
      active: 567,
      votes: 0,
      rating: 4.6,
      rating_count: 0,
      remixes: 0,
    },
    remix_of: "hive/cyberpunk@1.0.0",
  };
  const hubListing = {
    skins: [hubEntry],
    page: 1,
    pages: 1,
    total: 1,
    sort: "top",
  };

  it("lists skins with filters and ISR revalidation", async () => {
    fetchMock.mockResolvedValue(respond(hubListing));
    const result = await listSkins({ sort: "top", q: "amp" });
    expect(result).toEqual({
      ok: true,
      data: { items: [adapted], total: 1, page: 1 },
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
    fetchMock.mockResolvedValueOnce(respond({ reviews }));
    fetchMock.mockResolvedValueOnce(respond(profile));
    fetchMock.mockResolvedValueOnce(respond(hubListing));

    await expect(getSkinReviews("a", "b")).resolves.toEqual({
      ok: true,
      data: reviews,
    });
    await expect(getCreatorProfile("greg")).resolves.toEqual({
      ok: true,
      data: profile,
    });
    // The hub has no leaderboard route: it is derived from the catalogue
    // sorted by installs, aggregated per creator.
    await expect(getLeaderboard()).resolves.toEqual({
      ok: true,
      data: [
        {
          login: "clubanderson",
          active: 567,
          installs: 567,
          skins: 1,
          rating: 4.6,
        },
      ],
    });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins/a/b/reviews"
    );
    expect(fetchMock.mock.calls[1][0]).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins/u/greg"
    );
    expect(fetchMock.mock.calls[2][0]).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins?sort=installs"
    );
  });

  it("reports unavailable on a non-OK hub response", async () => {
    fetchMock.mockResolvedValue(respond({ error: "nope" }, 404));
    await expect(getLeaderboard()).resolves.toEqual({
      ok: false,
      reason: "unavailable",
    });
  });

  it("passes the unavailable result through for reviews and listings", async () => {
    fetchMock.mockResolvedValue(respond({ error: "nope" }, 503));
    await expect(getSkinReviews("a", "b")).resolves.toEqual({
      ok: false,
      reason: "unavailable",
    });
    await expect(listSkins({})).resolves.toEqual({
      ok: false,
      reason: "unavailable",
    });
  });

  it("adapts sparse hub entries with defaults", async () => {
    // Every optional field absent: the adapter must still produce a valid
    // SkinSummary rather than throwing on undefined.
    fetchMock.mockResolvedValue(
      respond({
        skins: [
          {
            id: "someone/spare",
            owner: "someone",
            slug: "spare",
            version: "0.1.0",
            name: "Spare",
            dark: false,
            tier: "community",
            digest: "sha256:def",
            downloads: 0,
            installs: 0,
            rating: 0,
            trending: 0,
          },
        ],
        total: 1,
        page: 0,
        pages: 1,
      })
    );
    const result = await listSkins({});
    expect(result).toEqual({
      ok: true,
      data: {
        items: [
          {
            id: "someone/spare",
            name: "Spare",
            author: "",
            description: "",
            tags: [],
            surfaces: [],
            license: "",
            tier: "community",
            dark: false,
            version: "0.1.0",
            channel: "stable",
            stats: {
              downloads: 0,
              installs: 0,
              active: 0,
              votes: 0,
              rating: 0,
              rating_count: 0,
              remixes: 0,
            },
          },
        ],
        total: 1,
        page: 0,
      },
    });
  });

  it("defaults an empty listing envelope", async () => {
    fetchMock.mockResolvedValue(respond({}));
    await expect(listSkins({})).resolves.toEqual({
      ok: true,
      data: { items: [], total: 0, page: 0 },
    });
  });

  it("aggregates the leaderboard per creator, ranked by active installs", async () => {
    const second = {
      ...hubEntry,
      id: "someone/spare",
      owner: "someone",
      slug: "spare",
      installs: 40,
      rating: 3.1,
    };
    fetchMock.mockResolvedValue(
      respond({ skins: [hubEntry, second], total: 2, page: 0, pages: 1 })
    );
    await expect(getLeaderboard()).resolves.toEqual({
      ok: true,
      data: [
        {
          login: "clubanderson",
          active: 567,
          installs: 567,
          skins: 1,
          rating: 4.6,
        },
        { login: "someone", active: 40, installs: 40, skins: 1, rating: 3.1 },
      ],
    });
  });

  it("defaults an empty leaderboard", async () => {
    fetchMock.mockResolvedValue(respond({ skins: [] }));
    await expect(getLeaderboard()).resolves.toEqual({ ok: true, data: [] });
  });

  it("defaults a leaderboard envelope with no skins key", async () => {
    fetchMock.mockResolvedValue(respond({}));
    await expect(getLeaderboard()).resolves.toEqual({ ok: true, data: [] });
  });

  it("defaults missing installs and rating in leaderboard entries", async () => {
    fetchMock.mockResolvedValue(
      respond({
        skins: [
          {
            id: "bare/entry",
            owner: "bare",
            slug: "entry",
            version: "1.0.0",
            name: "Bare",
            dark: true,
            tier: "community",
            digest: "sha256:x",
            downloads: 0,
            trending: 0,
          },
        ],
      })
    );
    await expect(getLeaderboard()).resolves.toEqual({
      ok: true,
      data: [{ login: "bare", active: 0, installs: 0, skins: 1, rating: 0 }],
    });
  });

  it("defaults an empty reviews envelope", async () => {
    fetchMock.mockResolvedValue(respond({}));
    await expect(getSkinReviews("a", "b")).resolves.toEqual({
      ok: true,
      data: [],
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
      fetchMock.mockResolvedValue(respond(hubListing));
      await getLeaderboard();
      expect(fetchMock.mock.calls[0][0]).toBe(
        "http://hub.test/api/marketplace/skins?sort=installs"
      );
    } finally {
      delete process.env.NEXT_PUBLIC_HUB_ORIGIN;
    }
  });
});
