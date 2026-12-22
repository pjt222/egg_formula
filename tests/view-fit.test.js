/** Tests for the camera distance at which the whole egg fits in the picture. */
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { START_POSITION, distanceScale, radiusAroundOrigin } from '../js/view-fit.js';
import { createEggSurface, createEggPoints } from '../js/egg-geometry.js';
import { DEFAULTS } from '../js/egg-formula.js';

const FIELD_OF_VIEW = 50;
const LONG_EGG = { ...DEFAULTS, L: 20 };

/** The largest distance of the egg from the middle of the picture; more than 1 is outside. */
function reachInPicture(geometry, aspect, scale) {
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, aspect, 0.1, 1000);
  let reach = 0;
  // From the start, from the side and from below, turned any way round
  for (const direction of [START_POSITION, new THREE.Vector3(1, 0, 0), new THREE.Vector3(1, -3, 1)]) {
    for (const roll of [0, 1, Math.PI / 2]) {
      camera.position.copy(direction).setLength(START_POSITION.length() * scale);
      camera.lookAt(0, 0, 0);
      camera.rotateZ(roll);
      camera.updateMatrixWorld();
      const point = new THREE.Vector3();
      const positions = geometry.getAttribute('position');
      for (let index = 0; index < positions.count; index++) {
        point.fromBufferAttribute(positions, index).project(camera);
        reach = Math.max(reach, Math.abs(point.x), Math.abs(point.y));
      }
    }
  }
  return reach;
}

describe('radiusAroundOrigin', () => {
  it.each([['surface', createEggSurface], ['points', createEggPoints]])('is half the length of a slim egg as %s', (mode, createEgg) => {
    expect(radiusAroundOrigin(createEgg(LONG_EGG))).toBeCloseTo(10, 5);
  });

  it('is more than half the length when the egg is broader than long', () => {
    expect(radiusAroundOrigin(createEggSurface({ ...DEFAULTS, L: 2, B: 10 }))).toBeGreaterThan(4);
  });
});

describe('distanceScale', () => {
  it.each([0, NaN])('leaves the camera alone while there is no picture (aspect %f)', (aspect) => {
    expect(distanceScale(10, FIELD_OF_VIEW, aspect)).toBe(1);
  });

  it.each([0.6, 1, 2])('leaves the default egg where it is at an aspect of %f', (aspect) => {
    expect(distanceScale(radiusAroundOrigin(createEggSurface(DEFAULTS)), FIELD_OF_VIEW, aspect)).toBe(1);
  });

  it.each([0.3, 0.6, 1, 2])('brings the longest egg into the picture at an aspect of %f', (aspect) => {
    const geometry = createEggSurface(LONG_EGG);
    const scale = distanceScale(radiusAroundOrigin(geometry), FIELD_OF_VIEW, aspect);
    expect(reachInPicture(geometry, aspect, 1)).toBeGreaterThan(1);
    expect(reachInPicture(geometry, aspect, scale)).toBeLessThan(1);
    // and not needlessly far away
    expect(reachInPicture(geometry, aspect, scale)).toBeGreaterThan(0.8);
  });
});
