- The docs build no longer fails when raw.githubusercontent.com briefly
  answers a prebuild sync fetch with a transient 503 (hivecommons/docs#975).
  The Hive docs sync now retries transient statuses and network errors twice
  with a short backoff before failing; real outages and 404s still fail the
  build as before.
