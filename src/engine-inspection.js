import * as THREE from 'three';
import { addEngineGlow } from './engine-glow.js';

// Clone the exterior before the animated exhaust and payload are attached.
// Both flight versions share the same work lights and viewing grid.
export function createEngineInspection(booster, ship, cockpit) {
  const inspection = new THREE.Scene();
  inspection.background = new THREE.Color(0x222b31);
  inspection.add(new THREE.HemisphereLight(0xf7f9ff, 0xc7beb0, 2.2));
  const workLight = new THREE.DirectionalLight(0xffdfad, 3);
  workLight.position.set(15, -40, 15);
  inspection.add(workLight);
  const detailBooster = booster.clone();
  const detailShip = ship.clone(false);
  // The engine camera looks up from below the ship. It only needs the exterior.
  for (const child of ship.children) {
    if (child !== cockpit.group) detailShip.add(child.clone());
  }
  detailBooster.position.set(0, 0, 0);
  detailShip.position.set(0, 0, 0);
  const inspectionBoosterBells = addEngineGlow(detailBooster, 'booster'),
    inspectionShipBells = addEngineGlow(detailShip, 'ship');
  inspection.add(detailBooster, detailShip);
  const grid = new THREE.GridHelper(100, 50, 0x56636a, 0x343e44);
  grid.rotation.x = Math.PI / 2;
  grid.position.z = -9;
  inspection.add(grid);
  function update(t, stage, boosterCount, shipCount) {
    detailBooster.visible = stage === 'booster';
    detailShip.visible = stage === 'ship';
    inspectionBoosterBells(t, boosterCount);
    inspectionShipBells(t, shipCount);
  }
  return { inspection, update };
}
