- `npm run lint` now fails when ESLint reports more than 68 warnings
  (`--max-warnings 68`), so warn-severity rules can no longer accumulate
  unnoticed; lower the cap as existing warnings are fixed
  (hivecommons/docs#1050).
