import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * /api/search builds its index once per process and skips nav pages whose
 * source file cannot be read. Those pages stay missing from search while the
 * route keeps answering 200, so the build logs one bounded error line with
 * how many distinct files were skipped and which pages they were (up to 10
 * `project/path` values). Shared general-section pages that a sibling
 * project lists, but that are indexed under hive from the shared root, are
 * not missing and must not be counted.
 */

const { mockFiles, mockRouteMaps, errorCalls } = vi.hoisted(() => {
  const mockFiles: Record<string, string> = {
    "pluk/roadmap.md": "# Pluk Roadmap\n\nWhat comes next for pluk.",
    "community/what-is-hive-commons.md": "# What is Hive Commons?\n\nUmbrella.",
  };
  const shared = {
    "community/what-is-hive-commons": "community/what-is-hive-commons.md",
  };
  const mockRouteMaps: Record<string, Record<string, string>> = {};
  mockRouteMaps.hive = { ...shared };
  mockRouteMaps.pluk = { roadmap: "roadmap.md", ...shared };
  const errorCalls: Array<[string, Record<string, unknown>]> = [];
  return { mockFiles, mockRouteMaps, errorCalls };
});

vi.mock("fs", () => ({
  default: {
    existsSync: (filePath: string) => {
      const rel = filePath.replace(/.*\/docs\/content\//, "");
      return rel in mockFiles;
    },
    readFileSync: (filePath: string) => {
      const rel = filePath.replace(/.*\/docs\/content\//, "");
      return mockFiles[rel] || "";
    },
  },
}));

vi.mock("../app/docs/page-map", () => ({
  buildPageMap: (projectId: string = "hive") => ({
    routeMap: mockRouteMaps[projectId] ?? mockRouteMaps.hive,
  }),
  docsContentPath: "/fake/docs/content",
  basePath: "docs",
}));

vi.mock("@/lib/transformMdx", () => ({
  convertHtmlScriptsToJsxComments: (content: string) => content,
}));

vi.mock("@/lib/logger", () => ({
  logger: {
    info: vi.fn(),
    error: (message: string, fields: Record<string, unknown>) => {
      errorCalls.push([message, fields]);
    },
  },
}));

vi.mock("path", async () => {
  const actual = await vi.importActual<typeof import("path")>("path");
  return {
    ...actual,
    default: {
      ...actual,
      join: (...parts: string[]) => parts.join("/").replace(/\/+/g, "/"),
    },
  };
});

class MockNextRequest {
  nextUrl: { searchParams: URLSearchParams };
  constructor(query: string) {
    this.nextUrl = {
      searchParams: new URLSearchParams(query ? `q=${query}` : ""),
    };
  }
}

vi.mock("next/server", () => ({
  NextRequest: MockNextRequest,
  NextResponse: {
    json: (body: unknown, init?: { status?: number }) => ({
      body,
      status: init?.status || 200,
    }),
  },
}));

const SKIPPED = "search index skipped unreadable pages";

let GET: (request: any) => Promise<any>;

beforeEach(async () => {
  errorCalls.length = 0;
  mockRouteMaps.pluk = {
    roadmap: "roadmap.md",
    "community/what-is-hive-commons": "community/what-is-hive-commons.md",
  };
  vi.resetModules();
  const mod = await import("../app/api/search/route");
  GET = mod.GET;
});

describe("GET /api/search: unreadable nav pages", () => {
  it("logs nothing when every nav page is readable, counting shared pages a sibling lists as present", async () => {
    const res = await GET(new MockNextRequest("roadmap"));
    expect(res.status).toBe(200);
    expect(errorCalls.filter(([m]) => m === SKIPPED)).toEqual([]);
  });

  it("logs one bounded line with the count and the distinct unreadable files, once per index build", async () => {
    mockRouteMaps.pluk = {
      roadmap: "roadmap.md",
      gone: "gone.md",
      "gone-alias": "gone.md",
      "also-gone": "also-gone.md",
      "community/what-is-hive-commons": "community/what-is-hive-commons.md",
    };

    const first = await GET(new MockNextRequest("roadmap"));
    await GET(new MockNextRequest("umbrella"));

    expect(first.status).toBe(200);
    expect(first.body.results).toHaveLength(1);
    const skipped = errorCalls.filter(([m]) => m === SKIPPED);
    expect(skipped).toEqual([
      [
        SKIPPED,
        {
          route: "search",
          count: 2,
          files: ["pluk/also-gone.md", "pluk/gone.md"],
        },
      ],
    ]);
  });

  it("caps the files list at 10 sorted paths while count keeps the full total", async () => {
    const routes: Record<string, string> = {
      roadmap: "roadmap.md",
      "community/what-is-hive-commons": "community/what-is-hive-commons.md",
    };
    for (let i = 1; i <= 12; i++) routes[`gone-${i}`] = `gone-${i}.md`;
    mockRouteMaps.pluk = routes;

    const res = await GET(new MockNextRequest("roadmap"));

    expect(res.status).toBe(200);
    const skipped = errorCalls.filter(([m]) => m === SKIPPED);
    expect(skipped).toHaveLength(1);
    const fields = skipped[0][1];
    expect(fields.count).toBe(12);
    expect(fields.files).toHaveLength(10);
    expect(fields.files).toEqual(
      [...Array(12)]
        .map((_, i) => `pluk/gone-${i + 1}.md`)
        .sort()
        .slice(0, 10)
    );
  });
});
