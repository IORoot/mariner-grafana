import { type MapNode, type MarinerMap } from 'mariner-js';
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

  it('leaves room under the diagram for the lines that live values add to a label', () => {
    const [one, two] = [{ cpu: { value: '1' } }, { cpu: { value: '1' }, memory: { value: '2' } }];
    // Two lines of 16 px on the fullest label.
    const camera = fitCamera(mapOf({ ...square, live: two }, { ...square, id: 'other', live: one }), {
      width: 1000,
      height: 65.32 + 80 + 32,
    });

    expect(camera.zoom).toBeCloseTo(1, 3);
    // Aims 16 px, or 2 units, lower on screen, so that the free space is at the bottom.
    expect(((camera.panX + camera.panY) / Math.sqrt(6)) * 8).toBeCloseTo(16);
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
