- The navbar search (Ctrl+K) now shows "Search is temporarily unavailable."
  when the `/api/search` request fails, instead of reporting "No results
  found … check spelling" for what is a backend outage — the same message the
  404 page's search already shows (hivecommons/docs#1109).
