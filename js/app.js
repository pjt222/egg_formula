/**
 * Application entry point — initializes scene, wires controls, handles mode switching.
 */
import {
  initScene,
  setAutoRotate,
  getAutoRotate,
  stepCamera,
  resetView,
  setKeyLightIntensity,
  setKeyLightPosition,
  setFillLightIntensity,
  setAmbientLightIntensity,
} from './scene.js';
import { renderEgg } from './engines.js';
import { setIridescencePaused } from './iridescent.js';
import { DEFAULTS } from './egg-formula.js';
import { isInvertiblePalette } from './palettes.js';
import { exportJSON } from './export.js';
import { shortcutAction, readLetterKeysOn, storeLetterKeysOn } from './shortcuts.js';
import { parameterHints } from './parameter-hints.js';
import { eggDescription } from './egg-description.js';

// ── State ───────────────────────────────────────────────────────────
let currentMode = 'surface';
let params = { ...DEFAULTS, palette: 'solid', inverted: false, roughness: 0.4 };
let debounceTimer = null;

// ── DOM References ──────────────────────────────────────────────────
const viewport = document.getElementById('viewport');
const infoOverlay = document.getElementById('info-overlay');
const loading = document.getElementById('loading');
const modeButtons = document.querySelectorAll('[data-mode]');
const appStatus = document.getElementById('app-status');
const cameraButtons = document.getElementById('camera-buttons');

/** Draw the egg, or open the Info page, and keep the text alternative in step with what is drawn. */
function render() {
  renderEgg(currentMode, params, { viewport, infoOverlay });
  cameraButtons.hidden = currentMode === 'info';
  // The Info page leaves the last egg in place
  if (currentMode !== 'info') viewport.setAttribute('aria-label', eggDescription(currentMode, params));
}

// ── Initialize Three.js ─────────────────────────────────────────────
initScene(viewport);

// ── Initial Render ──────────────────────────────────────────────────
render();
loading.classList.add('hidden');

// ── Mode Switching ──────────────────────────────────────────────────
modeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const mode = button.dataset.mode;
    if (mode === currentMode) return;

    currentMode = mode;
    modeButtons.forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === mode);
      b.setAttribute('aria-pressed', b.dataset.mode === mode);
    });

    render();
    updatePaletteControls();
    updateIridescencePause();
    appStatus.textContent = `Mode: ${button.textContent}`;
  });
});

// ── Slider Controls ─────────────────────────────────────────────────
const parameterHint = document.getElementById('parameter-hint');

/** Show what contradicts itself in the current parameters. Unchanged text is left alone, so that it is announced once. */
function updateParameterHint() {
  const hintText = parameterHints(params).join('\n\n');
  if (parameterHint.textContent !== hintText) parameterHint.textContent = hintText;
}

function onParamChange() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    updateParameterHint();
    render();
  }, 100);
}

document.querySelectorAll('.param-slider').forEach((slider) => {
  const key = slider.dataset.param;
  const valueDisplay = document.getElementById(`val-${key}`);

  slider.addEventListener('input', () => {
    params[key] = parseFloat(slider.value);
    if (valueDisplay) valueDisplay.textContent = slider.value;
    onParamChange();
  });
});

// ── Color Picker ────────────────────────────────────────────────────
const colorInput = document.getElementById('egg-color');
const colorGroup = document.getElementById('color-group');
if (colorInput) {
  colorInput.addEventListener('input', () => {
    params.color = colorInput.value;
    onParamChange();
  });
}

// ── Palette Selector ────────────────────────────────────────────────
const paletteSelect = document.getElementById('palette-select');
const invertBtn = document.getElementById('btn-invert-palette');
const pauseBtn = document.getElementById('btn-pause-iridescence');

/** Update visibility of color picker and invert button based on palette. */
function updatePaletteControls() {
  // Points show a still rainbow, and behind the Info page the animation stands still
  pauseBtn.hidden = params.palette !== 'iridescent' || currentMode === 'points' || currentMode === 'info';

  const isSolid = params.palette === 'solid';

  // Hide color picker when using a gradient palette or iridescent
  if (colorGroup) {
    colorGroup.style.display = isSolid ? '' : 'none';
  }
  // Hide invert button for solid and iridescent (no palette to invert)
  if (invertBtn) {
    invertBtn.style.display = isInvertiblePalette(params.palette) ? '' : 'none';
  }
}

if (paletteSelect) {
  paletteSelect.addEventListener('change', () => {
    params.palette = paletteSelect.value;
    // Reset inversion when switching palettes
    params.inverted = false;
    if (invertBtn) {
      invertBtn.classList.remove('active');
      invertBtn.setAttribute('aria-pressed', 'false');
    }
    updatePaletteControls();
    onParamChange();
  });
}

// ── Palette Inversion Toggle ─────────────────────────────────────────
if (invertBtn) {
  invertBtn.addEventListener('click', () => {
    params.inverted = !params.inverted;
    invertBtn.classList.toggle('active', params.inverted);
    invertBtn.setAttribute('aria-pressed', params.inverted);
    onParamChange();
  });
}

// ── Iridescent Animation ─────────────────────────────────────────────
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let pauseChoice = null; // of the visitor, once the button was used

/** Pause as the visitor chose, or else as the system asks for, and always behind the Info page, where the button is hidden. */
function updateIridescencePause() {
  const paused = pauseChoice ?? reducedMotion.matches;
  pauseBtn.classList.toggle('active', paused);
  pauseBtn.setAttribute('aria-pressed', paused);
  setIridescencePaused(paused || currentMode === 'info');
}

pauseBtn.addEventListener('click', () => {
  pauseChoice = !(pauseChoice ?? reducedMotion.matches);
  updateIridescencePause();
});
reducedMotion.addEventListener('change', updateIridescencePause);
updateIridescencePause();

// Initial control visibility
updatePaletteControls();

// ── Auto-Rotate Toggle ──────────────────────────────────────────────
const autoRotateBtn = document.getElementById('btn-auto-rotate');
if (autoRotateBtn) {
  autoRotateBtn.addEventListener('click', () => {
    const next = !getAutoRotate();
    setAutoRotate(next);
    autoRotateBtn.classList.toggle('active', next);
    autoRotateBtn.setAttribute('aria-pressed', next);
  });
}

// ── Camera Buttons ──────────────────────────────────────────────────
const cameraMoveBtn = document.getElementById('btn-camera-move');
const cameraArrows = ['left', 'right', 'up', 'down'].map((direction) => ({
  direction,
  button: cameraButtons.querySelector(`[data-camera="${direction}"]`),
}));

cameraButtons.addEventListener('click', (clickEvent) => {
  const move = clickEvent.target.closest('button')?.dataset.camera;
  if (move === 'reset') resetView();
  else if (move) stepCamera(move);
});

// The four arrows either turn the egg or move it, and say so in their names
cameraMoveBtn.addEventListener('click', () => {
  const arrowsMove = cameraMoveBtn.getAttribute('aria-pressed') !== 'true';
  cameraMoveBtn.setAttribute('aria-pressed', arrowsMove);
  for (const { direction, button } of cameraArrows) {
    button.dataset.camera = arrowsMove ? `move-${direction}` : direction;
    button.title = `${arrowsMove ? 'Move' : 'Turn'} ${direction}`;
    button.setAttribute('aria-label', button.title);
  }
});

// ── Panel Toggle ────────────────────────────────────────────────────
const panelToggle = document.getElementById('panel-toggle');
const panelToggleGlyph = document.getElementById('panel-toggle-glyph');
const controlPanel = document.getElementById('control-panel');

function isMobileView() {
  return window.matchMedia('(max-width: 768px)').matches;
}

/** Collapse the panel. If the focus is inside, move it to the panel button, or it would be lost with the hidden panel. */
function collapsePanel() {
  const focusInPanel = controlPanel.contains(document.activeElement);
  controlPanel.classList.add('collapsed');
  panelToggle.classList.add('collapsed');
  panelToggle.setAttribute('aria-expanded', 'false');
  panelToggleGlyph.innerHTML = '&#9654;';
  if (focusInPanel) panelToggle.focus();
}

/** Sync panel state with CSS expectations (desktop uses .collapsed, mobile defaults hidden). */
function initPanelState() {
  if (isMobileView()) {
    // Mobile: panel starts closed (CSS has transform: translateX(-100%))
    collapsePanel();
  } else {
    controlPanel.classList.remove('collapsed');
    panelToggle.classList.remove('collapsed');
    panelToggle.setAttribute('aria-expanded', 'true');
    panelToggleGlyph.innerHTML = '&#9664;';
  }
}

if (panelToggle && controlPanel) {
  initPanelState();
  window.matchMedia('(max-width: 768px)').addEventListener('change', initPanelState);

  panelToggle.addEventListener('click', () => {
    controlPanel.classList.toggle('collapsed');
    panelToggle.classList.toggle('collapsed');
    const isCollapsed = controlPanel.classList.contains('collapsed');
    panelToggle.setAttribute('aria-expanded', !isCollapsed);
    panelToggleGlyph.innerHTML = isCollapsed ? '&#9654;' : '&#9664;';
  });

  // Close panel on outside tap (mobile only)
  document.addEventListener('click', (e) => {
    if (!isMobileView()) return;
    if (controlPanel.classList.contains('collapsed')) return;
    if (controlPanel.contains(e.target) || panelToggle.contains(e.target)) return;
    collapsePanel();
  });
}

// ── Lighting Controls ────────────────────────────────────────────────
let keyAzimuth = 45;
let keyElevation = 47;

const lightHandlers = {
  'key-intensity': (value) => setKeyLightIntensity(value),
  'key-azimuth': (value) => { keyAzimuth = value; setKeyLightPosition(keyAzimuth, keyElevation); },
  'key-elevation': (value) => { keyElevation = value; setKeyLightPosition(keyAzimuth, keyElevation); },
  'fill-intensity': (value) => setFillLightIntensity(value),
  'ambient-intensity': (value) => setAmbientLightIntensity(value),
};

document.querySelectorAll('.light-slider').forEach((slider) => {
  const key = slider.dataset.light;
  const valueDisplay = document.getElementById(`val-${key}`);
  const handler = lightHandlers[key];

  slider.addEventListener('input', () => {
    const value = parseFloat(slider.value);
    if (valueDisplay) valueDisplay.textContent = slider.value;
    if (handler) handler(value);
  });
});

// ── Export Button ───────────────────────────────────────────────────
const exportBtn = document.getElementById('btn-export');
if (exportBtn) {
  exportBtn.addEventListener('click', () => {
    exportJSON(params, currentMode);
    appStatus.textContent = 'Egg data exported as a JSON file';
  });
}

// ── Keyboard Navigation ─────────────────────────────────────────────
const getStorage = () => window.localStorage;
const letterKeysSwitch = document.getElementById('letter-keys-switch');

/** Name the letter keys in the tooltips of their buttons only while they work. */
function updateLetterKeyTooltips() {
  const keyHint = (key) => (letterKeysSwitch.checked ? ` (key ${key})` : '');
  if (autoRotateBtn) autoRotateBtn.title = `Auto-rotate on all axes${keyHint('R')}`;
  if (invertBtn) invertBtn.title = `Invert palette direction${keyHint('I')}`;
}

letterKeysSwitch.checked = readLetterKeysOn(getStorage);
updateLetterKeyTooltips();
letterKeysSwitch.addEventListener('change', () => {
  storeLetterKeysOn(getStorage, letterKeysSwitch.checked);
  updateLetterKeyTooltips();
});

/** How far one press of Up or Down scrolls the Info page, in CSS pixels. */
const INFO_SCROLL_STEP = 40;

document.addEventListener('keydown', (keyEvent) => {
  const action = shortcutAction(keyEvent, {
    targetTagName: keyEvent.target.tagName,
    targetType: keyEvent.target.type,
    focusedMode: keyEvent.target.dataset?.mode ?? null,
    currentMode,
    letterKeysOn: letterKeysSwitch.checked,
    invertAvailable: Boolean(invertBtn) && isInvertiblePalette(params.palette),
  });
  if (!action) return;

  if (action.type === 'mode') {
    keyEvent.preventDefault();
    const modeButton = document.querySelector(`[data-mode="${action.mode}"]`);
    modeButton.click();
    modeButton.focus();
  } else if (action.type === 'scroll-info') {
    keyEvent.preventDefault();
    infoOverlay.scrollBy({ top: action.direction * INFO_SCROLL_STEP });
  } else if (action.type === 'toggle-auto-rotate') {
    autoRotateBtn?.click();
  } else if (action.type === 'toggle-invert') {
    invertBtn.click();
  }
});
