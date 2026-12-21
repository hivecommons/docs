- Content-Security-Policy on the dynamically rendered pages (the skins
  storefront and the other `/[locale]` routes) now uses a per-request nonce
  instead of allowing `'unsafe-inline'` scripts, so an inline script injected
  through mirrored docs content can no longer execute even if it survives the
  HTML sanitizer (hivecommons/docs#916). The prerendered `/docs` pages keep
  the previous policy until they can carry nonces.
