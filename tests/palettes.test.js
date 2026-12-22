/**
 * Vitest tests for the colour palettes.
 * Runs in plain Node: three's colour maths needs neither a DOM nor WebGL.
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { PALETTES, applyVertexColors, isInvertiblePalette, samplePalette } from '../js/palettes.js';
import { createEggSurface, createEggPoints } from '../js/egg-geometry.js';

const PALETTE_KEYS = ['viridis', 'magma', 'plasma', 'inferno', 'cividis'];

/** Three vertices along Y: bottom (t = 0), middle (t = 0.5) and top (t = 1). */
function buildColumnGeometry() {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array([0, -1, 0, 0, 0, 0, 0, 1, 0]);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return geometry;
}

/** A palette control point [r, g, b] (0–255) as '#rrggbb'. */
function controlPointHex(controlPoint) {
  return `#${controlPoint.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * The colour a vertex is displayed in, as '#rrggbb'.
 * The stored vertex colour is a working-space (linear) value;
 * getHexString() converts it to sRGB, as the renderer does on output.
 */
function displayedHex(geometry, vertexIndex) {
  const storedColor = new THREE.Color().fromBufferAttribute(geometry.getAttribute('color'), vertexIndex);
  return `#${storedColor.getHexString()}`;
}

describe('isInvertiblePalette', () => {
  it('is true for the five colour scales and false for every other value of the palette control', () => {
    const pageSource = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const paletteList = pageSource.match(/<select id="palette-select">([\s\S]*?)<\/select>/)[1];
    const paletteValues = [...paletteList.matchAll(/<option value="([^"]+)"/g)].map((match) => match[1]);

    expect(paletteValues).toEqual(Object.keys(PALETTES));
    expect(paletteValues.filter(isInvertiblePalette)).toEqual(PALETTE_KEYS);
  });

  it('is false for a value that is no palette', () => {
    expect(isInvertiblePalette('no-such-palette')).toBe(false);
    expect(isInvertiblePalette(undefined)).toBe(false);
  });
});

describe('samplePalette', () => {
  it('returns the end control points at t = 0 and t = 1', () => {
    const first = samplePalette(PALETTES.viridis, 0);
    const last = samplePalette(PALETTES.viridis, 1);
    expect([first.r * 255, first.g * 255, first.b * 255]).toEqual([68, 1, 84]);
    expect([last.r * 255, last.g * 255, last.b * 255]).toEqual([253, 231, 37]);
  });

  it('clamps t outside [0, 1]', () => {
    expect(samplePalette(PALETTES.viridis, -1)).toEqual(samplePalette(PALETTES.viridis, 0));
    expect(samplePalette(PALETTES.viridis, 2)).toEqual(samplePalette(PALETTES.viridis, 1));
  });
});

describe('applyVertexColors', () => {
  it.each(PALETTE_KEYS)('displays the %s palette in the colours it defines', (paletteKey) => {
    const palette = PALETTES[paletteKey];
    const geometry = buildColumnGeometry();
    applyVertexColors(geometry, palette);

    expect(displayedHex(geometry, 0)).toBe(controlPointHex(palette[0]));
    expect(displayedHex(geometry, 1)).toBe(controlPointHex(palette[4]));
    expect(displayedHex(geometry, 2)).toBe(controlPointHex(palette[8]));
  });

  it('displays viridis from #440154 to #fde725', () => {
    const geometry = buildColumnGeometry();
    applyVertexColors(geometry, PALETTES.viridis);
    expect(displayedHex(geometry, 0)).toBe('#440154');
    expect(displayedHex(geometry, 2)).toBe('#fde725');
  });

  it('reverses the direction when inverted', () => {
    const geometry = buildColumnGeometry();
    applyVertexColors(geometry, PALETTES.viridis, true);
    expect(displayedHex(geometry, 0)).toBe('#fde725');
    expect(displayedHex(geometry, 2)).toBe('#440154');
  });
});

/**
 * The colour array computed vertex by vertex: sample the palette at the
 * vertex height and convert that colour from sRGB to linear.
 */
function colorsVertexByVertex(geometry, palette, inverted) {
  const position = geometry.getAttribute('position');
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < position.count; i++) {
    minY = Math.min(minY, position.getY(i));
    maxY = Math.max(maxY, position.getY(i));
  }
  const expected = new Float32Array(position.count * 3);
  const vertexColor = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    let t = (position.getY(i) - minY) / (maxY - minY || 1);
    if (inverted) t = 1 - t;
    const c = samplePalette(palette, t);
    vertexColor.setRGB(c.r, c.g, c.b, THREE.SRGBColorSpace);
    expected.set([vertexColor.r, vertexColor.g, vertexColor.b], i * 3);
  }
  return expected;
}

describe('applyVertexColors on the egg geometries', () => {
  const EGG = { L: 8, w: 7, B: 3.5, DL4: 5 };
  const GEOMETRIES = [
    ['surface at the default resolution', () => createEggSurface({ ...EGG, seq01: 0.05, seq02: 2 })],
    ['surface at X Resolution 0.17 and Smoothness 7', () => createEggSurface({ ...EGG, seq01: 0.17, seq02: 7 })],
    ['point cloud at the default resolution', () => createEggPoints({ ...EGG, seq01: 0.05, seq02: 2 })],
    ['point cloud at X Resolution 0.17 and Smoothness 7', () => createEggPoints({ ...EGG, seq01: 0.17, seq02: 7 })],
    // The shortest egg the sliders allow has, at the default X Resolution, heights
    // 0.05 apart, so a colour cache that merges neighbouring heights gives wrong
    // colours here.
    ['surface of the shortest egg', () => createEggSurface({ L: 1, w: 1, B: 1, DL4: 1, seq01: 0.05, seq02: 2 })],
  ];

  it.each(GEOMETRIES)('gives every vertex of the %s the colour of its own height', (label, buildGeometry) => {
    for (const inverted of [false, true]) {
      const geometry = buildGeometry();
      applyVertexColors(geometry, PALETTES.viridis, inverted);
      expect(geometry.getAttribute('color').array).toEqual(colorsVertexByVertex(geometry, PALETTES.viridis, inverted));
    }
  });

  it('starts afresh on every call', () => {
    const geometry = GEOMETRIES[0][1]();
    applyVertexColors(geometry, PALETTES.viridis);
    applyVertexColors(geometry, PALETTES.plasma, true);
    expect(geometry.getAttribute('color').array).toEqual(colorsVertexByVertex(geometry, PALETTES.plasma, true));
  });
});
