import type { Metadata } from "next";

import { LeaderboardTable } from "@/components/skins/LeaderboardTable";
import { UnavailableNotice } from "@/components/skins/UnavailableNotice";
import { getLeaderboard } from "@/lib/skins/api";

// Creator leaderboard (hivecommons/docs#840): top creators by active
// installs, plus Skin of the Week. Ranking follows the marketplace stats:
// active = distinct hive ids using a skin in the last 30 days.

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Skin creator leaderboard",
  description:
    "Top Hive skin creators by active installs, with ratings and Skin of the Week.",
  alternates: { canonical: "/skins/leaderboard" },
};

export default async function LeaderboardPage() {
  const result = await getLeaderboard();
  if (!result.ok) {
    return <UnavailableNotice subject="the leaderboard is" />;
  }

  const entries = result.data;
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Creator leaderboard</h1>
        <p className="text-sm text-ink-2 max-w-2xl">
          Ranked by active installs — the hives actually running a
          creator&apos;s skins in the last 30 days — because a download is a
          click but an active install is a choice renewed weekly.
        </p>
      </header>
      {entries.length > 0 ? (
        <LeaderboardTable entries={entries} />
      ) : (
        <p className="text-sm text-ink-2">
          No creators ranked yet. Publish a skin to enter the leaderboard.
        </p>
      )}
    </div>
  );
}
