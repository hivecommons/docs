// Render smoke tests for the /skins/widgets page
// (hivecommons/docs#841 follow-up, hivecommons/docs#876): the page names all
// three desktop hosts, gives each host its install and update steps, renders
// the widget cards with host-neutral previews, and keeps the macOS download
// and GitHub source links.
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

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

async function render(element: ReactNode): Promise<string> {
  return renderToStaticMarkup(element);
}

describe("widgets gallery assets", () => {
  it("ships a preview file for every widget card", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const { fileURLToPath } = await import("node:url");
    const root = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "..",
      "..",
      ".."
    );
    for (const name of [
      "hive-status",
      "activity",
      "cost",
      "governor",
      "contributors",
      "customers",
      "activity-detail",
    ]) {
      const preview = path.join(
        root,
        "public",
        "skins",
        "widgets",
        `${name}.svg`
      );
      expect(fs.existsSync(preview)).toBe(true);
      const source = path.join(
        root,
        "public",
        "widgets",
        "download",
        `${name}.widget.jsx`
      );
      expect(fs.existsSync(source)).toBe(true);
    }
  });

  it("does not link a download for the Linux-only install flow", async () => {
    // Linux widgets install from the hive's dashboard export; a synced
    // /widgets/download file for GNOME or KDE would 404, so the only
    // download links are the seven macOS .widget.jsx files.
    const html = await render(await WidgetsGalleryPage());
    expect(html.match(/href="\/widgets\/download\//g)).toHaveLength(7);
    expect(html).not.toContain("gnome.zip");
    expect(html).not.toContain("plasma.plasmoid");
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
