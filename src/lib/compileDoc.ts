/**
 * Turns one markdown file from docs/content into the function body that
 * nextra's evaluate() runs.
 *
 * Shared by the docs page and scripts/compile-docs.ts, so the copy compiled at
 * build time and the one the page would compile itself cannot differ. The
 * result depends only on the file's text and its path under docs/content.
 */
import path from "path";
import { CURRENT_VERSION } from "@/config/versions";
import { escapeStrayBraces } from "./escapeStrayBraces";
import { remarkStripMdxJs } from "./remarkStripMdxJs";
import { rewriteRelativeDocLinks } from "./rewriteDocLinks";
import { rewriteRelativeImagePaths } from "./rewriteImagePaths";
import { removeCommentPatterns, sanitizeHtmlForMdx } from "./sanitizeHtml";

// Template variables substituted into docs content; also the source of truth
// for the macro allowlist in the docs-content double-brace test.
export function templateVariables(): Record<string, string> {
  return {
    "config.ks_branch": "main",
    "config.ks_tag": `v${CURRENT_VERSION.replace(/^v/, "")}`,
    "config.ks_latest_release": CURRENT_VERSION,
    "config.ks_latest_regular_release": CURRENT_VERSION,
    "config.docs_url": "https://docs.hivecommons.dev",
    "config.repo_url": "https://github.com/hivecommons/hive",
    "config.site_url": "https://docs.hivecommons.dev",
  };
}

function replaceTemplateVariables(content: string): string {
  let result = content;
  for (const [key, value] of Object.entries(templateVariables())) {
    result = result.replace(
      new RegExp(`\\{\\{\\s*${key.replace(".", "\\.")}\\s*\\}\\}`, "g"),
      value
    );
  }
  return result;
}

/**
 * Applies the text passes that run before the MDX compiler. `file` is the
 * source file's path relative to docs/content; relative images and links
 * resolve against its directory.
 */
export function prepareDocSource(source: string, file: string): string {
  const dir = path.posix.dirname(file);
  const baseDir = dir === "." ? "" : dir;
  let content = replaceTemplateVariables(source);
  content = rewriteRelativeImagePaths(content, baseDir);
  // Relative doc links 404 at nav-alias routes; make them root-absolute.
  content = rewriteRelativeDocLinks(content, baseDir);
  content = removeCommentPatterns(content);
  return sanitizeHtmlForMdx(content);
}

/** Compiles the output of {@link prepareDocSource}. Throws on invalid MDX. */
export async function compileDocSource(content: string): Promise<string> {
  // Loaded on use: a page served from its build-time copy never needs it, and
  // nextra exports it for import() only, which scripts/ (CommonJS) relies on.
  const { compileMdx } = await import("nextra/compile");
  return compileMdx(escapeStrayBraces(content), {
    mdxOptions: {
      // Content is synced from other repositories; never let it ship
      // JavaScript (ESM, {expressions}, JSX attribute expressions) into
      // the component that evaluate() runs.
      remarkPlugins: [remarkStripMdxJs],
      rehypePlugins: [],
    },
  });
}
