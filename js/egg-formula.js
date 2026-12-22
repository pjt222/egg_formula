/**
 * Mathematical core — port of the Narushin et al. (2021) universal egg shape formula.
 * Source: archive/shiny/eggplotr/R/egg_coords.R
 *
 * @see https://doi.org/10.1111/nyas.14680
 */

/**
 * Term1: egg half-breadth as a function of x.
 *   (B/2) * sqrt((L² - 4x²) / (L² + 8wx + 4w²))
 */
function term1(x, L, w, B) {
  const numerator = L * L - 4 * x * x;
  const denominator = L * L + 8 * w * x + 4 * w * w;
  return (B / 2) * Math.sqrt(Math.max(0, numerator / denominator));
}

/**
 * Term21: asymmetry constant (independent of x, compute once per parameter set).
 *   [sqrt(5.5L² + 11Lw + 4w²) * (sqrt(3)*B*L - 2*DL4*sqrt(L² + 2wL + 4w²))]
 *   / [sqrt(3)*B*L * (sqrt(5.5L² + 11Lw + 4w²) - 2*sqrt(L² + 2wL + 4w²))]
 */
function term21(L, w, B, DL4) {
  const a = Math.sqrt(5.5 * L * L + 11 * L * w + 4 * w * w);
  const b = Math.sqrt(L * L + 2 * w * L + 4 * w * w);
  const numerator = a * (Math.sqrt(3) * B * L - 2 * DL4 * b);
  const denominator = Math.sqrt(3) * B * L * (a - 2 * b);
  if (Math.abs(denominator) < 1e-15) return 0;
  return numerator / denominator;
}

/**
 * Term22: asymmetry function of x.
 *   1 - sqrt( [L*(L² + 8wx + 4w²)] / [2(L-2w)x² + (L²+8Lw-4w²)x + 2Lw²+L²w+L³] )
 */
function term22(x, L, w) {
  const numerator = L * (L * L + 8 * w * x + 4 * w * w);
  const denominator =
    2 * (L - 2 * w) * x * x +
    (L * L + 8 * L * w - 4 * w * w) * x +
    2 * L * w * w +
    L * L * w +
    L * L * L;
  if (Math.abs(denominator) < 1e-15) return 0;
  const ratio = numerator / denominator;
  return 1 - Math.sqrt(Math.max(0, ratio));
}

/**
 * Term21 * Term22(x), written so that it stays finite on the line L = 2w
 * for every x above -L/2. At x = -L/2 on that line the expression is 0/0
 * and returns NaN, like term1(); eggProfile() reports a radius of 0 there.
 *
 * Evaluated separately, Term21 divides by (a - 2b), which is zero when
 * L = 2w, while Term22 is zero for every x on that line. Both carry the
 * factor (L - 2w):
 *
 *   a² - 4b² = 1.5 (L - 2w)(L + 4w)
 *   D - N    = (L - 2w)(2x + L)(x + w)     with Term22 = 1 - sqrt(N / D)
 *
 * so it cancels in the product:
 *
 *   Term21 * Term22 = [a (√3·B·L - 2·DL4·b) / (√3·B·L)]
 *                     * (2x + L)(x + w)(a + 2b)
 *                     / [1.5 (L + 4w) · D · (1 + sqrt(N / D))]
 *
 * On the line this equals (2/3)(B - 2·DL4)(x + w) / (B·w).
 */
function asymmetryTerm(x, L, w, B, DL4) {
  const a = Math.sqrt(5.5 * L * L + 11 * L * w + 4 * w * w);
  const b = Math.sqrt(L * L + 2 * w * L + 4 * w * w);
  const quarterDiameterFactor =
    (a * (Math.sqrt(3) * B * L - 2 * DL4 * b)) / (Math.sqrt(3) * B * L);

  const numerator = L * (L * L + 8 * w * x + 4 * w * w);
  const denominator =
    2 * (L - 2 * w) * x * x +
    (L * L + 8 * L * w - 4 * w * w) * x +
    2 * L * w * w +
    L * L * w +
    L * L * L;
  const rootOfRatio = Math.sqrt(Math.max(0, numerator / denominator));

  return (
    (quarterDiameterFactor * (2 * x + L) * (x + w) * (a + 2 * b)) /
    (1.5 * (L + 4 * w) * denominator * (1 + rootOfRatio))
  );
}

/** The radius the formula gives at x; negative or NaN where the drawn radius is 0. */
function formulaRadius(x, L, w, B, DL4) {
  return term1(x, L, w, B) * (1 - asymmetryTerm(x, L, w, B, DL4));
}

/**
 * Compute the 2D egg cross-section profile.
 *
 * @param {number} L        - Egg length
 * @param {number} w        - Shift of the vertical axis: distance between the position of maximum breadth and half-length
 * @param {number} B        - Maximum breadth
 * @param {number} DL4      - Diameter at one quarter of the egg length from the pointed end (the paper's D with subscript L/4)
 * @param {number} resolution - Approximate step size as fraction of L (default 0.05).
 *   The profile uses round(1 / resolution) equal intervals, so that it starts
 *   exactly at x = -L/2 and ends exactly at x = L/2 for every resolution.
 * @returns {{x: number, y: number}[]} Array of profile points (y >= 0)
 * @throws {RangeError} If resolution is not a positive finite number
 */
export function eggProfile(L, w, B, DL4, resolution = 0.05) {
  return profilePositions(L, resolution).map((x) => {
    const y = formulaRadius(x, L, w, B, DL4);
    // Negative and NaN radii (and -0) become 0
    return { x, y: y > 0 ? y : 0 };
  });
}

/**
 * Whether the formula gives a negative radius at a point of the profile, which
 * eggProfile() then draws as 0. Looks at the sampled points only: a negative
 * stretch between two of them is not found, and not drawn either.
 *
 * Takes the same parameters as eggProfile().
 * @returns {boolean}
 */
export function hasNegativeRadius(L, w, B, DL4, resolution = 0.05) {
  return profilePositions(L, resolution).some((x) => formulaRadius(x, L, w, B, DL4) < 0);
}

/** The x positions of the profile points, from -L/2 to L/2. */
function profilePositions(L, resolution) {
  if (!(resolution > 0) || !Number.isFinite(resolution)) {
    throw new RangeError(`resolution must be a positive finite number, got ${resolution}`);
  }

  const intervalCount = Math.max(1, Math.round(1 / resolution));
  return Array.from({ length: intervalCount + 1 }, (_, i) =>
    // Sample by index: repeated addition of a step drifts and can stop short of the tip.
    i === intervalCount ? L / 2 : -L / 2 + (L * i) / intervalCount);
}

/**
 * Number of equal segments one full turn is divided into for a requested
 * angular step. Shared by the point cloud and the lathe surface, so that
 * both divide the turn into the same number of segments.
 *
 * @param {number} angularStep - requested angular step in degrees
 * @returns {number} floor(360 / angularStep)
 */
export function angularSegmentCount(angularStep) {
  return Math.floor(360 / angularStep);
}

/**
 * Generate 3D point cloud by rotating the 2D profile around the x-axis.
 *
 * @param {number} L
 * @param {number} w
 * @param {number} B
 * @param {number} DL4
 * @param {number} resolution  - approximate x-axis step as fraction of L (see eggProfile)
 * @param {number} angularStep - angular step in degrees
 * @returns {Float32Array} Flat array of [x,y,z, x,y,z, ...] positions
 */
export function eggPointCloud(L, w, B, DL4, resolution = 0.05, angularStep = 2) {
  const profile = eggProfile(L, w, B, DL4, resolution);
  const angleSteps = angularSegmentCount(angularStep);
  const positions = new Float32Array(profile.length * angleSteps * 3);
  let index = 0;

  for (let i = 0; i < profile.length; i++) {
    const { x, y: radius } = profile[i];
    for (let j = 0; j < angleSteps; j++) {
      // Equal segments over the full turn: the ring closes without a wider last gap
      const theta = (2 * Math.PI * j) / angleSteps;
      positions[index++] = x;
      positions[index++] = radius * Math.cos(theta);
      positions[index++] = radius * Math.sin(theta);
    }
  }

  return positions.subarray(0, index);
}

/**
 * Default parameter values: an egg drawn as broad as B says. The sliders in
 * index.html start at the same values.
 */
export const DEFAULTS = {
  L: 8,
  w: 1,
  B: 6,
  DL4: 4.5,
  seq01: 0.05,
  seq02: 2,
  color: '#e67e22',
};

// Expose internals for testing
export { term1, term21, term22, asymmetryTerm };
