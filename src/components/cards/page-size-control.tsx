"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { buildBrowseHref, type FilterState } from "@/lib/catalog-search";
import { MAX_PAGE_SIZE, PAGE_SIZE_COOKIE, parsePageSize } from "@/lib/catalog-pagination";
import { withBasePath } from "@/lib/base-path";

export function PageSizeControl({ pageSize, filters }: { pageSize: number; filters: FilterState }) {
  const router = useRouter();
  const [value, setValue] = useState(String(pageSize));
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const size = parsePageSize(value);
    if (!size) return;
    document.cookie = `${PAGE_SIZE_COOKIE}=${size}; Path=${withBasePath("/")}; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    router.push(buildBrowseHref(filters, { pageSize: String(size), page: "1" }));
  }
  return <form onSubmit={apply} className="flex items-center gap-2">
    <label className="flex items-center gap-2 text-xs text-mute">
      Cards per page
      <input type="number" min={1} max={MAX_PAGE_SIZE} step={1} required value={value}
        onChange={event => setValue(event.target.value)}
        className="h-[38px] w-[4.5rem] rounded border border-line bg-field px-2 text-sm text-ink" />
    </label>
    <button type="submit" className="h-[38px] rounded border border-line px-3 text-sm text-ink hover:bg-panel-hi">Apply</button>
  </form>;
}
