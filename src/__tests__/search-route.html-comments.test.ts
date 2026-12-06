import { describe, it, expect, vi, beforeEach } from "vitest";

/** HTML comments, script/style bodies and prose braces in the search index.
 * Deliberately does not mock @/lib/transformMdx. */

const { mockRouteMap, mockFiles } = vi.hoisted(() => {
  const mockRouteMap: Record<string, string> = {
    "architecture/overview": "architecture.md",
  };
  const mockFiles: Record<string, string> = {
    "hive/architecture.md":
      "# Architecture Overview\n\n<!-- BEGIN GENERATED -->\n\n<script>var hiddenScript = 1;</script>\n<style>.hiddenStyle { color: red; }</style>\n\nUse {name} when a < 5.",
  };
  return { mockRouteMap, mockFiles };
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
  buildPageMap: () => ({ routeMap: mockRouteMap }),
  docsContentPath: "/fake/docs/content",
  basePath: "docs",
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

let GET: (request: any) => Promise<any>;

beforeEach(async () => {
  vi.resetModules();
  const mod = await import("../app/api/search/route");
  GET = mod.GET;
});

describe("GET /api/search: indexed text", () => {
  it("keeps prose braces literal", async () => {
    const res = await GET(new MockNextRequest("architecture"));
    expect(res.body.results[0].content).toContain("Use {name} when a < 5.");
  });

  it.each(["begin%20generated", "hiddenscript", "hiddenstyle"])(
    "does not match %s",
    async query => {
      const res = await GET(new MockNextRequest(query));
      expect(res.body.results).toHaveLength(0);
    }
  );
});
