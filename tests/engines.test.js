/**
 * Tests for renderEgg(): which object, material and vertex colours each mode
 * and colouring gets. The scene is replaced by a recorder and the thickness
 * map by a plain texture, so the tests run in Node without a DOM or WebGL.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

const sceneCalls = vi.hoisted(() => []);
const setEggOutline = vi.hoisted(() => vi.fn());

vi.mock('../js/scene.js', () => ({
  clearObjects: () => sceneCalls.push({ call: 'clearObjects' }),
  addObject: (object) => sceneCalls.push({ call: 'addObject', object }),
  setEggOutline,
}));

vi.mock('../js/iridescent.js', async (importOriginal) => {
  const original = await importOriginal();
  const { Texture } = await import('three');
  const thicknessMap = new Texture();
  return { ...original, getIridescentTexture: () => thicknessMap };
});

import { renderEgg } from '../js/engines.js';
import { eggMaterial } from '../js/materials.js';
import { PALETTES, applyVertexColors } from '../js/palettes.js';
import { applyRainbowColors, getIridescentTexture } from '../js/iridescent.js';
import { createEggSurface, createEggPoints } from '../js/egg-geometry.js';

const MESH_MODES = ['surface', 'wireframe'];
const MODES = [...MESH_MODES, 'points'];
/** The value of the palette control for each colouring. */
const PALETTE_VALUE = { solid: 'solid', palette: 'viridis', iridescent: 'iridescent' };
const COLOURINGS = Object.keys(PALETTE_VALUE);
const COMBINATIONS = MODES.flatMap((mode) => COLOURINGS.map((colouring) => [mode, colouring]));

function eggParams(overrides = {}) {
  return {
    L: 8, w: 7, B: 3.5, DL4: 5, seq01: 0.05, seq02: 2,
    color: '#e67e22', palette: 'solid', inverted: false, roughness: 0.4,
    ...overrides,
  };
}

/** Stand-ins for the two DOM elements renderEgg() touches. */
function pageElements() {
  const overlayClasses = new Set(['hidden']);
  return {
    viewport: { style: { opacity: '' } },
    infoOverlay: {
      classList: {
        add: (className) => overlayClasses.add(className),
        remove: (className) => overlayClasses.delete(className),
        contains: (className) => overlayClasses.has(className),
      },
    },
  };
}

/** Render once and return the single object that was added to the scene. */
function renderedObject(mode, params) {
  sceneCalls.length = 0;
  renderEgg(mode, params, pageElements());
  const added = sceneCalls.filter((entry) => entry.call === 'addObject');
  expect(added).toHaveLength(1);
  return added[0].object;
}

function keptMaterial(mode, colouring, params) {
  return eggMaterial(mode, colouring, {
    color: params.color,
    roughness: params.roughness,
    getThicknessMap: getIridescentTexture,
  });
}

beforeEach(() => {
  sceneCalls.length = 0;
});

describe('renderEgg draws one object per call', () => {
  it.each(MODES)('tells the scene the outline of the egg in %s mode', (mode) => {
    setEggOutline.mockClear();
    renderEgg(mode, eggParams({ L: 12, w: 1 }), pageElements());
    expect(setEggOutline).toHaveBeenCalledTimes(1);
    expect(Math.max(...setEggOutline.mock.calls[0][0].map((point) => point.x))).toBeCloseTo(6, 5);
  });

  it.each(COMBINATIONS)('clears the scene, then adds one object for %s with %s colouring', (mode, colouring) => {
    renderEgg(mode, eggParams({ palette: PALETTE_VALUE[colouring] }), pageElements());
    expect(sceneCalls.map((entry) => entry.call)).toEqual(['clearObjects', 'addObject']);
  });

  it.each(MESH_MODES)('draws the lathe geometry as a mesh in %s mode', (mode) => {
    const params = eggParams();
    const object = renderedObject(mode, params);
    expect(object.isMesh).toBe(true);
    expect(object.geometry.getAttribute('position').array)
      .toEqual(createEggSurface(params).getAttribute('position').array);
  });

  it('draws the point cloud as points in points mode', () => {
    const params = eggParams();
    const object = renderedObject('points', params);
    expect(object.isPoints).toBe(true);
    expect(object.geometry.getAttribute('position').array)
      .toEqual(createEggPoints(params).getAttribute('position').array);
  });
});

describe('renderEgg picks the kept material for the mode and colouring', () => {
  it.each(COMBINATIONS)('uses the %s material for %s colouring', (mode, colouring) => {
    const params = eggParams({ palette: PALETTE_VALUE[colouring] });
    const object = renderedObject(mode, params);
    expect(object.material).toBe(keptMaterial(mode, colouring, params));
  });

  it('gives every mode and colouring a material of its own', () => {
    const materials = COMBINATIONS.map(([mode, colouring]) =>
      renderedObject(mode, eggParams({ palette: PALETTE_VALUE[colouring] })).material);
    expect(new Set(materials).size).toBe(COMBINATIONS.length);
  });

  it.each(MODES)('passes the egg colour on to the solid %s material', (mode) => {
    const material = renderedObject(mode, eggParams({ color: '#22a6e6' })).material;
    expect(material.color.getHexString()).toBe('22a6e6');
  });

  // The materials that have a roughness: the standard one of the surface and the iridescent one.
  it.each([
    ['surface', 'solid'], ['surface', 'palette'], ['surface', 'iridescent'], ['wireframe', 'iridescent'],
  ])('passes the roughness on to the %s material with %s colouring', (mode, colouring) => {
    const material = renderedObject(mode, eggParams({ palette: PALETTE_VALUE[colouring], roughness: 0.9 })).material;
    expect(material.roughness).toBe(0.9);
  });

  it('uses a roughness of 0.4 when none is given', () => {
    const material = renderedObject('surface', eggParams({ roughness: undefined })).material;
    expect(material.roughness).toBe(0.4);
  });

  it('keeps a roughness of 0', () => {
    const material = renderedObject('surface', eggParams({ roughness: 0 })).material;
    expect(material.roughness).toBe(0);
  });

  it.each(MESH_MODES)('gives the iridescent %s material the page\'s thickness map', (mode) => {
    const material = renderedObject(mode, eggParams({ palette: 'iridescent' })).material;
    expect(material.iridescenceThicknessMap).toBe(getIridescentTexture());
  });
});

describe('renderEgg colours the vertices', () => {
  it.each(MODES)('leaves the %s geometry without vertex colours for a solid colour', (mode) => {
    const object = renderedObject(mode, eggParams({ palette: 'solid' }));
    expect(object.geometry.hasAttribute('color')).toBe(false);
  });

  it.each(MODES.flatMap((mode) => [[mode, false], [mode, true]]))(
    'applies the palette to the %s geometry (inverted: %s)', (mode, inverted) => {
      const params = eggParams({ palette: 'plasma', inverted });
      const object = renderedObject(mode, params);

      const expected = mode === 'points' ? createEggPoints(params) : createEggSurface(params);
      applyVertexColors(expected, PALETTES.plasma, inverted);
      expect(object.geometry.getAttribute('color').array).toEqual(expected.getAttribute('color').array);
    });

  it.each(MESH_MODES)('leaves the %s geometry without vertex colours for the iridescent material', (mode) => {
    const object = renderedObject(mode, eggParams({ palette: 'iridescent' }));
    expect(object.geometry.hasAttribute('color')).toBe(false);
  });

  it('gives the points a rainbow in place of iridescence', () => {
    const params = eggParams({ palette: 'iridescent' });
    const object = renderedObject('points', params);

    const expected = createEggPoints(params);
    applyRainbowColors(expected);
    expect(object.geometry.getAttribute('color').array).toEqual(expected.getAttribute('color').array);
  });
});

describe('renderEgg in info mode', () => {
  it('shows the overlay, dims the viewport and leaves the scene alone', () => {
    const elements = pageElements();
    renderEgg('info', eggParams(), elements);
    expect(elements.infoOverlay.classList.contains('hidden')).toBe(false);
    expect(elements.viewport.style.opacity).toBe('0.15');
    expect(sceneCalls).toHaveLength(0);
  });

  it('hides the overlay again in a drawing mode', () => {
    const elements = pageElements();
    renderEgg('info', eggParams(), elements);
    renderEgg('surface', eggParams(), elements);
    expect(elements.infoOverlay.classList.contains('hidden')).toBe(true);
    expect(elements.viewport.style.opacity).toBe('1');
  });
});
