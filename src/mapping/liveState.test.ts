import { createTheme, FieldType, getDisplayProcessor, type Field, type FieldConfig } from '@grafana/data';
import { type Binding } from './binding';
import { NO_DATA_COLOUR, toLiveState } from './liveState';
import { type BindingResult } from './mapBindings';

const fieldWith = (config: FieldConfig): Field => {
  const field: Field = { name: 'Value', type: FieldType.number, values: [], config };
  return { ...field, display: getDisplayProcessor({ field, theme: createTheme() }) };
};
const binding = (objectId: string, metric: string): Binding => ({
  objectId,
  metric,
  labelName: 'instance',
  labelValue: '',
});
const value = (objectId: string, metric: string, number: number, config: FieldConfig = {}): BindingResult => ({
  state: 'value',
  binding: binding(objectId, metric),
  value: number,
  field: fieldWith(config),
});
const noData = (objectId: string, metric: string): BindingResult => ({
  state: 'no-data',
  binding: binding(objectId, metric),
});

describe('toLiveState', () => {
  it("shows each value with its field's unit and decimals, and leaves the object its own colour", () => {
    const { values, colours } = toLiveState([
      value('web', 'cpu', 95.04, { unit: 'percent', decimals: 1 }),
      value('web', 'mem', 2048, { unit: 'bytes' }),
      value('db', 'cpu', 7),
    ]);

    expect(values).toEqual({ web: { cpu: '95.0%', mem: '2 KiB' }, db: { cpu: '7' } });
    expect([...colours]).toEqual([]);
  });

  it('labels an object without data and turns it neutral', () => {
    const { values, colours } = toLiveState([value('web', 'cpu', 1), noData('db', 'cpu')]);

    expect(values).toEqual({ web: { cpu: '1' }, db: { cpu: 'no data' } });
    expect([...colours]).toEqual([['db', NO_DATA_COLOUR]]);
    // Mariner silently ignores any other format.
    expect(NO_DATA_COLOUR).toMatch(/^#[0-9a-f]{6}$/);
  });

  it.each([
    ['first', [noData('web', 'mem'), value('web', 'cpu', 1)]],
    ['last', [value('web', 'cpu', 1), noData('web', 'mem')]],
  ])('keeps the colour of an object that lacks only some of its data (%s)', (_, results) => {
    const { values, colours } = toLiveState(results);

    expect(values).toEqual({ web: { cpu: '1', mem: 'no data' } });
    expect([...colours]).toEqual([]);
  });

  it("uses the author's own text for no data", () => {
    expect(toLiveState([noData('db', 'cpu')], 'offline').values).toEqual({ db: { cpu: 'offline' } });
  });
});
