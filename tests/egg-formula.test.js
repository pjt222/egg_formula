/**
 * Vitest tests for the mathematical core.
 *
 * The block "R reference values" compares it with numbers computed from the
 * archived R function's statements (see scripts/r-reference-values.R). The
 * other blocks check properties of the formula and of the sampling; no number
 * in them comes from R.
 */
import { describe, it, expect } from 'vitest';
import {
  eggProfile,
  eggPointCloud,
  term1,
  term21,
  term22,
  asymmetryTerm,
  angularSegmentCount,
  DEFAULTS,
} from '../js/egg-formula.js';
import { createEggSurface } from '../js/egg-geometry.js';

const TOL = 1e-8;

describe('term1', () => {
  it('returns 0 at endpoints x = ±L/2', () => {
    const { L, w, B } = DEFAULTS;
    expect(term1(L / 2, L, w, B)).toBeCloseTo(0, 10);
    expect(term1(-L / 2, L, w, B)).toBeCloseTo(0, 10);
  });

  it('returns positive values for interior x', () => {
    const { L, w, B } = DEFAULTS;
    const val = term1(0, L, w, B);
    expect(val).toBeGreaterThan(0);
  });

  it('differs between x = -1 and x = 1 for default params', () => {
    const { L, w, B } = DEFAULTS;
    const left = term1(-1, L, w, B);
    const right = term1(1, L, w, B);
    // Not symmetric due to 8wx term in denominator
    expect(left).not.toBeCloseTo(right, 5);
  });
});

describe('term21', () => {
  it('returns a finite scalar for default params', () => {
    const { L, w, B, DL4 } = DEFAULTS;
    const val = term21(L, w, B, DL4);
    expect(isFinite(val)).toBe(true);
  });

  it('is zero when DL4 is the diameter the uncorrected profile has at x = +L/4, and not for twice that diameter', () => {
    // 2 * term1(L/4) already is DL4 then, so the profile needs no correction.
    for (const L of [1, 4.5, 8, 14, 20]) {
      for (const w of [1, 4, 7, 12.5, 20]) {
        if (Math.abs(L - 2 * w) < 0.25) continue;
        for (const B of [1, 3.5, 5, 10]) {
          const uncorrectedQuarterDiameter = 2 * term1(L / 4, L, w, B);
          expect(term21(L, w, B, uncorrectedQuarterDiameter)).toBeCloseTo(0, 12);
          // Not zero for another DL4
          expect(Math.abs(term21(L, w, B, 2 * uncorrectedQuarterDiameter))).toBeGreaterThan(0.1);
        }
      }
    }
  });
});

describe('term22', () => {
  it('returns a value between -1 and 1 for typical inputs', () => {
    const { L, w } = DEFAULTS;
    for (let x = -L / 2; x <= L / 2; x += 0.5) {
      const val = term22(x, L, w);
      expect(val).toBeLessThanOrEqual(1 + TOL);
      expect(val).toBeGreaterThanOrEqual(-1 - TOL);
    }
  });
});

describe('eggProfile', () => {
  it('generates points with default parameters', () => {
    const { L, w, B, DL4, seq01 } = DEFAULTS;
    const profile = eggProfile(L, w, B, DL4, seq01);
    expect(profile.length).toBeGreaterThan(0);
  });

  it('first and last points have y ≈ 0 (egg tips)', () => {
    const { L, w, B, DL4, seq01 } = DEFAULTS;
    const profile = eggProfile(L, w, B, DL4, seq01);
    expect(profile[0].y).toBeCloseTo(0, 3);
    expect(profile[profile.length - 1].y).toBeCloseTo(0, 3);
  });

  it('x values span from -L/2 to L/2', () => {
    const { L, w, B, DL4, seq01 } = DEFAULTS;
    const profile = eggProfile(L, w, B, DL4, seq01);
    expect(profile[0].x).toBeCloseTo(-L / 2, 5);
    expect(profile[profile.length - 1].x).toBeCloseTo(L / 2, 5);
  });

  it('all y values are non-negative', () => {
    const { L, w, B, DL4, seq01 } = DEFAULTS;
    const profile = eggProfile(L, w, B, DL4, seq01);
    profile.forEach((p) => {
      expect(p.y).toBeGreaterThanOrEqual(0);
    });
  });

  it('is B/2 high at x = -w for L 8 and w 1, 2, 3, whatever B and DL4 are', () => {
    // Term1(-w) is B/2 and Term22(-w) is 0, so the correction leaves this point alone.
    // Resolution 0.125 puts the samples on x = -4, -3, …, 4 for L = 8.
    const L = 8;
    for (const w of [1, 2, 3]) {
      for (const B of [1, 3.5, 6, 10]) {
        for (const DL4 of [1, 4.5, 10]) {
          const point = eggProfile(L, w, B, DL4, 0.125)[4 - w];
          expect(point.x).toBe(-w);
          expect(point.y).toBeCloseTo(B / 2, 12);
        }
      }
    }
  });

  it('has a maximum half-breadth within 0.0005 of B/2 for L 8, w 1, B 6, DL4 4.5', () => {
    const profile = eggProfile(8, 1, 6, 4.5, 0.01);
    const maxY = Math.max(...profile.map((p) => p.y));
    expect(maxY).toBeCloseTo(6 / 2, 3);
  });

  it('has a maximum half-breadth of 2.711, not B/2 = 1.75, for L 8, w 7, B 3.5, DL4 5', () => {
    const profile = eggProfile(8, 7, 3.5, 5, 0.01);
    const maxY = Math.max(...profile.map((p) => p.y));
    expect(maxY).toBeCloseTo(2.711, 3);
  });

  it('has its widest point more than 0.1 from the middle for default params', () => {
    const { L, w, B, DL4, seq01 } = DEFAULTS;
    const profile = eggProfile(L, w, B, DL4, seq01);
    // Find max y and its x position
    let maxY = 0;
    let maxX = 0;
    profile.forEach((p) => {
      if (p.y > maxY) {
        maxY = p.y;
        maxX = p.x;
      }
    });
    // The widest point should not be at the centre (x=0) for an asymmetric egg
    // With default params, the widest point is shifted from the centre
    expect(Math.abs(maxX)).toBeGreaterThan(0.1);
  });

  it('number of points matches expected count from resolution', () => {
    const L = 8;
    const resolution = 0.1;
    const profile = eggProfile(L, 7, 3.5, 5, resolution);
    const expectedCount = Math.floor(L / (L * resolution)) + 1;
    // Allow ±1 for floating point boundary
    expect(Math.abs(profile.length - expectedCount)).toBeLessThanOrEqual(1);
  });
});

describe('eggPointCloud', () => {
  it('generates a Float32Array of positions', () => {
    const { L, w, B, DL4 } = DEFAULTS;
    const positions = eggPointCloud(L, w, B, DL4, 0.1, 30);
    expect(positions).toBeInstanceOf(Float32Array);
    expect(positions.length % 3).toBe(0);
    expect(positions.length).toBeGreaterThan(0);
  });

  it('point count scales with resolution and angular step', () => {
    const { L, w, B, DL4 } = DEFAULTS;
    const coarse = eggPointCloud(L, w, B, DL4, 0.2, 30);
    const fine = eggPointCloud(L, w, B, DL4, 0.1, 15);
    expect(fine.length).toBeGreaterThan(coarse.length);
  });
});

describe('R reference values', () => {
  // Printed by scripts/r-reference-values.R with R 4.6.1. The script evaluates
  // the formula statements of archive/shiny/eggplotr/R/egg_coords.R unchanged,
  // with seq01 = 0.125, which puts the samples on x = -4, -3, …, 4 for L = 8.
  // Each row: x, Term1(x), Term22(x), y(x).
  const references = [
    {
      label: 'L 8, w 7, B 3.5, DL4 5 (w above L/2)',
      L: 8,
      w: 7,
      B: 3.5,
      DL4: 5,
      term21: 22.787333131013014,
      rows: [
        [-4, 0, 0, 0],
        [-3, 0.96543524764289845, -0.034295625950562014, 1.7199285448240824],
        [-2, 0.99661589554012409, -0.054884806453869617, 2.2430618377909282],
        [-1, 0.94907075295662069, -0.07356526251614337, 2.5400513406008143],
        [0, 0.86824314212445919, -0.092089991923154368, 2.6902386335234474],
        [1, 0.76255317307854142, -0.11102430216444859, 2.6917728644723384],
        [2, 0.62861855709371217, -0.13064163883341817, 2.4999999999999996],
        [3, 0.44760525833564507, -0.15112006297379987, 1.9889891183333654],
        [4, 0, -0.17260393995585743, 0],
      ],
    },
    {
      label: 'L 8, w 1, B 6, DL4 4.5 (w below L/2)',
      L: 8,
      w: 1,
      B: 6,
      DL4: 4.5,
      term21: 0.060294572641701641,
      rows: [
        [-4, 0, 0, 0],
        [-3, 2.3931721056523969, -0.035939540565624428, 2.3983580120580794],
        [-2, 2.8823067684915684, -0.030157507275425655, 2.8875477649249364],
        [-1, 3, 0, 3],
        [0, 2.9104275004359956, 0.041397413461178423, 2.9031629588605234],
        [1, 2.6655699499159158, 0.086126466536624591, 2.651727755805906],
        [2, 2.267786838055363, 0.13008232759831995, 2.2499999999999996],
        [3, 1.6550318531021115, 0.17140651452047706, 1.6379272932986615],
        [4, 0, 0.20943058495790512, 0],
      ],
    },
  ];
  const DECIMALS = 12;

  it.each(references)('term1 equals the R values for $label', ({ L, w, B, rows }) => {
    for (const [x, expectedTerm1] of rows) {
      expect(term1(x, L, w, B)).toBeCloseTo(expectedTerm1, DECIMALS);
    }
  });

  it.each(references)('term21 equals the R value for $label', ({ L, w, B, DL4, term21: expectedTerm21 }) => {
    expect(term21(L, w, B, DL4)).toBeCloseTo(expectedTerm21, DECIMALS);
  });

  it.each(references)('term22 equals the R values for $label', ({ L, w, rows }) => {
    for (const [x, , expectedTerm22] of rows) {
      expect(term22(x, L, w)).toBeCloseTo(expectedTerm22, DECIMALS);
    }
  });

  it.each(references)('the profile equals the R values for $label', ({ L, w, B, DL4, rows }) => {
    const profile = eggProfile(L, w, B, DL4, 0.125);
    expect(profile.length).toBe(rows.length);
    rows.forEach(([x, , , expectedY], index) => {
      expect(profile[index].x).toBe(x);
      expect(profile[index].y).toBeCloseTo(expectedY, DECIMALS);
    });
  });
});

describe('eggProfile end points', () => {
  // Every stop of the "X Resolution" slider: 0.01, 0.02, … 0.20
  const resolutionStops = Array.from({ length: 20 }, (_, index) => (index + 1) / 100);
  const lengths = [1, 7.5, 8, 14.5, 20];

  it.each(resolutionStops)('starts at (-L/2, 0) and ends at (L/2, 0) for resolution %s', (resolution) => {
    for (const length of lengths) {
      const profile = eggProfile(length, 7, 3.5, 5, resolution);
      expect(profile[0]).toEqual({ x: -length / 2, y: 0 });
      expect(profile[profile.length - 1]).toEqual({ x: length / 2, y: 0 });
    }
  });

  it.each(resolutionStops)('samples x at equal intervals for resolution %s', (resolution) => {
    const length = 8;
    const profile = eggProfile(length, 7, 3.5, 5, resolution);
    const expectedInterval = length / (profile.length - 1);
    for (let index = 1; index < profile.length; index++) {
      expect(profile[index].x - profile[index - 1].x).toBeCloseTo(expectedInterval, 10);
    }
    // The interval stays close to the requested fraction of L
    expect(Math.abs(expectedInterval / length - resolution)).toBeLessThan(resolution * 0.1);
  });

  it('rejects a resolution that is not a positive finite number', () => {
    for (const badResolution of [0, -0.05, NaN, Infinity]) {
      expect(() => eggProfile(8, 7, 3.5, 5, badResolution)).toThrow(RangeError);
    }
  });
});

describe('asymmetryTerm', () => {
  it('equals term21 * term22 away from the line L = 2w', () => {
    let comparedCount = 0;
    for (const L of [1, 4.5, 8, 14, 20]) {
      for (const w of [1, 4, 7, 12.5, 20]) {
        if (Math.abs(L - 2 * w) < 0.25) continue;
        for (const B of [1, 3.5, 5, 10]) {
          for (const DL4 of [1, 3.5, 5, 10]) {
            for (const fraction of [-0.45, -0.25, 0, 0.25, 0.45]) {
              const x = fraction * L;
              const expected = term21(L, w, B, DL4) * term22(x, L, w);
              const actual = asymmetryTerm(x, L, w, B, DL4);
              expect(Math.abs(actual - expected)).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(expected)));
              comparedCount++;
            }
          }
        }
      }
    }
    expect(comparedCount).toBeGreaterThan(1500);
  });

  it('equals the closed-form limit on the line L = 2w', () => {
    // With L = 2w: term21 * term22 -> (2/3) * (B - 2*DL4) * (x + w) / (B * w)
    for (const [L, w] of [[2, 1], [8, 4], [14, 7], [20, 10]]) {
      for (const [B, DL4] of [[3.5, 5], [6, 4.9], [1, 9]]) {
        for (const fraction of [-0.45, -0.25, 0, 0.25, 0.45]) {
          const x = fraction * L;
          const limit = ((2 / 3) * (B - 2 * DL4) * (x + w)) / (B * w);
          expect(asymmetryTerm(x, L, w, B, DL4)).toBeCloseTo(limit, 10);
        }
      }
    }
  });
});

describe('eggProfile and DL4', () => {
  // Resolution 0.05 gives 20 intervals, so sample 15 sits at x = +L/4,
  // a quarter of the length from the pointed end.
  const quarterIndex = 15;

  it('has diameter DL4 at a quarter length from the pointed end', () => {
    for (const L of [1, 4.5, 8, 14, 20]) {
      for (const w of [1, 4, 7, 12.5, 20]) {
        for (const B of [1, 3.5, 5, 10]) {
          for (const DL4 of [1, 3.5, 5, 10]) {
            const quarterPoint = eggProfile(L, w, B, DL4, 0.05)[quarterIndex];
            expect(quarterPoint.x).toBeCloseTo(L / 4, 12);
            expect(2 * quarterPoint.y).toBeCloseTo(DL4, 9);
          }
        }
      }
    }
  });

  it('is continuous across the line L = 2w', () => {
    const [L, B, DL4] = [8, 3.5, 5];
    const onTheLine = eggProfile(L, 4, B, DL4, 0.05);
    for (const neighbouringAxisShift of [4 * (1 - 1e-6), 4 * (1 + 1e-6)]) {
      const besideTheLine = eggProfile(L, neighbouringAxisShift, B, DL4, 0.05);
      expect(besideTheLine.length).toBe(onTheLine.length);
      for (let index = 0; index < onTheLine.length; index++) {
        expect(Math.abs(onTheLine[index].y - besideTheLine[index].y)).toBeLessThan(1e-4);
      }
    }
  });
});

describe('eggPointCloud rings', () => {
  const [L, w, B, DL4] = [8, 7, 3.5, 5];
  const resolution = 0.1;
  // Angular steps on the slider that do not divide 360
  const unevenSteps = [7, 11, 13, 14];

  /** Angles in degrees, in [0, 360), of the points of one ring. */
  function ringAngles(positions, ringIndex, segmentCount) {
    const angles = [];
    for (let segment = 0; segment < segmentCount; segment++) {
      const offset = (ringIndex * segmentCount + segment) * 3;
      const degrees = (Math.atan2(positions[offset + 2], positions[offset + 1]) * 180) / Math.PI;
      angles.push((degrees + 360) % 360);
    }
    return angles;
  }

  it.each(unevenSteps)('spaces a ring evenly over the full turn for a step of %s degrees', (angularStep) => {
    const profile = eggProfile(L, w, B, DL4, resolution);
    const positions = eggPointCloud(L, w, B, DL4, resolution, angularStep);
    const segmentCount = positions.length / 3 / profile.length;
    expect(segmentCount).toBe(angularSegmentCount(angularStep));

    const ringIndex = 5; // a ring with non-zero radius
    expect(profile[ringIndex].y).toBeGreaterThan(1);
    const angles = ringAngles(positions, ringIndex, segmentCount);
    const expectedGap = 360 / segmentCount;
    for (let segment = 0; segment < segmentCount; segment++) {
      const next = angles[(segment + 1) % segmentCount];
      const gap = (next - angles[segment] + 360) % 360;
      expect(Math.abs(gap - expectedGap)).toBeLessThan(1e-3);
    }
  });

  it('places every point on its profile ring', () => {
    const angularStep = 13;
    const profile = eggProfile(L, w, B, DL4, resolution);
    const positions = eggPointCloud(L, w, B, DL4, resolution, angularStep);
    const segmentCount = angularSegmentCount(angularStep);
    expect(positions.length).toBe(profile.length * segmentCount * 3);
    for (let ringIndex = 0; ringIndex < profile.length; ringIndex++) {
      for (let segment = 0; segment < segmentCount; segment++) {
        const offset = (ringIndex * segmentCount + segment) * 3;
        expect(positions[offset]).toBeCloseTo(profile[ringIndex].x, 5);
        expect(Math.hypot(positions[offset + 1], positions[offset + 2])).toBeCloseTo(profile[ringIndex].y, 5);
      }
    }
  });

  it('uses the same number of segments as the lathe surface', () => {
    const profileLength = eggProfile(L, w, B, DL4, resolution).length;
    for (let angularStep = 1; angularStep <= 15; angularStep++) {
      const surface = createEggSurface({ L, w, B, DL4, seq01: resolution, seq02: angularStep });
      const positions = eggPointCloud(L, w, B, DL4, resolution, angularStep);
      const cloudSegments = positions.length / 3 / profileLength;
      expect(surface.parameters.segments).toBe(angularSegmentCount(angularStep));
      expect(cloudSegments).toBe(surface.parameters.segments);
    }
  });
});
