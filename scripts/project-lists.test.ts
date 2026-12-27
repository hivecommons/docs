import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The README project list, the community intro Projects table and llms.txt
// each name the Hive Commons projects. A project added to one and not the
// others stays invisible to readers who start from the other two.
const root = join(__dirname, "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");

const readme = read("README.md");
const intro = read("docs/content/community/what-is-hive-commons.md");
const llms = read("public/llms.txt");

const readmeRepos = [
  ...readme.matchAll(
    /^- \*\*\[[^\]]+\]\((https:\/\/github\.com\/hivecommons\/[a-z0-9-]+)\)\*\*/gm
  ),
].map(m => m[1]);

// Projects without a page on this site are linked by repository.
const repoOnly = ["forager", "quorum-companion"].map(
  name => `https://github.com/hivecommons/${name}`
);

describe("Hive Commons project lists", () => {
  it("README lists the projects", () => {
    expect(readmeRepos).toContain("https://github.com/hivecommons/quorum");
  });

  it.each(readmeRepos)("community intro Projects table links %s", repo => {
    expect(intro).toContain(`](${repo})`);
  });

  it.each(repoOnly)("README and llms.txt link %s", repo => {
    expect(readmeRepos).toContain(repo);
    expect(llms).toContain(`](${repo})`);
  });

  it.each([
    ["Buzzsaw", "buzzsaw"],
    ["Quorum", "quorum"],
  ])("llms.txt names %s and links its docs section", (name, id) => {
    expect(llms).toContain("Spektacular, Buzzsaw and Quorum");
    expect(llms).toContain(
      `- [${name}](https://docs.hivecommons.dev/docs/${id}/overview/introduction):`
    );
  });
});
