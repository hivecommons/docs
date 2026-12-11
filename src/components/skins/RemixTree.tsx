// Remix attribution for the skin detail page (hivecommons/docs#838): the
// skin this one remixed, and the skins remixed from it. Licence terms carry
// through the tree (CC-BY-SA-4.0 keeps share-alike).

import Link from "next/link";

import { SkinCard } from "./SkinCard";
import type { SkinDetail } from "@/lib/skins/types";

export function RemixTree({ skin }: { skin: SkinDetail }) {
  const { parent, children } = skin.remix;
  if (!parent && children.length === 0) {
    return (
      <p className="text-sm text-ink-2">
        No remixes yet. Open this skin in the{" "}
        <Link href="/skins/studio" className="text-honey hover:underline">
          Studio
        </Link>{" "}
        to make a derivative — attribution is recorded automatically through
        metadata.remix_of.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {parent && (
        <div>
          <h3 className="text-sm font-medium text-ink-2 mb-2">Remixed from</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <SkinCard skin={parent} />
          </div>
        </div>
      )}
      {children.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-ink-2 mb-2">
            Remixed into ({children.length})
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {children.map(child => (
              <SkinCard key={child.id} skin={child} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
