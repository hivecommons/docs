import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PROJECTS as SITE_PROJECTS } from "../src/config/versions";
import type { ProjectId } from "../src/config/versions";

// Which branch each docs sync pulls by default is owned by
// src/config/versions.ts, the site's version table:
//  - scripts/sync-hive-docs.ts reads its default straight from
//    PROJECTS.hive.versions.latest.branch, so the branch the site *says*
//    (version selector, breadcrumbs, shared.json) and the branch it *gets*
//    cannot drift apart (hivecommons/docs#1067);
//  - each sibling project's `|| "main"` default in
//    scripts/sync-sibling-docs.ts must equal the branch that project's
//    isDefault version names there, so a sibling that moves its docs off
//    main cannot split the two either.
//
// Both scripts resolve their defaults from process.env at import time, so
// every case clears the override vars first (a live host may export them;
// the main() suites do the same) and dynamic-imports a fresh module copy
// after vi.resetModules().

const ENV_KEYS = [
  "HIVE_DOCS_REF",
  "HOTSHOT_DOCS_REF",
  "PLUK_DOCS_REF",
  "RATIONGUARD_DOCS_REF",
  "PROMPTARGS_DOCS_REF",
  "DIBS_DOCS_REF",
  "CRUX_DOCS_REF",
  "SPEKTACULAR_DOCS_REF",
  "BUZZSAW_DOCS_REF",
  "QUORUM_DOCS_REF",
] as const;

let origEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>>;

beforeEach(() => {
  origEnv = {};
  for (const k of ENV_KEYS) {
    origEnv[k] = process.env[k];
    delete process.env[k];
  }
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (origEnv[k] === undefined) delete process.env[k];
    else process.env[k] = origEnv[k];
  }
  vi.resetModules();
});

/** The branch a project's single isDefault version names in versions.ts. */
function defaultSiteBranch(project: ProjectId): string {
  const defaults = Object.values(SITE_PROJECTS[project].versions).filter(
    v => v.isDefault
  );
  expect(defaults).toHaveLength(1);
  return defaults[0].branch;
}

describe("hive sync default branch parity (hivecommons/docs#1067)", () => {
  it("defaults to the branch versions.ts marks as hive's latest", async () => {
    vi.resetModules();
    const { refFor } = await import("./sync-hive-docs");
    expect(refFor({})).toBe(defaultSiteBranch("hive"));
  });

  it("derives the default from versions.ts, not a local literal", async () => {
    // Rewrite the version table's hive entry and confirm the sync default
    // follows it: if sync-hive-docs.ts ever goes back to hardcoding a
    // branch, this fails while the case above still passes.
    vi.doMock("../src/config/versions", () => ({
      PROJECTS: {
        ...SITE_PROJECTS,
        hive: {
          ...SITE_PROJECTS.hive,
          versions: {
            latest: {
              label: "v9 (Latest)",
              branch: "v9-parity-check",
              isDefault: true,
            },
          },
        },
      },
    }));
    try {
      vi.resetModules();
      const { refFor } = await import("./sync-hive-docs");
      expect(refFor({})).toBe("v9-parity-check");
    } finally {
      vi.doUnmock("../src/config/versions");
    }
  });
});

describe("sibling sync default branch parity (hivecommons/docs#1067)", () => {
  it("defaults every project to its versions.ts isDefault branch", async () => {
    vi.resetModules();
    const { PROJECTS: siblings } = await import("./sync-sibling-docs");
    expect(siblings.length).toBeGreaterThan(1);
    for (const p of siblings) {
      // An unknown project fails loudly rather than comparing "main" to
      // "main" by accident: every sync project must exist in versions.ts.
      expect(Object.hasOwn(SITE_PROJECTS, p.project), p.project).toBe(true);
      expect(p.branch).toBe(defaultSiteBranch(p.project as ProjectId));
    }
  });
});
