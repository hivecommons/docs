// Unit coverage for src/lib/csp.ts — the single place the site's
// Content-Security-Policy is built. The proxy emits it on every HTML
// route, so a regression here would
// either break hydration site-wide (nonce dropped or malformed) or silently
// reopen the inline-script hole the nonce is there to close (#916).
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  SKINS_HUB_ORIGIN,
  buildCsp,
  generateNonce,
  isSkinsStorefrontPath,
} from "../lib/csp";
import { locales } from "../i18n/settings";

function parse(value: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const directive of value.split(";")) {
    const [name, ...sources] = directive.trim().split(/\s+/);
    out.set(name, sources);
  }
  return out;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("generateNonce", () => {
  it("returns a fresh CSP-safe value on every call", () => {
    const nonce = generateNonce();
    // The CSP nonce-source grammar is [A-Za-z0-9+/_-]+ (optionally =-padded);
    // a UUID (hex plus hyphens) fits it, which is what Next.js's own
    // nonce extraction regex expects.
    expect(nonce).toMatch(/^[A-Za-z0-9+/_-]+$/);
    const seen = new Set(Array.from({ length: 64 }, generateNonce));
    expect(seen.size).toBe(64);
  });
});

describe("isSkinsStorefrontPath", () => {
  it("covers bare and every locale-prefixed storefront path", () => {
    const covered = [
      "/skins",
      "/skins/owner/slug",
      ...locales.flatMap(l => [`/${l}/skins`, `/${l}/skins/owner/slug`]),
    ];
    for (const path of covered)
      expect(isSkinsStorefrontPath(path), path).toBe(true);
  });

  it("rejects everything else, including lookalike prefixes", () => {
    for (const path of [
      "/",
      "/en",
      "/en/docs/skins",
      "/xx/skins",
      "/skinsfoo",
      "/en/skinsfoo",
      "/docs",
    ]) {
      expect(isSkinsStorefrontPath(path), path).toBe(false);
    }
  });
});

describe("buildCsp", () => {
  it("allows inline scripts by nonce only, never by 'unsafe-inline'", () => {
    const parsed = parse(buildCsp({ nonce: "abc123" }));
    expect(parsed.get("script-src")).toContain("'nonce-abc123'");
    expect(parsed.get("script-src")).not.toContain("'unsafe-inline'");
    // The nonce does not leak into any other directive.
    for (const [name, sources] of parsed) {
      if (name === "script-src") continue;
      expect(sources.join(" "), name).not.toContain("'nonce-abc123'");
    }
  });

  it("keeps 'unsafe-inline' in style-src (#916 recommendation 2)", () => {
    // Tailwind and Mermaid's inline <style> blocks require it.
    expect(parse(buildCsp({ nonce: "n" })).get("style-src")).toContain(
      "'unsafe-inline'"
    );
  });

  it("appends the skins hub origin to frame-src and connect-src only when asked", () => {
    const base = parse(buildCsp({ nonce: "n" }));
    const skins = parse(
      buildCsp({
        nonce: "n",
        frameSrcExtra: [SKINS_HUB_ORIGIN],
        connectSrcExtra: [SKINS_HUB_ORIGIN],
      })
    );
    expect(skins.get("frame-src")).toEqual([
      ...base.get("frame-src")!,
      SKINS_HUB_ORIGIN,
    ]);
    expect(skins.get("connect-src")).toEqual([
      ...base.get("connect-src")!,
      SKINS_HUB_ORIGIN,
    ]);
    // Every other directive is unchanged.
    expect([...skins.keys()]).toEqual([...base.keys()]);
    for (const [name, sources] of base) {
      if (name === "frame-src" || name === "connect-src") continue;
      expect(skins.get(name), name).toEqual(sources);
    }
  });

  it("keeps the fail-closed baseline and host allowances", () => {
    const parsed = parse(buildCsp({ nonce: "n" }));
    expect(parsed.get("default-src")).toEqual(["'self'"]);
    expect(parsed.get("frame-ancestors")).toEqual(["'none'"]);
    expect(parsed.get("base-uri")).toEqual(["'self'"]);
    expect(parsed.get("form-action")).toEqual(["'self'"]);
    expect(parsed.get("object-src")).toEqual(["'none'"]);
    expect(parsed.get("script-src")).toContain("'wasm-unsafe-eval'");
    expect(parsed.get("worker-src")).toEqual(["blob:"]);
    expect(parsed.get("connect-src")).toContain("https://api.github.com");
    expect(parsed.get("frame-src")).toContain(
      "https://www.youtube-nocookie.com"
    );
  });

  it("appends the Kapa hosts only when the widget flag is set", () => {
    vi.stubEnv("NEXT_PUBLIC_KAPA_WEBSITE_ID", "test-id");
    const withKapa = parse(buildCsp({ nonce: "n" }));
    expect(withKapa.get("script-src")).toContain("https://widget.kapa.ai");
    expect(withKapa.get("connect-src")).toContain("https://proxy.kapa.ai");
    expect(withKapa.get("frame-src")).toContain("https://recaptcha.google.com");

    vi.stubEnv("NEXT_PUBLIC_KAPA_WEBSITE_ID", "");
    const withoutKapa = parse(buildCsp({ nonce: "n" }));
    expect(withoutKapa.get("script-src")!.join(" ")).not.toContain("kapa");
    expect(withoutKapa.get("connect-src")!.join(" ")).not.toContain("kapa");
  });
});
