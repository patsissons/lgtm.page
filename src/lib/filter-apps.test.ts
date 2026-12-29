import { describe, expect, it } from "vitest";
import type { AppCard } from "@shared/types";
import { countLabel, filterApps } from "./filter-apps";

const card = (slug: string, title: string, description?: string): AppCard => ({
  slug,
  url: `https://${slug}.example.com/`,
  host: `${slug}.example.com`,
  title,
  description,
  created: "2026-01-01T00:00:00Z",
  updated: "2026-01-01T00:00:00Z",
  status: "ok",
});

const APPS = [
  card("wave", "Wavelength", "Read your friends' minds."),
  card("ferry", "Where's My Ferry", "Live ferry positions."),
  card("apex", "Ápex"),
];
const slugs = (apps: AppCard[]) => apps.map((app) => app.slug);

describe("filterApps", () => {
  it("returns a copy of everything for a blank query", () => {
    const all = filterApps(APPS, "   ");
    expect(all).toEqual(APPS);
    expect(all).not.toBe(APPS);
  });

  it("matches the title ignoring case and accents", () => {
    expect(slugs(filterApps(APPS, "WAVE"))).toEqual(["wave"]);
    expect(slugs(filterApps(APPS, "apex"))).toEqual(["apex"]);
    expect(slugs(filterApps(APPS, "ápe"))).toEqual(["apex"]);
  });

  it("matches the description, host and slug", () => {
    expect(slugs(filterApps(APPS, "minds"))).toEqual(["wave"]);
    expect(slugs(filterApps(APPS, "ferry.example"))).toEqual(["ferry"]);
    expect(slugs(filterApps(APPS, "example.com"))).toEqual([
      "wave",
      "ferry",
      "apex",
    ]);
  });

  it("needs every word, in any order and any field", () => {
    expect(slugs(filterApps(APPS, "positions  where"))).toEqual(["ferry"]);
    expect(filterApps(APPS, "ferry minds")).toEqual([]);
  });

  it("keeps the original order", () => {
    expect(slugs(filterApps(APPS, "e"))).toEqual(["wave", "ferry", "apex"]);
  });
});

describe("countLabel", () => {
  it("counts everything, or what is showing out of the total", () => {
    expect(countLabel(12, 12)).toBe("12 apps");
    expect(countLabel(1, 1)).toBe("1 app");
    expect(countLabel(3, 12)).toBe("3 of 12 apps");
    expect(countLabel(0, 1)).toBe("0 of 1 app");
    expect(countLabel(0, 0)).toBe("0 apps");
  });
});
