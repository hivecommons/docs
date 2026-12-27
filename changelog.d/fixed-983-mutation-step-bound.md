- The advisory Mutation workflow can no longer block a merge by timing out: the
  Stryker step has its own 20-minute bound and is `continue-on-error`, so the
  job concludes success and reports `mutation score not measured` as a warning
  and in the job summary. Pull requests now mutate only the changed line ranges
  (hivecommons/docs#983). Previously a run cancelled by the job timeout left a
  cancelled check that the merge automation counted as failed.
