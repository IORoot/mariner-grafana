import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { type StandardEditorProps } from '@grafana/data';
import { type CodeEditor } from '@grafana/ui';
import { SourceEditor } from './SourceEditor';

const setModelMarkers = jest.fn();

// Monaco does not run in jsdom. Like the real one, this keeps the first onChange it is given.
jest.mock('@grafana/ui', () => {
  const { useEffect, useState } = jest.requireActual('react');
  const FakeCodeEditor = ({ value, onChange, onBlur, onEditorDidMount }: React.ComponentProps<typeof CodeEditor>) => {
    const [firstOnChange] = useState(() => onChange);
    useEffect(() => {
      const editor = { getModel: () => 'the model' };
      const monaco = { editor: { setModelMarkers }, MarkerSeverity: { Error: 8 } };
      onEditorDidMount?.(editor as never, monaco as never);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return (
      <textarea
        key={value}
        defaultValue={value}
        onChange={(event) => firstOnChange?.(event.currentTarget.value)}
        onBlur={(event) => onBlur?.(event.currentTarget.value)}
      />
    );
  };
  return { ...jest.requireActual('@grafana/ui'), CodeEditor: FakeCodeEditor };
});

const onChange = jest.fn();
const editor = (value: string, renderer = '') => {
  const props = {
    value,
    onChange,
    context: { data: [], options: { renderer } },
  } as unknown as StandardEditorProps<string>;
  return <SourceEditor {...props} />;
};
const type = (value: string) => fireEvent.change(screen.getByRole('textbox'), { target: { value } });
const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  jest.useFakeTimers();
  setModelMarkers.mockClear();
  onChange.mockClear();
});
afterEach(() => jest.useRealTimers());

describe('SourceEditor', () => {
  it('shows a mistake and its location once typing pauses, and clears it when it is fixed', async () => {
    render(editor('server web'));
    await wait(1000);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    type('server web\nnonsense db');
    await wait(100);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await wait(1000);
    expect(screen.getByRole('alert')).toHaveTextContent('Line 2, column 1: Unknown entity type "nonsense"');
    // Only leaving the editor or saving applies the text to the panel.
    expect(onChange).not.toHaveBeenCalled();

    type('server web\ndatabase db');
    await wait(1000);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('marks the mistake in the text, and removes the mark when it is fixed', async () => {
    render(editor('server web\nnonsense db'));
    await wait(1000);
    expect(setModelMarkers).toHaveBeenLastCalledWith('the model', expect.any(String), [
      expect.objectContaining({ startLineNumber: 2, startColumn: 1, message: 'Unknown entity type "nonsense"' }),
    ]);

    type('server web');
    await wait(1000);
    expect(setModelMarkers).toHaveBeenLastCalledWith('the model', expect.any(String), []);
  });

  it('reports a mistake that has no location in words only', async () => {
    render(editor('%%{ renderer: nope }%%\nserver web'));
    await wait(1000);

    expect(screen.getByRole('alert')).toHaveTextContent('Unknown renderer "nope"');
    expect(setModelMarkers).toHaveBeenLastCalledWith('the model', expect.any(String), []);
  });

  it('stops reporting an unknown renderer once the panel overrides it', async () => {
    const source = '%%{ renderer: nope }%%\nserver web';
    const { rerender } = render(editor(source));
    await wait(1000);
    expect(screen.getByRole('alert')).toBeInTheDocument();

    rerender(editor(source, 'minimal'));
    await wait(1000);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('checks a source that is changed from outside the editor', async () => {
    const { rerender } = render(editor('nonsense web'));
    await wait(1000);
    expect(screen.getByRole('alert')).toBeInTheDocument();

    rerender(editor('server web'));
    await wait(1000);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
