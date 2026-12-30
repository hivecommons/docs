// Drives the CLI entry of scripts/rollup-changelog.ts IN PROCESS, the way an
// operator invokes it (`npm run rollup-changelog -- --dry-run`). The module
// sets process.exitCode only when process.argv[1] is its own path, so the case
// sets process.argv, vi.resetModules() + dynamic import() to re-run the
// top-level code. --dry-run is required: a real run would rewrite the
// repository's CHANGELOG.md and delete its changelog.d/ fragments.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const scriptPath = path.join(repoRoot, "scripts", "rollup-changelog.ts");

describe("rollup-changelog CLI entry", () => {
  it("runs --dry-run against the repository's own fragments and exits 0", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const argv = process.argv;
    const exitCode = process.exitCode;
    process.argv = [process.execPath, scriptPath, "--dry-run"];
    process.exitCode = undefined;
    try {
      vi.resetModules();
      await import("./rollup-changelog");
      // 0 pending fragments logs "No fragments to roll up" instead; both exit 0.
      expect(process.exitCode).toBe(0);
      expect(log).toHaveBeenCalled();
    } finally {
      process.argv = argv;
      process.exitCode = exitCode;
      log.mockRestore();
    }
  });
});
