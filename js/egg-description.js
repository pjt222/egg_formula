/**
 * Text alternative of the 3D view for assistive technology.
 * No DOM access here, so that it can be tested in Node.
 */

const DRAWN_AS = { surface: 'a surface', wireframe: 'a wireframe', points: 'a point cloud' };

/**
 * @param {'surface'|'wireframe'|'points'} mode - how the egg is drawn; Info mode draws none
 * @param {{L: number, w: number, B: number, DL4: number}} params
 * @returns {string}
 */
export function eggDescription(mode, { L, w, B, DL4 }) {
  return `3D view of an egg, drawn as ${DRAWN_AS[mode]}. `
    + `Egg length ${L}, axis shift ${w}, maximum breadth ${B}, diameter at L/4 ${DL4}.`;
}
