/** A column of the files that a list is imported from. */
export type Column<T> = {
  [K in keyof T]-?: {
    name: string;
    /** The setting it holds. */
    key: K;
    /** What a row without a value gets. A column that has none is required. */
    fallback?: T[K];
    /** Whether only JSON can hold it. */
    jsonOnly?: boolean;
    /** Makes the setting from a value that is not empty. Throws an error that says what the value is not. */
    read: (value: unknown) => T[K];
  };
}[keyof T];

/** How the rows of one list are written in a file. */
export interface ListFormat<T> {
  /** What one row is, such as "binding". */
  rowName: string;
  columns: ReadonlyArray<Column<T>>;
  /** The settings that together tell which row of the list a row of the file is for. */
  matchOn: ReadonlyArray<keyof T>;
  /** Whether the first of several matching rows in the list is the one in use, and not the last. */
  firstCounts?: boolean;
}

export const readText = (value: unknown): string => {
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new Error('is not text');
  }
  return String(value).trim();
};
