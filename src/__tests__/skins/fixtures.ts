// Shared fixtures for the skins storefront tests: shapes follow
// src/lib/skins/types.ts, which mirrors the hub marketplace API contract
// (RFC hivecommons/hive#22969 §10).

import fs from "node:fs";
import path from "node:path";

import type {
  CreatorProfile,
  LeaderboardEntry,
  SkinDetail,
  SkinReview,
  SkinSummary,
} from "@/lib/skins/types";

/**
 * A hub API golden vendored from hive by scripts/sync-skin-goldens.ts: what
 * the real handlers serve (hivecommons/docs#954).
 */
export function hubGolden<T = unknown>(name: string): T {
  const file = path.join(
    process.cwd(),
    "src/lib/skins/goldens",
    `${name}.golden`
  );
  return JSON.parse(fs.readFileSync(file, "utf8")) as T;
}

export const summary: SkinSummary = {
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
    active: 321,
    votes: 89,
    rating: 4.6,
    rating_count: 23,
    remixes: 4,
  },
  remix_of: "hive/cyberpunk@1.0.0",
  requires_hive: ">=6.150.0",
};

export const detail: SkinDetail = {
  ...summary,
  versions: [
    {
      version: "1.2.0",
      channel: "stable",
      digest: `sha256:${"a1b2c3d4".repeat(8)}`,
      published_at: "2026-12-01T10:00:00Z",
      changelog: "EQ bar gains a peak-hold line.",
    },
    {
      version: "1.1.0",
      channel: "candidate",
      digest: `sha256:${"0f1e2d3c".repeat(8)}`,
      published_at: "2026-11-20T10:00:00Z",
    },
    {
      version: "1.0.0",
      channel: "edge",
      digest: `sha256:${"99a8b7c6".repeat(8)}`,
      published_at: "2026-11-01T10:00:00Z",
      yanked: true,
    },
  ],
  channels: ["stable", "candidate", "edge"],
  remix: {
    parent: "hive/cyberpunk@1.0.0",
    children: ["someone/amp-remix"],
  },
};

// The shape the hub's reviews route returns: no reviewer login.
export const reviews: SkinReview[] = [
  {
    stars: 5,
    review: "The EQ bar is perfect.",
    at: "2026-12-02T08:00:00Z",
  },
  { stars: 4, at: "2026-12-03T08:00:00Z" },
];

export const profile: CreatorProfile = {
  login: "clubanderson",
  skins: [summary],
  totals: {
    skins: 6,
    installs: 1500,
    active: 800,
    downloads: 9000,
    votes: 200,
    rating: 4.7,
    rating_count: 30,
    remixes: 12,
    featured: 2,
  },
};

export const leaderboard: LeaderboardEntry[] = [
  { login: "clubanderson", active: 800, installs: 1500, skins: 6, rating: 4.7 },
  { login: "greg", active: 100, installs: 300, skins: 2, rating: 4.1 },
];

/** A creator with no skins and no badges yet. */
export const emptyProfile: CreatorProfile = {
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
};

export const validSkinDoc = {
  apiVersion: "skins.hivecommons.dev/v1",
  kind: "Skin",
  metadata: {
    id: "clubanderson/honey-amp",
    name: "Honey Amp",
    version: "1.2.0",
  },
  spec: {},
};
