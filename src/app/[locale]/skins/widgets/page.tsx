import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";

import {
  HIVE_LINUX_WIDGET_PINNED_REF,
  HIVE_WIDGET_PINNED_REF,
} from "@/lib/skins/source-ref";
import { WidgetHostDisclosure } from "@/components/skins/WidgetHostDisclosure";

export const metadata: Metadata = {
  title: "Hive desktop widgets",
  description:
    "Seven read-only Hive widgets for macOS (Übersicht), GNOME Shell 45+ and KDE Plasma 6. Each reads live data from your hive with a read-only widget token or key.",
  alternates: { canonical: "/skins/widgets" },
};

const WIDGETS = [
  {
    id: "hive-status",
    name: "Hive status",
    description:
      "Agent states and the governor readouts: mode, queue, next kick and budget. The Linux build is smaller than the macOS one and reads only the summary and governor panels.",
    preview: "/skins/widgets/hive-status.svg",
  },
  {
    id: "activity",
    name: "Activity",
    description:
      "Focused panel: the merges, PRs and issues the hive landed or opened, a merge sparkline and the latest runs.",
    preview: "/skins/widgets/activity.svg",
  },
  {
    id: "cost",
    name: "Cost",
    description:
      "Spend now, this hour, today and this week, the budget bar with its projection, a spend sparkline and the remaining-usage horseshoes.",
    preview: "/skins/widgets/cost.svg",
  },
  {
    id: "governor",
    name: "Governor",
    description:
      "Governor status and mode, the backlog/issues split, queue, next kick, budget, usage horseshoes and paused lanes.",
    preview: "/skins/widgets/governor.svg",
  },
  {
    id: "contributors",
    name: "Contributors",
    description:
      "Registered, online, active and PR counters, plus the top contributors by PRs.",
    preview: "/skins/widgets/contributors.svg",
  },
  {
    id: "activity-detail",
    name: "Activity detail",
    description:
      "Every open item's lane with its chevron progression, needs-human chip and age, behind a needs-you count.",
    preview: "/skins/widgets/activity-detail.svg",
  },
  {
    id: "customers",
    name: "Customers",
    description:
      "Derived aggregates only, labelled as such: total and 30-day growth, new and active counts, a sparkline and engagement levels.",
    preview: "/skins/widgets/customers.svg",
  },
] as const;

/**
 * The three desktop hosts. The same seven widgets ship for each; only the
 * install surface differs. The install, token and update facts below are
 * taken from the hive's src/docs/linux-desktop-widgets.md and the Linux widget
 * export (src/pkg/dashboard/linuxwidget) at HIVE_LINUX_WIDGET_PINNED_REF.
 */
const HOSTS = [
  {
    id: "macos",
    name: "macOS",
    runtime: "Übersicht",
    requirement:
      "The Übersicht app. The widget runs in its JavaScriptCore engine.",
    summary: "A .widget.jsx file you drop into Übersicht's widgets folder.",
    covers:
      "Install the .widget.jsx, set HIVE_URL and WIDGET_TOKEN, and how Übersicht self-updates.",
  },
  {
    id: "gnome",
    name: "Linux",
    runtime: "GNOME Shell",
    requirement:
      "GNOME Shell 45 to 50. Each widget is an extension, no extra app.",
    summary:
      "An extension that lives in the top bar as a dot and one headline.",
    covers:
      "Install and enable the extension, export a per-widget key, and reinstall to update.",
  },
  {
    id: "plasma",
    name: "Linux",
    runtime: "KDE Plasma",
    requirement: "KDE Plasma 6.0 or later, with kpackagetool6 on PATH.",
    summary:
      "A plasmoid that shows the full card on the desktop and a dot in a panel.",
    covers:
      "Install the plasmoid and add it to a panel, export a per-widget key, and reinstall to update.",
  },
] as const;

/**
 * The three per-card download affordances, one per desktop host. macOS ships
 * a static .widget.jsx synced at HIVE_WIDGET_PINNED_REF. GNOME and KDE Plasma
 * packages are built per hive by the dashboard export, because every package
 * carries a read-only key baked into its config.js; a static archive here
 * could never hold a working key, so those two links open the widget's own
 * export command in its host section rather than pointing at a file.
 */
const CARD_DOWNLOADS = [
  {
    id: "macos",
    label: "Übersicht (macOS)",
    file: true,
    href: (widgetId: string) => `/widgets/download/${widgetId}.widget.jsx`,
  },
  {
    id: "gnome",
    label: "GNOME Shell",
    file: false,
    href: (widgetId: string) => `#gnome-${widgetId}`,
  },
  {
    id: "plasma",
    label: "KDE Plasma",
    file: false,
    href: (widgetId: string) => `#plasma-${widgetId}`,
  },
] as const;

/** Outlined, host-neutral download link: no bright primary button. */
const CARD_DOWNLOAD_CLASS =
  "border border-line rounded px-3 py-1 text-sm font-medium text-ink-2 hover:border-honey hover:text-honey transition-colors";

export default function WidgetsGalleryPage() {
  const ubersicht = `https://github.com/hivecommons/hive/blob/${HIVE_WIDGET_PINNED_REF}/dashboard/ubersicht`;
  const linux = `https://github.com/hivecommons/hive/blob/${HIVE_LINUX_WIDGET_PINNED_REF}/dashboard/linux`;
  const linuxTree = `https://github.com/hivecommons/hive/tree/${HIVE_LINUX_WIDGET_PINNED_REF}/dashboard/linux`;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Desktop widgets</h1>
        <p className="text-sm text-ink-2 max-w-2xl">
          Seven read-only widgets that put live hive data on your desktop. The
          same seven ship for three hosts: <strong>macOS</strong> through
          Übersicht, <strong>GNOME Shell 45+</strong> as top-bar extensions and{" "}
          <strong>KDE Plasma 6</strong> as plasmoids. Every host reads the
          hive&apos;s read-only widget endpoints and cannot change anything on
          the hive.
        </p>
      </header>

      {/* The gallery leads: the cards are the value of the page. The per-host
          install and update prose sits in collapsed sections further down. */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {WIDGETS.map(widget => (
          <article
            key={widget.id}
            className="border border-line rounded-lg bg-bg-2 p-4 flex flex-col gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-medium">{widget.name}</h2>
              <span
                className="inline-block rounded px-1.5 py-0.5 text-xs font-medium border border-line text-ink-2"
                title="macOS Übersicht, GNOME Shell, KDE Plasma"
              >
                3 hosts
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
                Download for each host
              </h3>
              <ul
                aria-label={`Download the ${widget.name} widget for each desktop host`}
                className="flex flex-col gap-1.5"
              >
                {CARD_DOWNLOADS.map(host => (
                  <li
                    key={host.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="text-xs text-ink-3">{host.label}</span>
                    {host.file ? (
                      <Link
                        href={host.href(widget.id)}
                        download
                        data-download-host={host.id}
                        aria-label={`Download the ${widget.name} widget for ${host.label}`}
                        className={CARD_DOWNLOAD_CLASS}
                      >
                        Download ↓
                      </Link>
                    ) : (
                      <a
                        href={host.href(widget.id)}
                        data-download-host={host.id}
                        aria-label={`Download the ${widget.name} widget for ${host.label}: opens the export command`}
                        className={CARD_DOWNLOAD_CLASS}
                      >
                        Download ↓
                      </a>
                    )}
                  </li>
                ))}
              </ul>
              <Link
                href={`${ubersicht}/${widget.id}.widget.jsx`}
                target="_blank"
                rel="noopener noreferrer"
                className="self-start px-1 text-sm text-ink-3 hover:text-honey underline underline-offset-2 transition-colors"
              >
                Source ↗
              </Link>
              <p className="text-xs text-ink-3">
                Übersicht installs from the downloaded{" "}
                <code className="font-mono">.widget.jsx</code>, set its token
                from Settings → Widgets → Export token, and drop it in{" "}
                <code className="font-mono">
                  ~/Library/Application Support/Übersicht/widgets/
                </code>
                . The GNOME and KDE Plasma downloads open this widget&apos;s own
                export command: every Linux package has a per-widget read-only
                key baked in at export, so it is built by your hive instead of
                downloaded as a fixed file.
              </p>
            </div>
          </article>
        ))}
      </div>

      {/* Submit widget CTA */}
      <div className="border border-line rounded-lg bg-bg-2 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-medium">Have a widget to share?</h2>
            <p className="text-sm text-ink-2 mt-1">
              Submit a widget for the gallery. macOS Übersicht widgets
              (.widget.jsx) are accepted today; a maintainer reviews the
              submission and, if accepted, lands it through the synced gallery
              pipeline.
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
          read-only credential for it. The hive URL is always the address of
          your dashboard:{" "}
          <code className="font-mono text-xs">
            https://hosted-yourhive.hive.hivecommons.dev
          </code>{" "}
          for a hosted hive, or{" "}
          <code className="font-mono text-xs">http://localhost:8080</code> for a
          local one. How the credential is made depends on the host.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">macOS (Übersicht)</h3>
            <p className="text-sm text-ink-2">
              In the hive dashboard open{" "}
              <strong>Settings → Widgets → Export token</strong>, then paste the
              token and the hive URL into the widget file&apos;s{" "}
              <code className="font-mono text-xs">const HIVE_URL</code> and{" "}
              <code className="font-mono text-xs">const WIDGET_TOKEN</code>. The
              token is read-only, shows once, can be revoked there at any time,
              and is shared by the macOS and iPhone widgets.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">GNOME Shell and KDE Plasma</h3>
            <p className="text-sm text-ink-2">
              Open the dashboard avatar menu and choose{" "}
              <strong>⬇ Linux widgets</strong>, then pick the desktop, the
              widgets and the skin. The export creates one named, read-only key
              per widget (for example{" "}
              <code className="font-mono text-xs">GNOME · cost</code>
              ), bakes it into the package and returns a single install command.
              There is nothing to paste into a file. Each key shows once, can be
              revoked on its own in the same dialog, and never disconnects the
              macOS/iPhone token or the other Linux widgets. A hive holds up to
              20 Linux widget keys.
            </p>
          </div>
        </div>
        <p className="text-xs text-ink-3">
          Widget credentials only admit <code className="font-mono">GET</code>{" "}
          requests to the hive&apos;s read-only{" "}
          <code className="font-mono">/api/widget/*</code> endpoints. A Linux
          key travels in the{" "}
          <code className="font-mono">X-Hive-Widget-Token</code> header and is
          never accepted on any other endpoint.
        </p>
      </section>

      {/* Per-host instructions live behind disclosures: pick a desktop to
          open its section. The nav anchors target the <details> ids. */}
      <section
        aria-labelledby="install-update"
        className="flex flex-col gap-3 pt-2"
      >
        <h2 id="install-update" className="text-lg font-semibold">
          Install, connect and update
        </h2>
        <p className="text-sm text-ink-2 max-w-2xl">
          Pick your desktop to open its install, credential and update steps.
          The cards above are the gallery; these sections hold the long version.
        </p>
        <nav aria-label="Desktop hosts" className="grid gap-3 sm:grid-cols-3">
          {HOSTS.map(host => (
            <a
              key={host.id}
              href={`#${host.id}`}
              className="border border-line rounded-lg bg-bg-2 p-4 flex flex-col gap-1 hover:border-honey transition-colors"
            >
              <span className="text-xs font-medium text-ink-3 uppercase tracking-wider">
                {host.name}
              </span>
              <span className="font-medium">{host.runtime}</span>
              <span className="text-xs text-ink-3">{host.summary}</span>
            </a>
          ))}
        </nav>
      </section>

      {/* macOS */}
      <WidgetHostDisclosure
        id="macos"
        title="macOS: Übersicht"
        badge=".widget.jsx"
        covers={HOSTS[0].covers}
      >
        <p className="text-sm text-ink-2 max-w-3xl">
          Übersicht draws each widget on the macOS desktop from a single
          JavaScript file. You need the Übersicht app; there is no extension or
          package to install.
        </p>
        <h3 className="text-sm font-medium">Install</h3>
        <ol className="text-sm text-ink-2 flex flex-col gap-2 list-decimal pl-5 max-w-3xl">
          <li>
            Use the <strong>Übersicht Download ↓</strong> on a card above, or
            open the file from <strong>Source ↗</strong>.
          </li>
          <li>
            Put the <code className="font-mono text-xs">.widget.jsx</code> file
            in
            <code className="font-mono text-xs">
              ~/Library/Application Support/Übersicht/widgets/
            </code>
            .
          </li>
          <li>
            Set <code className="font-mono text-xs">HIVE_URL</code> and{" "}
            <code className="font-mono text-xs">WIDGET_TOKEN</code> from{" "}
            <strong>Settings → Widgets → Export token</strong>. Übersicht
            reloads the file when you save it and the widget polls on its own
            interval after that.
          </li>
        </ol>
        <h3 className="text-sm font-medium">Updates</h3>
        <p className="text-sm text-ink-2 max-w-3xl">
          Übersicht widgets update themselves in place. On start, and at most
          once a day, an installed widget fetches its latest source from the
          hive&apos;s read-only{" "}
          <code className="font-mono text-xs">
            GET /api/widget/source/&lt;name&gt;
          </code>{" "}
          endpoint with its widget token, keeps its{" "}
          <code className="font-mono text-xs">HIVE_URL</code>,{" "}
          <code className="font-mono text-xs">WIDGET_TOKEN</code> and other
          settings, writes a <code className="font-mono text-xs">.bak</code>{" "}
          beside the old file and replaces it. The widget must still hold a
          valid token; set{" "}
          <code className="font-mono text-xs">AUTOUPDATE = false</code> to opt
          out.
        </p>
        <p className="text-xs text-ink-3">
          Sources:{" "}
          <a
            href={`${ubersicht}/hive-status.widget.jsx`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-honey"
          >
            dashboard/ubersicht/&lt;name&gt;.widget.jsx
          </a>{" "}
          at {HIVE_WIDGET_PINNED_REF}.
        </p>
      </WidgetHostDisclosure>

      {/* GNOME */}
      <WidgetHostDisclosure
        id="gnome"
        title="GNOME Shell 45 or later"
        badge="Shell extension"
        covers={HOSTS[1].covers}
      >
        <p className="text-sm text-ink-2 max-w-3xl">
          GNOME has no public desktop-widget surface, so each Hive widget is an
          extension: the top bar shows a coloured dot (green live, red offline)
          and one headline, and clicking it opens the full card in a dropdown.
          You need GNOME Shell 45 to 50 and its{" "}
          <code className="font-mono text-xs">gnome-extensions</code> command;
          no separate app.
        </p>
        <h3 className="text-sm font-medium">Install</h3>
        <ol className="text-sm text-ink-2 flex flex-col gap-2 list-decimal pl-5 max-w-3xl">
          <li>
            In the dashboard avatar menu open <strong>⬇ Linux widgets</strong>,
            pick <strong>GNOME</strong>, the widgets and the skin, then choose{" "}
            <strong>Create keys + commands</strong>.
          </li>
          <li>
            Copy one widget&apos;s install command and paste it into a terminal
            on the desktop. It runs{" "}
            <code className="font-mono text-xs">
              gnome-extensions install --force
            </code>{" "}
            and then{" "}
            <code className="font-mono text-xs">
              gnome-extensions enable hive-&lt;widget&gt;@hivecommons.org
            </code>
            .
          </li>
          <li>
            On Wayland, GNOME loads a new extension only at the next session. If
            the command says so, log out and back in, then run the printed{" "}
            <code className="font-mono text-xs">gnome-extensions enable …</code>{" "}
            line or enable it in the Extensions app. On X11, Alt+F2,{" "}
            <code className="font-mono text-xs">r</code>, Enter restarts the
            Shell instead.
          </li>
        </ol>
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Export one widget by API</h3>
          <p className="text-xs text-ink-3 max-w-3xl">
            Each card&apos;s GNOME <strong>Download ↓</strong> opens the command
            for that widget. <code className="font-mono">$HIVE</code> is your
            hive&apos;s dashboard URL, the request is owner-only, and the
            returned archive carries a fresh read-only key for this widget only.
            Removing a widget:{" "}
            <code className="font-mono">
              gnome-extensions uninstall hive-&lt;widget&gt;@hivecommons.org
            </code>
            .
          </p>
          <ul className="flex flex-col gap-2">
            {WIDGETS.map(widget => (
              <li
                key={widget.id}
                id={`gnome-${widget.id}`}
                className="scroll-mt-24 flex flex-col gap-1"
              >
                <span className="text-xs font-medium">{widget.name}</span>
                <code className="font-mono text-xs text-ink-2 break-all">
                  {`curl -o hive-${widget.id}.zip "$HIVE/api/widget/export?target=gnome&widget=${widget.id}&format=zip"`}
                </code>
                <code className="font-mono text-xs text-ink-2 break-all">
                  {`gnome-extensions install --force hive-${widget.id}.zip`}
                </code>
              </li>
            ))}
          </ul>
        </div>
        <h3 className="text-sm font-medium">Updates</h3>
        <p className="text-sm text-ink-2 max-w-3xl">
          GNOME widgets do <strong>not</strong> update themselves when the hive
          is upgraded. Re-export the widget from{" "}
          <strong>⬇ Linux widgets</strong> and paste the new install command; it
          installs over the old copy with{" "}
          <code className="font-mono text-xs">--force</code>.
        </p>
        <p className="text-xs text-ink-3">
          Sources:{" "}
          <a
            href={`${linux}/gnome/common/extension.js`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-honey"
          >
            dashboard/linux/gnome/common/extension.js
          </a>
          ,{" "}
          <a
            href={`${linux}/gnome/common/stylesheet.css`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-honey"
          >
            stylesheet.css
          </a>{" "}
          and each widget&apos;s{" "}
          <code className="font-mono text-xs">
            dashboard/linux/gnome/&lt;name&gt;/metadata.json
          </code>{" "}
          in the{" "}
          <a
            href={`${linuxTree}/gnome`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-honey"
          >
            gnome tree
          </a>{" "}
          at {HIVE_LINUX_WIDGET_PINNED_REF}.
        </p>
      </WidgetHostDisclosure>

      {/* KDE Plasma */}
      <WidgetHostDisclosure
        id="plasma"
        title="KDE Plasma 6"
        badge="Plasmoid"
        covers={HOSTS[2].covers}
      >
        <p className="text-sm text-ink-2 max-w-3xl">
          Each Hive widget is a Plasma 6 plasmoid. On the desktop it shows the
          full card; in a panel it shows a coloured dot and one headline (spend
          for cost, the mode for governor) and opens the card on click. You need
          KDE Plasma 6.0 or later and{" "}
          <code className="font-mono text-xs">kpackagetool6</code> on your PATH.
        </p>
        <h3 className="text-sm font-medium">Install</h3>
        <ol className="text-sm text-ink-2 flex flex-col gap-2 list-decimal pl-5 max-w-3xl">
          <li>
            In the dashboard avatar menu open <strong>⬇ Linux widgets</strong>,
            pick <strong>KDE Plasma</strong>, the widgets and the skin, then
            choose <strong>Create keys + commands</strong>.
          </li>
          <li>
            Paste one widget&apos;s install command into a terminal. It runs{" "}
            <code className="font-mono text-xs">
              kpackagetool6 -t Plasma/Applet -u
            </code>{" "}
            for an installed widget, or{" "}
            <code className="font-mono text-xs">
              kpackagetool6 -t Plasma/Applet -i
            </code>{" "}
            for a new one.
          </li>
          <li>
            Right-click the desktop or a panel, choose{" "}
            <strong>Add Widgets…</strong>, search for &quot;Hive&quot; and drag
            the widget out.
          </li>
        </ol>
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Export one widget by API</h3>
          <p className="text-xs text-ink-3 max-w-3xl">
            Each card&apos;s KDE <strong>Download ↓</strong> opens the command
            for that widget. <code className="font-mono">$HIVE</code> is your
            hive&apos;s dashboard URL, the request is owner-only, and the
            returned archive carries a fresh read-only key for this widget only.
            Removing a widget:{" "}
            <code className="font-mono">
              kpackagetool6 -t Plasma/Applet -r
              org.hivecommons.hive.&lt;widget&gt;
            </code>
            .
          </p>
          <ul className="flex flex-col gap-2">
            {WIDGETS.map(widget => (
              <li
                key={widget.id}
                id={`plasma-${widget.id}`}
                className="scroll-mt-24 flex flex-col gap-1"
              >
                <span className="text-xs font-medium">{widget.name}</span>
                <code className="font-mono text-xs text-ink-2 break-all">
                  {`curl -o hive-${widget.id}.plasmoid "$HIVE/api/widget/export?target=kde&widget=${widget.id}&format=zip"`}
                </code>
                <code className="font-mono text-xs text-ink-2 break-all">
                  {`kpackagetool6 -t Plasma/Applet -i hive-${widget.id}.plasmoid`}
                </code>
              </li>
            ))}
          </ul>
        </div>
        <h3 className="text-sm font-medium">Updates</h3>
        <p className="text-sm text-ink-2 max-w-3xl">
          Plasma widgets do <strong>not</strong> update themselves when the hive
          is upgraded. Re-export the widget from{" "}
          <strong>⬇ Linux widgets</strong> and paste the new install command;
          its <code className="font-mono text-xs">kpackagetool6 -u</code> path
          replaces the installed package.
        </p>
        <p className="text-xs text-ink-3">
          Sources:{" "}
          <a
            href={`${linux}/plasma/common/contents/ui/main.qml`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-honey"
          >
            dashboard/linux/plasma/common/contents/ui/main.qml
          </a>{" "}
          and each widget&apos;s{" "}
          <code className="font-mono text-xs">
            dashboard/linux/plasma/&lt;name&gt;/metadata.json
          </code>{" "}
          in the{" "}
          <a
            href={`${linuxTree}/plasma`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-honey"
          >
            plasma tree
          </a>{" "}
          at {HIVE_LINUX_WIDGET_PINNED_REF}.
        </p>
      </WidgetHostDisclosure>
    </div>
  );
}
