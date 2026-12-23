import { waitFor } from '@testing-library/react';
import { render, type View } from 'mariner-js';
import { createMarinerMount, type MountState } from './marinerMount';

// Drawing needs WebGL, which jsdom does not have. Parsing is Mariner's own.
jest.mock('mariner-js', () => ({ ...jest.requireActual('mariner-js'), render: jest.fn() }));

/** One drawing Mariner was asked for, which the test finishes when it chooses. */
interface Drawing {
  source: string;
  /** The renderer it was told to use, if not the diagram's own. */
  renderer?: string;
  view: { dispose: jest.Mock; setCamera: jest.Mock; getViewState: jest.Mock };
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

const createMount = () => createMarinerMount(container, (state) => states.push(state));

beforeEach(() => {
  drawings = [];
  states = [];
  container = document.createElement('div');
  document.body.replaceChildren(container);
  jest.mocked(render).mockImplementation(
    (source, element, options) =>
      new Promise((resolve) => {
        const view = { dispose: jest.fn(), setCamera: jest.fn(), getViewState: jest.fn() };
        const finish = (text: string, result?: View) => {
          element.append(text);
          resolve(result);
          return settle();
        };
        drawings.push({
          source,
          renderer: options?.renderer,
          view,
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

  it('fits the diagram to the container', async () => {
    createMount().setSource('server web');
    const { succeed, view } = await drawing(0);
    await succeed();

    expect(view.setCamera).toHaveBeenCalledTimes(1);
  });

  it("leaves the camera alone when the diagram's header sets one", async () => {
    createMount().setSource('%%{ camera: 0,0,2,0 }%%\nserver web');
    const { succeed, view } = await drawing(0);
    await succeed();

    expect(view.setCamera).not.toHaveBeenCalled();
  });

  it("draws with the diagram's own renderer unless told another", async () => {
    const mount = createMount();
    mount.setSource('%%{ renderer: sketch }%%\nserver web');
    const own = await drawing(0);
    expect(own.renderer).toBeUndefined();
    await own.succeed();

    mount.setSource('%%{ renderer: sketch }%%\nserver web', { renderer: 'tech' });
    const overridden = await drawing(1);
    expect(overridden.renderer).toBe('tech');
    await overridden.succeed();

    mount.setSource('%%{ renderer: sketch }%%\nserver web');
    expect((await drawing(2)).renderer).toBeUndefined();
  });

  it('keeps the camera when only the renderer changes', async () => {
    const moved = { panX: 5, panY: 6, zoom: 2, yaw: 30 };
    const mount = createMount();
    mount.setSource('server web');
    const old = await drawing(0);
    await old.succeed();
    old.view.getViewState.mockReturnValue({ camera: moved });

    mount.setSource('server web', { renderer: 'tech' });
    const next = await drawing(1);
    await next.succeed();

    expect(next.view.setCamera.mock.calls).toEqual([[moved]]);
  });
});
