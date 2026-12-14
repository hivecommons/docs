// Render smoke tests for the /skins/widgets page
// (hivecommons/docs#841 follow-up, hivecommons/docs#876): the page names all
// three desktop hosts, gives each host its install and update steps, renders
// the widget cards with host-neutral previews, and gives every card a
// download for each host: the synced macOS file, plus the GNOME and KDE
// Plasma export command for that widget (their packages carry a per-hive key,
// so they cannot be a static file).
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";

// Mock next/image to avoid needing the image optimizer in tests
vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
    fill,
    sizes,
    className,
  }: {
    src: string;
    alt: string;
    fill?: boolean;
    sizes?: string;
    className?: string;
  }) =>
    createElement("img", {
      src,
      alt,
      "data-fill": fill,
      sizes,
      className,
    }),
}));

// Client components in the tree use the locale-aware router; render tests
// never navigate, but the hook must not throw outside a Next.js app.
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

import {
  HIVE_LINUX_WIDGET_PINNED_REF,
  HIVE_WIDGET_PINNED_REF,
} from "@/lib/skins/source-ref";
import WidgetsGalleryPage from "@/app/[locale]/skins/widgets/page";

/** The widgets the gallery lists, in page order. */
const GALLERY_WIDGETS = [
  "hive-status",
  "activity",
  "cost",
  "governor",
  "contributors",
  "customers",
  "activity-detail",
] as const;

/** One download affordance per card for each of these hosts. */
const CARD_HOSTS = ["macos", "gnome", "plasma"] as const;

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  ".."
);

async function render(element: ReactNode): Promise<string> {
  return renderToStaticMarkup(element);
}

/** Every card download anchor, in render order. */
function cardDownloadTags(html: string): string[] {
  return html.match(/<a\b[^>]*data-download-host="[^"]+"[^>]*>/g) ?? [];
}

function hrefOf(tag: string): string | undefined {
  return /href="([^"]+)"/.exec(tag)?.[1];
}

describe("widgets gallery assets", () => {
  it("ships a preview and an Übersicht source file for every widget card", () => {
    for (const name of GALLERY_WIDGETS) {
      expect(
        fs.existsSync(
          path.join(repoRoot, "public", "skins", "widgets", `${name}.svg`)
        )
      ).toBe(true);
      expect(
        fs.existsSync(
          path.join(
            repoRoot,
            "public",
            "widgets",
            "download",
            `${name}.widget.jsx`
          )
        )
      ).toBe(true);
    }
  });

  it("resolves every card download href to a shipped file or an existing anchor", async () => {
    const html = await render(await WidgetsGalleryPage());
    const ids = new Set(
      [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])
    );
    const tags = cardDownloadTags(html);
    expect(tags).toHaveLength(GALLERY_WIDGETS.length * CARD_HOSTS.length);
    for (const tag of tags) {
      const href = hrefOf(tag);
      expect(href).toBeDefined();
      if (!href) continue;
      if (href.startsWith("#")) {
        expect(ids.has(href.slice(1))).toBe(true);
      } else {
        expect(href.startsWith("/widgets/download/")).toBe(true);
        expect(
          fs.existsSync(path.join(repoRoot, "public", href.replace(/^\//, "")))
        ).toBe(true);
      }
    }
  });

  it("never links an archive path this repo does not ship", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(html).not.toMatch(/href="[^"]*\.(zip|plasmoid|tar\.gz)"/);
    expect(html).not.toContain("/widgets/download/linux/");
  });

  it("keeps exactly one static file download per card", async () => {
    // GNOME and KDE Plasma packages carry a per-hive key baked in at export,
    // so the only static download is the seven macOS .widget.jsx files; the
    // Linux links are in-page anchors, never a file this repo does not ship.
    const html = await render(await WidgetsGalleryPage());
    expect(html.match(/href="\/widgets\/download\//g)).toHaveLength(7);
  });
});

describe("widgets gallery page", () => {
  it("lists every focused widget the hive ships", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(html).toContain("Desktop widgets");
    expect(html).toContain("Hive status");
    expect(html).toContain("widget token");
    expect(html).toContain("Settings → Widgets → Export token");
    for (const name of [
      "hive-status",
      "activity",
      "cost",
      "governor",
      "contributors",
      "customers",
      "activity-detail",
    ]) {
      expect(html).toContain(`/widgets/download/${name}.widget.jsx`);
    }
    expect(html.match(/<article/g)).toHaveLength(7);
  });

  it("names the three desktop hosts and links to each section", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(html).toContain('aria-label="Desktop hosts"');
    expect(html).toContain('href="#macos"');
    expect(html).toContain('href="#gnome"');
    expect(html).toContain('href="#plasma"');
    expect(html).toContain("macOS: Übersicht");
    expect(html).toContain("GNOME Shell 45 or later");
    expect(html).toContain("KDE Plasma 6");
    expect(html).toContain("GNOME Shell 45 to 50");
    expect(html).toContain("KDE Plasma 6.0 or later");
  });

  it("documents the macOS Übersicht install and self-update", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(html).toContain("~/Library/Application Support/Übersicht/widgets/");
    expect(html).toContain("update themselves in place");
    expect(html).toContain("/api/widget/source/&lt;name&gt;");
    expect(html).toContain("AUTOUPDATE = false");
  });

  it("documents the GNOME extension install, enable and manual update", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(html).toContain("gnome-extensions install --force");
    expect(html).toContain(
      "gnome-extensions enable hive-&lt;widget&gt;@hivecommons.org"
    );
    expect(html).toContain("log out and back in");
    expect(html).toContain("do <strong>not</strong> update themselves");
    expect(html).toContain(
      `href="https://github.com/hivecommons/hive/blob/${HIVE_LINUX_WIDGET_PINNED_REF}/dashboard/linux/gnome/common/extension.js"`
    );
    expect(html).toContain(
      `href="https://github.com/hivecommons/hive/tree/${HIVE_LINUX_WIDGET_PINNED_REF}/dashboard/linux/gnome"`
    );
  });

  it("documents the Plasma plasmoid install, add-widget step and manual update", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(html).toContain("kpackagetool6 -t Plasma/Applet -u");
    expect(html).toContain("kpackagetool6 -t Plasma/Applet -i");
    expect(html).toContain("Add Widgets…");
    expect(html).toContain(
      "kpackagetool6 -t Plasma/Applet -r org.hivecommons.hive.&lt;widget&gt;"
    );
    expect(html).toContain(
      `href="https://github.com/hivecommons/hive/blob/${HIVE_LINUX_WIDGET_PINNED_REF}/dashboard/linux/plasma/common/contents/ui/main.qml"`
    );
    expect(html).toContain(
      `href="https://github.com/hivecommons/hive/tree/${HIVE_LINUX_WIDGET_PINNED_REF}/dashboard/linux/plasma"`
    );
  });

  it("explains the per-widget Linux key export", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(html).toContain("⬇ Linux widgets");
    expect(html).toContain("Create keys + commands");
    expect(html).toContain("X-Hive-Widget-Token");
    expect(html).toContain("up to 20 Linux widget keys");
  });

  it("renders the preview image with src and alt text", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(html).toContain('src="/skins/widgets/hive-status.svg"');
    expect(html).toContain(
      'alt="Preview of the Hive status widget showing fictional placeholder data"'
    );
  });

  it("renders a GitHub source link at the pinned tag", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(html).toContain(
      `href="https://github.com/hivecommons/hive/blob/${HIVE_WIDGET_PINNED_REF}/dashboard/ubersicht/hive-status.widget.jsx"`
    );
    expect(html).toContain("Source ↗");
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("renders a download link to the site-hosted widget file", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(html).toContain('href="/widgets/download/hive-status.widget.jsx"');
    expect(html).toContain("Download ↓");
  });

  it("offers a download for each of the three hosts on every card", async () => {
    const html = await render(await WidgetsGalleryPage());
    for (const host of CARD_HOSTS) {
      expect(
        html.match(new RegExp(`data-download-host="${host}"`, "g"))
      ).toHaveLength(GALLERY_WIDGETS.length);
    }
    expect(cardDownloadTags(html)).toHaveLength(
      GALLERY_WIDGETS.length * CARD_HOSTS.length
    );
  });

  it("points each Linux download at that widget's own export command", async () => {
    const html = await render(await WidgetsGalleryPage());
    for (const name of GALLERY_WIDGETS) {
      expect(html).toContain(`href="#gnome-${name}"`);
      expect(html).toContain(`href="#plasma-${name}"`);
      expect(html).toContain(`id="gnome-${name}"`);
      expect(html).toContain(`id="plasma-${name}"`);
      expect(html).toContain(
        `/api/widget/export?target=gnome&amp;widget=${name}&amp;format=zip`
      );
      expect(html).toContain(
        `/api/widget/export?target=kde&amp;widget=${name}&amp;format=zip`
      );
    }
  });

  it("keeps the card downloads outlined instead of primary buttons", async () => {
    const html = await render(await WidgetsGalleryPage());
    const tags = cardDownloadTags(html);
    expect(tags).toHaveLength(GALLERY_WIDGETS.length * CARD_HOSTS.length);
    for (const tag of tags) {
      expect(tag).toContain("border border-line rounded");
      expect(tag).not.toContain("bg-honey");
    }
  });

  it("talks the reader through connecting a widget to their hive", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(html).toContain("Connect a widget to your hive");
    expect(html).toContain("const HIVE_URL");
    expect(html).toContain("const WIDGET_TOKEN");
    expect(html).toContain("Settings → Widgets → Export token");
    expect(html).toContain("https://hosted-yourhive.hive.hivecommons.dev");
    expect(html).toContain("read-only");
    expect(html).toContain("can be revoked");
  });

  it("renders install notes for every supported desktop host", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(html).toContain("Install");
    expect(html).toContain("~/Library/Application Support/Übersicht/widgets/");
    expect(html).toContain("Export token");
    expect(html).toContain("kpackagetool6");
    expect(html).toContain("gnome-extensions");
  });

  it("renders a host-neutral badge on every card", async () => {
    const html = await render(await WidgetsGalleryPage());
    const badgeMatches = html.match(
      /inline-block rounded px-1\.5 py-0\.5 text-xs font-medium border border-line text-ink-2[^>]*>3 hosts</g
    );
    expect(badgeMatches).toHaveLength(7);
  });
});

describe("widgets gallery host disclosures", () => {
  it("renders the gallery before three collapsed host sections", async () => {
    const html = await render(await WidgetsGalleryPage());
    const details = [...html.matchAll(/<details\b([^>]*)>/g)];
    expect(details).toHaveLength(3);
    for (const [, attrs] of details) {
      expect(attrs).not.toContain("open");
    }
    // The gallery is the page: its seven cards render before the disclosures.
    expect(html.match(/<article/g)).toHaveLength(7);
    expect(html.indexOf("<article")).toBeGreaterThan(-1);
    expect(html.indexOf("<article")).toBeLessThan(html.indexOf("<details"));
  });

  it("keeps every card download and its Linux section anchor", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(cardDownloadTags(html)).toHaveLength(
      GALLERY_WIDGETS.length * CARD_HOSTS.length
    );
    for (const name of GALLERY_WIDGETS) {
      expect(html).toContain(`id="gnome-${name}"`);
      expect(html).toContain(`id="plasma-${name}"`);
    }
  });

  it("titles each collapsed section and names its host", async () => {
    const html = await render(await WidgetsGalleryPage());
    const summaryMatches = html.matchAll(
      /<summary\b[^>]*>([\s\S]*?)<\/summary>/g
    );
    const summaries = [...summaryMatches].map(match => match[1]);
    expect(summaries).toHaveLength(3);
    expect(summaries[0]).toContain("macOS: Übersicht");
    expect(summaries[1]).toContain("GNOME Shell 45 or later");
    expect(summaries[2]).toContain("KDE Plasma 6");
    for (const summary of summaries) {
      expect(summary).toContain("Install, connect and update steps");
    }
  });

  it("points the host selector at the disclosure sections", async () => {
    const html = await render(await WidgetsGalleryPage());
    for (const id of ["macos", "gnome", "plasma"]) {
      expect(html).toContain(`href="#${id}"`);
      expect(html).toContain(`<details id="${id}"`);
    }
  });
});
