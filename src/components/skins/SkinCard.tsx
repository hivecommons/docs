// One skin in the gallery grid or a remix tree: name, author, tier, rating,
// votes, downloads, installs, tags and the version/channel pill
// (hivecommons/docs#837).

import Link from "next/link";

import { RatingStars } from "./RatingStars";
import { formatCount } from "@/lib/skins/format";
import type { SkinSummary } from "@/lib/skins/types";

const TIER_LABELS: Record<string, string> = {
  "built-in": "Built-in",
  featured: "Featured",
  curated: "Curated",
  community: "Community",
  local: "Local",
};

export function TierBadge({ tier }: { tier: string }) {
  const featured = tier === "featured" || tier === "built-in";
  return (
    <span
      className={`inline-block rounded px-1.5 py-0.5 text-xs font-medium ${
        featured ? "bg-honey text-honey-ink" : "border border-line text-ink-2"
      }`}
    >
      {TIER_LABELS[tier] ?? tier}
    </span>
  );
}

export function SkinCard({ skin }: { skin: SkinSummary }) {
  return (
    <article className="border border-line rounded-lg bg-bg-2 p-4 flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <Link
          href={`/skins/${skin.id}`}
          className="font-medium hover:text-honey transition-colors"
        >
          {skin.name}
        </Link>
        <TierBadge tier={skin.tier} />
      </div>
      <p className="text-xs text-ink-3 font-mono">{skin.id}</p>
      <p className="text-sm text-ink-2 line-clamp-2">{skin.description}</p>
      <RatingStars rating={skin.stats.rating} count={skin.stats.rating_count} />
      <dl className="grid grid-cols-3 gap-2 text-xs text-ink-2">
        <div>
          <dt className="text-ink-3">Votes</dt>
          <dd>{formatCount(skin.stats.votes)}</dd>
        </div>
        <div>
          <dt className="text-ink-3">Downloads</dt>
          <dd>{formatCount(skin.stats.downloads)}</dd>
        </div>
        <div>
          <dt className="text-ink-3">Installs</dt>
          <dd>{formatCount(skin.stats.installs)}</dd>
        </div>
      </dl>
      {skin.tags.length > 0 && (
        <ul className="flex flex-wrap gap-1" aria-label="Tags">
          {skin.tags.map(tag => (
            <li
              key={tag}
              className="rounded bg-bg-3 px-1.5 py-0.5 text-xs text-ink-2"
            >
              {tag}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-ink-3 mt-auto">
        v{skin.version} · {skin.channel}
        {skin.remix_of ? ` · remix of ${skin.remix_of}` : ""}
        {skin.requires_hive ? ` · hive ${skin.requires_hive}+` : ""}
      </p>
    </article>
  );
}
