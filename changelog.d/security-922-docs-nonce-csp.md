- The `/docs` pages now use the same per-request nonce
  Content-Security-Policy as the rest of the site instead of allowing
  `'unsafe-inline'` scripts, so an inline script injected through mirrored docs
  content can no longer execute even if it survives the HTML sanitizer
  (hivecommons/docs#922). These pages are now rendered on demand rather than
  prerendered.
- The theme script on the skins storefront and the other `/[locale]` pages now
  carries the CSP nonce; it was blocked since the nonce policy was introduced.
