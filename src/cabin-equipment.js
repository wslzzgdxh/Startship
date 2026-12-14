import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function display(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
  return { ctx: canvas.getContext('2d'), material, texture };
}

function label(ctx, text, x, y, size, color) {
  ctx.fillStyle = color;
  ctx.font = '600 ' + size + 'px "Barlow", sans-serif';
  ctx.fillText(text, x, y);
}

// A local detail group for each wall. Local +Z points into the cabin.
function wall(x, y, z) {
  const group = new THREE.Group();
  group.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2;
  group.position.set(x, y, z);
  return group;
}

function addMesh(group, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

export function createCabinEquipment(cabin) {
  const details = new THREE.Group();
  const closeup = new THREE.LOD();
  closeup.addLevel(details, 0);
  closeup.addLevel(new THREE.Group(), 35, 0.1);
  cabin.add(closeup);
  const shell = new THREE.MeshStandardMaterial({ color: 0x364146, roughness: 0.57, metalness: 0.36 });
  const webbing = new THREE.MeshStandardMaterial({ color: 0x354143, roughness: 0.96 });
  const buckle = new THREE.MeshStandardMaterial({ color: 0x909794, metalness: 0.75, roughness: 0.42 });
  const fabric = new THREE.MeshStandardMaterial({ color: 0xb2b6a7, roughness: 0.97 });
  const guide = wall(-1.916, 0.4, 1.5);
  details.add(guide);
  addMesh(guide, new RoundedBoxGeometry(0.81, 0.58, 0.073, 2, 0.025), shell, 0, 0, 0.025);
  const panel = display(520, 356);
  addMesh(guide, new THREE.PlaneGeometry(0.738, 0.505), panel.material, 0, 0, 0.065);
  const screws = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.008, 0.008, 0.01, 8), buckle, 4);
  const screw = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    screw.setPosition(i & 1 ? 0.38 : -0.38, i & 2 ? 0.267 : -0.267, 0.063);
    screws.setMatrixAt(i, screw);
  }
  guide.add(screws);

  const locker = wall(1.91, 0.2, 0.91);
  details.add(locker);
  addMesh(locker, new RoundedBoxGeometry(1.1, 0.87, 0.05, 2, 0.018), shell, 0, 0, 0);
  const tag = display(480, 136);
  tag.ctx.fillStyle = '#273537';
  tag.ctx.fillRect(0, 0, 480, 136);
  label(tag.ctx, 'CREW STOWAGE', 16, 59, 48, '#f1ecdb');
  label(tag.ctx, 'FLIGHT DECK     /     S-02', 18, 107, 26, '#c1cbc5');
  tag.texture.needsUpdate = true;
  for (const [i, x] of [-0.26, 0.26].entries()) {
    // Slightly irregular fabric between two load-bearing straps.
    const bag = new RoundedBoxGeometry(0.46, 0.65, 0.21, 4, 0.068);
    const pos = bag.getAttribute('position');
    for (let j = 0; j < pos.count; j++) {
      const u = pos.getX(j),
        v = pos.getY(j),
        w = pos.getZ(j);
      if (w <= 0) continue;
      const pleats = 0.01 * Math.sin(29 * v + 11 * u + i) + 0.006 * Math.cos(17 * v - 23 * u);
      pos.setZ(j, w + pleats * Math.min(1, w / 0.07));
    }
    bag.computeVertexNormals();
    addMesh(locker, bag, fabric, x, 0, 0.118);
    for (const h of [-0.188, 0.171]) {
      addMesh(locker, new RoundedBoxGeometry(0.473, 0.042, 0.197, 2, 0.015), webbing, x, h, 0.14);
      addMesh(locker, new THREE.BoxGeometry(0.059, 0.06, 0.014), buckle, x + 0.132, h, 0.244);
    }
    addMesh(locker, new THREE.PlaneGeometry(0.263, 0.074), tag.material, x, -0.01, 0.249);
  }

  let lastState = '';
  return (pose, rehearsal) => {
    let door = 'LOCKED';
    if (pose.hatch >= 0.995) door = 'OPEN';
    else if (pose.hatch > 0.001) door = 'IN TRANSIT';
    const restrained = pose.harness >= 0.999;
    const connected = pose.connected >= 0.999;
    const key = [door, restrained, connected, rehearsal].join('/');
    if (key === lastState) return;
    lastState = key;
    const ctx = panel.ctx;
    ctx.fillStyle = '#152327';
    ctx.fillRect(0, 0, 520, 356);
    label(ctx, 'CREW SYSTEMS', 22, 50, 36, '#e9efe9');
    label(ctx, rehearsal ? 'INGRESS' : 'FLIGHT', 376, 49, 25, '#94b9b3');
    const rows = [
      ['AFT HATCH', door, door === 'LOCKED'],
      ['PILOT RESTRAINT', restrained ? 'SECURED' : 'RELEASED', restrained],
      ['SUIT UMBILICAL', connected ? 'ATTACHED' : 'DETACHED', connected],
    ];
    rows.forEach(([name, state, ready], i) => {
      const y = 102 + i * 87;
      ctx.fillStyle = '#526366';
      ctx.fillRect(22, y - 27, 476, 2);
      label(ctx, name, 24, y + 12, 24, '#bdc9c6');
      ctx.fillStyle = ready ? '#8cd2bb' : '#e9ad69';
      ctx.fillRect(286, y - 2, 8, 16);
      label(ctx, state, 311, y + 14, 27, ctx.fillStyle);
    });
    panel.texture.needsUpdate = true;
  };
}
