/**
 * Tests for the hints shown when parameters contradict each other.
 */
import { describe, it, expect } from 'vitest';
import { parameterHints } from '../js/parameter-hints.js';
import { DEFAULTS, eggProfile, hasNegativeRadius } from '../js/egg-formula.js';

const AXIS_SHIFT = expect.stringMatching(/^Axis shift/);
const BREADTH = expect.stringMatching(/^Maximum breadth/);
const QUARTER_DIAMETER = expect.stringMatching(/^Diameter at L\/4/);
const NEGATIVE_RADIUS = expect.stringMatching(/^Part of this egg has no width/);

const hintsFor = (changes) => parameterHints({ ...DEFAULTS, ...changes });

describe('parameterHints', () => {
  it('gives no hint for the default egg', () => {
    expect(hintsFor({})).toEqual([]);
  });

  it.each([
    ['w is just below L/2', { w: 3.5 }, []],
    ['w is L/2', { w: 4 }, [AXIS_SHIFT]],
    ['w is above L/2', { w: 4.5 }, [AXIS_SHIFT]],
    ['B equals L', { B: 8 }, []],
    ['B is above L', { B: 8.5 }, [BREADTH]],
    ['DL4 equals B', { DL4: 6 }, []],
    ['DL4 is above B', { DL4: 6.5 }, [QUARTER_DIAMETER]],
    ['w and DL4 are both too large', { w: 7, B: 3.5, DL4: 5 }, [AXIS_SHIFT, QUARTER_DIAMETER]],
    ['the radius is negative', { L: 2.5, w: 1, B: 1, DL4: 9 }, [QUARTER_DIAMETER, NEGATIVE_RADIUS]],
  ])('when %s', (_, changes, expected) => {
    expect(hintsFor(changes)).toEqual(expected);
  });

  it('reports the negative radius whatever the X Resolution is', () => {
    const egg = { L: 2.5, w: 1, B: 1, DL4: 9 };
    expect(hasNegativeRadius(egg.L, egg.w, egg.B, egg.DL4, 0.2)).toBe(false);
    expect(hintsFor({ ...egg, seq01: 0.2 })).toEqual([QUARTER_DIAMETER, NEGATIVE_RADIUS]);
  });
});

describe('the advice in the negative radius hint', () => {
  it('holds: with DL4 equal to B no radius is negative', () => {
    for (let L = 1; L <= 20; L += 1.5) {
      for (let w = 1; w <= 20; w += 1.5) {
        for (let B = 1; B <= 10; B += 1.5) {
          expect(hasNegativeRadius(L, w, B, B, 0.01)).toBe(false);
        }
      }
    }
  });
});

describe('hasNegativeRadius', () => {
  it('is true where eggProfile() draws an interior point with radius 0', () => {
    const interiorRadii = eggProfile(2.5, 1, 1, 9, 0.05).slice(1, -1).map((point) => point.y);
    expect(interiorRadii).toContain(0);
    expect(hasNegativeRadius(2.5, 1, 1, 9, 0.05)).toBe(true);
  });

  it('is false on the line L = 2w, where the radius at the blunt end is NaN', () => {
    expect(hasNegativeRadius(8, 4, 6, 4.5, 0.05)).toBe(false);
  });

  it('is false when no sampled point is negative, though one between them is', () => {
    const [L, w, B, DL4] = [2.5, 1, 1, 9];
    expect(hasNegativeRadius(L, w, B, DL4, 0.01)).toBe(true);
    expect(hasNegativeRadius(L, w, B, DL4, 1)).toBe(false);
  });
});
