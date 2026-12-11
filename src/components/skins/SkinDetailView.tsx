// Shared body of the skin detail page and the pinned-version page
// (hivecommons/docs#838). The pages fetch from the hub; this component
// renders. `pinned` marks one version as the viewed one (the /v/[version]
// route) instead of the latest.

import Link from "next/link";

import { InstallPanel } from "./InstallPanel";
import { PreviewFrame } from "./PreviewFrame";
import { RatingStars } from "./RatingStars";
import { RemixTree } from "./RemixTree";
import { TierBadge } from "./SkinCard";
import { VersionTable } from "./VersionTable";
import { VoteWidget } from "./VoteWidget";
import { formatCount } from "@/lib/skins/format";
import type { SkinDetail, SkinReview, SkinVersion } from "@/lib/skins/types";

function autoUpdateNote(channel: string): string {
  if (channel === "stable") {
    return "Stable versions passed a 72-hour soak with no new reports before promotion.";
  }
  if (channel === "candidate") {
    return "Candidate versions are author-marked ready and promote to stable after the soak.";
  }
  return "Edge versions are every build that passes automatic screening.";
}

export function SkinDetailView({
  skin,
  reviews,
  viewedVersion,
}: {
  skin: SkinDetail;
  reviews: SkinReview[];
  /** The version being viewed; defaults to the newest non-yanked one. */
  viewedVersion?: SkinVersion;
}) {
  const version =
    viewedVersion ??
    skin.versions.find(candidate => !candidate.yanked) ??
    skin.versions[skin.versions.length - 1];

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{skin.name}</h1>
          <TierBadge tier={skin.tier} />
        </div>
        <p className="text-xs text-ink-3 font-mono">
          {skin.id}
          {viewedVersion ? `@${viewedVersion.version}` : ""}
        </p>
        <p className="text-sm text-ink-2 max-w-2xl">{skin.description}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
          <span>
            by{" "}
            <Link
              href={`/skins/u/${skin.author}`}
              className="text-honey hover:underline"
            >
              {skin.author}
            </Link>
          </span>
          <RatingStars
            rating={skin.stats.rating}
            count={skin.stats.rating_count}
          />
          <span>{formatCount(skin.stats.downloads)} downloads</span>
          <span>{formatCount(skin.stats.installs)} installs</span>
          <span>{formatCount(skin.stats.active)} active hives</span>
          <span>
            Licence {skin.license}
            {skin.remix_of ? ` · remix of ${skin.remix_of}` : ""}
          </span>
        </div>
      </header>

      <section aria-label="Live preview" className="flex flex-col gap-2">
        <h2 className="font-medium">Live preview</h2>
        <PreviewFrame id={skin.id} version={version.version} />
      </section>

      <InstallPanel
        id={skin.id}
        version={version}
        autoUpdateNote={autoUpdateNote(version.channel)}
      />

      <section aria-label="Versions" className="flex flex-col gap-2">
        <h2 className="font-medium">Versions</h2>
        <p className="text-sm text-ink-2">
          Every published version is immutable: the same id and version with
          different bytes is refused. Yanked versions disappear from new
          installs and warn existing ones.
        </p>
        <VersionTable
          id={skin.id}
          versions={skin.versions}
          current={version.version}
        />
      </section>

      <section aria-label="Remixes" className="flex flex-col gap-2">
        <h2 className="font-medium">Remixes</h2>
        <RemixTree skin={skin} />
      </section>

      <section aria-label="Ratings and reviews" className="flex flex-col gap-2">
        <h2 className="font-medium">Rate this skin</h2>
        <VoteWidget id={skin.id} votes={skin.stats.votes} reviews={reviews} />
      </section>
    </div>
  );
}
