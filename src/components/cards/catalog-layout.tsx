"use client";

import { useState, type ReactNode } from "react";

export function CatalogLayout({ filters, search, help, sort, pageSize, activeCount, children }: {
  filters: ReactNode; search: ReactNode; help: ReactNode; sort: ReactNode; pageSize: ReactNode; activeCount: number; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return <div className="flex flex-col gap-4 min-[1100px]:grid min-[1100px]:grid-cols-[224px_minmax(0,1fr)] min-[1100px]:grid-rows-[auto_auto_1fr] min-[1100px]:items-start min-[1100px]:gap-x-6">
    <div className="order-1 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-3 min-[700px]:grid-cols-[minmax(180px,1fr)_auto_auto_auto] min-[1100px]:col-start-2 min-[1100px]:row-start-1 min-[1100px]:grid-cols-[minmax(180px,1fr)_auto_auto]">
      <div className="col-span-2 min-w-0 min-[700px]:col-span-1">{search}</div>
      {sort}
      <button type="button" aria-expanded={open} aria-controls="catalog-filter-panel" onClick={() => setOpen(value => !value)}
        className="h-[38px] rounded border border-line px-3 text-sm text-ink min-[1100px]:hidden">
        Filters{activeCount ? ` (${activeCount})` : ""}
      </button>
      <div className="col-span-2 min-[700px]:col-span-1">{pageSize}</div>
    </div>
    <div className="order-2 min-w-0 min-[1100px]:col-start-2 min-[1100px]:row-start-2">{help}</div>
    <aside id="catalog-filter-panel" className={`${open ? "block" : "hidden"} order-3 border-b border-line pb-5 min-[1100px]:col-start-1 min-[1100px]:row-span-3 min-[1100px]:row-start-1 min-[1100px]:block min-[1100px]:self-start min-[1100px]:border-b-0 min-[1100px]:border-r min-[1100px]:pb-0 min-[1100px]:pr-5`}>
      {filters}
    </aside>
    <div className="order-4 min-w-0 min-[1100px]:col-start-2 min-[1100px]:row-start-3">
      {children}
    </div>
  </div>;
}
