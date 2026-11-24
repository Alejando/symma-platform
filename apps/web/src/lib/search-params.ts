export const CREATE_DIALOG_ACTION = 'new';

export type SearchParamsRecord = Record<string, string | string[] | undefined>;

export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function pageParam(value: string | string[] | undefined): number {
  const page = Number.parseInt(firstParam(value) ?? '', 10);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

export function hrefWithParams(
  pathname: string,
  current: SearchParamsRecord,
  changes: Record<string, string | number | null>,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(current)) {
    const single = firstParam(value);
    if (single !== undefined && !(key in changes)) params.set(key, single);
  }
  for (const [key, value] of Object.entries(changes)) {
    if (value !== null && value !== '') params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}
