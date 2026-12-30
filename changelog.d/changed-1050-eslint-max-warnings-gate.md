- The ESLint gate now fails on warnings, not only errors: `npm run lint` runs
  with `--max-warnings 0`, so warn-severity rules (`no-explicit-any`,
  `no-img-element`, the jsx-a11y rules, …) block a PR exactly like errors
  (hivecommons/docs#1050). The 68 warnings that had accumulated on `main` are
  cleared — stale `eslint-disable` directives and unused imports removed,
  `no-explicit-any` turned off for `src/__tests__/**` test doubles, and the
  intentional `<img>` uses and hover-only dropdown wrappers now carry inline
  disables that state the reason.
