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
const row = (number: number) => within(screen.getByRole('group', { name: `Data link ${number}` }));

beforeAll(() => {
  // The dropdown only makes the options that fit, and jsdom has no layout.
  jest.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(400);
});
afterAll(() => jest.restoreAllMocks());
beforeEach(() => onChange.mockClear());

describe('LinksEditor', () => {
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
});
