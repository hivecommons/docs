- The ESLint gate now blocks: `npm run lint` runs with `--max-warnings 0`, so
  warn-severity rules (`no-explicit-any`, `no-unused-vars`, a11y, …) fail the
  check instead of accumulating silently — the warning count had drifted from
  14 to 68 with nothing surfacing it. The 68 existing warnings are cleared in
  the same change: unused imports and stale `eslint-disable` directives
  removed, and narrow allowances documented in `eslint.config.mjs` for test
  mocks, the navbar's hover-dropdown/backdrop chrome, and `<img>` uses the
  Next.js image optimizer cannot serve (hivecommons/docs#1050).
