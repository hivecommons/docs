import { describe, expect, it, vi } from "vitest";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest, NextResponse } from "next/server";

vi.mock("next-intl/middleware", () => ({
  default: () => (request: NextRequest) => {
    const url = request.nextUrl.clone();
    if (!url.pathname.match(/^\/(en|hi|ja|es|de|fr|it|SC|zh-TW|pt)(?:\/|$)/)) {
      url.pathname = `/en${url.pathname}`;
    }
    return NextResponse.rewrite(url);
  },
}));

const { config, proxy } = await import("../proxy");

function request(pathname: string) {
  return new NextRequest(new URL(pathname, "https://docs.hivecommons.dev"));
}

describe("proxy", () => {
  it("redirects the site root to the docs landing page without permanent caching", () => {
    const response = proxy(request("/"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://docs.hivecommons.dev/docs"
    );
  });

  it("redirects localized docs paths to canonical unlocalized docs paths", () => {
    const response = proxy(request("/es/docs/architecture?tab=install"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://docs.hivecommons.dev/docs/architecture?tab=install"
    );
  });

  it("redirects exact localized docs landing paths to the canonical docs landing path", () => {
    const response = proxy(request("/en/docs"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://docs.hivecommons.dev/docs"
    );
  });

  it("handles uppercase and region locales when canonicalizing docs paths", () => {
    expect(proxy(request("/SC/docs/readme")).headers.get("location")).toBe(
      "https://docs.hivecommons.dev/docs/readme"
    );
    expect(proxy(request("/zh-TW/docs/readme")).headers.get("location")).toBe(
      "https://docs.hivecommons.dev/docs/readme"
    );
  });

  it("redirects region-qualified docs locales to canonical docs paths", () => {
    const response = proxy(request("/pt-BR/docs/hive/setup"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://docs.hivecommons.dev/docs/hive/setup"
    );
  });

  it("does not treat three-letter prefixes as localized docs URLs", () => {
    const response = proxy(request("/abc/docs/page"));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://docs.hivecommons.dev/en/abc/docs/page"
    );
    expect(response.headers.get("location")).toBeNull();
  });

  it("keeps non-doc localized pages in the i18n middleware flow", () => {
    const response = proxy(request("/es/community"));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://docs.hivecommons.dev/es/community"
    );
    expect(response.headers.get("location")).toBeNull();
  });

  it("rewrites unlocalized pages through the default locale middleware", () => {
    const response = proxy(request("/community"));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://docs.hivecommons.dev/en/community"
    );
    expect(response.headers.get("location")).toBeNull();
  });

  it("serves the skins storefront at its bare canonical URL", () => {
    // hive.hivecommons.dev/skins redirects to docs.hivecommons.dev/skins, so
    // the storefront must answer there directly, not bounce to /en/skins
    // (RFC hivecommons/hive#22969 §10).
    const response = proxy(request("/skins"));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://docs.hivecommons.dev/en/skins"
    );
    expect(response.headers.get("location")).toBeNull();
  });

  it("keeps deep skins storefront paths on the bare URL", () => {
    const response = proxy(
      request("/skins/clubanderson/honey-amp?sort=top#reviews")
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://docs.hivecommons.dev/en/skins/clubanderson/honey-amp?sort=top#reviews"
    );
  });

  it("does not rewrite locale-prefixed skins paths a second time", () => {
    const response = proxy(request("/de/skins"));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://docs.hivecommons.dev/de/skins"
    );
  });

  it("runs on docs pages but not on API, Next.js asset, or file-extension paths", () => {
    expect(config.matcher).toEqual([
      "/((?!docs|api|_next|_vercel|code|.*\\..*).*)",
      "/",
      "/docs/:path*",
      "/skins/:owner/:slug/v/:version",
      "/:locale/skins/:owner/:slug/v/:version",
    ]);
  });

  it("matches pinned skin version paths but not files under public/skins (#938)", () => {
    const matches = (url: string) =>
      unstable_doesMiddlewareMatch({ config, nextConfig: {}, url });

    for (const pathname of [
      "/skins/owner/slug/v/1.0.0",
      "/skins/owner/slug/v/1.0.0-rc.1+build.5",
      "/en/skins/owner/slug/v/1.0.0",
      "/zh-TW/skins/owner/slug/v/1.0.0",
    ]) {
      expect(matches(pathname), pathname).toBe(true);
    }
    for (const pathname of ["/skins/widgets/cost.svg", "/favicon.ico"]) {
      expect(matches(pathname), pathname).toBe(false);
    }
  });

  it("rewrites pinned skin version paths to the default locale with the nonce policy (#938)", () => {
    const response = proxy(request("/skins/owner/slug/v/1.0.0"));

    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://docs.hivecommons.dev/en/skins/owner/slug/v/1.0.0"
    );
    expect(response.headers.get("content-security-policy")).toContain(
      "'nonce-"
    );
  });
});

// The nonce-based CSP the proxy emits on every route it covers (#916). These
// routes are server-rendered on demand, so their inline scripts can carry a per-request nonce; the regression
// the issue asks for is that the emitted policy contains a nonce and that
// script-src no longer allows 'unsafe-inline'.
describe("proxy Content-Security-Policy (#916)", () => {
  function scriptSrc(headerValue: string | null): string[] {
    expect(headerValue, "a Content-Security-Policy header").toBeTruthy();
    const directive = headerValue!
      .split(";")
      .map(d => d.trim())
      .find(d => d.startsWith("script-src"))!;
    return directive.split(/\s+/).slice(1);
  }

  it("emits a nonce policy without 'unsafe-inline' in script-src on /", () => {
    const response = proxy(request("/"));
    const sources = scriptSrc(response.headers.get("content-security-policy"));
    expect(sources.some(s => /^'nonce-/.test(s))).toBe(true);
    expect(sources).not.toContain("'unsafe-inline'");
    // style-src keeps 'unsafe-inline' (Tailwind/Mermaid; separate concern).
    const styleSrc = response.headers
      .get("content-security-policy")!
      .split(";")
      .map(d => d.trim())
      .find(d => d.startsWith("style-src"))!;
    expect(styleSrc).toContain("'unsafe-inline'");
  });

  it("emits the same nonce policy on every response, redirects included", () => {
    for (const pathname of ["/es/docs/readme", "/community", "/skins"]) {
      const response = proxy(request(pathname));
      const sources = scriptSrc(
        response.headers.get("content-security-policy")
      );
      expect(sources.some(s => /^'nonce-/.test(s))).toBe(true);
      expect(sources).not.toContain("'unsafe-inline'");
    }
  });

  it("serves canonical docs paths in place with the nonce policy (#922)", () => {
    for (const pathname of ["/docs", "/docs/hive/overview/introduction"]) {
      const req = request(pathname);
      const response = proxy(req);
      expect(response.headers.get("x-middleware-next"), pathname).toBe("1");
      expect(response.headers.get("location"), pathname).toBeNull();
      const sources = scriptSrc(
        response.headers.get("content-security-policy")
      );
      const nonce = req.headers.get("x-nonce");
      expect(sources, pathname).toContain(`'nonce-${nonce}'`);
      expect(sources, pathname).not.toContain("'unsafe-inline'");
      // The renderer must receive the nonce too, or hydration is blocked.
      expect(response.headers.get("x-middleware-request-x-nonce")).toBe(nonce);
      expect(
        response.headers.get("x-middleware-request-content-security-policy")
      ).toBe(response.headers.get("content-security-policy"));
    }
  });

  it("uses a fresh nonce per request", () => {
    const first = proxy(request("/community"));
    const second = proxy(request("/community"));
    const nonceOf = (res: ReturnType<typeof proxy>) =>
      scriptSrc(res.headers.get("content-security-policy")).find(s =>
        /^'nonce-/.test(s)
      );
    expect(nonceOf(first)).not.toBe(nonceOf(second));
  });

  it("forwards the nonce to the renderer via the x-nonce and CSP request headers", () => {
    // Next.js reads the nonce back out of the request's
    // Content-Security-Policy header and stamps it on its own inline
    // hydration scripts; user code (the GA bootstrap) reads x-nonce.
    const req = request("/community");
    const response = proxy(req);
    const csp = req.headers.get("content-security-policy")!;
    const nonce = scriptSrc(csp).find(s => /^'nonce-/.test(s));
    expect(req.headers.get("x-nonce")).toBe(nonce!.slice("'nonce-".length, -1));
    // The request policy is the same one set on the response.
    expect(response.headers.get("content-security-policy")).toBe(csp);
  });

  it("adds the hub origin to frame-src and connect-src on storefront paths only (#833)", () => {
    const hub = "https://hive.hivecommons.dev";
    const directiveOf = (value: string, name: string) =>
      value
        .split(";")
        .map(d => d.trim())
        .find(d => d.startsWith(`${name} `))!;

    for (const pathname of ["/skins", "/skins/owner/slug", "/de/skins"]) {
      const value = proxy(request(pathname)).headers.get(
        "content-security-policy"
      )!;
      expect(directiveOf(value, "frame-src"), pathname).toContain(hub);
      expect(directiveOf(value, "connect-src"), pathname).toContain(hub);
    }

    for (const pathname of ["/community", "/en", "/es/docs/readme"]) {
      const value = proxy(request(pathname)).headers.get(
        "content-security-policy"
      )!;
      expect(directiveOf(value, "frame-src"), pathname).not.toContain(hub);
      expect(directiveOf(value, "connect-src"), pathname).not.toContain(hub);
    }
  });

  it("forwards the nonce request headers on the bare /skins rewrite", () => {
    const req = request("/skins/owner/slug");
    const response = proxy(req);
    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://docs.hivecommons.dev/en/skins/owner/slug"
    );
    // The rewrite must carry the augmented request headers through to the
    // renderer (x-middleware-override-headers is the mechanism Next.js uses
    // to apply middleware request headers to the render), or the nonce never
    // reaches the storefront's inline scripts.
    expect(req.headers.get("x-nonce")).toMatch(/^[A-Za-z0-9+/_-]+$/);
    expect(req.headers.get("content-security-policy")).toContain(
      `'nonce-${req.headers.get("x-nonce")}'`
    );
    const overridden = response.headers.get("x-middleware-override-headers");
    expect(overridden).toContain("x-nonce");
    expect(overridden).toContain("content-security-policy");
    expect(response.headers.get("x-middleware-request-x-nonce")).toBe(
      req.headers.get("x-nonce")
    );
  });
});

describe("hivecommons.si host mapping", () => {
  function siRequest(url: string) {
    return new NextRequest(new URL(url, "https://hivecommons.si"));
  }

  it("sends the apex to the website", () => {
    const response = proxy(siRequest("/"));

    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("https://hivecommons.dev/");
  });

  it("sends website paths to hivecommons.dev with the query string intact", () => {
    const response = proxy(siRequest("/credits?ref=x"));

    expect(response.headers.get("location")).toBe(
      "https://hivecommons.dev/credits?ref=x"
    );
  });

  it("treats www.hivecommons.si like the apex", () => {
    const response = proxy(
      new NextRequest(new URL("https://www.hivecommons.si/credits"))
    );

    expect(response.headers.get("location")).toBe(
      "https://hivecommons.dev/credits"
    );
  });

  it.each(["//evil%2Ecom/x", "//evil%E3%80%82com/x", "//localhost/x"])(
    "never takes the redirect host from the path %s",
    path => {
      const response = proxy(new NextRequest(`https://hivecommons.si${path}`));

      expect(response.headers.get("location")).toBe(
        `https://hivecommons.dev${path}`
      );
    }
  );

  it("leaves the .dev hosts alone", () => {
    const response = proxy(request("/credits"));

    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://docs.hivecommons.dev/en/credits"
    );
  });
});
