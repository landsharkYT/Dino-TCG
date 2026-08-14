import type { Metadata } from "next";

import { CardList } from "@/components/cards/card-list";
import { CardSortWidget } from "@/components/cards/card-sort";
import { FilterForm, type FilterState } from "@/components/cards/filter-form";
import { Pagination } from "@/components/cards/pagination";
import { getFilterOptions, searchCards } from "@/db/queries";
import { DEFAULT_SORT, SORT_DEFAULT_DIR, isSortDir, isSortKey } from "@/lib/card-sort";
import { CARD_TYPES } from "@/lib/schemas";

export const metadata: Metadata = {
  title: "Card Database",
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

  const featureSlug = text(sp.feature);
  const familySlug = text(sp.family);
  const sortParam = text(sp.sort);
  const sort = isSortKey(sortParam) ? sortParam : DEFAULT_SORT;
  const dirParam = text(sp.dir);
  const dir = isSortDir(dirParam) ? dirParam : SORT_DEFAULT_DIR[sort];
  const page = int(sp.page, 1, 1000);

  const filters: FilterState = {
    q: text(sp.q),
    type: text(sp.type),
    costMin: text(sp.costMin),
    costMax: text(sp.costMax),
    sizeMin: text(sp.sizeMin),
    sizeMax: text(sp.sizeMax),
    feature: featureSlug,
    family: familySlug,
    sort,
    dir,
  };

  const result = await searchCards(
    {
      q: text(sp.q),
      cardType: text(sp.type) && (CARD_TYPES as readonly string[]).includes(text(sp.type)!) ? text(sp.type) : undefined,
      costMin: int(sp.costMin, 0, 99),
      costMax: int(sp.costMax, 0, 99),
      sizeMin: int(sp.sizeMin, 1, 10),
      sizeMax: int(sp.sizeMax, 1, 10),
      featureSlugs: featureSlug && options.features.some((f) => f.slug === featureSlug) ? [featureSlug] : undefined,
      familySlug: familySlug && options.families.some((f) => f.slug === familySlug) ? familySlug : undefined,
    },
    { sort, dir, page },
  );

  return (
    <div className="mx-auto max-w-[1800px]">
      <div className="mb-6 flex items-baseline justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Card Database</h1>
        <div className="flex shrink-0 items-center gap-3">
          <p className="text-xs text-faint">
            {result.total} card{result.total === 1 ? "" : "s"}
          </p>
          <CardSortWidget searchParams={sp} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-4 lg:self-start">
          <FilterForm filters={filters} features={options.features} families={options.families} />
        </aside>

        <div className="min-w-0">
          <CardList items={result.items} />

          <Pagination filters={filters} page={result.page} pages={result.pages} total={result.total} />
        </div>
      </div>
    </div>
  );
}