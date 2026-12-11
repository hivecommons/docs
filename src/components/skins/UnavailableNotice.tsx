// "Live stats unavailable" panel: shown whenever a hub read fails, so ISR
// keeps serving the last good page with an honest notice (RFC
// hivecommons/hive#22969 §10: "If the hub is down, ISR serves the last good
// pages with 'Live stats unavailable'").

export function UnavailableNotice({ subject = "stats" }: { subject?: string }) {
  return (
    <div
      role="status"
      className="border border-line rounded-lg bg-bg-2 px-4 py-3 text-sm text-ink-2"
    >
      Live {subject} unavailable right now — the hub did not answer. This page
      shows the last good content and retries on the next refresh.
    </div>
  );
}
