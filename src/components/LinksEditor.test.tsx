import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { type StandardEditorProps } from '@grafana/data';
import { type ObjectLink } from '../links/objectLink';
import { type MarinerOptions } from '../types';
import { LinksEditor } from './LinksEditor';

const SOURCE = 'server web "Web server"\ndatabase db\nweb --> db';
const web: ObjectLink = { objectId: 'web', url: '/d/web', newTab: false };

const onChange = jest.fn();
const editor = (value: ObjectLink[], source = SOURCE) => {
  const props = { value, onChange, context: { data: [], options: { source } } };
  return <LinksEditor {...(props as unknown as StandardEditorProps<ObjectLink[], unknown, MarinerOptions>)} />;
};
const buttons = () =>
  screen.queryAllByRole('button').filter((button) => button.matches('[aria-expanded]:not([aria-haspopup])'));
/** The form of a row, which this opens if it is closed. */
const row = (number: number) => {
  const name = `Data link ${number}`;
  if (!screen.queryByRole('group', { name })) {
    fireEvent.click(buttons()[number - 1]);
  }
  return within(screen.getByRole('group', { name }));
};

beforeAll(() => {
  // The dropdown only makes the options that fit, and jsdom has no layout.
  jest.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(400);
  // jsdom has no layout to scroll.
  Element.prototype.scrollIntoView = jest.fn();
});
afterAll(() => jest.restoreAllMocks());
beforeEach(() => onChange.mockClear());

describe('LinksEditor', () => {
  it('shows the object and URL of each link on a line, which opens and closes its form', async () => {
    render(editor([web, { ...web, objectId: '*' }, { ...web, objectId: 'gone' }]));
    expect(await screen.findByRole('button', { name: 'gone → /d/web Has a problem' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All objects → /d/web' })).toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();

    const line = screen.getByRole('button', { name: 'web → /d/web' });
    fireEvent.click(line);
    expect(screen.getByRole('group', { name: 'Data link 1' })).toBeInTheDocument();
    fireEvent.click(line);
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('adds an empty link, and removes one', () => {
    const { rerender } = render(editor([web]));
    fireEvent.click(screen.getByRole('button', { name: 'Add data link' }));
    const added = [web, { objectId: '', url: '', newTab: false }];
    expect(onChange).toHaveBeenLastCalledWith(added);

    rerender(editor(added));
    fireEvent.click(row(1).getByRole('button', { name: 'Remove data link' }));
    expect(onChange).toHaveBeenLastCalledWith([added[1]]);
  });

  it('sets the object, from those in the diagram', async () => {
    render(editor([web]));
    fireEvent.click(row(1).getByLabelText('Object'));
    fireEvent.click(await screen.findByRole('option', { name: /^db/ }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith([{ ...web, objectId: 'db' }]));
  });

  it('offers all objects first, and stores them as "*"', async () => {
    render(editor([web]));
    fireEvent.click(row(1).getByLabelText('Object'));
    const [first] = await screen.findAllByRole('option');
    expect(first).toHaveTextContent('All objects');
    fireEvent.click(first);
    await waitFor(() => expect(onChange).toHaveBeenCalledWith([{ ...web, objectId: '*' }]));
  });

  it('warns of a second link for all objects, but not of the first', async () => {
    const all = { ...web, objectId: '*' };
    render(editor([web, all, all]));
    expect(await row(3).findByRole('status')).toHaveTextContent(
      'All objects have a link already, which is the one that opens'
    );
    expect(row(2).queryByRole('status')).not.toBeInTheDocument();
  });

  it('sets the URL when it is left, and whether to open a new tab', () => {
    render(editor([web, web]));
    const url = row(2).getByLabelText('URL');
    fireEvent.change(url, { target: { value: '/d/db' } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(url);
    const changed = [web, { ...web, url: '/d/db' }];
    expect(onChange).toHaveBeenLastCalledWith(changed);

    fireEvent.click(row(1).getByLabelText('Open in new tab'));
    expect(onChange).toHaveBeenLastCalledWith([{ ...web, newTab: true }, changed[1]]);
  });

  it('keeps a URL that is left by clicking on something else in the editor', () => {
    // Grafana gives the editor its new value some time after the change, and that click can come before.
    render(editor([web]));
    const url = row(1).getByLabelText('URL');
    fireEvent.change(url, { target: { value: '/d/db' } });
    fireEvent.blur(url);
    fireEvent.click(row(1).getByLabelText('Open in new tab'));
    expect(onChange).toHaveBeenLastCalledWith([{ ...web, url: '/d/db', newTab: true }]);
  });

  it('warns of a link that can never open', async () => {
    const link = (objectId: string) => ({ ...web, objectId });
    render(editor([web, link('gone'), link(''), link('web')]));
    expect(await row(2).findByText('"gone" is not in the diagram')).toBeInTheDocument();
    expect(row(3).getByText('Choose an object')).toBeInTheDocument();
    expect(row(4).getByText('"web" has a link already, which is the one that opens')).toBeInTheDocument();
    expect(row(1).queryByRole('status')).not.toBeInTheDocument();
  });

  describe('with more than 20 rows', () => {
    const many = (count: number): ObjectLink[] =>
      Array.from({ length: count }, (_, i) => ({ ...web, objectId: i ? `s${i + 1}` : 'gone', url: `/d/${i + 1}` }));
    const source = `server spare\n${Array.from({ length: 30 }, (_, i) => `server s${i + 1}`).join('\n')}`;
    const lines = () => screen.queryAllByRole('button', { expanded: false, name: /^(?!Export$)/ });
    const forms = () => screen.queryAllByRole('group').map((form) => form.getAttribute('aria-label'));
    /** Holds the list as Grafana does. */
    const Held = ({ initial }: { initial: ObjectLink[] }) => {
      const [value, setValue] = React.useState(initial);
      onChange.mockImplementation(setValue);
      return editor(value, source);
    };

    afterEach(() => onChange.mockReset());

    it('can be searched, which a shorter list cannot', () => {
      const { rerender } = render(editor(many(20), source));
      expect(lines()).toHaveLength(20);
      expect(screen.queryByPlaceholderText('Search data links')).not.toBeInTheDocument();

      rerender(editor(many(21), source));
      expect(lines()).toHaveLength(21);
      expect(screen.getByPlaceholderText('Search data links')).toBeInTheDocument();
    });

    it('finds a row by its URL or its problem, and keeps it open while it is put right', async () => {
      render(<Held initial={many(30)} />);
      await screen.findByLabelText('Has a problem');
      const search = screen.getByPlaceholderText('Search data links');
      fireEvent.change(search, { target: { value: '/D/30' } });
      expect(lines()).toHaveLength(1);
      fireEvent.change(search, { target: { value: '' } });

      fireEvent.click(screen.getByLabelText('Problems only'));
      expect(lines()).toHaveLength(1);
      fireEvent.click(lines()[0]);
      fireEvent.click(row(1).getByLabelText('Object'));
      fireEvent.click(await screen.findByRole('option', { name: /^spare/ }));
      await waitFor(() => expect(screen.queryByLabelText('Has a problem')).not.toBeInTheDocument());
      expect(forms()).toEqual(['Data link 1']);
    });

    it('opens a row that is added, and no other when it is removed', () => {
      render(<Held initial={many(25)} />);
      fireEvent.click(screen.getByRole('button', { name: 'Add data link' }));
      expect(forms()).toEqual(['Data link 26']);
      fireEvent.click(screen.getByRole('button', { name: 'Remove data link' }));
      expect(forms()).toEqual([]);
      expect(onChange).toHaveBeenLastCalledWith(many(25));
    });
  });

  describe('importing', () => {
    const paste = (text: string) => {
      fireEvent.click(screen.getByRole('button', { name: 'Import' }));
      const dialog = within(screen.getByRole('dialog', { name: 'Import data links' }));
      fireEvent.change(dialog.getByLabelText('Or paste it here'), { target: { value: text } });
      return dialog;
    };
    const apply = () => fireEvent.click(screen.getByRole('button', { name: 'Import rows' }));
    const db: ObjectLink = { objectId: 'db', url: '/d/db', newTab: true };

    it('shows what pasted text will change, and changes it only once that is confirmed', async () => {
      render(editor([web, { ...web, objectId: 'gone' }]));
      await row(2).findByRole('status');
      const dialog = paste('object,url,new_tab\nweb,/new,\ndb,/d/db,yes\nlater,/d/later,\ndb,,');

      expect(dialog.getByRole('status')).toHaveTextContent('2 new, 1 updated, 0 unchanged, 0 removed, 1 faulty');
      expect(dialog.getByText('Line 5: no url')).toBeInTheDocument();
      expect(dialog.getByText('Line 4: "later" is not in the diagram')).toBeInTheDocument();
      expect(onChange).not.toHaveBeenCalled();

      apply();
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith([
        { ...web, url: '/new' },
        { ...web, objectId: 'gone' },
        db,
        { objectId: 'later', url: '/d/later', newTab: false },
      ]);
    });

    it('replaces the list when that is chosen, and closes the open row, as rows can move', () => {
      render(editor(Array.from({ length: 21 }, (_, index) => ({ ...web, objectId: `s${index}` }))));
      fireEvent.click(screen.getByRole('button', { name: /^s5 / }));
      expect(screen.getByRole('group', { name: 'Data link 6' })).toBeInTheDocument();
      fireEvent.click(paste('object,url,new_tab\ndb,/d/db,yes').getByLabelText('Replace'));
      apply();

      expect(onChange).toHaveBeenCalledWith([db]);
      expect(screen.queryByRole('group', { name: 'Data link 6' })).not.toBeInTheDocument();
    });
  });

  describe('exporting', () => {
    const createObjectURL = jest.fn((_: Blob) => 'blob:file');
    const names: string[] = [];
    const originals = { createObjectURL: URL.createObjectURL, revokeObjectURL: URL.revokeObjectURL };

    beforeAll(() => {
      // jsdom has neither of these, and does not download.
      Object.assign(URL, { createObjectURL, revokeObjectURL: jest.fn() });
      jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
        names.push(this.download);
      });
    });
    afterAll(() => Object.assign(URL, originals));

    const exportAs = async (type: string) => {
      fireEvent.click(screen.getByRole('button', { name: 'Export' }));
      fireEvent.click(await screen.findByRole('menuitem', { name: type }));
      const reader = new FileReader();
      reader.readAsText(createObjectURL.mock.lastCall![0]);
      await waitFor(() => expect(reader.result).not.toBeNull());
      return { name: names.at(-1), text: String(reader.result) };
    };

    it('downloads the list as CSV or JSON', async () => {
      render(editor([web]));
      expect(await exportAs('CSV')).toEqual({ name: 'data-links.csv', text: 'object,url,new_tab\nweb,/d/web,false\n' });
      const { name, text } = await exportAs('JSON');
      expect(name).toBe('data-links.json');
      expect(JSON.parse(text)).toEqual([{ object: 'web', url: '/d/web', new_tab: false }]);
    });

    it('gives an empty list a row for every object, once they are known', async () => {
      render(editor([]));
      const button = screen.getByRole('button', { name: 'Export' });
      expect(button).toBeDisabled();
      await waitFor(() => expect(button).toBeEnabled());
      expect((await exportAs('CSV')).text).toBe('object,url,new_tab\nweb,,false\ndb,,false\nweb>db,,false\n');
    });
  });
});
