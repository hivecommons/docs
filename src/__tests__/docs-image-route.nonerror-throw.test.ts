import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Branch coverage for /api/docs-image/[...path]/route.ts line 81 — the
 * catch block's error-description ternary when the thrown value is not an
 * Error instance. The handler must still answer a generic 500.
 */

describe("/api/docs-image/[...path] — a non-Error throw yields 500", () => {
  beforeEach(() => vi.resetModules());

  it("returns 500 when readFileSync throws a plain string", async () => {
    vi.doMock("fs", () => ({
      default: {
        existsSync: () => true,
        readFileSync: () => {
          // eslint-disable-next-line no-throw-literal
          throw "disk on fire";
        },
      },
    }));
    vi.doMock("next/server", () => {
      class NextResponse {
        body: unknown;
        status: number;
        headers: Map<string, string>;
        constructor(
          body: unknown,
          init?: { status?: number; headers?: Record<string, string> }
        ) {
          this.body = body;
          this.status = init?.status ?? 200;
          this.headers = new Map(Object.entries(init?.headers ?? {}));
        }
      }
      return { NextRequest: class {}, NextResponse };
    });

    const { GET } = await import("../app/api/docs-image/[...path]/route");
    const params = Promise.resolve({ path: ["ok.png"] });
    const res = (await GET({} as never, { params })) as unknown as {
      body: unknown;
      status: number;
    };

    expect(res.status).toBe(500);
    expect(String(res.body)).toBe("Internal Server Error");
  });
});
