import type { Metadata } from "next";

import { SubmitFlow } from "@/components/skins/SubmitFlow";

// Submit flow (hivecommons/docs#839): upload or continue from the Studio,
// validate in the browser, sign in with the hub identity, publish.
// Extended for widget submissions (hivecommons/docs#843): static validation,
// preview, and GitHub issue submission.

export const metadata: Metadata = {
  title: "Submit a skin or widget",
  description:
    "Publish a Hive skin to the marketplace or submit an Übersicht widget for the desktop gallery: browser validation, one GitHub sign-in for skins, or a prefilled issue for widget review.",
  alternates: { canonical: "/skins/submit" },
};

export default function SubmitPage() {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Submit a skin or widget</h1>
        <p className="text-sm text-ink-2 max-w-2xl">
          Choose what you&apos;re submitting. Skins go live the moment they pass
          screening: schema, sanitiser, contrast and the trademark keyword list.
          Widgets are reviewed by maintainers and landed via the synced gallery
          pipeline — no hub marketplace publish.
        </p>
      </header>
      <SubmitFlow />
    </div>
  );
}
