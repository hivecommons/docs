// JSON schema reference for the skin format (hivecommons/docs#836), shared
// with the hive skins package: hive generates skin.schema.json at
// src/pkg/dashboard/skin (go generate, CI-enforced) and
// scripts/sync-skin-schema.ts copies it here at a pinned v6 tag. This page
// renders the synced schema so authors and agents see exactly what the
// validator enforces.

import schema from "@/lib/skins/schema.json";

interface SchemaNode {
  type?: string;
  enum?: unknown[];
  pattern?: string;
  minimum?: number;
  maximum?: number;
  required?: string[];
  properties?: Record<string, SchemaNode>;
}

export interface SchemaRow {
  path: string;
  type: string;
  constraints: string;
}

function describe(node: SchemaNode): string {
  const parts: string[] = [];
  if (node.enum) parts.push(`one of ${node.enum.join(", ")}`);
  if (node.pattern) parts.push(`pattern ${node.pattern}`);
  if (node.minimum !== undefined) parts.push(`min ${node.minimum}`);
  if (node.maximum !== undefined) parts.push(`max ${node.maximum}`);
  return parts.join(" · ");
}

/** Flattens the schema's object properties into reference-table rows. */
export function schemaRows(
  properties: Record<string, SchemaNode>,
  prefix = ""
): SchemaRow[] {
  const rows: SchemaRow[] = [];
  for (const key of Object.keys(properties).sort()) {
    const node = properties[key];
    const path = prefix ? `${prefix}.${key}` : key;
    rows.push({
      path,
      type: node.type ?? "any",
      constraints: describe(node),
    });
    if (node.properties) {
      rows.push(...schemaRows(node.properties, path));
    }
  }
  return rows;
}

const ROOT_ROWS = schemaRows(
  (schema as { properties: Record<string, SchemaNode> }).properties
);

const LIMITS: Array<[string, string]> = [
  ["Bundle size", "1 MiB"],
  ["custom_css", "32 KiB, selectors at most 4 levels deep"],
  ["Assets", "16 files, 256 KiB each, data: URIs"],
  ["metadata.id", "<github-login>/<slug>; hive/, me/, local/ reserved"],
  ["metadata.version", "semver; immutable once published"],
  ["digest", "sha256 of the canonical JSON without the digest field"],
];

export function SkinSchemaReference({ sourceRef }: { sourceRef: string }) {
  return (
    <div className="flex flex-col gap-6">
      <section>
        <h2 className="font-medium mb-2">Fields</h2>
        <table className="w-full text-sm border border-line rounded-lg">
          <caption className="sr-only">Skin schema fields</caption>
          <thead>
            <tr className="text-left text-xs text-ink-3 border-b border-line">
              <th className="px-3 py-2 font-medium">Field</th>
              <th className="px-3 py-2 font-medium">Type</th>
              <th className="px-3 py-2 font-medium">Constraints</th>
            </tr>
          </thead>
          <tbody>
            {ROOT_ROWS.map(row => (
              <tr
                key={row.path}
                className="border-b border-line last:border-b-0"
              >
                <td className="px-3 py-2 font-mono text-xs">{row.path}</td>
                <td className="px-3 py-2 text-xs text-ink-2">{row.type}</td>
                <td className="px-3 py-2 text-xs text-ink-2 break-all">
                  {row.constraints || "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="font-medium mb-2">Limits</h2>
        <table className="w-full text-sm border border-line rounded-lg">
          <caption className="sr-only">Skin limits</caption>
          <tbody>
            {LIMITS.map(([name, value]) => (
              <tr key={name} className="border-b border-line last:border-b-0">
                <td className="px-3 py-2 font-mono text-xs">{name}</td>
                <td className="px-3 py-2 text-xs text-ink-2">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <p className="text-xs text-ink-3">
        Synced from hivecommons/hive@{sourceRef} ·{" "}
        <code className="font-mono">
          src/pkg/dashboard/skin/skin.schema.json
        </code>{" "}
        · edit the canonical source in the hive repository; the docs build
        refreshes this copy at the pinned tag.
      </p>
    </div>
  );
}
