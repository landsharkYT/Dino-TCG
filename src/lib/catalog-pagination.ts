export const DEFAULT_PAGE_SIZE = 24;
export const MAX_PAGE_SIZE = 200;
export const PAGE_SIZE_COOKIE = "dinotcg_catalog_page_size";

export function parsePageSize(value: string | undefined): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const size = Number(value);
  return Number.isInteger(size) && size >= 1 && size <= MAX_PAGE_SIZE ? size : undefined;
}

export function resolvePageSize(urlValue: string | undefined, savedValue: string | undefined): number {
  return parsePageSize(urlValue) ?? parsePageSize(savedValue) ?? DEFAULT_PAGE_SIZE;
}

export function catalogPage(total: number, requested: number, pageSize: number) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.max(1, Math.min(requested, pages));
  return { page, pages, offset: (page - 1) * pageSize };
}
