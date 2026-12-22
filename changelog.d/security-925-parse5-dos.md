- Forced `parse5` to `>=8.1.1` via an npm override, closing the
  high-severity denial-of-service advisory GHSA-wp8c-jm64-5g84 in the
  production dependency tree (reached through `nextra` → `rehype-raw` →
  `hast-util-raw` and `rehype-parse` → `hast-util-from-html`). Malformed
  HTML with incorrectly paired low surrogates could previously crash page
  rendering and `next build`; the patched parser reports a parse error
  instead (hivecommons/docs#925).
