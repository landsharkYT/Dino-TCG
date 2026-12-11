"use client";

import { browseParams, type FilterState } from "@/lib/catalog-search";
import { Dropdown } from "@/components/ui/dropdown";
import { DEFAULT_SORT, SORT_DEFAULT_DIR, SORT_KEYS, SORT_LABELS, flipDir, isSortDir, isSortKey } from "@/lib/card-sort";

export function CardSortWidget({ filters }: { filters: FilterState }) {
  const sortParam = filters.sort;
  const sortRaw = isSortKey(sortParam) ? sortParam : undefined;
  const sort = sortRaw ?? DEFAULT_SORT;
  const dirParam = filters.dir;
  const dir = isSortDir(dirParam) ? dirParam : SORT_DEFAULT_DIR[sort];
  const arrow = dir === "asc" ? "↓" : "↑";

  return (
    <form className="flex items-center gap-1.5">
      {Array.from(browseParams({ ...filters, sort: undefined, dir: undefined, page: undefined }), ([name, value], index) => (
        <input key={`${name}-${index}`} type="hidden" name={name} value={value} />
      ))}
      <input type="hidden" name="page" value="1" readOnly />
      <Dropdown
        name="sort"
        value={sort}
        options={SORT_KEYS.map((k) => ({ value: k, label: SORT_LABELS[k] }))}
        title="Sort cards"
        triggerClassName="flex h-[38px] w-28 items-center justify-between gap-2 rounded border border-line bg-field px-2.5 text-sm text-ink hover:bg-panel-hi"
      />
      <button
        type="submit"
        name="dir"
        value={flipDir(dir)}
        aria-label={`Sort ${dir === "asc" ? "descending" : "ascending"}`}
        data-tip={`Sort ${dir === "asc" ? "descending" : "ascending"}`}
        data-tip-align="end"
        className="h-[38px] shrink-0 rounded border border-line bg-field px-2.5 text-sm text-mute hover:bg-panel-hi hover:text-ink"
      >
        {arrow}
      </button>
    </form>
  );
}
