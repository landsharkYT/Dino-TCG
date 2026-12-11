"use client";

import { useState } from "react";
import Link from "next/link";
import { withBasePath } from "@/lib/base-path";
import { CARD_TYPES } from "@/lib/schemas";
import { buildBrowseHref, type FilterState, type SearchOptions } from "@/lib/catalog-search";

const inputCls = "w-full rounded border border-line bg-field px-2.5 py-1.5 text-sm text-ink placeholder-faint focus:border-line-strong focus:outline-none";
const labelCls = "text-xs font-medium text-mute";

function SelectionList({ title, placeholder, emptyText, name, negativeName, options, include, exclude, onSelect }: {
  title: string; placeholder: string; emptyText: string; name: string; negativeName: string;
  options: { slug: string; name: string; aliases?: string[] }[];
  include: string[]; exclude: string[]; onSelect: (slug: string, mode: "include" | "exclude") => void;
}) {
  const [search, setSearch] = useState("");
  const matches = (option: typeof options[number]) => [option.name, ...(option.aliases ?? [])].some(value => value.toLowerCase().includes(search.toLowerCase()));
  return <fieldset className="min-w-0">
    <legend className="mb-2 text-sm font-semibold text-ink">{title}</legend>
    <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={placeholder} aria-label={placeholder} className={inputCls} />
    <div className="mt-2 text-right text-[11px] text-mute">Include/Exclude</div>
    <div className="mt-1 max-h-52 overflow-y-auto">
      {options.map(option => <div key={option.slug} hidden={!matches(option)} className="grid grid-cols-[minmax(0,1fr)_2.5rem_2.5rem] items-center gap-1 py-1.5 text-xs">
        <span className="min-w-0 break-words text-ink">{option.name}</span>
        <input className="mx-auto h-4 w-4 accent-primary" type="checkbox" name={name} value={option.slug} aria-label={`Include ${option.name}`}
          checked={include.includes(option.slug)} onChange={() => onSelect(option.slug, "include")} />
        <input className="mx-auto h-4 w-4 accent-primary" type="checkbox" name={negativeName} value={option.slug} aria-label={`Exclude ${option.name}`}
          checked={exclude.includes(option.slug)} onChange={() => onSelect(option.slug, "exclude")} />
      </div>)}
      {!options.some(matches) && <p className="py-3 text-xs text-mute">{emptyText}</p>}
    </div>
  </fieldset>;
}

export function FilterForm({ filters, features, families }: { filters: FilterState } & SearchOptions) {
  const [types, setTypes] = useState(filters.type ?? [...CARD_TYPES]);
  const [includeTags, setIncludeTags] = useState(filters.feature ?? []);
  const [excludeTags, setExcludeTags] = useState(filters.excludeFeature ?? []);
  const [includeTribes, setIncludeTribes] = useState(filters.tribe ?? []);
  const [excludeTribes, setExcludeTribes] = useState(filters.excludeTribe ?? []);
  function selectTag(slug: string, mode: "include" | "exclude") {
    if (mode === "include") {
      setIncludeTags(current => current.includes(slug) ? current.filter(value => value !== slug) : [...current, slug]);
      setExcludeTags(current => current.filter(value => value !== slug));
    } else {
      setExcludeTags(current => current.includes(slug) ? current.filter(value => value !== slug) : [...current, slug]);
      setIncludeTags(current => current.filter(value => value !== slug));
    }
  }
  function selectTribe(slug: string, mode: "include" | "exclude") {
    if (mode === "include") {
      setIncludeTribes(current => current.includes(slug) ? current.filter(value => value !== slug) : [...current, slug]);
      setExcludeTribes(current => current.filter(value => value !== slug));
    } else {
      setExcludeTribes(current => current.includes(slug) ? current.filter(value => value !== slug) : [...current, slug]);
      setIncludeTribes(current => current.filter(value => value !== slug));
    }
  }
  return <form id="catalog-filters" action={withBasePath("/cards")} method="get">
    <h2 className="mb-4 text-base font-semibold text-ink">Filters</h2>
    <div className="space-y-5">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-ink">Card types</legend>
        <div className="mb-2 flex flex-wrap text-xs text-mute">
          <button type="button" onClick={() => setTypes([...CARD_TYPES])} className="py-1 hover:text-ink">Select all</button><span aria-hidden="true" className="py-1">/</span><button type="button" onClick={() => setTypes([])} className="py-1 hover:text-ink">Clear Selection</button>
        </div>
        {CARD_TYPES.map(type => <label key={type} className="flex items-center gap-2 py-1 text-sm">
          <input type="checkbox" name="type" value={type} checked={types.includes(type)} className="h-4 w-4 accent-primary" onChange={event => setTypes(current => event.target.checked ? [...current, type] : current.filter(value => value !== type))} />
          {type[0].toUpperCase() + type.slice(1)}
        </label>)}
        <input type="hidden" name="typesSet" value="1" />
      </fieldset>
      <div className="grid grid-cols-2 gap-2">
        <label className={`flex flex-col gap-1 ${labelCls}`}>Minimum cost<input name="costMin" type="number" min={0} max={99} defaultValue={filters.costMin} className={inputCls} /></label>
        <label className={`flex flex-col gap-1 ${labelCls}`}>Maximum cost<input name="costMax" type="number" min={0} max={99} defaultValue={filters.costMax} className={inputCls} /></label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className={`flex flex-col gap-1 ${labelCls}`}>Minimum size<input name="sizeMin" type="number" min={1} max={10} defaultValue={filters.sizeMin} className={inputCls} /></label>
        <label className={`flex flex-col gap-1 ${labelCls}`}>Maximum size<input name="sizeMax" type="number" min={1} max={10} defaultValue={filters.sizeMax} className={inputCls} /></label>
      </div>
      <fieldset>
        <legend className="mb-2 text-xs text-mute">Match included tags</legend>
        <div className="flex gap-2 text-sm">
          <label className="flex items-center gap-1"><input type="radio" name="tagMatch" value="all" defaultChecked={filters.tagMatch !== "any"} className="accent-primary" />All</label>
          <span aria-hidden="true">/</span>
          <label className="flex items-center gap-1"><input type="radio" name="tagMatch" value="any" defaultChecked={filters.tagMatch === "any"} className="accent-primary" />Any</label>
        </div>
      </fieldset>
      <SelectionList title="Traits and keywords" placeholder="Find a trait or keyword" emptyText="No matching traits or keywords." name="feature" negativeName="excludeFeature" options={features} include={includeTags} exclude={excludeTags} onSelect={selectTag} />
      <SelectionList title="Tribes" placeholder="Find a tribe" emptyText="No matching tribes." name="tribe" negativeName="excludeTribe" options={families} include={includeTribes} exclude={excludeTribes} onSelect={selectTribe} />
    </div>
    <input type="hidden" name="pageSize" value={filters.pageSize ?? "24"} />
    <input type="hidden" name="sort" value={filters.sort ?? "name"} />
    <input type="hidden" name="dir" value={filters.dir ?? ""} />
    <div className="mt-5 flex gap-2">
      <button type="submit" className="flex-1 rounded bg-primary px-3 py-2 text-sm font-semibold text-primary-ink">Filter</button>
      <Link href={buildBrowseHref({ pageSize: filters.pageSize })} className="flex-1 rounded border border-line px-3 py-2 text-center text-sm text-mute hover:text-ink">Reset</Link>
    </div>
  </form>;
}
