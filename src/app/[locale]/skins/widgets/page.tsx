import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";

export const metadata: Metadata = {
  title: "Hive desktop widgets",
  description:
    "Five Übersicht widgets for macOS: activity, cost, governor, contributors and customers. Each widget reads live data from your hive via a widget token.",
  alternates: { canonical: "/skins/widgets" },
};

const WIDGETS = [
  {
    id: "activity",
    name: "Activity",
    description:
      "A compact feed of recent runs, merges and deployments across your fleet.",
    preview: "/skins/widgets/activity.svg",
  },
  {
    id: "cost",
    name: "Cost",
    description:
      "Current and projected cloud spend with a sparkline trend and budget gauge.",
    preview: "/skins/widgets/cost.svg",
  },
  {
    id: "governor",
    name: "Governor",
    description:
      "Policy compliance at a glance — drift, secrets, admission and guardrail status.",
    preview: "/skins/widgets/governor.svg",
  },
  {
    id: "contributors",
    name: "Contributors",
    description:
      "Top committers and reviewers across your repos with avatar stacks and counts.",
    preview: "/skins/widgets/contributors.svg",
  },
  {
    id: "customers",
    name: "Customers",
    description:
      "Aggregate customer health: active seats, utilization, renewal risk — derived only, no identifiers.",
    preview: "/skins/widgets/customers.svg",
  },
] as const;

export default function WidgetsGalleryPage() {
  const base =
    "https://github.com/hivecommons/hive/tree/v6/dashboard/ubersicht";

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Desktop widgets</h1>
        <p className="text-sm text-ink-2 max-w-2xl">
          Five Übersicht widgets for macOS that surface live hive data on your
          desktop. Each widget authenticates with a widget token exported from
          your hive (Settings → Widgets → Export token). The server side is
          required — widgets fetch JSON from your hive's widget API and render
          locally via Übersicht's JavaScriptCore engine.
        </p>
      </header>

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
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`${base}/${widget.id}.widget.jsx`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-honey hover:underline"
                >
                  Source on GitHub
                </Link>
                <Link
                  href={`/widgets/download/${widget.id}.widget.jsx`}
                  className="text-sm text-honey hover:underline"
                >
                  Download .widget.jsx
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
