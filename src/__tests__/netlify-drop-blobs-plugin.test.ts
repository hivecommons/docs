// Guards the build plugin that keeps deploy previews away from the Netlify
// Blobs upload, which fails the whole build with a 403 (hivecommons/docs#871).
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import * as plugin from "../../netlify/plugins/drop-blobs/index.mjs";

const REPO_ROOT = join(__dirname, "..", "..");
const PLUGIN = join(REPO_ROOT, "netlify/plugins/drop-blobs/index.mjs");
const read = (file: string) => readFileSync(join(REPO_ROOT, file), "utf8");

// The directories the production workflow deletes for the same reason.
const BLOB_DIRS =
  read(".github/workflows/deploy-production.yml")
    .match(/rm -rf \\\n((?:\s+\.netlify\/\S+(?: \\)?\n)+)/)?.[1]
    .match(/\.netlify\/[^\s\\]+/g) ?? [];

// Runs the handler as Netlify does: in a child process, from the site root.
function runPlugin(cwd: string) {
  const script = `const { onPostBuild } = await import(${JSON.stringify(pathToFileURL(PLUGIN).href)}); await onPostBuild();`;
  return spawnSync(
    process.execPath,
    ["--input-type=module", "--eval", script],
    { cwd, encoding: "utf8" }
  );
}

describe("drop-blobs Netlify build plugin", () => {
  it("deletes what the production workflow deletes and nothing else", () => {
    expect(BLOB_DIRS).toHaveLength(3);
    const site = mkdtempSync(join(tmpdir(), "drop-blobs-"));
    try {
      for (const dir of [...BLOB_DIRS, ".netlify/static"]) {
        mkdirSync(join(site, dir, "deploy"), { recursive: true });
        writeFileSync(join(site, dir, "deploy", "entry"), "x");
      }
      const res = runPlugin(site);
      expect(res.stderr).toBe("");
      expect(res.status).toBe(0);
      expect(BLOB_DIRS.filter(dir => existsSync(join(site, dir)))).toEqual([]);
      expect(existsSync(join(site, ".netlify/static/deploy/entry"))).toBe(true);
      // Nothing left to delete is not an error.
      expect(runPlugin(site).status).toBe(0);
    } finally {
      rmSync(site, { recursive: true, force: true });
    }
  });

  it("exports only build events, because Netlify rejects anything else", () => {
    expect(Object.keys(plugin)).toEqual(["onPostBuild"]);
  });

  it("is enabled for deploy previews only", () => {
    const toml = read("netlify.toml");
    expect(toml).toMatch(
      /^\[\[context\.deploy-preview\.plugins\]\]\n\s+package = "\.\/netlify\/plugins\/drop-blobs"$/m
    );
    expect(toml.match(/plugins\/drop-blobs"/g)).toHaveLength(1);
  });
});
