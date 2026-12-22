/**
 * Rendering mode switching: surface, wireframe, points, info.
 * Each mode creates the appropriate Three.js objects from the egg geometry.
 * Supports solid color, viridis-family palette vertex coloring, and iridescent material.
 */
import * as THREE from 'three';
import { createEggSurface, createEggPoints } from './egg-geometry.js';
import { clearObjects, addObject, setEggRadius } from './scene.js';
import { PALETTES, applyVertexColors, isInvertiblePalette } from './palettes.js';
import { getIridescentTexture, applyRainbowColors } from './iridescent.js';
import { eggMaterial } from './materials.js';
import { radiusAroundOrigin } from './view-fit.js';

/**
 * Render the egg in the given mode.
 *
 * @param {'surface'|'wireframe'|'points'|'info'} mode
 * @param {object} params   - { L, w, B, DL4, seq01, seq02, color, palette, inverted }
 * @param {object} elements - { viewport, infoOverlay }
 */
export function renderEgg(mode, params, elements) {
  const { viewport, infoOverlay } = elements;

  // Toggle info overlay visibility
  if (mode === 'info') {
    infoOverlay.classList.remove('hidden');
    viewport.style.opacity = '0.15';
    return;
  }

  infoOverlay.classList.add('hidden');
  viewport.style.opacity = '1';

  clearObjects();

  const paletteValue = params.palette;
  const isIridescent = paletteValue === 'iridescent';
  const palette = PALETTES[paletteValue];
  const usePalette = isInvertiblePalette(paletteValue);
  const colouring = isIridescent ? 'iridescent' : usePalette ? 'palette' : 'solid';

  // The material is kept across calls (see materials.js); only the geometry is rebuilt.
  const materialSettings = {
    color: params.color,
    roughness: params.roughness ?? 0.4,
    getThicknessMap: getIridescentTexture,
  };

  if (mode === 'surface' || mode === 'wireframe') {
    // Both modes draw the lathe geometry; the material decides between faces and lines.
    const geometry = createEggSurface(params);
    if (usePalette) applyVertexColors(geometry, palette, params.inverted);
    setEggRadius(radiusAroundOrigin(geometry));
    addObject(new THREE.Mesh(geometry, eggMaterial(mode, colouring, materialSettings)));
  }

  if (mode === 'points') {
    const geometry = createEggPoints(params);
    // Points cannot show iridescence; a rainbow along the egg stands in for it.
    if (isIridescent) applyRainbowColors(geometry);
    if (usePalette) applyVertexColors(geometry, palette, params.inverted);
    setEggRadius(radiusAroundOrigin(geometry));
    addObject(new THREE.Points(geometry, eggMaterial(mode, colouring, materialSettings)));
  }
}
