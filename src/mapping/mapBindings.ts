import { type DataFrame, type Field } from '@grafana/data';
import { ALL_OBJECTS } from '../allObjects';
import { type DiagramObject } from '../mariner/diagramObjects';
import { type Aggregation, type Binding } from './binding';

export type BindingResult = {
  /** The binding's position in the list given to `mapBindings`. */
  row: number;
  /** The binding, with the object's own id if it is one for all objects. */
  binding: Binding;
} & (
  | {
      state: 'value';
      value: number;
      /** The field the value came from, for its unit, thresholds and display processor. */
      field: Field;
    }
  | {
      state: 'no-data';
      /** Set when a series matched but held no numbers. */
      field?: Field;
    }
);

export interface BindingWarning {
  type: 'unknown-object' | 'no-matching-series' | 'duplicate-metric';
  /** The binding's position in the list given to `mapBindings`. */
  row: number;
  binding: Binding;
}

export interface MappingResult {
  /** In the order of the bindings: one for each to a known object, and one per object for each to all of them. */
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

/** Finds the value each binding gives its object. `objects` holds the links as well as the nodes. */
export function mapBindings(
  objects: ReadonlyArray<Pick<DiagramObject, 'id' | 'isArea'>>,
  bindings: readonly Binding[],
  frames: readonly DataFrame[]
): MappingResult {
  const known = new Set(objects.map(({ id }) => id));
  const nameOf = ({ objectId, metric }: Binding) => JSON.stringify([objectId, metric]);
  /** The last row with each object and metric, which is the one that counts. */
  const lastRows = new Map(bindings.map((binding, row) => [nameOf(binding), row]));
  const results: BindingResult[] = [];
  const warnings: BindingWarning[] = [];
  const named = new Set<string>();
  const seriesFor = seriesLookup(frames);

  bindings.forEach((binding, row) => {
    const forAll = binding.objectId === ALL_OBJECTS;
    if (!forAll && !known.has(binding.objectId)) {
      warnings.push({ type: 'unknown-object', row, binding });
      return;
    }
    const name = nameOf(binding);
    if (named.has(name)) {
      warnings.push({ type: 'duplicate-metric', row, binding });
    }
    named.add(name);

    const targets = forAll
      ? objects.filter(({ isArea }) => !isArea).map(({ id }) => ({ ...binding, objectId: id, labelValue: '' }))
      : [binding];
    const isReplaced = lastRows.get(name) !== row;
    const series = seriesFor(binding);
    let matched = false;
    for (const target of targets) {
      const matches = series.get(target.labelValue || target.objectId) ?? [];
      matched ||= matches.length > 0;
      const hidden =
        forAll && (isReplaced || lastRows.has(nameOf(target)) || (matches.length === 0 && !binding.showNoData));
      if (!hidden) {
        results.push({ row, binding: target, ...resultOf(matches, binding.aggregation) });
      }
    }
    if (!matched) {
      warnings.push({ type: 'no-matching-series', row, binding });
    }
  });

  return { results, warnings };
}

function resultOf(matches: readonly Series[], aggregation: Aggregation = 'last') {
  const samples = matches.flatMap(({ latest }) => latest ?? []);
  if (samples.length === 0) {
    return { state: 'no-data', field: matches[0]?.field } as const;
  }
  const { value, field } = aggregate(samples, aggregation);
  return { state: 'value', value, field } as const;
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

type SeriesByLabelValue = Map<string, Series[]>;

/** Gives the series a binding chooses from. Reads the frames only once for each query and label name. */
function seriesLookup(frames: readonly DataFrame[]): (binding: Binding) => SeriesByLabelValue {
  const lookups = new Map<string, SeriesByLabelValue>();
  return ({ refId, labelName }) => {
    const key = JSON.stringify([refId || '', labelName]);
    let lookup = lookups.get(key);
    if (!lookup) {
      lookup = new Map();
      lookups.set(key, lookup);
      for (const frame of frames) {
        if (!refId || frame.refId === refId) {
          addSeries(lookup, frame, labelName);
        }
      }
    }
    return lookup;
  };
}

function addSeries(lookup: SeriesByLabelValue, frame: DataFrame, labelName: string): void {
  const times = frame.fields.find((field) => typeOf(field) === 'time')?.values;
  const labelColumn = frame.fields.find((field) => field.name === labelName);
  const seriesOfRow = rowGrouping(frame, labelColumn);
  const labelsField = findLabelsField(frame);
  const add = (labelValue: string, field: Field): Series => {
    const series: Series = { field };
    const others = lookup.get(labelValue);
    if (others) {
      others.push(series);
    } else {
      lookup.set(labelValue, [series]);
    }
    return series;
  };

  for (const field of frame.fields) {
    if (typeOf(field) !== 'number' || field === labelColumn) {
      continue;
    }
    const labelOfField = field.labels?.[labelName];
    const wholeField = labelOfField === undefined ? undefined : add(labelOfField, field);
    const found = new Map<string, Series>();
    const seriesAt = (row: number): Series | undefined => {
      const label = labelColumn?.values[row] ?? labelsField?.values[row]?.[labelName];
      if (label === undefined || label === null) {
        return undefined;
      }
      const key = JSON.stringify([label, seriesOfRow(row)]);
      const series = found.get(key) ?? add(String(label), field);
      found.set(key, series);
      return series;
    };
    field.values.forEach((value: unknown, row) => {
      const series = wholeField ?? seriesAt(row);
      if (series && typeof value === 'number' && !Number.isNaN(value)) {
        const sample = { value, time: times?.[row] ?? -Infinity, field };
        series.latest = series.latest ? later(series.latest, sample) : sample;
      }
    });
  }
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
