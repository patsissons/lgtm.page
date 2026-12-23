// @vitest-environment node
import { describe, expect, it } from "vitest";
import { deriveClientSecret } from "@shared/auth";
import type { AppEntry } from "@shared/types";
import {
  findClient,
  INDEX_CLIENT,
  isAllowedOrigin,
  isAllowedRedirect,
  verifyClientSecret,
  wildcardClient,
} from "./clients";

const REGISTRY: AppEntry[] = [
  {
    slug: "wavelength",
    created: "2026-01-01T00:00:00Z",
    updated: "2026-01-01T00:00:00Z",
    url: "https://wavelength.lgtm.page/",
  },
  {
    slug: "tiki.place",
    created: "2026-01-01T00:00:00Z",
    updated: "2026-01-01T00:00:00Z",
    url: "https://tiki.place/play?x=1",
  },
  {
    slug: "macbat",
    created: "2026-01-01T00:00:00Z",
    updated: "2026-01-01T00:00:00Z",
    repo: "https://github.com/patsissons/macbat",
  },
];

describe("findClient", () => {
  it("maps a registry slug to its origin", () => {
    expect(findClient("wavelength", REGISTRY)).toEqual({
      id: "wavelength",
      origin: "https://wavelength.lgtm.page",
    });
    expect(findClient("tiki.place", REGISTRY)?.origin).toBe(
      "https://tiki.place",
    );
    expect(findClient("nope", REGISTRY)).toBeNull();
    expect(findClient(null, REGISTRY)).toBeNull();
    expect(findClient("", REGISTRY)).toBeNull();
  });

  it("never makes a repo-only entry a client", () => {
    expect(findClient("macbat", REGISTRY)).toBeNull();
    expect(findClient("macbat")).toBeNull();
  });

  it("uses the real registry by default", () => {
    expect(findClient("wavelength")?.origin).toBe(
      "https://wavelength.lgtm.page",
    );
  });
});

describe("wildcard clients", () => {
  const SITES: AppEntry[] = [
    ...REGISTRY,
    {
      slug: "unsleep",
      created: "2026-01-01T00:00:00Z",
      updated: "2026-01-01T00:00:00Z",
      site: "https://raw.githubusercontent.com/x/unsleep/refs/heads/main/site",
    },
  ];
  const cases: [string, boolean][] = [
    ["https://brand-new.lgtm.page", true],
    ["https://a.lgtm.page", true],
    ["https://my-site-pr-12.lgtm.page", true],
    // A hosted registry app's origin is its own to use this way too.
    ["https://wavelength.lgtm.page", true],
    ["http://brand-new.lgtm.page", false],
    ["https://brand-new.lgtm.page/", false],
    ["https://brand-new.lgtm.page:8443", false],
    ["https://brand-new.lgtm.page/path", false],
    ["https://a.b.lgtm.page", false],
    ["https://lgtm.page", false],
    ["https://.lgtm.page", false],
    ["https://-x.lgtm.page", false],
    ["https://x-.lgtm.page", false],
    ["https://UPPER.lgtm.page", false],
    ["https://user@x.lgtm.page", false],
    ["https://x.lgtm.page?y", false],
    ["https://x.lgtm.page#y", false],
    ["https://auth.lgtm.page", false],
    ["https://www.lgtm.page", false],
    // A proxied site serves a repo's files; it is never a client.
    ["https://unsleep.lgtm.page", false],
    ["https://brand-new.lgtm.page.evil.com", false],
    ["https://evillgtm.page", false],
    ["https://x.evillgtm.page", false],
    ["brand-new", false],
  ];
  it.each(cases)("%s -> %s", (id, allowed) => {
    expect(wildcardClient(id, SITES) !== null).toBe(allowed);
    expect(findClient(id, SITES) !== null).toBe(allowed);
    expect(isAllowedOrigin(id, SITES)).toBe(
      allowed || id === "https://lgtm.page",
    );
  });

  it("names the client by its origin and keeps redirects there", () => {
    const client = findClient("https://brand-new.lgtm.page", SITES)!;
    expect(client).toEqual({
      id: "https://brand-new.lgtm.page",
      origin: "https://brand-new.lgtm.page",
    });
    expect(
      isAllowedRedirect(client, "https://brand-new.lgtm.page/_lgtm/v1/cb"),
    ).toBe(true);
    expect(isAllowedRedirect(client, "https://other.lgtm.page/cb")).toBe(false);
    expect(isAllowedRedirect(client, "http://localhost:8787/cb")).toBe(true);
  });

  it("is off for a domain that is not listed", () => {
    expect(findClient("https://x.lgtm.page", SITES, [])).toBeNull();
    expect(isAllowedOrigin("https://x.lgtm.page", SITES, [])).toBe(false);
    expect(findClient("https://x.example.dev", SITES, ["example.dev"])).toEqual(
      { id: "https://x.example.dev", origin: "https://x.example.dev" },
    );
  });
});

describe("the built-in index client", () => {
  it("is lgtm on https://lgtm.page, outside the registry", () => {
    expect(findClient("lgtm", [])).toEqual(INDEX_CLIENT);
    expect(INDEX_CLIENT).toEqual({ id: "lgtm", origin: "https://lgtm.page" });
    expect(
      isAllowedRedirect(INDEX_CLIENT, "https://lgtm.page/api/auth/callback"),
    ).toBe(true);
    expect(
      isAllowedRedirect(
        INDEX_CLIENT,
        "https://www.lgtm.page/api/auth/callback",
      ),
    ).toBe(false);
    expect(isAllowedOrigin("https://lgtm.page", [])).toBe(true);
  });
});

describe("isAllowedRedirect", () => {
  const client = findClient("wavelength", REGISTRY)!;
  const cases: [string, boolean][] = [
    ["https://wavelength.lgtm.page/", true],
    ["https://wavelength.lgtm.page/auth/callback?x=1", true],
    ["https://wavelength.lgtm.page", true],
    ["http://wavelength.lgtm.page/", false],
    ["https://wavelength.lgtm.page:8443/", false],
    ["https://evil.lgtm.page/", false],
    ["https://wavelength.lgtm.page.evil.com/", false],
    ["https://tiki.place/", false],
    ["https://wavelength.lgtm.page/#frag", false],
    ["https://wavelength.lgtm.page/#", false],
    ["http://localhost/cb", true],
    ["http://localhost:5173/cb", true],
    ["http://127.0.0.1:3000/", true],
    ["http://[::1]:3000/", true],
    ["https://localhost:5173/cb", false],
    ["http://localhost.evil.com/", false],
    ["not a url", false],
    ["javascript:alert(1)", false],
  ];
  it.each(cases)("%s -> %s", (uri, allowed) => {
    expect(isAllowedRedirect(client, uri)).toBe(allowed);
  });
});

describe("isAllowedOrigin", () => {
  it("accepts registry origins and loopback only", () => {
    expect(isAllowedOrigin("https://wavelength.lgtm.page", REGISTRY)).toBe(
      true,
    );
    expect(isAllowedOrigin("https://tiki.place", REGISTRY)).toBe(true);
    expect(isAllowedOrigin("http://localhost:5173", REGISTRY)).toBe(true);
    expect(isAllowedOrigin("https://evil.example", REGISTRY)).toBe(false);
    expect(isAllowedOrigin("https://wavelength.lgtm.page/", REGISTRY)).toBe(
      false,
    );
    expect(isAllowedOrigin("https://github.com", REGISTRY)).toBe(false);
    expect(isAllowedOrigin("https://github.com")).toBe(false);
    expect(isAllowedOrigin("null", REGISTRY)).toBe(false);
    expect(isAllowedOrigin(null, REGISTRY)).toBe(false);
  });
});

describe("verifyClientSecret", () => {
  it("accepts the derived secret and nothing else", async () => {
    const secret = await deriveClientSecret("master", "voting");
    expect(await verifyClientSecret("master", "voting", secret)).toBe(true);
    expect(await verifyClientSecret("master", "voting", secret + "x")).toBe(
      false,
    );
    expect(await verifyClientSecret("master", "wavelength", secret)).toBe(
      false,
    );
    expect(await verifyClientSecret("master", "voting", "")).toBe(false);
  });
});
