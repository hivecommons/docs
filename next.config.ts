import type { NextConfig } from "next";
import nextra from "nextra";

import createNextIntlPlugin from "next-intl/plugin";

import { locales } from "./src/i18n/settings";
import { KAPA_CSP_SOURCES, getKapaWebsiteId } from "./src/lib/kapa";

// The hub host the /skins/* storefront embeds (skin preview iframe) and
// calls (marketplace session and mutations) — the hub's own CSP allows this
// origin with credentials for those routes.
const SKINS_HUB_ORIGIN = "https://hive.hivecommons.dev";

// The storefront is served both at bare /skins/* (src/proxy.ts rewrites it to
// /en/skins/*) and at every locale-prefixed /<locale>/skins/*, which the proxy
// passes through untouched (localePrefix "always"). The CSP override must
// cover both forms, so the locale segment is optional and limited to the
// configured locales.
const SKINS_SOURCE = `/:locale(${locales.join("|")})?/skins/:path*`;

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
    // Content-Security-Policy for the docs site.
    // - default-src 'self': blocks all unlisted resource types by default.
    // - script-src includes 'unsafe-inline' because Next.js/Nextra inject
    //   inline <script> tags for hydration and i18n. A nonce-based CSP is
    //   preferable long-term; 'unsafe-inline' is the pragmatic starting point
    //   that does not break existing functionality. 'unsafe-eval' is excluded
    //   (not needed by any current dependency). 'wasm-unsafe-eval' allows
    //   the Mermaid WASM renderer.
    // - style-src 'unsafe-inline': required by Tailwind CSS and the inline
    //   <style> blocks Mermaid injects into rendered SVGs.
    // - img-src includes data: for base64-encoded diagrams and blob: for
    //   canvas snapshots; https: covers external avatars/badges in docs content.
    // - connect-src covers the docs search API, GitHub API (version data),
    //   img.shields.io (navbar GitHub stats, useGithubStats.ts), the production
    //   docs host (shared.json fetched on preview deploys), and analytics
    //   (incl. regional collect endpoints).
    // - worker-src blob: is required by the Mermaid diagram renderer.
    // - frame-ancestors 'none' replaces X-Frame-Options: DENY (equivalent
    //   but CSP-native; X-Frame-Options kept for older browser compat).
    // - The Kapa "Ask AI" widget hosts (script-src, connect-src, frame-src)
    //   are appended only when NEXT_PUBLIC_KAPA_WEBSITE_ID is set at build
    //   time; without it the policy is unchanged. See src/lib/kapa.ts.
    // - Under /skins/* and /<locale>/skins/* only, frame-src and connect-src
    //   also allow https://hive.hivecommons.dev so the skins storefront can
    //   embed the hub's read-only skin preview in an iframe and call the
    //   marketplace API from the browser (session, votes, ratings, publish — RFC
    //   hivecommons/hive#22969 §10, hivecommons/docs#833, #836-#840). Every
    //   other directive is the site-wide policy; the rule below overrides
    //   the CSP header for those paths only (Next.js applies the last
    //   matching header per key).
    const kapa = getKapaWebsiteId() ? KAPA_CSP_SOURCES : undefined;
    const extra = (directive: keyof typeof KAPA_CSP_SOURCES) =>
      kapa ? ` ${kapa[directive].join(" ")}` : "";
    const buildCsp = (
      frameSrcExtra: string[] = [],
      connectSrcExtra: string[] = []
    ) =>
      [
        "default-src 'self'",
        `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com${extra("script-src")}`,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob: https:",
        "font-src 'self' data:",
        `connect-src 'self' https://api.github.com https://img.shields.io https://docs.hivecommons.dev https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com${extra("connect-src")}${connectSrcExtra.map(src => ` ${src}`).join("")}`,
        "worker-src blob:",
        `frame-src https://www.youtube-nocookie.com${extra("frame-src")}${frameSrcExtra.map(src => ` ${src}`).join("")}`,
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join("; ");
    const csp = buildCsp();
    const skinsCsp = buildCsp([SKINS_HUB_ORIGIN], [SKINS_HUB_ORIGIN]);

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
          { key: "Content-Security-Policy", value: csp },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
        ],
      },
      {
        source: SKINS_SOURCE,
        headers: [{ key: "Content-Security-Policy", value: skinsCsp }],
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
