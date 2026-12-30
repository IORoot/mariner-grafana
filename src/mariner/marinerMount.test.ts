import { waitFor } from '@testing-library/react';
import { render, type Camera, type ElementRef, type LiveBatch, type MarinerMap, type View } from 'mariner-js';
import { createMarinerMount, type MarinerMount, type MountState } from './marinerMount';

// Drawing needs WebGL, which jsdom does not have. Parsing is Mariner's own.
jest.mock('mariner-js', () => ({ ...jest.requireActual('mariner-js'), render: jest.fn() }));

/** One drawing Mariner was asked for, which the test finishes when it chooses. */
interface Drawing {
  source: string;
  /** The renderer it was told to use, if not the diagram's own. */
  renderer?: string;
  view: { dispose: jest.Mock; setCamera: (camera: Camera) => void };
  /** The text of each metric on show, by object. */
  labels: () => Record<string, Record<string, unknown>>;
  /** The body colour of each object that was given one, and the colour of each such link. */
  colours: () => Record<string, string>;
  /** How many times Mariner had to draw everything again. */
  redraws: () => number;
  /** Where Mariner's camera is. Undefined until something sets it. */
  camera: () => Camera | undefined;
  /** Moves the camera as the user's mouse does. */
  drag: (camera: Camera) => void;
  /** Clicks as the user's mouse does, on an object or on the background, with Cmd or Ctrl held or not. */
  click: (ref: ElementRef | null, held?: boolean) => void;
  /** Tells of a label that `opens` this diagram, as Mariner does when it is clicked. */
  open: (name: string) => void;
  /** Rests the mouse on an object, or on the background. */
  hover: (ref: ElementRef | null) => void;
  /** The element Mariner drew into, and the containers it shows collapsed. */
  element: HTMLElement;
  collapsed: string[];
  /** What Mariner has highlighted. */
  selected: () => readonly ElementRef[];
  /** Whether Mariner shows the objects tipped to face up. */
  flipped: () => boolean;
  succeed: () => Promise<void>;
  fail: () => Promise<void>;
}

let drawings: Drawing[];
let container: HTMLDivElement;
let states: MountState[];

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 20));

const drawing = async (index: number) => {
  await waitFor(() => expect(drawings.length).toBeGreaterThan(index));
  return drawings[index];
};

const onClick = jest.fn();
const createMount = () => createMarinerMount(container, (state) => states.push(state), onClick);

beforeEach(() => {
  drawings = [];
  states = [];
  onClick.mockClear();
  container = document.createElement('div');
  document.body.replaceChildren(container);
  jest.mocked(render).mockImplementation(
    (source, element, options) =>
      new Promise((resolve) => {
        let camera: Camera | undefined;
        const listeners: Record<string, (payload: unknown) => void> = {};
        let selection: readonly ElementRef[] = [];
        const select = (refs: readonly ElementRef[]) => {
          if (JSON.stringify(refs) !== JSON.stringify(selection)) {
            selection = refs;
            listeners.select?.(refs);
          }
        };
        let map: MarinerMap | undefined;
        let redraws = 0;
        const collapsed: string[] = [];
        let flipped = false;
        const view = {
          setMap: (next: MarinerMap) => {
            map = next;
            redraws++;
          },
          dispose: jest.fn(),
          // Like Mariner's own, this does not raise the camera event.
          setCamera: (next: Camera) => {
            camera = next;
            flipped &&= next.pitch === 90;
          },
          setFlipped: (next: boolean) => {
            flipped = next && camera?.pitch === 90;
          },
          getViewState: () => ({ collapsed, flipped }),
          setSelection: (ref: ElementRef | null) => select(ref ? [ref] : []),
          on: (event: string, listener: (payload: unknown) => void) => {
            listeners[event] = listener;
          },
        };
        const finish = (text: string, result?: View) => {
          element.append(text);
          resolve(result);
          return settle();
        };
        drawings.push({
          // The panel gives Mariner text, never a Map.
          source: source as string,
          renderer: options?.renderer,
          view,
          labels: () =>
            Object.fromEntries(
              [...(map?.nodes ?? []), ...(map?.links ?? [])].flatMap(({ id, live }) =>
                live ? [[id, Object.fromEntries(Object.entries(live).map(([name, { value }]) => [name, value]))]] : []
              )
            ),
          colours: () =>
            Object.fromEntries([
              ...(map?.nodes ?? []).flatMap(({ id, colors }) => (colors?.body ? [[id, colors.body]] : [])),
              ...(map?.links ?? []).flatMap(({ id, color }) => (color ? [[id, color]] : [])),
            ]),
          redraws: () => redraws,
          camera: () => camera,
          drag: (next) => {
            camera = next;
            listeners.camera?.(next);
          },
          // Mariner selects first, and tells of the click after.
          click: (ref, held = false) => {
            select(ref ? [ref] : []);
            listeners[held ? 'toggle' : 'click']?.(ref);
          },
          open: (name) => listeners.open?.(name),
          hover: (ref) => listeners.hover?.(ref),
          element,
          collapsed,
          selected: () => selection,
          flipped: () => flipped,
          succeed: () => finish(`drawn: ${source}`, view as unknown as View),
          fail: () => finish(`cannot draw: ${source}`),
        });
      })
  );
});

describe('createMarinerMount', () => {
  it('draws the source in the container, and hands over its view and map', async () => {
    createMount().setSource('server web');
    const { succeed, view } = await drawing(0);
    await succeed();

    expect(container).toHaveTextContent('drawn: server web');
    expect(states).toHaveLength(1);
    expect(states[0].error).toBeUndefined();
    expect(states[0].drawn?.view).toBe(view);
    expect(states[0].drawn?.map.nodes.map((node) => node.id)).toEqual(['web']);
  });

  it('disposes the view and leaves the container empty when disposed', async () => {
    const mount = createMount();
    mount.setSource('server web');
    const { succeed, view } = await drawing(0);
    await succeed();

    mount.dispose();

    expect(view.dispose).toHaveBeenCalledTimes(1);
    expect(container).toBeEmptyDOMElement();
  });

  it('keeps the old view on screen until the new one is drawn, then disposes it', async () => {
    const mount = createMount();
    mount.setSource('server old');
    const old = await drawing(0);
    await old.succeed();

    mount.setSource('server new');
    const next = await drawing(1);
    expect(old.view.dispose).not.toHaveBeenCalled();
    expect(container.textContent).toBe('drawn: server old');

    await next.succeed();
    expect(old.view.dispose).toHaveBeenCalledTimes(1);
    expect(next.view.dispose).not.toHaveBeenCalled();
    expect(container.textContent).toBe('drawn: server new');
  });

  it('disposes a view that finishes drawing after the mount was disposed', async () => {
    const mount = createMount();
    mount.setSource('server web');
    const late = await drawing(0);

    mount.dispose();
    expect(container).toBeEmptyDOMElement();
    await late.succeed();

    expect(late.view.dispose).toHaveBeenCalledTimes(1);
    expect(container).toBeEmptyDOMElement();
    expect(states).toEqual([]);
  });

  it('never starts drawing when disposed while still parsing', async () => {
    const mount = createMount();
    mount.setSource('server web');
    mount.dispose();
    await settle();

    expect(drawings).toEqual([]);
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    ['in order', [0, 1]],
    ['out of order', [1, 0]],
  ])('shows only the latest source when drawings finish %s', async (_, order) => {
    const mount = createMount();
    mount.setSource('server old');
    const old = await drawing(0);
    mount.setSource('server new');
    const latest = await drawing(1);

    for (const index of order) {
      await drawings[index].succeed();
    }

    expect(old.view.dispose).toHaveBeenCalledTimes(1);
    expect(latest.view.dispose).not.toHaveBeenCalled();
    expect(container.textContent).toBe('drawn: server new');
    expect(states).toHaveLength(1);
  });

  it('keeps the last valid diagram when the source does not parse, and says where the mistake is', async () => {
    const mount = createMount();
    mount.setSource('server web');
    const valid = await drawing(0);
    await valid.succeed();

    mount.setSource('server web\nnonsense db');
    await waitFor(() => expect(states).toHaveLength(2));

    expect(container.textContent).toBe('drawn: server web');
    expect(valid.view.dispose).not.toHaveBeenCalled();
    expect(states[1].drawn).toBe(states[0].drawn);
    expect(states[1].error).toMatchObject({ line: 2, column: 1 });
  });

  it('keeps the last valid diagram when Mariner cannot draw a source that parses, and recovers', async () => {
    const mount = createMount();
    mount.setSource('server old');
    const old = await drawing(0);
    await old.succeed();

    mount.setSource('server bad');
    await (await drawing(1)).fail();
    expect(container.textContent).toBe('drawn: server old');
    expect(old.view.dispose).not.toHaveBeenCalled();
    expect(states[1].error?.message).toBe('cannot draw: server bad');

    mount.setSource('server new');
    await (await drawing(2)).succeed();
    expect(container.textContent).toBe('drawn: server new');
    expect(states[2].error).toBeUndefined();
  });

  it("does not let Mariner listen for keys on the page, where its shortcut would clash with Grafana's", async () => {
    const [marinerKeys, otherKeys, marinerClicks] = [jest.fn(), jest.fn(), jest.fn()];
    createMount().setSource('server web');
    await drawing(0);
    const page = container.firstElementChild!.ownerDocument;
    page.addEventListener('keydown', marinerKeys);
    page.addEventListener('click', marinerClicks);
    document.addEventListener('keydown', otherKeys);

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true }));
    document.body.click();

    expect(marinerKeys).not.toHaveBeenCalled();
    expect(otherKeys).toHaveBeenCalledTimes(1);
    expect(marinerClicks).toHaveBeenCalledTimes(1);
    expect(page.createElement('div')).toBeInstanceOf(HTMLDivElement);
    document.removeEventListener('keydown', otherKeys);
  });

  it("draws with the diagram's own renderer unless told another", async () => {
    const mount = createMount();
    mount.setSource('%%{ renderer: minimal }%%\nserver web');
    const own = await drawing(0);
    expect(own.renderer).toBeUndefined();
    await own.succeed();

    mount.setSource('%%{ renderer: minimal }%%\nserver web', { renderer: 'tech' });
    const overridden = await drawing(1);
    expect(overridden.renderer).toBe('tech');
    await overridden.succeed();

    mount.setSource('%%{ renderer: minimal }%%\nserver web');
    expect((await drawing(2)).renderer).toBeUndefined();
  });
});

describe('the camera', () => {
  const saved = { panX: 5, panY: 6, zoom: 3, yaw: 45, pitch: 50, roll: 0 };
  const moved = { panX: -9, panY: 1, zoom: 7, yaw: 10 };
  const header = { panX: 0, panY: 0, zoom: 2, yaw: 0 };
  const HEADER_SOURCE = '%%{ camera: 0,0,2,0 }%%\nserver web';

  const resizeTo = (width: number, height: number) => {
    // jsdom has no layout.
    Object.defineProperties(container, {
      clientWidth: { value: width, configurable: true },
      clientHeight: { value: height, configurable: true },
    });
  };

  const drawn = async (source: string, camera?: typeof saved) => {
    resizeTo(200, 200);
    const mount = createMount();
    mount.setSavedCamera(camera);
    mount.setSource(source);
    const shown = await drawing(0);
    await shown.succeed();
    return { mount, shown };
  };
  const modified = () => states[states.length - 1].modified;

  it('opens at the saved camera, before the header', async () => {
    const { shown } = await drawn(HEADER_SOURCE, saved);
    expect(shown.camera()).toEqual(saved);
    expect(modified()).toBe(false);
  });

  it("opens at the header's camera when none is saved, and stays there on a resize", async () => {
    const { mount, shown } = await drawn(HEADER_SOURCE);
    expect(shown.camera()).toMatchObject(header);

    resizeTo(100, 100);
    mount.resized();
    expect(shown.camera()).toMatchObject(header);
  });

  it('fits the diagram when there is no other camera, and again on a resize', async () => {
    const { mount, shown } = await drawn('server web');
    const { zoom } = shown.camera()!;

    resizeTo(100, 100);
    mount.resized();
    expect(shown.camera()!.zoom).toBeLessThan(zoom);
    expect(modified()).toBe(false);
  });

  it.each([
    ['saved', saved, undefined],
    ['moved', undefined, moved],
  ])('keeps a %s camera on a resize', async (_, camera, drag) => {
    const { mount, shown } = await drawn('server web', camera);
    if (drag) {
      shown.drag(drag);
    }

    resizeTo(100, 100);
    mount.resized();
    expect(shown.camera()).toEqual(drag ?? camera);
  });

  it('says once that the user moved it, and resets to the saved camera', async () => {
    const { mount, shown } = await drawn('server web', saved);
    shown.drag({ ...moved, zoom: 6 });
    shown.drag(moved);
    expect(states).toHaveLength(2);
    expect(states[1]).toEqual({ ...states[0], modified: true, angle: 'iso' });
    expect(mount.camera()).toEqual(moved);

    mount.resetCamera();
    expect(shown.camera()).toEqual(saved);
    expect(modified()).toBe(false);
  });

  it('resets to the header or the fit when none is saved', async () => {
    const { mount, shown } = await drawn(HEADER_SOURCE);
    shown.drag(moved);
    mount.resetCamera();
    expect(shown.camera()).toMatchObject(header);

    mount.setSource('server web');
    const fitted = await drawing(1);
    await fitted.succeed();
    const fit = fitted.camera();
    fitted.drag(moved);
    resizeTo(100, 100);
    mount.resized();
    mount.resetCamera();
    expect(fitted.camera()!.zoom).toBeLessThan(fit!.zoom);
  });

  it('is no longer modified once the moved camera is saved', async () => {
    const { mount, shown } = await drawn('server web');
    shown.drag(saved);
    expect(modified()).toBe(true);

    mount.setSavedCamera(saved);
    expect(shown.camera()).toEqual(saved);
    expect(modified()).toBe(false);
  });

  it('goes to a camera saved elsewhere, unless the user moved this one', async () => {
    const { mount, shown } = await drawn('server web');
    mount.setSavedCamera(saved);
    expect(shown.camera()).toEqual(saved);

    shown.drag(moved);
    mount.setSavedCamera({ ...saved, zoom: 1 });
    expect(shown.camera()).toEqual(moved);
  });

  it('keeps where the user is when the source changes, including moves made while it is drawn', async () => {
    const { mount, shown } = await drawn('server web', saved);
    mount.setSource(`${HEADER_SOURCE}\nserver db`);
    const next = await drawing(1);
    shown.drag(moved);
    await next.succeed();

    expect(next.camera()).toEqual(moved);
    expect(modified()).toBe(true);
  });

  it('turns to the view from above and back, fitted while the user has not moved', async () => {
    resizeTo(800, 400);
    const { mount, shown } = await drawn('server web\nserver db\nweb --> db');
    const fitted = shown.camera();
    expect(states.at(-1)).toMatchObject({ angle: 'iso', modified: false });

    mount.setAngle('top');
    expect(shown.camera()).toMatchObject({ yaw: -45, pitch: 90 });
    expect(states.at(-1)).toMatchObject({ angle: 'top', modified: true });

    mount.setAngle('iso');
    expect(shown.camera()).toEqual(fitted);
    expect(states.at(-1)).toMatchObject({ angle: 'iso', modified: false });
  });

  it('keeps the spot and the zoom when it turns after the user has moved', async () => {
    const { mount, shown } = await drawn('server web');
    shown.drag({ panX: 3, panY: 4, zoom: 2, yaw: 20, pitch: 60 });
    expect(states.at(-1)!.angle).toBeUndefined();

    mount.setAngle('top');
    expect(shown.camera()).toEqual({ panX: 3, panY: 4, zoom: 2, yaw: -45, pitch: 90 });
    mount.setAngle('iso');
    expect(shown.camera()).toEqual({ panX: 3, panY: 4, zoom: 2, yaw: 0 });
  });

  it('comes back to where it was after four quarter turns, and stays isometric on the way', async () => {
    resizeTo(800, 400);
    const { mount, shown } = await drawn('server web\nserver db\nweb --> db');
    const fitted = shown.camera();

    for (const yaw of [90, 180, 270]) {
      mount.rotate();
      expect(shown.camera()).toMatchObject({ yaw });
      expect(states.at(-1)).toMatchObject({ angle: 'iso', modified: true });
    }
    mount.rotate();
    expect(shown.camera()).toEqual(fitted);
    expect(states.at(-1)).toMatchObject({ angle: 'iso', modified: false });
  });

  it('turns around the same spot after the user has moved', async () => {
    const { mount, shown } = await drawn('server web');
    shown.drag({ panX: 3, panY: 4, zoom: 2, yaw: -100 });
    mount.rotate();
    expect(shown.camera()).toEqual({ panX: 3, panY: 4, zoom: 2, yaw: 350 });
  });

  it('flips the objects only from above, and keeps that when the source changes', async () => {
    const { mount, shown } = await drawn('server web');
    mount.setFlipped(true);
    expect(shown.flipped()).toBe(false);

    mount.setAngle('top');
    mount.setFlipped(true);
    expect(shown.flipped()).toBe(true);
    expect(states.at(-1)).toMatchObject({ angle: 'top', flipped: true });

    mount.setSource('server db');
    const next = await drawing(1);
    await next.succeed();
    expect(next.flipped()).toBe(true);
    expect(states.at(-1)).toMatchObject({ flipped: true });

    mount.setFlipped(false);
    expect(next.flipped()).toBe(false);
    expect(states.at(-1)).toMatchObject({ flipped: false });
  });

  it.each([
    ['the angle changes', (mount: MarinerMount) => mount.setAngle('iso')],
    ['the mouse tilts it', (_: MarinerMount, shown: Drawing) => shown.drag({ ...shown.camera()!, pitch: 70 })],
  ])('puts flipped objects back when %s', async (_, leave) => {
    const { mount, shown } = await drawn('server web');
    mount.setAngle('top');
    mount.setFlipped(true);
    leave(mount, shown);

    expect(shown.flipped()).toBe(false);
    expect(states.at(-1)).toMatchObject({ flipped: false });
    mount.setAngle('top');
    expect(shown.flipped()).toBe(false);
  });

  it('keeps an error on show while the camera moves', async () => {
    const { mount, shown } = await drawn('server web');
    mount.setSource('nonsense');
    await waitFor(() => expect(states).toHaveLength(2));
    shown.drag(moved);

    expect(states[2]).toEqual({ ...states[1], modified: true });
    expect(states[2].error).toBeDefined();
  });

  it.each([
    ['saved', saved, undefined],
    ['moved', saved, moved],
    ['moved but never saved', undefined, moved],
  ])('keeps a %s camera when only the renderer or background changes', async (_, camera, drag) => {
    const { mount, shown } = await drawn(HEADER_SOURCE, camera);
    if (drag) {
      shown.drag(drag);
    }

    mount.setSource(HEADER_SOURCE, { renderer: 'tech', background: { colour: '#ffffff' } });
    const next = await drawing(1);
    await next.succeed();

    expect(next.camera()).toEqual(drag ?? camera);
    expect(modified()).toBe(drag !== undefined);
    mount.resetCamera();
    expect(next.camera()).toMatchObject(camera ?? header);
  });
});

describe('live values', () => {
  const SOURCE = 'server web\nserver db [color: #112233]\nweb --> db [id: wire]';
  const live = (values: LiveBatch, colours: Record<string, string> = {}) => ({
    values,
    colours: new Map(Object.entries(colours)),
  });

  const drawn = async () => {
    const mount = createMount();
    mount.setSource(SOURCE);
    const shown = await drawing(0);
    await shown.succeed();
    return { mount, shown };
  };

  it('shows the values and colours, and replaces them on a refresh', async () => {
    const { mount, shown } = await drawn();

    mount.setLive(live({ web: { cpu: '95%' }, wire: { load: 'no data' } }, { wire: '#8e8e8e' }));
    expect(shown.labels()).toEqual({ web: { cpu: '95%' }, wire: { load: 'no data' } });
    expect(shown.colours()).toEqual({ db: '#112233', wire: '#8e8e8e' });

    mount.setLive(live({ web: { cpu: '96%' }, wire: { load: '3%' } }, { web: '#ff0000' }));
    expect(shown.labels()).toEqual({ web: { cpu: '96%' }, wire: { load: '3%' } });
    expect(shown.colours()).toEqual({ web: '#ff0000', db: '#112233' });
  });

  it("gives an object back the diagram's own colour, without having changed the parsed map", async () => {
    const { mount, shown } = await drawn();
    const before = JSON.stringify(states[0].drawn?.map);

    mount.setLive(live({}, { db: '#ff0000' }));
    expect(shown.colours()).toMatchObject({ db: '#ff0000' });
    expect(JSON.stringify(states[0].drawn?.map)).toBe(before);

    mount.setLive(live({}));
    expect(shown.colours()).toEqual({ db: '#112233' });
  });

  it('takes a value off when its binding is gone, and shows it when it returns', async () => {
    const { mount, shown } = await drawn();
    const both = live({ web: { cpu: '1', mem: '2' }, db: { cpu: '3' } });
    mount.setLive(both);
    mount.setLive(live({ web: { mem: '2' } }));
    expect(shown.labels()).toEqual({ web: { mem: '2' } });

    mount.setLive(both);
    expect(shown.labels()).toEqual({ web: { cpu: '1', mem: '2' }, db: { cpu: '3' } });
  });

  it('ignores ids that are not in the diagram', async () => {
    const { mount, shown } = await drawn();
    mount.setLive(live({ gone: { cpu: '1' }, web: { cpu: '2' } }, { gone: '#ff0000' }));

    expect(shown.labels()).toEqual({ web: { cpu: '2' } });
    expect(shown.colours()).toEqual({ db: '#112233' });
  });

  it('refreshes in the view that is there, leaving the camera alone', async () => {
    const { mount, shown } = await drawn();
    const camera = { panX: 1, panY: 2, zoom: 3, yaw: 4 };
    shown.drag(camera);
    const published = states.length;

    mount.setLive(live({ web: { cpu: '1' } }, { web: '#ff0000' }));
    mount.setLive(live({ web: { cpu: '2' } }));

    expect(drawings).toHaveLength(1);
    expect(shown.view.dispose).not.toHaveBeenCalled();
    expect(shown.camera()).toEqual(camera);
    expect(states).toHaveLength(published);
  });

  it('fits the diagram again when labels get more lines, but not on a refresh of the same metrics', async () => {
    Object.defineProperties(container, { clientWidth: { value: 800 }, clientHeight: { value: 200 } });
    const { mount, shown } = await drawn();
    const bare = shown.camera()!;
    mount.setLive(live({ web: { cpu: '1' } }));
    const labelled = shown.camera()!;
    expect(labelled.zoom).toBeLessThan(bare.zoom);

    mount.setLive(live({ web: { cpu: '2' } }));
    expect(shown.camera()).toEqual(labelled);
    expect(states.at(-1)!.modified).toBe(false);
  });

  it('has Mariner draw once for each refresh, and not at all when nothing changed', async () => {
    const { mount, shown } = await drawn();
    mount.setLive(live({ web: { cpu: '1', mem: '5' } }, { web: '#ff0000' }));
    const first = shown.redraws();

    mount.setLive(live({ web: { cpu: '1', mem: '5' } }, { web: '#ff0000' }));
    expect(first).toBe(1);
    expect(shown.redraws()).toBe(1);

    mount.setLive(live({ web: { cpu: '2', mem: '6' } }, { web: '#ff0000' }));
    expect(shown.redraws()).toBe(2);
  });

  it('puts the values on a diagram drawn after they came, before it is on show', async () => {
    const mount = createMount();
    mount.setLive(live({ web: { cpu: '95%' } }, { web: '#ff0000' }));
    mount.setSource(SOURCE);
    const first = await drawing(0);
    await first.succeed();
    expect(first.labels()).toEqual({ web: { cpu: '95%' } });

    mount.setSource(SOURCE, { renderer: 'minimal' });
    const second = await drawing(1);
    mount.setLive(live({ web: { cpu: '96%' } }, { web: '#00ff00' }));
    await second.succeed();
    expect(second.labels()).toEqual({ web: { cpu: '96%' } });
    expect(second.colours()).toMatchObject({ web: '#00ff00' });
  });
});

describe('clicks', () => {
  const web: ElementRef = { kind: 'node', id: 'web' };
  const drawn = async () => {
    const mount = createMount();
    mount.setSource('server web\nserver db\nweb --> db [id: wire]');
    const shown = await drawing(0);
    await shown.succeed();
    return { mount, shown };
  };

  it('tells which object or link was clicked, and whether Cmd or Ctrl was held', async () => {
    const { shown } = await drawn();
    shown.click(web);
    expect(onClick).toHaveBeenLastCalledWith('web', false);
    shown.click({ kind: 'link', id: 'wire' }, true);
    expect(onClick).toHaveBeenLastCalledWith('wire', true);
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('says nothing of a click on the background', async () => {
    const { shown } = await drawn();
    shown.click(null);
    shown.click(null, true);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('leaves nothing highlighted', async () => {
    const { shown } = await drawn();
    shown.click(web);
    expect(shown.selected()).toEqual([]);
    shown.click(web, true);
    expect(shown.selected()).toEqual([]);
  });

  /** Puts labels where Mariner does, each 100 px wide and 20 high, 100 px below the last. A hidden one is inert. */
  const label = (shown: Drawing, texts: string[], hidden: string[] = []) => {
    for (const [index, text] of texts.entries()) {
      const element = document.createElement('div');
      element.dataset.mariner = 'label';
      element.textContent = text;
      element.toggleAttribute('inert', hidden.includes(text));
      element.getBoundingClientRect = () => new DOMRect(0, index * 100, 100, 20);
      shown.element.append(element);
    }
  };
  /** A click of the mouse at a height, where Mariner itself finds `ref`. */
  const clickAt = (shown: Drawing, clientY: number, ref: ElementRef | null) => {
    const canvas = document.createElement('canvas');
    shown.element.append(canvas);
    canvas.addEventListener('click', () => shown.click(ref));
    canvas.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 50, clientY }));
  };

  it('takes a click on a label for one on its object, whatever is behind it', async () => {
    const { shown } = await drawn();
    label(shown, ['web', 'db', 'a link']);
    clickAt(shown, 10, null);
    expect(onClick).toHaveBeenLastCalledWith('web', false);
    clickAt(shown, 110, web);
    expect(onClick).toHaveBeenLastCalledWith('db', false);
    // Beside the labels, and on one that should not be there, Mariner's own answer counts.
    clickAt(shown, 50, web);
    expect(onClick).toHaveBeenLastCalledWith('web', false);
    clickAt(shown, 210, { kind: 'link', id: 'wire' });
    expect(onClick).toHaveBeenLastCalledWith('wire', false);
    expect(onClick).toHaveBeenCalledTimes(4);
  });

  it("takes a click on a connection's label, which is there for a name or for live values, for one on it", async () => {
    const mount = createMount();
    mount.setSource(
      'server web\nserver db\nweb --> db [id: bare]\nweb --> db : named [id: named]\nweb --> db [id: live]'
    );
    const shown = await drawing(0);
    await shown.succeed();
    label(shown, ['web', 'db', 'named']);
    clickAt(shown, 210, web);
    expect(onClick).toHaveBeenLastCalledWith('named', false);

    mount.setLive({ values: { live: { cpu: '5%' } }, colours: new Map() });
    shown.element.replaceChildren();
    label(shown, ['web', 'db', 'named', 'cpu 5%']);
    clickAt(shown, 210, web);
    expect(onClick).toHaveBeenLastCalledWith('named', false);
    clickAt(shown, 310, web);
    expect(onClick).toHaveBeenLastCalledWith('live', false);
  });

  it('takes a click where two labels overlap for one on the upper, which is the later', async () => {
    const { shown } = await drawn();
    label(shown, ['web', 'db']);
    shown.element.querySelectorAll('[data-mariner="label"]').forEach((element) => {
      element.getBoundingClientRect = () => new DOMRect(0, 0, 100, 20);
    });
    clickAt(shown, 10, null);
    expect(onClick).toHaveBeenLastCalledWith('db', false);
  });

  it('takes a click, or Enter, on a label that opens a diagram for one on its object or connection', async () => {
    createMount().setSource(
      'server web [opens: "Shop"]\nserver db [opens: "Shop"]\n' +
        'web --> db : one [id: one, opens: "Wire"]\nweb --> db : two [id: two, opens: "Same"]\n' +
        'db --> web : three [id: three, opens: "Same"]'
    );
    const shown = await drawing(0);
    await shown.succeed();
    label(shown, ['web', 'db', 'one', 'two', 'three']);
    const elements = [...shown.element.querySelectorAll('[data-mariner="label"]')];
    const press = (index: number, name: string, event: Event) => {
      elements[index].addEventListener(event.type, () => shown.open(name), { once: true });
      elements[index].dispatchEvent(event);
    };
    const click = (clientY: number, held = false) =>
      new MouseEvent('click', { bubbles: true, clientX: 50, clientY, metaKey: held });

    press(1, 'Shop', click(110));
    expect(onClick).toHaveBeenLastCalledWith('db', false);
    press(0, 'Shop', click(10, true));
    expect(onClick).toHaveBeenLastCalledWith('web', true);
    press(1, 'Shop', new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }));
    expect(onClick).toHaveBeenLastCalledWith('db', false);
    press(2, 'Wire', click(210));
    expect(onClick).toHaveBeenLastCalledWith('one', false);
    press(3, 'Same', click(310));
    expect(onClick).toHaveBeenLastCalledWith('two', false);
    press(4, 'Same', click(410));
    expect(onClick).toHaveBeenLastCalledWith('three', false);
  });

  it('takes no notice of a label that Mariner hides', async () => {
    const { shown } = await drawn();
    label(shown, ['web', 'db'], ['web']);
    clickAt(shown, 10, null);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('takes no notice of labels while they are all hidden', async () => {
    const { shown } = await drawn();
    label(shown, ['web', 'db']);
    shown.element.style.visibility = 'hidden';
    clickAt(shown, 10, null);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('still knows the labels when a container is collapsed, which hides what is in it', async () => {
    const mount = createMount();
    mount.setSource('zone outer {\n  zone inner {\n    server web\n  }\n}\nserver db');
    const shown = await drawing(0);
    await shown.succeed();
    shown.collapsed.push('outer');
    label(shown, ['outer', 'db']);
    clickAt(shown, 110, null);
    expect(onClick).toHaveBeenLastCalledWith('db', false);
  });

  it("still knows the connections' labels then, as one between two that are hidden has none", async () => {
    createMount().setSource(
      'zone outer {\n  server a\n  server b\n}\nserver db\n' +
        'a --> b : inside [id: inside]\na --> db : out [id: out]\ndb --> db : round [id: round]'
    );
    const shown = await drawing(0);
    await shown.succeed();
    shown.collapsed.push('outer');
    label(shown, ['outer', 'db', 'out', 'round']);
    clickAt(shown, 210, null);
    expect(onClick).toHaveBeenLastCalledWith('out', false);
    clickAt(shown, 310, null);
    expect(onClick).toHaveBeenLastCalledWith('round', false);
  });

  it('shows a hand over what is clickable, and over its label', async () => {
    const { mount, shown } = await drawn();
    mount.setClickable(['web', 'wire']);
    mount.setLive({ values: { wire: { cpu: '5%' } }, colours: new Map() });
    label(shown, ['web', 'db', 'cpu 5%']);
    const cursorAt = (clientY: number, ref: ElementRef | null) => {
      shown.hover(ref);
      shown.element.dispatchEvent(new MouseEvent('pointermove', { clientX: 50, clientY }));
      return shown.element.style.cursor;
    };
    expect(cursorAt(50, web)).toBe('pointer');
    expect(cursorAt(50, null)).toBe('');
    expect(cursorAt(10, null)).toBe('pointer');
    expect(cursorAt(110, web)).toBe('');
    expect(cursorAt(210, null)).toBe('pointer');
  });

  it('still tells of them on a diagram drawn later', async () => {
    const { mount } = await drawn();
    mount.setSource('server web', { renderer: 'minimal' });
    const next = await drawing(1);
    await next.succeed();
    next.click(web);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(next.selected()).toEqual([]);
  });
});

describe('the mouse wheel', () => {
  it('reaches the diagram, unless zoom is off', () => {
    const mount = createMount();
    const reached = jest.fn();
    const inside = document.createElement('div');
    inside.addEventListener('wheel', reached);
    container.append(inside);

    inside.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
    expect(reached).toHaveBeenCalledTimes(1);

    mount.setWheelZoom(false);
    inside.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
    expect(reached).toHaveBeenCalledTimes(1);

    mount.setWheelZoom(true);
    inside.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
    expect(reached).toHaveBeenCalledTimes(2);
  });
});

describe('a drawing the browser drops', () => {
  it('is said to be dropped, until the diagram is drawn again', async () => {
    const mount = createMount();
    mount.setSource('server web');
    const { succeed, element } = await drawing(0);
    await succeed();
    expect(states[states.length - 1].lost).toBeFalsy();

    const canvas = document.createElement('canvas');
    element.append(canvas);
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(states[states.length - 1].lost).toBe(true);

    mount.setSource('server db');
    const next = await drawing(1);
    await next.succeed();
    expect(states[states.length - 1].lost).toBeFalsy();
  });
});
