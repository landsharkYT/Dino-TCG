export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function withBasePath(url: string): string {
  if (!BASE_PATH || !url.startsWith("/") || url.startsWith("//")) return url;
  if (url === BASE_PATH || url.startsWith(`${BASE_PATH}/`) || url.startsWith(`${BASE_PATH}?`) || url.startsWith(`${BASE_PATH}#`)) return url;
  return `${BASE_PATH}${url}`;
}
