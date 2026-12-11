export type HistoryEntry<T> = { value: T; label: string; group: string | null; at: number };
export type EditHistory<T> = { entries: HistoryEntry<T>[]; cursor: number };
export const HISTORY_LIMIT = 100;
export const TYPING_PAUSE_MS = 650;

export function startHistory<T>(value: T): EditHistory<T> {
  return { entries: [{ value, label: "Opened card", group: null, at: 0 }], cursor: 0 };
}
export function currentValue<T>(history: EditHistory<T>): T {
  return history.entries[history.cursor].value;
}
export function recordEdit<T>(history: EditHistory<T>, value: T, label: string, group: string | null = null, at = Date.now()): EditHistory<T> {
  if (JSON.stringify(value) === JSON.stringify(currentValue(history))) return history;
  const previous = history.entries[history.cursor];
  const coalesce = history.cursor > 0 && history.cursor === history.entries.length - 1 && group !== null && previous.group === group && at - previous.at < TYPING_PAUSE_MS;
  const entries = history.entries.slice(0, coalesce ? history.cursor : history.cursor + 1);
  entries.push({ value, label, group, at });
  if (entries.length > HISTORY_LIMIT + 1) entries.splice(0, entries.length - HISTORY_LIMIT - 1);
  return { entries, cursor: entries.length - 1 };
}
export function travelHistory<T>(history: EditHistory<T>, cursor: number): EditHistory<T> {
  const next = Math.max(0, Math.min(cursor, history.entries.length - 1));
  return next === history.cursor ? history : { ...history, cursor: next };
}
