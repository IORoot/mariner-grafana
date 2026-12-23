import { type Camera } from 'mariner-js';

/** Every field is written, because Grafana merges option changes: one left out would keep its old value. */
export type SavedCamera = Required<Camera>;

/** Where the camera is, and where it goes back to. */
export interface CameraState {
  /** The saved camera if there is one, else the diagram header's, else the one that fits the panel. */
  readonly home: Camera;
  /** Where the user moved it. Absent while it is at home, so that it follows home when that changes. */
  readonly moved?: Camera;
}

/** Mariner's own tilt when a camera has no pitch: the isometric angle, in degrees. */
export const DEFAULT_PITCH = (Math.atan(Math.SQRT1_2) * 180) / Math.PI;
/** Mariner draws one map unit as this many px at zoom 1. */
export const PX_PER_UNIT = 8;

const PAN_TOLERANCE_PX = 1;
const ZOOM_TOLERANCE = 0.001;
const ANGLE_TOLERANCE_DEGREES = 0.1;

export const toSavedCamera = ({ panX, panY, zoom, yaw, pitch, roll }: Camera): SavedCamera => ({
  panX,
  panY,
  zoom,
  yaw,
  pitch: pitch ?? DEFAULT_PITCH,
  roll: roll ?? 0,
});

/** Whether two cameras look the same. Not exact, because Mariner can nudge the camera itself. */
export const sameCamera = (one: Camera, other: Camera): boolean => {
  const [a, b] = [toSavedCamera(one), toSavedCamera(other)];
  const samePan = (from: number, to: number) => Math.abs(from - to) * PX_PER_UNIT * a.zoom <= PAN_TOLERANCE_PX;
  const sameAngle = (from: number, to: number) => {
    const apart = Math.abs(from - to) % 360;
    return Math.min(apart, 360 - apart) <= ANGLE_TOLERANCE_DEGREES;
  };
  return (
    samePan(a.panX, b.panX) &&
    samePan(a.panY, b.panY) &&
    Math.abs(a.zoom / b.zoom - 1) <= ZOOM_TOLERANCE &&
    sameAngle(a.yaw, b.yaw) &&
    sameAngle(a.pitch, b.pitch) &&
    sameAngle(a.roll, b.roll)
  );
};

/** The two angles to look at the diagram from, the same as in Mariner's own app. */
export const ANGLES = { iso: { yaw: 0 }, top: { yaw: -45, pitch: 90 } } as const;
export type Angle = keyof typeof ANGLES;

/** Which way a camera looks, apart from where it is. */
export type Facing = Pick<Camera, 'yaw' | 'pitch'>;

/** The same spot at the same zoom, seen from another angle. */
export const seenFrom = (angle: Angle, { panX, panY, zoom }: Camera): Camera => ({
  panX,
  panY,
  zoom,
  ...ANGLES[angle],
});

/** Which of the angles a camera looks from, however far it is turned, or undefined if it is another one. */
export const angleOf = (camera: Camera): Angle | undefined =>
  (['iso', 'top'] as const).find((angle) => sameCamera({ ...seenFrom(angle, camera), yaw: camera.yaw }, camera));

/** The way a camera faces after another quarter turn, in the direction Mariner's own app turns. */
export const quarterTurn = (yaw: number): number => (((yaw + 90) % 360) + 360) % 360;

/** The state on load, and after a reset. */
export const atHome = (home: Camera): CameraState => ({ home });

export const moveTo = ({ home }: CameraState, camera: Camera): CameraState =>
  sameCamera(home, camera) ? { home } : { home, moved: camera };

/** For when home changes: a save, a resize or another source. A camera the user moved stays where it is. */
export const withHome = ({ moved }: CameraState, home: Camera): CameraState =>
  moved ? moveTo({ home }, moved) : { home };

export const currentCamera = ({ home, moved }: CameraState): Camera => moved ?? home;

export const isModified = ({ moved }: CameraState): boolean => moved !== undefined;
