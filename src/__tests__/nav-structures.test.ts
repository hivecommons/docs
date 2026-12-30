import { describe, it, expect } from "vitest";
import {
  DOCS_ROUTE_BASE,
  deriveNavTree,
  getNavStructure,
  getProjectNavStructure,
  isGeneralSectionFile,
  navLeaves,
  navProjectIds,
  projectRouteBase,
  slugify,
  type NavSection,
} from "../app/docs/nav-structures";
import { PROJECTS, type ProjectId } from "../config/versions";

/**
 * Unit tests for src/app/docs/nav-structures.ts — the nextra-free nav model
 * shared by the site (page-map.ts) and the internal-link checker. These
 * tables and the derivation here are the ONE place nav titles become URL
 * slugs, folder ancestry and general-section routing; a regression silently
 * moves or invents routes on both sides at once (hivecommons/docs#1065).
 */

// ─────────────────────────────────────────────────────────────────────────
// slugify — the rule every nav slug (category, folder, page) derives through
// ─────────────────────────────────────────────────────────────────────────
describe("slugify", () => {
  it("lowercases ASCII", () => {
    expect(slugify("Overview")).toBe("overview");
    expect(slugify("INTRODUCTION")).toBe("introduction");
  });

  it("collapses runs of non-alphanumerics to a single dash", () => {
    expect(slugify("Getting Started")).toBe("getting-started");
    expect(slugify("Getting  Started!")).toBe("getting-started");
    expect(slugify("A___B..C")).toBe("a-b-c");
    expect(slugify("Kubestellar/MCP")).toBe("kubestellar-mcp");
    expect(slugify("What's New?")).toBe("what-s-new");
    expect(slugify("v1.2.3 release")).toBe("v1-2-3-release");
  });

  it("trims leading and trailing dashes", () => {
    expect(slugify("--Contributing to Docs--")).toBe("contributing-to-docs");
    expect(slugify("!!!Overview!!!")).toBe("overview");
    expect(slugify("!Hello!")).toBe("hello");
    expect(slugify("   spaced   ")).toBe("spaced");
    expect(slugify("--dash--")).toBe("dash");
  });

  it("returns an empty string for input with no alphanumerics", () => {
    expect(slugify("---")).toBe("");
    expect(slugify("!!!")).toBe("");
    expect(slugify("")).toBe("");
  });

  it("preserves digits and is idempotent on already-slugified input", () => {
    expect(slugify("v0.9.10")).toBe("v0-9-10");
    expect(slugify("2026 Roadmap")).toBe("2026-roadmap");
    expect(slugify("kubestellar-mcp")).toBe("kubestellar-mcp");
    const s = slugify("Some Nav Title");
    expect(slugify(s)).toBe(s);
  });
});

// ─────────────────────────────────────────────────────────────────────────
// isGeneralSectionFile — which files route under /docs, not a project base
// ─────────────────────────────────────────────────────────────────────────
describe("isGeneralSectionFile", () => {
  it("matches files under contributing/, community/ and news/", () => {
    expect(isGeneralSectionFile("community/meetings.md")).toBe(true);
    expect(isGeneralSectionFile("contributing/how-to.mdx")).toBe(true);
    expect(isGeneralSectionFile("news/2026-01.md")).toBe(true);
  });

  it("does not match project files or lookalike prefixes", () => {
    expect(isGeneralSectionFile("readme.md")).toBe(false);
    expect(isGeneralSectionFile("hive/community.md")).toBe(false);
    expect(isGeneralSectionFile("community-notes.md")).toBe(false);
    expect(isGeneralSectionFile("news")).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────
// deriveNavTree / navLeaves — the shared route derivation
// ─────────────────────────────────────────────────────────────────────────
describe("deriveNavTree", () => {
  it("derives section, folder and leaf paths from titles", () => {
    const sections: NavSection[] = [
      {
        title: "Operations",
        items: [
          { "Agent Runtime": [{ "Terminal window": "agent-terminal.md" }] },
          { "Top Level": "top.md" },
        ],
      },
    ];
    const [section] = deriveNavTree(sections);
    expect(section.path).toBe("operations");
    expect(section.isGeneralSection).toBe(false);
    const [folder, leaf] = section.children;
    expect(folder.path).toBe("operations/agent-runtime");
    expect(folder.file).toBeUndefined();
    expect(leaf.path).toBe("operations/top-level");
    expect(leaf.file).toBe("top.md");
  });

  it("slugifies general-section leaves to their file basename", () => {
    const sections: NavSection[] = [
      {
        title: "Community",
        items: [{ "Community meetings": "community/meetings.md" }],
      },
    ];
    const [leaf] = deriveNavTree(sections)[0].children;
    expect(leaf.slug).toBe("meetings");
    expect(leaf.path).toBe("community/meetings");
    expect(leaf.isGeneralSection).toBe(true);
  });

  it("marks a folder general only when a DIRECT child leaf is general", () => {
    const sections: NavSection[] = [
      {
        title: "Ops",
        items: [
          { Mixed: [{ A: "a.md" }, { B: "community/b.md" }] },
          { Plain: [{ C: "c.md" }] },
        ],
      },
    ];
    const [mixed, plain] = deriveNavTree(sections)[0].children;
    expect(mixed.isGeneralSection).toBe(true);
    expect(plain.isGeneralSection).toBe(false);
  });

  it("routes top-level sections general by CATEGORY TITLE", () => {
    const sections: NavSection[] = [
      { title: "Community", items: [{ A: "a.md" }] },
      { title: "Contributing", items: [{ B: "b.md" }] },
      { title: "News", items: [{ C: "c.md" }] },
      { title: "Reference", items: [{ D: "d.md" }] },
    ];
    const flags = deriveNavTree(sections).map(s => s.isGeneralSection);
    expect(flags).toEqual([true, true, true, false]);
  });

  it("skips items whose value is neither a file nor a folder", () => {
    const sections: NavSection[] = [
      {
        title: "Ops",
        items: [{ Weird: 42 as unknown as string }],
      },
    ];
    expect(deriveNavTree(sections)[0].children).toEqual([]);
  });

  it("keeps a leaf path bare when the category title slugifies to nothing", () => {
    const sections: NavSection[] = [{ title: "!!!", items: [{ A: "a.md" }] }];
    const [leaf] = deriveNavTree(sections)[0].children;
    expect(leaf.sectionSlug).toBe("");
    expect(leaf.path).toBe("a");
  });
});

describe("navLeaves", () => {
  it("flattens nested folders into leaves with their ancestry", () => {
    const sections: NavSection[] = [
      {
        title: "Reference",
        items: [
          {
            "Architecture Decision Records": [{ "ADR index": "adr/readme.md" }],
          },
          { "Environment variable reference": "env-vars.md" },
        ],
      },
    ];
    expect(navLeaves(sections)).toEqual([
      {
        title: "ADR index",
        file: "adr/readme.md",
        sectionSlug: "reference/architecture-decision-records",
        slug: "adr-index",
        isGeneralSection: false,
      },
      {
        title: "Environment variable reference",
        file: "env-vars.md",
        sectionSlug: "reference",
        slug: "environment-variable-reference",
        isGeneralSection: false,
      },
    ]);
  });
});

// ─────────────────────────────────────────────────────────────────────────
// project registry lookups
// ─────────────────────────────────────────────────────────────────────────
describe("project nav structures", () => {
  const projectIds = Object.keys(PROJECTS) as ProjectId[];

  it("cover every project registered in PROJECTS", () => {
    expect([...navProjectIds()].sort()).toEqual([...projectIds].sort());
  });

  it("route every project under docs/<basePath>", () => {
    for (const id of projectIds) {
      expect(projectRouteBase(id)).toBe(
        `${DOCS_ROUTE_BASE}/${PROJECTS[id].basePath}`
      );
    }
  });

  it("append the shared general sections to every project nav", () => {
    // The general sections are the Community category, routed at /docs.
    const general = getNavStructure("hive").slice(
      getProjectNavStructure("hive").length
    );
    expect(general.map(s => s.title)).toEqual(["Community"]);
    for (const id of projectIds) {
      const own = getProjectNavStructure(id);
      const full = getNavStructure(id);
      expect(full.slice(0, own.length)).toEqual(own);
      expect(full.slice(own.length)).toEqual(general);
    }
  });
});
