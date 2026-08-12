import { buildBrowseHref, type FilterState } from "@/components/cards/filter-form";

const btnCls = "rounded border border-line px-3 py-1.5 text-xs text-mute hover:bg-white/5 hover:text-ink";
const btnOff = "rounded border border-line px-3 py-1.5 text-xs text-faint opacity-50";

export function Pagination({
  filters,
  page,
  pages,
  total,
}: {
  filters: FilterState;
  page: number;
  pages: number;
  total: number;
}) {
  if (pages <= 1) return null;

  return (
    <nav className="mt-6 flex items-center justify-between text-xs text-faint">
      <span>
        {total} cards · page {page} of {pages}
      </span>
      <div className="flex gap-2">
        {page > 1 ? (
          <a href={buildBrowseHref(filters, { page: String(page - 1) })} className={btnCls}>
            Previous
          </a>
        ) : (
          <span className={btnOff}>Previous</span>
        )}
        {page < pages ? (
          <a href={buildBrowseHref(filters, { page: String(page + 1) })} className={btnCls}>
            Next
          </a>
        ) : (
          <span className={btnOff}>Next</span>
        )}
      </div>
    </nav>
  );
}