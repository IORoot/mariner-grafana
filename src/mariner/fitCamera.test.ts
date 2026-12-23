import { type MapNode, type MarinerMap } from 'mariner-js';
import { ANGLES } from './cameraState';
import { fitCamera } from './fitCamera';

const box = (at: { x: number; y: number }, size: { width: number; depth: number; height: number }): MapNode => ({
  id: `${at.x},${at.y}`,
  type: 'server',
  position: { ...at, z: 0 },
  size,
});
const mapOf = (...nodes: MapNode[]): MarinerMap => ({ version: 1, nodes, links: [] });

// Seen isometrically, a flat 10 x 10 square is a diamond 14.14 units wide and 8.16 high, at 8 px to the unit.
const square = box({ x: 0, y: 0 }, { width: 10, depth: 10, height: 0 });

describe('fitCamera', () => {
  it('zooms so that the width fills the panel inside its margin', () => {
    const camera = fitCamera(mapOf(square), { width: 226.27 + 80, height: 1000 });

    expect(camera.zoom).toBeCloseTo(2, 3);
    expect(camera).toMatchObject({ yaw: 0 });
    expect(camera.panX).toBeCloseTo(0);
    expect(camera.panY).toBeCloseTo(0);
  });

  it('zooms so that the height fits when that is tighter', () => {
    expect(fitCamera(mapOf(square), { width: 1000, height: 65.32 + 80 }).zoom).toBeCloseTo(1, 3);
  });

  it('aims behind a tall object, so that its middle is in the middle', () => {
    // 6 high rises 4.899 units on screen; half of that is 3 units of ground each way.
    const tall = box({ x: 20, y: 20 }, { width: 10, depth: 10, height: 6 });
    const camera = fitCamera(mapOf(tall), { width: 800, height: 400 });

    expect(camera.panX).toBeCloseTo(-3);
    expect(camera.panY).toBeCloseTo(-3);
  });

  it('leaves room under the diagram for the one line that live values add to a label, however many there are', () => {
    const [one, two] = [{ cpu: { value: '1' } }, { cpu: { value: '1' }, memory: { value: '2' } }];
    const camera = fitCamera(mapOf({ ...square, live: two }, { ...square, id: 'other', live: one }), {
      width: 1000,
      height: 65.32 + 80 + 16,
    });

    expect(camera.zoom).toBeCloseTo(1, 3);
    // Aims 8 px, or 1 unit, lower on screen, so that the free space is at the bottom.
    expect(((camera.panX + camera.panY) / Math.sqrt(6)) * 8).toBeCloseTo(8);
  });

  it('fits the view from above, where the ground is not foreshortened', () => {
    // 20 x 10 units is 160 x 80 px. How tall the object is makes no difference.
    const wide = box({ x: 5, y: 5 }, { width: 20, depth: 10, height: 30 });

    const camera = fitCamera(mapOf(wide), { width: 1000, height: 160 + 80 }, ANGLES.top);
    expect(camera).toMatchObject({ yaw: -45, pitch: 90 });
    expect(camera.zoom).toBeCloseTo(2, 3);
    expect(camera.panX).toBeCloseTo(0);
    expect(camera.panY).toBeCloseTo(0);
    expect(fitCamera(mapOf(wide), { width: 160 + 80, height: 1000 }, ANGLES.top).zoom).toBeCloseTo(1, 3);
  });

  it.each([0, 90, 180, 270])('has the whole diagram in the middle when it is turned to %i°', (yaw) => {
    // Seen from the side it is turned to, a flat square off the middle takes up as much room as from any other.
    const flat = box({ x: 5, y: 9 }, { width: 10, depth: 10, height: 0 });
    const camera = fitCamera(mapOf(flat), { width: 10 * Math.SQRT2 * 8 + 80, height: 1000 }, { yaw });

    expect(camera.yaw).toBe(yaw);
    expect(camera.zoom).toBeCloseTo(1, 3);
    expect(camera.panX).toBeCloseTo(0);
    expect(camera.panY).toBeCloseTo(0);
  });

  it('leaves the room for live values at the bottom in the view from above too', () => {
    const live = { ...square, live: { cpu: { value: '1' } } };
    const camera = fitCamera(mapOf(live), { width: 1000, height: 80 + 80 + 16 }, ANGLES.top);

    expect(camera.zoom).toBeCloseTo(1, 3);
    expect(camera.panY * 8).toBeCloseTo(8);
  });

  it('does not blow a small diagram up beyond a readable size', () => {
    expect(fitCamera(mapOf(square), { width: 5000, height: 5000 }).zoom).toBe(3);
  });

  it.each([
    ['an empty diagram', mapOf(), { width: 800, height: 400 }],
    ['a panel with no size yet', mapOf(square), { width: 0, height: 0 }],
  ])('gives a usable camera for %s', (_, map, size) => {
    const camera = fitCamera(map, size);

    expect(Object.values(camera).every(Number.isFinite)).toBe(true);
    expect(camera.zoom).toBeGreaterThan(0);
  });
});
