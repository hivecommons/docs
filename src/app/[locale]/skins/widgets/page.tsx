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
] as const;

export default function WidgetsGalleryPage() {
  const base =
    `https://github.com/hivecommons/hive/blob/${HIVE_WIDGET_PINNED_REF}/dashboard/ubersicht`;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Desktop widgets</h1>
        <p className="text-sm text-ink-2 max-w-2xl">
          An Übersicht widget for macOS that surfaces live hive data on your
          desktop. The widget authenticates with a widget token exported from
          your hive (Settings → Widgets → Export token). The server side is
          required — the widget fetches JSON from your hive's widget API and render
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
