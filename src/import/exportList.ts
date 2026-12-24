import { type DiagramObject } from '../mariner/diagramObjects';
import { keyOf, rowsInUse, settingOf, type ListFormat } from './listFormat';

export type FileType = 'csv' | 'json';

/** Writes a list so that `planImport` can read it. An empty one gets a row for every object that is not an area. */
export function exportList<T extends { objectId: string }>(
  format: ListFormat<T>,
  type: FileType,
  list: readonly T[],
  objects: ReadonlyArray<Pick<DiagramObject, 'id' | 'isArea'>> = []
): string {
  const inUse = rowsInUse(format, list);
  const items: ReadonlyArray<Partial<T>> =
    list.length > 0
      ? list.filter((item, index) => inUse.get(keyOf(format, item)) === index)
      : objects.filter(({ isArea }) => !isArea).map(({ id }) => ({ objectId: id }) as Partial<T>);
  const columns = format.columns.filter(({ jsonOnly }) => type === 'json' || !jsonOnly);
  const names = columns.map(({ name }) => name);
  const rows = items.map((item) => columns.map((column) => settingOf(item, column) ?? ''));

  if (type === 'json') {
    return JSON.stringify(
      rows.map((row) => Object.fromEntries(row.map((value, index) => [names[index], value]))),
      null,
      2
    );
  }
  return [names, ...rows].map((row) => `${row.map(csvCell).join(',')}\n`).join('');
}

const csvCell = (value: unknown): string => {
  const text = String(value);
  return /[",;\t\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
