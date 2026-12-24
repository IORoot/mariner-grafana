import { type ObjectLink } from '../links/objectLink';
import { type Binding } from '../mapping/binding';
import { bindingFormat } from './bindingFormat';
import { exportList, type FileType } from './exportList';
import { linkFormat } from './linkFormat';
import { type ListFormat } from './listFormat';
import { planImport } from './planImport';

const OBJECTS = [
  { id: 'dc', isArea: true },
  { id: 'web', isArea: false },
  { id: 'web>db', isArea: false },
];
const web: Binding = { objectId: 'web', metric: 'cpu', labelName: 'instance', labelValue: '' };

const BINDINGS: Binding[] = [
  { ...web, labelValue: 'not in use' },
  { ...web, labelValue: 'a, "b"\nc;\td', refId: 'B', aggregation: 'max' },
  { ...web, metric: '"load"', stepOverrides: [{ step: 'base', on: true }] },
  { ...web, objectId: '*', showNoData: true },
  { ...web, objectId: '' },
  { ...web, objectId: 'gone', labelName: '' },
];
const LINKS: ObjectLink[] = [
  { objectId: '', url: '', newTab: false },
  { objectId: 'web', url: '/d/x?ids=1,2&q="a"&host=${object}', newTab: true },
  { objectId: 'web', url: '/not-in-use', newTab: false },
  { objectId: 'web>db', url: '', newTab: false },
  { objectId: '*', url: '/d/all', newTab: false },
];

describe('exportList', () => {
  it('writes CSV with the columns of the import, except those it cannot hold', () => {
    expect(exportList(bindingFormat, 'csv', [{ ...web, labelValue: 'a,"b"', showNoData: true }])).toBe(
      'object,metric,label,label_value,query,combine\nweb,cpu,instance,"a,""b""",,last\n'
    );
    expect(exportList(linkFormat, 'csv', LINKS.slice(4))).toBe('object,url,new_tab\n*,/d/all,false\n');
  });

  it('writes the switches as JSON', () => {
    const stepOverrides = [{ step: 80, on: false }];
    expect(
      JSON.parse(exportList(bindingFormat, 'json', [{ ...web, objectId: '*', showNoData: true, stepOverrides }]))
    ).toEqual([
      {
        object: '*',
        metric: 'cpu',
        label: 'instance',
        label_value: '',
        query: '',
        combine: 'last',
        colour_steps: [{ step: 80, on: false }],
        show_no_data: true,
      },
    ]);
  });

  it('writes a row for every object that is not an area when the list is empty', () => {
    expect(exportList(bindingFormat, 'csv', [], OBJECTS)).toBe(
      'object,metric,label,label_value,query,combine\nweb,value,instance,,,last\nweb>db,value,instance,,,last\n'
    );
    expect(JSON.parse(exportList(linkFormat, 'json', [], OBJECTS))).toEqual([
      { object: 'web', url: '', new_tab: false },
      { object: 'web>db', url: '', new_tab: false },
    ]);
  });

  it('leaves out rows that are not in use, as another row has the same key', () => {
    expect(exportList(bindingFormat, 'json', BINDINGS)).not.toContain('not in use');
    expect(exportList(linkFormat, 'json', LINKS)).not.toContain('/not-in-use');
  });

  describe.each<FileType>(['csv', 'json'])('imported again as %s', (type) => {
    const roundTrip = <T extends { objectId: string }>(format: ListFormat<T>, list: T[], replace: boolean) =>
      planImport(format, exportList(format, type, list), list, replace);

    it.each([false, true])('changes nothing, with replace %s', (replace) => {
      const none = { added: 0, updated: 0, removed: 0 };
      expect(roundTrip(bindingFormat, BINDINGS, replace)).toMatchObject({ ...none, list: BINDINGS, unchanged: 4 });
      expect(roundTrip(linkFormat, LINKS, replace)).toMatchObject({ ...none, list: LINKS, unchanged: 2 });
    });

    it('gives another panel the same rows', () => {
      const [, second] = BINDINGS;
      expect(planImport(bindingFormat, exportList(bindingFormat, type, [second]), [], false).list).toMatchObject([
        second,
      ]);
    });
  });
});
