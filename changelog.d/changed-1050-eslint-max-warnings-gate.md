- The ESLint gate now fails on any warning: `npm run lint` runs with
  `--max-warnings 0`, taking the interim `--max-warnings 68` ratchet from
  hivecommons/docs#1059 to zero by clearing the 68 warnings it still allowed —
  stale `eslint-disable` directives and unused imports removed,
  `no-explicit-any` turned off for `src/__tests__/**` test doubles, and the
  intentional `<img>` uses and hover-only dropdown wrappers now carry inline
  disables that state the reason (hivecommons/docs#1050).
