import { type Aggregation, type Binding, type StepOverride } from '../mapping/binding';
import { readText, type ListFormat } from './listFormat';

const AGGREGATIONS: readonly Aggregation[] = ['last', 'mean', 'max', 'sum'];

/** The columns of a file with bindings. */
export const bindingFormat: ListFormat<Binding> = {
  rowName: 'binding',
  matchOn: ['objectId', 'metric'],
  columns: [
    { name: 'object', key: 'objectId', read: readText },
    { name: 'metric', key: 'metric', fallback: 'value', read: readText },
    { name: 'label', key: 'labelName', fallback: 'instance', read: readText },
    { name: 'label_value', key: 'labelValue', fallback: '', read: readText },
    { name: 'query', key: 'refId', fallback: '', read: readText },
    { name: 'combine', key: 'aggregation', fallback: 'last', read: readAggregation },
    { name: 'colour_steps', key: 'stepOverrides', fallback: [], jsonOnly: true, read: readSteps },
    { name: 'show_no_data', key: 'showNoData', fallback: false, jsonOnly: true, read: readSwitch },
  ],
};

function readAggregation(value: unknown): Aggregation {
  const found = AGGREGATIONS.find((name) => name === String(value).trim().toLowerCase());
  if (!found) {
    throw new Error('is not last, mean, max or sum');
  }
  return found;
}

function readSwitch(value: unknown): boolean {
  if (typeof value !== 'boolean') {
    throw new Error('is not true or false');
  }
  return value;
}

function readSteps(value: unknown): StepOverride[] {
  if (!Array.isArray(value) || !value.every(isStep)) {
    throw new Error('is not a list of steps, each with "step" and "on"');
  }
  return value.map(({ step, on }) => ({ step, on }));
}

const isStep = (value: Partial<StepOverride> | null): value is StepOverride =>
  (value?.step === 'base' || Number.isFinite(value?.step)) && typeof value?.on === 'boolean';
