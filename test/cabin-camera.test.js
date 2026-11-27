import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCabinCamera } from '../src/cabin-camera.js';

test('a seated observer follows ship roll and looks around a fixed eye; the window view orbits its target', () => {
  const ship = new THREE.Group();
  ship.position.set(1343, 2801, -52);
  ship.rotation.set(0.2, 0.9, -1.45, 'ZYX');
  const pose = { eye: new THREE.Vector3(2, 34, 1), target: new THREE.Vector3(3, 33, 4), up: new THREE.Vector3(0, 1, 0) };
  const eye = ship.localToWorld(pose.eye.clone()), target = ship.localToWorld(pose.target.clone());
  const heading = target.clone().sub(eye).normalize();
  const canvas = new EventTarget();
  const view = createCabinCamera(canvas, () => {});
  const gaze = () => view.camera.getWorldDirection(new THREE.Vector3());
  const turn = () => canvas.dispatchEvent(Object.assign(new Event('keydown'), { key: 'ArrowLeft' }));

  view.setActive(true);
  view.place(ship, pose, false);
  assert.ok(view.camera.position.distanceTo(eye) < 1e-9);
  assert.ok(gaze().distanceTo(heading) < 1e-9);
  turn();
  view.place(ship, pose, false);
  assert.ok(view.camera.position.distanceTo(eye) < 1e-9);
  assert.ok(gaze().angleTo(heading) > 0.06);

  view.place(ship, pose, true);
  assert.ok(view.camera.position.distanceTo(eye) > 0.1);
  assert.ok(Math.abs(view.camera.position.distanceTo(target) - eye.distanceTo(target)) < 1e-9);
  assert.ok(gaze().distanceTo(target.clone().sub(view.camera.position).normalize()) < 1e-9);
  view.reset();
  view.place(ship, pose, false);
  assert.ok(gaze().distanceTo(heading) < 1e-9);
});
