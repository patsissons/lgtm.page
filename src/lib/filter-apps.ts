import type { AppCard } from "@shared/types";

/** How long typing must pause before the cards are filtered. */
export const FILTER_DEBOUNCE_MS = 150;

/** Lower case with accents stripped, so "apex" finds "Ápex". */
function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/**
 * The apps matching `query`, in their original order. Every word of the
 * query must appear somewhere in the app's title, description, host or
 * slug; a blank query matches everything.
 */
export function filterApps(apps: readonly AppCard[], query: string): AppCard[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...apps];
  return apps.filter((app) => {
    const text = fold(
      [app.title, app.description ?? "", app.host, app.slug].join("\n"),
    );
    return words.every((word) => text.includes(word));
  });
}

/** How many apps are showing, e.g. "12 apps" or "3 of 12 apps". */
export function countLabel(shown: number, total: number): string {
  const noun = total === 1 ? "app" : "apps";
  return shown === total ? `${total} ${noun}` : `${shown} of ${total} ${noun}`;
}
