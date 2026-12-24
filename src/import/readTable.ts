export interface TableRow {
  /** Where it is in the file, such as "Line 3". */
  place: string;
  /** What is in it, by normalised column name. */
  values: Map<string, unknown>;
  /** Why it cannot be used, if that is clear from its shape. */
  fault?: string;
}

export interface Table {
  isJson: boolean;
  /** The column names as they are written, without those that are the same once normalised. */
  columns: string[];
  rows: TableRow[];
}

/** The name a column goes by: case does not count, and a space is an underscore. */
export const normalised = (name: string): string => name.trim().toLowerCase().replace(/\s+/g, '_');

export const isEmpty = (value: unknown): boolean =>
  value === undefined || value === null || (typeof value === 'string' && value.trim() === '');

/** Reads CSV or JSON, whichever the text is, or says why it cannot. The known columns tell which separator it has. */
export function readTable(text: string, knownColumns: readonly string[]): Table | { problem: string } {
  // Excel starts a file with a hidden character, which counts as white space here.
  const trimmed = text.trim();
  if (!trimmed) {
    return { problem: 'There is nothing to import' };
  }
  return /^[[{]/.test(trimmed) ? readJson(trimmed) : readCsv(text.replace(/^\uFEFF/, ''), knownColumns);
}

function readJson(text: string): Table | { problem: string } {
  let list: unknown;
  try {
    list = JSON.parse(text);
  } catch (error) {
    return { problem: `This is not valid JSON: ${error instanceof Error ? error.message : error}` };
  }
  if (!Array.isArray(list)) {
    return { problem: 'JSON has to be a list of rows' };
  }
  const columns = new Map<string, string>();
  const rows = list.map((item: unknown, index): TableRow => {
    const place = `Row ${index + 1}`;
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      return { place, values: new Map(), fault: 'not a row with column names' };
    }
    const entries = Object.entries(item);
    entries.forEach(([name]) => columns.set(normalised(name), name));
    return { place, values: new Map(entries.map(([name, value]) => [normalised(name), value])) };
  });
  return { isJson: true, columns: [...columns.values()], rows };
}

function readCsv(text: string, knownColumns: readonly string[]): Table | { problem: string } {
  const knownIn = ({ records: [header] }: Csv) =>
    header.cells.filter((name) => knownColumns.includes(normalised(name))).length;
  const { records, openQuote } = [',', ';', '\t']
    .map((separator) => splitCsv(text, separator))
    .reduce((best, other) => (knownIn(other) > knownIn(best) ? other : best));
  if (openQuote) {
    return { problem: `The quoted value on line ${openQuote} does not end` };
  }

  const [header, ...others] = records;
  const names = header.cells.map(normalised);
  const twice = names.find((name, index) => name && names.indexOf(name) < index);
  if (twice) {
    return { problem: `The column "${twice}" is there twice` };
  }
  const rows = others.map(({ line, cells }): TableRow => ({
    place: `Line ${line}`,
    values: new Map(names.map((name, index) => [name, cells[index]])),
    fault: cells.every((cell, index) => names[index] || isEmpty(cell)) ? undefined : 'more values than columns',
  }));
  return { isJson: false, columns: header.cells.map((name) => name.trim()).filter(Boolean), rows };
}

interface Csv {
  /** The rows that have anything in them, with the line each starts on. */
  records: Array<{ line: number; cells: string[] }>;
  /** The line of a quote that never ends. */
  openQuote?: number;
}

function splitCsv(text: string, separator: string): Csv {
  const records: Csv['records'] = [];
  let line = 1;
  let record = { line, cells: [] as string[] };
  let cell = '';
  let openQuote: number | undefined;
  const endRecord = () => {
    record.cells.push(cell);
    if (!record.cells.every(isEmpty)) {
      records.push(record);
    }
    record = { line, cells: [] };
    cell = '';
  };

  const normalText = text.replace(/\r\n?/g, '\n');
  for (let i = 0; i < normalText.length; i++) {
    const char = normalText[i];
    if (char === '\n') {
      line++;
    }
    if (openQuote) {
      if (char !== '"') {
        cell += char;
      } else if (normalText[i + 1] === '"') {
        cell += char;
        i++;
      } else {
        openQuote = undefined;
      }
    } else if (char === '"' && isEmpty(cell)) {
      openQuote = line;
      cell = '';
    } else if (char === separator) {
      record.cells.push(cell);
      cell = '';
    } else if (char === '\n') {
      endRecord();
    } else {
      cell += char;
    }
  }
  endRecord();
  return { records, openQuote };
}
