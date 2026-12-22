/**
 * Where the camera goes when one of the camera buttons is pressed.
 * No DOM or renderer access here, so that it can be tested in Node.
 */
import * as THREE from 'three';

const TURN_RADIANS = Math.PI / 12;
const ZOOM_FACTOR = 1.2;
// Part of the distance to the target
const SHIFT = 0.1;

/**
 * Each move as a change of the camera's position around its target. The directions are
 * those of a drag: "left" turns the side facing the visitor to the left, "move-left"
 * moves the whole egg to the left, so the camera and its target go to the right.
 */
const MOVES = {
  left: { theta: TURN_RADIANS },
  right: { theta: -TURN_RADIANS },
  up: { phi: TURN_RADIANS },
  down: { phi: -TURN_RADIANS },
  'zoom-in': { scale: 1 / ZOOM_FACTOR },
  'zoom-out': { scale: ZOOM_FACTOR },
  'move-left': { right: SHIFT },
  'move-right': { right: -SHIFT },
  'move-up': { up: -SHIFT },
  'move-down': { up: SHIFT },
};

/**
 * Move the camera one step around, towards or away from the target, or shift both.
 *
 * @param {THREE.Vector3} position - of the camera; changed in place
 * @param {THREE.Vector3} target - the point the camera looks at; changed in place by the "move-" moves
 * @param {keyof typeof MOVES} move
 * @param {{minDistance: number, maxDistance: number}} limits - of the distance to the target
 */
export function moveCamera(position, target, move, { minDistance, maxDistance }) {
  const { theta = 0, phi = 0, scale = 1, right = 0, up = 0 } = MOVES[move];
  const offset = position.clone().sub(target);
  const spherical = new THREE.Spherical().setFromVector3(offset);

  // Shift along the axes of the screen, further when the egg is far away
  const screenRight = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), offset).normalize();
  const screenUp = new THREE.Vector3().crossVectors(offset, screenRight).normalize();
  target.addScaledVector(screenRight, right * offset.length()).addScaledVector(screenUp, up * offset.length());

  spherical.theta += theta;
  spherical.phi += phi;
  spherical.makeSafe(); // not over the poles, where up and down would swap
  spherical.radius = THREE.MathUtils.clamp(spherical.radius * scale, minDistance, maxDistance);
  position.setFromSpherical(spherical).add(target);
}
