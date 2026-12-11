// Creator badges for /skins/u/[login] and the leaderboard
// (RFC hivecommons/hive#22969 §11, hivecommons/docs#840).
//
// Badges are derived on the docs side from the hub's aggregate profile
// numbers, so they stay stable whatever the hub stores.

import type { CreatorProfile } from "./types";

export interface Badge {
  id: string;
  label: string;
  description: string;
}

interface BadgeRule {
  id: string;
  label: string;
  description: string;
  earned: (profile: CreatorProfile) => boolean;
}

const BADGE_RULES: BadgeRule[] = [
  {
    id: "first-skin",
    label: "First skin",
    description: "Published a skin to the marketplace.",
    earned: profile => profile.totals.skins >= 1,
  },
  {
    id: "prolific",
    label: "Prolific",
    description: "Published five or more skins.",
    earned: profile => profile.totals.skins >= 5,
  },
  {
    id: "installed-100",
    label: "100 installs",
    description: "Skins installed into 100 or more hives.",
    earned: profile => profile.totals.installs >= 100,
  },
  {
    id: "installed-1000",
    label: "1,000 installs",
    description: "Skins installed into 1,000 or more hives.",
    earned: profile => profile.totals.installs >= 1000,
  },
  {
    id: "active-fleet",
    label: "Favourite",
    description: "Skins active on 500 or more hives in the last 30 days.",
    earned: profile => profile.totals.active >= 500,
  },
  {
    id: "well-loved",
    label: "Well loved",
    description: "Rated 4.5 or better across 10 or more ratings.",
    earned: profile =>
      profile.totals.rating >= 4.5 && profile.totals.rating_count >= 10,
  },
  {
    id: "remixed",
    label: "Remixed",
    description: "Skins remixed 10 or more times by other creators.",
    earned: profile => profile.totals.remixes >= 10,
  },
  {
    id: "featured-author",
    label: "Featured author",
    description: "Has a skin picked as featured by the maintainers.",
    earned: profile => profile.totals.featured >= 1,
  },
  {
    id: "skin-of-the-week",
    label: "Skin of the Week",
    description: "Currently holds Skin of the Week on the hub.",
    earned: profile => Boolean(profile.skin_of_the_week),
  },
];

/** The badges a creator profile has earned, in rule order. */
export function creatorBadges(profile: CreatorProfile): Badge[] {
  return BADGE_RULES.filter(rule => rule.earned(profile)).map(
    ({ id, label, description }) => ({ id, label, description })
  );
}
