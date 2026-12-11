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

/** One page of the gallery listing. */
export function listSkins(
  query: ListingQuery
): Promise<HubResult<ListingPage>> {
  return hubFetchJson<ListingPage>(
    `/api/marketplace/skins${buildListingQuery(query)}`
  );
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
export function getSkinReviews(
  owner: string,
  slug: string
): Promise<HubResult<SkinReview[]>> {
  return hubFetchJson<SkinReview[]>(
    `/api/marketplace/skins/${encodeURIComponent(owner)}/${encodeURIComponent(slug)}/reviews`
  );
}

/** Creator profile for /skins/u/[login]. */
export function getCreatorProfile(
  login: string
): Promise<HubResult<CreatorProfile>> {
  return hubFetchJson<CreatorProfile>(
    `/api/marketplace/skins/u/${encodeURIComponent(login)}`
  );
}

/** Top creators by active installs for /skins/leaderboard. */
export function getLeaderboard(): Promise<HubResult<LeaderboardEntry[]>> {
  return hubFetchJson<LeaderboardEntry[]>("/api/marketplace/skins/leaderboard");
}
