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

import WidgetsGalleryPage from "@/app/[locale]/skins/widgets/page";

async function render(element: ReactNode): Promise<string> {
  return renderToStaticMarkup(element);
}

describe("widgets gallery page", () => {
  it("renders all five widget cards with names, descriptions and previews", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(html).toContain("Desktop widgets");
    expect(html).toContain("Five Übersicht widgets for macOS");
    expect(html).toContain("widget token");
    expect(html).toContain("Settings → Widgets → Export token");

    // All five widgets
    expect(html).toContain("Activity");
    expect(html).toContain("compact feed of recent runs");
    expect(html).toContain("Cost");
    expect(html).toContain("Current and projected cloud spend");
    expect(html).toContain("Governor");
    expect(html).toContain("Policy compliance at a glance");
    expect(html).toContain("Contributors");
    expect(html).toContain("Top committers and reviewers");
    expect(html).toContain("Customers");
    expect(html).toContain("Aggregate customer health");
  });

  it("renders preview images with correct src and alt text", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(html).toContain('src="/skins/widgets/activity.svg"');
    expect(html).toContain(
      'alt="Preview of the Activity widget showing fictional placeholder data"'
    );
    expect(html).toContain('src="/skins/widgets/cost.svg"');
    expect(html).toContain(
      'alt="Preview of the Cost widget showing fictional placeholder data"'
    );
    expect(html).toContain('src="/skins/widgets/governor.svg"');
    expect(html).toContain(
      'alt="Preview of the Governor widget showing fictional placeholder data"'
    );
    expect(html).toContain('src="/skins/widgets/contributors.svg"');
    expect(html).toContain(
      'alt="Preview of the Contributors widget showing fictional placeholder data"'
    );
    expect(html).toContain('src="/skins/widgets/customers.svg"');
    expect(html).toContain(
      'alt="Preview of the Customers widget showing fictional placeholder data"'
    );
  });

  it("renders GitHub source links pointing at the pinned v6 ref", async () => {
    const html = await render(await WidgetsGalleryPage());
    const base =
      "https://github.com/hivecommons/hive/tree/v6/dashboard/ubersicht";
    expect(html).toContain(`href="${base}/activity.widget.jsx"`);
    expect(html).toContain(`href="${base}/cost.widget.jsx"`);
    expect(html).toContain(`href="${base}/governor.widget.jsx"`);
    expect(html).toContain(`href="${base}/contributors.widget.jsx"`);
    expect(html).toContain(`href="${base}/customers.widget.jsx"`);
    expect(html).toContain("Source on GitHub");
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("renders download links pointing at the site-hosted widget files", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(html).toContain('href="/widgets/download/activity.widget.jsx"');
    expect(html).toContain('href="/widgets/download/cost.widget.jsx"');
    expect(html).toContain('href="/widgets/download/governor.widget.jsx"');
    expect(html).toContain('href="/widgets/download/contributors.widget.jsx"');
    expect(html).toContain('href="/widgets/download/customers.widget.jsx"');
    expect(html).toContain("Download .widget.jsx");
  });

  it("renders install notes with Übersicht path and token instructions", async () => {
    const html = await render(await WidgetsGalleryPage());
    expect(html).toContain("Install:");
    expect(html).toContain("~/Library/Application Support/Übersicht/widgets/");
    expect(html).toContain("Export token");
    expect(html).toContain("Settings → Widgets → Export token");
  });

  it("renders the Übersicht badge on each card", async () => {
    const html = await render(await WidgetsGalleryPage());
    // Badge has specific class structure; appears 5 times (once per widget)
    const badgeMatches = html.match(
      /inline-block rounded px-1\.5 py-0\.5 text-xs font-medium border border-line text-ink-2[^>]*>Übersicht</g
    );
    expect(badgeMatches).toHaveLength(5);
  });
});
