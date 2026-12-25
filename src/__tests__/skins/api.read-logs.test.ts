import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { logger } from "@/lib/logger";
import { getSkinDetail, getSkinReviews, listSkins } from "@/lib/skins/api";

const originalFetch = globalThis.fetch;
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  globalThis.fetch = fetchMock as unknown as typeof globalThis.fetch;
  vi.spyOn(logger, "error").mockImplementation(() => {});
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe("failed hub reads", () => {
  it("logs the read name and status, without the owner or slug", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 503 });
    await getSkinDetail("someone", "some-skin");
    expect(logger.error).toHaveBeenCalledWith("skins hub read failed", {
      route: "skins:detail",
      status: 503,
    });
  });

  it("logs only the error class for a body that is not JSON", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => JSON.parse("<html>secret"),
    });
    await listSkins({});
    expect(logger.error).toHaveBeenCalledWith("skins hub read failed", {
      route: "skins:listing",
      error: "SyntaxError",
    });
  });

  it("stays quiet for a skin that does not exist", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 });
    await getSkinDetail("someone", "missing");
    await getSkinReviews("someone", "missing");
    expect(logger.error).not.toHaveBeenCalled();
  });

  it("logs a 404 from the listing", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 });
    await listSkins({});
    expect(logger.error).toHaveBeenCalledTimes(1);
  });
});
