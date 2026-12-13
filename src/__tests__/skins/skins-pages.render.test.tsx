// Render smoke tests for the /skins storefront pages
// (hivecommons/docs#836-#840): every page renders real markup from fixture
// hub data, and renders the "live stats unavailable" notice instead of a 500
// when the hub cannot be read. The hub API client is mocked; everything
// below it (components, formatters, validation) is real.
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HIVE_SKIN_PINNED_REF } from "@/lib/skins/source-ref";

const api = vi.hoisted(() => ({
  listSkins: vi.fn(),
  getSkinDetail: vi.fn(),
  getSkinReviews: vi.fn(),
  getCreatorProfile: vi.fn(),
  getLeaderboard: vi.fn(),
}));

vi.mock("@/lib/skins/api", () => api);
vi.mock("next/link", async () => {
  const { createElement: h } = await import("react");
  return {
    default: ({
      href,
      children,
      ...rest
    }: { href?: unknown; children?: ReactNode } & Record<string, unknown>) =>
      h(
        "a",
        { ...rest, href: typeof href === "string" ? href : undefined },
        children
      ),
  };
});
// Client components in the tree use the locale-aware router; render tests
// never navigate, but the hook must not throw outside a Next.js app.
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("notFound");
  }),
  useSearchParams: vi.fn(() => new URLSearchParams()),
}));
vi.mock("next/og", () => ({
  ImageResponse: class {
    element: unknown;
    options: unknown;
    constructor(element: unknown, options: unknown) {
      this.element = element;
      this.options = options;
    }
  },
}));

import GalleryPage from "@/app/[locale]/skins/page";
import SkinsLayout from "@/app/[locale]/skins/layout";
import SkinDetailPage, {
  generateMetadata as detailMetadata,
} from "@/app/[locale]/skins/[owner]/[slug]/page";
import SkinVersionPage, {
  generateMetadata as versionMetadata,
} from "@/app/[locale]/skins/[owner]/[slug]/v/[version]/page";
import OpengraphImage, {
  alt as ogAlt,
  size as ogSize,
  contentType as ogContentType,
} from "@/app/[locale]/skins/[owner]/[slug]/opengraph-image";
import StudioPage from "@/app/[locale]/skins/studio/page";
import SubmitPage from "@/app/[locale]/skins/submit/page";
import CreatorProfilePage, {
  generateMetadata as creatorMetadata,
} from "@/app/[locale]/skins/u/[login]/page";
import LeaderboardPage from "@/app/[locale]/skins/leaderboard/page";
import SkinSchemaPage from "@/app/[locale]/skins/schema/page";
import { schemaRows } from "@/components/skins/SkinSchemaReference";
import { RatingStars } from "@/components/skins/RatingStars";
import { SkinCard } from "@/components/skins/SkinCard";
import { VersionTable } from "@/components/skins/VersionTable";
import type { ReleaseChannel } from "@/lib/skins/types";
import {
  detail,
  emptyProfile,
  leaderboard,
  profile,
  reviews,
  summary,
} from "./fixtures";

const UNAVAILABLE = { ok: false, reason: "unavailable" } as const;

async function render(element: ReactNode): Promise<string> {
  return renderToStaticMarkup(createElement(SkinsLayout, null, await element));
}

beforeEach(() => {
  api.listSkins.mockReset();
  api.getSkinDetail.mockReset();
  api.getSkinReviews.mockReset();
  api.getCreatorProfile.mockReset();
  api.getLeaderboard.mockReset();
});

describe("skins layout", () => {
  it("renders the marketplace chrome and nav", () => {
    const html = renderToStaticMarkup(
      createElement(SkinsLayout, null, createElement("p", null, "content"))
    );
    expect(html).toContain("Hive Skins");
    expect(html).toContain('href="/skins"');
    expect(html).toContain('href="/skins/widgets"');
    expect(html).toContain('href="/skins/studio"');
    expect(html).toContain('href="/skins/leaderboard"');
    expect(html).toContain("hive.hivecommons.dev");
    expect(html).toContain('href="/docs/hive/skins/design-record"');
    expect(html).toContain("content");
  });
});

describe("gallery page", () => {
  it("lists the built-in skins from the synced manifest", async () => {
    api.listSkins.mockResolvedValue({
      ok: true,
      data: { items: [], total: 0, page: 0 },
    });
    const html = await render(
      await GalleryPage({ searchParams: Promise.resolve({}) })
    );
    const manifest = await import("@/lib/skins/builtin.generated.json");
    expect(html).toContain("Built-in skins");
    expect(html).toContain("included in every hive");
    // One card per synced built-in, named from the manifest id slug.
    expect(html.match(/Built-in</g)?.length ?? 0).toBeGreaterThanOrEqual(
      manifest.default.skins.length
    );
    for (const id of ["hive/basic-view", "hive/broadcast", "hive/first-time"]) {
      expect(html).toContain(id);
    }
    expect(html).toContain(
      `github.com/hivecommons/hive/tree/${manifest.default.ref}/src/pkg/dashboard/skin/launch`
    );
  });

  it("renders skins with ratings, votes and install counts", async () => {
    api.listSkins.mockResolvedValue({
      ok: true,
      data: { items: [summary], total: 1, page: 1 },
    });
    const html = await render(
      await GalleryPage({ searchParams: Promise.resolve({}) })
    );
    expect(api.listSkins).toHaveBeenCalledWith({
      sort: "featured",
      surface: "",
      ff: "",
      tag: "",
      q: "",
    });
    expect(html).toContain("Honey Amp");
    expect(html).toContain("clubanderson/honey-amp");
    expect(html).toContain("1.2k");
    expect(html).toContain("remix of hive/cyberpunk@1.0.0");
  });

  it("passes filters through from the URL query", async () => {
    api.listSkins.mockResolvedValue({
      ok: true,
      data: { items: [], total: 0, page: 1 },
    });
    await render(
      await GalleryPage({
        searchParams: Promise.resolve({
          sort: "new",
          surface: "hub",
          ff: "tv",
          tag: "retro",
          q: "amp",
        }),
      })
    );
    expect(api.listSkins).toHaveBeenCalledWith({
      sort: "new",
      surface: "hub",
      ff: "tv",
      tag: "retro",
      q: "amp",
    });
  });

  it("accepts array-valued query parameters and plural counts", async () => {
    api.listSkins.mockResolvedValue({
      ok: true,
      data: {
        items: [summary, { ...summary, id: "greg/amp-two" }],
        total: 2,
        page: 1,
      },
    });
    const html = await render(
      await GalleryPage({
        // Repeat parameters arrive as arrays; an empty array has no first
        // value and falls back to the empty string.
        searchParams: Promise.resolve({ sort: ["new"], surface: [] }),
      })
    );
    expect(api.listSkins).toHaveBeenCalledWith({
      sort: "new",
      surface: "",
      ff: "",
      tag: "",
      q: "",
    });
    expect(html).toContain("2 skins");
  });

  it("falls back to the featured sort for unknown sorts", async () => {
    api.listSkins.mockResolvedValue({
      ok: true,
      data: { items: [], total: 0, page: 1 },
    });
    await render(
      await GalleryPage({
        searchParams: Promise.resolve({ sort: "wildest" }),
      })
    );
    expect(api.listSkins).toHaveBeenCalledWith(
      expect.objectContaining({ sort: "featured" })
    );
  });

  it("renders the unavailable notice when the hub is down", async () => {
    api.listSkins.mockResolvedValue(UNAVAILABLE);
    const html = await render(
      await GalleryPage({ searchParams: Promise.resolve({}) })
    );
    expect(html).toContain("Live listings unavailable");
  });
});

describe("skin detail page", () => {
  it("renders preview, install, versions, remixes and reviews", async () => {
    api.getSkinDetail.mockResolvedValue({ ok: true, data: detail });
    api.getSkinReviews.mockResolvedValue({ ok: true, data: reviews });
    const html = await render(
      await SkinDetailPage({
        params: Promise.resolve({ owner: "clubanderson", slug: "honey-amp" }),
      })
    );
    expect(html).toContain("Honey Amp");
    expect(html).toContain("The EQ bar is perfect.");
    expect(html).toContain(`sha256:${"a1b2c3d4".repeat(8)}`);
    expect(html).toContain("yanked");
    expect(html).toContain("Remixed from");
    expect(html).toContain("Remixed into (1)");
    // The install URL is built at click time in the client panel; the static
    // render shows the button and the digest it verifies against.
    expect(html).toContain("Install clubanderson/honey-amp@1.2.0");
    expect(html).toContain("Download signed bundle");
  });

  it("renders the unavailable notice when the hub is down", async () => {
    api.getSkinDetail.mockResolvedValue(UNAVAILABLE);
    api.getSkinReviews.mockResolvedValue(UNAVAILABLE);
    const html = await render(
      await SkinDetailPage({
        params: Promise.resolve({ owner: "a", slug: "b" }),
      })
    );
    expect(html).toContain("Live details for a/b are unavailable");
  });

  it("renders the notice when the hub returns no versions", async () => {
    api.getSkinDetail.mockResolvedValue({
      ok: true,
      data: { ...detail, versions: [] },
    });
    api.getSkinReviews.mockResolvedValue(UNAVAILABLE);
    const html = await render(
      await SkinDetailPage({
        params: Promise.resolve({ owner: "a", slug: "b" }),
      })
    );
    expect(html).toContain("Live versions of a/b are unavailable");
  });

  it("renders without reviews when only the review route is down", async () => {
    api.getSkinDetail.mockResolvedValue({ ok: true, data: detail });
    api.getSkinReviews.mockResolvedValue(UNAVAILABLE);
    const html = await render(
      await SkinDetailPage({
        params: Promise.resolve({ owner: "clubanderson", slug: "honey-amp" }),
      })
    );
    expect(html).toContain("Honey Amp");
    expect(html).not.toContain("The EQ bar is perfect.");
  });

  it("renders a skin with no remix lineage", async () => {
    api.getSkinDetail.mockResolvedValue({
      ok: true,
      data: {
        ...detail,
        remix_of: undefined,
        remix: { parent: null, children: [] },
      },
    });
    api.getSkinReviews.mockResolvedValue({ ok: true, data: [] });
    const html = await render(
      await SkinDetailPage({
        params: Promise.resolve({ owner: "clubanderson", slug: "honey-amp" }),
      })
    );
    expect(html).toContain("No remixes yet");
    expect(html).not.toContain("remix of hive/cyberpunk@1.0.0");
  });

  it("builds metadata from the hub record", async () => {
    api.getSkinDetail.mockResolvedValue({ ok: true, data: detail });
    const metadata = await detailMetadata({
      params: Promise.resolve({ owner: "clubanderson", slug: "honey-amp" }),
    });
    expect(metadata.title).toBe("Honey Amp by clubanderson");
    expect(metadata.alternates?.canonical).toBe(
      "/skins/clubanderson/honey-amp"
    );

    api.getSkinDetail.mockResolvedValue(UNAVAILABLE);
    expect(
      (
        await detailMetadata({
          params: Promise.resolve({ owner: "a", slug: "b" }),
        })
      ).title
    ).toBe("Skin unavailable");
  });
});

describe("pinned version page", () => {
  it("pins the preview and install to the chosen version", async () => {
    api.getSkinDetail.mockResolvedValue({ ok: true, data: detail });
    api.getSkinReviews.mockResolvedValue({ ok: true, data: [] });
    const html = await render(
      await SkinVersionPage({
        params: Promise.resolve({
          owner: "clubanderson",
          slug: "honey-amp",
          version: "1.1.0",
        }),
      })
    );
    expect(html).toContain("clubanderson/honey-amp@1.1.0");
    expect(html).toContain(`sha256:${"0f1e2d3c".repeat(8)}`);
    // The candidate channel note renders for the pinned version.
    expect(html).toContain("author-marked ready");
  });

  it("shows the edge channel note for an edge version", async () => {
    api.getSkinDetail.mockResolvedValue({ ok: true, data: detail });
    api.getSkinReviews.mockResolvedValue({ ok: true, data: [] });
    const html = await render(
      await SkinVersionPage({
        params: Promise.resolve({
          owner: "clubanderson",
          slug: "honey-amp",
          version: "1.0.0",
        }),
      })
    );
    expect(html).toContain("every build that passes automatic screening");
  });

  it("falls back to the newest version when every version is yanked", async () => {
    api.getSkinDetail.mockResolvedValue({
      ok: true,
      data: {
        ...detail,
        versions: detail.versions.map(version => ({
          ...version,
          yanked: true,
        })),
      },
    });
    api.getSkinReviews.mockResolvedValue({ ok: true, data: [] });
    const html = await render(
      await SkinDetailPage({
        params: Promise.resolve({ owner: "clubanderson", slug: "honey-amp" }),
      })
    );
    expect(html).toContain("Honey Amp");
    expect(html).toContain("yanked");
  });

  it("404s an unknown version", async () => {
    api.getSkinDetail.mockResolvedValue({ ok: true, data: detail });
    api.getSkinReviews.mockResolvedValue(UNAVAILABLE);
    await expect(
      SkinVersionPage({
        params: Promise.resolve({
          owner: "clubanderson",
          slug: "honey-amp",
          version: "9.9.9",
        }),
      })
    ).rejects.toThrow("notFound");
  });

  it("renders the notice when the hub is down", async () => {
    api.getSkinDetail.mockResolvedValue(UNAVAILABLE);
    api.getSkinReviews.mockResolvedValue(UNAVAILABLE);
    const html = await render(
      await SkinVersionPage({
        params: Promise.resolve({ owner: "a", slug: "b", version: "1.0.0" }),
      })
    );
    expect(html).toContain("Live details for a/b are unavailable");
  });

  it("builds metadata for an available skin", async () => {
    api.getSkinDetail.mockResolvedValue({ ok: true, data: detail });
    const metadata = await versionMetadata({
      params: Promise.resolve({
        owner: "clubanderson",
        slug: "honey-amp",
        version: "1.2.0",
      }),
    });
    expect(metadata.title).toBe("Honey Amp 1.2.0");
    expect(metadata.alternates?.canonical).toBe(
      "/skins/clubanderson/honey-amp/v/1.2.0"
    );
  });

  it("builds unavailable metadata", async () => {
    api.getSkinDetail.mockResolvedValue(UNAVAILABLE);
    const metadata = await versionMetadata({
      params: Promise.resolve({
        owner: "clubanderson",
        slug: "honey-amp",
        version: "1.1.0",
      }),
    });
    expect(metadata.title).toBe("Skin unavailable");
  });
});

describe("pinned version page", () => {
  async function renderVersion(version: string): Promise<string> {
    const VersionPage = (
      await import("@/app/[locale]/skins/[owner]/[slug]/v/[version]/page")
    ).default;
    const element = await VersionPage({
      params: Promise.resolve({
        owner: "clubanderson",
        slug: "honey-amp",
        version,
      }),
    });
    return renderToStaticMarkup(element);
  }

  it("renders the unavailable notice when the hub cannot be read", async () => {
    api.getSkinDetail.mockResolvedValue(UNAVAILABLE);
    api.getSkinReviews.mockResolvedValue({ ok: true, data: [] });
    const html = await renderVersion("1.1.0");
    expect(html).toContain("details for clubanderson/honey-amp are");
  });

  it("calls notFound for a version the skin does not publish", async () => {
    api.getSkinDetail.mockResolvedValue({ ok: true, data: detail });
    api.getSkinReviews.mockResolvedValue({ ok: true, data: [] });
    await expect(renderVersion("9.9.9")).rejects.toThrow("notFound");
  });
});

describe("opengraph image", () => {
  it("renders a card with the skin's name and rating", async () => {
    api.getSkinDetail.mockResolvedValue({ ok: true, data: detail });
    const image = (await OpengraphImage({
      params: Promise.resolve({ owner: "clubanderson", slug: "honey-amp" }),
    })) as unknown as {
      element: { props: { children: unknown[] } };
      options: { width: number; height: number };
    };
    expect(image.options).toEqual({ width: 1200, height: 630 });
    const text = JSON.stringify(image.element);
    expect(text).toContain("Honey Amp");
    expect(text).toContain("4.6");
    expect(ogAlt).toBe("Hive skin");
    expect(ogContentType).toBe("image/png");
    expect(ogSize).toEqual({ width: 1200, height: 630 });
  });

  it("falls back to placeholder text when the hub is down", async () => {
    api.getSkinDetail.mockResolvedValue(UNAVAILABLE);
    const image = (await OpengraphImage({
      params: Promise.resolve({ owner: "a", slug: "b" }),
    })) as unknown as { element: unknown };
    const text = JSON.stringify(image.element);
    expect(text).toContain("Hive skin");
    expect(text).toContain("a/b");
    expect(text).not.toContain("★");
  });
});

describe("studio, submit and schema pages", () => {
  it("renders the studio editor", async () => {
    const html = await render(createElement(StudioPage));
    expect(html).toContain("Skin Studio");
    expect(html).toContain("Skin document");
    expect(html).toContain("apiVersion");
  });

  it("renders the submit flow", async () => {
    const html = await render(createElement(SubmitPage));
    expect(html).toContain("Submit a skin");
    expect(html).toContain("Bring your skin");
  });

  it("renders the schema reference from the synced schema", async () => {
    const html = await render(createElement(SkinSchemaPage));
    expect(html).toContain("apiVersion");
    expect(html).toContain("metadata.remix_of");
    expect(html).toContain("1 MiB");
    expect(html).toContain(HIVE_SKIN_PINNED_REF);
  });
});

describe("creator profile and leaderboard pages", () => {
  it("renders a creator with badges and their skins", async () => {
    api.getCreatorProfile.mockResolvedValue({ ok: true, data: profile });
    const html = await render(
      await CreatorProfilePage({
        params: Promise.resolve({ login: "clubanderson" }),
      })
    );
    expect(html).toContain("clubanderson");
    expect(html).toContain("Featured author");
    expect(html).toContain("Honey Amp");
  });

  it("renders Skin of the Week while the creator holds it", async () => {
    api.getCreatorProfile.mockResolvedValue({
      ok: true,
      data: { ...profile, skin_of_the_week: "clubanderson/honey-amp" },
    });
    const html = await render(
      await CreatorProfilePage({
        params: Promise.resolve({ login: "clubanderson" }),
      })
    );
    expect(html).toContain("Skin of the Week");
  });

  it("renders a brand-new creator with no skins and no badges", async () => {
    api.getCreatorProfile.mockResolvedValue({ ok: true, data: emptyProfile });
    const html = await render(
      await CreatorProfilePage({
        params: Promise.resolve({ login: "new" }),
      })
    );
    expect(html).toContain("No published skins yet");
    expect(html).not.toContain("Creator badges");
  });

  it("renders the notice for a profile the hub cannot serve", async () => {
    api.getCreatorProfile.mockResolvedValue(UNAVAILABLE);
    const html = await render(
      await CreatorProfilePage({ params: Promise.resolve({ login: "x" }) })
    );
    expect(html).toContain("Live the profile of x is unavailable");
  });

  it("builds profile metadata without a hub round-trip", async () => {
    const metadata = await creatorMetadata({
      params: Promise.resolve({ login: "greg" }),
    });
    expect(metadata.title).toBe("greg's skins");
    expect(metadata.alternates?.canonical).toBe("/skins/u/greg");
  });

  it("renders the leaderboard", async () => {
    api.getLeaderboard.mockResolvedValue({ ok: true, data: leaderboard });
    const html = await render(await LeaderboardPage());
    expect(html).toContain("Creator leaderboard");
    expect(html).toContain("greg");
  });

  it("renders the leaderboard notice and the empty state", async () => {
    api.getLeaderboard.mockResolvedValue(UNAVAILABLE);
    expect(renderToStaticMarkup(await LeaderboardPage())).toContain(
      "Live the leaderboard is unavailable"
    );

    api.getLeaderboard.mockResolvedValue({ ok: true, data: [] });
    expect(renderToStaticMarkup(await LeaderboardPage())).toContain(
      "No creators ranked yet"
    );
  });
});

describe("schemaRows", () => {
  it("flattens nested properties into sorted rows with constraints", () => {
    const rows = schemaRows({
      feel: {
        type: "object",
        properties: {
          density: { type: "string", enum: ["cozy"] },
          type_scale: { type: "number", minimum: 0.85, maximum: 1.4 },
        },
      },
    });
    expect(rows).toEqual([
      { path: "feel", type: "object", constraints: "" },
      {
        path: "feel.density",
        type: "string",
        constraints: "one of cozy",
      },
      {
        path: "feel.type_scale",
        type: "number",
        constraints: "min 0.85 · max 1.4",
      },
    ]);
  });

  it("types a node without an explicit type as any", () => {
    expect(schemaRows({ anything: {} })).toEqual([
      { path: "anything", type: "any", constraints: "" },
    ]);
  });
});

describe("display components", () => {
  it("renders a singular rating count", () => {
    expect(
      renderToStaticMarkup(createElement(RatingStars, { rating: 5, count: 1 }))
    ).toContain("(1 rating)");
  });

  it("renders a featured skin with no tags, remix or hive requirement", () => {
    const html = renderToStaticMarkup(
      createElement(SkinCard, {
        skin: {
          ...summary,
          tier: "featured",
          tags: [],
          remix_of: undefined,
          requires_hive: undefined,
        },
      })
    );
    expect(html).toContain("Featured");
    expect(html).not.toContain("remix of");
    expect(html).not.toContain('aria-label="Tags"');
  });

  it("renders an unknown channel verbatim in the version table", () => {
    const html = renderToStaticMarkup(
      createElement(VersionTable, {
        id: "a/b",
        versions: [
          {
            ...detail.versions[0],
            channel: "beta" as ReleaseChannel,
          },
        ],
        current: "1.2.0",
      })
    );
    expect(html).toContain("beta");
  });
});
