import { type ObjectLink } from '../links/objectLink';
import { linkFormat } from './linkFormat';
import { planImport } from './planImport';

const made = (objectId: string, url: string, newTab = false): ObjectLink => ({ objectId, url, newTab });
const plan = (text: string, current: ObjectLink[] = [], replace = false) =>
  planImport(linkFormat, text, current, replace, [{ id: 'web' }, { id: 'db' }]);

describe('planImport for data links', () => {
  it('needs only an object and a URL, and keeps "*" and variables as they are written', () => {
    const url = '/d/abc?var-host=${object}&var-site=$site&from=${__from}';
    const expected = { list: [made('*', url)], added: 1, faulty: [], warnings: [] };
    expect(plan(`object,url\n*,${url}`)).toMatchObject(expected);
    expect(plan(JSON.stringify([{ object: '*', url }]))).toMatchObject(expected);
  });

  it.each([
    ['true', true],
    ['Yes', true],
    ['FALSE', false],
    ['no', false],
    ['', false],
  ])('reads "%s" as new_tab, from CSV and JSON', (written, newTab) => {
    const list = [made('web', '/d/web', newTab)];
    expect(plan(`object,url,new_tab\nweb,/d/web,${written}`).list).toEqual(list);
    expect(plan(JSON.stringify([{ object: 'web', url: '/d/web', new_tab: written }])).list).toEqual(list);
  });

  it.each([true, false])('reads a real %s from JSON', (newTab) => {
    expect(plan(JSON.stringify([{ object: 'web', url: '/d/web', new_tab: newTab }])).list).toEqual([
      made('web', '/d/web', newTab),
    ]);
  });

  it('skips faulty rows and says where they are and why', () => {
    expect(plan('object,url,new_tab\n,/d/x,\nweb,,\nweb,/d/web,maybe\ndb,/d/db,')).toMatchObject({
      list: [made('db', '/d/db')],
      faulty: ['Line 2: no object', 'Line 3: no url', 'Line 4: new_tab is not yes or no'],
    });
  });

  it('does not cut a URL with a comma short', () => {
    expect(plan('object,url\nweb,/d/web?ids=1,2\ndb,"/d/db?ids=1,2"')).toMatchObject({
      list: [made('db', '/d/db?ids=1,2')],
      faulty: ['Line 2: more values than columns'],
    });
  });

  it('matches on the object, and leaves new_tab as it is without a column for it', () => {
    const current = [made('web', '/old', true), made('gone', '/gone')];
    const text = 'object,url\nweb,/new\ndb,/d/db';
    const web = made('web', '/new', true);
    expect(plan(text, current)).toMatchObject({
      list: [web, current[1], made('db', '/d/db')],
      added: 1,
      updated: 1,
      removed: 0,
    });
    expect(plan(text, current, true)).toMatchObject({ list: [web, made('db', '/d/db')], removed: 1 });
  });

  it('updates the first of two links for one object, as that is the one that opens', () => {
    const second = made('web', '/second');
    expect(plan('object,url\nweb,/new', [made('web', '/first'), second]).list).toEqual([made('web', '/new'), second]);
  });

  it('does not cut a URL short at an unquoted comma', () => {
    const { faulty } = planImport(linkFormat, 'object,url,new_tab\nweb,/d/x?a=1,0', [], false);
    expect(faulty).toEqual(['Line 2: new_tab is not yes or no']);
  });
});
