/**
 * A page whose MDX does not compile still answers 200 with its raw source, so
 * the log line is the only signal that it is broken.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const { compileMdx } = vi.hoisted(() => ({
  compileMdx: vi.fn(async () => {
    throw new Error("Unexpected closing tag (test stub)");
  }),
}));
vi.mock("nextra/compile", () => ({ compileMdx }));

import DocPage from "../app/docs/[...slug]/page";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("DocPage MDX compile failure", () => {
  it("logs the content file and the compiler message, then still renders", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const page = await DocPage({
      params: Promise.resolve({ slug: ["hive", "governor"] }),
    });

    expect(page).toBeTruthy();
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(errorSpy.mock.calls[0][0]))).toMatchObject({
      level: "error",
      message: "docs page MDX compilation failed",
      route: "docs",
      file: "hive/governor.md",
      error: "Unexpected closing tag (test stub)",
    });
  });

  it("names a general-section file and a non-Error failure", async () => {
    compileMdx.mockRejectedValueOnce("plain failure (test stub)");
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await DocPage({
      params: Promise.resolve({ slug: ["community", "join-hive-commons"] }),
    });

    expect(JSON.parse(String(errorSpy.mock.calls[0][0]))).toMatchObject({
      file: "community/join-hive-commons.md",
      error: "plain failure (test stub)",
    });
  });
});
