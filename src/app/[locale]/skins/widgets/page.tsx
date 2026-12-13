import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";

import { HIVE_WIDGET_PINNED_REF } from "@/lib/skins/source-ref";

export const metadata: Metadata = {
  title: "Hive desktop widgets",
  description:
    "An Übersicht widget for macOS that shows live hive status. The widget reads live data from your hive via a widget token.",
  alternates: { canonical: "/skins/widgets" },
};

const WIDGETS = [
  {
    id: "hive-status",
    name: "Hive status",
    description:
      "Live hive status on your desktop: fleet health and recent activity at a glance.",
    preview: "/skins/widgets/hive-status.svg",
  },
  {
    id: "activity",
    name: "Activity",
    description:
      "Focused panel: recent runs, PRs and issues the hive opened, and the merges it landed, with a compact merge sparkline.",
    preview: "/skins/widgets/activity.svg",
  },
  {
    id: "cost",
    name: "Cost",
    description:
      "Current spend and projected monthly cost from your hive's governor, with a trend sparkline.",
    preview: "/skins/widgets/cost.svg",
  },
  {
    id: "governor",
    name: "Governor",
    description:
      "Governor status: current mode, budget remaining, and recent scaling decisions.",
    preview: "/skins/widgets/governor.svg",
  },
  {
    id: "contributors",
    name: "Contributors",
    description:
      "Top contributors this week with avatar, merge count and a sparkline.",
    preview: "/skins/widgets/contributors.svg",
  },
  {
    id: "activity-detail",
    name: "Activity detail",
    description:
      "The full activity monitor on your desktop: every item's lane with a chevron progression and lane age, and a needs-you count up front.",
    preview: "/skins/widgets/activity-detail.svg",
  },
  {
    id: "customers",
    name: "Customers",
    description:
      "Customer-facing metrics: active spokes, recent deployments, and SLO status.",
    preview: "/skins/widgets/customers.svg",
  },
] as const;

export default function WidgetsGalleryPage() {
  const base = `https://github.com/hivecommons/hive/blob/${HIVE_WIDGET_PINNED_REF}/dashboard/ubersicht`;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Desktop widgets</h1>
        <p className="text-sm text-ink-2 max-w-2xl">
          An Übersicht widget for macOS that surfaces live hive data on your
          desktop. The widget authenticates with a widget token exported from
          your hive (Settings → Widgets → Export token). The server side is
          required — the widget fetches JSON from your hive's widget API and
          renders locally via Übersicht's JavaScriptCore engine.
        </p>
      </header>

      {/* Submit widget CTA */}
      <div className="border border-line rounded-lg bg-bg-2 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-medium">Have a widget to share?</h2>
            <p className="text-sm text-ink-2 mt-1">
              Submit your Übersicht widget for inclusion in the gallery. It will
              be reviewed by maintainers and, if accepted, landed via the synced
              gallery pipeline.
            </p>
          </div>
          <Link
            href="/skins/submit?type=widget"
            className="self-start sm:self-auto bg-honey text-honey-ink rounded px-3 py-1.5 text-sm font-medium hover:bg-honey-deep transition-colors text-center whitespace-nowrap"
          >
            Submit your widget
          </Link>
        </div>
      </div>

      {/* Connect guide: the one thing every widget needs from a hive. */}
      <section
        aria-labelledby="connect-widget"
        className="border border-line rounded-lg bg-bg-2 p-4 flex flex-col gap-3"
      >
        <h2 id="connect-widget" className="font-medium">
          Connect a widget to your hive
        </h2>
        <p className="text-sm text-ink-2 max-w-3xl">
          A widget shows nothing until it knows which hive to read and holds a
          read-only token for it. Every widget file has two constants at the top
          for exactly this:
        </p>
        <ol className="text-sm text-ink-2 flex flex-col gap-2 list-decimal pl-5 max-w-3xl">
          <li>
            <strong>Find your hive URL.</strong> It is the address of your hive
            dashboard — the URL you open in the browser, e.g.{" "}
            <code className="font-mono text-xs">
              https://hosted-yourhive.hive.hivecommons.dev
            </code>{" "}
            for a hosted hive, or{" "}
            <code className="font-mono text-xs">http://localhost:8080</code> for
            a local one.
          </li>
          <li>
            <strong>Export a widget token.</strong> In that hive dashboard open{" "}
            <strong>Settings → Widgets → Export token</strong>. The token is
            read-only, shows once, and can be revoked there at any time (mint a
            new one if you lose it).
          </li>
          <li>
            <strong>Set both constants.</strong> Open the downloaded{" "}
            <code className="font-mono text-xs">.widget.jsx</code> in any editor
            and fill in{" "}
            <code className="font-mono text-xs">
              const HIVE_URL = &quot;https://your-hive-address&quot;;
            </code>{" "}
            and{" "}
            <code className="font-mono text-xs">
              const WIDGET_TOKEN = &quot;hwt_...&quot;;
            </code>
          </li>
          <li>
            <strong>Save.</strong> Übersicht reloads the widget automatically;
            it polls on its own interval after that. If a widget still shows no
            data, it prints the HTTP status and the same steps — an expired
            token is the usual cause.
          </li>
        </ol>
        <p className="text-xs text-ink-3">
          The token only admits read-only widget endpoints on that one hive — it
          cannot mutate anything and never appears in URLs or logs beyond its
          export.
        </p>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {WIDGETS.map(widget => (
          <article
            key={widget.id}
            className="border border-line rounded-lg bg-bg-2 p-4 flex flex-col gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-medium">{widget.name}</h2>
              <span className="inline-block rounded px-1.5 py-0.5 text-xs font-medium border border-line text-ink-2">
                Übersicht
              </span>
            </div>
            <p className="text-sm text-ink-2 line-clamp-2">
              {widget.description}
            </p>

            <div className="relative aspect-video w-full rounded border border-line bg-bg-3 overflow-hidden">
              <Image
                src={widget.preview}
                alt={`Preview of the ${widget.name} widget showing fictional placeholder data`}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                className="object-cover"
              />
            </div>

            <div className="flex flex-col gap-2 pt-2 border-t border-line">
              <h3 className="text-xs font-medium text-ink-3 uppercase tracking-wider">
                Get the widget
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/widgets/download/${widget.id}.widget.jsx`}
                  download
                  className="bg-honey text-honey-ink rounded px-3 py-1.5 text-sm font-medium hover:bg-honey-deep transition-colors"
                >
                  Download .widget.jsx
                </Link>
                <Link
                  href={`${base}/${widget.id}.widget.jsx`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="border border-line rounded px-3 py-1.5 text-sm font-medium text-ink-2 hover:border-honey hover:text-honey transition-colors"
                >
                  Source on GitHub ↗
                </Link>
              </div>
              <p className="text-xs text-ink-3">
                Install: add the <code className="font-mono">.widget.jsx</code>
                file to your Übersicht widgets directory
                <code className="font-mono">
                  ~/Library/Application Support/Übersicht/widgets/
                </code>
                , then export a widget token from your hive (Settings → Widgets
                → Export token) and paste it into the widget's settings.
              </p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
