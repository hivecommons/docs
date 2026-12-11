// Badge row for creator profiles (hivecommons/docs#840).

import { creatorBadges } from "@/lib/skins/badges";
import type { CreatorProfile } from "@/lib/skins/types";

export function CreatorBadges({ profile }: { profile: CreatorProfile }) {
  const badges = creatorBadges(profile);
  if (badges.length === 0) {
    return null;
  }
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Creator badges">
      {badges.map(badge => (
        <li
          key={badge.id}
          title={badge.description}
          className="rounded-full border border-honey text-honey px-3 py-1 text-xs font-medium"
        >
          {badge.label}
        </li>
      ))}
    </ul>
  );
}
