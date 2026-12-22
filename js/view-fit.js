/**
 * How far away the camera has to be for the whole egg to fit in the picture.
 * No DOM or renderer access here, so that it can be tested in Node.
 */
import * as THREE from 'three';

/** Where the camera starts, unless the egg needs it further away. */
export const START_POSITION = Object.freeze(new THREE.Vector3(12, 8, 12));

// Room around the egg, as a factor on the distance
const MARGIN = 1.05;

/**
 * The distance from which a ring of the egg fits between the left and right edge of the
 * picture, from any height of the camera. From a height at the angle a, with r the radius of
 * the ring, z its place on the axis and t the tangent of half the angle of view, that is
 * |z| sin(a) + r sqrt(1 / t^2 + cos(a)^2); this is the largest value of it.
 */
function distanceForRing(place, radius, halfWidthTangent) {
  const reach = Math.hypot(place, radius);
  if (reach === 0) return 0;
  const steepness = Math.hypot(1 / halfWidthTangent, 1);
  const sineOfWorstAngle = (steepness * Math.abs(place)) / reach;
  return sineOfWorstAngle < 1 ? steepness * reach : Math.abs(place) + radius / halfWidthTangent;
}

/**
 * How many times further away than at the start the camera has to be.
 *
 * The camera goes around the egg without tilting sideways, so the egg stays upright in the
 * picture. Only the tumble of auto-rotate can lay a long egg on its side, and a narrow
 * picture may then cut it. Leaving room for that would make longer eggs look thinner, not
 * longer, on a phone.
 *
 * @param {Array<{x: number, y: number}>} profile - from eggProfile(): places on the axis and the radius there
 * @param {number} fieldOfView - vertical, in degrees
 * @param {number} aspect - width of the picture by its height
 * @returns {number} at least 1: smaller eggs are not enlarged, so that they look smaller
 */
export function distanceScale(profile, fieldOfView, aspect) {
  // The page is loaded hidden, and there is no picture yet
  if (!(aspect > 0)) return 1;

  const halfHeightAngle = THREE.MathUtils.degToRad(fieldOfView) / 2;
  const halfWidthTangent = Math.tan(halfHeightAngle) * aspect;
  let distance = 0;
  for (const { x: place, y: radius } of profile) {
    // From top to bottom there is room for the egg at any angle
    distance = Math.max(
      distance,
      Math.hypot(place, radius) / Math.sin(halfHeightAngle),
      distanceForRing(place, radius, halfWidthTangent),
    );
  }
  return Math.max(1, (MARGIN * distance) / START_POSITION.length());
}
