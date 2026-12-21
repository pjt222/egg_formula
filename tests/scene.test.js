/**
 * Tests for the egg group in scene.js: what clearObjects() removes and what it
 * disposes. The group exists from module load, so this needs no renderer.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as THREE from 'three';
import { addObject, clearObjects } from '../js/scene.js';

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
