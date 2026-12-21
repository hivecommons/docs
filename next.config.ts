import type { NextConfig } from "next";
import nextra from "nextra";

import createNextIntlPlugin from "next-intl/plugin";

import { buildCsp } from "./src/lib/csp";

const withNextra = nextra({
  latex: true,
  search: {
    codeblocks: false,
  },
});

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  experimental: {
    optimizePackageImports: ["@/components"],
  },
  pageExtensions: ["js", "jsx", "ts", "tsx", "md", "mdx"],
  // Do not advertise the framework on every response (x-powered-by).
  poweredByHeader: false,
  async headers() {
    // Content-Security-Policy ownership is split by rendering mode
    // (hivecommons/docs#916, construction in src/lib/csp.ts):
    //
    // - The /docs pages are prerendered at build time, so their inline
    //   hydration scripts cannot carry a per-request nonce; they keep this
    //   static policy, whose script-src allows 'unsafe-inline'.
    // - Every other HTML route (the /[locale] tree, including the /skins
    //   storefront) is covered by src/proxy.ts, which emits the same policy
    //   with a per-request nonce instead of 'unsafe-inline'. The proxy also
    //   owns the /skins/* frame-src/connect-src widening for the hub origin,
    //   so no CSP is set here for those paths: a second header from this
    //   file would be enforced alongside the proxy's (the browser intersects
    //   them), and the nonce allowance would be lost.
    //
    // The remaining headers below apply site-wide. See src/lib/csp.ts for the
    // directive-by-directive rationale (default-src fail-closed, no
    // 'unsafe-eval', 'wasm-unsafe-eval' for the Mermaid WASM renderer,
    // style-src 'unsafe-inline' for Tailwind and Mermaid's inline <style>
    // blocks, and the Kapa widget hosts appended only when
    // NEXT_PUBLIC_KAPA_WEBSITE_ID is set at build time).
    const docsCsp = buildCsp();

    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
        ],
      },
      {
        source: "/docs",
        headers: [{ key: "Content-Security-Policy", value: docsCsp }],
      },
      {
        source: "/docs/:path*",
        headers: [{ key: "Content-Security-Policy", value: docsCsp }],
      },
    ];
  },
  async rewrites() {
    return [
      {
        // Serve docs images from docs/content folder
        source: "/docs-images/:path*",
        destination: "/api/docs-image/:path*",
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/code",
        destination: "https://github.com/hivecommons",
        permanent: true,
      },
    ];
  },
};

const configWithNextra = withNextra(nextConfig);

// Note: Route-level exclusion is handled in src/proxy.ts (matcher excludes /docs)
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(configWithNextra);
