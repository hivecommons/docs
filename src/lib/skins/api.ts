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
}

/** The listing route's response envelope. */
interface HubListing {
  skins: HubListEntry[];
  page: number;
  pages: number;
  total: number;
  sort: string;
}

/** Map a hub entry onto the storefront's SkinSummary shape. */
function adaptListEntry(entry: HubListEntry): import("./types").SkinSummary {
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
    channel: (entry.channels?.[0] ??
      "stable") as import("./types").SkinSummary["channel"],
    stats: {
      downloads: entry.downloads,
      installs: entry.installs,
      active: entry.installs,
      votes: 0,
      rating: entry.rating,
      rating_count: 0,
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

/** Versions, channels, stats and the remix tree for one skin. */
export function getSkinDetail(
  owner: string,
  slug: string
): Promise<HubResult<SkinDetail>> {
  return hubFetchJson<SkinDetail>(
    `/api/marketplace/skins/${encodeURIComponent(owner)}/${encodeURIComponent(slug)}`
  );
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

/** Creator profile for /skins/u/[login]. */
export function getCreatorProfile(
  login: string
): Promise<HubResult<CreatorProfile>> {
  return hubFetchJson<CreatorProfile>(
    `/api/marketplace/skins/u/${encodeURIComponent(login)}`
  );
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
