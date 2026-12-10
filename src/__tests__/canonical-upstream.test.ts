import { describe, expect, it } from "vitest";
import {
  CANONICAL_UPSTREAM_RE,
  canonicalUpstreamUrl,
} from "../lib/canonicalUpstream";

describe("canonicalUpstreamUrl", () => {
  it("reads the URL out of the synced-banner marker", () => {
    const content = [
      "> **Synced from spektacular-website.** …",
      "",
      "<!-- canonical-upstream: https://spektacular.dev/tutorials/getting-started/ -->",
      "",
      "# How to use Spektacular",
    ].join("\n");

    expect(canonicalUpstreamUrl(content)).toBe(
      "https://spektacular.dev/tutorials/getting-started/"
    );
  });

  it("tolerates surrounding whitespace inside the comment", () => {
    expect(
      canonicalUpstreamUrl(
        "<!--   canonical-upstream:   https://x.dev/a/   -->"
      )
    ).toBe("https://x.dev/a/");
  });

  it("returns undefined when there is no marker", () => {
    expect(canonicalUpstreamUrl("# Locally authored page\n")).toBeUndefined();
  });

  it("only matches absolute https URLs", () => {
    // A relative or protocol-relative value is a bug in the sync script, not a
    // canonical: better to fall back to the self-canonical than to emit one.
    expect(
      canonicalUpstreamUrl("<!-- canonical-upstream: /docs/spektacular -->")
    ).toBeUndefined();
    expect(
      canonicalUpstreamUrl("<!-- canonical-upstream: //x.dev/a -->")
    ).toBeUndefined();
    expect(
      canonicalUpstreamUrl("<!-- canonical-upstream: http://x.dev/a -->")
    ).toBeUndefined();
  });

  it("does not match a mention of the marker outside a comment", () => {
    expect(
      CANONICAL_UPSTREAM_RE.test("canonical-upstream: https://x.dev/a")
    ).toBe(false);
  });
});
