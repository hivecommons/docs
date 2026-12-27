/**
 * Render check for the synced Buzzsaw and Quorum pages.
 *
 * These pages are written for GitHub, so upstream can add Markdown the site's
 * MDX compiler rejects (a stray brace or `<`), and the page then silently
 * degrades to the `<pre>` plain-text fallback in
 * src/app/docs/[...slug]/page.tsx. This test renders every nav route of both
 * projects end-to-end and fails on that fallback.
 *
 * The mocks mirror src/__tests__/docs-page-render.test.ts; see there for why.
 */
import { describe, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("nextra/evaluate", async () => {
  const runtime = await import("react/jsx-runtime");
  return {
    evaluate(
      rawJs: string,
      components = {},
      scope: Record<string, unknown> = {}
    ) {
      const keys = Object.keys(scope);
      const values = Object.values(scope);
      const hydrateFn = Reflect.construct(Function, ["$", ...keys, rawJs]);
      return hydrateFn(
        { ...runtime, useMDXComponents: () => components },
        ...values
      );
    },
  };
});

vi.mock("next/navigation", async importOriginal => {
  const actual = await importOriginal<typeof import("next/navigation")>();
  return {
    ...actual,
    usePathname: () => "/docs/buzzsaw/overview/introduction",
  };
});

vi.mock("next/link", async () => {
  const { createElement: h } = await import("react");
  return {
    default: ({
      href,
      children,
      ...rest
    }: { href?: unknown; children?: ReactNode } & Record<string, unknown>) =>
      h(
        "a",
        { ...rest, href: typeof href === "string" ? href : undefined },
        children
      ),
  };
});

import { DocsProvider } from "../components/docs/DocsProvider";
import DocPage from "../app/docs/[...slug]/page";
import { buildPageMap } from "../app/docs/page-map";
import { PROJECTS as SYNCED } from "../../scripts/sync-sibling-docs";

async function renderDocsRoute(slug: string[]): Promise<string> {
  const page = await DocPage({ params: Promise.resolve({ slug }) });
  return renderToStaticMarkup(createElement(DocsProvider, null, page));
}

const RENDER_TIMEOUT_MS = 60_000;

/** Nav routes (section/title slugs) of a project, with the file each serves. */
function navRoutes(project: "buzzsaw" | "quorum"): Array<[string, string]> {
  const { routeMap } = buildPageMap(project);
  const files = SYNCED.find(p => p.project === project)!.files;
  return Object.entries(routeMap).filter(
    ([route, file]) => route.includes("/") && files.some(f => f.target === file)
  );
}

describe.each(["buzzsaw", "quorum"] as const)("%s synced pages", project => {
  const routes = navRoutes(project);

  it("gives every synced page a nav route", () => {
    const synced = SYNCED.find(p => p.project === project)!.files;
    expect(routes.map(([, file]) => file).sort()).toEqual(
      synced.map(f => f.target).sort()
    );
  });

  it.each(routes)(
    `/docs/${project}/%s compiles and renders its heading`,
    async route => {
      const html = await renderDocsRoute([project, ...route.split("/")]);
      expect(html).toMatch(/<article[^>]+class="[^"]*\bprose\b[^"]*"/);
      // The plain-text fallback wraps the whole source in a single <pre>
      // that starts with the synced-from blockquote marker.
      expect(html).not.toMatch(/<pre>&gt; \*\*Synced from/);
      expect(html).toMatch(/<h1[^>]*>/);
      expect(html).toMatch(/<h2[^>]*>/);
      expect(html).toContain(`https://github.com/hivecommons/${project}/blob/`);
    },
    RENDER_TIMEOUT_MS
  );
});
