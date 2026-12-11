import type { Metadata } from "next";

import { CreatorBadges } from "@/components/skins/CreatorBadges";
import { SkinCard } from "@/components/skins/SkinCard";
import { UnavailableNotice } from "@/components/skins/UnavailableNotice";
import { getCreatorProfile } from "@/lib/skins/api";
import { formatCount } from "@/lib/skins/format";

// Creator profile (hivecommons/docs#840): published skins, aggregate stats
// and badges. The id prefix rule means one GitHub login owns one namespace,
// so this page is the full public record of a creator's skins.

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ login: string }>;
}): Promise<Metadata> {
  const { login } = await params;
  return {
    title: `${login}'s skins`,
    description: `Hive skins published by ${login}, with installs, ratings and badges.`,
    alternates: { canonical: `/skins/u/${login}` },
  };
}

export default async function CreatorProfilePage({
  params,
}: {
  params: Promise<{ login: string }>;
}) {
  const { login } = await params;
  const result = await getCreatorProfile(login);
  if (!result.ok) {
    return <UnavailableNotice subject={`the profile of ${login} is`} />;
  }

  const profile = result.data;
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{login}</h1>
        <CreatorBadges profile={profile} />
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
          <span>{formatCount(profile.totals.skins)} skins</span>
          <span>{formatCount(profile.totals.installs)} installs</span>
          <span>{formatCount(profile.totals.active)} active hives</span>
          <span>{formatCount(profile.totals.downloads)} downloads</span>
          <span>
            {formatCount(profile.totals.remixes)} remixes of their skins
          </span>
        </div>
      </header>
      {profile.skins.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {profile.skins.map(skin => (
            <SkinCard key={skin.id} skin={skin} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-ink-2">
          No published skins yet. Every skin id starts with the publisher&apos;s
          GitHub login, so nothing else can appear here.
        </p>
      )}
    </div>
  );
}
