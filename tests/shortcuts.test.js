/**
 * Tests for the keyboard shortcut rules: which key press stands for which
 * action, and which key presses are left alone.
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { shortcutAction, readLetterKeysOn, storeLetterKeysOn, MODE_ORDER } from '../js/shortcuts.js';

/** State of a page where every shortcut applies: focus on a mode button, a palette shown. */
const OPEN_STATE = { targetTagName: 'BUTTON', focusedMode: 'surface', currentMode: 'surface', invertAvailable: true, letterKeysOn: true };

const ARROW_KEYS = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];

const SHORTCUT_KEYS = ['ArrowRight', 'ArrowLeft', 'r', 'R', 'i', 'I'];
const MODIFIERS = ['ctrlKey', 'metaKey', 'altKey'];

describe('the arrow keys', () => {
  const nextMode = { surface: 'wireframe', wireframe: 'points', points: 'info', info: 'surface' };
  const previousMode = { surface: 'info', wireframe: 'surface', points: 'wireframe', info: 'points' };

  it('lists the modes in the order surface, wireframe, points, info', () => {
    expect(MODE_ORDER).toEqual(['surface', 'wireframe', 'points', 'info']);
  });

  it('lists the modes in the order of the buttons in index.html', () => {
    const pageSource = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const buttonModes = [...pageSource.matchAll(/data-mode="([a-z]+)"/g)].map((match) => match[1]);
    expect(MODE_ORDER).toEqual(buttonModes);
  });

  describe.each(MODE_ORDER)('with the focus on the %s button', (focusedMode) => {
    it('ArrowRight goes to the next mode, wrapping around', () => {
      expect(shortcutAction({ key: 'ArrowRight' }, { ...OPEN_STATE, focusedMode })).toEqual({ type: 'mode', mode: nextMode[focusedMode] });
    });

    it('ArrowLeft goes to the previous mode, wrapping around', () => {
      expect(shortcutAction({ key: 'ArrowLeft' }, { ...OPEN_STATE, focusedMode })).toEqual({
        type: 'mode',
        mode: previousMode[focusedMode],
      });
    });

    it.each(['ArrowDown', 'ArrowUp'])('%s is not a shortcut outside the Info page', (key) => {
      expect(shortcutAction({ key }, { ...OPEN_STATE, focusedMode })).toBeNull();
    });
  });
});

describe('the up and down arrow keys on the Info button', () => {
  const onInfoButton = { ...OPEN_STATE, focusedMode: 'info', currentMode: 'info' };

  it('scroll the Info page while it is open', () => {
    expect(shortcutAction({ key: 'ArrowDown' }, onInfoButton)).toEqual({ type: 'scroll-info', direction: 1 });
    expect(shortcutAction({ key: 'ArrowUp' }, onInfoButton)).toEqual({ type: 'scroll-info', direction: -1 });
  });

  it.each(['ArrowDown', 'ArrowUp'])('%s does nothing from another button or outside the switcher', (key) => {
    expect(shortcutAction({ key }, { ...onInfoButton, focusedMode: 'points' })).toBeNull();
    expect(shortcutAction({ key }, { ...onInfoButton, focusedMode: null })).toBeNull();
  });

  it.each(MODIFIERS)('are left alone with %s held', (modifier) => {
    expect(shortcutAction({ key: 'ArrowDown', [modifier]: true }, onInfoButton)).toBeNull();
    expect(shortcutAction({ key: 'ArrowUp', [modifier]: true }, onInfoButton)).toBeNull();
  });
});

describe('with the focus outside the mode switcher', () => {
  describe.each(['BODY', 'BUTTON', 'A'])('on an element %s', (targetTagName) => {
    const outside = { ...OPEN_STATE, targetTagName, focusedMode: null };

    it.each(ARROW_KEYS)('%s is not a shortcut', (key) => {
      expect(shortcutAction({ key }, outside)).toBeNull();
    });

    it('the letter keys still are', () => {
      expect(shortcutAction({ key: 'r' }, outside)).toEqual({ type: 'toggle-auto-rotate' });
      expect(shortcutAction({ key: 'i' }, outside)).toEqual({ type: 'toggle-invert' });
    });
  });
});

describe('the letter keys', () => {
  it.each(['r', 'R'])('%s toggles auto-rotate', (key) => {
    expect(shortcutAction({ key }, OPEN_STATE)).toEqual({ type: 'toggle-auto-rotate' });
  });

  it.each(['i', 'I'])('%s toggles the inversion while the Invert button is shown', (key) => {
    expect(shortcutAction({ key }, OPEN_STATE)).toEqual({ type: 'toggle-invert' });
  });

  it.each(['i', 'I'])('%s does nothing while the Invert button is hidden', (key) => {
    expect(shortcutAction({ key }, { ...OPEN_STATE, invertAvailable: false })).toBeNull();
  });

  it('auto-rotate does not depend on the Invert button', () => {
    expect(shortcutAction({ key: 'r' }, { ...OPEN_STATE, invertAvailable: false })).toEqual({ type: 'toggle-auto-rotate' });
  });

  describe.each(MODE_ORDER)('with the focus on the %s button', (focusedMode) => {
    it('r toggles auto-rotate and i the inversion', () => {
      expect(shortcutAction({ key: 'r' }, { ...OPEN_STATE, focusedMode })).toEqual({ type: 'toggle-auto-rotate' });
      expect(shortcutAction({ key: 'i' }, { ...OPEN_STATE, focusedMode })).toEqual({ type: 'toggle-invert' });
    });
  });
});

describe('the Invert button affects only i', () => {
  it.each(['ArrowRight', 'ArrowLeft', 'r', 'R'])('%s does the same while the Invert button is hidden', (key) => {
    expect(shortcutAction({ key }, { ...OPEN_STATE, invertAvailable: false })).toEqual(shortcutAction({ key }, OPEN_STATE));
  });
});

describe('key presses that are left alone', () => {
  describe.each(MODIFIERS)('with %s held', (modifier) => {
    it.each(SHORTCUT_KEYS)('%s is not a shortcut', (key) => {
      expect(shortcutAction({ key, [modifier]: true }, OPEN_STATE)).toBeNull();
    });
  });

  it.each(SHORTCUT_KEYS)('%s is still a shortcut with only Shift held', (key) => {
    expect(shortcutAction({ key, shiftKey: true }, OPEN_STATE)).not.toBeNull();
  });

  it.each(SHORTCUT_KEYS)('%s gives the same action with only Shift held', (key) => {
    expect(shortcutAction({ key, shiftKey: true }, OPEN_STATE)).toEqual(shortcutAction({ key }, OPEN_STATE));
  });

  describe.each([
    ['ctrlKey', 'shiftKey'],
    ['metaKey', 'shiftKey'],
    ['altKey', 'shiftKey'],
    ['ctrlKey', 'altKey'],
  ])('with %s and %s held', (firstModifier, secondModifier) => {
    it.each(SHORTCUT_KEYS)('%s is not a shortcut', (key) => {
      expect(shortcutAction({ key, [firstModifier]: true, [secondModifier]: true }, OPEN_STATE)).toBeNull();
    });
  });

  describe.each(MODIFIERS)('with %s held and the focus on a button', (modifier) => {
    it.each(SHORTCUT_KEYS)('%s is not a shortcut', (key) => {
      expect(shortcutAction({ key, [modifier]: true }, { ...OPEN_STATE, targetTagName: 'BUTTON' })).toBeNull();
    });
  });

  describe.each(['INPUT', 'SELECT'])('with the focus in an %s element', (targetTagName) => {
    it.each(SHORTCUT_KEYS)('%s is not a shortcut', (key) => {
      expect(shortcutAction({ key }, { ...OPEN_STATE, targetTagName })).toBeNull();
    });
  });

  it.each(['a', 'Enter', ' ', 'Tab', 'Escape', 'Home', '1'])('%j is not a shortcut', (key) => {
    expect(shortcutAction({ key }, OPEN_STATE)).toBeNull();
  });

  it('a key press without a target element is handled like one on the page', () => {
    expect(shortcutAction({ key: 'r' }, { ...OPEN_STATE, targetTagName: undefined })).toEqual({
      type: 'toggle-auto-rotate',
    });
  });
});

describe('with the focus on a checkbox', () => {
  const onCheckbox = { ...OPEN_STATE, targetTagName: 'INPUT', targetType: 'checkbox', focusedMode: null };

  it('the letter keys work', () => {
    expect(shortcutAction({ key: 'r' }, onCheckbox)).toEqual({ type: 'toggle-auto-rotate' });
    expect(shortcutAction({ key: 'i' }, onCheckbox)).toEqual({ type: 'toggle-invert' });
  });

  it.each(['range', 'color'])('they do not on an input of type %s', (targetType) => {
    expect(shortcutAction({ key: 'r' }, { ...onCheckbox, targetType })).toBeNull();
  });
});

describe('with the letter keys switched off', () => {
  const lettersOff = { ...OPEN_STATE, letterKeysOn: false };

  it.each(['r', 'R', 'i', 'I'])('%s is not a shortcut', (key) => {
    expect(shortcutAction({ key }, lettersOff)).toBeNull();
  });

  it.each(ARROW_KEYS)('%s does the same as before', (key) => {
    expect(shortcutAction({ key }, lettersOff)).toEqual(shortcutAction({ key }, OPEN_STATE));
  });
});

describe('the remembered choice for the letter keys', () => {
  /** A storage that keeps values in memory. */
  function memoryStorage() {
    const values = new Map();
    return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  }
  const blockedStorage = () => { throw new Error('storage is blocked'); };

  it('is on when nothing is stored', () => {
    expect(readLetterKeysOn(memoryStorage)).toBe(true);
  });

  it.each([true, false])('%s is read back as stored', (letterKeysOn) => {
    const storage = memoryStorage();
    storeLetterKeysOn(() => storage, !letterKeysOn);
    storeLetterKeysOn(() => storage, letterKeysOn);
    expect(readLetterKeysOn(() => storage)).toBe(letterKeysOn);
  });

  it('is on, and storing it does not throw, when the storage is blocked', () => {
    expect(readLetterKeysOn(blockedStorage)).toBe(true);
    expect(() => storeLetterKeysOn(blockedStorage, false)).not.toThrow();
  });
});
