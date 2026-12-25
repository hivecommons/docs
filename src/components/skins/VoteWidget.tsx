"use client";

// Votes, star ratings, reviews and the moderation report hook for the skin
// detail page (hivecommons/docs#838, RFC hivecommons/hive#22969 §10 and §12).
//
// One GitHub sign-in (the hub's) covers everything: the widget loads
// GET /api/marketplace/skins/session, shows the viewer's existing vote and
// rating, and mutates with the CSRF token from that session. Reports feed
// the hub review queue; three reports from distinct accounts hide a skin
// pending review.

import { useEffect, useState } from "react";

import { hubOrigin } from "@/lib/skins/hub";
import {
  fetchHubSession,
  rateSkin,
  reportSkin,
  voteSkin,
} from "@/lib/skins/session";
import type { SkinReview } from "@/lib/skins/types";

const REPORT_REASONS = [
  "Trademark or copied art",
  "Unreadable text (contrast)",
  "Hides security or approval controls",
  "Broken on a form factor",
  "Other",
];

type VoteState = 1 | -1 | 0;

export function VoteWidget({
  id,
  votes,
  reviews,
}: {
  id: string;
  votes: number;
  reviews: SkinReview[];
}) {
  const [session, setSession] =
    useState<Awaited<ReturnType<typeof fetchHubSession>>>(null);
  const [myVote, setMyVote] = useState<VoteState>(0);
  const [stars, setStars] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [status, setStatus] = useState("");
  const [voteCount, setVoteCount] = useState(votes);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchHubSession().then(next => {
      if (cancelled || !next) return;
      setSession(next);
      setMyVote(next.votes[id] ?? 0);
      setStars(next.ratings[id] ?? 0);
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Reviews are public data: they render whether or not the viewer is
  // signed in; only voting, rating and reporting need the hub session. The
  // hub serves them anonymously, so they render without a name.
  const reviewsSection =
    reviews.length > 0 ? (
      <div>
        <h3 className="text-sm font-medium mb-2">Reviews</h3>
        <ul className="flex flex-col gap-2">
          {reviews.map(review => (
            <li
              key={`${review.created_at}-${review.stars}-${review.text ?? ""}`}
              className="text-sm border-t border-line pt-2"
            >
              <span className="text-honey">{"★".repeat(review.stars)}</span>
              {review.text && <p className="text-ink-2">{review.text}</p>}
            </li>
          ))}
        </ul>
      </div>
    ) : null;

  if (!session) {
    return (
      <div className="border border-line rounded-lg bg-bg-2 p-4 text-sm text-ink-2 flex flex-col gap-3">
        <p>
          Votes and ratings need the hub's GitHub sign-in.{" "}
          <a
            href={`${hubOrigin()}/login`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-honey hover:underline"
          >
            Sign in at hive.hivecommons.dev
          </a>
          , then reload this page. ({voteCount} votes so far.)
        </p>
        {reviewsSection}
      </div>
    );
  }

  // Signed in from here on: every mutation carries the session's CSRF token.
  const csrfToken = session.csrf_token;

  async function vote(direction: 1 | -1) {
    // Clicking the active vote retracts it (the hub counts one vote per
    // account; the DELETE retract keeps the tally honest).
    const next: VoteState = myVote === direction ? 0 : direction;
    const ok = await voteSkin(id, next === 0 ? 0 : next, csrfToken);
    if (!ok) {
      setStatus("Vote failed — the hub did not answer. Try again.");
      return;
    }
    setVoteCount(count => count - myVote + next);
    setMyVote(next);
    setStatus(next === 0 ? "Vote retracted." : "Vote recorded.");
  }

  async function submitRating() {
    if (stars < 1 || stars > 5) {
      setStatus("Pick 1 to 5 stars first.");
      return;
    }
    const ok = await rateSkin(id, stars, reviewText, csrfToken);
    setStatus(
      ok
        ? "Rating saved. Thank you!"
        : "Rating failed — the hub did not answer. Try again."
    );
    if (ok) setReviewText("");
  }

  async function submitReport() {
    const ok = await reportSkin(id, reportReason, csrfToken);
    setStatus(
      ok
        ? "Report sent to the moderation queue. Thank you."
        : "Report failed — the hub did not answer. Try again."
    );
    if (ok) setReportOpen(false);
  }

  return (
    <div className="border border-line rounded-lg bg-bg-2 p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => vote(1)}
          aria-pressed={myVote === 1}
          className={`border rounded px-2 py-1 text-sm transition-colors ${
            myVote === 1
              ? "border-honey bg-honey text-honey-ink"
              : "border-line text-ink-2 hover:text-ink"
          }`}
        >
          ▲ Upvote
        </button>
        <button
          type="button"
          onClick={() => vote(-1)}
          aria-pressed={myVote === -1}
          className={`border rounded px-2 py-1 text-sm transition-colors ${
            myVote === -1
              ? "border-honey bg-honey text-honey-ink"
              : "border-line text-ink-2 hover:text-ink"
          }`}
        >
          ▼ Downvote
        </button>
        <span className="text-sm text-ink-2">{voteCount} votes</span>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex gap-1" role="radiogroup" aria-label="Star rating">
          {[1, 2, 3, 4, 5].map(value => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={value === stars}
              onClick={() => setStars(value)}
              className={`text-lg ${value <= stars ? "text-honey" : "text-ink-3"}`}
              aria-label={`${value} star${value === 1 ? "" : "s"}`}
            >
              ★
            </button>
          ))}
        </div>
        <textarea
          value={reviewText}
          onChange={event => setReviewText(event.target.value)}
          maxLength={280}
          rows={2}
          placeholder="Optional review (280 characters)"
          aria-label="Review text"
          className="bg-bg border border-line rounded px-2 py-1.5 text-sm text-ink"
        />
        <button
          type="button"
          onClick={submitRating}
          className="self-start bg-honey text-honey-ink rounded px-3 py-1.5 text-sm font-medium hover:bg-honey-deep transition-colors"
        >
          Save rating
        </button>
      </div>

      <div className="text-xs">
        <button
          type="button"
          onClick={() => setReportOpen(open => !open)}
          className="text-ink-3 hover:text-ink underline"
        >
          Report this skin
        </button>
        {reportOpen && (
          <div className="mt-2 flex flex-col gap-2 border border-line rounded p-2">
            <select
              value={reportReason}
              onChange={event => setReportReason(event.target.value)}
              aria-label="Report reason"
              className="bg-bg border border-line rounded px-2 py-1.5 text-sm text-ink"
            >
              {REPORT_REASONS.map(reason => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={submitReport}
              className="self-start border border-line rounded px-2 py-1 text-sm text-ink-2 hover:text-ink transition-colors"
            >
              Send report
            </button>
          </div>
        )}
      </div>

      {status && (
        <p role="status" className="text-xs text-ink-2">
          {status}
        </p>
      )}

      {reviewsSection}
    </div>
  );
}
