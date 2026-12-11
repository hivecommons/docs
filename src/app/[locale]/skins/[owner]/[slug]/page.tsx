import type { Metadata } from "next";

import { SkinDetailView } from "@/components/skins/SkinDetailView";
import { UnavailableNotice } from "@/components/skins/UnavailableNotice";
import { getSkinDetail, getSkinReviews } from "@/lib/skins/api";

// Skin detail page (hivecommons/docs#838): live preview with device and
// surface switchers, ratings, votes and reviews, versions with channels and
// digests, the remix tree, and a verified install flow. The hub is the system
// of record; this page is ISR with a 60 s revalidate.

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ owner: string; slug: string }>;
}): Promise<Metadata> {
  const { owner, slug } = await params;
  const result = await getSkinDetail(owner, slug);
  if (!result.ok) {
    return { title: "Skin unavailable" };
  }
  const { name, author, description } = result.data;
  return {
    title: `${name} by ${author}`,
    description,
    alternates: { canonical: `/skins/${owner}/${slug}` },
    openGraph: {
      title: `${name} — Hive skin`,
      description,
    },
  };
}

export default async function SkinDetailPage({
  params,
}: {
  params: Promise<{ owner: string; slug: string }>;
}) {
  const { owner, slug } = await params;
  const [detail, reviews] = await Promise.all([
    getSkinDetail(owner, slug),
    getSkinReviews(owner, slug),
  ]);
  if (!detail.ok) {
    return <UnavailableNotice subject={`details for ${owner}/${slug} are`} />;
  }
  if (detail.data.versions.length === 0) {
    return <UnavailableNotice subject={`versions of ${owner}/${slug} are`} />;
  }

  return (
    <SkinDetailView
      skin={detail.data}
      reviews={reviews.ok ? reviews.data : []}
    />
  );
}
