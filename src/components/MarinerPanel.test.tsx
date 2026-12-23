import React from 'react';
import { render as renderDiagram, type View } from 'mariner-js';
import { render, screen, waitFor } from '@testing-library/react';
import { type PanelProps } from '@grafana/data';
import { type MarinerOptions } from '../types';
import { MarinerPanel } from './MarinerPanel';

// Drawing needs WebGL, which jsdom does not have. Parsing is Mariner's own.
jest.mock('mariner-js', () => ({ ...jest.requireActual('mariner-js'), render: jest.fn() }));

const dispose = jest.fn();

const panel = (source: string, width = 400) => {
  const props = { options: { source }, width, height: 300 } as PanelProps<MarinerOptions>;
  return <MarinerPanel {...props} />;
};

beforeEach(() => {
  dispose.mockClear();
  jest
    .mocked(renderDiagram)
    .mockReset()
    .mockImplementation(async (source, element) => {
      element.append(`drawn: ${source}`);
      return { dispose, setCamera: jest.fn() } as unknown as View;
    });
});

describe('MarinerPanel', () => {
  it('draws the source in its options, and draws again when that changes', async () => {
    const { container, rerender } = render(panel('server web'));
    await waitFor(() => expect(container).toHaveTextContent('drawn: server web'));

    rerender(panel('server db'));
    await waitFor(() => expect(container.textContent).toBe('drawn: server db'));
    expect(dispose).toHaveBeenCalledTimes(1);
  });

  it('keeps the drawing when only the size changes', async () => {
    const { container, rerender } = render(panel('server web', 400));
    await waitFor(() => expect(container).toHaveTextContent('drawn: server web'));

    rerender(panel('server web', 800));

    expect(renderDiagram).toHaveBeenCalledTimes(1);
    expect(dispose).not.toHaveBeenCalled();
  });

  it('disposes the drawing when the panel is removed', async () => {
    const { container, unmount } = render(panel('server web'));
    await waitFor(() => expect(container).toHaveTextContent('drawn: server web'));

    unmount();

    expect(dispose).toHaveBeenCalledTimes(1);
  });

  it('says what is wrong with a broken source over the last diagram, until it is fixed', async () => {
    const { container, rerender } = render(panel('server web'));
    await waitFor(() => expect(container).toHaveTextContent('drawn: server web'));

    rerender(panel('server web\nnonsense db'));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Line 2, column 1: Unknown entity type "nonsense"');
    expect(alert).toHaveTextContent('This is the last diagram that could be drawn');
    expect(container).toHaveTextContent('drawn: server web');

    rerender(panel('server db'));
    await waitFor(() => expect(container.textContent).toBe('drawn: server db'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says that there is no diagram when the first source is broken', async () => {
    render(panel('nonsense web'));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('There is no diagram to show');
    expect(alert).toHaveTextContent('Line 1, column 1: Unknown entity type "nonsense"');
  });
});
