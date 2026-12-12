import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { hubOrigin } from "@/lib/skins/hub";

// Storefront chrome for docs.hivecommons.dev/skins (RFC
// hivecommons/hive#22969 §10): the marketplace is served here while the hub
// stays the system of record for bundles and social data. The [locale]
// layout above provides the fonts, theme provider and intl context.

export const metadata: Metadata = {
  title: {
    default: "Hive Skins marketplace",
    template: "%s | Hive Skins",
  },
  description:
    "Browse, remix and install Hive skins: swappable looks for the spoke dashboard, the hub and the desktop widget, with verified digests, release channels and creator profiles.",
};

const NAV_LINKS = [
  { href: "/skins", label: "Gallery" },
  { href: "/skins/widgets", label: "Widgets" },
  { href: "/skins/studio", label: "Studio" },
  { href: "/skins/submit", label: "Submit" },
  { href: "/skins/leaderboard", label: "Leaderboard" },
  { href: "/skins/schema", label: "Schema" },
];

export default function SkinsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col min-h-screen bg-bg text-ink">
      <header className="border-b border-line bg-bg-2/60">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link
            href="/skins"
            className="font-semibold text-lg tracking-tight hover:text-honey transition-colors"
          >
            Hive Skins
          </Link>
          <nav aria-label="Skins marketplace" className="flex flex-wrap gap-4">
            {NAV_LINKS.map(link => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm text-ink-2 hover:text-ink transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-4">
            <a
              href={hubOrigin()}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-ink-2 hover:text-ink transition-colors"
            >
              hive.hivecommons.dev
            </a>
            <Link
              href="/docs/hive/skins/design-record"
              className="text-sm text-ink-2 hover:text-ink transition-colors"
            >
              Docs
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8">
        {children}
      </main>
      <footer className="border-t border-line bg-bg-2/60">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-3">
          <span>
            Skins change how Hive looks; they never change permissions or add
            code.
          </span>
          <Link href="/docs" className="hover:text-ink transition-colors">
            Hive Commons docs
          </Link>
          <Link
            href="/docs/hive/skins/design-record"
            className="hover:text-ink transition-colors"
          >
            Design record
          </Link>
        </div>
      </footer>
    </div>
  );
}
