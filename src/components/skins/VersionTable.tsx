// Version and channel listing for the skin detail page (hivecommons/docs#838):
// every published version is immutable; channels mirror hive's release
// channels and the soak promotion policy. Yanked versions stay listed with a
// warning because existing installs keep working.

import Link from "next/link";

import { formatDate } from "@/lib/skins/format";
import type { SkinVersion } from "@/lib/skins/types";

const CHANNEL_LABELS: Record<string, string> = {
  stable: "stable — promoted after a 72-hour soak",
  candidate: "candidate — author-marked ready, soaking",
  edge: "edge — every version that passes screening",
};

export function VersionTable({
  id,
  versions,
  current,
}: {
  id: string;
  versions: SkinVersion[];
  current: string;
}) {
  return (
    <table className="w-full text-sm border border-line rounded-lg">
      <caption className="sr-only">Published versions</caption>
      <thead>
        <tr className="text-left text-xs text-ink-3 border-b border-line">
          <th className="px-3 py-2 font-medium">Version</th>
          <th className="px-3 py-2 font-medium">Channel</th>
          <th className="px-3 py-2 font-medium">Published</th>
          <th className="px-3 py-2 font-medium">Digest</th>
        </tr>
      </thead>
      <tbody>
        {versions.map(version => (
          <tr
            key={version.version}
            className={`border-b border-line last:border-b-0 ${
              version.version === current ? "bg-bg-2" : ""
            }`}
          >
            <td className="px-3 py-2">
              <Link
                href={`/skins/${id}/v/${version.version}`}
                className="font-mono text-xs hover:text-honey transition-colors"
              >
                {version.version}
              </Link>
              {version.version === current && (
                <span className="ml-2 text-xs text-honey">current</span>
              )}
              {version.yanked && (
                <span className="ml-2 text-xs text-ink-3">
                  yanked — hidden from new installs
                </span>
              )}
            </td>
            <td className="px-3 py-2 text-xs text-ink-2">
              {CHANNEL_LABELS[version.channel] ?? version.channel}
            </td>
            <td className="px-3 py-2 text-xs text-ink-2">
              {formatDate(version.published_at)}
            </td>
            <td
              className="px-3 py-2 font-mono text-xs text-ink-2 break-all"
              title={version.digest}
            >
              {version.digest}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
