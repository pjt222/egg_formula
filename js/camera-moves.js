/**
 * Where the camera goes when one of the camera buttons is pressed.
 * No DOM or renderer access here, so that it can be tested in Node.
 */
import * as THREE from 'three';

const TURN_RADIANS = Math.PI / 12;
const ZOOM_FACTOR = 1.2;

/**
 * Each move as a change of the camera's position around the egg. The directions are
 * those of a drag: "left" turns the side facing the visitor to the left.
 */
const MOVES = {
  left: { theta: TURN_RADIANS },
  right: { theta: -TURN_RADIANS },
  up: { phi: TURN_RADIANS },
  down: { phi: -TURN_RADIANS },
  'zoom-in': { scale: 1 / ZOOM_FACTOR },
  'zoom-out': { scale: ZOOM_FACTOR },
};

/**
 * Move the camera one step around, towards or away from the target.
 *
 * @param {THREE.Vector3} position - of the camera; changed in place
 * @param {THREE.Vector3} target - the point the camera looks at
 * @param {keyof typeof MOVES} move
 * @param {{minDistance: number, maxDistance: number}} limits - of the distance to the target
 */
export function moveCamera(position, target, move, { minDistance, maxDistance }) {
  const { theta = 0, phi = 0, scale = 1 } = MOVES[move];
  const spherical = new THREE.Spherical().setFromVector3(position.clone().sub(target));
  spherical.theta += theta;
  spherical.phi += phi;
  spherical.makeSafe(); // not over the poles, where up and down would swap
  spherical.radius = THREE.MathUtils.clamp(spherical.radius * scale, minDistance, maxDistance);
  position.setFromSpherical(spherical).add(target);
}
