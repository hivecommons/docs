- Docs pages now declare their own canonical URL, `og:url` and title instead
  of inheriting `/docs` (which only redirects) and the generic site title.
  Flat and navigation-alias routes for the same file share one canonical, the
  URL `sitemap.xml` lists; the integrations page stays at
  `/docs/hive/integrations`, which the sitemap now lists instead of its nav
  alias.
