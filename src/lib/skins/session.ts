// Browser-side session and mutation client for the hub skins marketplace
// (RFC hivecommons/hive#22969 §10, hivecommons/docs#839).
//
// Both hosts are same-site under hivecommons.dev, so the hub's SameSite=Lax
// session cookie travels with credentials: "include". Mutations carry the
// CSRF token from GET /api/marketplace/skins/session in the X-Hive-CSRF
// header (src/pkg/hub/skinmarket.go). Every call resolves (never rejects):
// the UI shows a retryable failure state instead of crashing when the hub is
// unreachable or the catalogue is not deployed yet.

import { marketplaceApiBase } from "./hub";
import type { HubSession } from "./types";

/** The signed-in viewer's marketplace session, or null when unavailable. */
export async function fetchHubSession(): Promise<HubSession | null> {
  try {
    const response = await fetch(`${marketplaceApiBase()}/session`, {
      credentials: "include",
    });
    if (!response.ok) return null;
    return (await response.json()) as HubSession;
  } catch {
    return null;
  }
}

async function mutate(
  url: string,
  method: string,
  csrfToken: string,
  body?: unknown
): Promise<boolean> {
  try {
    const response = await fetch(url, {
      method,
      credentials: "include",
      headers: {
        "X-Hive-CSRF": csrfToken,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Vote for one skin, or retract the caller's vote. The hub has a single
 * vote direction: a bodyless PUT records the upvote, DELETE retracts it.
 */
export function voteSkin(
  id: string,
  up: boolean,
  csrfToken: string
): Promise<boolean> {
  return mutate(
    `${marketplaceApiBase()}/${id}/vote`,
    up ? "PUT" : "DELETE",
    csrfToken
  );
}

/** Rate a skin 1-5 stars with an optional 280-character review. */
export function rateSkin(
  id: string,
  stars: number,
  text: string,
  csrfToken: string
): Promise<boolean> {
  return mutate(`${marketplaceApiBase()}/${id}/rating`, "PUT", csrfToken, {
    stars,
    review: text,
  });
}

/** Report a skin to the moderation queue. */
export function reportSkin(
  id: string,
  reason: string,
  csrfToken: string
): Promise<boolean> {
  return mutate(`${marketplaceApiBase()}/${id}/report`, "POST", csrfToken, {
    reason,
  });
}

export interface PublishResult {
  ok: boolean;
  /** Hub error text on failure, e.g. a validation or id-prefix refusal. */
  error?: string;
}

/** Publish a validated skin document from the submit flow. */
export async function publishSkin(
  doc: Record<string, unknown>,
  csrfToken: string
): Promise<PublishResult> {
  try {
    const response = await fetch(`${marketplaceApiBase()}`, {
      method: "POST",
      credentials: "include",
      headers: {
        "X-Hive-CSRF": csrfToken,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(doc),
    });
    if (response.ok) return { ok: true };
    const detail = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    return {
      ok: false,
      error: detail?.error ?? `the hub answered ${response.status}`,
    };
  } catch {
    return { ok: false, error: "the hub could not be reached" };
  }
}
