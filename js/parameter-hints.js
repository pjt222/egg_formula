/**
 * Hints for parameter combinations that contradict what the parameters mean.
 * No DOM access here, so that the rules can be tested in Node.
 *
 * The paper states no range for the universal formula, so the hints name the
 * contradiction and do not call a value invalid.
 */
import { hasNegativeRadius } from './egg-formula.js';

/**
 * @param {{L: number, w: number, B: number, DL4: number, seq01: number}} params
 * @returns {string[]} One sentence per contradiction, empty for a consistent egg.
 */
export function parameterHints({ L, w, B, DL4, seq01 }) {
  const hints = [];
  if (w >= L / 2) {
    hints.push('Axis shift (w) is half the egg length or more: the position of maximum breadth is not inside the egg.');
  }
  if (B > L) {
    hints.push('Maximum breadth (B) is larger than the egg length.');
  }
  if (DL4 > B) {
    hints.push('Diameter at L/4 is larger than the maximum breadth (B).');
  }
  if (hasNegativeRadius(L, w, B, DL4, seq01)) {
    hints.push('The formula gives a negative radius for part of this egg; it is drawn as 0.');
  }
  return hints;
}
