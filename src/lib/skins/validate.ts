// Browser-side skin validation for the /skins Studio and submit flow
// (RFC hivecommons/hive#22969 §2, hivecommons/docs#836).
//
// Two layers:
//   1. structural checks against src/lib/skins/schema.json, the schema the
//      hive repository generates at src/pkg/dashboard/skin (synced at a
//      pinned v6 tag by scripts/sync-skin-schema.ts);
//   2. semantic checks that mirror the plain-language rules and stable codes
//      of hive's skin package (src/pkg/dashboard/skin/codes.go), so a skin
//      valid here is valid there.
//
// The hub and the spoke always re-validate in Go; this is the convenience
// layer that catches problems before publish, with one plain sentence and a
// suggested fix per issue, like hive's own messages.

import schema from "./schema.json";

/** One validation problem: a stable code, where, and what to do. */
export interface ValidationIssue {
  code: string;
  path: string;
  message: string;
}

// The subset of JSON Schema draft 2020-12 the generated skin schema uses.
// additionalProperties appears only as `false` or a nested schema in the
// generated file, never as `true`.
/**
 * Every schema keyword checkNode enforces. The schema keyword guard test
 * (src/__tests__/skins/schema-keywords.test.ts) fails when schema.json uses a
 * keyword outside this list (plus annotations), so a pin bump cannot silently
 * weaken validation (hivecommons/docs#850).
 */
export const SUPPORTED_SCHEMA_KEYWORDS: readonly string[] = [
  "type",
  "enum",
  "pattern",
  "minimum",
  "maximum",
  "required",
  "properties",
  "additionalProperties",
  "items",
  "propertyNames",
];

interface SchemaNode {
  type?: string;
  enum?: unknown[];
  pattern?: string;
  required?: string[];
  properties?: Record<string, SchemaNode>;
  additionalProperties?: false | SchemaNode;
  items?: SchemaNode;
  propertyNames?: SchemaNode;
  minimum?: number;
  maximum?: number;
}

const JSON_TYPES: Record<string, string> = {
  object: "object",
  array: "array",
  string: "string",
  number: "number",
  integer: "number",
  boolean: "boolean",
};

function jsonTypeOf(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number")
    return Number.isInteger(value) ? "integer" : "number";
  return typeof value;
}

function checkNode(
  value: unknown,
  node: SchemaNode,
  path: string,
  issues: ValidationIssue[]
): void {
  if (node.type) {
    const actual = jsonTypeOf(value);
    // JSON Schema lets an integer appear wherever a number is expected.
    const ok =
      actual === node.type || (node.type === "number" && actual === "integer");
    if (!ok) {
      issues.push({
        code: "SKIN-SCHEMA-001",
        path,
        message: `${path || "the skin"} must be a ${JSON_TYPES[node.type] ?? node.type}, but it is a ${actual}.`,
      });
      return;
    }
  }
  if (node.enum && !node.enum.includes(value)) {
    issues.push({
      code: "SKIN-SCHEMA-002",
      path,
      message: `${path} must be one of: ${node.enum.map(v => JSON.stringify(v)).join(", ")}.`,
    });
  }
  if (
    node.pattern !== undefined &&
    typeof value === "string" &&
    !new RegExp(node.pattern).test(value)
  ) {
    issues.push({
      code: "SKIN-SCHEMA-003",
      path,
      message: `${path} does not match the required pattern ${node.pattern}.`,
    });
  }
  if (
    typeof value === "number" &&
    node.minimum !== undefined &&
    value < node.minimum
  ) {
    issues.push({
      code: "SKIN-SCHEMA-004",
      path,
      message: `${path} must be at least ${node.minimum}.`,
    });
  }
  if (
    typeof value === "number" &&
    node.maximum !== undefined &&
    value > node.maximum
  ) {
    issues.push({
      code: "SKIN-SCHEMA-005",
      path,
      message: `${path} must be at most ${node.maximum}.`,
    });
  }
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    for (const key of node.required ?? []) {
      if (!(key in record)) {
        issues.push({
          code: "SKIN-SCHEMA-006",
          path: path ? `${path}.${key}` : key,
          message: `${path ? `${path}.` : ""}${key} is required.`,
        });
      }
    }
    for (const [key, child] of Object.entries(node.properties ?? {})) {
      if (key in record) {
        checkNode(record[key], child, path ? `${path}.${key}` : key, issues);
      }
    }
    const known = new Set(Object.keys(node.properties ?? {}));
    for (const key of Object.keys(record)) {
      if (known.has(key)) continue;
      const extra = node.additionalProperties;
      if (extra === false) {
        issues.push({
          code: "SKIN-SCHEMA-007",
          path: path ? `${path}.${key}` : key,
          message: `${path ? `${path}.` : ""}${key} is not a known field; remove it or fix its spelling.`,
        });
      } else if (extra) {
        checkNode(record[key], extra, path ? `${path}.${key}` : key, issues);
      }
    }
    if (node.propertyNames?.enum) {
      for (const key of Object.keys(record)) {
        if (!node.propertyNames.enum.includes(key)) {
          issues.push({
            code: "SKIN-SCHEMA-008",
            path: path ? `${path}.${key}` : key,
            message: `${path || "this object"} does not allow the key ${JSON.stringify(key)}; allowed: ${node.propertyNames.enum.join(", ")}.`,
          });
        }
      }
    }
  }
  if (Array.isArray(value) && node.items) {
    value.forEach((item, index) => {
      checkNode(item, node.items!, `${path}[${index}]`, issues);
    });
  }
}

/** Stable semantic rules, mirroring src/pkg/dashboard/skin/codes.go on v6. */
function checkSemantics(
  doc: Record<string, unknown>,
  issues: ValidationIssue[]
): void {
  const kind = doc.kind;
  const metadata = doc.metadata as Record<string, unknown> | undefined;
  const id = typeof metadata?.id === "string" ? metadata.id : "";
  const author = typeof metadata?.author === "string" ? metadata.author : "";
  const layer = metadata?.layer;

  if (kind === "SkinLayer" && layer === undefined) {
    issues.push({
      code: "SKIN-KIND-002",
      path: "metadata.layer",
      message:
        "A SkinLayer must name its layer: gate or experience. Fix: add metadata.layer.",
    });
  }
  if (kind === "Skin" && layer !== undefined) {
    issues.push({
      code: "SKIN-KIND-003",
      path: "metadata.layer",
      message:
        "Only a SkinLayer may set metadata.layer. Fix: remove it, or set kind to SkinLayer.",
    });
  }
  if (id && author && !id.startsWith(`${author}/`)) {
    issues.push({
      code: "SKIN-ID-003",
      path: "metadata.id",
      message: `The id prefix must equal the publisher's GitHub login. Fix: publish as ${author}/<slug>, or set metadata.author to ${id.split("/")[0]}.`,
    });
  }
}

/**
 * Validates a skin document (parsed JSON) and returns every problem found,
 * structural first. An empty array means the skin is valid.
 */
export function validateSkin(doc: unknown): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  checkNode(doc, schema as SchemaNode, "", issues);
  if (
    typeof doc === "object" &&
    doc !== null &&
    !Array.isArray(doc) &&
    issues.length === 0
  ) {
    checkSemantics(doc as Record<string, unknown>, issues);
  }
  return issues;
}

/** One line per issue, in hive's plain-language style. */
export function formatIssue(issue: ValidationIssue): string {
  return `${issue.code} ${issue.path}: ${issue.message}`;
}
