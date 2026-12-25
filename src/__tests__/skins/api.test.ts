import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildListingQuery,
  compareVersions,
  getCreatorProfile,
  getLeaderboard,
  getSkinDetail,
  getSkinReviews,
  listSkins,
  SKINS_REVALIDATE_SECONDS,
} from "@/lib/skins/api";
import { hubGolden } from "./fixtures";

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

describe("compareVersions", () => {
  // Mirrors the hub's skin.CompareVersions (pkg/dashboard/skin/semver.go):
  // the detail route's "current" is the highest version.
  it("orders semver cores numerically", () => {
    expect(compareVersions("1.2.0", "1.10.0")).toBeLessThan(0);
    expect(compareVersions("2.0.0", "1.9.9")).toBeGreaterThan(0);
    expect(compareVersions("1.2.0", "1.2.0")).toBe(0);
  });

  it("ranks a release above its prerelease and prereleases lexically", () => {
    expect(compareVersions("1.2.0", "1.2.0-rc.1")).toBeGreaterThan(0);
    expect(compareVersions("1.2.0-rc.1", "1.2.0")).toBeLessThan(0);
    expect(compareVersions("1.2.0-rc.1", "1.2.0-rc.2")).toBeLessThan(0);
    // Like Go's strings.Compare, prerelease suffixes order lexically, so
    // rc.2 outranks rc.10.
    expect(compareVersions("1.2.0-rc.2", "1.2.0-rc.10")).toBeGreaterThan(0);
  });

  it("ignores build metadata and treats unparseable versions as equal", () => {
    expect(compareVersions("1.2.0+build.9", "1.2.0")).toBe(0);
    expect(compareVersions("not-semver", "1.2.0")).toBe(0);
    // A leading zero is not a semver number.
    expect(compareVersions("1.02.0", "1.2.0")).toBe(0);
    expect(compareVersions("1.03.0", "1.2.0")).toBe(0);
    expect(compareVersions("1.3.0+build.1", "1.2.0")).toBeGreaterThan(0);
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

  it("adapts the detail route's version entries", async () => {
    // The hub's real detail wire shape (skinmarket.go
    // handleSkinMarketplaceDetail): raw version entries plus the ranking
    // fields the newest version carries.
    fetchMock.mockResolvedValue(
      respond({
        versions: [
          {
            ...hubEntry,
            version: "1.1.0",
            channels: ["candidate"],
            digest: "sha256:old",
            publishedAt: "2026-11-20T10:00:00Z",
            yanked: true,
          },
          { ...hubEntry, publishedAt: "2026-12-01T10:00:00Z" },
        ],
        rating: 4.6,
        tier: "curated",
        remixOf: "hive/cyberpunk@1.0.0",
        remixChildren: ["someone/amp-remix", "someone/else-remix"],
      })
    );
    const result = await getSkinDetail("clubanderson", "honey-amp");
    expect(result).toEqual({
      ok: true,
      data: {
        ...adapted,
        stats: {
          downloads: 1234,
          installs: 567,
          active: 567,
          votes: 0,
          rating: 4.6,
          rating_count: 0,
          remixes: 2,
        },
        versions: [
          {
            version: "1.2.0",
            channel: "stable",
            digest: "sha256:abc",
            published_at: "2026-12-01T10:00:00Z",
            yanked: false,
          },
          {
            version: "1.1.0",
            channel: "candidate",
            digest: "sha256:old",
            published_at: "2026-11-20T10:00:00Z",
            yanked: true,
          },
        ],
        channels: ["stable", "candidate"],
        remix: {
          parent: "hive/cyberpunk@1.0.0",
          children: ["someone/amp-remix", "someone/else-remix"],
        },
      },
    });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins/clubanderson/honey-amp"
    );
  });

  it("builds the detail summary from the highest version, not the newest published", async () => {
    fetchMock.mockResolvedValue(
      respond({
        versions: [
          {
            ...hubEntry,
            version: "1.1.0",
            publishedAt: "2026-12-20T10:00:00Z",
          },
          {
            ...hubEntry,
            version: "2.0.0",
            publishedAt: "2026-11-01T10:00:00Z",
          },
        ],
        rating: 4,
      })
    );
    const result = await getSkinDetail("a", "b");
    expect(result.ok && result.data.version).toBe("2.0.0");
    expect(result.ok && result.data.versions[0].version).toBe("2.0.0");
  });

  it("adapts per-version stats the index entry carries", async () => {
    fetchMock.mockResolvedValue(
      respond({
        versions: [
          {
            ...hubEntry,
            active: 321,
            votes: 89,
            ratings: 23,
            ratingsSum: 106,
          },
        ],
        rating: 4.6,
      })
    );
    const result = await getSkinDetail("a", "b");
    expect(result.ok && result.data.stats).toEqual({
      downloads: 1234,
      installs: 567,
      active: 321,
      votes: 89,
      rating: 4.6,
      rating_count: 23,
      remixes: 0,
    });
  });

  it("passes the unavailable result through for details", async () => {
    // The real failure mode the old creator URL hit: the {owner}/{slug}
    // route answers 404 "skin not found".
    fetchMock.mockResolvedValue(respond({ error: "skin not found" }, 404));
    await expect(getSkinDetail("u", "greg")).resolves.toEqual({
      ok: false,
      reason: "unavailable",
    });
  });

  it("adapts a sparse detail entry with defaults", async () => {
    fetchMock.mockResolvedValue(
      respond({
        versions: [
          {
            id: "a/b",
            owner: "a",
            slug: "b",
            version: "1.0.0",
            name: "B",
            dark: false,
            tier: "community",
            digest: "sha256:x",
          },
        ],
      })
    );
    await expect(getSkinDetail("a", "b")).resolves.toEqual({
      ok: true,
      data: {
        id: "a/b",
        name: "B",
        author: "",
        description: "",
        tags: [],
        surfaces: [],
        license: "",
        tier: "community",
        dark: false,
        version: "1.0.0",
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
        remix_of: undefined,
        versions: [
          {
            version: "1.0.0",
            channel: "stable",
            digest: "sha256:x",
            published_at: "",
            yanked: false,
          },
        ],
        channels: [],
        remix: { parent: undefined, children: [] },
      },
    });
  });

  it("badges an entry with its most stable channel, not the first listed", async () => {
    fetchMock.mockResolvedValue(
      respond({
        ...hubListing,
        skins: [{ ...hubEntry, channels: ["edge", "stable"] }],
      })
    );
    const result = await listSkins({});
    expect(result.ok && result.data.items[0].channel).toBe("stable");
  });

  it("orders a skin's channels most stable first across versions", async () => {
    fetchMock.mockResolvedValue(
      respond({
        versions: [
          { ...hubEntry, version: "1.3.0", channels: ["edge"] },
          { ...hubEntry, channels: ["stable"] },
        ],
      })
    );
    const result = await getSkinDetail("clubanderson", "honey-amp");
    expect(result.ok && result.data.channels).toEqual(["stable", "edge"]);
  });

  it("drops an empty remixOf and an empty review text", async () => {
    fetchMock.mockResolvedValueOnce(
      respond({ versions: [hubEntry], remixOf: "" })
    );
    const skin = await getSkinDetail("clubanderson", "honey-amp");
    expect(skin.ok && skin.data.remix.parent).toBeUndefined();

    fetchMock.mockResolvedValueOnce(
      respond({ reviews: [{ stars: 4, review: "" }] })
    );
    const read = await getSkinReviews("clubanderson", "honey-amp");
    expect(read.ok && read.data[0].review).toBeUndefined();
  });

  it("reports unavailable when the detail route serves no versions", async () => {
    fetchMock.mockResolvedValue(respond({ versions: [] }));
    await expect(getSkinDetail("a", "b")).resolves.toEqual({
      ok: false,
      reason: "unavailable",
    });
    // A body with no versions key at all lands the same way.
    fetchMock.mockResolvedValue(respond({}));
    await expect(getSkinDetail("a", "b")).resolves.toEqual({
      ok: false,
      reason: "unavailable",
    });
  });

  it("adapts the reviews route's anonymous entries", async () => {
    // The hub's review wire shape (skinRating): stars, optional text and a
    // timestamp — no login.
    fetchMock.mockResolvedValue(
      respond({
        reviews: [
          {
            stars: 5,
            review: "The EQ bar is perfect.",
            at: "2026-12-02T08:00:00Z",
          },
          { stars: 4, at: "2026-12-03T08:00:00Z" },
          { stars: 3 },
        ],
      })
    );
    await expect(getSkinReviews("a", "b")).resolves.toEqual({
      ok: true,
      data: [
        {
          stars: 5,
          review: "The EQ bar is perfect.",
          at: "2026-12-02T08:00:00Z",
        },
        { stars: 4, at: "2026-12-03T08:00:00Z" },
        { stars: 3, at: "" },
      ],
    });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins/a/b/reviews"
    );
  });

  it("derives a creator profile from the catalogue listing", async () => {
    // The hub has no creator route: the profile comes from the listing
    // pages (one entry per version) plus the Skin of the Week route.
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith("/api/skins/week")) {
        return respond({ skin: { id: "clubanderson/honey-amp" } });
      }
      return respond({
        skins: [
          hubEntry,
          // An older version of the same skin: ignored for totals.
          { ...hubEntry, version: "1.1.0", installs: 500, active: 200 },
          // Another creator's remix of a clubanderson skin: counted as a
          // remix of theirs, not as one of their skins.
          {
            ...hubEntry,
            id: "someone/amp-remix",
            owner: "someone",
            slug: "amp-remix",
            name: "Amp Remix",
            remixOf: "clubanderson/honey-amp@1.2.0",
          },
          {
            ...hubEntry,
            id: "clubanderson/other",
            slug: "other",
            version: "0.9.0",
            name: "Other",
            tier: "featured",
            remixOf: undefined,
            installs: 100,
            active: 50,
            downloads: 200,
            votes: 10,
            ratings: 4,
            ratingsSum: 19,
            rating: 4.75,
          },
        ],
        page: 0,
        pages: 1,
        total: 4,
        sort: "featured",
      });
    });
    await expect(getCreatorProfile("clubanderson")).resolves.toEqual({
      ok: true,
      data: {
        login: "clubanderson",
        skins: [
          adapted,
          {
            ...adapted,
            id: "clubanderson/other",
            name: "Other",
            version: "0.9.0",
            tier: "featured",
            remix_of: undefined,
            stats: {
              downloads: 200,
              installs: 100,
              active: 50,
              votes: 10,
              rating: 4.75,
              rating_count: 4,
              remixes: 0,
            },
          },
        ],
        totals: {
          skins: 2,
          installs: 667,
          active: 617,
          downloads: 1434,
          votes: 10,
          rating: 19 / 4,
          rating_count: 4,
          remixes: 1,
          featured: 1,
        },
        skin_of_the_week: "clubanderson/honey-amp",
      },
    });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins?page=1"
    );
    expect(fetchMock.mock.calls[1][0]).toBe(
      "https://hive.hivecommons.dev/api/skins/week"
    );
  });

  it("leaves the spotlight badge out when another creator holds it", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith("/api/skins/week")
        ? respond({ skin: { id: "someone/elses" } })
        : respond(hubListing)
    );
    const result = await getCreatorProfile("clubanderson");
    expect(result.ok && result.data.totals.skins).toBe(1);
    expect(result.ok && "skin_of_the_week" in result.data).toBe(false);
  });

  it("derives the profile when only the spotlight route is down", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith("/api/skins/week")
        ? respond({ error: "down" }, 500)
        : respond(hubListing)
    );
    const result = await getCreatorProfile("clubanderson");
    expect(result.ok && result.data.totals.skins).toBe(1);
    expect(result.ok && "skin_of_the_week" in result.data).toBe(false);
  });

  it("derives an empty profile for a creator with no skins", async () => {
    // The listing envelope itself can be bare: no skins or pages key.
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith("/api/skins/week") ? respond({ skin: null }) : respond({})
    );
    await expect(getCreatorProfile("new")).resolves.toEqual({
      ok: true,
      data: {
        login: "new",
        skins: [],
        totals: {
          skins: 0,
          installs: 0,
          active: 0,
          downloads: 0,
          votes: 0,
          rating: 0,
          rating_count: 0,
          remixes: 0,
          featured: 0,
        },
      },
    });
  });

  it("follows the catalogue's pages", async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith("/api/skins/week")) {
        return respond({ skin: null });
      }
      if (url.endsWith("?page=1")) {
        return respond({
          skins: [hubEntry],
          page: 0,
          pages: 2,
          total: 25,
          sort: "featured",
        });
      }
      return respond({
        // A sparse second-page entry: every stat field absent.
        skins: [
          {
            id: "clubanderson/two",
            owner: "clubanderson",
            slug: "two",
            version: "1.0.0",
            name: "Two",
            dark: true,
            tier: "community",
            digest: "sha256:y",
            rating: 0,
            trending: 0,
          },
        ],
        page: 1,
        pages: 2,
        total: 25,
        sort: "featured",
      });
    });
    const result = await getCreatorProfile("clubanderson");
    expect(result.ok && result.data.skins.map(skin => skin.id)).toEqual([
      "clubanderson/honey-amp",
      "clubanderson/two",
    ]);
    expect(result.ok && result.data.totals.skins).toBe(2);
    expect(result.ok && result.data.totals.installs).toBe(567);
  });

  it("stops at the page cap on a large catalogue", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith("/api/skins/week")
        ? respond({ skin: null })
        : respond({
            skins: [],
            page: 0,
            pages: 99,
            total: 2376,
            sort: "featured",
          })
    );
    await getCreatorProfile("x");
    const listingCalls = fetchMock.mock.calls.filter(([url]) =>
      url.startsWith("https://hive.hivecommons.dev/api/marketplace/skins?")
    );
    expect(listingCalls).toHaveLength(10);
    expect(listingCalls[listingCalls.length - 1][0]).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins?page=10"
    );
  });

  it("reports unavailable when the catalogue cannot be read", async () => {
    fetchMock.mockResolvedValue(respond({ error: "index unavailable" }, 500));
    await expect(getCreatorProfile("greg")).resolves.toEqual({
      ok: false,
      reason: "unavailable",
    });
  });

  it("derives the leaderboard from the catalogue sorted by installs", async () => {
    fetchMock.mockResolvedValue(respond(hubListing));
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
      "https://hive.hivecommons.dev/api/marketplace/skins?sort=installs&page=1"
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

  it("counts a skin once on the leaderboard however many versions it has", async () => {
    // Every version row carries the same per-skin stats.
    const stats = { installs: 100, active: 60 };
    const version = (v: string) => ({ ...hubEntry, ...stats, version: v });
    const rival = {
      ...hubEntry,
      id: "someone/spare",
      owner: "someone",
      slug: "spare",
      installs: 90,
      active: 80,
      rating: 3.1,
    };
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith("/api/skins/week")
        ? respond({ skin: null })
        : respond({
            skins: [
              version("1.1.0"),
              version("1.2.0"),
              version("1.0.0"),
              rival,
            ],
            page: 1,
            pages: 1,
            total: 4,
          })
    );
    await expect(getLeaderboard()).resolves.toEqual({
      ok: true,
      data: [
        { login: "someone", active: 80, installs: 90, skins: 1, rating: 3.1 },
        {
          login: "clubanderson",
          active: 60,
          installs: 100,
          skins: 1,
          rating: 4.6,
        },
      ],
    });
    // The same catalogue gives the creator's profile the same totals.
    const creator = await getCreatorProfile("clubanderson");
    expect(creator.ok && creator.data.totals).toMatchObject({
      skins: 1,
      installs: 100,
      active: 60,
    });
  });

  it("reads past the first catalogue page for the leaderboard", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      respond({
        // An older version of the first page's skin spills onto the second.
        skins: url.endsWith("&page=1")
          ? [hubEntry]
          : [
              { ...hubEntry, version: "1.0.0" },
              { ...hubEntry, id: "clubanderson/two", slug: "two", installs: 3 },
            ],
        pages: 2,
        total: 3,
      })
    );
    await expect(getLeaderboard()).resolves.toEqual({
      ok: true,
      data: [
        {
          login: "clubanderson",
          active: 570,
          installs: 570,
          skins: 2,
          rating: 4.6,
        },
      ],
    });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "https://hive.hivecommons.dev/api/marketplace/skins?sort=installs&page=1",
      "https://hive.hivecommons.dev/api/marketplace/skins?sort=installs&page=2",
    ]);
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
        "http://hub.test/api/marketplace/skins?sort=installs&page=1"
      );
    } finally {
      delete process.env.NEXT_PUBLIC_HUB_ORIGIN;
    }
  });
});

// Responses the hive's real handlers served (hivecommons/docs#954). A hub
// reshape shows up here when the golden pin moves.
describe("hub reads of the vendored goldens", () => {
  const stats = {
    downloads: 0,
    installs: 2,
    active: 2,
    votes: 2,
    rating: 4.1875,
    rating_count: 2,
    remixes: 0,
  };

  it.each(["list", "list-new"])("adapts the %s listing", async name => {
    fetchMock.mockResolvedValue(respond(hubGolden(name)));
    const result = await listSkins({});
    if (!result.ok) throw new Error("listing unavailable");
    expect(result.data.total).toBe(4);
    expect(result.data.page).toBe(0);
    const honey = result.data.items.find(
      item => item.version === "1.0.0" && item.id === "clubanderson/honey-amp"
    );
    expect(honey).toEqual({
      id: "clubanderson/honey-amp",
      name: "Honey Amp",
      author: "clubanderson",
      description: "Warm amber on near-black.",
      tags: ["retro"],
      surfaces: ["spoke"],
      license: "CC-BY-4.0",
      tier: "community",
      dark: false,
      version: "1.0.0",
      channel: "stable",
      stats,
      remix_of: undefined,
    });
  });

  it("adapts a skin's detail and its remix lineage", async () => {
    fetchMock.mockResolvedValueOnce(respond(hubGolden("detail")));
    const parent = await getSkinDetail("clubanderson", "honey-amp");
    if (!parent.ok) throw new Error("detail unavailable");
    expect(parent.data.version).toBe("1.10.0");
    expect(parent.data.stats).toEqual({ ...stats, rating: 4.5, remixes: 1 });
    expect(
      parent.data.versions.map(v => [v.version, v.channel, v.published_at])
    ).toEqual([
      ["1.10.0", "edge", "2026-11-28T09:00:00Z"],
      ["1.2.0", "candidate", "2026-11-25T09:00:00Z"],
      ["1.0.0", "stable", "2026-11-20T09:00:00Z"],
    ]);
    expect(parent.data.channels).toEqual(["stable", "candidate", "edge"]);
    expect(parent.data.remix).toEqual({
      parent: undefined,
      children: ["someuser/ember-remix"],
    });

    fetchMock.mockResolvedValueOnce(respond(hubGolden("detail-remix")));
    const child = await getSkinDetail("someuser", "ember-remix");
    if (!child.ok) throw new Error("detail unavailable");
    expect(child.data.remix).toEqual({
      parent: "clubanderson/honey-amp@1.0.0",
      children: [],
    });
    expect(child.data.stats.rating).toBe(3);
  });

  it("adapts the reviews", async () => {
    fetchMock.mockResolvedValue(respond(hubGolden("reviews")));
    const read = await getSkinReviews("clubanderson", "honey-amp");
    expect(read).toEqual({
      ok: true,
      data: [
        { stars: 5, review: "lovely", at: "2026-12-01T08:10:00Z" },
        { stars: 4, at: "2026-12-01T08:11:00Z" },
      ],
    });
  });

  it("derives a creator profile and the leaderboard", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      respond(hubGolden(url.endsWith("/api/skins/week") ? "week" : "list"))
    );
    const profile = await getCreatorProfile("clubanderson");
    if (!profile.ok) throw new Error("profile unavailable");
    expect(profile.data.skin_of_the_week).toBe("clubanderson/honey-amp");
    expect(profile.data.totals).toEqual({
      skins: 1,
      installs: 2,
      active: 2,
      downloads: 0,
      votes: 2,
      rating: 4.5,
      rating_count: 2,
      remixes: 1,
      featured: 0,
    });

    await expect(getLeaderboard()).resolves.toEqual({
      ok: true,
      data: [
        {
          login: "clubanderson",
          active: 2,
          installs: 2,
          skins: 1,
          rating: 4.1875,
        },
        {
          login: "someuser",
          active: 0,
          installs: 0,
          skins: 1,
          rating: 4.0227272727272725,
        },
      ],
    });
  });
});
