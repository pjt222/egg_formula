/**
 * Three.js scene setup — renderer, camera, OrbitControls, lights,
 * egg group, auto-rotate, iridescent animation, animation loop, resize.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { animateIridescence } from './iridescent.js';
import { moveCamera } from './camera-moves.js';
import { START_POSITION, distanceScale } from './view-fit.js';

let renderer, scene, camera, controls;
// Egg group — all egg objects go here for coordinated rotation. It exists from
// module load, so objects can be added and cleared without a renderer.
const eggGroup = new THREE.Group();
let autoRotateEnabled = false;
let eggOutline = [];
// How many times further away the camera is than the visitor put it, so that the egg fits
let fittedScale = 1;
// How near and how far the visitor can zoom at a scale of 1
const NEAREST = 2;
const FARTHEST = 100;
const clock = new THREE.Clock();

// Tumble of the egg while auto-rotate is on, in radians per second. These are the
// former per-frame steps (0.002 and 0.001) at 60 frames per second.
const TUMBLE_X_RADIANS_PER_SECOND = 0.12;
const TUMBLE_Z_RADIANS_PER_SECOND = 0.06;
// The longest time one frame may advance the animation by. A tab that was hidden
// reports one very long frame when it comes back, and the egg would jump.
const LONGEST_ANIMATION_STEP_SECONDS = 0.1;

// Light references for external control
let keyLight, fillLight, ambientLight;
const KEY_LIGHT_RADIUS = 20.6; // distance from origin (preserved from original position)

/**
 * Initialize the Three.js scene inside the given container element.
 * @param {HTMLElement} container
 * @returns {{ scene, camera, renderer, controls }}
 */
export function initScene(container) {
  scene = new THREE.Scene();
  const bgColor = getComputedStyle(document.documentElement)
    .getPropertyValue('--bg-primary').trim() || '#0a0a0f';
  scene.background = new THREE.Color(bgColor);

  const width = container.clientWidth;
  const height = container.clientHeight;

  camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);
  camera.position.copy(START_POSITION);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  container.appendChild(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = NEAREST;
  controls.maxDistance = FARTHEST;
  controls.autoRotateSpeed = 2.0;

  scene.add(eggGroup);

  // Lighting
  ambientLight = new THREE.AmbientLight(0x404060, 1.2);
  scene.add(ambientLight);

  keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
  keyLight.position.set(10, 15, 10);
  scene.add(keyLight);

  fillLight = new THREE.DirectionalLight(0x00f0ff, 0.3);
  fillLight.position.set(-10, -5, -10);
  scene.add(fillLight);

  let fittedTo = '';
  /** Give the canvas the size of its container. */
  const fitCanvas = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w === 0 || h === 0) return;
    const pixelRatio = Math.min(window.devicePixelRatio, 2);
    // A change of the window reports twice, by the window and by the container
    if (fittedTo === `${w} ${h} ${pixelRatio}`) return;
    fittedTo = `${w} ${h} ${pixelRatio}`;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    fitDistance();
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h);
    // Setting the size clears the canvas, which would stay empty until the next frame
    renderer.render(scene, camera);
  };
  // The container also changes its size without the window, while the panel slides
  new ResizeObserver(fitCanvas).observe(container);
  // Zooming the page can change the pixel ratio and leave the container as it is
  window.addEventListener('resize', fitCanvas);

  // Animation loop
  function animate() {
    requestAnimationFrame(animate);

    const frameSeconds = clock.getDelta();
    const stepSeconds = animationStepSeconds(frameSeconds);

    // Auto-rotate: orbit camera around Y + tumble egg on X and Z
    controls.autoRotate = autoRotateEnabled;
    if (autoRotateEnabled) tumbleEgg(stepSeconds);

    // Animate iridescent materials (no-op when none present)
    animateIridescence(eggGroup, frameSeconds, stepSeconds);

    // With a time step the auto-rotation adds the angle for the time that passed.
    // OrbitControls eases that angle in through its damping once per frame, as it
    // does a drag, so how fast the camera gets up to speed and how long it coasts
    // still depend on the frame rate. OrbitControls has no time-based damping.
    controls.update(stepSeconds);
    renderer.render(scene, camera);
  }
  animate();

  return { scene, camera, renderer, controls };
}

/**
 * The time step to animate by, for a frame that took the given time.
 * @param {number} frameSeconds - time since the previous frame
 * @returns {number} seconds, between 0 and the longest step
 */
export function animationStepSeconds(frameSeconds) {
  return Math.min(Math.max(frameSeconds, 0), LONGEST_ANIMATION_STEP_SECONDS);
}

/**
 * Turn the egg group by the tumble of one time step.
 * @param {number} stepSeconds
 */
export function tumbleEgg(stepSeconds) {
  eggGroup.rotation.x += TUMBLE_X_RADIANS_PER_SECOND * stepSeconds;
  eggGroup.rotation.z += TUMBLE_Z_RADIANS_PER_SECOND * stepSeconds;
}

/**
 * Toggle auto-rotate on/off.
 * @param {boolean} enabled
 */
export function setAutoRotate(enabled) {
  autoRotateEnabled = enabled;
}

export function getAutoRotate() {
  return autoRotateEnabled;
}

/**
 * Remove all meshes/points from the egg group (preserving lights and camera).
 * Their geometry is disposed. Their materials are not: materials.js keeps
 * them, so that their shader programs stay linked.
 */
export function clearObjects() {
  const toRemove = [];
  eggGroup.traverse((child) => {
    if (child.isMesh || child.isPoints) {
      toRemove.push(child);
    }
  });
  toRemove.forEach((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    eggGroup.remove(obj);
  });
}

/**
 * Add an Object3D to the egg group.
 * @param {THREE.Object3D} object
 */
export function addObject(object) {
  eggGroup.add(object);
}

// ── Camera Distance ─────────────────────────────────────────────────

/**
 * Move the camera away as far as the egg and the shape of the picture need it, and back
 * when they no longer do. The zoom of the visitor is kept, relative to that distance.
 */
function fitDistance() {
  const scale = distanceScale(eggOutline, camera.fov, camera.aspect);
  if (scale === fittedScale) return;

  const offset = camera.position.clone().sub(controls.target).multiplyScalar(scale / fittedScale);
  camera.position.copy(controls.target).add(offset);
  // The limits move along. Otherwise a very narrow picture, as for a moment while the panel
  // slides, would send the camera to the limit, and back from there it would be too near.
  controls.minDistance = NEAREST * scale;
  controls.maxDistance = FARTHEST * scale;
  // Where Reset view goes
  controls.position0.copy(START_POSITION).multiplyScalar(scale);
  fittedScale = scale;
}

/**
 * Tell the scene the outline of the egg, so that it fits in the picture.
 * @param {Array<{x: number, y: number}>} profile - from eggProfile()
 */
export function setEggOutline(profile) {
  eggOutline = profile;
  if (camera) fitDistance(); // without a renderer, in the tests, there is no camera
}

// ── Camera Buttons ──────────────────────────────────────────────────

/** Move the camera one step; see camera-moves.js for the moves. */
export function stepCamera(move) {
  moveCamera(camera.position, controls.target, move, controls);
}

/** Put the camera and the tumbled egg back to where they were at the start. */
export function resetView() {
  eggGroup.rotation.set(0, 0, 0);
  // reset() leaves the rest of a drag or of auto-rotate in the damping, which would move the camera on
  controls.enableDamping = false;
  controls.autoRotate = false; // the render loop sets it again
  controls.update();
  controls.reset();
  controls.enableDamping = true;
}

// ── Light Controls ──────────────────────────────────────────────────

/**
 * Set key light intensity.
 * @param {number} intensity
 */
export function setKeyLightIntensity(intensity) {
  if (keyLight) keyLight.intensity = intensity;
}

/**
 * Set key light position from azimuth and elevation angles.
 * @param {number} azimuthDeg  - Horizontal angle in degrees (0 = +Z axis, CW)
 * @param {number} elevationDeg - Vertical angle in degrees above horizontal
 */
export function setKeyLightPosition(azimuthDeg, elevationDeg) {
  if (!keyLight) return;
  const azimuth = azimuthDeg * (Math.PI / 180);
  const elevation = elevationDeg * (Math.PI / 180);
  const cosEl = Math.cos(elevation);
  keyLight.position.set(
    KEY_LIGHT_RADIUS * cosEl * Math.sin(azimuth),
    KEY_LIGHT_RADIUS * Math.sin(elevation),
    KEY_LIGHT_RADIUS * cosEl * Math.cos(azimuth),
  );
}

/**
 * Set fill light intensity.
 * @param {number} intensity
 */
export function setFillLightIntensity(intensity) {
  if (fillLight) fillLight.intensity = intensity;
}

/**
 * Set ambient light intensity.
 * @param {number} intensity
 */
export function setAmbientLightIntensity(intensity) {
  if (ambientLight) ambientLight.intensity = intensity;
}
