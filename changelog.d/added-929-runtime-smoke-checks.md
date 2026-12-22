- The API routes and generated endpoints now get runtime coverage: the PR
  build workflow serves the production build with `next start` and asserts
  `/api/healthz`, `/sitemap.xml`, `/robots.txt`, `/api/search` and
  `/api/metrics` answer before merge, and the post-deploy smoke check asserts
  the same routes on the production host before a deploy counts as healthy
  (hivecommons/docs#929). A regression that only shows up when the routes run
  inside the real server runtime now fails CI instead of surfacing as
  user-facing breakage.
