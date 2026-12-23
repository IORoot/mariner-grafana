import {
  parse,
  render,
  type Camera,
  type ElementRef,
  type MarinerMap,
  type RenderOptions,
  type View,
} from 'mariner-js';
import { type LiveState } from '../mapping/liveState';
import {
  angleOf,
  atHome,
  currentCamera,
  isModified,
  moveTo,
  sameCamera,
  seenFrom,
  withHome,
  type Angle,
  type CameraState,
  type SavedCamera,
} from './cameraState';
import { fitCamera } from './fitCamera';
import { labelledNode } from './labelledNode';
import { sameLive, withLive } from './withLive';

/** A diagram that is on screen. */
export interface Drawn {
  readonly view: View;
  /** What the source parsed to, unchanged. Give the view altered copies of it, never write to it. */
  readonly map: MarinerMap;
}

export interface MountState {
  /** The last source that could be drawn, which stays on screen when a later one has an error. */
  readonly drawn?: Drawn;
  /** Why the latest source could not be drawn. A `ParseError`, with a line and column, if it did not parse. */
  readonly error?: Error;
  /** Whether the user has moved the camera away from where `resetCamera` puts it. */
  readonly modified?: boolean;
  /** The angle the camera looks from. Absent if it is not one of the two with a name. */
  readonly angle?: Angle;
}

/** How to draw a source, apart from what it says itself. */
export type DrawOptions = Pick<RenderOptions, 'renderer' | 'background'>;

/** The one place that creates and disposes Mariner views. */
export interface MarinerMount {
  /**
   * Draws this source in place of the last one, which stays on screen until the new one is ready.
   * `renderer` is one of Mariner's `rendererNames()`. Without one, the diagram's own is used.
   */
  setSource(source: string, options?: DrawOptions): void;
  /** What to show on the diagram from now on, in place of the last. It also goes on every diagram drawn later. */
  setLive(live: LiveState): void;
  /** The ids of the objects and links to show a hand over. */
  setClickable(ids: readonly string[]): void;
  /** The camera to open at and reset to. Without one that is the diagram header's, or else the one that fits. */
  setSavedCamera(camera: SavedCamera | undefined): void;
  /** Tells the mount that the container has another size. */
  resized(): void;
  /** Looks from this angle: at the whole diagram if it was all in view before, or else at the same spot. */
  setAngle(angle: Angle): void;
  /** Undoes the user's own camera moves. */
  resetCamera(): void;
  /** Where the camera is now, or undefined while nothing is drawn. */
  camera(): Camera | undefined;
  /** Takes everything off the container, including a drawing that is still being made. */
  dispose(): void;
}

/**
 * Mariner toggles a performance meter on any P pressed on the page, with no option to turn that off, and P starts
 * some of Grafana's own shortcuts. Mariner finds the page through its host, so this gives it one that ignores key
 * listeners. Nothing outside the host is affected.
 */
const ignorePageKeys = (host: HTMLElement) => {
  const page = new Proxy(host.ownerDocument, {
    get(target, name) {
      const value = Reflect.get(target, name, target);
      if (name === 'addEventListener') {
        return (type: string, ...rest: [EventListener]) => type !== 'keydown' && target.addEventListener(type, ...rest);
      }
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  Object.defineProperty(host, 'ownerDocument', { value: page });
};

/**
 * `container` needs a size and to be positioned, and nothing else may put children in it.
 * `onChange` is told how each source turned out, except those overtaken by a later one, and when `modified` or `angle`
 * changes.
 * `onClick` is told the id of each object or link that is clicked, and whether Cmd or Ctrl was held. A drag is no click.
 */
export const createMarinerMount = (
  container: HTMLElement,
  onChange: (state: MountState) => void = () => {},
  onClick: (id: string, held: boolean) => void = () => {}
): MarinerMount => {
  let shown: (Drawn & { readonly host: HTMLElement }) | undefined;
  /** Stands for the latest source asked for. Work that finds it changed is late, and throws itself away. */
  let latest = {};
  /** What the diagram on screen shows, and what the next one will. */
  let live: LiveState | undefined;
  let clickable: readonly string[] = [];
  let saved: SavedCamera | undefined;
  /** Kept from one drawing to the next, so that an edit, renderer or theme change does not lose where the user is. */
  let camera: CameraState | undefined;
  let state: MountState = {};

  const publish = (next: MountState) => {
    state = next;
    onChange(state);
  };

  const fit = (map: MarinerMap, angle?: Angle): Camera =>
    fitCamera(
      live ? withLive(map, live) : map,
      { width: container.clientWidth, height: container.clientHeight },
      angle
    );

  const homeFor = (map: MarinerMap): Camera => saved ?? map.header?.camera ?? fit(map);

  const track = (next: CameraState) => {
    camera = next;
    const [modified, angle] = [isModified(next), angleOf(currentCamera(next))];
    if (modified !== state.modified || angle !== state.angle) {
      publish({ ...state, modified, angle });
    }
  };

  const show = (next: CameraState) => {
    shown?.view.setCamera(currentCamera(next));
    track(next);
  };

  const updateHome = () => {
    if (shown && camera) {
      show(withHome(camera, homeFor(shown.map)));
    }
  };

  const removeShown = () => {
    shown?.view.dispose();
    shown?.host.remove();
    shown = undefined;
  };

  const draw = async (source: string, options?: DrawOptions) => {
    const request = {};
    latest = request;
    const host = document.createElement('div');
    // Hidden, not detached: Mariner needs an element with a size.
    host.style.cssText = 'position:absolute;inset:0;visibility:hidden';
    ignorePageKeys(host);

    try {
      // `render` parses too, but only `parse` says where a mistake is.
      const map = await parse(source);
      if (latest !== request) {
        return;
      }

      container.append(host);
      const view = await render(source, host, options);
      if (latest !== request) {
        view?.dispose();
        host.remove();
        return;
      }
      if (!view) {
        // Mariner never rejects: it leaves its message in the host.
        throw new Error(host.textContent || 'Mariner could not draw the diagram');
      }

      if (live) {
        view.setMap(withLive(map, live));
      }
      const home = homeFor(map);
      camera = camera ? withHome(camera, home) : atHome(home);
      view.setCamera(currentCamera(camera));
      view.on('camera', (moved) => camera && track(moveTo(camera, moved)));
      // Mariner highlights what is clicked or boxed in, which means nothing here. This also keeps its panels closed.
      view.on('select', (refs) => refs.length > 0 && view.setSelection(null));
      const labelled = (event: MouseEvent) => labelledNode(host, map, view.getViewState().collapsed, event);
      /** Whose label is being clicked. It is known before Mariner tells of the click. */
      let clickedLabel: string | undefined;
      host.addEventListener('click', (event) => (clickedLabel = labelled(event)), { capture: true });
      const clicked = (ref: ElementRef | null, held: boolean) => {
        const id = clickedLabel ?? ref?.id;
        if (id !== undefined) {
          onClick(id, held);
        }
      };
      view.on('click', (ref) => clicked(ref, false));
      view.on('toggle', (ref) => clicked(ref, true));
      let hovered: ElementRef | null = null;
      view.on('hover', (ref) => (hovered = ref));
      host.addEventListener('pointermove', (event) => {
        const id = clickable.length > 0 ? (labelled(event) ?? hovered?.id) : undefined;
        host.style.cursor = id !== undefined && clickable.includes(id) ? 'pointer' : '';
      });
      removeShown();
      shown = { host, view, map };
      host.style.visibility = '';
      publish({ drawn: shown, modified: isModified(camera), angle: angleOf(currentCamera(camera)) });
    } catch (error) {
      host.remove();
      if (latest === request) {
        publish({ ...state, error: error instanceof Error ? error : new Error(String(error)) });
      }
    }
  };

  return {
    setSource(source, options) {
      void draw(source, options);
    },
    setLive(next) {
      if (sameLive(live, next)) {
        return;
      }
      live = next;
      // Without options, so that the view keeps the ones it was drawn with.
      shown?.view.setMap(withLive(shown.map, live));
      // The first metrics need more room.
      if (shown && camera && !sameCamera(camera.home, homeFor(shown.map))) {
        updateHome();
      }
    },
    setClickable(ids) {
      clickable = ids;
    },
    setSavedCamera(next) {
      saved = next;
      updateHome();
    },
    resized: updateHome,
    setAngle(angle) {
      if (!shown || !camera) {
        return;
      }
      const { map } = shown;
      const now = currentCamera(camera);
      const isFitted = sameCamera(now, fit(map, 'iso')) || sameCamera(now, fit(map, 'top'));
      show(moveTo(camera, isFitted ? fit(map, angle) : seenFrom(angle, now)));
    },
    resetCamera() {
      if (camera) {
        show(atHome(camera.home));
      }
    },
    camera: () => camera && currentCamera(camera),
    dispose() {
      latest = {};
      // A drawing that is still being made has a host here, but no view to dispose yet.
      removeShown();
      container.replaceChildren();
    },
  };
};
