- The docs build now retries transient statuses and network errors when it
  fetches sibling project pages, as the Hive docs sync already did, and a
  required page that still fails reports the HTTP status it got.
