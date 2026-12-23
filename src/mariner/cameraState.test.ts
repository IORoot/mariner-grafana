import { atHome, currentCamera, isModified, moveTo, sameCamera, toSavedCamera, withHome } from './cameraState';

const home = { panX: 1, panY: 2, zoom: 2, yaw: 0 };
const elsewhere = { panX: 30, panY: -4, zoom: 5, yaw: 90, pitch: 60, roll: 10 };

describe('camera state', () => {
  it('starts at home, unmodified', () => {
    expect(currentCamera(atHome(home))).toEqual(home);
    expect(isModified(atHome(home))).toBe(false);
  });

  it('is modified once the user moves away, and not when they move back', () => {
    const away = moveTo(atHome(home), elsewhere);
    expect(currentCamera(away)).toEqual(elsewhere);
    expect(isModified(away)).toBe(true);

    expect(isModified(moveTo(away, home))).toBe(false);
  });

  it('keeps a moved camera when home changes, as on a resize or a source edit', () => {
    const state = withHome(moveTo(atHome(home), elsewhere), { ...home, zoom: 1 });

    expect(currentCamera(state)).toEqual(elsewhere);
    expect(isModified(state)).toBe(true);
  });

  it('follows home when the user has not moved', () => {
    const refitted = { ...home, zoom: 1 };

    expect(currentCamera(withHome(atHome(home), refitted))).toEqual(refitted);
  });

  it('is unmodified once the moved camera is saved, and then follows home again', () => {
    const saved = withHome(moveTo(atHome(home), elsewhere), toSavedCamera(elsewhere));

    expect(isModified(saved)).toBe(false);
    expect(currentCamera(withHome(saved, home))).toEqual(home);
  });
});

describe('sameCamera', () => {
  it.each([
    ['a fraction of a pixel of pan', { panX: 1.01 }],
    ['a rounding error in zoom', { zoom: 2.0001 }],
    ['the default tilt and roll written out', { pitch: 35.2644, roll: 0 }],
    ['a full turn', { yaw: 360 }],
  ])('ignores %s', (_, change) => {
    expect(sameCamera(home, { ...home, ...change })).toBe(true);
  });

  it.each([
    ['panX', { panX: 1.5 }],
    ['panY', { panY: 1.5 }],
    ['zoom', { zoom: 2.1 }],
    ['yaw', { yaw: 1 }],
    ['pitch', { pitch: 40 }],
    ['roll', { roll: -1 }],
  ])('notices a change of %s', (_, change) => {
    expect(sameCamera(home, { ...home, ...change })).toBe(false);
  });

  it('knows that angles either side of the half turn are close', () => {
    expect(sameCamera({ ...home, yaw: -180 }, { ...home, yaw: 179.99 })).toBe(true);
  });
});

describe('toSavedCamera', () => {
  // Grafana merges option changes, so a field left out would keep its last saved value.
  it('writes every field', () => {
    expect(toSavedCamera(home)).toEqual({ ...home, pitch: expect.closeTo(35.264, 3), roll: 0 });
    expect(toSavedCamera(elsewhere)).toEqual(elsewhere);
  });
});
