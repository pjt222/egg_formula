/**
 * Vitest tests for the colour palettes.
 * Runs in plain Node: three's colour maths needs neither a DOM nor WebGL.
 */
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { PALETTES, applyVertexColors, samplePalette } from '../js/palettes.js';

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
