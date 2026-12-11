"use client";

// Gallery filter bar (hivecommons/docs#837): sort, surface, form factor, tag
// and search, carried in the /skins URL query so filtered views are shareable
// and the hub listing route sees the same parameters. Text inputs submit as a
// form; selects push immediately.

import { useState, type FormEvent } from "react";

import { useRouter } from "@/i18n/navigation";

export interface GalleryFilterState {
  sort: string;
  surface: string;
  ff: string;
  tag: string;
  q: string;
}

export const EMPTY_FILTERS: GalleryFilterState = {
  sort: "featured",
  surface: "",
  ff: "",
  tag: "",
  q: "",
};

/** The /skins URL for a filter state, dropping empty defaults. */
export function galleryUrl(state: GalleryFilterState): string {
  const params = new URLSearchParams();
  if (state.sort && state.sort !== EMPTY_FILTERS.sort) {
    params.set("sort", state.sort);
  }
  if (state.surface) params.set("surface", state.surface);
  if (state.ff) params.set("ff", state.ff);
  if (state.tag) params.set("tag", state.tag);
  if (state.q) params.set("q", state.q);
  const query = params.toString();
  return query ? `/skins?${query}` : "/skins";
}

const SORTS = [
  { value: "featured", label: "Featured" },
  { value: "top", label: "Top rated" },
  { value: "trending", label: "Trending" },
  { value: "downloads", label: "Most downloaded" },
  { value: "installs", label: "Most installed" },
  { value: "new", label: "New" },
];

const SURFACES = ["spoke", "hub", "contributor", "widget"];
const FORM_FACTORS = ["phone", "tablet", "desktop", "wide", "tv"];

const selectClasses =
  "bg-bg-2 border border-line rounded px-2 py-1.5 text-sm text-ink";

export function SkinFilters({ initial }: { initial: GalleryFilterState }) {
  const router = useRouter();
  const [state, setState] = useState<GalleryFilterState>(initial);

  function apply(patch: Partial<GalleryFilterState>) {
    const next = { ...state, ...patch };
    setState(next);
    router.push(galleryUrl(next));
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(galleryUrl(state));
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-wrap items-end gap-3"
      aria-label="Filter skins"
    >
      <label className="flex flex-col gap-1 text-xs text-ink-3">
        Sort
        <select
          value={state.sort}
          onChange={event => apply({ sort: event.target.value })}
          className={selectClasses}
        >
          {SORTS.map(sort => (
            <option key={sort.value} value={sort.value}>
              {sort.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-ink-3">
        Surface
        <select
          value={state.surface}
          onChange={event => apply({ surface: event.target.value })}
          className={selectClasses}
        >
          <option value="">Any</option>
          {SURFACES.map(surface => (
            <option key={surface} value={surface}>
              {surface}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-ink-3">
        Form factor
        <select
          value={state.ff}
          onChange={event => apply({ ff: event.target.value })}
          className={selectClasses}
        >
          <option value="">Any</option>
          {FORM_FACTORS.map(ff => (
            <option key={ff} value={ff}>
              {ff}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-ink-3">
        Tag
        <input
          type="text"
          value={state.tag}
          onChange={event => setState({ ...state, tag: event.target.value })}
          placeholder="retro"
          className={`${selectClasses} w-28`}
        />
      </label>
      <label className="flex flex-col gap-1 text-xs text-ink-3">
        Search
        <input
          type="search"
          value={state.q}
          onChange={event => setState({ ...state, q: event.target.value })}
          placeholder="honey amp"
          className={`${selectClasses} w-44`}
        />
      </label>
      <button
        type="submit"
        className="bg-honey text-honey-ink rounded px-3 py-1.5 text-sm font-medium hover:bg-honey-deep transition-colors"
      >
        Apply
      </button>
    </form>
  );
}
