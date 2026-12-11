import type { Metadata } from "next";
import Link from "next/link";

import { SkinCard } from "@/components/skins/SkinCard";
import {
  SkinFilters,
  type GalleryFilterState,
} from "@/components/skins/SkinFilters";
import { UnavailableNotice } from "@/components/skins/UnavailableNotice";
import { listSkins } from "@/lib/skins/api";
import type { ListingSort } from "@/lib/skins/types";

// The sorts the gallery offers; anything else in the URL falls back to
// featured.

// The /skins gallery (hivecommons/docs#837): Featured, Top rated, Trending,
// Most downloaded, Most installed and New, with surface, form factor, tag and
// search filters. Data comes from the hub's public listing route; the page is
// ISR with a 60 s revalidate so a hub outage serves the last good grid.

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Hive Skins marketplace",
  description:
    "Browse Hive skins by rating, downloads and installs; filter by surface, form factor and tag; install on your hive with a verified digest.",
  alternates: { canonical: "/skins" },
};

const SORTS: ListingSort[] = [
  "featured",
  "top",
  "trending",
  "downloads",
  "installs",
  "new",
];

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function filterState(searchParams: SearchParams): GalleryFilterState {
  const sort = first(searchParams.sort);
  return {
    sort: (SORTS as string[]).includes(sort) ? sort : "featured",
    surface: first(searchParams.surface),
    ff: first(searchParams.ff),
    tag: first(searchParams.tag),
    q: first(searchParams.q),
  };
}

export default async function SkinsGalleryPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const state = filterState(await searchParams);
  const result = await listSkins(state);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Skin marketplace</h1>
        <p className="text-sm text-ink-2 max-w-2xl">
          Skins change the colours, type, density, layout, widgets and chart
          kinds of your Hive dashboard, the hub and the desktop widget — never
          permissions or code. Every listing shows the digest of the signed
          bundle, so an install is verifiable end to end.
        </p>
      </header>
      <SkinFilters initial={state} />
      {result.ok ? (
        result.data.items.length > 0 ? (
          <>
            <p className="text-xs text-ink-3">
              {result.data.total} skin
              {result.data.total === 1 ? "" : "s"} · page {result.data.page}
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {result.data.items.map(skin => (
                <SkinCard key={skin.id} skin={skin} />
              ))}
            </div>
          </>
        ) : (
          <p className="text-sm text-ink-2">
            No skins match these filters yet. Clear them, or{" "}
            <Link href="/skins/submit" className="text-honey hover:underline">
              publish the first one
            </Link>
            .
          </p>
        )
      ) : (
        <UnavailableNotice subject="listings" />
      )}
    </div>
  );
}
