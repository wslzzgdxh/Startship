import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createShipHull } from '../src/hardware.js';
import { cockpitWindow } from '../src/cockpit.js';
import { crewHatch, flight5 } from '../src/flight5-spec.js';

for (const version3 of [false, true]) {
  test(`Flight ${version3 ? 15 : 5} hull meets the skirt and leaves both openings clear`, () => {
    const hull = createShipHull(version3);
    const material = new THREE.MeshBasicMaterial();
    const panels = Object.values(hull).map((geometry) => new THREE.Mesh(geometry, material));
    const ray = new THREE.Raycaster();
    // Check only the near side; a ray through an opening may hit the far wall.
    ray.far = 3;
    function hits(opening, height, offset) {
      const radial = new THREE.Vector3(Math.sin(opening.azimuth), 0, Math.cos(opening.azimuth));
      const tangent = new THREE.Vector3(radial.z, 0, -radial.x);
      const origin = radial.clone().multiplyScalar(6).addScaledVector(tangent, offset);
      origin.y = height;
      ray.set(origin, radial.negate());
      return ray.intersectObjects(panels).length > 0;
    }
    for (const opening of [crewHatch, cockpitWindow]) {
      for (const y of [opening.bottom + 0.01, opening.top - 0.01]) {
        for (const side of [-1, 1]) {
          assert.equal(hits(opening, y, side * (opening.half - 0.015)), false);
          assert.equal(hits(opening, y, side * (opening.half + 0.015)), true);
        }
        assert.equal(hits(opening, y, 0), false);
      }
      assert.equal(hits(opening, opening.bottom - 0.01, 0), true);
      assert.equal(hits(opening, opening.top + 0.01, 0), true);
    }
    for (const geometry of Object.values(hull)) {
      geometry.computeBoundingBox();
      assert.equal(geometry.boundingBox.min.y, version3 ? 0 : 0.25);
      // The V3 dark crown is a separate mesh above the shoulder.
      assert.equal(geometry.boundingBox.max.y, version3 ? 44.5 : flight5.ship.heightM);
      geometry.dispose();
    }
    material.dispose();
  });
}
