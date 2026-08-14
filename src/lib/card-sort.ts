export type SortKey = "name" | "cost" | "type" | "created" | "edited" | "size" | "atk" | "hp";
export type SortDir = "asc" | "desc";

export const SORT_KEYS: readonly SortKey[] = ["name", "cost", "type", "created", "edited", "size", "atk", "hp"];

export const SORT_LABELS: Record<SortKey, string> = {
  name: "Name",
  cost: "Cost",
  type: "Type",
  created: "Created",
  edited: "Edited",
  size: "Size",
  atk: "ATK",
  hp: "HP",
};

export const SORT_DEFAULT_DIR: Record<SortKey, SortDir> = {
  name: "asc",
  cost: "asc",
  type: "asc",
  created: "desc",
  edited: "desc",
  size: "asc",
  atk: "desc",
  hp: "desc",
};

export const DEFAULT_SORT: SortKey = "name";

export const isSortKey = (v: string | undefined): v is SortKey =>
  !!v && (SORT_KEYS as readonly string[]).includes(v);

export const isSortDir = (v: string | undefined): v is SortDir => v === "asc" || v === "desc";

export const flipDir = (d: SortDir): SortDir => (d === "asc" ? "desc" : "asc");