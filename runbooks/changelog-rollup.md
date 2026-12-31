# Rolling up the changelog

Use this when the Vitest gate fails on "are rolled up into CHANGELOG.md
before reaching" — more than 25 unconsumed fragments have accumulated in
`changelog.d/` — or when the public change record in `CHANGELOG.md` should be
brought up to date, for example to label what a given production deploy
shipped.

Every user-visible PR lands one fragment under `changelog.d/`, and nothing
publishes them until a roll-up assembles them into a dated Keep-a-Changelog
section of the root `CHANGELOG.md` and deletes the fragments it consumed
(hivecommons/docs#1019). Without this step the record users see falls behind
the changes that ship.

## Roll the fragments up

1. From a checkout of `main`, preview the result first:

   ```sh
   npm run rollup-changelog -- --dry-run
   ```

   prints the section that would be written and the fragments that would be
   deleted, and changes nothing.

2. Run it for real:

   ```sh
   npm run rollup-changelog
   ```

   The section is titled with today's date (`## [2026-12-30]`). Pass
   `-- --date 2026-01-02` for another date, or `-- --title "..."` to label the
   section (for example `-- --title "2026-01-02 — initial roll-up"`).
   Fragments group under Keep-a-Changelog headings (`### Added`, `### Fixed`,
   …) by filename prefix, and each category lists its fragments by filename.

3. Commit the result — the new `CHANGELOG.md` section plus the deleted
   fragment files — with a DCO signature (`git commit -s`) and open a PR.
   `git add -A changelog.d CHANGELOG.md` picks up both halves; the deletions
   are part of the change.

4. `npm test` must pass, which includes the fragment-count gate going green
   again.

## The roll-up refuses to run

`npm run rollup-changelog` exits non-zero and names the offending fragment
files: a fragment with an unknown filename prefix or a prose (non-bullet)
body would be dropped or mis-sectioned. Those same names fail `npm test`'s
format check; fix the fragment files (see `changelog.d/README.md`) rather
than editing `CHANGELOG.md` by hand.

## Interrupted roll-up

If `npm run rollup-changelog` is interrupted after writing `CHANGELOG.md`
and before deleting every consumed `changelog.d/` fragment (for example,
because a fragment file was locked or read-only so `rmSync` failed):

1. Fix whatever prevented the deletion (for example, close the editor lock
   or restore write permissions on the surviving `changelog.d/` file).
2. Run `npm run rollup-changelog` again with the same `--date` or `--title`
   (or no flags if it is still the same UTC date).

The roll-up is restartable: when `CHANGELOG.md` already has a `## [<title>]`
section matching the target title, it merges any missing categories and
bullets into that section instead of inserting a duplicate section, then
deletes the surviving fragments.

## The gate keeps failing

- Do not hand-edit `CHANGELOG.md` to work around the gate: it counts
  `changelog.d/` entries, not changelog lines. Run the roll-up.
- If `npm test` still fails after the roll-up merged, check that the PR
  included the fragment deletions, not only `CHANGELOG.md`.
