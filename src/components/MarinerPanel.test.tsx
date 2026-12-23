import React from 'react';
import { render as renderDiagram, type Camera, type View } from 'mariner-js';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { type PanelProps } from '@grafana/data';
import { type MarinerOptions } from '../types';
import { MarinerPanel } from './MarinerPanel';

// Drawing needs WebGL, which jsdom does not have. Parsing is Mariner's own.
jest.mock('mariner-js', () => ({ ...jest.requireActual('mariner-js'), render: jest.fn() }));

const dispose = jest.fn();
const onOptionsChange = jest.fn();
/** Where Mariner's camera is. */
let camera: Camera | undefined;
/** Moves the camera as the user's mouse does. */
let drag: (camera: Camera) => void;

const panel = (source: string, width = 400, saved?: MarinerOptions['camera']) => {
  const options: MarinerOptions = { source, camera: saved };
  const props = { options, onOptionsChange, width, height: 300 } as unknown as PanelProps<MarinerOptions>;
  return <MarinerPanel {...props} />;
};

beforeEach(() => {
  dispose.mockClear();
  onOptionsChange.mockClear();
  camera = undefined;
  jest
    .mocked(renderDiagram)
    .mockReset()
    .mockImplementation(async (source, element) => {
      element.append(`drawn: ${source}`);
      const setCamera = (next: Camera) => {
        camera = next;
      };
      const on = (_: 'camera', listener: (camera: Camera) => void) => {
        drag = (next) => {
          setCamera(next);
          listener(next);
        };
      };
      return { dispose, setCamera, on } as unknown as View;
    });
});

describe('MarinerPanel', () => {
  it('draws the source in its options, and draws again when that changes', async () => {
    const { container, rerender } = render(panel('server web'));
    await waitFor(() => expect(container).toHaveTextContent('drawn: server web'));

    rerender(panel('server db'));
    await waitFor(() => expect(container).toHaveTextContent('drawn: server db'));
    expect(container).not.toHaveTextContent('drawn: server web');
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

  it('says what is wrong with a broken source, until it is fixed', async () => {
    const { rerender } = render(panel('nonsense web'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Unknown entity type "nonsense"');

    rerender(panel('server web'));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });
});

describe('the camera toolbar', () => {
  const saved = { panX: 5, panY: 6, zoom: 3, yaw: 45, pitch: 50, roll: 0 };
  const moved = { panX: -9, panY: 1, zoom: 7, yaw: 10, pitch: 40, roll: 2 };
  const button = (name: string) => screen.getByRole('button', { name });

  it('has nothing to act on until a diagram is drawn', async () => {
    render(panel('nonsense web'));
    await screen.findByRole('alert');

    expect(screen.queryByRole('button', { name: 'Save view' })).not.toBeInTheDocument();
  });

  it('opens at the saved camera, and resets to it once the user has moved', async () => {
    render(panel('server web', 400, saved));
    await screen.findByRole('button', { name: 'Save view' });
    expect(camera).toEqual(saved);
    expect(screen.queryByText('Modified')).not.toBeInTheDocument();
    expect(button('Reset')).toBeDisabled();

    act(() => drag(moved));
    expect(screen.getByText('Modified')).toBeInTheDocument();

    fireEvent.click(button('Reset'));
    expect(camera).toEqual(saved);
    expect(screen.queryByText('Modified')).not.toBeInTheDocument();
  });

  it('saves the camera in the options, and says that the dashboard must be saved too', async () => {
    const { rerender } = render(panel('server web'));
    await screen.findByRole('button', { name: 'Save view' });
    act(() => drag(moved));

    fireEvent.click(button('Save view'));
    expect(onOptionsChange).toHaveBeenCalledTimes(1);
    expect(onOptionsChange).toHaveBeenCalledWith({ source: 'server web', camera: moved });

    rerender(panel('server web', 400, moved));
    expect(camera).toEqual(moved);
    expect(screen.queryByText('Modified')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Save dashboard');
  });

  it('keeps a moved camera when the panel is resized, and fits again when it was not moved', async () => {
    const { rerender } = render(panel('server web', 400));
    await screen.findByRole('button', { name: 'Save view' });
    camera = undefined;
    rerender(panel('server web', 800));
    expect(camera).toBeDefined();

    act(() => drag(moved));
    rerender(panel('server web', 500));
    expect(camera).toEqual(moved);
  });
});
