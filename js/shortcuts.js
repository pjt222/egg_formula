/**
 * Keyboard shortcuts: which action a key press stands for.
 * No DOM access here, so that the rules can be tested in Node.
 */

/** The modes in the order of their buttons; the arrow keys step through them while one of the buttons has the focus. */
export const MODE_ORDER = ['surface', 'wireframe', 'points', 'info'];

/**
 * Decide what a key press does.
 *
 * @param {{key: string, ctrlKey?: boolean, metaKey?: boolean, altKey?: boolean}} keyEvent
 *   The keydown event, or an object with the same properties.
 * @param {object} state
 * @param {string} state.targetTagName - tag name of the element the event was sent to
 * @param {string} state.currentMode - one of MODE_ORDER
 * @param {boolean} state.focusInModeSwitcher - whether the event was sent to one of the mode buttons
 * @param {boolean} state.invertAvailable - whether the current palette can be inverted (the Invert button is offered for exactly these palettes)
 * @returns {{type: 'mode', mode: string} | {type: 'toggle-auto-rotate'} | {type: 'toggle-invert'} | null}
 *   The action, or null when the key press is not a shortcut.
 */
export function shortcutAction(keyEvent, { targetTagName, currentMode, focusInModeSwitcher, invertAvailable }) {
  // Typing into a slider, the colour picker or the palette list is not a shortcut
  if (targetTagName === 'INPUT' || targetTagName === 'SELECT') return null;
  // Leave the browser's and the system's own shortcuts alone (Ctrl+R, Alt+ArrowLeft, …)
  if (keyEvent.ctrlKey || keyEvent.metaKey || keyEvent.altKey) return null;

  const currentIndex = MODE_ORDER.indexOf(currentMode);

  switch (keyEvent.key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return !focusInModeSwitcher ? null : { type: 'mode', mode: MODE_ORDER[(currentIndex + 1) % MODE_ORDER.length] };
    case 'ArrowLeft':
    case 'ArrowUp':
      return !focusInModeSwitcher ? null : { type: 'mode', mode: MODE_ORDER[(currentIndex - 1 + MODE_ORDER.length) % MODE_ORDER.length] };
    case 'r':
    case 'R':
      return { type: 'toggle-auto-rotate' };
    case 'i':
    case 'I':
      // Without a palette there is nothing to invert, and the button is hidden
      return invertAvailable ? { type: 'toggle-invert' } : null;
    default:
      return null;
  }
}
