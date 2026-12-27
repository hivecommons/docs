- A production deploy that keeps committed content because a docs sync step
  failed (exited non-zero) now shows a `Docs sync fell back` warning
  annotation on the Actions run, instead of only a line in the build log.
  Syncs that catch their own failure and exit 0 still fall back without an
  annotation, so a run without one is not proof the content is fresh.
