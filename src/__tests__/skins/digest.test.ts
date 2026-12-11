import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import { canonicalSkinJson, computeSkinDigest } from "@/lib/skins/digest";

describe("canonicalSkinJson", () => {
  it("sorts keys at every level and drops whitespace", () => {
    expect(canonicalSkinJson({ b: 2, a: 1 })).toBe('{"a":1,"b":2}');
    expect(canonicalSkinJson({ z: { y: 2, x: 1 } })).toBe(
      '{"z":{"x":1,"y":2}}'
    );
  });

  it("drops null members so unset and absent fields hash the same", () => {
    expect(canonicalSkinJson({ a: null, b: 1 })).toBe('{"b":1}');
    expect(canonicalSkinJson({ list: [null, 1] })).toBe('{"list":[null,1]}');
  });

  it("leaves the digest field out, like hive's Canonical()", () => {
    expect(canonicalSkinJson({ digest: "sha256:abc", a: 1 })).toBe('{"a":1}');
  });

  it("keeps arrays in order", () => {
    expect(canonicalSkinJson({ tags: ["b", "a"] })).toBe('{"tags":["b","a"]}');
  });
});

describe("computeSkinDigest", () => {
  it("returns sha256 over the canonical bytes", async () => {
    const doc = { b: 2, a: 1, digest: "stale", n: null };
    const expected = createHash("sha256").update('{"a":1,"b":2}').digest("hex");
    await expect(computeSkinDigest(doc)).resolves.toBe(`sha256:${expected}`);
  });

  it("produces the documented sha256:<64 hex> shape", async () => {
    const digest = await computeSkinDigest({ any: "thing" });
    expect(digest).toMatch(/^sha256:[0-9a-f]{64}$/);
  });
});
