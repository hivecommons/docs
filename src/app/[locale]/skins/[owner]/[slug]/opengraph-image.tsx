// Social card for the skin detail page (hivecommons/docs#840): a 1200x630
// card with the skin name, id, author and rating, matching the site's honey
// palette. Rendered by Next.js at build/request time via next/og.

import { ImageResponse } from "next/og";

import { getSkinDetail } from "@/lib/skins/api";
import { formatRating } from "@/lib/skins/format";

export const alt = "Hive skin";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage({
  params,
}: {
  params: Promise<{ owner: string; slug: string }>;
}) {
  const { owner, slug } = await params;
  const result = await getSkinDetail(owner, slug);
  const name = result.ok ? result.data.name : "Hive skin";
  const id = result.ok ? result.data.id : `${owner}/${slug}`;
  const author = result.ok ? result.data.author : owner;
  const rating = result.ok ? formatRating(result.data.stats.rating) : null;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "80px",
        backgroundColor: "#14110b",
        color: "#efe7d7",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ fontSize: 28, color: "#b9ad93" }}>Hive Skins</div>
      <div style={{ fontSize: 72, fontWeight: 700, marginTop: 16 }}>{name}</div>
      <div style={{ fontSize: 30, color: "#b9ad93", marginTop: 12 }}>
        {id} · by {author}
        {rating ? ` · ★ ${rating}` : ""}
      </div>
      <div
        style={{
          position: "absolute",
          bottom: 80,
          left: 80,
          fontSize: 26,
          color: "#e0a33a",
        }}
      >
        docs.hivecommons.dev/skins
      </div>
    </div>,
    size
  );
}
