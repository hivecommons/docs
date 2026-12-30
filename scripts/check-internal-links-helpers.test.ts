import { describe, expect, it } from "vitest";
import {
  ASSET_EXT,
  extractLinkTargets,
  isExternalOrAnchor,
  navAliasEntries,
  navEntryRoute,
  normRoute,
  resolveInternalLink,
  type NavAliasEntry,
} from "./check-internal-links-helpers";
import { getNavStructure, navProjectIds } from "../src/app/docs/nav-structures";
import { buildPageMap } from "../src/app/docs/page-map";

/**
 * Coverage for scripts/check-internal-links-helpers.ts.
 *
 * These helpers decide which markdown link targets are validated against the
 * docs route table and how nav titles map to URL slugs. Any regression here
 * silently makes the checker either permissive (invents nav routes that
 * don't exist) or over-strict (misses real nav routes and reports valid
 * links as broken).
 *
 * The nav-alias entries are derived from the SAME nav structures
 * (src/app/docs/nav-structures.ts) buildPageMap() walks, so the parity test
 * below can compare the checker's route model against the site's directly —
 * previously nothing did (hivecommons/docs#1065).
 */

describe("normRoute", () => {
  it("strips a single trailing slash", () => {
    expect(normRoute("/docs/hive/")).toBe("/docs/hive");
  });

  it("strips multiple trailing slashes", () => {
    expect(normRoute("/docs/hive///")).toBe("/docs/hive");
  });

  it("preserves the root '/' route", () => {
    expect(normRoute("/")).toBe("/");
    expect(normRoute("////")).toBe("/");
  });

  it("leaves a route without a trailing slash unchanged", () => {
    expect(normRoute("/docs/hive/overview")).toBe("/docs/hive/overview");
  });
});

describe("isExternalOrAnchor", () => {
  it("treats the empty string as skippable", () => {
    expect(isExternalOrAnchor("")).toBe(true);
  });

  it("skips URIs with an explicit scheme", () => {
    expect(isExternalOrAnchor("http://example.com")).toBe(true);
    expect(isExternalOrAnchor("https://example.com")).toBe(true);
    expect(isExternalOrAnchor("mailto:x@example.com")).toBe(true);
    expect(isExternalOrAnchor("ftp://example.com/")).toBe(true);
  });

  it("skips scheme-relative URLs", () => {
    expect(isExternalOrAnchor("//cdn.example.com/x.js")).toBe(true);
  });

  it("skips pure in-page fragment identifiers", () => {
    expect(isExternalOrAnchor("#section")).toBe(true);
  });

  it("does NOT skip site-relative or relative doc links", () => {
    expect(isExternalOrAnchor("/docs/hive")).toBe(false);
    expect(isExternalOrAnchor("../getting-started.md")).toBe(false);
    expect(isExternalOrAnchor("overview.md")).toBe(false);
  });
});

describe("ASSET_EXT", () => {
  it("matches common image, video, and font extensions (case-insensitive)", () => {
    for (const ext of [
      "logo.png",
      "logo.JPG",
      "diagram.svg",
      "cover.WebP",
      "spec.pdf",
      "demo.mp4",
      "bundle.js",
      "styles.css",
      "font.woff2",
    ]) {
      expect(ASSET_EXT.test(ext)).toBe(true);
    }
  });

  it("does NOT match .md or .mdx doc routes", () => {
    expect(ASSET_EXT.test("overview.md")).toBe(false);
    expect(ASSET_EXT.test("overview.mdx")).toBe(false);
  });

  it("does NOT match extensionless paths", () => {
    expect(ASSET_EXT.test("/docs/hive/overview")).toBe(false);
  });
});

describe("navAliasEntries", () => {
  it("derives an entry per nav leaf for every project, under its project base", () => {
    const entries = navAliasEntries();
    // The real hive nav aliases readme.md at /docs/hive/overview/introduction.
    expect(
      entries.find(e => e.projectId === "hive" && e.file === "readme.md")
    ).toMatchObject({
      base: "docs/hive",
      sectionSlug: "overview",
      slug: "introduction",
      title: "Introduction",
    });
    // Every project contributes entries, all under docs/<project> or docs.
    expect(new Set(entries.map(e => e.projectId)).size).toBe(
      navProjectIds().length
    );
    for (const e of entries) {
      expect(e.base === "docs" || e.base === `docs/${e.projectId}`).toBe(true);
    }
  });

  it("routes general-section files under bare docs by basename", () => {
    // The shared Community section is appended to every project's nav; its
    // files live in docs/content/community/ and route at /docs/community/….
    const meetings = navAliasEntries().filter(
      e => e.file === "community/meetings.md"
    );
    expect(meetings.length).toBeGreaterThan(0);
    for (const e of meetings) {
      expect(e).toMatchObject({
        base: "docs",
        sectionSlug: "community",
        slug: "meetings",
      });
      expect(navEntryRoute(e)).toBe("/docs/community/meetings");
    }
  });

  it("tracks nested folder ancestry (mirrors buildPageMap)", () => {
    // The hive Reference section nests the ADR index inside the
    // 'Architecture Decision Records' folder.
    expect(
      navAliasEntries().find(
        e => e.projectId === "hive" && e.file === "adr/readme.md"
      )
    ).toMatchObject({
      sectionSlug: "reference/architecture-decision-records",
      slug: "adr-index",
    });
  });

  it("extracts one entry under the entry's own section for a synthetic nav", () => {
    const entries = navAliasEntries(
      {
        custom: [
          {
            title: "Overview",
            items: [{ "Getting Started": "getting-started.md" }],
          },
        ],
      },
      () => "docs/custom"
    );
    expect(entries).toEqual<NavAliasEntry[]>([
      {
        projectId: "custom",
        base: "docs/custom",
        sectionSlug: "overview",
        slug: "getting-started",
        title: "Getting Started",
        file: "getting-started.md",
      },
    ]);
  });

  it("supports .mdx entries and skips external, absolute and non-markdown files", () => {
    const entries = navAliasEntries(
      {
        custom: [
          {
            title: "Guides",
            items: [
              { Tutorial: "tutorial.mdx" },
              { External: "https://example.com/x.md" },
              { Absolute: "/other/place.md" },
              { Image: "diagram.png" },
            ],
          },
        ],
      },
      () => "docs/custom"
    );
    expect(entries.map(e => e.file)).toEqual(["tutorial.mdx"]);
  });

  it("routes a general-section leaf of a synthetic project nav under bare docs", () => {
    const entries = navAliasEntries(
      {
        custom: [
          {
            title: "Community",
            items: [{ "Community meetings": "community/meetings.md" }],
          },
        ],
      },
      () => "docs/custom"
    );
    expect(entries).toEqual<NavAliasEntry[]>([
      {
        projectId: "custom",
        base: "docs",
        sectionSlug: "community",
        slug: "meetings",
        title: "Community meetings",
        file: "community/meetings.md",
      },
    ]);
  });

  it("honors a custom baseFor override", () => {
    const entries = navAliasEntries(
      { custom: [{ title: "Overview", items: [{ A: "a.md" }] }] },
      () => "docs/custom-hive"
    );
    expect(entries.every(e => e.base === "docs/custom-hive")).toBe(true);
  });
});

describe("navEntryRoute", () => {
  const base: NavAliasEntry = {
    projectId: "hive",
    base: "docs/hive",
    sectionSlug: "ops",
    slug: "overview",
    title: "Overview",
    file: "overview.md",
  };

  it("emits the entry under its section", () => {
    expect(navEntryRoute(base)).toBe("/docs/hive/ops/overview");
  });
});

describe("nav-alias routes match buildPageMap()", () => {
  type PageNode = {
    kind?: string;
    route?: string;
    children?: PageNode[];
  };
  type BuildResult = { pageMap: PageNode[]; filePaths: string[] };

  /**
   * The parity the mirrored route model used to lack: for every project,
   * the routes the checker registers from nav entries (filtered to files
   * buildPageMap can serve) are exactly the MdxPage routes the site's page
   * map serves. A change to either side's filtering or route shape fails
   * here instead of silently validating links against a stale model.
   */
  it.each(navProjectIds())("%s", projectId => {
    const { pageMap, filePaths } = buildPageMap(
      projectId
    ) as unknown as BuildResult;
    const served = new Set<string>();
    const collect = (nodes: PageNode[]): void => {
      for (const node of nodes) {
        if (node.kind === "MdxPage" && node.route) served.add(node.route);
        if (node.children) collect(node.children);
      }
    };
    collect(pageMap);

    const entries = navAliasEntries({
      [projectId]: getNavStructure(projectId),
    });
    const registered = new Set(
      entries.filter(e => filePaths.includes(e.file)).map(navEntryRoute)
    );

    expect(registered).toEqual(served);
  });
});

describe("resolveInternalLink", () => {
  it("returns null for external, anchor, or empty links", () => {
    expect(resolveInternalLink("", "/docs/hive/overview")).toBeNull();
    expect(
      resolveInternalLink("https://example.com", "/docs/hive/overview")
    ).toBeNull();
    expect(resolveInternalLink("#section", "/docs/hive/overview")).toBeNull();
  });

  it("returns null for asset extensions", () => {
    expect(
      resolveInternalLink("./diagram.png", "/docs/hive/overview")
    ).toBeNull();
    expect(
      resolveInternalLink("/img/logo.svg", "/docs/hive/overview")
    ).toBeNull();
  });

  it("returns null when only a query or fragment remains after stripping", () => {
    // "?x=1" -> pathPart becomes "" -> return null
    expect(resolveInternalLink("?x=1", "/docs/hive/overview")).toBeNull();
  });

  it("resolves relative links against baseRoute's directory", () => {
    expect(
      resolveInternalLink("getting-started.md", "/docs/hive/overview")
    ).toBe("/docs/hive/getting-started");
  });

  it("resolves parent-relative links", () => {
    expect(
      resolveInternalLink("../console/overview.md", "/docs/hive/overview")
    ).toBe("/docs/console/overview");
  });

  it("keeps absolute-path links intact (no join)", () => {
    expect(
      resolveInternalLink("/docs/hive/other.md", "/docs/console/overview")
    ).toBe("/docs/hive/other");
  });

  it("strips a ?query suffix before resolving", () => {
    expect(
      resolveInternalLink("target.md?foo=bar", "/docs/hive/overview")
    ).toBe("/docs/hive/target");
  });

  it("strips a #fragment suffix before resolving", () => {
    expect(resolveInternalLink("target.md#anchor", "/docs/hive/overview")).toBe(
      "/docs/hive/target"
    );
  });

  it("strips a .mdx extension too", () => {
    expect(
      resolveInternalLink("tutorial.mdx", "/docs/hive/guides/overview")
    ).toBe("/docs/hive/guides/tutorial");
  });

  it("leaves extensionless internal links alone (no double-strip)", () => {
    expect(resolveInternalLink("./target", "/docs/hive/overview")).toBe(
      "/docs/hive/target"
    );
  });
});

describe("extractLinkTargets", () => {
  it("collects inline and reference targets outside fences only", () => {
    const md = [
      "[a](/docs/a)",
      "```md",
      "[b](/docs/nope)",
      "[r]: /docs/nope2",
      "```",
      "[r]: /docs/c",
      "",
    ].join("\n");
    expect(extractLinkTargets(md)).toEqual(["/docs/a", "/docs/c"]);
  });

  it("collects inline and reference targets outside inline code spans", () => {
    const md =
      "Use `[b](/docs/nope)` or `[r]: /docs/nope2`, then [a](/docs/a).\n";
    expect(extractLinkTargets(md)).toEqual(["/docs/a"]);
  });

  it("does not read documented markup like `](` in code spans as a link", () => {
    // Real v6 shape of the hive operator-reference row for
    // `project.description`: the forbidden-markup list names `](` inside code
    // spans, which must not resolve to a link target (a bare backtick).
    const md =
      "| `project.description` | empty. | No markup (`<`, `>`, backticks, `](`) or links (`://`, `www.`); refused. |\n";
    expect(extractLinkTargets(md)).toEqual([]);
  });

  it("still collects a real link that follows documented markup in the same paragraph", () => {
    const md =
      "No markup (`<`, `>`, backticks, `](`) allowed; see [env-vars](/docs/hive/env-vars).\n";
    expect(extractLinkTargets(md)).toEqual(["/docs/hive/env-vars"]);
  });
});
