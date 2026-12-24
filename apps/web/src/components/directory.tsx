import Link from "next/link";

/** Search box for a company list. A plain GET form, so it works without JavaScript; a new search starts at page 1. */
export function DirectorySearch({ action, query, label }: { action: string; query: string; label: string }) {
  return (
    <form action={action} role="search" className="flex flex-wrap items-center gap-2">
      <input
        type="search"
        name="q"
        defaultValue={query}
        maxLength={80}
        aria-label={label}
        placeholder={label}
        className="h-11 w-full max-w-sm rounded-xl border border-line bg-white px-4 text-sm text-ink focus:border-retail focus:outline-none"
      />
      <button type="submit" className="h-11 rounded-xl bg-retail px-5 text-sm font-medium text-white hover:bg-retail-dark">
        Search
      </button>
      {query ? (
        <Link href={action} className="px-2 text-sm font-medium text-retail-dark hover:underline">
          Clear
        </Link>
      ) : null}
    </form>
  );
}

export function DirectoryPager({ base, query, page, shown, total, pageSize }: { base: string; query: string; page: number; shown: number; total: number; pageSize: number }) {
  if (total === 0) return null;
  const href = (to: number) => {
    const next = new URLSearchParams();
    if (query) next.set("q", query);
    if (to > 1) next.set("page", String(to));
    const s = next.toString();
    return s ? `${base}?${s}` : base;
  };
  const button = "rounded-lg border border-line px-3.5 py-1.5 font-medium";
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3.5 text-sm text-body">
      <p>
        Showing {shown} of {total}
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link href={href(page - 1)} className={`${button} text-retail-dark hover:bg-pill`}>
            Previous
          </Link>
        ) : (
          <span className={`${button} text-muted/60`}>Previous</span>
        )}
        {page * pageSize < total ? (
          <Link href={href(page + 1)} className={`${button} text-retail-dark hover:bg-pill`}>
            Next
          </Link>
        ) : (
          <span className={`${button} text-muted/60`}>Next</span>
        )}
      </div>
    </div>
  );
}
