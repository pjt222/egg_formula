import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { moveCamera } from '../js/camera-moves.js';

const LIMITS = { minDistance: 2, maxDistance: 100 };
const START = new THREE.Vector3(12, 8, 12);
const ORIGIN = new THREE.Vector3();

function after(moves, { start = START, target = ORIGIN } = {}) {
  const position = start.clone();
  const currentTarget = target.clone();
  for (const move of moves) moveCamera(position, currentTarget, move, LIMITS);
  return position;
}

/** The camera and its target after the moves. */
function viewAfter(moves) {
  const view = { position: START.clone(), target: ORIGIN.clone() };
  for (const move of moves) moveCamera(view.position, view.target, move, LIMITS);
  return view;
}

/** Where a point is seen from a camera at the given position, x to the right and y up. */
function seenFrom(position, point, target = ORIGIN) {
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000);
  camera.position.copy(position);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  return point.clone().project(camera);
}

describe('moveCamera', () => {
  const nearSide = START.clone().setLength(3);
  it.each([
    ['left', 'x', -1],
    ['right', 'x', 1],
    ['up', 'y', 1],
    ['down', 'y', -1],
  ])('%s moves the near side of the egg that way on the screen', (move, axis, sign) => {
    const shift = seenFrom(after([move]), nearSide)[axis] - seenFrom(START, nearSide)[axis];
    expect(Math.sign(shift)).toBe(sign);
    expect(Math.abs(shift)).toBeGreaterThan(0.01);
  });

  it.each([['left', 'right'], ['up', 'down'], ['zoom-in', 'zoom-out']])('%s and %s cancel each other', (move, opposite) => {
    expect(after([move, opposite]).distanceTo(START)).toBeCloseTo(0, 9);
  });

  it.each(['left', 'right', 'up', 'down'])('%s keeps the distance', (move) => {
    expect(after([move]).length()).toBeCloseTo(START.length(), 9);
  });

  it('comes round after 24 turns', () => {
    expect(after(Array(24).fill('left')).distanceTo(START)).toBeCloseTo(0, 9);
  });

  it.each([['zoom-in', 2], ['zoom-out', 100]])('%s stops at the limit', (move, limit) => {
    expect(after(Array(50).fill(move)).length()).toBeCloseTo(limit, 9);
  });

  it.each([['up', -1], ['down', 1]])('%s stops short of the pole', (move, side) => {
    const position = after(Array(20).fill(move));
    expect(Math.sign(position.y)).toBe(side);
    expect(Math.hypot(position.x, position.z)).toBeGreaterThan(0);
    expect(after([...Array(20).fill(move), move]).distanceTo(position)).toBeCloseTo(0, 6);
  });

  it.each([
    ['move-left', 'x', 'y', -1],
    ['move-right', 'x', 'y', 1],
    ['move-up', 'y', 'x', 1],
    ['move-down', 'y', 'x', -1],
  ])('%s moves the whole egg that way on the screen, and only that way', (move, axis, otherAxis, sign) => {
    const { position, target } = viewAfter([move]);
    const centre = seenFrom(position, ORIGIN, target);
    expect(Math.sign(centre[axis])).toBe(sign);
    expect(Math.abs(centre[axis])).toBeGreaterThan(0.1);
    expect(centre[otherAxis]).toBeCloseTo(0, 9);
    // Shifted, not turned: seen from the target, the camera is where it was
    expect(position.sub(target).distanceTo(START)).toBeCloseTo(0, 9);
  });

  it.each([['move-left', 'move-right'], ['move-up', 'move-down']])('%s and %s cancel each other', (move, opposite) => {
    const { position, target } = viewAfter([move, opposite]);
    expect(position.distanceTo(START)).toBeCloseTo(0, 9);
    expect(target.length()).toBeCloseTo(0, 9);
  });

  it('moves around the target, not the origin', () => {
    const target = new THREE.Vector3(3, -1, 2);
    const start = START.clone().add(target);
    expect(after(['left'], { start, target }).sub(target).distanceTo(after(['left']))).toBeCloseTo(0, 9);
  });
});
