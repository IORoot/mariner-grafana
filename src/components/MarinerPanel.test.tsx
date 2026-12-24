import React from 'react';
import { render as renderDiagram, type Camera, type MarinerMap, type View } from 'mariner-js';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  createTheme,
  FieldType,
  getDisplayProcessor,
  LoadingState,
  ThemeContext,
  ThresholdsMode,
  toDataFrame,
  type PanelProps,
  type ScopedVars,
  type ThresholdsConfig,
} from '@grafana/data';
import { locationService } from '@grafana/runtime';
import { PanelContextProvider, type PanelContext } from '@grafana/ui';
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
/** Clicks an object as the user's mouse does, with Cmd or Ctrl held or not. */
let click: (id: string, held?: boolean) => void;
/** Puts the user's mouse over an object. */
let hover: (id: string) => void;

/** The text of each metric Mariner was last told to show, by object, and the body colours. */
let sent: Record<string, Record<string, unknown>>;
let bodies: Record<string, string | undefined>;

const NO_QUERY = { state: LoadingState.Done, series: [] };

const panel = (source: string, width = 400, more: Partial<MarinerOptions> = {}, data: object = NO_QUERY) => {
  const options: MarinerOptions = {
    source,
    renderer: '',
    bindings: [],
    links: [],
    thresholdColours: true,
    showLabels: true,
    ...more,
  };
  const fieldConfig = { defaults: {}, overrides: [] };
  const replaceVariables = (text: string, scoped: ScopedVars = {}, format?: unknown) => {
    const object = String(scoped.object?.value);
    return text
      .replace('${env}', 'prod')
      .replace('${object}', format === 'percentencode' ? encodeURIComponent(object) : object);
  };
  const props = { options, onOptionsChange, width, height: 300, data, fieldConfig, replaceVariables };
  return <MarinerPanel {...(props as unknown as PanelProps<MarinerOptions>)} />;
};

/** What is drawn, without the toolbar and messages over it. */
const diagramText = () => screen.getByTestId('mariner-panel').firstElementChild!.textContent;

beforeEach(() => {
  dispose.mockClear();
  onOptionsChange.mockClear();
  camera = undefined;
  sent = {};
  bodies = {};
  jest
    .mocked(renderDiagram)
    .mockReset()
    .mockImplementation(async (source, element, options) => {
      element.append(`drawn: ${source}${options?.renderer ? ` in ${options.renderer}` : ''}`);
      const setCamera = (next: Camera) => {
        camera = next;
      };
      const listeners: Record<string, (payload: unknown) => void> = {};
      const on = (event: string, listener: (payload: unknown) => void) => {
        listeners[event] = listener;
      };
      drag = (next) => {
        setCamera(next);
        listeners.camera(next);
      };
      click = (id, held) => listeners[held ? 'toggle' : 'click']({ kind: 'node', id });
      hover = (id) => listeners.hover({ kind: 'node', id });
      const setMap = ({ nodes }: MarinerMap) => {
        bodies = Object.fromEntries(nodes.map(({ id, colors }) => [id, colors?.body]));
        sent = Object.fromEntries(
          nodes.flatMap(({ id, live }) =>
            live ? [[id, Object.fromEntries(Object.entries(live).map(([name, { value }]) => [name, value]))]] : []
          )
        );
      };
      let flipped = false;
      const setFlipped = (next: boolean) => {
        flipped = next;
      };
      const getViewState = () => ({ collapsed: [], flipped });
      return { dispose, setCamera, on, setMap, setFlipped, getViewState } as unknown as View;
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

  it('draws in the renderer chosen in its options, and in its own again when that is cleared', async () => {
    const { rerender } = render(panel('server web', 400, { renderer: 'minimal' }));
    await waitFor(() => expect(diagramText()).toBe('drawn: server web in minimal'));

    rerender(panel('server web'));
    await waitFor(() => expect(diagramText()).toBe('drawn: server web'));
  });

  it.each([
    ['dark', false, '#181b1f'],
    ['light', false, '#ffffff'],
    ['dark', true, '#111217'],
  ] as const)('puts the %s theme behind the diagram (transparent panel: %s)', async (mode, transparent, colour) => {
    const { props } = panel('server web');
    render(
      <ThemeContext.Provider value={createTheme({ colors: { mode } })}>
        <MarinerPanel {...props} transparent={transparent} />
      </ThemeContext.Provider>
    );

    await waitFor(() => expect(renderDiagram).toHaveBeenCalled());
    expect(jest.mocked(renderDiagram).mock.calls[0][2]?.background).toEqual({ colour });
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
    await waitFor(() => expect(diagramText()).toBe('drawn: server db'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says that there is no diagram when the first source is broken', async () => {
    render(panel('nonsense web'));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('There is no diagram to show');
    expect(alert).toHaveTextContent('Line 1, column 1: Unknown entity type "nonsense"');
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
    render(panel('server web', 400, { camera: saved }));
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

  it('turns to the view from above and back, and shows which one it is', async () => {
    render(panel('server web'));
    const [iso, top] = [await screen.findByRole('radio', { name: 'Iso' }), screen.getByRole('radio', { name: 'Top' })];
    expect(iso).toBeChecked();

    fireEvent.click(top);
    expect(camera).toMatchObject({ yaw: -45, pitch: 90 });
    expect(top).toBeChecked();

    act(() => drag(moved));
    expect(top).not.toBeChecked();
    expect(iso).not.toBeChecked();

    fireEvent.click(iso);
    expect(camera).toEqual({ panX: -9, panY: 1, zoom: 7, yaw: 0 });
  });

  it('offers to rotate from the isometric angle, and to flip from above', async () => {
    render(panel('server web'));
    fireEvent.click(await screen.findByRole('button', { name: 'Rotate' }));
    expect(camera).toMatchObject({ yaw: 90 });
    expect(screen.getByRole('radio', { name: 'Iso' })).toBeChecked();
    expect(screen.queryByRole('button', { name: 'Flip' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'Iso' }));
    expect(camera).toMatchObject({ yaw: 0 });

    fireEvent.click(screen.getByRole('radio', { name: 'Top' }));
    expect(screen.queryByRole('button', { name: 'Rotate' })).not.toBeInTheDocument();
    const flip = () => screen.getByRole('button', { name: 'Flip' });
    expect(flip()).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(flip());
    expect(flip()).toHaveAttribute('aria-pressed', 'true');
  });

  it('saves the camera in the options, and says that the dashboard must be saved too', async () => {
    const { rerender } = render(panel('server web'));
    await screen.findByRole('button', { name: 'Save view' });
    act(() => drag(moved));

    fireEvent.click(button('Save view'));
    expect(onOptionsChange).toHaveBeenCalledTimes(1);
    expect(onOptionsChange).toHaveBeenCalledWith({
      source: 'server web',
      renderer: '',
      bindings: [],
      links: [],
      thresholdColours: true,
      showLabels: true,
      camera: moved,
    });

    rerender(panel('server web', 400, { camera: moved }));
    expect(camera).toEqual(moved);
    expect(screen.queryByText('Modified')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Save dashboard');
  });

  it('keeps the moved and saved cameras when the renderer or the theme changes', async () => {
    const themed = (mode: 'dark' | 'light', renderer = '') => (
      <ThemeContext.Provider value={createTheme({ colors: { mode } })}>
        {panel('server web', 400, { camera: saved, renderer })}
      </ThemeContext.Provider>
    );
    const drawnTimes = (times: number) =>
      waitFor(() => {
        expect(renderDiagram).toHaveBeenCalledTimes(times);
        expect(dispose).toHaveBeenCalledTimes(times - 1);
      });
    const { rerender } = render(themed('dark'));
    await screen.findByRole('button', { name: 'Save view' });

    camera = undefined;
    rerender(themed('light'));
    await drawnTimes(2);
    expect(camera).toEqual(saved);

    act(() => drag(moved));
    camera = undefined;
    rerender(themed('light', 'minimal'));
    await drawnTimes(3);
    expect(camera).toEqual(moved);
    expect(screen.getByText('Modified')).toBeInTheDocument();

    fireEvent.click(button('Reset'));
    expect(camera).toEqual(saved);
  });

  it('keeps the diagram, its camera and the toolbar while the source is broken', async () => {
    const { rerender } = render(panel('server web', 400, { camera: saved }));
    await screen.findByRole('button', { name: 'Save view' });
    act(() => drag(moved));

    rerender(panel('nonsense web', 400, { camera: saved }));
    await screen.findByRole('alert');
    expect(diagramText()).toBe('drawn: server web');
    expect(camera).toEqual(moved);

    fireEvent.click(button('Reset'));
    expect(camera).toEqual(saved);
    expect(screen.getByRole('alert')).toBeInTheDocument();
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

describe('live values', () => {
  const SOURCE = 'server web\nserver db';
  const bind = (objectId: string) => ({ objectId, labelName: 'instance', labelValue: '', metric: 'cpu' });
  const bindings = [bind('web'), bind('db'), bind('gone')];
  const series = (instance: string, value: number, thresholds?: ThresholdsConfig) => {
    const frame = toDataFrame({
      refId: 'A',
      fields: [
        { name: 'Time', type: FieldType.time, values: [1] },
        {
          name: 'Value',
          type: FieldType.number,
          values: [value],
          labels: { instance },
          config: { unit: 'percent', thresholds },
        },
      ],
    });
    // Grafana does this to every field before a panel gets it.
    frame.fields.forEach((field) => (field.display = getDisplayProcessor({ field, theme: createTheme() })));
    return frame;
  };
  const done = (...frames: unknown[]) => ({ state: LoadingState.Done, series: frames });

  it('puts the value of each binding on its object, and follows each refresh without drawing anew', async () => {
    const { rerender } = render(panel(SOURCE, 400, { bindings }, done(series('web', 20))));
    await waitFor(() => expect(sent).toEqual({ web: { cpu: '20%' }, db: { cpu: 'no data' } }));
    expect(bodies).toEqual({ web: undefined, db: expect.stringMatching(/^#/) });
    act(() => drag({ panX: 1, panY: 2, zoom: 3, yaw: 4 }));

    rerender(panel(SOURCE, 400, { bindings }, done(series('web', 30), series('db', 40))));
    expect(sent).toEqual({ web: { cpu: '30%' }, db: { cpu: '40%' } });
    expect(bodies).toEqual({ web: undefined, db: undefined });
    expect(renderDiagram).toHaveBeenCalledTimes(1);
    expect(camera).toEqual({ panX: 1, panY: 2, zoom: 3, yaw: 4 });
  });

  it('follows the objects when the source changes', async () => {
    const data = done(series('web', 20), series('api', 50));
    const both = [bind('web'), bind('api')];
    const { rerender } = render(panel(SOURCE, 400, { bindings: both }, data));
    await waitFor(() => expect(sent).toEqual({ web: { cpu: '20%' } }));

    rerender(panel('server web\nserver api', 400, { bindings: both }, data));
    await waitFor(() => expect(sent).toEqual({ web: { cpu: '20%' }, api: { cpu: '50%' } }));
  });

  it('feeds every object from one binding for all of them, but not the areas around them', async () => {
    const source = 'zone dmz {\n  mysql db\n  server web\n}';
    const data = done(series('web', 20), series('db', 30), series('dmz', 40));
    render(panel(source, 400, { bindings: [bind('*')] }, data));

    await waitFor(() => expect(sent).toEqual({ web: { cpu: '20%' }, db: { cpu: '30%' } }));
  });

  it('does not call it missing data while the first query is still running', async () => {
    const loading = { state: LoadingState.Loading, series: [] };
    const { rerender } = render(panel(SOURCE, 400, { bindings }, loading));
    await screen.findByRole('button', { name: 'Save view' });
    expect(sent).toEqual({});

    rerender(panel(SOURCE, 400, { bindings }, done()));
    expect(sent).toEqual({ web: { cpu: 'no data' }, db: { cpu: 'no data' } });
  });

  describe('thresholds', () => {
    const upTo = (top: number): ThresholdsConfig => ({
      mode: ThresholdsMode.Absolute,
      steps: [
        { value: -Infinity, color: 'green' },
        { value: top, color: 'red' },
      ],
    });
    const data = done(series('web', 90, upTo(80)), series('db', 90, upTo(95)));

    it('turn an object the colour of the top step, unless they are switched off', async () => {
      const { rerender } = render(panel(SOURCE, 400, { bindings }, data));
      await waitFor(() => expect(bodies).toEqual({ web: '#f2495c', db: undefined }));

      rerender(panel(SOURCE, 400, { bindings, thresholdColours: false }, data));
      expect(bodies).toEqual({ web: undefined, db: undefined });
      expect(sent).toEqual({ web: { cpu: '90%' }, db: { cpu: '90%' } });
    });

    it('are told to the binding editor for each binding, once until they change', async () => {
      const onInstanceStateChange = jest.fn();
      const within = (element: React.ReactElement) => (
        <PanelContextProvider value={{ onInstanceStateChange } as unknown as PanelContext}>
          {element}
        </PanelContextProvider>
      );
      const { rerender } = render(within(panel(SOURCE, 400, { bindings: bindings.slice(0, 2) }, data)));
      await waitFor(() => expect(onInstanceStateChange).toHaveBeenLastCalledWith({ thresholds: [upTo(80), upTo(95)] }));
      const calls = onInstanceStateChange.mock.calls.length;

      const refreshed = done(series('web', 10, upTo(80)), series('db', 10, upTo(95)));
      rerender(within(panel(SOURCE, 400, { bindings: bindings.slice(0, 2) }, refreshed)));
      expect(onInstanceStateChange).toHaveBeenCalledTimes(calls);

      const all = { ...bind('*'), showNoData: true };
      const onlyDb = done(series('db', 10, upTo(95)));
      rerender(within(panel(SOURCE, 400, { bindings: [all] }, onlyDb)));
      expect(onInstanceStateChange).toHaveBeenLastCalledWith({ thresholds: [upTo(95)] });
    });
  });
});

describe('the labels button', () => {
  /** Whether a label that Mariner draws can be seen. */
  const labelIsVisible = () => {
    const labels = document.createElement('div');
    labels.dataset.mariner = 'labels';
    labels.append(document.createElement('span'));
    screen.getByTestId('mariner-panel').firstElementChild!.append(labels);
    const { visibility } = getComputedStyle(labels.firstElementChild!);
    labels.remove();
    return visibility !== 'hidden';
  };

  it('hides the labels and shows them again, without drawing the diagram again', async () => {
    const { rerender } = render(panel('server web'));
    fireEvent.click(await screen.findByRole('button', { name: 'Hide labels' }));
    expect(onOptionsChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ source: 'server web', showLabels: false })
    );
    expect(labelIsVisible()).toBe(true);

    const drawings = jest.mocked(renderDiagram).mock.calls.length;
    rerender(panel('server web', 400, { showLabels: false }));
    expect(labelIsVisible()).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Show labels' }));
    expect(onOptionsChange).toHaveBeenLastCalledWith(expect.objectContaining({ showLabels: true }));
    expect(jest.mocked(renderDiagram).mock.calls).toHaveLength(drawings);
  });
});

describe('data links', () => {
  const link = (objectId: string, url: string, newTab = false) => ({ objectId, url, newTab });
  const links = [
    link('web', '/d/web?var-env=${env}'),
    link('db', 'https://example.com/${env}', true),
    link('bad', 'javascript:alert(1)', true),
  ];
  const SOURCE = 'server web\nserver db\nserver bad\nserver plain';
  const open = jest.spyOn(window, 'open').mockReturnValue(null);
  const at = () => locationService.getLocation().pathname + locationService.getLocation().search;

  beforeEach(() => {
    open.mockClear();
    locationService.push('/d/here');
  });
  const drawn = async (more: Partial<MarinerOptions> = { links }) => {
    const result = render(panel(SOURCE, 400, more));
    await screen.findByRole('button', { name: 'Save view' });
    return result;
  };

  it('opens the link of the clicked object, with its variables filled in', async () => {
    await drawn();
    click('web');
    expect(at()).toBe('/d/web?var-env=prod');
    expect(open).not.toHaveBeenCalled();
  });

  it('opens it in a new tab when the link says so, or when Cmd or Ctrl is held', async () => {
    await drawn();
    click('db');
    expect(open).toHaveBeenLastCalledWith('https://example.com/prod', '_blank', 'noopener,noreferrer');
    click('web', true);
    expect(open).toHaveBeenLastCalledWith('http://localhost/d/web?var-env=prod', '_blank', 'noopener,noreferrer');
    expect(at()).toBe('/d/here');
  });

  it.each(['plain', 'bad'])('does nothing for %s, which has no link or an unsafe one', async (id) => {
    await drawn();
    click(id);
    click(id, true);
    expect(open).not.toHaveBeenCalled();
    expect(at()).toBe('/d/here');
  });

  describe('for all objects', () => {
    const source = 'zone dmz {\n  server web\n  mysql db\n}\nweb --> db';
    const all = link('*', '/d/any?var-host=${object}');

    it.each([
      ['web', '/d/any?var-host=web'],
      ['web>db', '/d/any?var-host=web%3Edb'],
      ['dmz', '/d/here'],
    ])('open for a click on %s at %s', async (id, place) => {
      await drawn({ source, links: [all] });
      click(id);
      expect(at()).toBe(place);
    });

    it('give way to the link of the object itself, also that of an area', async () => {
      await drawn({ source, links: [all, link('web', '/d/own?id=${object}'), link('dmz', '/d/zone')] });
      click('web');
      expect(at()).toBe('/d/own?id=web');
      click('dmz');
      expect(at()).toBe('/d/zone');
      click('db');
      expect(at()).toBe('/d/any?var-host=db');
    });

    it('show a hand over each object they open for', async () => {
      await drawn({ source, links: [all] });
      const cursorOver = (id: string) => {
        hover(id);
        const host = screen.getByTestId('mariner-panel').firstElementChild!.firstElementChild as HTMLElement;
        fireEvent.pointerMove(host);
        return host.style.cursor;
      };
      expect(['web', 'db', 'web>db', 'dmz'].map(cursorOver)).toEqual(['pointer', 'pointer', 'pointer', '']);
    });
  });

  it('goes by the links as they are now, without drawing anew', async () => {
    const { rerender } = await drawn({ links: [] });
    click('web');
    expect(at()).toBe('/d/here');

    rerender(panel(SOURCE, 400, { links }));
    click('web');
    expect(at()).toBe('/d/web?var-env=prod');
    expect(renderDiagram).toHaveBeenCalledTimes(1);
  });
});
