import Link from "next/link";
import { PageSizeControl } from "./page-size-control";

import { buildBrowseHref, type FilterState } from "@/lib/catalog-search";

const btnCls = "rounded border border-line px-3 py-1.5 text-xs text-mute hover:bg-white/5 hover:text-ink";
const btnOff = "rounded border border-line px-3 py-1.5 text-xs text-faint opacity-50";

export function Pagination({
  filters,
  page,
  pages,
  total,
  pageSize,
}: {
  filters: FilterState;
  page: number;
  pages: number;
  total: number;
  pageSize: number;
}) {

  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5 text-xs text-mute">
      <PageSizeControl key={pageSize} pageSize={pageSize} filters={filters} />
      <nav aria-label="Card pages" className="flex flex-wrap items-center gap-3">
      <span>
        {total} cards, page {page} of {pages}
      </span>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link href={buildBrowseHref(filters, { page: String(page - 1) })} className={btnCls}>
            Previous
          </Link>
        ) : (
          <span className={btnOff}>Previous</span>
        )}
        {page < pages ? (
          <Link href={buildBrowseHref(filters, { page: String(page + 1) })} className={btnCls}>
            Next
          </Link>
        ) : (
          <span className={btnOff}>Next</span>
        )}
      </div>
      </nav>
    </div>
  );
}
