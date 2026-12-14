import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Original IVA suit geometry. NASA's Commercial Crew press kit describes a
// tailored garment, retractable visor, touchscreen gloves and a thigh umbilical.
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const sphere = new THREE.SphereGeometry(1, 24, 18);
const block = new THREE.BoxGeometry(1, 1, 1);
const metal = (color, roughness = 0.6, metalness = 0.05) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
const textile = metal(0xe7e7e1, 0.91),
  gusset = metal(0x333d45, 0.85);
const stitching = metal(0xb9bfbd, 0.78),
  boot = metal(0x20262b, 0.62),
  white = metal(0xf5f5ef, 0.3, 0.18);
const gasket = metal(0x172129, 0.41),
  satin = metal(0x929d9f, 0.31, 0.67);
const webbing = metal(0x5b656b, 0.97),
  accent = metal(0xcc8844),
  lips = metal(0x955b51);
// A woven twill repeat also supplies the very shallow warp/weft bump. Mipmaps
// keep the threads from shimmering as the observer moves back along the bridge.
function swatch(size, pixel) {
  const bits = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) bits.set(pixel(x, y), (y * size + x) * 4);
  const texture = new THREE.DataTexture(bits, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
const clothMap = swatch(128, (x, y) => {
  const warp = Math.cos((x * Math.PI) / 2),
    weft = Math.sin((y * Math.PI) / 2);
  const twill = ((x >> 2) + (y >> 2)) % 4 < 2 ? warp : weft;
  const flake = Math.sin(7.91 * x + 5.43 * y) * Math.cos(3.37 * x - 6.19 * y);
  const n = 227 + 12 * twill + 5 * flake + 4 * Math.sin(((x + y) * Math.PI) / 16);
  return [n, n + 1, n, 255];
});
clothMap.wrapS = clothMap.wrapT = THREE.RepeatWrapping;
clothMap.repeat.set(4, 2);
textile.map = clothMap;
textile.bumpMap = clothMap;
textile.bumpScale = 0.0009;
gusset.map = clothMap;
// Smoke is lighter on the viewing axis. The broad soft reflection near the rim
// remains visible even in the white room, which has no environment probe.
const visorMap = swatch(128, (x, y) => {
  const u = x / 127,
    v = y / 127;
  const side = Math.abs(2 * u - 1) ** 2.7;
  const streak = Math.exp(-((v - (0.87 - 0.2 * (2 * u - 1) ** 2)) ** 2) / 0.01) * (0.28 + 0.72 * side);
  const lift = 78 * streak + 26 * side;
  return [45 + lift, 61 + lift, 69 + lift, 105 + 90 * side + 46 * v + 10 * streak];
});
const visor = new THREE.MeshPhysicalMaterial({
  map: visorMap,
  roughness: 0.115,
  metalness: 0.09,
  clearcoat: 1,
  clearcoatRoughness: 0.085,
  transparent: true,
  depthWrite: false,
  side: THREE.FrontSide,
  envMapIntensity: 1.5,
});
const skinTones = [metal(0xb77f5c, 0.77), metal(0xd8a58a, 0.77)];

function joint(parent, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function place(parent, shape, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
  const mesh = new THREE.Mesh(shape, mat);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  parent.add(mesh);
  return mesh;
}
const oval = (p, m, x, y, z, sx, sy, sz) => place(p, sphere, m, x, y, z, sx, sy, sz);
const box = (p, m, x, y, z, sx, sy, sz) => place(p, block, m, x, y, z, sx, sy, sz);

// Sewn panels and kneepads follow shaped elliptical sections, not cylindrical sleeves.
function tailored(parent, mat, rings, depth) {
  const g = new THREE.LatheGeometry(
    rings.map(([y, r]) => new THREE.Vector2(r, y)),
    24,
  );
  return place(parent, g, mat, 0, 0, 0, 1, 1, depth);
}
function welt(parent, mat, points, radius = 0.004) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => v(...p)));
  const g = new THREE.TubeGeometry(path, Math.max(4, points.length * 3), radius, 6, false);
  return place(parent, g, mat, 0, 0, 0);
}
function ribbon(parent, points, width, mat) {
  const vertices = [],
    indices = [];
  points.forEach(([x, y, z], i) => {
    vertices.push(x - width * 0.5, y, z, x + width * 0.5, y, z);
    if (i) {
      const k = i * 2;
      indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(points.length * 4), 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  mat.side = THREE.DoubleSide;
  place(parent, geo, mat, 0, 0, 0);
}
function nameplate(role) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 68;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#253039';
  ctx.fillRect(0, 0, 256, 68);
  ctx.strokeStyle = '#788889';
  ctx.strokeRect(3, 3, 250, 62);
  ctx.fillStyle = '#eae9dc';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(role === 'pilot' ? 'PILOT' : 'COMMANDER', 13, 33);
  ctx.fillStyle = '#d79b60';
  ctx.font = '14px monospace';
  ctx.fillText('FLIGHT CREW   ' + (role === 'pilot' ? '02' : '01'), 13, 54);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.91 });
}
function compact(group) {
  // One draw per material on each moving joint. Re-use the same rigid shells
  // for the whole replay, including paused and backwards seeks.
  const bins = new Map();
  for (const child of [...group.children]) {
    if (!child.isMesh) continue;
    child.updateMatrix();
    const g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    g.applyMatrix4(child.matrix);
    if (!bins.has(child.material)) bins.set(child.material, []);
    bins.get(child.material).push(g);
    group.remove(child);
  }
  for (const [mat, geometries] of bins) {
    const g = mergeGeometries(geometries);
    geometries.forEach((part) => part.dispose());
    const m = new THREE.Mesh(g, mat);
    m.castShadow = !mat.transparent;
    m.receiveShadow = !mat.transparent;
    group.add(m);
  }
}

function helmet(parent, role) {
  const g = joint(parent, 0, 0.687, -0.012);
  const face = skinTones[role === 'pilot' ? 1 : 0];
  const upper = (a) => 0.72 - 0.22 * (Math.abs(a) / 1.17) ** 2;
  const lower = (a) => -0.38 + 0.17 * (Math.abs(a) / 1.17) ** 2;
  // The opaque composite shell has an actual opening around the face.
  function patch(a0, a1, bot, top, size, mat) {
    const p = [],
      uv = [],
      index = [];
    const cols = Math.ceil((a1 - a0) * 9),
      rows = 12;
    for (let y = 0; y <= rows; y++)
      for (let x = 0; x <= cols; x++) {
        const a = a0 + ((a1 - a0) * x) / cols;
        const lat = THREE.MathUtils.lerp(bot(a), top(a), y / rows);
        p.push(
          size * 0.161 * Math.cos(lat) * Math.sin(a),
          size * 0.181 * Math.sin(lat),
          size * 0.162 * Math.cos(lat) * Math.cos(a),
        );
        uv.push(x / cols, y / rows);
        if (x && y) {
          const k = y * (cols + 1) + x;
          index.push(k - cols - 2, k - cols - 1, k - 1, k - 1, k - cols - 1, k);
        }
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    place(g, geo, mat, 0, 0, 0);
  }
  patch(
    1.17,
    2 * Math.PI - 1.17,
    () => -1.56,
    () => 1.56,
    1,
    white,
  );
  patch(-1.17, 1.17, upper, () => 1.56, 1, white);
  patch(-1.17, 1.17, () => -1.56, lower, 1, white);
  patch(-1.17, 1.17, lower, (a) => lower(a) + 0.06, 1.006, gasket);
  patch(-1.17, 1.17, (a) => upper(a) - 0.065, upper, 1.006, gasket);
  patch(-1.17, 1.17, lower, upper, 1.013, visor);
  oval(g, gasket, 0, -0.01, -0.022, 0.124, 0.151, 0.123);
  const faceForm = tailored(
    g,
    face,
    [
      [-0.119, 0.022],
      [-0.106, 0.049],
      [-0.076, 0.07],
      [-0.036, 0.084],
      [0.002, 0.098],
      [0.039, 0.1],
      [0.079, 0.094],
      [0.112, 0.074],
      [0.128, 0.027],
    ],
    0.99,
  );
  faceForm.position.z = 0.034;
  oval(g, face, 0, 0.008, 0.127, 0.011, 0.031, 0.015);
  oval(g, face, 0, -0.014, 0.136, 0.014, 0.013, 0.015);
  welt(
    g,
    lips,
    [
      [-0.022, -0.051, 0.109],
      [-0.009, -0.049, 0.119],
      [0, -0.05, 0.122],
      [0.013, -0.049, 0.117],
      [0.02, -0.051, 0.112],
    ],
    0.0017,
  );
  for (const s of [-1, 1]) {
    oval(g, face, s * 0.009, -0.021, 0.134, 0.008, 0.006, 0.009);
    // Subdued lids and iris beneath the visor, with no exposed spherical eyeballs.
    const iris = oval(g, eyeInk, s * 0.038, 0.02, 0.126, 0.0045, 0.0031, 0.002);
    iris.rotation.y = s * 0.31;
    welt(
      g,
      eyeInk,
      [
        [s * 0.024, 0.018, 0.13],
        [s * 0.035, 0.023, 0.129],
        [s * 0.043, 0.023, 0.125],
        [s * 0.051, 0.019, 0.119],
      ],
      0.0019,
    );
    welt(
      g,
      face,
      [
        [s * 0.024, 0.017, 0.128],
        [s * 0.039, 0.015, 0.124],
        [s * 0.049, 0.019, 0.119],
      ],
      0.0021,
    );
    welt(
      g,
      brow,
      [
        [s * 0.022, 0.038, 0.13],
        [s * 0.035, 0.041, 0.129],
        [s * 0.048, 0.041, 0.124],
        [s * 0.061, 0.036, 0.115],
      ],
      0.0026,
    );
    oval(g, gasket, s * 0.152, 0.014, -0.008, 0.013, 0.037, 0.039);
    oval(g, satin, s * 0.164, 0.014, -0.008, 0.004, 0.018, 0.02);
    welt(
      g,
      stitching,
      [
        [s * 0.123, 0.11, 0.048],
        [s * 0.119, 0.101, 0.092],
        [s * 0.101, 0.108, 0.107],
      ],
      0.003,
    );
  }
  compact(g);
  return g;
}

export function createCrewMember(role) {
  const root = new THREE.Group();
  root.name = role === 'pilot' ? 'Flight crew · pilot' : 'Flight crew · commander';
  const torso = joint(root, 0, 0, 0);
  tailored(
    torso,
    textile,
    [
      [-0.09, 0.09],
      [-0.06, 0.157],
      [0.04, 0.169],
      [0.13, 0.151],
      [0.24, 0.159],
      [0.37, 0.199],
      [0.445, 0.208],
      [0.49, 0.165],
      [0.51, 0.087],
    ],
    0.73,
  );
  tailored(
    torso,
    gasket,
    [
      [0.494, 0.095],
      [0.511, 0.1],
      [0.538, 0.097],
      [0.552, 0.083],
    ],
    0.91,
  );
  const head = helmet(torso, role);
  for (const side of [-1, 1]) {
    const s = side;
    oval(torso, gusset, s * 0.152, 0.405, -0.025, 0.086, 0.083, 0.105);
    welt(torso, stitching, [
      [s * 0.175, 0.412, 0.08],
      [s * 0.13, 0.32, 0.102],
      [s * 0.133, 0.22, 0.081],
      [s * 0.119, 0.133, 0.074],
    ]);
    welt(torso, boot, [
      [s * 0.14, 0.462, 0.086],
      [s * 0.11, 0.411, 0.12],
      [s * 0.014, 0.387, 0.141],
    ]);
  }
  welt(
    torso,
    stitching,
    [
      [0, 0.383, 0.143],
      [0.018, 0.298, 0.121],
      [0.021, 0.18, 0.117],
      [0.021, 0.061, 0.124],
    ],
    0.004,
  );
  for (const s of [-1, 1]) {
    welt(
      torso,
      stitching,
      [
        [s * 0.013, 0.129, 0.112],
        [s * 0.06, 0.125, 0.106],
        [s * 0.111, 0.135, 0.079],
        [s * 0.145, 0.152, 0.041],
      ],
      0.0032,
    );
    welt(
      torso,
      stitching,
      [
        [s * 0.009, 0.031, 0.123],
        [s * 0.073, 0.04, 0.112],
        [s * 0.137, 0.069, 0.063],
        [s * 0.161, 0.088, 0.022],
      ],
      0.0031,
    );
    welt(
      torso,
      stitching,
      [
        [s * 0.158, 0.24, 0.023],
        [s * 0.161, 0.302, 0.056],
        [s * 0.175, 0.364, 0.068],
        [s * 0.184, 0.415, 0.067],
      ],
      0.0036,
    );
  }
  const tag = place(torso, new THREE.PlaneGeometry(0.107, 0.031), nameplate(role), -0.072, 0.335, 0.136);
  tag.rotation.y = -0.24;
  const restraints = joint(torso, 0, 0, 0);
  for (const s of [-1, 1]) {
    ribbon(
      restraints,
      [
        [s * 0.134, 0.468, 0.084],
        [s * 0.105, 0.402, 0.146],
        [s * 0.084, 0.29, 0.133],
        [s * 0.047, 0.119, 0.13],
        [s * 0.027, 0.046, 0.13],
      ],
      0.035,
      webbing,
    );
    ribbon(
      restraints,
      [
        [s * 0.156, 0.002, 0.06],
        [s * 0.119, 0.014, 0.11],
        [s * 0.036, 0.043, 0.132],
      ],
      0.037,
      webbing,
    );
  }
  box(restraints, satin, 0, 0.044, 0.141, 0.082, 0.052, 0.012);
  box(restraints, accent, 0, 0.044, 0.15, 0.046, 0.031, 0.008);
  compact(restraints);
  const arms = [],
    legs = [];
  for (const s of [-1, 1]) {
    const arm = joint(torso, s * 0.199, 0.421, -0.011);
    const elbow = joint(arm, 0, -0.263, 0);
    tailored(
      arm,
      textile,
      [
        [-0.265, 0.05],
        [-0.232, 0.054],
        [-0.16, 0.066],
        [-0.08, 0.077],
        [-0.025, 0.078],
        [0.029, 0.054],
        [0.045, 0.015],
      ],
      0.88,
    );
    oval(arm, gusset, s * 0.03, -0.023, -0.013, 0.057, 0.068, 0.069);
    oval(arm, stitching, s * 0.068, -0.111, 0, 0.008, 0.043, 0.042);
    oval(arm, role === 'pilot' ? slateBadge : amberBadge, s * 0.073, -0.111, 0, 0.007, 0.031, 0.03);
    tailored(
      elbow,
      textile,
      [
        [-0.235, 0.046],
        [-0.2, 0.048],
        [-0.105, 0.057],
        [-0.035, 0.06],
        [0.015, 0.05],
      ],
      0.92,
    );
    oval(elbow, gusset, 0, -0.025, -0.022, 0.058, 0.055, 0.042);
    for (let i = 0; i < 4; i++)
      welt(
        elbow,
        stitching,
        [
          [-0.039, -0.065 - i * 0.014, 0.033],
          [0, -0.059 - i * 0.014, 0.054],
          [0.04, -0.07 - i * 0.014, 0.033],
        ],
        0.0035,
      );
    welt(
      elbow,
      stitching,
      [
        [s * 0.046, -0.188, 0.015],
        [s * 0.049, -0.143, 0.019],
        [s * 0.045, -0.111, 0.029],
      ],
      0.003,
    );
    oval(elbow, boot, 0, -0.23, 0, 0.05, 0.034, 0.049);
    oval(elbow, gusset, 0, -0.27, 0.008, 0.042, 0.054, 0.038);
    for (let i = 0; i < 4; i++)
      oval(elbow, boot, (i - 1.5) * 0.015, -0.313 + 0.006 * Math.abs(i - 1.6), 0.017, 0.01, 0.036, 0.013);
    oval(elbow, boot, -s * 0.033, -0.279, 0.037, 0.014, 0.033, 0.014).rotation.x = 0.28;
    compact(arm);
    compact(elbow);
    arms.push({ arm, elbow, s });
    const hip = joint(root, s * 0.101, -0.035, 0),
      knee = joint(hip, 0, -0.398, 0);
    tailored(
      hip,
      textile,
      [
        [-0.398, 0.072],
        [-0.36, 0.079],
        [-0.27, 0.085],
        [-0.13, 0.091],
        [-0.063, 0.096],
        [0.032, 0.079],
      ],
      0.98,
    );
    welt(hip, stitching, [
      [s * 0.08, 0.007, 0],
      [s * 0.094, -0.13, -0.006],
      [s * 0.081, -0.29, -0.017],
      [s * 0.066, -0.37, 0],
    ]);
    if (s === 1) {
      oval(hip, gusset, s * 0.084, -0.161, 0.002, 0.021, 0.044, 0.043);
      oval(hip, satin, s * 0.101, -0.161, 0.004, 0.009, 0.029, 0.029);
      oval(hip, gasket, s * 0.108, -0.161, 0.005, 0.006, 0.018, 0.018);
    }
    oval(knee, gusset, 0, -0.012, 0.008, 0.072, 0.076, 0.07);
    tailored(
      knee,
      textile,
      [
        [-0.32, 0.053],
        [-0.28, 0.058],
        [-0.2, 0.077],
        [-0.09, 0.074],
        [-0.03, 0.068],
        [0.015, 0.059],
      ],
      0.91,
    );
    oval(knee, textile, 0, -0.018, 0.059, 0.058, 0.06, 0.025);
    for (let i = 0; i < 3; i++)
      welt(
        knee,
        stitching,
        [
          [-0.041, -0.08 - i * 0.019, 0.04],
          [0, -0.075 - i * 0.019, 0.067],
          [0.041, -0.08 - i * 0.019, 0.042],
        ],
        0.0034,
      );
    oval(knee, boot, 0, -0.315, 0.002, 0.061, 0.116, 0.065);
    const ankle = joint(knee, 0, -0.381, 0);
    oval(ankle, boot, 0, -0.017, 0.046, 0.069, 0.064, 0.127);
    oval(ankle, gasket, 0, -0.066, 0.05, 0.072, 0.016, 0.139);
    compact(hip);
    compact(knee);
    compact(ankle);
    legs.push({ hip, knee, ankle, s });
  }
  compact(torso);
  return {
    root,
    head,
    pose(p) {
      root.position.set(p.x, p.y, p.z);
      root.rotation.y = p.yaw;
      const cycle = p.strides * 2 * Math.PI;
      torso.rotation.x = -0.115 * p.sit + 0.025 * p.walking;
      torso.rotation.z = 0.016 * Math.sin(cycle) * p.walking;
      head.rotation.y = 0.07 * Math.sin(cycle * 0.5) * p.walking;
      head.rotation.x = -0.1 * p.buckle;
      for (const { arm, elbow, s } of arms) {
        const wave = Math.sin(cycle) * s * p.walking;
        arm.rotation.x = 0.37 * wave - 0.22 * p.sit - 0.57 * p.buckle;
        arm.rotation.z = s * (0.085 + 0.105 * p.sit - 0.28 * p.buckle);
        elbow.rotation.x = -0.13 - 0.085 * (1 + wave) - 0.97 * p.sit - 0.28 * p.buckle;
      }
      for (const { hip, knee, ankle, s } of legs) {
        const wave = s * Math.sin(cycle) * p.walking;
        hip.rotation.x = -0.46 * wave - 1.43 * p.sit;
        knee.rotation.x = Math.max(0, -wave) * 0.67 + 0.07 + 1.29 * p.sit;
        ankle.rotation.x = -(hip.rotation.x + knee.rotation.x) * (0.58 + 0.42 * p.sit);
      }
      restraints.visible = p.harness > 0.025;
      restraints.scale.y = 0.79 + 0.21 * p.harness;
      restraints.position.y = 0.099 * (1 - p.harness);
    },
  };
}
const slateBadge = metal(0x426475),
  amberBadge = metal(0xa77449);
const eyeInk = metal(0x624d41, 0.81),
  brow = metal(0x755341, 0.9);
