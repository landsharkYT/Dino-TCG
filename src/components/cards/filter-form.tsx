import { CARD_TYPES } from "@/lib/schemas";
import Link from "next/link";

export type FilterNames = "q" | "type" | "costMin" | "costMax" | "sizeMin" | "sizeMax" | "feature" | "family" | "sort" | "page";

export type FilterState = Partial<Record<FilterNames, string>>;

export function buildBrowseHref(filters: FilterState, extra: FilterState = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, ...extra })) {
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `/cards?${qs}` : "/cards";
}

const inputCls =
  "w-full rounded border border-line bg-field px-2.5 py-1.5 text-sm text-ink placeholder-faint focus:border-line-strong focus:outline-none";

const labelCls = "text-[10px] font-semibold uppercase tracking-wider text-faint";

export function FilterForm({
  filters,
  features,
  families,
}: {
  filters: FilterState;
  features: { slug: string; name: string; kind: string }[];
  families: { slug: string; name: string }[];
}) {
  return (
    <form action="/cards" method="get" className="rounded-lg border border-line bg-panel p-3">
      <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-faint">Filters</p>
      <div className="space-y-2.5">
        <label className="flex flex-col gap-1">
          <span className={labelCls}>Search</span>
          <input name="q" type="search" defaultValue={filters.q} placeholder="name, text…" className={inputCls} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelCls}>Card type</span>
          <select name="type" defaultValue={filters.type ?? ""} className={inputCls}>
            <option value="">Any type</option>
            {CARD_TYPES.map((t) => (
              <option key={t} value={t}>
                {t[0].toUpperCase() + t.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Cost min</span>
            <input name="costMin" type="number" min={0} defaultValue={filters.costMin} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Cost max</span>
            <input name="costMax" type="number" min={0} defaultValue={filters.costMax} className={inputCls} />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Size min</span>
            <input name="sizeMin" type="number" min={1} max={10} defaultValue={filters.sizeMin} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Size max</span>
            <input name="sizeMax" type="number" min={1} max={10} defaultValue={filters.sizeMax} className={inputCls} />
          </label>
        </div>
        <label className="flex flex-col gap-1">
          <span className={labelCls}>Keyword / trait</span>
          <select name="feature" defaultValue={filters.feature ?? ""} className={inputCls}>
            <option value="">Any</option>
            {features.map((f) => (
              <option key={f.slug} value={f.slug}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelCls}>Species family</span>
          <select name="family" defaultValue={filters.family ?? ""} className={inputCls}>
            <option value="">Any</option>
            {families.map((fam) => (
              <option key={fam.slug} value={fam.slug}>
                {fam.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelCls}>Sort</span>
          <select name="sort" defaultValue={filters.sort ?? "name"} className={inputCls}>
            <option value="name">Name</option>
            <option value="cost">Cost</option>
            <option value="type">Type</option>
          </select>
        </label>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="submit"
          className="flex-1 rounded bg-[#d7dbe0] px-4 py-1.5 text-sm font-semibold text-[#1d2126] hover:bg-white"
        >
          Filter
        </button>
        <Link
          href="/cards"
          className="flex-1 rounded border border-line px-3 py-1.5 text-center text-sm text-mute hover:bg-white/5 hover:text-ink"
        >
          Reset
        </Link>
      </div>
    </form>
  );
}