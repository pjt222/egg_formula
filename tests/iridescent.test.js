/**
 * Tests for the animation of the iridescent material: the scroll of its
 * thickness map follows the time step, the thickness range follows the clock.
 * A plain texture stands in for the noise texture, which needs a canvas.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';
import {
  createIridescentMaterial,
  updateIridescentMaterials,
  animateIridescence,
  setIridescencePaused,
} from '../js/iridescent.js';

const SCROLL_PER_SECOND_X = 0.00768;
const SCROLL_PER_SECOND_Y = 0.0048;

let thicknessMap;
let iridescentMaterial;
let eggGroup;

beforeEach(() => {
  thicknessMap = new THREE.Texture();
  iridescentMaterial = createIridescentMaterial(thicknessMap);
  eggGroup = new THREE.Group();
  eggGroup.add(new THREE.Mesh(new THREE.BufferGeometry(), iridescentMaterial));
});

/** Animate for one second in equal steps and return the offset reached. */
function scrollForOneSecond(framesPerSecond) {
  thicknessMap.offset.set(0, 0);
  for (let frame = 1; frame <= framesPerSecond; frame++) {
    updateIridescentMaterials(eggGroup, frame / framesPerSecond, 1 / framesPerSecond);
  }
  return { x: thicknessMap.offset.x, y: thicknessMap.offset.y };
}

describe('the scroll of the thickness map', () => {
  it('advances by the time step', () => {
    updateIridescentMaterials(eggGroup, 0, 0.5);
    expect(thicknessMap.offset.x).toBeCloseTo(SCROLL_PER_SECOND_X * 0.5, 15);
    expect(thicknessMap.offset.y).toBeCloseTo(SCROLL_PER_SECOND_Y * 0.5, 15);
  });

  it('advances by the former fixed step in one frame at 60 frames per second', () => {
    updateIridescentMaterials(eggGroup, 0, 1 / 60);
    expect(thicknessMap.offset.x).toBeCloseTo(0.008 * 0.016, 15);
    expect(thicknessMap.offset.y).toBeCloseTo(0.005 * 0.016, 15);
  });

  it.each([30, 120, 144, 240])('reaches the same offset at %i frames per second as at 60', (framesPerSecond) => {
    const reference = scrollForOneSecond(60);
    const offset = scrollForOneSecond(framesPerSecond);
    expect(offset.x).toBeCloseTo(reference.x, 12);
    expect(offset.y).toBeCloseTo(reference.y, 12);
  });

  it('does not depend on the clock', () => {
    updateIridescentMaterials(eggGroup, 0, 0.1);
    const early = thicknessMap.offset.clone();
    thicknessMap.offset.set(0, 0);
    updateIridescentMaterials(eggGroup, 500, 0.1);
    expect(thicknessMap.offset.x).toBe(early.x);
    expect(thicknessMap.offset.y).toBe(early.y);
  });

  it('stands still for a step of zero', () => {
    updateIridescentMaterials(eggGroup, 3, 0);
    expect(thicknessMap.offset.x).toBe(0);
    expect(thicknessMap.offset.y).toBe(0);
  });
});

describe('the thickness range', () => {
  it('is 200 to 600 when the clock starts', () => {
    updateIridescentMaterials(eggGroup, 0, 1 / 60);
    expect(iridescentMaterial.iridescenceThicknessRange).toEqual([200, 600]);
  });

  it('does not depend on the time step', () => {
    updateIridescentMaterials(eggGroup, 1.7, 1 / 60);
    const atSixty = [...iridescentMaterial.iridescenceThicknessRange];
    updateIridescentMaterials(eggGroup, 1.7, 1 / 144);
    expect(iridescentMaterial.iridescenceThicknessRange).toEqual(atSixty);
  });

  it('swings by half the amplitude at the low end and the whole at the high end', () => {
    const quarterPeriodSeconds = Math.PI / 2 / 0.6;
    updateIridescentMaterials(eggGroup, quarterPeriodSeconds, 0);
    const [thicknessLow, thicknessHigh] = iridescentMaterial.iridescenceThicknessRange;
    expect(thicknessLow).toBeCloseTo(200 + 60, 9);
    expect(thicknessHigh).toBeCloseTo(600 + 120, 9);
  });

  it('keeps the low end within 140 to 260 and the high end within 480 to 720', () => {
    const lowEnds = [];
    const highEnds = [];
    for (let elapsedSeconds = 0; elapsedSeconds < 12; elapsedSeconds += 0.05) {
      updateIridescentMaterials(eggGroup, elapsedSeconds, 0);
      const [thicknessLow, thicknessHigh] = iridescentMaterial.iridescenceThicknessRange;
      lowEnds.push(thicknessLow);
      highEnds.push(thicknessHigh);
    }
    expect(Math.min(...lowEnds)).toBeGreaterThanOrEqual(140);
    expect(Math.max(...lowEnds)).toBeLessThanOrEqual(260);
    expect(Math.min(...highEnds)).toBeGreaterThanOrEqual(480);
    expect(Math.max(...highEnds)).toBeLessThanOrEqual(720);
    // Twelve seconds cover more than one period, so both ends come close to their limits.
    expect(Math.min(...lowEnds)).toBeLessThan(141);
    expect(Math.max(...highEnds)).toBeGreaterThan(719);
  });
});

describe('objects that are not iridescent', () => {
  it('leaves a standard material and its group alone', () => {
    const plainGroup = new THREE.Group();
    const plainMaterial = new THREE.MeshStandardMaterial();
    plainGroup.add(new THREE.Mesh(new THREE.BufferGeometry(), plainMaterial));
    const versionBefore = plainMaterial.version;
    const keysBefore = Object.keys(plainMaterial);

    updateIridescentMaterials(plainGroup, 2, 0.1);
    expect(plainMaterial.version).toBe(versionBefore);
    expect(Object.keys(plainMaterial)).toEqual(keysBefore);
  });

  it('ignores a point cloud, even one that has the iridescent material', () => {
    const pointGroup = new THREE.Group();
    pointGroup.add(new THREE.Points(new THREE.BufferGeometry(), iridescentMaterial));

    updateIridescentMaterials(pointGroup, 2, 0.1);
    expect(thicknessMap.offset.x).toBe(0);
    expect(thicknessMap.offset.y).toBe(0);
  });

  it('does nothing for an empty group', () => {
    expect(() => updateIridescentMaterials(new THREE.Group(), 2, 0.1)).not.toThrow();
  });
});

describe('animateIridescence', () => {
  /** An egg group with one iridescent mesh, and what the animation has set on it. */
  function iridescentEgg() {
    const material = createIridescentMaterial(new THREE.Texture());
    const group = new THREE.Group().add(new THREE.Mesh(new THREE.BufferGeometry(), material));
    const state = () => [...material.iridescenceThicknessRange, ...material.iridescenceThicknessMap.offset.toArray()];
    return { group, state };
  }

  afterEach(() => setIridescencePaused(false));

  it('stands still while paused, however long, and then goes on where it stopped', () => {
    const { group, state } = iridescentEgg();
    animateIridescence(group, 0.5, 0.1);
    const atPause = state();

    setIridescencePaused(true);
    for (let frame = 0; frame < 5; frame++) animateIridescence(group, 1, 0.1);
    expect(state()).toEqual(atPause);

    setIridescencePaused(false);
    animateIridescence(group, 0, 0);
    expect(state()).toEqual(atPause);
    animateIridescence(group, 0.5, 0.1);
    expect(state()).not.toEqual(atPause);
  });

  it('shows a second material at the moment of the pause', () => {
    const first = iridescentEgg();
    animateIridescence(first.group, 0.7, 0.1);
    setIridescencePaused(true);
    const second = iridescentEgg();
    animateIridescence(second.group, 1, 0.1);
    expect(second.state().slice(0, 2)).toEqual(first.state().slice(0, 2));
  });
});
