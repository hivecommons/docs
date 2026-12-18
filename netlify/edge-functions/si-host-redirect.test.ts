import { describe, expect, it } from "vitest";
import { siRedirectUrl, siRedirectTarget } from "../netlify/edge-functions/si-host-redirect";

describe("siRedirectTarget", () => {
  it("ignores hosts the function does not own", () => {
    expect(siRedirectTarget("hivecommons.dev", "/")).toBeNull();
    expect(siRedirectTarget("docs.hivecommons.dev", "/docs")).toBeNull();
    expect(siRedirectTarget("docs.hivecommons.si", "/docs")).toBeNull();
    expect(siRedirectTarget("evil-hivecommons.si.example.com", "/")).toBeNull();
  });

  it("sends the apex and website paths to hivecommons.dev", () => {
    expect(siRedirectUrl("hivecommons.si", "/")?.toString()).toBe("https://hivecommons.dev/");
    expect(siRedirectUrl("hivecommons.si", "/credits")?.toString()).toBe(
      "https://hivecommons.dev/credits",
    );
  });

  it("treats www.hivecommons.si the same as the apex", () => {
    expect(siRedirectUrl("www.hivecommons.si", "/")?.toString()).toBe("https://hivecommons.dev/");
    expect(siRedirectUrl("www.hivecommons.si", "/docs/community/x")?.toString()).toBe(
      "https://docs.hivecommons.dev/docs/community/x",
    );
  });

  it("sends the docs subtree to the docs host and keeps the /docs prefix", () => {
    expect(siRedirectUrl("hivecommons.si", "/docs")?.toString()).toBe(
      "https://docs.hivecommons.dev/docs",
    );
    expect(siRedirectUrl("hivecommons.si", "/docs/community/what-is-hive-commons")?.toString()).toBe(
      "https://docs.hivecommons.dev/docs/community/what-is-hive-commons",
    );
  });

  it("does not mistake lookalike paths for the docs subtree", () => {
    expect(siRedirectUrl("hivecommons.si", "/docsmith")?.toString()).toBe(
      "https://hivecommons.dev/docsmith",
    );
  });

  it("preserves the query string", () => {
    expect(siRedirectUrl("hivecommons.si", "/credits", "?ref=x")?.toString()).toBe(
      "https://hivecommons.dev/credits?ref=x",
    );
  });
});
