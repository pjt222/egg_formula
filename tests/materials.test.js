/**
 * Tests for materials.js: one material per mode and colouring, kept across
 * calls, with colour and roughness updated in place.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

const MODES = ['surface', 'wireframe', 'points'];
const COLOURINGS = ['solid', 'palette', 'iridescent'];
const COMBINATIONS = MODES.flatMap((mode) => COLOURINGS.map((colouring) => [mode, colouring]));

/** The module keeps its materials for the lifetime of the page, so every test starts from a fresh copy. */
let eggMaterial;
let THREE;
let thicknessMap;
let getThicknessMap;

beforeEach(async () => {
  vi.resetModules();
  THREE = await import('three');
  ({ eggMaterial } = await import('../js/materials.js'));
  thicknessMap = new THREE.Texture();
  getThicknessMap = vi.fn(() => thicknessMap);
});

function settings(overrides = {}) {
  return { color: '#e67e22', roughness: 0.4, getThicknessMap, ...overrides };
}

describe('eggMaterial keeps its materials', () => {
  it.each(COMBINATIONS)('returns the same material again for %s with %s colouring', (mode, colouring) => {
    const first = eggMaterial(mode, colouring, settings());
    const second = eggMaterial(mode, colouring, settings({ color: '#22a6e6', roughness: 0.9 }));
    expect(second).toBe(first);
  });

  it('keeps a separate material for each mode and colouring', () => {
    const materials = COMBINATIONS.map(([mode, colouring]) => eggMaterial(mode, colouring, settings()));
    expect(new Set(materials).size).toBe(COMBINATIONS.length);
  });

  it('asks for the thickness map once, and only for the iridescent mesh materials', () => {
    for (const [mode, colouring] of COMBINATIONS) {
      if (colouring !== 'iridescent') eggMaterial(mode, colouring, settings());
    }
    eggMaterial('points', 'iridescent', settings());
    expect(getThicknessMap).toHaveBeenCalledTimes(0);

    eggMaterial('surface', 'iridescent', settings());
    eggMaterial('surface', 'iridescent', settings());
    expect(getThicknessMap).toHaveBeenCalledTimes(1);

    eggMaterial('wireframe', 'iridescent', settings());
    eggMaterial('wireframe', 'iridescent', settings());
    expect(getThicknessMap).toHaveBeenCalledTimes(2);
  });

  // Disposing a material makes the renderer release its shader program,
  // which is then compiled and linked again when the material is next drawn.
  it.each(COMBINATIONS)('never disposes the kept %s material with %s colouring', (mode, colouring) => {
    const material = eggMaterial(mode, colouring, settings());
    const onDispose = vi.fn();
    material.addEventListener('dispose', onDispose);
    eggMaterial(mode, colouring, settings({ color: '#22a6e6', roughness: 0.9 }));
    eggMaterial(mode, colouring, settings());
    expect(onDispose).not.toHaveBeenCalled();
  });
});

describe('eggMaterial updates colour and roughness in place', () => {
  it.each(MODES)('sets the egg colour on the solid %s material', (mode) => {
    const material = eggMaterial(mode, 'solid', settings({ color: '#e67e22' }));
    expect(material.color.getHexString()).toBe('e67e22');
    eggMaterial(mode, 'solid', settings({ color: '#22a6e6' }));
    expect(material.color.getHexString()).toBe('22a6e6');
  });

  it.each(MODES)('leaves the %s materials with vertex colours white', (mode) => {
    for (const colouring of ['palette', 'iridescent']) {
      if (mode !== 'points' && colouring === 'iridescent') continue; // has its own base colour, see below
      const material = eggMaterial(mode, colouring, settings({ color: '#22a6e6' }));
      expect(material.color.getHexString()).toBe('ffffff');
    }
  });

  it.each([
    ['surface', 'solid'],
    ['surface', 'palette'],
    ['surface', 'iridescent'],
    ['wireframe', 'iridescent'],
  ])('sets roughness on the lit %s material with %s colouring', (mode, colouring) => {
    const material = eggMaterial(mode, colouring, settings({ roughness: 0.4 }));
    expect(material.roughness).toBe(0.4);
    eggMaterial(mode, colouring, settings({ roughness: 0.85 }));
    expect(material.roughness).toBe(0.85);
  });

  it.each([
    ['wireframe', 'solid'],
    ['wireframe', 'palette'],
    ['points', 'solid'],
    ['points', 'palette'],
    ['points', 'iridescent'],
  ])('gives the unlit %s material with %s colouring no roughness', (mode, colouring) => {
    const material = eggMaterial(mode, colouring, settings({ roughness: 0.85 }));
    expect('roughness' in material).toBe(false);
  });

  it.each(COMBINATIONS)('does not mark the %s material with %s colouring for recompilation', (mode, colouring) => {
    const material = eggMaterial(mode, colouring, settings());
    const versionAfterCreation = material.version;
    eggMaterial(mode, colouring, settings({ color: '#22a6e6', roughness: 0.9 }));
    eggMaterial(mode, colouring, settings({ color: '#ffffff', roughness: 0.1 }));
    expect(material.version).toBe(versionAfterCreation);
  });
});

describe('eggMaterial defines each material as renderEgg did before', () => {
  it.each(['solid', 'palette'])('surface with %s colouring is a lit, double-sided standard material', (colouring) => {
    const material = eggMaterial('surface', colouring, settings());
    expect(material.type).toBe('MeshStandardMaterial');
    expect(material.vertexColors).toBe(colouring === 'palette');
    expect(material.metalness).toBe(0.1);
    expect(material.side).toBe(THREE.DoubleSide);
    expect(material.wireframe).toBe(false);
    expect(material.transparent).toBe(false);
    expect(material.opacity).toBe(1);
  });

  it('wireframe with solid colouring is a translucent basic material', () => {
    const material = eggMaterial('wireframe', 'solid', settings());
    expect(material.type).toBe('MeshBasicMaterial');
    expect(material.wireframe).toBe(true);
    expect(material.vertexColors).toBe(false);
    expect(material.transparent).toBe(true);
    expect(material.opacity).toBe(0.6);
  });

  it('wireframe with palette colouring is an opaque basic material with vertex colours', () => {
    const material = eggMaterial('wireframe', 'palette', settings());
    expect(material.type).toBe('MeshBasicMaterial');
    expect(material.wireframe).toBe(true);
    expect(material.vertexColors).toBe(true);
    expect(material.transparent).toBe(false);
    expect(material.opacity).toBe(1);
  });

  it('points with solid colouring are translucent', () => {
    const material = eggMaterial('points', 'solid', settings());
    expect(material.type).toBe('PointsMaterial');
    expect(material.vertexColors).toBe(false);
    expect(material.size).toBe(0.08);
    expect(material.sizeAttenuation).toBe(true);
    expect(material.transparent).toBe(true);
    expect(material.opacity).toBe(0.7);
  });

  it.each(['palette', 'iridescent'])('points with %s colouring are opaque with vertex colours', (colouring) => {
    const material = eggMaterial('points', colouring, settings());
    expect(material.type).toBe('PointsMaterial');
    expect(material.vertexColors).toBe(true);
    expect(material.size).toBe(0.08);
    expect(material.sizeAttenuation).toBe(true);
    expect(material.transparent).toBe(false);
    expect(material.opacity).toBe(1);
  });

  it.each(['surface', 'wireframe'])('%s with iridescent colouring is the nacre material', (mode) => {
    const material = eggMaterial(mode, 'iridescent', settings());
    expect(material.type).toBe('MeshPhysicalMaterial');
    expect(material.wireframe).toBe(mode === 'wireframe');
    expect(material.iridescence).toBe(1);
    expect(material.iridescenceThicknessMap).toBe(thicknessMap);
    expect(material.color.getHexString()).toBe('f8f0e8');
    expect(material.side).toBe(THREE.DoubleSide);
  });
});
