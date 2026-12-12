import { describe, expect, it } from "vitest";

import schema from "@/lib/skins/schema.json";
import { SUPPORTED_SCHEMA_KEYWORDS } from "@/lib/skins/validate";

const ANNOTATIONS = ["$schema", "title", "description"];

// Keywords whose value is a map of name -> subschema.
const SCHEMA_MAPS = ["properties"];
// Keywords whose value is a single subschema.
const SCHEMA_VALUES = ["items", "additionalProperties"];
// checkNode enforces only propertyNames.enum, so a propertyNames subschema
// may use nothing else (hivecommons/docs#850).
const PROPERTY_NAMES_KEYWORDS = ["enum"];

/** Collects every keyword used by a schema node and its subschemas. */
function collectKeywords(node: unknown, found: Set<string>): void {
  if (typeof node !== "object" || node === null || Array.isArray(node)) return;
  const record = node as Record<string, unknown>;
  for (const [keyword, value] of Object.entries(record)) {
    found.add(keyword);
    if (SCHEMA_MAPS.includes(keyword)) {
      for (const child of Object.values(value as Record<string, unknown>)) {
        collectKeywords(child, found);
      }
    } else if (SCHEMA_VALUES.includes(keyword)) {
      collectKeywords(value, found);
    } else if (keyword === "propertyNames") {
      for (const inner of Object.keys(value as Record<string, unknown>)) {
        if (!PROPERTY_NAMES_KEYWORDS.includes(inner)) {
          found.add(`propertyNames.${inner}`);
        }
      }
    }
  }
}

describe("skin schema keyword guard", () => {
  it("uses only keywords validate.ts implements", () => {
    const found = new Set<string>();
    collectKeywords(schema, found);
    const allowed = new Set([...SUPPORTED_SCHEMA_KEYWORDS, ...ANNOTATIONS]);
    const unsupported = [...found].filter(keyword => !allowed.has(keyword));
    // A failure means the pinned schema uses a keyword checkNode ignores:
    // implement it in validate.ts and add it to SUPPORTED_SCHEMA_KEYWORDS.
    expect(unsupported).toEqual([]);
  });

  it("detects an unsupported keyword", () => {
    const found = new Set<string>();
    collectKeywords(
      { properties: { a: { minItems: 1, type: "array" } } },
      found
    );
    expect(found.has("minItems")).toBe(true);
  });

  it("flags propertyNames keywords other than enum", () => {
    const found = new Set<string>();
    collectKeywords(
      { propertyNames: { enum: ["a"], pattern: "^a$" }, type: "object" },
      found
    );
    expect(found.has("propertyNames.pattern")).toBe(true);
    expect(found.has("pattern")).toBe(false);
  });
});
