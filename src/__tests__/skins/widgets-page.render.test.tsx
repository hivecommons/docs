// Render smoke tests for the /skins/widgets page
// (hivecommons/docs#841 follow-up): page renders widget cards with previews,
// GitHub source links and download links.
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

import { HIVE_WIDGET_PINNED_REF } from "@/lib/skins/source-ref";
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
    expect(html).toContain("Source on GitHub");
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("renders a download link to the site-hosted widget file", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(html).toContain('href="/widgets/download/hive-status.widget.jsx"');
    expect(html).toContain("Download .widget.jsx");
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

  it("renders install notes with Übersicht path and token instructions", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(html).toContain("Install:");
    expect(html).toContain("~/Library/Application Support/Übersicht/widgets/");
    expect(html).toContain("Export token");
  });

  it("renders the Übersicht badge on the card", async () => {
    const html = await render(await WidgetsGalleryPage());
    const badgeMatches = html.match(
      /inline-block rounded px-1\.5 py-0\.5 text-xs font-medium border border-line text-ink-2[^>]*>Übersicht</g
    );
    expect(badgeMatches).toHaveLength(7);
  });
});
