import { type Binding } from '../mapping/binding';
import { bindingFormat } from './bindingFormat';
import { planImport } from './planImport';

const OBJECTS = [{ id: 'web' }, { id: 'db' }];
const made = (objectId: string, changes: Partial<Binding> = {}): Binding => ({
  objectId,
  metric: 'value',
  labelName: 'instance',
  labelValue: '',
  refId: '',
  aggregation: 'last',
  ...changes,
});
const plan = (text: string, current: Binding[] = [], replace = false) =>
  planImport(bindingFormat, text, current, replace, OBJECTS);
const json = (...rows: unknown[]) => JSON.stringify(rows);

describe('planImport', () => {
  it('adds a row with only an object, with the defaults of the form', () => {
    expect(plan('object\nweb\n')).toMatchObject({ list: [made('web')], added: 1, faulty: [], warnings: [] });
    expect(plan(json({ object: 'web' })).list).toEqual([made('web')]);
  });

  it.each([
    ['commas', ','],
    ['semicolons', ';'],
    ['tabs', '\t'],
  ])('reads every column of a file with %s', (_, separator) => {
    const text = [
      ['object', 'metric', 'label', 'label_value', 'query', 'combine'],
      ['web', 'cpu', 'host', 'web-1', 'B', 'Max'],
    ]
      .map((cells) => cells.join(separator))
      .join('\r\n');
    expect(plan(text).list).toEqual([
      { objectId: 'web', metric: 'cpu', labelName: 'host', labelValue: 'web-1', refId: 'B', aggregation: 'max' },
    ]);
  });

  it('reads quoted values, with separators, quotes and line breaks in them', () => {
    const text = 'object,label_value,metric\nweb, "a, ""b""\nc" ,cpu\ndb,5" disk,\n,x,y';
    expect(plan(text)).toMatchObject({
      list: [made('web', { labelValue: 'a, "b"\nc', metric: 'cpu' }), made('db', { labelValue: '5" disk' })],
      faulty: ['Line 5: no object'],
    });
  });

  it("ignores Excel's hidden first character, and rows and columns without anything in them", () => {
    expect(plan('\uFEFFobject;metric;;\r\nweb;cpu;;\r\n;;;\r\n')).toMatchObject({
      list: [made('web', { metric: 'cpu' })],
      faulty: [],
      unknownColumns: [],
    });
    expect(plan(`\uFEFF ${json({ object: 'web' })}`).list).toEqual([made('web')]);
  });

  it('ignores the case of column names, takes a space for an underscore, and names unknown columns', () => {
    expect(plan('Object,LABEL Value,Owner,colour_steps\nweb,x,me,')).toMatchObject({
      list: [made('web', { labelValue: 'x' })],
      unknownColumns: ['Owner', 'colour_steps'],
    });
    expect(plan(json({ Object: 'web', 'Label Value': 'x' }, { object: 'db', owner: 'me' }))).toMatchObject({
      list: [made('web', { labelValue: 'x' }), made('db')],
      unknownColumns: ['owner'],
    });
  });

  it('reads the switches from JSON', () => {
    const colourSteps = [
      { step: 'base', on: true },
      { step: 80, on: false },
    ];
    expect(plan(json({ object: '*', colour_steps: colourSteps, show_no_data: true }))).toMatchObject({
      list: [made('*', { stepOverrides: colourSteps as Binding['stepOverrides'], showNoData: true })],
      warnings: [],
    });
  });

  it('updates a binding with the same object and metric, adds the rest and leaves the others', () => {
    const cpu = made('web', { metric: 'cpu', labelName: 'host', stepOverrides: [{ step: 80, on: false }] });
    const current = [made('web'), cpu, made('db')];
    const result = plan('object,metric,query\nweb,cpu,B\ndb,,\ndb,mem,', current);

    expect(result.list).toEqual([current[0], { ...cpu, refId: 'B' }, current[2], made('db', { metric: 'mem' })]);
    expect(result).toMatchObject({ added: 1, updated: 1, unchanged: 1, removed: 0 });
  });

  it('puts a setting back to its default for an empty cell', () => {
    const current = [made('web', { labelName: 'host', refId: 'B', aggregation: 'max', showNoData: true })];
    expect(plan('object,label,query,combine\nweb,,,', current).list).toEqual([made('web', { showNoData: true })]);
    expect(plan(json({ object: 'web', label: '', combine: null, show_no_data: null }), current).list).toEqual([
      made('web', { refId: 'B', showNoData: false }),
    ]);
  });

  it('counts a binding as unchanged when it only leaves out what the file spells out', () => {
    const current: Binding[] = [{ objectId: 'web', metric: 'cpu', labelName: 'instance', labelValue: '' }];
    const result = plan('object,metric,query,combine\nweb,cpu,,last', current);
    expect(result).toMatchObject({ updated: 0, unchanged: 1 });
    expect(result.list).toEqual(current);
  });

  it('counts colour switches as unchanged in whatever order Grafana saved what each holds', () => {
    const current = [made('web', { stepOverrides: [{ on: false, step: 80 }] })];
    expect(plan(json({ object: 'web', colour_steps: [{ step: 80, on: false }] }), current)).toMatchObject({
      updated: 0,
      unchanged: 1,
    });
  });

  it('replaces the list, but keeps what the file cannot hold on the rows that match', () => {
    const web = made('web', { stepOverrides: [{ step: 80, on: false }] });
    expect(plan('object,query\ndb,\nweb,B', [made('gone'), web], true)).toMatchObject({
      list: [{ ...web, refId: 'B' }, made('db')],
      added: 1,
      updated: 1,
      removed: 1,
    });
  });

  it('does not remove a binding whose row in the file is faulty', () => {
    const current = [made('web'), made('gone')];
    expect(plan('object,combine\nweb,median\ndb,', current, true)).toMatchObject({
      list: [made('web'), made('db')],
      removed: 1,
    });
  });

  it('skips faulty rows and says where they are and why', () => {
    expect(plan('object,combine\n,max\nweb,median\nweb,max,oops\ndb,max,').faulty).toEqual([
      'Line 2: no object',
      'Line 3: combine is not last, mean, max or sum',
      'Line 4: more values than columns',
    ]);
    const rows = json(
      { metric: 'cpu' },
      7,
      { object: ['web'] },
      { object: 'web', show_no_data: 'maybe' },
      { object: 'web', colour_steps: [{ step: 'top', on: true }] },
      { object: 'db' },
      {}
    );
    expect(plan(rows)).toMatchObject({
      list: [made('db')],
      faulty: [
        'Row 1: no object',
        'Row 2: not a row with column names',
        'Row 3: object is not text',
        'Row 4: show_no_data is not true or false',
        'Row 5: colour_steps is not a list of steps, each with "step" and "on"',
        'Row 7: no object',
      ],
    });
  });

  it('takes a value under a column without a name for a fault', () => {
    expect(plan('object,metric,\nweb,a,b\ndb,cpu,\n')).toMatchObject({
      list: [made('db', { metric: 'cpu' })],
      faulty: ['Line 2: more values than columns'],
    });
  });

  it('removes nothing when it cannot tell which binding a faulty row is for, and says why', () => {
    const current = [made('web'), made('db')];
    const warnings = (place: string) => [
      `Nothing is removed, because it is not clear which binding is meant here: ${place}`,
    ];
    expect(plan('label,object\na,b,web\nx,db\ny,', current, true)).toMatchObject({
      list: [made('web'), made('db', { labelName: 'x' })],
      removed: 0,
      warnings: warnings('Line 2, Line 4'),
    });
    expect(plan(json({ object: 'db' }, 7, { object: 'web', metric: [] }), current, true)).toMatchObject({
      list: current,
      warnings: warnings('Row 2, Row 3'),
    });
    // Without a row to remove there is nothing to say.
    expect(plan('label,object\na,b,web\nx,db', current).warnings).toEqual([]);
  });

  it('uses the last of two rows for the same binding, and says so', () => {
    expect(plan('object,query\nweb,A\nweb,B')).toMatchObject({
      list: [made('web', { refId: 'B' })],
      added: 1,
      warnings: ['Line 2: not used, because line 3 is for the same binding'],
    });
  });

  it('imports a row for an object that is not in the diagram, with a warning', () => {
    expect(plan('object\nlater\n*')).toMatchObject({
      list: [made('later'), made('*')],
      warnings: ['Line 2: "later" is not in the diagram'],
    });
  });

  it.each([
    ['nothing', '', 'There is nothing to import'],
    ['only column names', 'object,metric\n', 'There are no rows'],
    ['an empty list', '[]', 'There are no rows'],
    ['only faulty rows', 'object,combine\nweb,median', 'None of the rows can be used'],
    ['no object column', 'name,metric\nweb,cpu', 'There is no "object" column'],
    ['a column twice', 'object,label value,Label_Value\nweb,a,b', 'The column "label_value" is there twice'],
    ['a quote that never ends', 'object,metric\nweb,"cpu\ndb,mem', 'The quoted value on line 2 does not end'],
    ['JSON that is not a list', '{"object":"web"}', 'JSON has to be a list of rows'],
    ['broken JSON', '[{"object":', expect.stringMatching(/^This is not valid JSON: /)],
  ])('changes nothing for %s, and says why', (_, text, problem) => {
    const current = [made('web')];
    const result = plan(text, current, true);
    expect(result).toMatchObject({ problem, added: 0, updated: 0, removed: 0 });
    expect(result.list).toBe(current);
  });
});
