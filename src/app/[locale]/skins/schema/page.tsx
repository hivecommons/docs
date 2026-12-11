import type { Metadata } from "next";

import { SkinSchemaReference } from "@/components/skins/SkinSchemaReference";
import { HIVE_SKIN_PINNED_REF as sourceRef } from "@/lib/skins/source-ref";

// Schema reference page (hivecommons/docs#836): the JSON schema shared with
// the hive skins package, rendered from the synced copy. Static — the schema
// only changes when the pinned hive tag moves.

export const metadata: Metadata = {
  title: "Skin format schema",
  description:
    "The Hive skin JSON schema: fields, constraints and limits, shared with the hive skins package and used by browser validation on this site.",
  alternates: { canonical: "/skins/schema" },
};

export default function SkinSchemaPage() {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Skin format</h1>
        <p className="text-sm text-ink-2 max-w-2xl">
          A skin is one YAML or JSON document. <code>spec.theme</code> is
          exactly the v6 theme format; <code>kind: SkinLayer</code> adds the
          gate and experience layers of the Adaptive Experience System. This
          page is generated from the same schema the hive package validates
          with, so what you read here is what the hub enforces.
        </p>
      </header>
      <SkinSchemaReference sourceRef={sourceRef} />
    </div>
  );
}
