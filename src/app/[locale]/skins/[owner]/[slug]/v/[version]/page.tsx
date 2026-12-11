import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SkinDetailView } from "@/components/skins/SkinDetailView";
import { UnavailableNotice } from "@/components/skins/UnavailableNotice";
import { getSkinDetail, getSkinReviews } from "@/lib/skins/api";

// Pinned-version view of a skin (hivecommons/docs#838):
// /skins/[owner]/[slug]/v/[version] shows the same detail as the latest view
// but previews and offers installs for the chosen version, and links to it
// from the versions table. Unknown versions 404.

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ owner: string; slug: string; version: string }>;
}): Promise<Metadata> {
  const { owner, slug, version } = await params;
  const result = await getSkinDetail(owner, slug);
  if (!result.ok) {
    return { title: "Skin unavailable" };
  }
  const { name } = result.data;
  return {
    title: `${name} ${version}`,
    description: `Version ${version} of the ${name} Hive skin, with its verified digest and release channel.`,
    alternates: { canonical: `/skins/${owner}/${slug}/v/${version}` },
  };
}

export default async function SkinVersionPage({
  params,
}: {
  params: Promise<{ owner: string; slug: string; version: string }>;
}) {
  const { owner, slug, version } = await params;
  const [detail, reviews] = await Promise.all([
    getSkinDetail(owner, slug),
    getSkinReviews(owner, slug),
  ]);
  if (!detail.ok) {
    return <UnavailableNotice subject={`details for ${owner}/${slug} are`} />;
  }

  const pinned = detail.data.versions.find(
    candidate => candidate.version === version
  );
  if (!pinned) {
    notFound();
  }

  return (
    <SkinDetailView
      skin={detail.data}
      reviews={reviews.ok ? reviews.data : []}
      viewedVersion={pinned}
    />
  );
}
