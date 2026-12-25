// Types for the hub skins marketplace API (RFC hivecommons/hive#22969 §10).
//
// The hub (hive.hivecommons.dev) is the system of record for bundles and
// social data; this storefront (docs.hivecommons.dev/skins) reads it over the
// public GET routes and posts mutations from the browser with the hub
// session. Field names follow the RFC's skin format and marketplace API so
// the docs side and the hive side (hivecommons/hive#23042-#23047) stay
// interchangeable.

/** Listing tiers, widest first (RFC §12 "Tiers"). */
export type SkinTier =
  "built-in" | "featured" | "curated" | "community" | "local";

/** Release channels, mirroring hive's release channels (RFC §12). */
export type ReleaseChannel = "stable" | "candidate" | "edge";

/** Surfaces a skin can apply to. */
export type SkinSurface = "spoke" | "hub" | "contributor" | "widget";

/** Form factors a skin can carry layouts for. */
export type FormFactor =
  "base" | "phone" | "tablet" | "desktop" | "wide" | "tv";

/** Gallery sorts offered by the hub listing route. */
export type ListingSort =
  "featured" | "top" | "trending" | "downloads" | "installs" | "new";

/** Marketplace stats shown on cards and detail pages. */
export interface SkinStats {
  downloads: number;
  installs: number;
  active: number;
  votes: number;
  rating: number;
  rating_count: number;
  remixes: number;
}

/** One skin as returned by the listing route (24 per page). */
export interface SkinSummary {
  /** "<owner>/<slug>", e.g. "clubanderson/honey-amp". */
  id: string;
  name: string;
  author: string;
  description: string;
  tags: string[];
  surfaces: SkinSurface[];
  license: string;
  tier: SkinTier;
  dark: boolean;
  /** Latest version on the skin's default channel. */
  version: string;
  channel: ReleaseChannel;
  stats: SkinStats;
  /** Hub screenshot path, served under the hub origin. */
  thumbnail?: string;
  /** "<owner>/<slug>@<version>" when this skin remixed another. */
  remix_of?: string;
  /** Minimum hive version from metadata.requires.hive, when set. */
  requires_hive?: string;
}

/** One published version of a skin, immutable once live. */
export interface SkinVersion {
  version: string;
  channel: ReleaseChannel;
  /** sha256 of the canonical bundle JSON, from the hub's signed bundle. */
  digest: string;
  /** RFC 3339 timestamp. */
  published_at: string;
  changelog?: string;
  /** Yanked versions are hidden from new installs and warn existing ones. */
  yanked: boolean;
}

/**
 * Full skin record with versions, channels and the remix lineage. The hub's
 * detail route reports lineage as ids only (`remixOf`, `remixChildren`), so
 * the tree renders links, not cards.
 */
export interface SkinDetail extends SkinSummary {
  versions: SkinVersion[];
  channels: ReleaseChannel[];
  remix: {
    /** "<owner>/<slug>@<version>" this skin remixed, when it has a parent. */
    parent?: string;
    /** ids ("<owner>/<slug>") of the skins remixed from this one. */
    children: string[];
  };
}

/**
 * A rating with an optional 280-character review, as the hub serves it
 * (src/pkg/hub/skinmarket_store.go skinRating). The hub does not return the
 * reviewer yet, so `login` is only shown when present.
 */
export interface SkinReview {
  login?: string;
  stars: number;
  review?: string;
  at: string;
}

/**
 * Creator profile for /skins/u/[login]. The hub has no dedicated creator
 * route, so the storefront derives this from the catalogue listing (and the
 * Skin of the Week route for the spotlight badge).
 */
export interface CreatorProfile {
  login: string;
  skins: SkinSummary[];
  totals: {
    skins: number;
    installs: number;
    active: number;
    downloads: number;
    votes: number;
    rating: number;
    rating_count: number;
    remixes: number;
    featured: number;
  };
  /** id of the creator's skin that currently holds Skin of the Week. */
  skin_of_the_week?: string;
}

/** One row of the creator leaderboard. */
export interface LeaderboardEntry {
  login: string;
  active: number;
  installs: number;
  skins: number;
  rating: number;
}

/** Hub session state for the storefront's mutation bar (RFC §10). */
export interface HubSession {
  /** Signed-in hub login (the hub answers 401 — a null session — otherwise). */
  user: string;
  /** Token mutations present in the X-Hive-CSRF header. */
  csrf: string;
  /** Skin id -> my vote (the hub records upvotes only). */
  votes: Record<string, 1>;
  /** Skin id -> my star rating. */
  ratings: Record<string, number>;
}

/** One page of the listing route. */
export interface ListingPage {
  items: SkinSummary[];
  total: number;
  page: number;
}

/**
 * Gallery filters carried in the URL query. `sort` arrives as a raw string
 * from the URL; unknown values fall back to the featured sort rather than
 * being forwarded to the hub.
 */
export interface ListingQuery {
  sort?: string;
  surface?: string;
  ff?: string;
  tag?: string;
  q?: string;
  page?: number;
}

/**
 * The result of a hub read: data, or an explicit "unavailable" so pages can
 * render the last good content with a notice instead of erroring.
 */
export type HubResult<T> =
  { ok: true; data: T } | { ok: false; reason: "unavailable" };
