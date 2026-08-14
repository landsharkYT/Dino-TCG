"use client";

import { Dropdown } from "@/components/ui/dropdown";
import { DEFAULT_SORT, SORT_DEFAULT_DIR, SORT_KEYS, SORT_LABELS, flipDir, isSortDir, isSortKey } from "@/lib/card-sort";

const KEEP = ["q", "type", "costMin", "costMax", "sizeMin", "sizeMax", "feature", "family"] as const;

export function CardSortWidget({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const s = (k: string) => {
    const v = searchParams[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const sortParam = s("sort");
  const sortRaw = isSortKey(sortParam) ? sortParam : undefined;
  const sort = sortRaw ?? DEFAULT_SORT;
  const dirParam = s("dir");
  const dir = isSortDir(dirParam) ? dirParam : SORT_DEFAULT_DIR[sort];
  const arrow = dir === "asc" ? "↓" : "↑";

  return (
    <form className="flex items-center gap-1.5">
      {KEEP.map((k) => {
        const v = s(k);
        if (v === undefined || v === "") return null;
        return <input key={k} type="hidden" name={k} value={v} readOnly />;
      })}
      <input type="hidden" name="page" value="1" readOnly />
      <Dropdown
        name="sort"
        value={sort}
        options={SORT_KEYS.map((k) => ({ value: k, label: SORT_LABELS[k] }))}
        title="Sort cards"
        triggerClassName="flex w-40 items-center justify-between gap-2 rounded-md border border-line bg-field px-2.5 py-1.5 text-sm text-ink hover:bg-panel-hi"
      />
      <button
        type="submit"
        name="dir"
        value={flipDir(dir)}
        aria-label="Reverse sort direction"
        data-tip="Reverse sort direction"
        className="shrink-0 rounded-md border border-line bg-field px-2.5 py-1.5 text-sm text-mute hover:bg-panel-hi hover:text-ink"
      >
        {arrow}
      </button>
    </form>
  );
}