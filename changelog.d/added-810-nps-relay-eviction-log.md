- The NPS relay now logs an error-level `nps relay evicted unpulled entries`
  line with a `count` when a new submission pushes responses the hub has not
  pulled out of its 1000-entry window (hivecommons/docs#810). Before, those responses were dropped
  with no trace in the function log.
