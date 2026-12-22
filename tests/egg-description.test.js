import { describe, it, expect } from 'vitest';
import { eggDescription } from '../js/egg-description.js';
import { DEFAULTS } from '../js/egg-formula.js';

describe('eggDescription', () => {
  it('names the way of drawing and the four parameters', () => {
    expect(eggDescription('surface', DEFAULTS)).toBe(
      '3D view of an egg, drawn as a surface. Egg length 8, axis shift 1, maximum breadth 6, diameter at L/4 4.5.',
    );
  });

  it.each([['surface', 'a surface'], ['wireframe', 'a wireframe'], ['points', 'a point cloud']])(
    'describes %s as %s',
    (mode, drawnAs) => {
      expect(eggDescription(mode, DEFAULTS)).toContain(`drawn as ${drawnAs}.`);
    },
  );

  it('puts each parameter in its own place', () => {
    expect(eggDescription('points', { L: 11, w: 2, B: 7, DL4: 3 })).toContain(
      'Egg length 11, axis shift 2, maximum breadth 7, diameter at L/4 3.',
    );
  });
});
