// Star rating display for cards, detail pages and reviews.

import { formatRating } from "@/lib/skins/format";

export function RatingStars({
  rating,
  count,
}: {
  rating: number;
  count: number;
}) {
  return (
    <span className="inline-flex items-center gap-1 text-sm">
      <span aria-hidden className="text-honey">
        ★
      </span>
      <span>{formatRating(rating)}</span>
      <span className="text-ink-3">
        ({count} {count === 1 ? "rating" : "ratings"})
      </span>
    </span>
  );
}
