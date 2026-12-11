import type { Metadata } from "next";

import { StudioEditor } from "@/components/skins/StudioEditor";

// Web Skin Studio (hivecommons/docs#839): browser-side editing, validation
// and export. Fully static — everything runs in the browser.

export const metadata: Metadata = {
  title: "Skin Studio",
  description:
    "Make a Hive skin in the browser: edit the JSON, validate against the shared schema, watch the digest, export or continue to publish.",
  alternates: { canonical: "/skins/studio" },
};

export default function StudioPage() {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Skin Studio</h1>
        <p className="text-sm text-ink-2 max-w-2xl">
          Nobody should need YAML, git or a terminal to make a skin. Edit the
          document here, or drive this page with your own AI agent — the schema
          and validation codes are the same ones the hive package, hivectl and
          the hub use. Prefer a visual editor? The spoke dashboard ships a full
          Studio with colour pickers, layout tabs and live preview under
          Settings → Skins.
        </p>
      </header>
      <StudioEditor login={null} />
    </div>
  );
}
