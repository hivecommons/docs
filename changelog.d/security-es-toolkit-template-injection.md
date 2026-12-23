- Forced `es-toolkit` to `>=1.53.1` via an npm override, closing the
  high-severity advisory GHSA-mc5p-3gj7-h877 (`compat`/`template` compile
  attacker-controlled options into executable source) in the production
  dependency tree, reached through `@theguild/remark-mermaid` → `mermaid`.
  The locked 1.50.0 sat inside the affected `>=1.26.0 <1.53.1` range; the
  tree now resolves 1.54.0 and both audit gates (production and development)
  report zero advisories.
