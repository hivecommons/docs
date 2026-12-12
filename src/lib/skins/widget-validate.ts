// Client-side static validation for Übersicht widget submissions
// (hivecommons/docs#843 follow-up). No execution — plain text scans only.
//
// Rules mirror the focused widget contract in
// hivecommons/hive/dashboard/ubersicht/*.widget.jsx (see
// public/widgets/download/activity.widget.jsx as the canonical template):
//   1. Required constants HIVE_URL and WIDGET_TOKEN with EMPTY string values
//      (refuse submissions that bake in a token or URL — security + PII guard).
//   2. A refreshFrequency export (number, > 0).
//   3. A default React component export (render function).
//   4. No fetch of non-Hive origins.
//   5. No obvious secret patterns (sk-, hwt_, ghp_, AKIA).
//   6. No dangerouslySetInnerHTML.
//   7. No eval / new Function.

import type { ValidationIssue } from "./validate";

export interface WidgetValidationIssue {
  code: string;
  /** 1-based line number where the issue was found, or 0 if unknown. */
  line: number;
  message: string;
  /** The offending line content (for display). */
  snippet?: string;
}

export interface WidgetValidationResult {
  valid: boolean;
  issues: WidgetValidationIssue[];
  /** Extracted metadata for the GitHub issue template. */
  meta?: {
    name?: string;
    description?: string;
    /** One-line install note from the widget header comments. */
    installNote?: string;
  };
}

// Secret patterns to reject (case-insensitive substring match).
const SECRET_PATTERNS = [
  /sk-[a-zA-Z0-9]{20,}/, // OpenAI-style
  /hwt_[a-zA-Z0-9]{20,}/, // Hive widget token (if ever leaked)
  /ghp_[a-zA-Z0-9]{36}/, // GitHub PAT
  /AKIA[0-9A-Z]{16}/, // AWS access key ID
  /xox[baprs]-[a-zA-Z0-9-]{10,}/, // Slack tokens
] as const;

// Non-Hive fetch origins to flag (case-insensitive).
// We allow fetch to relative URLs, same-origin, and HIVE_URL template.
const NON_HIVE_FETCH_PATTERNS = [
  /fetch\s*\(\s*["'`]https?:\/\/(?!.*\$\{HIVE_URL\})(?!.*HIVE_URL)/i,
  /axios\.(get|post|put|delete|patch)\s*\(\s*["'`]https?:\/\/(?!.*\$\{HIVE_URL\})(?!.*HIVE_URL)/i,
  /XMLHttpRequest.*open\s*\(.*["'`](GET|POST|PUT|DELETE|PATCH)["'`],\s*["'`]https?:\/\/(?!.*\$\{HIVE_URL\})(?!.*HIVE_URL)/i,
] as const;

/** Splits source into lines, preserving line numbers (1-based). */
function splitLines(source: string): { line: number; text: string }[] {
  return source
    .split(/\r?\n/)
    .map((text, index) => ({ line: index + 1, text }));
}

/** Checks if a line contains a non-Hive fetch call. */
function checkNonHiveFetch(line: {
  line: number;
  text: string;
}): WidgetValidationIssue | null {
  const text = line.text;
  for (const pattern of NON_HIVE_FETCH_PATTERNS) {
    if (pattern.test(text)) {
      return {
        code: "WIDGET-FETCH-001",
        line: line.line,
        message:
          "Widgets must only fetch from your Hive via the HIVE_URL constant. Remove hard-coded external URLs or route them through HIVE_URL.",
        snippet: text.trim(),
      };
    }
  }
  return null;
}

/** Checks for secret patterns. */
function checkSecrets(line: {
  line: number;
  text: string;
}): WidgetValidationIssue | null {
  const text = line.text;
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.test(text)) {
      return {
        code: "WIDGET-SECRET-001",
        line: line.line,
        message:
          "Possible secret detected. Do not commit tokens, keys or passwords. Use the HIVE_URL and WIDGET_TOKEN constants (left empty) — the user fills them in at install time.",
        snippet: text.trim().slice(0, 80),
      };
    }
  }
  return null;
}

/** Checks for dangerouslySetInnerHTML usage. */
function checkDangerouslySetInnerHTML(line: {
  line: number;
  text: string;
}): WidgetValidationIssue | null {
  if (/dangerouslySetInnerHTML/i.test(line.text)) {
    return {
      code: "WIDGET-XSS-001",
      line: line.line,
      message:
        "dangerouslySetInnerHTML is not allowed in widgets. Use React's built-in escaping or sanitise content before rendering.",
      snippet: line.text.trim(),
    };
  }
  return null;
}

/** Checks for eval / new Function usage. */
function checkEval(line: {
  line: number;
  text: string;
}): WidgetValidationIssue | null {
  if (
    /\beval\s*\(/i.test(line.text) ||
    /\bnew\s+Function\s*\(/i.test(line.text)
  ) {
    return {
      code: "WIDGET-EVAL-001",
      line: line.line,
      message:
        "eval and new Function are not allowed in widgets. They execute arbitrary code and are a security risk.",
      snippet: line.text.trim(),
    };
  }
  return null;
}

/** Checks for required constants HIVE_URL and WIDGET_TOKEN with empty string values. */
function checkRequiredConstants(
  lines: { line: number; text: string }[]
): WidgetValidationIssue[] {
  const issues: WidgetValidationIssue[] = [];
  const constants = ["HIVE_URL", "WIDGET_TOKEN"] as const;

  for (const constName of constants) {
    // Look for: const HIVE_URL = ""; or const HIVE_URL = '';
    // Allow whitespace variations. The value MUST be an empty string literal.
    // Skip commented lines.
    const pattern = new RegExp(
      `^\\s*const\\s+${constName}\\s*=\\s*["']\\s*["']\\s*[;,]?`,
      "i"
    );
    const found = lines.find(l => {
      const trimmed = l.text.trimStart();
      if (trimmed.startsWith("//") || trimmed.startsWith("/*")) return false;
      return pattern.test(l.text);
    });

    if (!found) {
      // Check if it exists but with a non-empty value (not commented)
      const nonEmptyPattern = new RegExp(
        `^\\s*const\\s+${constName}\\s*=\\s*["'][^"']+["']\\s*[;,]?`,
        "i"
      );
      const nonEmpty = lines.find(l => {
        const trimmed = l.text.trimStart();
        if (trimmed.startsWith("//") || trimmed.startsWith("/*")) return false;
        return nonEmptyPattern.test(l.text);
      });
      if (nonEmpty) {
        issues.push({
          code: "WIDGET-CONST-001",
          line: nonEmpty.line,
          message: `${constName} must be an empty string (""). The user provides their Hive URL and widget token at install time — do not bake in your own.`,
          snippet: nonEmpty.text.trim(),
        });
      } else {
        issues.push({
          code: "WIDGET-CONST-002",
          line: 0,
          message: `Missing required constant: const ${constName} = ""; Add it at the top of the widget file.`,
        });
      }
    }
  }
  return issues;
}

/** Checks for refreshFrequency export (number, > 0). */
function checkRefreshFrequency(
  lines: { line: number; text: string }[]
): WidgetValidationIssue[] {
  const issues: WidgetValidationIssue[] = [];

  // Look for: export const refreshFrequency = 15000; or export const refreshFrequency = REFRESH_MS;
  // Must be a positive number (literal or const reference to a positive number).
  // Skip commented lines.
  const exportPattern = /^\s*export\s+const\s+refreshFrequency\s*=\s*([^;]+);/i;
  const matchLine = lines.find(l => {
    const trimmed = l.text.trimStart();
    if (trimmed.startsWith("//") || trimmed.startsWith("/*")) return false;
    return exportPattern.test(l.text);
  });

  if (!matchLine) {
    issues.push({
      code: "WIDGET-REFRESH-001",
      line: 0,
      message:
        "Missing required export: export const refreshFrequency = <positive number in ms>; (e.g. 15000 for 15 seconds).",
    });
    return issues;
  }

  const match = matchLine.text.match(exportPattern);
  if (match) {
    const valueStr = match[1].trim();
    // Try to evaluate if it's a simple number or a const reference we can resolve
    let value: number | null = null;
    const numMatch = valueStr.match(/^(\d+)$/);
    if (numMatch) {
      value = parseInt(numMatch[1], 10);
    } else {
      // Check if it references a const defined earlier (e.g., REFRESH_MS)
      const constName = valueStr.match(/^[A-Z_][A-Z0-9_]*$/);
      if (constName) {
        const constLine = lines.find(l => {
          const trimmed = l.text.trimStart();
          if (trimmed.startsWith("//") || trimmed.startsWith("/*"))
            return false;
          return new RegExp(
            `^\\s*const\\s+${constName[0]}\\s*=\\s*(\\d+)\\s*[;,]?`
          ).test(l.text);
        });
        if (constLine) {
          const constMatch = constLine.text.match(
            new RegExp(`const\\s+${constName[0]}\\s*=\\s*(\\d+)`)
          );
          if (constMatch) value = parseInt(constMatch[1], 10);
        }
      }
    }

    if (value === null || value <= 0) {
      issues.push({
        code: "WIDGET-REFRESH-002",
        line: matchLine.line,
        message:
          "refreshFrequency must be a positive number (milliseconds). Use a literal like 15000 or a const like REFRESH_MS = 15000.",
        snippet: matchLine.text.trim(),
      });
    }
  }

  return issues;
}

/** Checks for default React component export (render function). */
function checkDefaultExport(
  lines: { line: number; text: string }[]
): WidgetValidationIssue[] {
  const issues: WidgetValidationIssue[] = [];

  // Look for: export default function render(...) { ... }
  // or: export default ({ output }) => { ... }
  // or: const render = ...; export default render;
  // Skip commented lines.
  const hasDefaultExport = lines.some(l => {
    const trimmed = l.text.trimStart();
    if (trimmed.startsWith("//") || trimmed.startsWith("/*")) return false;
    return /export\s+default\s+(function|const|\(|[{[])/.test(l.text);
  });

  if (!hasDefaultExport) {
    issues.push({
      code: "WIDGET-EXPORT-001",
      line: 0,
      message:
        "Missing default export. Widgets must export a default React component (render function) that receives { output } and returns JSX.",
    });
  }

  return issues;
}

/** Extracts metadata from widget header comments for the GitHub issue template. */
function extractMeta(lines: { line: number; text: string }[]): {
  name?: string;
  description?: string;
  installNote?: string;
} {
  let name: string | undefined;
  let description: string | undefined;
  let installNote: string | undefined;

  // Look for header comments like:
  // // Hive Activity — Übersicht widget (focused panel)
  // // Install: copy this file into ...
  // // Requires: a Hive dashboard and a read-only widget token ...
  for (const line of lines.slice(0, 30)) {
    const text = line.text.trim();
    if (text.startsWith("//") || text.startsWith("/*")) {
      const content = text
        .replace(/^\/\/\s*/, "")
        .replace(/^\/\*\s*/, "")
        .replace(/\s*\*\/$/, "");
      // First substantial comment line → name
      if (
        !name &&
        content.length > 3 &&
        !content.toLowerCase().startsWith("install:") &&
        !content.toLowerCase().startsWith("requires:")
      ) {
        name = content;
      }
      // Install line
      if (content.toLowerCase().startsWith("install:")) {
        installNote = content.slice("install:".length).trim();
      }
      // Description often follows name or is in Requires
      if (!description && content.toLowerCase().startsWith("requires:")) {
        description = content.slice("requires:".length).trim();
      }
    } else if (
      text &&
      !text.startsWith("const") &&
      !text.startsWith("export") &&
      !text.startsWith("function") &&
      !text.startsWith("let") &&
      !text.startsWith("var")
    ) {
      // Stop at first code line
      break;
    }
  }

  return { name, description, installNote };
}

/**
 * Validates a widget source string (plain text, no execution).
 * Returns all issues found; empty array means valid.
 */
export function validateWidgetSource(source: string): WidgetValidationResult {
  const lines = splitLines(source);
  const issues: WidgetValidationIssue[] = [];

  // 1. Required constants
  issues.push(...checkRequiredConstants(lines));

  // 2. refreshFrequency export
  issues.push(...checkRefreshFrequency(lines));

  // 3. Default export
  issues.push(...checkDefaultExport(lines));

  // 4. Per-line security checks
  for (const line of lines) {
    const trimmed = line.text.trim();
    if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("/*"))
      continue;

    const fetchIssue = checkNonHiveFetch(line);
    if (fetchIssue) issues.push(fetchIssue);

    const secretIssue = checkSecrets(line);
    if (secretIssue) issues.push(secretIssue);

    const xssIssue = checkDangerouslySetInnerHTML(line);
    if (xssIssue) issues.push(xssIssue);

    const evalIssue = checkEval(line);
    if (evalIssue) issues.push(evalIssue);
  }

  const meta = extractMeta(lines);

  return {
    valid: issues.length === 0,
    issues,
    meta: issues.length === 0 ? meta : undefined,
  };
}

/** Formats a single issue for display. */
export function formatWidgetIssue(issue: WidgetValidationIssue): string {
  const loc = issue.line > 0 ? `line ${issue.line}` : "unknown location";
  const snippet = issue.snippet ? ` — ${issue.snippet}` : "";
  return `${issue.code} ${loc}: ${issue.message}${snippet}`;
}

/**
 * Builds the GitHub new-issue URL for hivecommons/hive with the widget
 * submission template prefilled.
 */
export function buildWidgetIssueUrl(params: {
  title: string;
  body: string;
}): string {
  const base = "https://github.com/hivecommons/hive/issues/new";
  const searchParams = new URLSearchParams();
  searchParams.set("template", "widget_submission.yml");
  searchParams.set("title", params.title);
  // GitHub URL length limit is ~8000 chars for the whole URL.
  // If body is too long, we'll truncate and add a note.
  const maxBodyLength = 6000;
  let body = params.body;
  let truncated = false;
  if (body.length > maxBodyLength) {
    body =
      body.slice(0, maxBodyLength) +
      "\n\n---\n\n**[Source too long for URL — please attach the full .widget.jsx file in the issue after opening.]**";
    truncated = true;
  }
  searchParams.set("body", body);
  return `${base}?${searchParams.toString()}`;
}
