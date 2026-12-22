/** Tests for the camera distance at which the whole egg fits in the picture. */
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { START_POSITION, distanceScale } from '../js/view-fit.js';
import { createEggSurface } from '../js/egg-geometry.js';
import { DEFAULTS, eggProfile } from '../js/egg-formula.js';

const FIELD_OF_VIEW = 50;
// A phone with a tall and one with a common screen, a square and a desktop window
const ASPECTS = [0.4, 0.5, 1, 1.6];

const scaleFor = ({ L, w, B, DL4 }, aspect) => distanceScale(eggProfile(L, w, B, DL4), FIELD_OF_VIEW, aspect);

/** How far the egg reaches from the middle of the picture, in halves of its width and height; more than 1 is outside. */
function reachInPicture(geometry, aspect, direction, scale) {
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, aspect, 0.1, 1000);
  camera.position.copy(direction).setLength(START_POSITION.length() * scale);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const point = new THREE.Vector3();
  const positions = geometry.getAttribute('position');
  const reach = { x: 0, y: 0 };
  for (let index = 0; index < positions.count; index++) {
    point.fromBufferAttribute(positions, index).project(camera);
    reach.x = Math.max(reach.x, Math.abs(point.x));
    reach.y = Math.max(reach.y, Math.abs(point.y));
  }
  return reach;
}

describe('distanceScale', () => {
  it.each([0, NaN])('leaves the camera alone while there is no picture (aspect %f)', (aspect) => {
    expect(distanceScale([{ x: 10, y: 5 }], FIELD_OF_VIEW, aspect)).toBe(1);
  });

  it.each(ASPECTS)('leaves the default egg where it is at an aspect of %f', (aspect) => {
    expect(scaleFor(DEFAULTS, aspect)).toBe(1);
  });

  it.each(ASPECTS)('draws a longer egg longer, up to most of the height, at an aspect of %f', (aspect) => {
    const heights = [8, 10, 12, 14, 20].map((L) => {
      const params = { ...DEFAULTS, L };
      return reachInPicture(createEggSurface(params), aspect, START_POSITION, scaleFor(params, aspect)).y;
    });
    expect(heights.slice(0, 4)).toEqual(heights.slice(0, 4).toSorted((a, b) => a - b));
    expect(heights[3]).toBeGreaterThan(1.5 * heights[0]);
    expect(heights[4]).toBeGreaterThan(0.75);
  });

  const largeEggs = [['long', { L: 20 }], ['broad', { B: 10 }], ['long and broad', { L: 20, B: 10 }], ['flat', { L: 2, B: 10 }], ['pointed', { L: 16, w: 8, DL4: 1 }]];
  const directions = [['the start', START_POSITION], ['the side', new THREE.Vector3(1, 0, 0)], ['above', new THREE.Vector3(1, 9, 1)], ['below', new THREE.Vector3(1, -3, 1)]];
  const cases = largeEggs.flatMap(([size, params]) => directions.map(([side, direction]) => [size, side, params, direction]));
  it.each(cases)('brings a %s egg into the picture, seen from %s', (size, side, changes, direction) => {
    const params = { ...DEFAULTS, ...changes };
    const geometry = createEggSurface(params);
    for (const aspect of [0.3, ...ASPECTS]) {
      const reach = reachInPicture(geometry, aspect, direction, scaleFor(params, aspect));
      expect(Math.max(reach.x, reach.y)).toBeLessThan(1);
    }
  });
});
