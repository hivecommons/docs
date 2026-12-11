"use client";

// Live preview iframe for the skin detail page (hivecommons/docs#838): the
// hub renders a read-only fixture dashboard with the skin applied at
// GET /skins/preview/{owner}/{slug}/{version}?surface=&ff=&mode=, which this
// frame embeds with Phone/Tablet/Desktop/TV and Spoke/Hub/Widget switchers.

import { useState } from "react";

import { skinPreviewUrl } from "@/lib/skins/hub";
import type { FormFactor, SkinSurface } from "@/lib/skins/types";

const SURFACES: SkinSurface[] = ["spoke", "hub", "widget"];
const FORM_FACTORS: FormFactor[] = ["phone", "tablet", "desktop", "tv"];
const MODES = ["dark", "light"] as const;

const buttonClasses =
  "rounded px-2 py-1 text-xs border border-line text-ink-2 hover:text-ink transition-colors";
const activeClasses = "bg-honey text-honey-ink border-honey";

function Switcher<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1">
      {options.map(option => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={`${buttonClasses} ${option === value ? activeClasses : ""}`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

export function PreviewFrame({ id, version }: { id: string; version: string }) {
  const [surface, setSurface] = useState<SkinSurface>("spoke");
  const [ff, setFf] = useState<FormFactor>("desktop");
  const [mode, setMode] = useState<(typeof MODES)[number]>("dark");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-4">
        <Switcher
          label="Preview surface"
          options={SURFACES}
          value={surface}
          onChange={setSurface}
        />
        <Switcher
          label="Preview device"
          options={FORM_FACTORS}
          value={ff}
          onChange={setFf}
        />
        <Switcher
          label="Preview mode"
          options={MODES}
          value={mode}
          onChange={setMode}
        />
      </div>
      <iframe
        key={`${surface}-${ff}-${mode}`}
        src={skinPreviewUrl(id, version, surface, ff, mode)}
        title={`Live preview of ${id} at ${version}`}
        className="w-full h-[480px] border border-line rounded-lg bg-bg-2"
        loading="lazy"
      />
    </div>
  );
}
