- The GitHub Agentic Workflows reference (`.github/aw/github-agentic-workflows.md`)
  renders as documentation again: a stray four-backtick fence swallowed 374
  lines of the `jobs:`, `engine:` and `safe-outputs:` schema reference into one
  unlabeled code block (hivecommons/docs#1073).
- `npm run lint:md` and the Markdown Lint workflow now also cover
  `.github/**/*.md`, so markdown under `.github/` is checked by the same
  markdown lint as the rest of the repository and this corruption class is
  caught before merge (hivecommons/docs#1073).
