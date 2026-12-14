import * as THREE from 'three';
import { crewHatch } from './flight5-spec.js';

const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const cube = new THREE.BoxGeometry();
const up = vec(0, 1, 0);

// Bake repeated handrails, treads and structure per finish. The rehearsal bridge
// can disappear as one group while the pressure door and inner vestibule remain.
function kit(group) {
  const batches = new Map();
  function part(mat, position, size, rotation = new THREE.Quaternion()) {
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(new THREE.Matrix4().compose(position, rotation, size));
  }
  return {
    box(m, x, y, z, w, h, d) {
      part(m, vec(x, y, z), vec(w, h, d));
    },
    rail(m, a, b, width, depth = width) {
      const direction = b.clone().sub(a);
      const length = direction.length();
      const axis = direction.normalize();
      const right = vec(axis.z, 0, -axis.x);
      const q = new THREE.Quaternion();
      if (right.lengthSq() > 1e-8) {
        right.normalize();
        q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, axis, right.clone().cross(axis)));
      } else q.setFromUnitVectors(up, axis);
      part(m, a.clone().lerp(b, 0.5), vec(width, length, depth), q);
    },
    build() {
      for (const [mat, matrices] of batches) {
        const inst = new THREE.InstancedMesh(cube, mat, matrices.length);
        matrices.forEach((matrix, i) => inst.setMatrixAt(i, matrix));
        inst.castShadow = true;
        inst.receiveShadow = true;
        group.add(inst);
      }
    },
  };
}

function placard(text, detail, width, height) {
  const c = document.createElement('canvas');
  c.width = 500;
  c.height = 120;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#243139';
  ctx.fillRect(0, 0, 500, 120);
  ctx.fillStyle = '#e6bc80';
  ctx.fillRect(13, 11, 6, 90);
  ctx.font = 'bold 44px sans-serif';
  ctx.fillStyle = '#eff3ec';
  ctx.fillText(text, 34, 58);
  ctx.font = '21px monospace';
  ctx.fillStyle = '#a9c2c2';
  ctx.fillText(detail, 34, 94);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map, toneMapped: false }),
  );
}

export function createAccess(group, centreY, hullDepth, m) {
  const room = kit(group);
  const floor = crewHatch.bottom - centreY,
    lintel = crewHatch.top - centreY;
  const wallZ = -hullDepth(0, floor),
    inner = -1.83;
  const outerMid = (floor + lintel) / 2,
    openingH = lintel - floor;
  const bridge = new THREE.Group();
  bridge.name = 'Concept boarding bridge and white room';
  const assembly = kit(bridge);
  const railPaint = new THREE.MeshStandardMaterial({ color: 0xd2b160, roughness: 0.64 });
  // Two adjoining spans terminate at the tower's nearest upper landing.
  const nodes = [vec(-5.05, floor, -15.25), vec(0, floor, -8.48), vec(0, floor, wallZ - 0.05)];
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1],
      b = nodes[i];
    const dir = b.clone().sub(a).normalize(),
      side = vec(dir.z, 0, -dir.x);
    const n = Math.ceil(a.distanceTo(b) / 1.05);
    const point = (f, h, w) => a.clone().lerp(b, f).addScaledVector(up, h).addScaledVector(side, w);
    for (let j = 0; j < n; j++) {
      const t0 = j / n,
        t1 = (j + 1) / n;
      assembly.rail(m.slate, point(t0, -0.11, 0), point(t1, -0.11, 0), 1.76, 0.18);
      for (const sign of [-1, 1]) {
        assembly.rail(m.alloy, point(t0, -0.53, sign * 0.82), point(t1, -0.53, sign * 0.82), 0.12);
        assembly.rail(m.alloy, point(t0, -0.05, sign * 0.82), point(t1, -0.52, sign * 0.82), 0.055);
        assembly.rail(m.pearl, point(t0, -0.08, sign * 0.82), point(t0, 1.12, sign * 0.82), 0.055);
        for (const h of [0.62, 1.12])
          assembly.rail(railPaint, point(t0, h, sign * 0.82), point(t1, h, sign * 0.82), 0.049);
      }
      for (let k = 0; k < 6; k++) {
        const f = (j + (k + 0.5) / 6) / n;
        assembly.rail(m.seam, point(f, -0.002, -0.83), point(f, -0.002, 0.83), 0.025);
      }
    }
  }
  // Enclosed white-room adapter near the pressure hull.
  for (const s of [-1, 1]) {
    assembly.box(m.pearl, s * 0.89, floor + 0.36, -5.53, 0.11, 0.72, 2.25);
    assembly.box(m.pearl, s * 0.89, floor + 1.91, -5.53, 0.11, 0.56, 2.25);
    for (const z of [-6.6, -5.54, -4.48]) assembly.box(m.alloy, s * 0.89, floor + 1.15, z, 0.14, 2.29, 0.11);
    assembly.box(m.strip, s * 0.73, floor + 2.16, -5.54, 0.045, 0.035, 2.1);
  }
  assembly.box(m.pearl, 0, floor + 2.25, -5.54, 1.9, 0.12, 2.31);
  const outsideSign = placard('CREW ACCESS', 'FLIGHT DECK   /   02', 1.05, 0.25);
  outsideSign.position.set(0, floor + 1.98, -6.66);
  outsideSign.rotation.y = Math.PI;
  bridge.add(outsideSign);
  assembly.build();
  bridge.visible = false;
  group.add(bridge);

  // Cylindrical shell edges do not lie in a flat plane. The moving outer leaf
  // follows the local hull, leaving the steel rim visible at all angles.
  const half = crewHatch.half,
    hingeX = -half - 0.024;
  const hinge = new THREE.Group();
  hinge.name = 'Hinged crew pressure door';
  hinge.position.set(hingeX, outerMid, -hullDepth(hingeX, outerMid) - 0.014);
  const p = [],
    indices = [],
    uv = [];
  const n = 12;
  for (let j = 0; j <= 4; j++)
    for (let i = 0; i <= n; i++) {
      const x = ((i / n) * 2 - 1) * (half + 0.035),
        y = THREE.MathUtils.lerp(floor - 0.025, lintel + 0.025, j / 4);
      p.push(x - hinge.position.x, y - hinge.position.y, -hullDepth(x, y) - 0.02 - hinge.position.z);
      uv.push(i / n, j / 4);
      if (j && i) {
        const k = j * (n + 1) + i;
        indices.push(k - n - 2, k - 1, k - n - 1, k - 1, k, k - n - 1);
      }
    }
  const leaf = new THREE.BufferGeometry();
  leaf.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  leaf.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  leaf.setIndex(indices);
  leaf.computeVertexNormals();
  const skin = new THREE.MeshStandardMaterial({ color: 0x484c50, roughness: 0.78, side: THREE.DoubleSide });
  const outer = new THREE.Mesh(leaf, skin);
  hinge.add(outer);
  const door = kit(hinge);
  door.box(m.rubber, -hingeX, 0, 0.106, half * 2 - 0.025, openingH - 0.033, 0.11);
  door.box(m.pearl, -hingeX, 0, 0.169, half * 2 - 0.12, openingH - 0.12, 0.06);
  door.box(m.slate, -hingeX, 0.24, 0.21, 0.43, 0.27, 0.03);
  door.box(m.alloy, -hingeX + 0.37, 0, 0.237, 0.18, 0.043, 0.045);
  for (const s of [-1, 1])
    for (const y of [-0.73, 0.78]) door.box(m.alloy, -hingeX + s * 0.53, y, 0.207, 0.06, 0.13, 0.07);
  door.build();
  group.add(hinge);
  // A fixed threshold and dedicated open passage from hull to cabin.
  const length = inner - wallZ;
  for (const s of [-1, 1]) {
    room.box(
      m.pearl,
      s * 0.84,
      (floor + lintel) / 2,
      wallZ + length * 0.5,
      0.12,
      openingH + 0.45,
      length + 0.1,
    );
    room.box(m.strip, s * 0.73, lintel - 0.11, wallZ + length * 0.5, 0.035, 0.032, length - 0.14);
    room.box(m.alloy, s * 0.73, floor + 0.83, wallZ + length * 0.5, 0.042, 0.042, length - 0.18);
    room.box(m.alloy, s * (half + 0.05), outerMid, wallZ + 0.1, 0.085, openingH + 0.14, 0.21);
    room.box(m.rubber, s * (half + 0.006), outerMid, wallZ + 0.07, 0.034, openingH, 0.11);
  }
  const rampStart = -3.77,
    insideRoof = lintel + 0.81;
  room.box(m.pearl, 0, lintel + 0.16, (wallZ + rampStart) / 2, 1.79, 0.12, rampStart - wallZ + 0.04);
  for (let i = 0; i < 3; i++) {
    const z = rampStart + i * 0.48 + 0.24,
      y = lintel + 0.16 + (i + 1) * 0.217;
    room.box(m.pearl, 0, y, z, 1.79, 0.12, 0.49);
    for (const side of [-1, 1]) room.box(m.pearl, side * 0.84, (y + lintel) / 2, z, 0.12, y - lintel, 0.49);
  }
  room.box(m.pearl, 0, insideRoof, -2.08, 1.79, 0.12, 0.56);
  room.box(m.slate, 0, floor - 0.065, wallZ + length * 0.5, 1.78, 0.13, length + 0.18);
  room.box(m.alloy, 0, lintel + 0.036, wallZ + 0.08, 1.46, 0.074, 0.16);
  for (let i = 0; i < 3; i++) {
    const start = -3.77 + i * 0.48;
    const stepTop = floor + (i + 1) * 0.217;
    room.box(m.slate, 0, (floor + stepTop) / 2, start + 0.24, 1.59, stepTop - floor, 0.48);
    room.box(railPaint, 0, stepTop + 0.006, start + 0.033, 1.52, 0.011, 0.046);
  }
  room.box(m.slate, 0, floor + 0.61, -2.02, 1.59, 0.08, 0.63);
  const header = placard('FLIGHT DECK', 'AFT VESTIBULE', 0.64, 0.148);
  header.position.set(0, 0.87, -1.65);
  group.add(header);
  room.build();
  return {
    set(hatch, rehearsal) {
      hinge.rotation.y = 1.67 * hatch;
      bridge.visible = rehearsal;
    },
  };
}
