import { apps, SITE_DOMAIN } from "@shared/apps";
import { deriveClientSecret } from "@shared/auth";
import type { AppEntry } from "@shared/types";
import { timingSafeEqual } from "./crypto";

/**
 * The registry is the client list: `client_id` is a hosted app's slug and
 * its redirects may land anywhere on the app's own origin. Repo-only
 * entries are not clients. The one other source of clients is the wildcard
 * rule below (`wildcardClient`).
 */
export interface Client {
  id: string;
  origin: string;
}

/**
 * The index itself (worker/account.ts) signs in through the broker too. It
 * is not a registry app, so it is the one built-in client.
 */
export const INDEX_CLIENT: Client = { id: "lgtm", origin: "https://lgtm.page" };

/**
 * Domains whose subdomains are clients without a registry entry: an LGTM
 * site (github.com/patsissons/lgtmapps) is deployed straight to
 * `<name>.lgtm.page` and must be able to sign people in at once. Only this
 * Cloudflare account can serve a host under these domains.
 */
export const WILDCARD_DOMAINS: readonly string[] = [SITE_DOMAIN];

/** Hosts under a wildcard domain that are never clients. */
const RESERVED_LABELS = new Set(["auth", "www"]);
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/**
 * A wildcard client names itself by its origin: `client_id` is exactly
 * `https://<label>.<wildcard domain>`, one label deep, default port. The
 * broker's own hosts and proxied sites (static files the index serves from
 * a repo) are left out. Its tokens carry that origin as `aud`.
 */
export function wildcardClient(
  id: string,
  registry: readonly AppEntry[] = apps,
  domains: readonly string[] = WILDCARD_DOMAINS,
): Client | null {
  if (!id.startsWith("https://")) return null;
  const host = id.slice("https://".length);
  for (const domain of domains) {
    if (!host.endsWith(`.${domain}`)) continue;
    const label = host.slice(0, -domain.length - 1);
    if (!LABEL.test(label) || RESERVED_LABELS.has(label)) return null;
    if (registry.some((app) => app.site !== undefined && app.slug === label)) {
      return null;
    }
    return { id, origin: id };
  }
  return null;
}

export function findClient(
  id: string | null | undefined,
  registry: readonly AppEntry[] = apps,
  domains: readonly string[] = WILDCARD_DOMAINS,
): Client | null {
  if (!id) return null;
  if (id === INDEX_CLIENT.id) return INDEX_CLIENT;
  const wildcard = wildcardClient(id, registry, domains);
  if (wildcard) return wildcard;
  // A repo-only entry has no origin of its own, so it is never a client.
  const entry = registry.find((app) => app.slug === id);
  return entry?.url
    ? { id: entry.slug, origin: new URL(entry.url).origin }
    : null;
}

/** `http://localhost:*`, `http://127.0.0.1:*` or `http://[::1]:*` (RFC 8252). */
export function isLoopback(url: URL): boolean {
  return (
    url.protocol === "http:" &&
    (url.hostname === "localhost" ||
      url.hostname === "127.0.0.1" ||
      url.hostname === "[::1]")
  );
}

/** The app's own origin over https, or loopback for its local dev. No fragments. */
export function isAllowedRedirect(client: Client, uri: string): boolean {
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return false;
  }
  if (url.hash !== "" || uri.endsWith("#")) return false;
  if (isLoopback(url)) return true;
  return url.protocol === "https:" && url.origin === client.origin;
}

/** Whether a browser `Origin` may call the token and userinfo endpoints. */
export function isAllowedOrigin(
  origin: string | null,
  registry: readonly AppEntry[] = apps,
  domains: readonly string[] = WILDCARD_DOMAINS,
): boolean {
  if (!origin) return false;
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  if (url.origin !== origin) return false;
  if (isLoopback(url) || origin === INDEX_CLIENT.origin) return true;
  if (wildcardClient(origin, registry, domains)) return true;
  return registry.some(
    (app) => app.url !== undefined && new URL(app.url).origin === origin,
  );
}

export async function verifyClientSecret(
  masterSecret: string,
  clientId: string,
  presented: string,
): Promise<boolean> {
  const expected = await deriveClientSecret(masterSecret, clientId);
  return timingSafeEqual(expected, presented);
}
