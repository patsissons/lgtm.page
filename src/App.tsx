import { useState } from "react";
import { CircleCheck } from "lucide-react";
import { AccountMenu } from "@/components/account-menu";
import { AppCard, AppCardSkeleton } from "@/components/app-card";
import { FilterControl } from "@/components/filter-control";
import { SortControl } from "@/components/sort-control";
import { ThemeToggle } from "@/components/theme-toggle";
import { FILTER_DEBOUNCE_MS, countLabel, filterApps } from "@/lib/filter-apps";
import { DEFAULT_SORT, sortApps } from "@/lib/sort-apps";
import { useApps } from "@/lib/use-apps";
import { useDebounced } from "@/lib/use-debounced";

const GRID = "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3";

export default function App() {
  const apps = useApps();
  const [sort, setSort] = useState(DEFAULT_SORT);
  const [query, setQuery] = useState("");
  const filter = useDebounced(query, FILTER_DEBOUNCE_MS);
  const shown =
    apps.status === "ready"
      ? sortApps(filterApps(apps.apps, filter), sort)
      : [];

  return (
    <div className="safe-x mx-auto flex min-h-dvh max-w-6xl flex-col py-12 sm:py-16">
      <header className="mb-10 flex items-start justify-between gap-4 sm:mb-14">
        <div>
          <h1 className="flex items-center gap-3 text-4xl font-bold tracking-tight sm:text-5xl">
            <CircleCheck
              aria-hidden
              className="size-9 text-primary sm:size-11"
              strokeWidth={2.5}
            />
            LGTM
          </h1>
          <p className="mt-3 max-w-xl text-lg text-muted-foreground">
            Vibe-coded web apps. Looks good to me.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <ThemeToggle />
          <AccountMenu />
        </div>
      </header>

      <main className="flex-1">
        {apps.status !== "error" && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <FilterControl
              query={query}
              onChange={setQuery}
              count={
                apps.status === "ready"
                  ? countLabel(shown.length, apps.apps.length)
                  : undefined
              }
            />
            <SortControl
              sort={sort}
              onChange={setSort}
              disabled={apps.status === "loading"}
            />
          </div>
        )}
        {apps.status === "loading" && (
          <div className={GRID} aria-busy="true" aria-label="Loading apps">
            {Array.from({ length: 3 }, (_, i) => (
              <AppCardSkeleton key={i} />
            ))}
          </div>
        )}
        {apps.status === "error" && (
          <div role="alert" className="rounded-xl border bg-card p-6">
            <p>Couldn't load the apps.</p>
            <button
              type="button"
              onClick={apps.retry}
              className="mt-3 cursor-pointer rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Try again
            </button>
          </div>
        )}
        {apps.status === "ready" && shown.length === 0 && filter.trim() && (
          <p className="rounded-xl border bg-card p-6 text-muted-foreground">
            No apps match "{filter.trim()}".
          </p>
        )}
        {apps.status === "ready" && shown.length > 0 && (
          <ul className={GRID} aria-label="Apps">
            {shown.map((app) => (
              <li key={app.slug} className="flex">
                <AppCard app={app} />
              </li>
            ))}
          </ul>
        )}
      </main>

      <footer className="mt-16 text-sm text-muted-foreground">
        <a
          href="https://github.com/patsissons/lgtm.page"
          className="hover:text-foreground"
        >
          Source on GitHub
        </a>
      </footer>
    </div>
  );
}
