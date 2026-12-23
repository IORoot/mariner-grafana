import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { FieldType, toDataFrame, type StandardEditorProps } from '@grafana/data';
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
const editor = (value: Binding[], source = SOURCE, data = [series('web')]) => {
  const props = { value, onChange, context: { data, options: { source } } };
  return <BindingsEditor {...(props as unknown as StandardEditorProps<Binding[], unknown, MarinerOptions>)} />;
};
const row = (number: number) => within(screen.getByRole('group', { name: `Binding ${number}` }));
const optionsOf = async (combobox: HTMLElement) => {
  fireEvent.click(combobox);
  return (await screen.findAllByRole('option')).map((option) => option.textContent);
};

beforeAll(() => {
  // The dropdown only makes the options that fit, and jsdom has no layout.
  jest.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(400);
});
afterAll(() => jest.restoreAllMocks());
beforeEach(() => onChange.mockClear());

describe('BindingsEditor', () => {
  it('offers the objects in the diagram, and binds the one chosen', async () => {
    render(editor([web]));
    expect(await optionsOf(row(1).getByLabelText('Object'))).toEqual(['webWeb server', 'dbdatabase', 'web>dblink']);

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
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith([{ ...web, refId: 'B' }]));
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

  it('asks for an object on a new row', async () => {
    render(editor([{ ...web, objectId: '' }]));
    expect(await row(1).findByText('Choose an object')).toBeInTheDocument();
  });

  it('goes by the last source that parsed while the source is broken', async () => {
    const { rerender } = render(editor([{ ...web, objectId: 'gone' }]));
    await row(1).findByRole('status');

    rerender(editor([web], 'nonsense web'));
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
    expect(await optionsOf(row(1).getByLabelText('Object'))).toHaveLength(3);
  });
});
