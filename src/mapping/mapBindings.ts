import { type DataFrame, type Field } from '@grafana/data';
import { type Aggregation, type Binding } from './binding';

export type BindingResult =
  | {
      state: 'value';
      binding: Binding;
      value: number;
      /** The field the value came from, for its unit, thresholds and display processor. */
      field: Field;
    }
  | {
      state: 'no-data';
      binding: Binding;
      /** Set when a series matched but held no numbers. */
      field?: Field;
    };

export interface BindingWarning {
  type: 'unknown-object' | 'no-matching-series' | 'duplicate-metric';
  /** The binding's position in the list given to `mapBindings`. */
  row: number;
  binding: Binding;
}

export interface MappingResult {
  /** One per binding to a known object, in the order of the bindings. */
  results: BindingResult[];
  warnings: BindingWarning[];
}

interface Sample {
  value: number;
  /** `-Infinity` when the frame has no time. */
  time: number;
  field: Field;
}

/** A series that matches a binding. `latest` is absent if it holds no numbers. */
interface Series {
  field: Field;
  latest?: Sample;
}

/** Finds the value each binding gives its object. `objectIds` holds the ids of links as well as nodes. */
export function mapBindings(
  objectIds: readonly string[],
  bindings: readonly Binding[],
  frames: readonly DataFrame[]
): MappingResult {
  const known = new Set(objectIds);
  const results: BindingResult[] = [];
  const warnings: BindingWarning[] = [];
  const named = new Set<string>();

  bindings.forEach((binding, row) => {
    if (!known.has(binding.objectId)) {
      warnings.push({ type: 'unknown-object', row, binding });
      return;
    }
    const name = JSON.stringify([binding.objectId, binding.metric]);
    if (named.has(name)) {
      warnings.push({ type: 'duplicate-metric', row, binding });
    }
    named.add(name);
    const matches = frames
      .filter((frame) => !binding.refId || frame.refId === binding.refId)
      .flatMap((frame) => matchingSeries(frame, binding));
    if (matches.length === 0) {
      warnings.push({ type: 'no-matching-series', row, binding });
      results.push({ state: 'no-data', binding });
      return;
    }
    const samples = matches.flatMap(({ latest }) => latest ?? []);
    if (samples.length === 0) {
      results.push({ state: 'no-data', binding, field: matches[0].field });
      return;
    }
    const { value, field } = aggregate(samples, binding.aggregation ?? 'last');
    results.push({ state: 'value', binding, value, field });
  });

  return { results, warnings };
}

function aggregate(samples: Sample[], aggregation: Aggregation): { value: number; field: Field } {
  const sum = () => samples.reduce((total, { value }) => total + value, 0);
  switch (aggregation) {
    case 'last':
      return samples.reduce(later);
    case 'max':
      return samples.reduce((a, b) => (b.value > a.value ? b : a));
    case 'mean':
      return { value: sum() / samples.length, field: samples[0].field };
    case 'sum':
      return { value: sum(), field: samples[0].field };
  }
}

/** On equal times the second wins, so without a time column the last row counts as the latest. */
const later = (a: Sample, b: Sample): Sample => (b.time >= a.time ? b : a);

function matchingSeries(frame: DataFrame, { labelName, labelValue, objectId }: Binding): Series[] {
  const wanted = labelValue || objectId;
  const times = frame.fields.find((field) => typeOf(field) === 'time')?.values;
  const labelColumn = frame.fields.find((field) => field.name === labelName);
  const seriesOfRow = rowGrouping(frame, labelColumn);
  const labelsField = findLabelsField(frame);
  const rowMatches = (row: number) => {
    const label = labelColumn?.values[row] ?? labelsField?.values[row]?.[labelName];
    return label !== undefined && label !== null && String(label) === wanted;
  };

  return frame.fields
    .filter((field) => typeOf(field) === 'number' && field !== labelColumn)
    .flatMap((field) => {
      const wholeField = field.labels?.[labelName];
      if (wholeField !== undefined && wholeField !== wanted) {
        return [];
      }
      const found = new Map<string, Series>();
      if (wholeField !== undefined) {
        found.set('', { field });
      }
      field.values.forEach((value: unknown, row) => {
        if (wholeField === undefined && !rowMatches(row)) {
          return;
        }
        const key = wholeField === undefined ? seriesOfRow(row) : '';
        const series = found.get(key) ?? { field };
        found.set(key, series);
        if (typeof value === 'number' && !Number.isNaN(value)) {
          const sample = { value, time: times?.[row] ?? -Infinity, field };
          series.latest = series.latest ? later(series.latest, sample) : sample;
        }
      });
      return [...found.values()];
    });
}

/**
 * Tells which series a table row belongs to. A labels field settles it alone, because the other columns beside it
 * (the log line, its id) differ on every row. Otherwise every column that is not a time or a number is a label.
 */
function rowGrouping(frame: DataFrame, labelColumn: Field | undefined): (row: number) => string {
  const labelsField = findLabelsField(frame);
  if (labelsField) {
    return (row) => JSON.stringify(Object.entries(labelsField.values[row] ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)));
  }
  const columns = frame.fields.filter((field) => field === labelColumn || !['time', 'number'].includes(typeOf(field)));
  return (row) => JSON.stringify(columns.map((column) => column.values[row]));
}

/** Loki's column holding each row's labels as one object. */
const findLabelsField = (frame: DataFrame): Field | undefined =>
  frame.fields.find((field) => field.name === 'labels' && typeOf(field) === 'other');

// Compared as text, because importing the FieldType enum would load Grafana at runtime.
const typeOf = (field: Field): string => field.type;
