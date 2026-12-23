import { type Camera, type MarinerMap } from 'mariner-js';

/** Mariner draws one map unit as this many px at zoom 1. */
const PX_PER_UNIT = 8;
/** Mariner's own lowest zoom. */
const MIN_ZOOM = 0.1;
/** What Mariner zooms to when it focuses on one object, so a small diagram is not blown up further. */
const MAX_ZOOM = 3;
/** Room for labels, which stand outside the objects. */
const MARGIN_PX = 40;
/** What each metric adds to the height of a label, which stands under its object. */
const METRIC_LINE_PX = 16;

const range = (values: number[]) => {
  const [low, high] = values.length ? [Math.min(...values), Math.max(...values)] : [0, 0];
  return { size: high - low, middle: (low + high) / 2 };
};

/**
 * The camera that shows the whole diagram, with the live values on it, from the default isometric angle in a panel of
 * this many px.
 */
export const fitCamera = ({ nodes }: MarinerMap, panel: { width: number; height: number }): Camera => {
  const corners = nodes.flatMap(({ position: { x, y, z }, size: { width, depth, height } }) =>
    [x, x + width].flatMap((cx) => [y, y + depth].flatMap((cy) => [z, z + height].map((cz) => ({ cx, cy, cz }))))
  );
  // Units right of and above the ground's origin on screen, in the isometric view.
  const across = range(corners.map(({ cx, cy }) => (cx - cy) / Math.SQRT2));
  const up = range(corners.map(({ cx, cy, cz }) => (2 * cz - cx - cy) / Math.sqrt(6)));

  const linesPx = METRIC_LINE_PX * Math.max(0, ...nodes.map(({ live }) => Object.keys(live ?? {}).length));

  const zoomFor = (panelPx: number, units: number) => (panelPx - 2 * MARGIN_PX) / (units * PX_PER_UNIT || 1);
  const zoom = Math.max(
    MIN_ZOOM,
    Math.min(MAX_ZOOM, zoomFor(panel.width, across.size), zoomFor(panel.height - linesPx, up.size))
  );

  // Pan is a spot on the ground, counted from the middle of the diagram's footprint.
  const difference = across.middle * Math.SQRT2;
  const aim = up.middle - linesPx / 2 / (zoom * PX_PER_UNIT);
  const sum = -aim * Math.sqrt(6);
  return {
    panX: (sum + difference) / 2 - range(corners.map(({ cx }) => cx)).middle,
    panY: (sum - difference) / 2 - range(corners.map(({ cy }) => cy)).middle,
    zoom,
    yaw: 0,
  };
};
