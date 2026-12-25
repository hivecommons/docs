// Server-side client for the hub's public skins marketplace API
// (RFC hivecommons/hive#22969 §10, hivecommons/docs#836).
//
// Every fetch is allowed to fail: the hub is a separate deployment and the
// skins catalogue lands there in a later wave (hivecommons/hive#23042-#23047),
// so results are a discriminated union and pages render an "unavailable"
// notice rather than a 500. ISR revalidation keeps the last good page for
// 60 seconds, per the storefront spec.

import { logger } from "../logger";
import { hubOrigin } from "./hub";
import type {
  CreatorProfile,
  HubResult,
  LeaderboardEntry,
  ListingPage,
  ListingQuery,
  ListingSort,
  SkinDetail,
  SkinReview,
} from "./types";

/** How long a good hub response stays cached (seconds). */
export const SKINS_REVALIDATE_SECONDS = 60;

const LISTING_SORTS: readonly ListingSort[] = [
  "featured",
  "top",
  "trending",
  "downloads",
  "installs",
  "new",
];

/** The listing query string for a set of gallery filters. */
export function buildListingQuery(query: ListingQuery): string {
  const params = new URLSearchParams();
  // The default sort ("featured", like page 1) is left off so canonical
  // gallery URLs stay clean; unknown sorts fall back to it server-side.
  if (
    query.sort &&
    query.sort !== "featured" &&
    LISTING_SORTS.includes(query.sort as ListingSort)
  ) {
    params.set("sort", query.sort);
  }
  if (query.surface) params.set("surface", query.surface);
  if (query.ff) params.set("ff", query.ff);
  if (query.tag) params.set("tag", query.tag);
  if (query.q) params.set("q", query.q);
  if (query.page && query.page > 1) params.set("page", String(query.page));
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** Fixed read names for logs: paths carry owner and slug, which are unbounded. */
type HubRead = "listing" | "detail" | "reviews" | "week";

const HUB_READ_FAILED_MESSAGE = "skins hub read failed";

async function hubFetchJson<T>(
  read: HubRead,
  path: string
): Promise<HubResult<T>> {
  const route = `skins:${read}`;
  try {
    const response = await fetch(`${hubOrigin()}${path}`, {
      next: { revalidate: SKINS_REVALIDATE_SECONDS },
    });
    if (!response.ok) {
      // On a per-skin read a 404 only means there is no such skin.
      const missingSkin =
        response.status === 404 && (read === "detail" || read === "reviews");
      if (!missingSkin) {
        logger.error(HUB_READ_FAILED_MESSAGE, {
          route,
          status: response.status,
        });
      }
      return { ok: false, reason: "unavailable" };
    }
    return { ok: true, data: (await response.json()) as T };
  } catch (error) {
    // The class name only: a JSON parse message quotes the response body.
    logger.error(HUB_READ_FAILED_MESSAGE, {
      route,
      error: error instanceof Error ? error.name : typeof error,
    });
    return { ok: false, reason: "unavailable" };
  }
}

/**
 * One catalogue entry as the hub actually serves it
 * (src/pkg/hub/skinmarket_store.go skinIndexEntry): flat fields, stats
 * inline rather than nested. The listing route wraps it with the ranking
 * fields the sort modes order by; the detail route serves it bare.
 */
interface HubIndexEntry {
  id: string;
  owner: string;
  slug: string;
  version: string;
  name: string;
  description?: string;
  author?: string;
  license?: string;
  tags?: string[];
  surfaces?: string[];
  dark: boolean;
  formFactors?: string[];
  tier: string;
  channels?: string[];
  digest: string;
  remixOf?: string;
  publishedAt?: string;
  yanked?: boolean;
  downloads?: number;
  installs?: number;
  active?: number;
  ratingsSum?: number;
  ratings?: number;
  votes?: number;
}

/** A listing row: the index entry plus its ranking fields. */
interface HubListEntry extends HubIndexEntry {
  rating: number;
  trending: number;
}

/** The listing route's response envelope. */
interface HubListing {
  skins: HubListEntry[];
  page: number;
  pages: number;
  total: number;
  sort: string;
}

/** Release channels, most stable first (mirrors skinMostStableChannel). */
const CHANNEL_ORDER: readonly ("stable" | "candidate" | "edge")[] = [
  "stable",
  "candidate",
  "edge",
];

/**
 * The most stable channel a version lists, mirroring the hub's
 * skinMostStableChannel. An entry with no (known) channel falls back to
 * stable, the storefront's historical default.
 */
function mostStableChannel(
  channels?: string[]
): import("./types").SkinSummary["channel"] {
  for (const channel of CHANNEL_ORDER) {
    if (channels?.includes(channel)) {
      return channel;
    }
  }
  return "stable";
}

/**
 * Order two versions like the hub's skin.CompareVersions: semver
 * major.minor.patch, a release outranks its prerelease, and anything the
 * parser cannot read compares equal (0) rather than throwing.
 */
export function compareVersions(a: string, b: string): number {
  const pa = splitVersion(a);
  const pb = splitVersion(b);
  if (!pa || !pb) {
    return 0;
  }
  for (let i = 0; i < 3; i += 1) {
    if (pa.nums[i] !== pb.nums[i]) {
      return pa.nums[i] - pb.nums[i];
    }
  }
  if (pa.suffix === pb.suffix) {
    return 0;
  }
  if (pa.suffix === "") {
    return 1;
  }
  if (pb.suffix === "") {
    return -1;
  }
  return pa.suffix < pb.suffix ? -1 : 1;
}

/** Split "1.2.3-rc.1+build" into [1,2,3] and "rc.1"; null when not semver. */
function splitVersion(
  version: string
): { nums: [number, number, number]; suffix: string } | null {
  const core = version.split("+")[0];
  const cut = core.indexOf("-");
  const nums = (cut >= 0 ? core.slice(0, cut) : core).split(".");
  const suffix = cut >= 0 ? core.slice(cut + 1) : "";
  if (nums.length !== 3) {
    return null;
  }
  const out: number[] = [];
  for (const part of nums) {
    if (!/^\d+$/.test(part) || (part.length > 1 && part.startsWith("0"))) {
      return null;
    }
    out.push(Number(part));
  }
  return { nums: [out[0], out[1], out[2]], suffix };
}

/** Map a hub index entry onto the storefront's SkinSummary shape. */
function adaptEntry(
  entry: HubIndexEntry,
  rating: number
): import("./types").SkinSummary {
  return {
    id: entry.id,
    name: entry.name,
    author: entry.author ?? "",
    description: entry.description ?? "",
    tags: entry.tags ?? [],
    surfaces: (entry.surfaces ??
      []) as import("./types").SkinSummary["surfaces"],
    license: entry.license ?? "",
    tier: entry.tier as import("./types").SkinSummary["tier"],
    dark: entry.dark,
    version: entry.version,
    channel: mostStableChannel(entry.channels),
    stats: {
      downloads: entry.downloads ?? 0,
      installs: entry.installs ?? 0,
      active: entry.active ?? entry.installs ?? 0,
      votes: entry.votes ?? 0,
      rating,
      rating_count: entry.ratings ?? 0,
      remixes: 0,
    },
    remix_of: entry.remixOf,
  };
}

/** One page of the gallery listing. */
export async function listSkins(
  query: ListingQuery
): Promise<HubResult<ListingPage>> {
  const result = await hubFetchJson<HubListing>(
    "listing",
    `/api/marketplace/skins${buildListingQuery(query)}`
  );
  if (!result.ok) {
    return result;
  }
  return {
    ok: true,
    data: {
      items: (result.data.skins ?? []).map(entry =>
        adaptEntry(entry, entry.rating ?? 0)
      ),
      total: result.data.total ?? 0,
      page: result.data.page ?? 0,
    },
  };
}

/**
 * The detail route's response (skinmarket.go
 * handleSkinMarketplaceDetail): the raw version entries plus the ranking
 * fields the newest version carries.
 */
interface HubDetail {
  versions?: HubIndexEntry[];
  rating?: number;
  tier?: string;
  remixOf?: string;
  remixChildren?: string[];
}

/** Versions, channels, stats and the remix lineage for one skin. */
export async function getSkinDetail(
  owner: string,
  slug: string
): Promise<HubResult<SkinDetail>> {
  const result = await hubFetchJson<HubDetail>(
    "detail",
    `/api/marketplace/skins/${encodeURIComponent(owner)}/${encodeURIComponent(slug)}`
  );
  if (!result.ok) {
    return result;
  }
  // The hub's "current" is the highest version, not the latest published.
  const versions = (result.data.versions ?? [])
    .slice()
    .sort((a, b) => compareVersions(b.version, a.version));
  if (versions.length === 0) {
    // The hub 404s a skin with no servable versions; treat the same shape
    // the same way so the page renders the unavailable notice.
    return { ok: false, reason: "unavailable" };
  }
  const current = versions[0];
  const channels = new Set<string>();
  for (const entry of versions) {
    for (const channel of entry.channels ?? []) {
      channels.add(channel);
    }
  }
  const summary = adaptEntry(current, result.data.rating ?? 0);
  return {
    ok: true,
    data: {
      ...summary,
      stats: {
        ...summary.stats,
        remixes: result.data.remixChildren?.length ?? 0,
      },
      versions: versions.map(entry => ({
        version: entry.version,
        channel: mostStableChannel(entry.channels),
        digest: entry.digest,
        published_at: entry.publishedAt ?? "",
        yanked: entry.yanked ?? false,
      })),
      channels: CHANNEL_ORDER.filter(channel => channels.has(channel)),
      remix: {
        parent: result.data.remixOf || undefined,
        children: result.data.remixChildren ?? [],
      },
    },
  };
}

/** One review as the reviews route serves it (skinmarket.go skinRating). */
interface HubReview {
  login?: string;
  stars: number;
  review?: string;
  at?: string;
}

/**
 * Ratings and 280-character reviews for one skin. The hub serves them
 * without a reviewer — stars, text and time — oldest first.
 */
export async function getSkinReviews(
  owner: string,
  slug: string
): Promise<HubResult<SkinReview[]>> {
  // The hub wraps the array: {"reviews": [...]}.
  const result = await hubFetchJson<{ reviews?: HubReview[] }>(
    "reviews",
    `/api/marketplace/skins/${encodeURIComponent(owner)}/${encodeURIComponent(slug)}/reviews`
  );
  if (!result.ok) {
    return result;
  }
  return {
    ok: true,
    data: (result.data.reviews ?? []).map(review => ({
      login: review.login,
      stars: review.stars,
      review: review.review || undefined,
      at: review.at ?? "",
    })),
  };
}

/**
 * Upper bound on catalogue pages fetched for a derived profile or leaderboard
 * (the listing serves 24 per page): keeps ISR render time bounded on a large
 * catalogue.
 */
const DERIVED_READ_MAX_PAGES = 10;

/** The Skin of the Week route's response (skinspotlight.go): {"skin": …}. */
interface HubWeek {
  skin?: { id?: string } | null;
}

/**
 * Every listing entry across the catalogue's first `limit` pages, or null
 * when any page cannot be read. `sort` decides which entries come first, so
 * which ones a capped read keeps.
 */
async function fetchListingPages(
  limit: number,
  sort?: ListingSort
): Promise<HubListEntry[] | null> {
  const entries: HubListEntry[] = [];
  const sortParam = sort ? `sort=${sort}&` : "";
  let pages = 1;
  for (let page = 1; page <= Math.min(pages, limit); page += 1) {
    const result = await hubFetchJson<HubListing>(
      "listing",
      `/api/marketplace/skins?${sortParam}page=${page}`
    );
    if (!result.ok) {
      return null;
    }
    entries.push(...(result.data.skins ?? []));
    pages = result.data.pages ?? 1;
  }
  return entries;
}

/**
 * The newest version of each skin, by id. The catalogue lists one entry per
 * version, each carrying the same per-skin stats, so anything that counts or
 * sums skins must go through this first.
 */
function newestVersionPerSkin(
  entries: HubListEntry[]
): Map<string, HubListEntry> {
  const newestById = new Map<string, HubListEntry>();
  for (const entry of entries) {
    const prior = newestById.get(entry.id);
    if (!prior || compareVersions(entry.version, prior.version) > 0) {
      newestById.set(entry.id, entry);
    }
  }
  return newestById;
}

/**
 * Creator profile for /skins/u/[login]. The hub has no creator route
 * (`/api/marketplace/skins/u/{login}` falls through to `{owner}/{slug}`
 * and 404s), so derive the profile from the catalogue listing like
 * getLeaderboard: the creator's newest version per skin, totals aggregated
 * over those, remixes counted from other skins' remix_of lineage, and the
 * Skin of the Week badge from the hub's spotlight route.
 */
export async function getCreatorProfile(
  login: string
): Promise<HubResult<CreatorProfile>> {
  const [pages, week] = await Promise.all([
    fetchListingPages(DERIVED_READ_MAX_PAGES),
    hubFetchJson<HubWeek>("week", "/api/skins/week"),
  ]);
  if (!pages) {
    return { ok: false, reason: "unavailable" };
  }
  const newestById = newestVersionPerSkin(
    pages.filter(entry => entry.owner === login)
  );
  const owned = new Set(newestById.keys());
  const remixes = new Set<string>();
  for (const entry of pages) {
    if (entry.remixOf && owned.has(entry.remixOf.split("@")[0])) {
      remixes.add(entry.id);
    }
  }
  const totals = {
    installs: 0,
    active: 0,
    downloads: 0,
    votes: 0,
    ratingsSum: 0,
    ratings: 0,
    featured: 0,
  };
  for (const entry of newestById.values()) {
    totals.installs += entry.installs ?? 0;
    totals.active += entry.active ?? entry.installs ?? 0;
    totals.downloads += entry.downloads ?? 0;
    totals.votes += entry.votes ?? 0;
    totals.ratingsSum += entry.ratingsSum ?? 0;
    totals.ratings += entry.ratings ?? 0;
    if (entry.tier === "featured") {
      totals.featured += 1;
    }
  }
  const weekId = week.ok ? (week.data.skin?.id ?? null) : null;
  return {
    ok: true,
    data: {
      login,
      skins: [...newestById.values()].map(entry =>
        adaptEntry(entry, entry.rating ?? 0)
      ),
      totals: {
        skins: newestById.size,
        installs: totals.installs,
        active: totals.active,
        downloads: totals.downloads,
        votes: totals.votes,
        rating: totals.ratings > 0 ? totals.ratingsSum / totals.ratings : 0,
        rating_count: totals.ratings,
        remixes: remixes.size,
        featured: totals.featured,
      },
      ...(weekId && owned.has(weekId) ? { skin_of_the_week: weekId } : {}),
    },
  };
}

/**
 * Top creators by active installs for /skins/leaderboard. The hub has no
 * dedicated leaderboard route yet; derive it from the catalogue listing
 * sorted by installs, aggregated per creator over the newest version of each
 * skin so the counts agree with getCreatorProfile.
 */
export async function getLeaderboard(): Promise<HubResult<LeaderboardEntry[]>> {
  const entries = await fetchListingPages(DERIVED_READ_MAX_PAGES, "installs");
  if (!entries) {
    return { ok: false, reason: "unavailable" };
  }
  const byCreator = new Map<string, LeaderboardEntry>();
  for (const entry of newestVersionPerSkin(entries).values()) {
    const login = entry.owner;
    const current = byCreator.get(login) ?? {
      login,
      active: 0,
      installs: 0,
      skins: 0,
      rating: 0,
    };
    current.skins += 1;
    current.installs += entry.installs ?? 0;
    current.active += entry.active ?? entry.installs ?? 0;
    current.rating = Math.max(current.rating, entry.rating ?? 0);
    byCreator.set(login, current);
  }
  const rows = [...byCreator.values()].sort((a, b) => b.active - a.active);
  return { ok: true, data: rows };
}
