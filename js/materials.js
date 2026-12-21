/**
 * Materials for the egg, one per rendering mode and colouring.
 *
 * Each material is created on first use and then kept for the lifetime of the
 * page. The renderer destroys a shader program when the last material that
 * uses it is disposed. Building a new material for every parameter change and
 * disposing the old one before the new one was first drawn therefore made the
 * renderer compile and link the same program again each time. Keeping the
 * material keeps the program; colour and roughness are plain uniforms and are
 * updated in place. A material returned from here must never be disposed.
 */
import * as THREE from 'three';
import { createIridescentMaterial } from './iridescent.js';

const POINT_SIZE = 0.08;

/** @type {Map<string, THREE.Material>} */
const materialCache = new Map();

/**
 * Build the material for one mode and colouring.
 *
 * @param {'surface'|'wireframe'|'points'} mode
 * @param {'solid'|'palette'|'iridescent'} colouring
 * @param {() => THREE.Texture} getThicknessMap - supplies the iridescence thickness map
 * @returns {THREE.Material}
 */
function createEggMaterial(mode, colouring, getThicknessMap) {
  const usesVertexColors = colouring !== 'solid';

  if (mode === 'points') {
    // Points cannot show iridescence; that colouring uses rainbow vertex colours instead.
    return new THREE.PointsMaterial({
      color: 0xffffff,
      vertexColors: usesVertexColors,
      size: POINT_SIZE,
      transparent: !usesVertexColors,
      opacity: usesVertexColors ? 1.0 : 0.7,
      sizeAttenuation: true,
    });
  }

  if (colouring === 'iridescent') {
    return createIridescentMaterial(getThicknessMap(), { wireframe: mode === 'wireframe' });
  }

  if (mode === 'wireframe') {
    return new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: usesVertexColors,
      wireframe: true,
      transparent: !usesVertexColors,
      opacity: usesVertexColors ? 1.0 : 0.6,
    });
  }

  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: usesVertexColors,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
}

/**
 * Return the kept material for a mode and colouring, with colour and
 * roughness set to the current values.
 *
 * @param {'surface'|'wireframe'|'points'} mode
 * @param {'solid'|'palette'|'iridescent'} colouring
 * @param {object} settings
 * @param {THREE.ColorRepresentation} settings.color - egg colour, used by the solid colouring
 * @param {number} settings.roughness - used by the lit materials (surface, and iridescent wireframe)
 * @param {() => THREE.Texture} settings.getThicknessMap - supplies the iridescence thickness map
 * @returns {THREE.Material}
 */
export function eggMaterial(mode, colouring, settings) {
  const cacheKey = `${mode}:${colouring}`;
  let material = materialCache.get(cacheKey);
  if (!material) {
    material = createEggMaterial(mode, colouring, settings.getThicknessMap);
    materialCache.set(cacheKey, material);
  }

  if (colouring === 'solid') material.color.set(settings.color);
  if ('roughness' in material) material.roughness = settings.roughness;

  return material;
}
