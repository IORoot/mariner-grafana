import { type DiagramObject } from '../mariner/diagramObjects';
import { ALL_OBJECTS } from '../allObjects';
import { type Column, type ListFormat } from './listFormat';
import { isEmpty, normalised, readTable, type Table, type TableRow } from './readTable';

/** What an import does to a list. */
export interface ImportPlan<T> {
  /** Why nothing can be imported. The list is then the current one. */
  problem?: string;
  list: T[];
  added: number;
  updated: number;
  unchanged: number;
  removed: number;
  /** The rows that are skipped: where each is and why. */
  faulty: string[];
  warnings: string[];
  /** The columns that are ignored. */
  unknownColumns: string[];
}

/**
 * Works out the list after an import of CSV or JSON. Rows of the file update the rows they match and are added
 * otherwise. With `replace`, the rows that are not in the file go. Without `objects`, none is reported as missing.
 */
export function planImport<T extends { objectId: string }>(
  format: ListFormat<T>,
  text: string,
  current: T[],
  replace: boolean,
  objects?: ReadonlyArray<Pick<DiagramObject, 'id'>>
): ImportPlan<T> {
  const plan: ImportPlan<T> = {
    list: current,
    added: 0,
    updated: 0,
    unchanged: 0,
    removed: 0,
    faulty: [],
    warnings: [],
    unknownColumns: [],
  };
  const table = readTable(
    text,
    format.columns.map(({ name }) => name)
  );
  if ('problem' in table) {
    return { ...plan, problem: table.problem };
  }
  const columns = format.columns.filter(({ jsonOnly }) => table.isJson || !jsonOnly);
  plan.unknownColumns = table.columns.filter((written) => !columns.some(({ name }) => name === normalised(written)));
  const problem = tableProblem(table, columns);
  if (problem) {
    return { ...plan, problem };
  }

  const keyOf = (item: Partial<T>) =>
    JSON.stringify(columns.filter(({ key }) => format.matchOn.includes(key)).map((column) => settingOf(item, column)));
  const usable = new Map<string, { place: string; item: Partial<T> }>();
  const inFile = new Set<string>();
  for (const row of table.rows) {
    const { item, faults } = readRow(row, columns);
    const key = keyOf(item);
    inFile.add(key);
    if (faults.length > 0) {
      plan.faulty.push(`${row.place}: ${faults.join(', ')}`);
      continue;
    }
    const earlier = usable.get(key);
    if (earlier) {
      const place = row.place.toLowerCase();
      plan.warnings.push(`${earlier.place}: not used, because ${place} is for the same ${format.rowName}`);
    }
    usable.set(key, { place: row.place, item });
  }
  if (usable.size === 0) {
    return { ...plan, problem: 'None of the rows can be used' };
  }

  const known = objects && new Set([ALL_OBJECTS, ...objects.map(({ id }) => id)]);
  for (const { place, item } of usable.values()) {
    if (known && !known.has(item.objectId!)) {
      plan.warnings.push(`${place}: "${item.objectId}" is not in the diagram`);
    }
  }

  // Of rows in the list with the same key, only the one in use is updated. The last to be set stays in the map.
  const indexes = current.map((item, index) => [keyOf(item), index] as const);
  const indexOfKey = new Map(format.firstCounts ? indexes.reverse() : indexes);
  const list = current.map((item, index) => {
    const key = keyOf(item);
    const changes = indexOfKey.get(key) === index ? usable.get(key)?.item : undefined;
    if (!changes) {
      return item;
    }
    if (columns.every((column) => !(column.key in changes) || sameSetting(item, changes, column))) {
      plan.unchanged++;
      return item;
    }
    plan.updated++;
    return { ...item, ...changes };
  });
  // A faulty row is still in the file, so a mistake in it does not remove the row it is for.
  const kept = replace ? list.filter((item) => inFile.has(keyOf(item))) : list;
  plan.removed = list.length - kept.length;
  const defaults = Object.fromEntries(
    columns.filter(({ jsonOnly }) => !jsonOnly).map(({ key, fallback }) => [key, fallback])
  ) as Partial<T>;
  const added = [...usable]
    .filter(([key]) => !indexOfKey.has(key))
    .map(([, { item }]) => ({ ...defaults, ...item }) as T);
  plan.added = added.length;
  return { ...plan, list: [...kept, ...added] };
}

/** Why no row of the table can be used, whatever is in it. */
function tableProblem<T>(table: Table, columns: ReadonlyArray<Column<T>>): string | undefined {
  if (table.rows.length === 0) {
    return 'There are no rows';
  }
  const written = table.columns.map(normalised);
  const missing = columns.find(({ name, fallback }) => fallback === undefined && !written.includes(name));
  return missing && `There is no "${missing.name}" column`;
}

/** The settings a row has a column for, and what is wrong with it. */
function readRow<T>({ values, fault }: TableRow, columns: ReadonlyArray<Column<T>>) {
  const item: Partial<T> = {};
  const faults = fault ? [fault] : [];
  if (fault && values.size === 0) {
    return { item, faults };
  }
  for (const { name, key, fallback, read } of columns) {
    const value = values.get(name);
    if (!isEmpty(value)) {
      try {
        item[key] = read(value);
      } catch (error) {
        faults.push(`${name} ${(error as Error).message}`);
      }
    } else if (fallback === undefined) {
      faults.push(`no ${name}`);
    } else if (values.has(name)) {
      item[key] = fallback;
    }
  }
  return { item, faults };
}

/** What a row has for a column, with the default for what it leaves out. */
function settingOf<T>(item: Partial<T>, { key, fallback }: Column<T>): unknown {
  const value = item[key];
  return (typeof value === 'string' ? value.trim() : value) || fallback;
}

const sameSetting = <T>(a: Partial<T>, b: Partial<T>, column: Column<T>): boolean =>
  JSON.stringify(settingOf(a, column)) === JSON.stringify(settingOf(b, column));
