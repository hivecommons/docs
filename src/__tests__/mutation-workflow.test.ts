import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// mutation.yml turns the changed source files into a comma-separated
// --mutate list. A bracketed route folder such as [...path] must reach
// Stryker as a `*` glob: npm run quotes arguments that contain `*` but not
// ones that contain only `[`, so the old `[&]` escape was shell-expanded back
// to the literal path and Stryker matched no file (#969).
const workflow = readFileSync(
  join(__dirname, "../../.github/workflows/mutation.yml"),
  "utf8"
);

describe("mutation.yml bracketed route folders", () => {
  it("maps bracket segments to a * glob", () => {
    expect(workflow).toContain(
      "            | sed 's/\\[[^]]*\\]/*/g' | paste -sd, -)\n"
    );
  });

  it("no longer uses the bracket escape that npm run undoes", () => {
    expect(workflow).not.toContain("sed 's/[][]/[&]/g'");
  });
});
