/**
 * Keyboard shortcuts: which action a key press stands for.
 * No DOM access here, so that the rules can be tested in Node.
 */

/** The modes in the order of their buttons; the left and right arrow keys step through them while one of the buttons has the focus. */
export const MODE_ORDER = ['surface', 'wireframe', 'points', 'info'];

/**
 * Decide what a key press does.
 *
 * @param {{key: string, ctrlKey?: boolean, metaKey?: boolean, altKey?: boolean}} keyEvent
 *   The keydown event, or an object with the same properties.
 * @param {object} state
 * @param {string} state.targetTagName - tag name of the element the event was sent to
 * @param {string} [state.targetType] - its type, for an input element
 * @param {string|null} state.focusedMode - the mode of the button the event was sent to, null outside the mode switcher
 * @param {string} state.currentMode - the active mode, one of MODE_ORDER
 * @param {boolean} state.invertAvailable - whether the current palette can be inverted (the Invert button is offered for exactly these palettes)
 * @param {boolean} state.letterKeysOn - whether the visitor has left the single-letter shortcuts on
 * @returns {{type: 'mode', mode: string} | {type: 'scroll-info', direction: 1 | -1} | {type: 'toggle-auto-rotate'} | {type: 'toggle-invert'} | null}
 *   The action, or null when the key press is not a shortcut.
 */
export function shortcutAction(keyEvent, { targetTagName, targetType, focusedMode, currentMode, invertAvailable, letterKeysOn }) {
  // Typing into a slider, the colour picker or the palette list is not a shortcut.
  // A checkbox has no use for letters, and the off switch for the letter keys is one.
  if ((targetTagName === 'INPUT' && targetType !== 'checkbox') || targetTagName === 'SELECT') return null;
  // Leave the browser's and the system's own shortcuts alone (Ctrl+R, Alt+ArrowLeft, …)
  if (keyEvent.ctrlKey || keyEvent.metaKey || keyEvent.altKey) return null;

  const focusedIndex = MODE_ORDER.indexOf(focusedMode);
  // The Info button is not inside the Info page, so the browser would not scroll the page from there
  const scrollsInfo = focusedMode === 'info' && currentMode === 'info';

  switch (keyEvent.key) {
    case 'ArrowRight':
      return focusedIndex === -1 ? null : { type: 'mode', mode: MODE_ORDER[(focusedIndex + 1) % MODE_ORDER.length] };
    case 'ArrowLeft':
      return focusedIndex === -1 ? null : { type: 'mode', mode: MODE_ORDER[(focusedIndex - 1 + MODE_ORDER.length) % MODE_ORDER.length] };
    case 'ArrowDown':
      return scrollsInfo ? { type: 'scroll-info', direction: 1 } : null;
    case 'ArrowUp':
      return scrollsInfo ? { type: 'scroll-info', direction: -1 } : null;
    case 'r':
    case 'R':
      return letterKeysOn ? { type: 'toggle-auto-rotate' } : null;
    case 'i':
    case 'I':
      // Without a palette there is nothing to invert, and the button is hidden
      return letterKeysOn && invertAvailable ? { type: 'toggle-invert' } : null;
    default:
      return null;
  }
}

const LETTER_KEYS_STORAGE_KEY = 'eggplotr-letter-keys';

/**
 * Whether the visitor has left the single-letter shortcuts on; on unless switched off.
 *
 * @param {() => Storage} getStorage - returns the storage; reading `localStorage` can itself throw
 */
export function readLetterKeysOn(getStorage) {
  try {
    return getStorage().getItem(LETTER_KEYS_STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

/** Remember the visitor's choice; without a usable storage it lasts until the page is left. */
export function storeLetterKeysOn(getStorage, letterKeysOn) {
  try {
    getStorage().setItem(LETTER_KEYS_STORAGE_KEY, letterKeysOn ? 'on' : 'off');
  } catch {
    // Storage blocked or full: nothing to do
  }
}
