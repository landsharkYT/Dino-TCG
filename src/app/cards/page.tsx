import { cookies } from "next/headers";
import { CatalogLayout } from "@/components/cards/catalog-layout";
import { PageSizeControl } from "@/components/cards/page-size-control";
import { PAGE_SIZE_COOKIE, resolvePageSize } from "@/lib/catalog-pagination";
import type { Metadata } from "next";

import { CardList } from "@/components/cards/card-list";
import { CardSortWidget } from "@/components/cards/card-sort";
import { FilterForm } from "@/components/cards/filter-form";
import { Pagination } from "@/components/cards/pagination";
import { getFilterOptions, searchCards } from "@/db/queries";
import { DEFAULT_SORT, SORT_DEFAULT_DIR, isSortDir, isSortKey } from "@/lib/card-sort";
import { CARD_TYPES } from "@/lib/schemas";
import { buildBrowseHref, parseCatalogSearch } from "@/lib/catalog-search";

export const metadata: Metadata = {
  title: "Card database",
};

const text = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

const int = (v: string | string[] | undefined, min: number, max: number) => {
  const s = text(v);
  if (s === undefined || s === "") return undefined;
  const n = Number(s);
  return Number.isInteger(n) && n >= min && n <= max ? n : undefined;
};

export default async function CardsPage({ searchParams }: PageProps<"/cards">) {
  const sp = await searchParams;
  const options = await getFilterOptions();

  const parsed = parseCatalogSearch(sp, options);
  const filters = parsed.filters;
  const sortParam = text(sp.sort);
  const sort = isSortKey(sortParam) ? sortParam : DEFAULT_SORT;
  const dirParam = text(sp.dir);
  const dir = isSortDir(dirParam) ? dirParam : SORT_DEFAULT_DIR[sort];
  const page = int(sp.page, 1, Number.MAX_SAFE_INTEGER);
  const pageSize = resolvePageSize(text(sp.pageSize), (await cookies()).get(PAGE_SIZE_COOKIE)?.value);

  filters.pageSize = String(pageSize);
  filters.sort = sort;
  filters.dir = dir;

  const result = parsed.errors.length ? { items: [], total: 0, page: 1, pages: 1 } : await searchCards(
    {
      q: parsed.searchText,
      cardTypes: filters.type,
      costMin: int(sp.costMin, 0, 99),
      costMax: int(sp.costMax, 0, 99),
      sizeMin: int(sp.sizeMin, 1, 10),
      sizeMax: int(sp.sizeMax, 1, 10),
      featureSlugs: filters.feature,
      featureMatch: filters.tagMatch,
      excludedFeatureSlugs: filters.excludeFeature,
      familySlugs: filters.tribe,
      excludedFamilySlugs: filters.excludeTribe,
    },
    { sort, dir, page, pageSize },
  );

  const activeCount = CARD_TYPES.length - (filters.type?.length ?? CARD_TYPES.length) + [filters.costMin, filters.costMax, filters.sizeMin, filters.sizeMax].filter(Boolean).length + (filters.feature?.length ?? 0) + (filters.excludeFeature?.length ?? 0) + (filters.tribe?.length ?? 0) + (filters.excludeTribe?.length ?? 0);

  return (
    <div className="mx-auto max-w-[1800px]">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Card database</h1>
        <p className="text-sm text-mute">{result.total} card{result.total === 1 ? "" : "s"}</p>
      </div>
      <CatalogLayout activeCount={activeCount}
        filters={<FilterForm key={buildBrowseHref(filters)} filters={filters} features={options.features} families={options.families} />}
        search={
          <label className="text-xs text-mute">
            Search
            <input key={filters.q ?? ""} form="catalog-filters" name="q" type="search" defaultValue={filters.q}
              placeholder="Name or rules text" className="mt-1 block h-[38px] w-full rounded border border-line bg-field px-3 text-sm text-ink" />
          </label>
        }
        help={<details className="text-xs text-mute">
          <summary className="cursor-pointer">Search syntax</summary>
          <p className="mt-1">Use type:, tag:, tribe:.</p>
        </details>}
        sort={<CardSortWidget filters={filters} />}
        pageSize={<PageSizeControl key={pageSize} pageSize={pageSize} filters={filters} />}
      >
        {parsed.errors.length > 0 && <ul role="alert" className="mb-4 space-y-1 border-l-2 border-danger pl-3 text-sm text-danger">{parsed.errors.map(error => <li key={error}>{error}</li>)}</ul>}
        <CardList items={result.items} page={result.page} pageSize={pageSize} total={result.total} />
        <Pagination filters={filters} page={result.page} pages={result.pages} total={result.total} pageSize={pageSize} />
      </CatalogLayout>
    </div>
  );
}
