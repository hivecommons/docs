import type { NextConfig } from "next";
import nextra from "nextra";

import createNextIntlPlugin from "next-intl/plugin";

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
  // Ship the docs pages compiled by scripts/compile-docs.ts with the server.
  // Without them every /docs request compiles its markdown again, which took
  // up to 15 seconds per page (hivecommons/docs#1079).
  outputFileTracingIncludes: {
    "/docs/**": ["./compiled-docs/**/*"],
  },
  pageExtensions: ["js", "jsx", "ts", "tsx", "md", "mdx"],
  // Do not advertise the framework on every response (x-powered-by).
  poweredByHeader: false,
  async headers() {
    // Content-Security-Policy is deliberately not set here. src/proxy.ts owns
    // it for every HTML route, /docs included (hivecommons/docs#916, #922),
    // with a per-request nonce; src/lib/csp.ts builds the policy and explains
    // each directive. A second header from this file would be enforced
    // alongside the proxy's (the browser intersects them), and without the
    // nonce it would block hydration.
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

// Note: Route-level exclusion is handled in src/proxy.ts (/docs skips the i18n middleware)
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(configWithNextra);
