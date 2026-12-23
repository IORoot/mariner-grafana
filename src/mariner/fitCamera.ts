import { type Camera, type MarinerMap } from 'mariner-js';
import { ANGLES, PX_PER_UNIT, type Angle } from './cameraState';

/** Mariner's own lowest zoom. */
const MIN_ZOOM = 0.1;
/** What Mariner zooms to when it focuses on one object, so a small diagram is not blown up further. */
const MAX_ZOOM = 3;
/** Room for labels, which stand outside the objects. */
const MARGIN_PX = 40;
/** What metrics add to the height of a label, which stands under its object. Mariner puts them all on one line. */
const METRICS_PX = 16;

const range = (values: number[]) => {
  const [low, high] = values.length ? [Math.min(...values), Math.max(...values)] : [0, 0];
  return { size: high - low, middle: (low + high) / 2 };
};

interface Spot {
  x: number;
  y: number;
  z: number;
}

/** Where a spot shows from each angle, in units right of and above the ground's origin, and the ground at such a place. */
const PROJECTIONS: Record<
  Angle,
  {
    across: (spot: Spot) => number;
    up: (spot: Spot) => number;
    ground: (across: number, up: number) => { x: number; y: number };
  }
> = {
  iso: {
    across: ({ x, y }) => (x - y) / Math.SQRT2,
    up: ({ x, y, z }) => (2 * z - x - y) / Math.sqrt(6),
    ground: (across, up) => {
      const [difference, sum] = [across * Math.SQRT2, -up * Math.sqrt(6)];
      return { x: (sum + difference) / 2, y: (sum - difference) / 2 };
    },
  },
  top: {
    across: ({ x }) => x,
    up: ({ y }) => -y,
    ground: (across, up) => ({ x: across, y: -up }),
  },
};

/** The camera that shows the whole diagram, with the live values on it, in a panel of this many px. */
export const fitCamera = (
  { nodes }: MarinerMap,
  panel: { width: number; height: number },
  angle: Angle = 'iso'
): Camera => {
  const project = PROJECTIONS[angle];
  const corners = nodes.flatMap(({ position: { x, y, z }, size: { width, depth, height } }) =>
    [x, x + width].flatMap((cx) =>
      [y, y + depth].flatMap((cy) => [z, z + height].map((cz) => ({ x: cx, y: cy, z: cz })))
    )
  );
  const across = range(corners.map(project.across));
  const up = range(corners.map(project.up));

  const metricsPx = nodes.some(({ live }) => live) ? METRICS_PX : 0;

  const zoomFor = (panelPx: number, units: number) => (panelPx - 2 * MARGIN_PX) / (units * PX_PER_UNIT || 1);
  const zoom = Math.max(
    MIN_ZOOM,
    Math.min(MAX_ZOOM, zoomFor(panel.width, across.size), zoomFor(panel.height - metricsPx, up.size))
  );

  // Pan is a spot on the ground, counted from the middle of the diagram's footprint.
  const aim = project.ground(across.middle, up.middle - metricsPx / 2 / (zoom * PX_PER_UNIT));
  return {
    panX: aim.x - range(corners.map(({ x }) => x)).middle,
    panY: aim.y - range(corners.map(({ y }) => y)).middle,
    zoom,
    ...ANGLES[angle],
  };
};
