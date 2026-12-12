import { describe, expect, it } from "vitest";

import { formatIssue, validateSkin } from "@/lib/skins/validate";
import { validSkinDoc } from "./fixtures";

function issuesFor(doc: unknown) {
  return validateSkin(doc).map(issue => issue.code);
}

describe("validateSkin", () => {
  it("accepts a minimal valid skin", () => {
    expect(validateSkin(validSkinDoc)).toEqual([]);
  });

  it("accepts a full skin with every spec section", () => {
    const doc = {
      ...validSkinDoc,
      metadata: {
        ...validSkinDoc.metadata,
        author: "clubanderson",
        license: "CC-BY-4.0",
        tags: ["retro"],
        surfaces: ["spoke", "hub"],
        requires: { hive: ">=6.150.0", skin_api: 1 },
        remix_of: "hive/cyberpunk@1.0.0",
      },
      spec: {
        theme: {
          dark: true,
          tokens: { "--brand": "#f4c75f" },
          custom_css: "",
        },
        feel: { density: "cozy", type_scale: 1 },
        layouts: {
          spoke: {
            base: {
              order: ["overview-section"],
              spans: { "pr-throughput-section": "half" },
              regions: { aside: ["token-panel"] },
            },
            phone: { only: true },
          },
        },
      },
    };
    expect(validateSkin(doc)).toEqual([]);
  });

  it("accepts spec.charts fields hive accepts (hivecommons/docs#850)", () => {
    const doc = {
      ...validSkinDoc,
      spec: {
        charts: {
          curve: "monotone",
          gridlines: "subtle",
          palette: ["--chart-1", "--chart-2"],
          defaults: { "pr-throughput": "area" },
        },
      },
    };
    expect(validateSkin(doc)).toEqual([]);
  });

  it("reports a bad spec.charts value", () => {
    const doc = {
      ...validSkinDoc,
      spec: { charts: { curve: "wavy", palette: ["red"] } },
    };
    expect(issuesFor(doc)).toEqual(["SKIN-SCHEMA-002", "SKIN-SCHEMA-003"]);
  });

  it("reports a missing required field with its path", () => {
    const issues = validateSkin({
      ...validSkinDoc,
      metadata: { id: "clubanderson/honey-amp", version: "1.0.0" },
    });
    expect(issues).toHaveLength(1);
    expect(issues[0].code).toBe("SKIN-SCHEMA-006");
    expect(issues[0].path).toBe("metadata.name");
  });

  it("reports a wrong type", () => {
    expect(issuesFor({ ...validSkinDoc, kind: 5 })).toContain(
      "SKIN-SCHEMA-001"
    );
    expect(
      issuesFor({
        ...validSkinDoc,
        metadata: { ...validSkinDoc.metadata, tags: "retro" },
      })
    ).toContain("SKIN-SCHEMA-001");
  });

  it("accepts an integer where the schema wants a number", () => {
    const doc = {
      ...validSkinDoc,
      spec: { feel: { type_scale: 1 } },
    };
    expect(validateSkin(doc)).toEqual([]);
  });

  it("reports a value outside an enum", () => {
    expect(
      issuesFor({
        ...validSkinDoc,
        metadata: { ...validSkinDoc.metadata, license: "WTFPL" },
      })
    ).toContain("SKIN-SCHEMA-002");
  });

  it("reports a pattern mismatch", () => {
    expect(
      issuesFor({
        ...validSkinDoc,
        metadata: { ...validSkinDoc.metadata, version: "one" },
      })
    ).toContain("SKIN-SCHEMA-003");
  });

  it("reports range violations", () => {
    const base = {
      ...validSkinDoc,
      spec: { feel: { type_scale: 0.5 } },
    };
    expect(issuesFor(base)).toContain("SKIN-SCHEMA-004");
    expect(
      issuesFor({ ...validSkinDoc, spec: { feel: { type_scale: 2 } } })
    ).toContain("SKIN-SCHEMA-005");
  });

  it("reports unknown fields on closed objects", () => {
    expect(
      issuesFor({
        ...validSkinDoc,
        metadata: { ...validSkinDoc.metadata, colour: "blue" },
      })
    ).toContain("SKIN-SCHEMA-007");
  });

  it("reports keys outside a propertyNames enum", () => {
    expect(
      issuesFor({
        ...validSkinDoc,
        spec: { layouts: { spoke: { phone: {} } } },
      })
    ).toEqual([]);
    expect(
      issuesFor({
        ...validSkinDoc,
        spec: { layouts: { fridge: {} } },
      })
    ).toContain("SKIN-SCHEMA-008");
  });

  it("validates array items", () => {
    expect(
      issuesFor({
        ...validSkinDoc,
        metadata: { ...validSkinDoc.metadata, surfaces: ["spoke", "toaster"] },
      })
    ).toContain("SKIN-SCHEMA-002");
  });

  it("validates map values through additionalProperties schemas", () => {
    expect(
      issuesFor({
        ...validSkinDoc,
        spec: { theme: { tokens: { "--brand": 7 } } },
      })
    ).toContain("SKIN-SCHEMA-001");
  });
});

describe("validateSkin semantic rules (hive codes)", () => {
  it("requires a layer on a SkinLayer", () => {
    const issues = validateSkin({ ...validSkinDoc, kind: "SkinLayer" });
    expect(issues.map(issue => issue.code)).toContain("SKIN-KIND-002");
  });

  it("refuses a layer on a plain Skin", () => {
    const issues = validateSkin({
      ...validSkinDoc,
      metadata: { ...validSkinDoc.metadata, layer: "gate" },
    });
    expect(issues.map(issue => issue.code)).toContain("SKIN-KIND-003");
  });

  it("requires the id prefix to match the author", () => {
    const issues = validateSkin({
      ...validSkinDoc,
      metadata: {
        ...validSkinDoc.metadata,
        id: "someone/honey-amp",
        author: "clubanderson",
      },
    });
    expect(issues.map(issue => issue.code)).toContain("SKIN-ID-003");
    expect(issues[0].message).toContain("publish as clubanderson/<slug>");
  });

  it("accepts an id that matches the author", () => {
    const issues = validateSkin({
      ...validSkinDoc,
      metadata: { ...validSkinDoc.metadata, author: "clubanderson" },
    });
    expect(issues).toEqual([]);
  });

  it("refuses a malformed digest through the schema pattern", () => {
    const issues = validateSkin({ ...validSkinDoc, digest: "md5:abc" });
    expect(issues.map(issue => issue.code)).toContain("SKIN-SCHEMA-003");
  });

  it("accepts a well-formed digest", () => {
    const issues = validateSkin({
      ...validSkinDoc,
      digest: `sha256:${"ab".repeat(32)}`,
    });
    expect(issues).toEqual([]);
  });

  it("skips semantic checks while structural problems remain", () => {
    // The kind is invalid, so the layer rule would be noise on top.
    const issues = validateSkin({ ...validSkinDoc, kind: "Paint" });
    expect(issues.every(issue => issue.code.startsWith("SKIN-SCHEMA"))).toBe(
      true
    );
  });
});

describe("formatIssue", () => {
  it("renders code, path and message on one line", () => {
    const [issue] = validateSkin({
      ...validSkinDoc,
      metadata: { id: "clubanderson/honey-amp", version: "1.0.0" },
    });
    expect(formatIssue(issue)).toBe(
      `SKIN-SCHEMA-006 metadata.name: metadata.name is required.`
    );
  });
});
