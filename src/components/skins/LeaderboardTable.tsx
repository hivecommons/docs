// Creator leaderboard table (hivecommons/docs#840): top creators by active
// installs — the hives actually using their skins — not raw downloads.

import Link from "next/link";

import { formatCount, formatRating } from "@/lib/skins/format";
import type { LeaderboardEntry } from "@/lib/skins/types";

export function LeaderboardTable({ entries }: { entries: LeaderboardEntry[] }) {
  return (
    <table className="w-full text-sm border border-line rounded-lg">
      <caption className="sr-only">
        Top skin creators by active installs
      </caption>
      <thead>
        <tr className="text-left text-xs text-ink-3 border-b border-line">
          <th className="px-3 py-2 font-medium">#</th>
          <th className="px-3 py-2 font-medium">Creator</th>
          <th className="px-3 py-2 font-medium">Active installs</th>
          <th className="px-3 py-2 font-medium">Total installs</th>
          <th className="px-3 py-2 font-medium">Skins</th>
          <th className="px-3 py-2 font-medium">Rating</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry, index) => (
          <tr
            key={entry.login}
            className="border-b border-line last:border-b-0"
          >
            <td className="px-3 py-2 text-ink-3">{index + 1}</td>
            <td className="px-3 py-2">
              <Link
                href={`/skins/u/${entry.login}`}
                className="hover:text-honey transition-colors"
              >
                {entry.login}
              </Link>
            </td>
            <td className="px-3 py-2">{formatCount(entry.active)}</td>
            <td className="px-3 py-2">{formatCount(entry.installs)}</td>
            <td className="px-3 py-2">{formatCount(entry.skins)}</td>
            <td className="px-3 py-2">{formatRating(entry.rating)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
