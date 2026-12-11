import type { Metadata } from "next";

import { SubmitFlow } from "@/components/skins/SubmitFlow";

// Submit flow (hivecommons/docs#839): upload or continue from the Studio,
// validate in the browser, sign in with the hub identity, publish.

export const metadata: Metadata = {
  title: "Submit a skin",
  description:
    "Publish a Hive skin to the marketplace: browser validation, one GitHub sign-in, and automatic screening before your skin goes live.",
  alternates: { canonical: "/skins/submit" },
};

export default function SubmitPage() {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Submit a skin</h1>
        <p className="text-sm text-ink-2 max-w-2xl">
          Community skins go live the moment they pass screening: schema,
          sanitiser, contrast and the trademark keyword list. Three reports from
          distinct accounts hide a skin pending review. Original art only — no
          logos, characters or names from other properties.
        </p>
      </header>
      <SubmitFlow />
    </div>
  );
}
