import { parse, render, type MarinerMap, type RenderOptions, type View } from 'mariner-js';
import { fitCamera } from './fitCamera';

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
  /** Takes everything off the container, including a drawing that is still being made. */
  dispose(): void;
}

/**
 * `container` needs a size and to be positioned, and nothing else may put children in it.
 * `onChange` is told how each source turned out, except those overtaken by a later one.
 */
export const createMarinerMount = (
  container: HTMLElement,
  onChange: (state: MountState) => void = () => {}
): MarinerMount => {
  let shown: (Drawn & { readonly host: HTMLElement; readonly source: string }) | undefined;
  /** Stands for the latest source asked for. Work that finds it changed is late, and throws itself away. */
  let latest = {};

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

      if (shown?.source === source) {
        // Only how it is drawn changed, so the reader keeps their place.
        view.setCamera(shown.view.getViewState().camera);
      } else if (!map.header?.camera) {
        view.setCamera(fitCamera(map, { width: host.clientWidth, height: host.clientHeight }));
      }
      removeShown();
      shown = { host, view, map, source };
      host.style.visibility = '';
      onChange({ drawn: shown });
    } catch (error) {
      host.remove();
      if (latest === request) {
        onChange({ drawn: shown, error: error instanceof Error ? error : new Error(String(error)) });
      }
    }
  };

  return {
    setSource(source, options) {
      void draw(source, options);
    },
    dispose() {
      latest = {};
      // A drawing that is still being made has a host here, but no view to dispose yet.
      removeShown();
      container.replaceChildren();
    },
  };
};
