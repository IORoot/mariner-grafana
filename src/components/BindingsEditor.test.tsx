import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { FieldType, ThresholdsMode, toDataFrame, type StandardEditorProps, type ThresholdsConfig } from '@grafana/data';
import { type Binding } from '../mapping/binding';
import { type MarinerOptions } from '../types';
import { BindingsEditor } from './BindingsEditor';

const SOURCE = 'server web "Web server"\ndatabase db\nweb --> db';
const web: Binding = {
  objectId: 'web',
  labelName: 'instance',
  labelValue: '',
  refId: '',
  metric: 'cpu',
  aggregation: 'last',
};
const series = (instance: string, refId = 'A') =>
  toDataFrame({ refId, fields: [{ name: 'Value', type: FieldType.number, values: [1], labels: { instance } }] });

const onChange = jest.fn();
const editor = (
  value: Binding[],
  source = SOURCE,
  data = [series('web')],
  { thresholds, thresholdColours = true }: { thresholds?: ThresholdsConfig[]; thresholdColours?: boolean } = {}
) => {
  const instanceState = thresholds && { thresholds };
  const props = { value, onChange, context: { data, options: { source, thresholdColours }, instanceState } };
  return <BindingsEditor {...(props as unknown as StandardEditorProps<Binding[], unknown, MarinerOptions>)} />;
};
const buttons = () =>
  screen.queryAllByRole('button').filter((button) => button.matches('[aria-expanded]:not([aria-haspopup])'));
/** The form of a row, which this opens if it is closed. */
const row = (number: number) => {
  const name = `Binding ${number}`;
  if (!screen.queryByRole('group', { name })) {
    fireEvent.click(buttons()[number - 1]);
  }
  return within(screen.getByRole('group', { name }));
};
const optionsOf = async (combobox: HTMLElement) => {
  fireEvent.click(combobox);
  return (await screen.findAllByRole('option')).map((option) => option.textContent);
};

beforeAll(() => {
  // The dropdown only makes the options that fit, and jsdom has no layout.
  jest.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(400);
  Element.prototype.scrollIntoView = jest.fn();
});
afterAll(() => jest.restoreAllMocks());
beforeEach(() => onChange.mockClear());

describe('BindingsEditor', () => {
  it('offers the objects in the diagram, and binds the one chosen', async () => {
    render(editor([web]));
    // The objects are there once the source is parsed.
    fireEvent.click(row(1).getByLabelText('Object'));
    await screen.findByRole('option', { name: /^db/ });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'All objectsevery object and connection, except areas',
      'webWeb server',
      'dbdatabase',
      'web>dblink',
    ]);

    fireEvent.click(screen.getByRole('option', { name: /^db/ }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith([{ ...web, objectId: 'db' }]));
  });

  it('adds a row that matches on the same label as the one before, and removes rows', () => {
    const { rerender } = render(editor([{ ...web, labelName: 'host' }]));
    fireEvent.click(screen.getByRole('button', { name: 'Add binding' }));
    const [[added]] = onChange.mock.calls;
    expect(added).toHaveLength(2);
    expect(added[1]).toMatchObject({ objectId: '', labelName: 'host', labelValue: '', aggregation: 'last' });

    rerender(editor(added));
    fireEvent.click(row(1).getByRole('button', { name: 'Remove binding' }));
    expect(onChange).toHaveBeenLastCalledWith([added[1]]);
  });

  it('sums each binding up on a line, which opens its form', async () => {
    render(editor([web, { ...web, labelValue: '10.0.0.5:9100' }, { ...web, objectId: '' }]));
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'No object:cpu > instance: Has a problem' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'web:cpu > instance:web' })).toBeInTheDocument();

    const line = screen.getByRole('button', { name: /^web:cpu > instance:10.0.0.5:9100/ });
    fireEvent.click(line);
    expect(screen.getByRole('group', { name: 'Binding 2' })).toBeInTheDocument();
    fireEvent.click(line);
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('warns when two rows give one object the same metric name', async () => {
    render(editor([web, web]));

    expect(await row(2).findByRole('status')).toHaveTextContent(
      '"web" has a metric "cpu" already, which this replaces'
    );
    expect(row(1).queryByRole('status')).not.toBeInTheDocument();
  });

  it('keeps the text of a field that is left for a click elsewhere, before Grafana gives back the new value', () => {
    render(editor([web]));
    const input = row(1).getByLabelText('Metric');
    fireEvent.change(input, { target: { value: 'typed' } });
    fireEvent.blur(input);
    fireEvent.click(screen.getByRole('button', { name: 'Add binding' }));

    expect(onChange).toHaveBeenLastCalledWith([{ ...web, metric: 'typed' }, expect.objectContaining({ objectId: '' })]);
  });

  it.each([
    ['Label', { labelName: 'typed' }],
    ['Label value', { labelValue: 'typed' }],
    ['Metric', { metric: 'typed' }],
  ])('applies the text of %s when it is left, not on every key', (label, change) => {
    render(editor([web, web]));
    const input = row(2).getByLabelText(label);
    fireEvent.change(input, { target: { value: 'typed' } });
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledWith([web, { ...web, ...change }]);
  });

  it('offers the ways to combine series, and the queries there are', async () => {
    render(editor([web], SOURCE, [series('web', 'A'), series('db', 'A'), series('web', 'B')]));
    expect(await optionsOf(row(1).getByLabelText('Combine series'))).toEqual(['Last', 'Mean', 'Max', 'Sum']);
    fireEvent.click(screen.getByRole('option', { name: 'Max' }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith([{ ...web, aggregation: 'max' }]));

    expect(await optionsOf(row(1).getByLabelText('Query'))).toEqual(['All queries', 'A', 'B']);
    fireEvent.click(screen.getByRole('option', { name: 'B' }));
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith([{ ...web, aggregation: 'max', refId: 'B' }]));
  });

  it('warns on the row that names a missing object or has no series, until that is put right', async () => {
    const bindings = [web, { ...web, objectId: 'gone' }, { ...web, objectId: 'db', refId: 'A' }];
    const { rerender } = render(editor(bindings));

    expect(await row(2).findByText('"gone" is not in the diagram')).toBeInTheDocument();
    expect(row(3).getByText('No series from query A has instance = "db"')).toBeInTheDocument();
    expect(row(1).queryByRole('status')).not.toBeInTheDocument();

    rerender(editor(bindings, `${SOURCE}\nserver gone`, [series('web'), series('db'), series('gone')]));
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
  });

  describe('a binding for all objects', () => {
    const all: Binding = { ...web, objectId: '*' };

    it('is made by choosing "All objects"', async () => {
      render(editor([web]));
      await optionsOf(row(1).getByLabelText('Object'));
      fireEvent.click(screen.getByRole('option', { name: /^All objects/ }));

      await waitFor(() => expect(onChange).toHaveBeenCalledWith([all]));
    });

    it('has a switch for "no data" in place of the label value', () => {
      const { rerender } = render(editor([web, all]));
      expect(row(1).queryByLabelText('Show "no data"')).not.toBeInTheDocument();
      expect(row(2).queryByLabelText('Label value')).not.toBeInTheDocument();
      fireEvent.click(row(2).getByLabelText('Show "no data"'));
      expect(onChange).toHaveBeenLastCalledWith([web, { ...all, showNoData: true }]);

      rerender(editor([web, { ...all, showNoData: true }]));
      fireEvent.click(row(2).getByLabelText('Show "no data"'));
      expect(onChange).toHaveBeenLastCalledWith([web, { ...all, showNoData: false }]);
    });

    it('warns when it matches no object, and when another has the same metric', async () => {
      render(editor([all, all, { ...all, metric: 'mem', labelName: 'host', refId: 'A' }]));

      expect(await row(2).findByRole('status')).toHaveTextContent(
        'All objects have a metric "cpu" already, which this replaces'
      );
      expect(row(3).getByRole('status')).toHaveTextContent(
        'No series from query A has the id of an object as its host'
      );
      expect(row(1).queryByRole('status')).not.toBeInTheDocument();
    });
  });

  it('asks for an object on a new row', async () => {
    render(editor([{ ...web, objectId: '' }]));
    expect(await row(1).findByText('Choose an object')).toBeInTheDocument();
  });

  it('goes by the last source that parsed while the source is broken', async () => {
    const { rerender } = render(editor([{ ...web, objectId: 'gone' }]));
    await row(1).findByRole('status');

    rerender(editor([web], 'nonsense web'));
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
    expect(await optionsOf(row(1).getByLabelText('Object'))).toHaveLength(4);
  });

  describe('with more than 20 rows', () => {
    const many = (count: number): Binding[] =>
      Array.from({ length: count }, (_, i) => ({ ...web, objectId: i === 6 ? 'gone' : 'web', metric: `m${i + 1}` }));
    const lines = () =>
      screen.queryAllByRole('button', { expanded: false, name: /^(?!Export$)/ }).map((line) => line.textContent);
    const forms = () => screen.queryAllByRole('group').map((form) => form.getAttribute('aria-label'));
    const line = (name: RegExp) => screen.getByRole('button', { name });
    const search = (text: string) =>
      fireEvent.change(screen.getByPlaceholderText('Search bindings'), { target: { value: text } });
    const scrolled = jest.fn();
    /** Holds the list as Grafana does. */
    const Held = ({ initial }: { initial: Binding[] }) => {
      const [value, setValue] = React.useState(initial);
      onChange.mockImplementation(setValue);
      return editor(value);
    };

    beforeAll(() => {
      // jsdom has no layout to scroll.
      Element.prototype.scrollIntoView = function () {
        scrolled(this.textContent);
      };
    });
    beforeEach(() => scrolled.mockClear());
    afterEach(() => onChange.mockReset());

    it('can be searched, and a shorter list cannot', async () => {
      const { rerender } = render(editor(many(20)));
      expect(lines()).toHaveLength(20);
      expect(screen.queryByPlaceholderText('Search bindings')).not.toBeInTheDocument();

      rerender(editor(many(21)));
      expect(lines()).toHaveLength(21);
      search('m21');
      expect(lines()).toEqual(['web:m21 > instance:web ']);
      rerender(editor(many(20)));
      expect(lines()).toHaveLength(20);
    });

    it('says "All objects" on the line of such a binding, and finds it by that', () => {
      render(editor([{ ...web, objectId: '*' }, ...many(20)]));
      search('all obj');
      expect(lines()).toEqual(['All objects:cpu > instance:its id ']);
    });

    it('opens the form of one row at a time, and closes it', () => {
      render(editor(many(21)));
      fireEvent.click(line(/:m3 /));
      expect(forms()).toEqual(['Binding 3']);
      fireEvent.click(line(/:m5 /));
      expect(forms()).toEqual(['Binding 5']);
      expect(line(/:m5 /)).toHaveAttribute('aria-expanded', 'true');
      fireEvent.click(line(/:m5 /));
      expect(forms()).toEqual([]);
    });

    it('finds rows by the text on their line, and those with a problem, and always keeps the open one', async () => {
      render(editor(many(30)));
      await screen.findByLabelText('Has a problem');
      search('WEB m2');
      expect(lines()).toHaveLength(11);
      search('gone');
      expect(lines()).toHaveLength(1);
      search('nothing');
      expect(screen.getByText('No rows match')).toBeInTheDocument();
      search('');
      fireEvent.click(line(/:m3 /));
      fireEvent.click(screen.getByLabelText('Problems only'));
      expect(lines()).toHaveLength(1);
      expect(forms()).toEqual(['Binding 3']);
      search('nothing');
      expect(forms()).toEqual(['Binding 3']);
      expect(lines()).toEqual([]);
    });

    it('opens an added row and brings it into view, also when it is the one that makes the list long', () => {
      render(<Held initial={many(20)} />);
      fireEvent.click(screen.getByRole('button', { name: 'Add binding' }));
      expect(forms()).toEqual(['Binding 21']);
      expect(scrolled).toHaveBeenLastCalledWith(expect.stringContaining('No object'));

      search('m1');
      scrolled.mockClear();
      fireEvent.click(screen.getByRole('button', { name: 'Add binding' }));
      expect(forms()).toEqual(['Binding 22']);
      expect(scrolled).toHaveBeenCalledTimes(1);
    });

    it('keeps the open row in view when its form grows, but not once it is closed', () => {
      const grow: Array<() => void> = [];
      const observer = jest.spyOn(window, 'ResizeObserver').mockImplementation((callback) => {
        const made = { observe: () => grow.push(() => callback([], made)), unobserve: () => {}, disconnect: () => {} };
        return made;
      });
      render(<Held initial={many(21)} />);
      fireEvent.click(line(/:m3 /));
      scrolled.mockClear();
      grow.forEach((tell) => tell());
      expect(scrolled).toHaveBeenLastCalledWith(expect.stringMatching(/^web:m3 /));

      fireEvent.click(line(/:m3 /));
      scrolled.mockClear();
      grow.forEach((tell) => tell());
      expect(scrolled).not.toHaveBeenCalled();
      observer.mockRestore();
    });

    it('opens no other row when the open one is removed', () => {
      render(<Held initial={many(23)} />);
      fireEvent.click(line(/:m3 /));
      fireEvent.click(screen.getByRole('button', { name: 'Remove binding' }));
      expect(forms()).toEqual([]);
      expect(lines()).toHaveLength(22);
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith(many(23).filter(({ metric }) => metric !== 'm3'));
    });

    it('keeps the open row when one above it was removed while the list was short', () => {
      render(<Held initial={many(19)} />);
      const add = screen.getByRole('button', { name: 'Add binding' });
      fireEvent.click(add);
      fireEvent.click(row(1).getByRole('button', { name: 'Remove binding' }));
      fireEvent.click(add);
      fireEvent.click(add);
      expect(forms()).toEqual(['Binding 21']);
    });
  });

  describe('the switch of each threshold step', () => {
    const thresholds = (mode = ThresholdsMode.Absolute, ...values: number[]): ThresholdsConfig => ({
      mode,
      steps: [-Infinity, ...values].map((value) => ({ value, color: 'red' })),
    });
    const two = [thresholds(ThresholdsMode.Absolute, 60, 80), thresholds(ThresholdsMode.Percentage, 90)];
    const show = (bindings: Binding[], more = {}) =>
      render(editor(bindings, SOURCE, undefined, { thresholds: two, ...more }));
    const switches = (number: number) =>
      row(number)
        .queryAllByRole('switch')
        .map((element) => [element.getAttribute('aria-label'), (element as HTMLInputElement).checked]);

    it("shows the steps of each binding's own series, highest first, with only the top one on", () => {
      show([web, web]);
      expect(switches(1)).toEqual([
        ['Colour from 80', true],
        ['Colour from 60', false],
        ['Colour from base', false],
      ]);
      expect(switches(2)).toEqual([
        ['Colour from 90%', true],
        ['Colour from base', false],
      ]);
    });

    it('stores what differs from the default, and nothing once it is put back', () => {
      show([web, { ...web, stepOverrides: [{ step: 90, on: false }] }]);
      fireEvent.click(row(1).getByRole('switch', { name: 'Colour from 60' }));
      expect(onChange).toHaveBeenLastCalledWith([
        { ...web, stepOverrides: [{ step: 60, on: true }] },
        expect.anything(),
      ]);

      fireEvent.click(row(2).getByRole('switch', { name: 'Colour from base' }));
      expect(onChange.mock.lastCall[0][1].stepOverrides).toEqual([
        { step: 90, on: false },
        { step: 'base', on: true },
      ]);

      expect(switches(2)[0]).toEqual(['Colour from 90%', false]);
      fireEvent.click(row(2).getByRole('switch', { name: 'Colour from 90%' }));
      expect(onChange.mock.lastCall[0][1].stepOverrides).toEqual([]);
    });

    it('is not there while threshold colours are off, or before the panel has told its thresholds', () => {
      const { rerender } = show([web], { thresholdColours: false });
      expect(switches(1)).toEqual([]);
      rerender(editor([web]));
      expect(switches(1)).toEqual([]);
    });
  });

  describe('importing', () => {
    const openDialog = () => {
      fireEvent.click(screen.getByRole('button', { name: 'Import' }));
      return within(screen.getByRole('dialog', { name: 'Import bindings' }));
    };
    const paste = (text: string) =>
      fireEvent.change(screen.getByLabelText('Or paste it here'), { target: { value: text } });
    const apply = () => fireEvent.click(screen.getByRole('button', { name: 'Import rows' }));
    const mem = expect.objectContaining({ objectId: 'db', metric: 'mem' });

    it('shows what pasted text will change, and changes it only once that is confirmed', async () => {
      render(editor([web, { ...web, metric: 'disk' }, { ...web, objectId: 'gone' }]));
      await row(3).findByRole('status');
      const dialog = openDialog();
      expect(screen.getByRole('button', { name: 'Import rows' })).toBeDisabled();
      paste('object,metric,query,owner\nweb,cpu,B,\nweb,disk,,\ndb,mem,,\nlater,mem,,\n,mem,,');

      expect(dialog.getByRole('status')).toHaveTextContent(
        '2 new, 1 updated, 1 unchanged, 0 removed, 1 faulty, 1 warning'
      );
      expect(dialog.getByText('Line 6: no object')).toBeInTheDocument();
      expect(dialog.getByText('Line 5: "later" is not in the diagram')).toBeInTheDocument();
      expect(dialog.getByText('Ignored columns: owner')).toBeInTheDocument();
      expect(onChange).not.toHaveBeenCalled();

      apply();
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith([
        { ...web, refId: 'B' },
        { ...web, metric: 'disk' },
        { ...web, objectId: 'gone' },
        mem,
        expect.objectContaining({ objectId: 'later' }),
      ]);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('replaces the list when that is chosen', () => {
      render(editor([web]));
      const dialog = openDialog();
      paste('object,metric\ndb,mem');
      expect(dialog.getByLabelText('Update and add')).toBeChecked();
      expect(dialog.getByText('Rows that are not in the file stay')).toBeInTheDocument();
      fireEvent.click(dialog.getByLabelText('Replace'));
      expect(dialog.getByText('Rows that are not in the file are removed')).toBeInTheDocument();
      expect(dialog.getByRole('status')).toHaveTextContent('1 new, 0 updated, 0 unchanged, 1 removed, 0 faulty');

      apply();
      expect(onChange).toHaveBeenCalledWith([mem]);
    });

    it('closes the open row of a long list, as rows can move', () => {
      Element.prototype.scrollIntoView = jest.fn();
      render(editor(Array.from({ length: 21 }, (_, index) => ({ ...web, metric: `m${index}` }))));
      fireEvent.click(screen.getByRole('button', { name: /:m5 / }));
      expect(row(6).getByLabelText('Metric')).toHaveValue('m5');
      openDialog();
      paste('object\ndb');
      apply();

      expect(screen.queryByRole('group', { name: /^Binding/ })).not.toBeInTheDocument();
    });

    it('takes a file', async () => {
      render(editor([web]));
      openDialog();
      const file = new File(['[{ "object": "db", "metric": "mem" }]'], 'bindings.json', { type: 'application/json' });
      fireEvent.change(screen.getByLabelText(/^File/), { target: { files: [file] } });

      expect(await screen.findByText(/^1 new/)).toBeInTheDocument();
      apply();
      expect(onChange).toHaveBeenCalledWith([web, mem]);
    });

    it('changes nothing when it is cancelled', () => {
      render(editor([web]));
      openDialog();
      paste('object\ndb');
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(onChange).not.toHaveBeenCalled();
    });

    it('says why text cannot be imported', () => {
      render(editor([web]));
      const dialog = openDialog();
      paste('object,combine\nweb,median');

      expect(dialog.getByRole('status')).toHaveTextContent('None of the rows can be used');
      expect(dialog.getByText('Line 2: combine is not last, mean, max or sum')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Import rows' })).toBeDisabled();
    });

    it('goes by the list as it is now, before Grafana gives back a change', () => {
      render(editor([web]));
      fireEvent.click(screen.getByRole('button', { name: 'Add binding' }));
      openDialog();
      paste('object,metric\ndb,mem');
      apply();

      expect(onChange).toHaveBeenLastCalledWith([web, expect.objectContaining({ objectId: '' }), mem]);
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
      expect(await exportAs('CSV')).toEqual({
        name: 'bindings.csv',
        text: 'object,metric,label,label_value,query,combine\nweb,cpu,instance,,,last\n',
      });
      const { name, text } = await exportAs('JSON');
      expect(name).toBe('bindings.json');
      expect(JSON.parse(text)).toEqual([
        {
          object: 'web',
          metric: 'cpu',
          label: 'instance',
          label_value: '',
          query: '',
          combine: 'last',
          colour_steps: [],
          show_no_data: false,
        },
      ]);
    });

    it('gives an empty list a row for every object, once they are known', async () => {
      render(editor([]));
      const button = screen.getByRole('button', { name: 'Export' });
      expect(button).toBeDisabled();
      await waitFor(() => expect(button).toBeEnabled());
      expect((await exportAs('CSV')).text).toBe(
        'object,metric,label,label_value,query,combine\nweb,value,instance,,,last\ndb,value,instance,,,last\nweb>db,value,instance,,,last\n'
      );
    });
  });
});
