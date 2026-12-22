/**
 * How far away the camera has to be for the whole egg to fit in the picture.
 * No DOM or renderer access here, so that it can be tested in Node.
 */
import * as THREE from 'three';

/** Where the camera starts, for every egg that fits in the picture from there. */
export const START_POSITION = Object.freeze(new THREE.Vector3(12, 8, 12));

// Room around the egg, as a factor on the distance
const MARGIN = 1.05;

/**
 * The radius of the smallest sphere around the origin that holds the whole geometry.
 * @param {THREE.BufferGeometry} geometry
 * @returns {number}
 */
export function radiusAroundOrigin(geometry) {
  const positions = geometry.getAttribute('position');
  const point = new THREE.Vector3();
  let radius = 0;
  for (let index = 0; index < positions.count; index++) {
    radius = Math.max(radius, point.fromBufferAttribute(positions, index).length());
  }
  return radius;
}

/**
 * How many times further away than at the start the camera has to be. The whole sphere
 * around the egg has to fit, so that the egg can be turned any way.
 *
 * @param {number} eggRadius - of the sphere around the egg
 * @param {number} fieldOfView - vertical, in degrees
 * @param {number} aspect - width of the picture by its height
 * @returns {number} at least 1: smaller eggs are not enlarged, so that they look smaller
 */
export function distanceScale(eggRadius, fieldOfView, aspect) {
  // The page is loaded hidden, and there is no picture yet
  if (!(aspect > 0)) return 1;

  const halfHeight = Math.tan(THREE.MathUtils.degToRad(fieldOfView) / 2);
  const smallerHalfAngle = Math.atan(halfHeight * Math.min(aspect, 1));
  const distance = (MARGIN * eggRadius) / Math.sin(smallerHalfAngle);
  return Math.max(1, distance / START_POSITION.length());
}
