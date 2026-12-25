// Server-side client for the hub's public skins marketplace API
// (RFC hivecommons/hive#22969 §10, hivecommons/docs#836).
//
// Every fetch is allowed to fail: the hub is a separate deployment and the
// skins catalogue lands there in a later wave (hivecommons/hive#23042-#23047),
// so results are a discriminated union and pages render an "unavailable"
// notice rather than a 500. ISR revalidation keeps the last good page for
// 60 seconds, per the storefront spec.

import { hubOrigin } from "./hub";
import type {
  CreatorProfile,
  HubResult,
  LeaderboardEntry,
  ListingPage,
  ListingQuery,
  ListingSort,
  ReleaseChannel,
  SkinDetail,
  SkinReview,
  SkinSummary,
  SkinVersion,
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

async function hubFetchJson<T>(path: string): Promise<HubResult<T>> {
  try {
    const response = await fetch(`${hubOrigin()}${path}`, {
      next: { revalidate: SKINS_REVALIDATE_SECONDS },
    });
    if (!response.ok) {
      return { ok: false, reason: "unavailable" };
    }
    return { ok: true, data: (await response.json()) as T };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/**
 * One catalogue entry as the hub actually serves it
 * (src/pkg/hub/skinmarket_store.go skinIndexEntry + skinListEntry): flat
 * fields, the array named `skins`, stats inline rather than nested.
 */
interface HubListEntry {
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
  downloads: number;
  installs: number;
  rating: number;
  trending: number;
  active?: number;
  votes?: number;
  ratings?: number;
  ratingsSum?: number;
  publishedAt?: string;
  yanked?: boolean;
}

/**
 * The detail route's response (skinmarket.go handleSkinMarketplaceDetail):
 * one raw index entry per version, plus the newest version's rating and tier.
 */
interface HubDetail {
  versions?: HubListEntry[];
  rating?: number;
  tier?: string;
  remixOf?: string;
  /** "<owner>/<slug>" ids of the skins remixed from this one. */
  remixChildren?: string[];
}

/** The listing route's response envelope. */
interface HubListing {
  skins: HubListEntry[];
  page: number;
  pages: number;
  total: number;
  sort: string;
}

/** Release channels, most stable first. */
const CHANNELS: readonly ReleaseChannel[] = ["stable", "candidate", "edge"];

/** The most stable channel a version is published on. */
function mostStableChannel(channels: string[] = []): ReleaseChannel {
  return CHANNELS.find(channel => channels.includes(channel)) ?? "stable";
}

/** Map a hub entry onto the storefront's SkinSummary shape. */
function adaptListEntry(entry: HubListEntry): SkinSummary {
  return {
    id: entry.id,
    name: entry.name,
    author: entry.author ?? "",
    description: entry.description ?? "",
    tags: entry.tags ?? [],
    surfaces: (entry.surfaces ?? []) as SkinSummary["surfaces"],
    license: entry.license ?? "",
    tier: entry.tier as SkinSummary["tier"],
    dark: entry.dark,
    version: entry.version,
    channel: mostStableChannel(entry.channels),
    stats: {
      downloads: entry.downloads,
      installs: entry.installs,
      active: entry.active ?? entry.installs,
      votes: entry.votes ?? 0,
      rating: entry.rating,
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
    `/api/marketplace/skins${buildListingQuery(query)}`
  );
  if (!result.ok) {
    return result;
  }
  return {
    ok: true,
    data: {
      items: (result.data.skins ?? []).map(adaptListEntry),
      total: result.data.total ?? 0,
      page: result.data.page ?? 0,
    },
  };
}

/** Semver order of two version strings; a release sorts after its prereleases. */
function compareVersions(a: string, b: string): number {
  const [coreA, preA] = a.split(/-(.*)/);
  const [coreB, preB] = b.split(/-(.*)/);
  const numeric = { numeric: true };
  return (
    coreA.localeCompare(coreB, undefined, numeric) ||
    Number(!preA) - Number(!preB) ||
    (preA ?? "").localeCompare(preB ?? "", undefined, numeric)
  );
}

/** The newest version of every skin among the given entries, keyed by id. */
function latestById(entries: HubListEntry[]): Map<string, HubListEntry> {
  const latest = new Map<string, HubListEntry>();
  for (const entry of entries) {
    const current = latest.get(entry.id);
    if (!current || compareVersions(entry.version, current.version) > 0) {
      latest.set(entry.id, entry);
    }
  }
  return latest;
}

/** Every entry in the hub catalogue, which the listing route pages. */
async function fetchCatalogue(): Promise<HubResult<HubListEntry[]>> {
  // A fixed sort keeps the page boundaries stable across requests.
  const path = "/api/marketplace/skins?sort=installs";
  const first = await hubFetchJson<HubListing>(path);
  if (!first.ok) {
    return first;
  }
  const rest = await Promise.all(
    Array.from({ length: Math.max((first.data.pages ?? 1) - 1, 0) }, (_, i) =>
      hubFetchJson<HubListing>(`${path}&page=${i + 2}`)
    )
  );
  const entries = [...(first.data.skins ?? [])];
  for (const page of rest) {
    if (!page.ok) {
      return page;
    }
    entries.push(...(page.data.skins ?? []));
  }
  return { ok: true, data: entries };
}

/**
 * The remix parent and children as cards. The detail route only names them, so
 * they are looked up in the catalogue; one that is not listed there is left out.
 */
async function getRemixTree(
  remixOf: string | undefined,
  childIds: string[]
): Promise<SkinDetail["remix"]> {
  if (!remixOf && childIds.length === 0) {
    return { parent: null, children: [] };
  }
  const catalogue = await fetchCatalogue();
  const latest = latestById(catalogue.ok ? catalogue.data : []);
  const parent = remixOf ? latest.get(remixOf.split("@")[0]) : undefined;
  return {
    parent: parent ? adaptListEntry(parent) : null,
    children: childIds.flatMap(id => {
      const child = latest.get(id);
      return child ? [adaptListEntry(child)] : [];
    }),
  };
}

/** Versions, channels, stats and the remix tree for one skin. */
export async function getSkinDetail(
  owner: string,
  slug: string
): Promise<HubResult<SkinDetail>> {
  const result = await hubFetchJson<HubDetail>(
    `/api/marketplace/skins/${encodeURIComponent(owner)}/${encodeURIComponent(slug)}`
  );
  if (!result.ok) {
    return result;
  }
  const { versions = [], rating, tier, remixOf, remixChildren } = result.data;
  if (versions.length === 0) {
    return { ok: false, reason: "unavailable" };
  }
  const newest = versions.reduce((best, entry) =>
    compareVersions(entry.version, best.version) > 0 ? entry : best
  );
  const summary = adaptListEntry({
    ...newest,
    rating: rating ?? 0,
    tier: tier ?? newest.tier,
    remixOf: remixOf || undefined,
  });
  const childIds = remixChildren ?? [];
  return {
    ok: true,
    data: {
      ...summary,
      stats: { ...summary.stats, remixes: childIds.length },
      // Already newest-published first.
      versions: versions.map(
        (entry): SkinVersion => ({
          version: entry.version,
          channel: mostStableChannel(entry.channels),
          digest: entry.digest,
          published_at: entry.publishedAt ?? "",
          yanked: entry.yanked ?? false,
        })
      ),
      channels: CHANNELS.filter(channel =>
        versions.some(entry => entry.channels?.includes(channel))
      ),
      remix: await getRemixTree(remixOf, childIds),
    },
  };
}

/** Ratings and 280-character reviews for one skin. */
export async function getSkinReviews(
  owner: string,
  slug: string
): Promise<HubResult<SkinReview[]>> {
  // The hub wraps the array: {"reviews": [...]}.
  const result = await hubFetchJson<{ reviews?: SkinReview[] }>(
    `/api/marketplace/skins/${encodeURIComponent(owner)}/${encodeURIComponent(slug)}/reviews`
  );
  if (!result.ok) {
    return result;
  }
  return { ok: true, data: result.data.reviews ?? [] };
}

/**
 * Creator profile for /skins/u/[login]. The hub has no profile route, so it is
 * derived from the whole catalogue: the creator's skins are the ones they own,
 * and remixes are other creators' skins built on those. The hub does not say
 * who holds Skin of the Week, so that field stays unset.
 */
export async function getCreatorProfile(
  login: string
): Promise<HubResult<CreatorProfile>> {
  const catalogue = await fetchCatalogue();
  if (!catalogue.ok) {
    return catalogue;
  }
  // GitHub logins are case-insensitive.
  const wanted = login.toLowerCase();
  const isOwn = (id: string) => id.toLowerCase().startsWith(`${wanted}/`);
  const own = [...latestById(catalogue.data).values()].filter(
    entry => entry.owner.toLowerCase() === wanted
  );
  const remixes = new Set(
    catalogue.data
      .filter(
        entry => entry.remixOf && isOwn(entry.remixOf) && !isOwn(entry.id)
      )
      .map(entry => entry.id)
  );
  const sum = (value: (entry: HubListEntry) => number | undefined) =>
    own.reduce((total, entry) => total + (value(entry) ?? 0), 0);
  const ratingCount = sum(entry => entry.ratings);
  return {
    ok: true,
    data: {
      login,
      skins: own.map(adaptListEntry),
      totals: {
        skins: own.length,
        installs: sum(entry => entry.installs),
        active: sum(entry => entry.active),
        downloads: sum(entry => entry.downloads),
        votes: sum(entry => entry.votes),
        rating: ratingCount ? sum(entry => entry.ratingsSum) / ratingCount : 0,
        rating_count: ratingCount,
        remixes: remixes.size,
        featured: own.filter(entry => entry.tier === "featured").length,
      },
    },
  };
}

/**
 * Top creators by active installs for /skins/leaderboard. The hub has no
 * dedicated leaderboard route yet; derive it from the catalogue listing
 * sorted by installs, aggregated per creator.
 */
export async function getLeaderboard(): Promise<HubResult<LeaderboardEntry[]>> {
  const result = await hubFetchJson<HubListing>(
    "/api/marketplace/skins?sort=installs"
  );
  if (!result.ok) {
    return result;
  }
  const byCreator = new Map<string, LeaderboardEntry>();
  for (const entry of result.data.skins ?? []) {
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
    current.active += entry.installs ?? 0;
    current.rating = Math.max(current.rating, entry.rating ?? 0);
    byCreator.set(login, current);
  }
  const rows = [...byCreator.values()].sort((a, b) => b.active - a.active);
  return { ok: true, data: rows };
}
