// Remix attribution for the skin detail page (hivecommons/docs#838): the
// skin this one remixed, and the skins remixed from it. Licence terms carry
// through the tree (CC-BY-SA-4.0 keeps share-alike). The hub's detail route
// reports lineage as ids only (remixOf / remixChildren), so this renders
// links to the skins' detail pages rather than full cards.

import Link from "next/link";

import type { SkinDetail } from "@/lib/skins/types";

/** The detail path of a lineage id: "owner/slug@1.2.0" → "owner/slug". */
function skinPath(id: string): string {
  return id.split("@")[0];
}

export function RemixTree({ skin }: { skin: SkinDetail }) {
  const parent = skin.remix.parent ? skinPath(skin.remix.parent) : null;
  const children = skin.remix.children.map(skinPath);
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
          <Link
            href={`/skins/${parent}`}
            className="font-mono text-sm text-honey hover:underline"
          >
            {parent}
          </Link>
        </div>
      )}
      {children.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-ink-2 mb-2">
            Remixed into ({children.length})
          </h3>
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {children.map(child => (
              <li key={child} className="text-sm">
                <Link
                  href={`/skins/${child}`}
                  className="font-mono text-honey hover:underline"
                >
                  {child}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
