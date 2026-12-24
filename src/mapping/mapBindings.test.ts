import { type DataFrame, type Field, type Labels } from '@grafana/data';
import { ALL_OBJECTS } from '../allObjects';
import { type Binding } from './binding';
import { mapBindings } from './mapBindings';

const field = (name: string, type: string, values: unknown[], labels?: Labels) =>
  ({ name, type, values, labels, config: {} }) as Field;
const frame = (fields: Field[], refId = 'A'): DataFrame => ({ refId, fields, length: fields[0]?.values.length ?? 0 });
const series = (labels: Labels, points: Array<[number, unknown]>, refId?: string) =>
  frame(
    [
      field(
        'Time',
        'time',
        points.map(([time]) => time)
      ),
      field(
        'Value',
        'number',
        points.map(([, value]) => value),
        labels
      ),
    ],
    refId
  );
const binding = (changes: Partial<Binding> = {}): Binding => ({
  objectId: 'web',
  labelName: 'instance',
  labelValue: '',
  metric: 'cpu',
  ...changes,
});
const objects = (...ids: string[]) => ids.map((id) => ({ id, isArea: false }));
/** The number each binding produced, or its state when it has none. */
const valuesOf = (bindings: Binding[], frames: DataFrame[]) =>
  mapBindings(objects('web', 'db', 'db>web'), bindings, frames).results.map((r) =>
    r.state === 'value' ? r.value : r.state
  );

describe('mapBindings', () => {
  it('matches series to objects by the configured label', () => {
    const frames = [series({ instance: 'web' }, [[1, 10]]), series({ instance: 'db' }, [[1, 20]])];

    expect(valuesOf([binding(), binding({ objectId: 'db' })], frames)).toEqual([10, 20]);
  });

  it('uses the label value when the binding gives one', () => {
    const frames = [series({ instance: 'web' }, [[1, 10]]), series({ instance: '10.0.0.1:9100' }, [[1, 20]])];

    expect(valuesOf([binding({ labelValue: '10.0.0.1:9100' })], frames)).toEqual([20]);
  });

  it('binds links as well as nodes', () => {
    expect(valuesOf([binding({ objectId: 'db>web' })], [series({ instance: 'db>web' }, [[1, 5]])])).toEqual([5]);
  });

  it('only reads the query the binding names', () => {
    const frames = [series({ instance: 'web' }, [[1, 10]], 'A'), series({ instance: 'web' }, [[1, 20]], 'B')];

    expect(valuesOf([binding({ refId: 'A' }), binding({ refId: 'B' })], frames)).toEqual([10, 20]);
  });

  it('warns when a binding takes the place of an earlier one, by having its object and metric name', () => {
    const [first, other, again] = [binding(), binding({ metric: 'memory' }), binding({ labelValue: 'db' })];
    const frames = [series({ instance: 'web' }, [[1, 10]])];

    expect(mapBindings(objects('web'), [first, other, again], frames).warnings).toEqual([
      { type: 'duplicate-metric', row: 2, binding: again },
      { type: 'no-matching-series', row: 2, binding: again },
    ]);
  });

  describe('aggregation', () => {
    // Last values: 4 at t=30, 9 at t=20, 2 at t=10. The larger, older points must not count.
    const frames = [
      series({ instance: 'web', cpu: '0' }, [
        [10, 100],
        [30, 4],
      ]),
      series({ instance: 'web', cpu: '1' }, [
        [10, 50],
        [20, 9],
      ]),
      series({ instance: 'web', cpu: '2' }, [[10, 2]]),
    ];

    it.each([
      [undefined, 4],
      ['last', 4],
      ['mean', 5],
      ['max', 9],
      ['sum', 15],
    ] as const)('%s of several matching series is %d', (aggregation, expected) => {
      expect(valuesOf([binding({ aggregation })], frames)).toEqual([expected]);
    });

    it('returns the field the value came from', () => {
      const fieldFor = (aggregation: Binding['aggregation']) =>
        mapBindings(objects('web'), [binding({ aggregation })], frames).results[0]?.field;

      expect(fieldFor('last')).toBe(frames[0].fields[1]);
      expect(fieldFor('max')).toBe(frames[1].fields[1]);
      expect(fieldFor('sum')).toBe(frames[0].fields[1]);
    });

    it('goes by time, not row order', () => {
      const newestFirst = series({ instance: 'web' }, [
        [20, 7],
        [10, 3],
      ]);

      expect(valuesOf([binding()], [newestFirst])).toEqual([7]);
    });

    it('ignores null and NaN', () => {
      const gaps = [
        series({ instance: 'web', cpu: '0' }, [
          [10, 6],
          [20, null],
          [30, NaN],
        ]),
        series({ instance: 'web', cpu: '1' }, [[30, null]]),
        series({ instance: 'web', cpu: '2' }, [[5, 0]]),
      ];

      expect(valuesOf([binding(), binding({ aggregation: 'mean' })], gaps)).toEqual([6, 3]);
    });
  });

  describe('no data', () => {
    it('gives no value and warns when no series matches', () => {
      const unmatched = binding({ metric: 'mem' });
      const { results, warnings } = mapBindings(
        objects('web', 'db'),
        [binding({ objectId: 'db' }), unmatched],
        [series({ instance: 'db' }, [[1, 1]])]
      );

      expect(results).toMatchObject([{ state: 'value' }, { state: 'no-data', binding: unmatched }]);
      expect(warnings).toEqual([{ type: 'no-matching-series', row: 1, binding: unmatched }]);
    });

    it('does not warn when a series matches but holds no numbers', () => {
      const empty = series({ instance: 'web' }, [[1, null]]);
      const { results, warnings } = mapBindings(objects('web'), [binding()], [empty]);

      expect(results).toEqual([{ state: 'no-data', row: 0, binding: binding(), field: empty.fields[1] }]);
      expect(warnings).toEqual([]);
    });
  });

  it('ignores a binding to an unknown object, warns, and maps the rest', () => {
    const unknown = binding({ objectId: 'gone', labelValue: 'web' });
    const { results, warnings } = mapBindings(
      objects('web'),
      [unknown, binding()],
      [series({ instance: 'web' }, [[1, 3]])]
    );

    expect(results).toMatchObject([{ state: 'value', value: 3, binding: { objectId: 'web' } }]);
    expect(warnings).toEqual([{ type: 'unknown-object', row: 0, binding: unknown }]);
  });

  describe('a binding for all objects', () => {
    const all = (changes: Partial<Binding> = {}) => binding({ objectId: ALL_OBJECTS, ...changes });
    const diagram = [...objects('web', 'db', 'db>web'), { id: 'zone', isArea: true }];
    const frames = ['web', 'db>web', 'zone'].map((instance, i) => series({ instance }, [[1, i + 1]]));
    const shown = (bindings: Binding[], data = frames) =>
      mapBindings(diagram, bindings, data).results.map((r) => [
        r.row,
        r.binding.objectId,
        r.state === 'value' ? r.value : r.state,
      ]);

    it('feeds every object and link that has a series, but no area', () => {
      expect(shown([all()])).toEqual([
        [0, 'web', 1],
        [0, 'db>web', 2],
      ]);
      expect(mapBindings(diagram, [all()], frames).warnings).toEqual([]);
    });

    it('goes by the id of each object, whatever label value was left in the binding', () => {
      expect(shown([all({ labelValue: 'web' })])).toEqual(shown([all()]));
    });

    it('gives the objects without a series no data when it is told to, still leaving out areas', () => {
      expect(shown([all({ showNoData: true })])).toEqual([
        [0, 'web', 1],
        [0, 'db', 'no-data'],
        [0, 'db>web', 2],
      ]);
    });

    it('gives way to a binding for one object with the same metric, in either order, even one without data', () => {
      const [web, memory] = [binding({ labelValue: 'zone' }), all({ metric: 'memory' })];

      expect(shown([all(), web, memory])).toEqual([
        [0, 'db>web', 2],
        [1, 'web', 3],
        [2, 'web', 1],
        [2, 'db>web', 2],
      ]);
      expect(shown([binding({ labelValue: 'gone' }), all()])).toEqual([
        [0, 'web', 'no-data'],
        [1, 'db>web', 2],
      ]);
    });

    it('gives way to a later one with the same metric, even where that has no series', () => {
      const other = series({ host: 'web' }, [[1, 9]]);
      expect(shown([all(), all({ labelName: 'host' })], [...frames, other])).toEqual([[1, 'web', 9]]);
    });

    it('warns when no object has a series, and when another has its metric', () => {
      const other = [series({ instance: 'zone' }, [[1, 1]])];

      expect(mapBindings(diagram, [all({ showNoData: true })], other).warnings).toMatchObject([
        { type: 'no-matching-series', row: 0 },
      ]);
      expect(mapBindings(diagram, [all(), all()], frames).warnings).toMatchObject([
        { type: 'duplicate-metric', row: 1 },
      ]);
    });

    it('does not warn when the objects it matches all have a binding of their own', () => {
      const { results, warnings } = mapBindings(objects('web'), [binding(), all()], frames);

      expect(results).toHaveLength(1);
      expect(warnings).toEqual([]);
    });
  });

  describe('tables', () => {
    it('matches rows by a label column, treating each label set as one series', () => {
      const table = frame([
        field('Time', 'time', [10, 20, 20, 20]),
        field('instance', 'string', ['web', 'web', 'web', 'db']),
        field('disk', 'string', ['a', 'a', 'b', 'a']),
        field('Value', 'number', [100, 1, 2, 50]),
      ]);

      expect(valuesOf([binding({ aggregation: 'sum' }), binding({ objectId: 'db' })], [table])).toEqual([3, 50]);
    });

    it('matches a label column that holds numbers without reading it as a value', () => {
      const table = frame([field('code', 'number', [200, 500]), field('Value', 'number', [9, 4])]);

      expect(valuesOf([binding({ labelName: 'code', labelValue: '500' })], [table])).toEqual([4]);
    });

    it('takes the last row when there is no time column', () => {
      const table = frame([field('instance', 'string', ['web', 'web']), field('Value', 'number', [1, 2])]);

      expect(valuesOf([binding()], [table])).toEqual([2]);
    });

    it('matches rows by a Loki labels field, ignoring the per-line columns', () => {
      const table = frame([
        field('labels', 'other', [
          { instance: 'web', job: 'a' },
          { job: 'a', instance: 'web' },
          { instance: 'web', job: 'b' },
          { instance: 'db', job: 'a' },
        ]),
        field('Time', 'time', [30, 10, 20, 40]),
        field('Line', 'string', ['l1', 'l2', 'l3', 'l4']),
        field('id', 'string', ['1', '2', '3', '4']),
        field('duration', 'number', [5, 100, 7, 1]),
      ]);

      expect(valuesOf([binding(), binding({ aggregation: 'sum' })], [table])).toEqual([5, 12]);
    });

    it('keeps rows apart by a label column that is not among their Loki labels', () => {
      const table = frame([
        field('labels', 'other', [{ job: 'a' }, { job: 'a' }]),
        field('host', 'string', ['web', 'db']),
        field('Value', 'number', [1, 2]),
      ]);

      const byHost = binding({ labelName: 'host' });
      expect(valuesOf([byHost, { ...byHost, objectId: 'db' }], [table])).toEqual([1, 2]);
    });

    it('warns when no row has the label value', () => {
      const table = frame([field('instance', 'string', ['db', null]), field('Value', 'number', [1, 2])]);

      expect(mapBindings(objects('web'), [binding()], [table]).warnings).toMatchObject([
        { type: 'no-matching-series' },
      ]);
    });
  });
});
