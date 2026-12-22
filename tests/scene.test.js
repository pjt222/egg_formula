/**
 * Tests for the egg group in scene.js: what clearObjects() removes and what it
 * disposes, and how far a time step tumbles the egg. The group exists from
 * module load, so this needs no renderer.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as THREE from 'three';
import { addObject, clearObjects, animationStepSeconds, tumbleEgg } from '../js/scene.js';
import { eggMaterial } from '../js/materials.js';

/** An object of the given class whose geometry and material report their disposal. */
function trackedObject(ObjectClass, material) {
  const geometry = new THREE.BufferGeometry();
  const onGeometryDispose = vi.fn();
  const onMaterialDispose = vi.fn();
  geometry.addEventListener('dispose', onGeometryDispose);
  material.addEventListener('dispose', onMaterialDispose);
  return { object: new ObjectClass(geometry, material), onGeometryDispose, onMaterialDispose };
}

// Opaque and transparent materials: the solid wireframe and the solid points are transparent.
const OBJECT_KINDS = [
  ['mesh', THREE.Mesh, () => new THREE.MeshStandardMaterial()],
  ['transparent wireframe mesh', THREE.Mesh, () => new THREE.MeshBasicMaterial({ wireframe: true, transparent: true, opacity: 0.6 })],
  ['point cloud', THREE.Points, () => new THREE.PointsMaterial()],
  ['transparent point cloud', THREE.Points, () => new THREE.PointsMaterial({ transparent: true, opacity: 0.7 })],
];

beforeEach(() => {
  clearObjects();
});

describe('clearObjects', () => {
  it.each(OBJECT_KINDS)('removes a %s from the egg group', (kind, ObjectClass, createMaterial) => {
    const { object } = trackedObject(ObjectClass, createMaterial());
    addObject(object);
    expect(object.parent).not.toBeNull();

    clearObjects();
    expect(object.parent).toBeNull();
  });

  it.each(OBJECT_KINDS)('disposes the geometry of a %s once', (kind, ObjectClass, createMaterial) => {
    const { object, onGeometryDispose } = trackedObject(ObjectClass, createMaterial());
    addObject(object);

    clearObjects();
    expect(onGeometryDispose).toHaveBeenCalledTimes(1);
  });

  // materials.js keeps the materials; disposing one here would make the
  // renderer compile and link its shader program again for the next object.
  it.each(OBJECT_KINDS)('does not dispose the material of a %s', (kind, ObjectClass, createMaterial) => {
    const { object, onMaterialDispose } = trackedObject(ObjectClass, createMaterial());
    addObject(object);

    clearObjects();
    expect(onMaterialDispose).not.toHaveBeenCalled();
  });

  it('does not dispose any of the nine kept materials', () => {
    const thicknessMap = new THREE.Texture();
    const disposed = [];
    for (const mode of ['surface', 'wireframe', 'points']) {
      for (const colouring of ['solid', 'palette', 'iridescent']) {
        const material = eggMaterial(mode, colouring, { color: '#e67e22', roughness: 0.4, getThicknessMap: () => thicknessMap });
        material.addEventListener('dispose', () => disposed.push(`${mode} ${colouring}`));
        const ObjectClass = mode === 'points' ? THREE.Points : THREE.Mesh;
        addObject(new ObjectClass(new THREE.BufferGeometry(), material));
      }
    }
    clearObjects();
    expect(disposed).toEqual([]);
  });

  it('removes every mesh and point cloud in one call', () => {
    const objects = OBJECT_KINDS.map(([, ObjectClass, createMaterial]) => trackedObject(ObjectClass, createMaterial()).object);
    objects.forEach((object) => addObject(object));

    clearObjects();
    expect(objects.map((object) => object.parent)).toEqual(objects.map(() => null));
  });

  it('leaves an object that is neither a mesh nor a point cloud', () => {
    const helper = new THREE.Object3D();
    addObject(helper);

    clearObjects();
    expect(helper.parent).not.toBeNull();
    helper.removeFromParent();
  });
});

describe('animationStepSeconds', () => {
  it.each([1 / 30, 1 / 60, 1 / 120, 1 / 144])('passes a frame of %f s through unchanged', (frameSeconds) => {
    expect(animationStepSeconds(frameSeconds)).toBe(frameSeconds);
  });

  it('limits the frame after a pause to a tenth of a second', () => {
    expect(animationStepSeconds(0.1)).toBe(0.1);
    expect(animationStepSeconds(0.25)).toBe(0.1);
    expect(animationStepSeconds(3600)).toBe(0.1);
  });

  it('never steps backwards', () => {
    expect(animationStepSeconds(0)).toBe(0);
    expect(animationStepSeconds(-0.5)).toBe(0);
  });
});

describe('tumbleEgg', () => {
  /** The egg group itself is not exported; an object added to it leads to it. */
  function eggGroupRotation() {
    const probe = new THREE.Object3D();
    addObject(probe);
    const rotation = probe.parent.rotation;
    probe.removeFromParent();
    return rotation;
  }

  /** Tumble for one second in equal steps and return the angles reached. */
  function tumbleForOneSecond(framesPerSecond) {
    const rotation = eggGroupRotation();
    rotation.set(0, 0, 0);
    for (let frame = 0; frame < framesPerSecond; frame++) tumbleEgg(1 / framesPerSecond);
    return { x: rotation.x, y: rotation.y, z: rotation.z };
  }

  beforeEach(() => {
    eggGroupRotation().set(0, 0, 0);
  });

  it('turns the egg by 0.12 rad about x and 0.06 rad about z in one second', () => {
    const angles = tumbleForOneSecond(60);
    expect(angles.x).toBeCloseTo(0.12, 12);
    expect(angles.z).toBeCloseTo(0.06, 12);
    expect(angles.y).toBe(0);
  });

  it('turns it by the former fixed step in one frame at 60 frames per second', () => {
    const rotation = eggGroupRotation();
    tumbleEgg(1 / 60);
    expect(rotation.x).toBeCloseTo(0.002, 15);
    expect(rotation.z).toBeCloseTo(0.001, 15);
  });

  it.each([30, 120, 144, 240])('reaches the same angles at %i frames per second as at 60', (framesPerSecond) => {
    const reference = tumbleForOneSecond(60);
    const angles = tumbleForOneSecond(framesPerSecond);
    expect(angles.x).toBeCloseTo(reference.x, 12);
    expect(angles.z).toBeCloseTo(reference.z, 12);
  });

  it('adds to the tumble already made', () => {
    const rotation = eggGroupRotation();
    tumbleEgg(0.5);
    tumbleEgg(0.25);
    expect(rotation.x).toBeCloseTo(0.12 * 0.75, 12);
    expect(rotation.z).toBeCloseTo(0.06 * 0.75, 12);
  });

  it('does not turn the egg for a step of zero', () => {
    const rotation = eggGroupRotation();
    tumbleEgg(0);
    expect(rotation.x).toBe(0);
    expect(rotation.z).toBe(0);
  });
});
