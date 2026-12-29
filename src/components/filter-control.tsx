import { Search } from "lucide-react";

/**
 * The text the cards are filtered by, with how many apps are showing to
 * its right. The caller debounces `query`; `count` is omitted until the
 * apps have loaded.
 */
export function FilterControl({
  query,
  onChange,
  count,
}: {
  query: string;
  onChange: (query: string) => void;
  count?: string;
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <div className="relative w-full max-w-56 min-w-32">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => onChange(event.target.value)}
          aria-label="Filter apps"
          placeholder="Filter apps"
          autoComplete="off"
          spellCheck={false}
          className="h-9 w-full rounded-md border bg-card pr-3 pl-8 text-sm text-foreground transition placeholder:text-muted-foreground hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none dark:[color-scheme:dark]"
        />
      </div>
      <p
        role="status"
        data-testid="app-count"
        className="text-sm whitespace-nowrap text-muted-foreground"
      >
        {count}
      </p>
    </div>
  );
}
