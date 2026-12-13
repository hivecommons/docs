import type { Metadata } from "next";
import Link from "next/link";

import { SkinCard } from "@/components/skins/SkinCard";
import {
  SkinFilters,
  type GalleryFilterState,
} from "@/components/skins/SkinFilters";
import { UnavailableNotice } from "@/components/skins/UnavailableNotice";
import { listSkins } from "@/lib/skins/api";
import builtinManifest from "@/lib/skins/builtin.generated.json";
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
      <section aria-labelledby="builtin-skins" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="builtin-skins" className="text-lg font-semibold">
            Built-in skins
          </h2>
          <span className="text-xs text-ink-3">
            included in every hive · synced from{" "}
            <a
              href={`https://github.com/hivecommons/hive/tree/${builtinManifest.ref}/src/pkg/dashboard/skin/launch`}
              className="text-honey hover:underline"
              rel="noreferrer"
              target="_blank"
            >
              hive {builtinManifest.ref.slice(0, 9)}
            </a>
          </span>
        </div>
        <p className="text-sm text-ink-2 max-w-2xl">
          The default collection every hive ships with, from the launch theme
          presets to the radical defaults and the first-time onboarding skin.
          Select one in the dashboard and it applies instantly; built-in skins
          cannot be marketplace-published because the hive/ owner is reserved.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {builtinManifest.skins.map(skin => (
            <div
              key={skin.id}
              className="rounded-lg border border-line bg-surface-1 p-3 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium truncate">
                  {skin.name}
                </span>
                <span className="text-[10px] uppercase tracking-wide text-ink-3 border border-line rounded px-1.5 py-0.5">
                  Built-in
                </span>
              </div>
              <div className="flex h-3 rounded overflow-hidden border border-line">
                {skin.swatch.map((color, index) => (
                  <span
                    key={`${skin.id}-${index}`}
                    className="flex-1"
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              <span className="text-xs text-ink-3 truncate">{skin.id}</span>
            </div>
          ))}
        </div>
      </section>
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
