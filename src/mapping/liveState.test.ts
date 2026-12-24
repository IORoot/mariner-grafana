import {
  createTheme,
  FieldType,
  getDisplayProcessor,
  ThresholdsMode,
  type Field,
  type FieldConfig,
  type Threshold,
} from '@grafana/data';
import { type Binding, type StepOverride } from './binding';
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
  row: 0,
  binding: binding(objectId, metric),
  value: number,
  field: fieldWith(config),
});
const noData = (objectId: string, metric: string): BindingResult => ({
  state: 'no-data',
  row: 0,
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
    expect(toLiveState([noData('db', 'cpu')], { noDataText: 'offline' }).values).toEqual({ db: { cpu: 'offline' } });
  });
});

describe('threshold colours', () => {
  const theme = createTheme();
  const steps: Threshold[] = [
    { value: -Infinity, color: '#00ff00' },
    { value: 60, color: '#ffaa00' },
    { value: 80, color: '#ff0000' },
  ];
  const absolute = (...list: Threshold[]): FieldConfig => ({
    thresholds: { mode: ThresholdsMode.Absolute, steps: list },
  });
  const overriding = (result: BindingResult, ...stepOverrides: StepOverride[]): BindingResult => ({
    ...result,
    binding: { ...result.binding, stepOverrides },
  });
  const coloursOf = (...results: BindingResult[]) =>
    Object.fromEntries(toLiveState(results, { thresholdTheme: theme }).colours);

  it.each([
    [-5, {}],
    [79.9, {}],
    [80, { web: '#ff0000' }],
    [500, { web: '#ff0000' }],
  ])('by default only the top step gives its colour (%d)', (number, expected) => {
    expect(coloursOf(value('web', 'cpu', number, absolute(...steps)))).toEqual(expected);
  });

  it('has no top step when there is only a base step, or no thresholds', () => {
    expect(coloursOf(value('web', 'cpu', 99, absolute(steps[0])), value('db', 'cpu', 99))).toEqual({});
  });

  it('gives no threshold colours without a theme, which is how they are switched off', () => {
    const results = [value('web', 'cpu', 99, absolute(...steps)), noData('db', 'cpu')];
    expect([...toLiveState(results).colours]).toEqual([['db', NO_DATA_COLOUR]]);
  });

  it('follows the switch of each step, base step included', () => {
    const at = (number: number, ...overrides: StepOverride[]) =>
      coloursOf(overriding(value('web', 'cpu', number, absolute(...steps)), ...overrides)).web;

    expect(at(70, { step: 60, on: true })).toBe('#ffaa00');
    expect(at(90, { step: 60, on: true })).toBe('#ff0000');
    expect(at(10, { step: 60, on: true })).toBeUndefined();
    expect(at(90, { step: 80, on: false })).toBeUndefined();
    expect(at(10, { step: 'base', on: true })).toBe('#00ff00');
  });

  it('knows the base step as saved in JSON, where its value is null', () => {
    const saved: Threshold[] = JSON.parse(JSON.stringify(steps));
    const result = value('web', 'cpu', -10, absolute(...saved));
    expect(coloursOf(overriding(result, { step: 'base', on: true }))).toEqual({ web: '#00ff00' });
    expect(coloursOf(result)).toEqual({});
  });

  it.each([
    [159, {}],
    [160, { web: '#ff0000' }],
  ])('reads percentage steps between the minimum and maximum of the field (%d)', (number, expected) => {
    const config = { min: 0, max: 200, thresholds: { mode: ThresholdsMode.Percentage, steps } };
    expect(coloursOf(value('web', 'cpu', number, config))).toEqual(expected);
  });

  it.each([
    ['red', '#f2495c'],
    ['rgba(1, 2, 3, 0.5)', '#010203'],
    ['#abc', '#aabbcc'],
    ['tomato', '#ff6347'],
  ])('gives Mariner %s as six digits', (color, expected) => {
    expect(coloursOf(value('web', 'cpu', 90, absolute(steps[0], { value: 80, color })))).toEqual({ web: expected });
  });

  describe('on an object with several bindings', () => {
    const warning = overriding(value('web', 'cpu', 70, absolute(...steps)), { step: 60, on: true });
    const critical = value('web', 'mem', 90, absolute(...steps));

    it('shows the most severe step that overrides, whichever comes first', () => {
      expect(coloursOf(warning, critical)).toEqual({ web: '#ff0000' });
      expect(coloursOf(critical, warning)).toEqual({ web: '#ff0000' });
    });

    it('passes over a more severe step that does not override', () => {
      const silenced = overriding(critical, { step: 80, on: false });
      expect(coloursOf(silenced, warning)).toEqual({ web: '#ffaa00' });
    });

    it('ranks a step by its place in its own list, so a base step is always the least', () => {
      const base = overriding(value('web', 'mem', 1, absolute(steps[0], steps[2])), { step: 'base', on: true });
      expect(coloursOf(base, warning)).toEqual({ web: '#ffaa00' });
    });

    it('takes no part of its colour from a binding without data', () => {
      expect(coloursOf(noData('web', 'disk'), critical)).toEqual({ web: '#ff0000' });
      expect(coloursOf(noData('web', 'disk'), value('web', 'cpu', 1, absolute(...steps)))).toEqual({});
    });
  });

  it('keeps an object without data neutral, even when its base step overrides', () => {
    const missing = overriding({ ...noData('web', 'cpu'), field: fieldWith(absolute(...steps)) } as BindingResult, {
      step: 'base',
      on: true,
    });
    expect(coloursOf(missing)).toEqual({ web: NO_DATA_COLOUR });
  });
});
