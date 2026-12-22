/**
 * Hints for parameter combinations that contradict what the parameters mean.
 * No DOM access here, so that the rules can be tested in Node.
 *
 * The authors' accepted manuscript and the bioRxiv version state no range for the
 * universal formula, so the hints name the contradiction and do not call a value
 * invalid.
 */
import { hasNegativeRadius } from './egg-formula.js';

/**
 * Resolution at which the radius is checked. Fixed, so that the hint does not come
 * and go with the X Resolution slider. Fine enough to find every negative radius that
 * the page draws as 0 at any stop of its sliders.
 */
const HINT_RESOLUTION = 0.005;

/**
 * @param {{L: number, w: number, B: number, DL4: number}} params
 * @returns {string[]} One sentence per contradiction, empty for a consistent egg.
 */
export function parameterHints({ L, w, B, DL4 }) {
  const hints = [];
  if (w >= L / 2) {
    hints.push('Axis shift (w) is half the egg length (L) or more: the position of maximum breadth is not inside the egg.');
  }
  if (B > L) {
    hints.push('Maximum breadth (B) is larger than the egg length (L).');
  }
  if (DL4 > B) {
    hints.push('Diameter at L/4 is larger than the maximum breadth (B).');
  }
  if (hasNegativeRadius(L, w, B, DL4, HINT_RESOLUTION)) {
    hints.push('Part of this egg has no width, because the formula gives a negative value there. A diameter at L/4 closer to the maximum breadth (B) helps.');
  }
  return hints;
}
