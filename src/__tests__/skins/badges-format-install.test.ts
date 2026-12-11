import { describe, expect, it } from "vitest";

import { creatorBadges } from "@/lib/skins/badges";
import { formatCount, formatDate, formatRating } from "@/lib/skins/format";
import {
  hubOrigin,
  marketplaceApiBase,
  skinBundleUrl,
  skinPreviewUrl,
  skinReviewsUrl,
} from "@/lib/skins/hub";
import {
  installUrl,
  isDigestFormat,
  parseSkinId,
  shortDigest,
} from "@/lib/skins/install";
import { starterSkin } from "@/lib/skins/starter";
import { HIVE_SKIN_PINNED_REF } from "@/lib/skins/source-ref";
import { validateSkin } from "@/lib/skins/validate";
import { profile } from "./fixtures";

describe("creatorBadges", () => {
  it("awards every badge the fixture qualifies for", () => {
    const ids = creatorBadges(profile).map(badge => badge.id);
    expect(ids).toEqual([
      "first-skin",
      "prolific",
      "installed-100",
      "installed-1000",
      "active-fleet",
      "well-loved",
      "remixed",
      "featured-author",
    ]);
  });

  it("awards nothing to a brand-new creator", () => {
    expect(
      creatorBadges({
        login: "new",
        skins: [],
        totals: {
          skins: 0,
          installs: 0,
          active: 0,
          downloads: 0,
          votes: 0,
          rating: 0,
          rating_count: 0,
          remixes: 0,
          featured: 0,
        },
      })
    ).toEqual([]);
  });

  it("awards skin of the week only while held", () => {
    expect(creatorBadges(profile).map(b => b.id)).not.toContain(
      "skin-of-the-week"
    );
    expect(
      creatorBadges({ ...profile, skin_of_the_week: "clubanderson/x" }).map(
        b => b.id
      )
    ).toContain("skin-of-the-week");
  });
});

describe("formatters", () => {
  it("formats counts with k and M suffixes", () => {
    expect(formatCount(0)).toBe("0");
    expect(formatCount(999)).toBe("999");
    expect(formatCount(1200)).toBe("1.2k");
    expect(formatCount(1000)).toBe("1k");
    expect(formatCount(3400000)).toBe("3.4M");
  });

  it("formats ratings to one decimal", () => {
    expect(formatRating(4.623)).toBe("4.6");
  });

  it("formats dates as stable ISO days", () => {
    expect(formatDate("2026-12-01T10:00:00Z")).toBe("2026-12-01");
  });
});

describe("hub URL builders", () => {
  it("builds the preview, bundle and review URLs", () => {
    expect(hubOrigin()).toBe("https://hive.hivecommons.dev");
    expect(marketplaceApiBase()).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins"
    );
    expect(skinPreviewUrl("a/b", "1.0.0", "hub", "tv", "light")).toBe(
      "https://hive.hivecommons.dev/skins/preview/a/b/1.0.0?surface=hub&ff=tv&mode=light"
    );
    expect(skinPreviewUrl("a/b", "1.0.0")).toBe(
      "https://hive.hivecommons.dev/skins/preview/a/b/1.0.0?surface=spoke&ff=desktop&mode=dark"
    );
    expect(skinBundleUrl("a/b", "1.0.0")).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins/a/b/1.0.0/bundle"
    );
    expect(skinReviewsUrl("a/b")).toBe(
      "https://hive.hivecommons.dev/api/marketplace/skins/a/b/reviews"
    );
  });
});

describe("install helpers", () => {
  it("parses skin ids", () => {
    expect(parseSkinId("clubanderson/honey-amp")).toEqual({
      owner: "clubanderson",
      slug: "honey-amp",
    });
    expect(parseSkinId("nope")).toBeNull();
    expect(parseSkinId("hive/bad!slug")).toBeNull();
  });

  it("builds the spoke install URL and strips trailing slashes", () => {
    expect(installUrl("https://hive.example.com/", "a/b", "1.0.0")).toBe(
      "https://hive.example.com/settings/skins/install?skin=a%2Fb%401.0.0"
    );
  });

  it("checks and shortens digests", () => {
    const digest = `sha256:${"ab".repeat(32)}`;
    expect(isDigestFormat(digest)).toBe(true);
    expect(isDigestFormat("sha256:abc")).toBe(false);
    // "sha256:" is 7 characters; slice(0, 19) keeps 12 hex characters.
    expect(shortDigest(digest)).toBe(`sha256:${"ab".repeat(6)}…`);
  });
});

describe("starter skin", () => {
  it("is valid for the login it is generated for", () => {
    const doc = starterSkin("greg");
    expect(validateSkin(doc)).toEqual([]);
    expect((doc.metadata as { id: string }).id).toBe("greg/my-first-skin");
  });
});

describe("source ref pin", () => {
  it("pinned to a v6 tag", () => {
    expect(HIVE_SKIN_PINNED_REF).toMatch(/^v6\./);
  });
});
