import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cockpitWindow, createCockpit } from './cockpit.js';

const TAU = 2 * Math.PI;
const up = new THREE.Vector3(0, 1, 0);
const box = new THREE.BoxGeometry();
const tubes = new Map();
const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const polar = (r, y, a) => vec(r * Math.sin(a), y, r * Math.cos(a));

function tube(sides) {
  if (!tubes.has(sides)) tubes.set(sides, new THREE.CylinderGeometry(1, 1, 1, sides));
  return tubes.get(sides);
}

// Bake static details by finish so several hundred handrails and braces cost a few draws.
class Fabrication {
  constructor() {
    this.parts = new Map();
  }
  part(geometry, material, position, rotation, scale) {
    const clone = geometry.clone();
    if (scale) clone.scale(scale.x, scale.y, scale.z);
    if (rotation) clone.applyQuaternion(rotation);
    if (position) clone.translate(position.x, position.y, position.z);
    if (!this.parts.has(material)) this.parts.set(material, []);
    this.parts.get(material).push(clone);
  }
  block(p, w, h, d, m, yaw = 0) {
    this.part(box, m, p, yaw ? new THREE.Quaternion().setFromAxisAngle(up, yaw) : null, vec(w, h, d));
  }
  cylinder(p, radius, height, m, sides = 20) {
    this.part(tube(sides), m, p, null, vec(radius, height, radius));
  }
  beam(a, b, w, m, depth = w, round = false) {
    const axis = new THREE.Vector3().subVectors(b, a);
    const length = axis.length();
    if (length < 0.0001) return;
    const midpoint = new THREE.Vector3().lerpVectors(a, b, 0.5);
    const rotation = new THREE.Quaternion().setFromUnitVectors(up, axis.normalize());
    this.part(round ? tube(8) : box, m, midpoint, rotation, vec(w, length, depth));
  }
  build(name) {
    const group = new THREE.Group();
    group.name = name;
    for (const [material, geometries] of this.parts) {
      const compiled = mergeGeometries(geometries, false);
      const mesh = new THREE.Mesh(compiled, material);
      mesh.name = material.name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      compiled.computeBoundingSphere();
      group.add(mesh);
      geometries.forEach((g) => g.dispose());
    }
    return group;
  }
}

function texture(width, height, sample) {
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const value = sample(x, y);
      const i = (y * width + x) * 4;
      pixels[i] = value[0];
      pixels[i + 1] = value[1];
      pixels[i + 2] = value[2];
      pixels[i + 3] = 255;
    }
  }
  const out = new THREE.DataTexture(pixels, width, height);
  out.wrapS = out.wrapT = THREE.RepeatWrapping;
  out.colorSpace = THREE.SRGBColorSpace;
  out.minFilter = THREE.LinearMipmapLinearFilter;
  out.magFilter = THREE.LinearFilter;
  out.generateMipmaps = true;
  out.anisotropy = 4;
  out.needsUpdate = true;
  return out;
}

function finishes() {
  const material = (name, color, metalness, roughness, options = {}) => {
    const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...options });
    mat.name = name;
    return mat;
  };
  const hash = (x, y) => {
    const n = Math.sin(x * 127.1 + y * 311.7 + 74.3) * 43758.5453;
    return n - Math.floor(n);
  };
  const steelMap = texture(256, 128, (x, y) => {
    const band = Math.floor(y / 16);
    const seam = y % 16 === 0 ? -21 : y % 16 === 1 ? 10 : 0;
    const vertical = Math.abs(((x + band * 57) % 256) - 128) < 1 ? -13 : 0;
    const shade =
      211 +
      8 * Math.sin(band * 12.8) +
      7 * Math.sin(((x * TAU) / 256) * 3 + band * 0.15) +
      4 * Math.sin(((x * TAU) / 256) * 9) +
      seam +
      vertical +
      hash(x, y) * 5;
    return [shade, shade + 2, shade + 4];
  });
  // Longitudinal reflection streaks and slight rolling of the welded ring sections.
  const sheetNormal = texture(256, 128, (x, y) => {
    const u = (TAU * x) / 256,
      v = (TAU * y) / 128;
    const collar = Math.cos(8 * v + 0.11 * Math.sin(u * 3));
    const dx = 0.052 * Math.sin(8 * u + 0.32 * Math.sin(2 * v)) + 0.021 * Math.sin(19 * u + v);
    const dy = 0.047 * collar + 0.04 * Math.pow(collar, 7) + 0.011 * Math.sin(14 * v + 2 * u);
    return [(dx + 1) * 127.5, (dy + 1) * 127.5, 255];
  });
  sheetNormal.colorSpace = THREE.NoColorSpace;
  const tileMap = texture(128, 128, (x, y) => {
    // Staggered hexagons on the windward surface.
    const wy = y / 16,
      wx = x / 16;
    let d = 5,
      cellX = 0,
      cellY = 0;
    for (let row = Math.floor(wy) - 1; row <= Math.ceil(wy) + 1; row++) {
      const shift = (row & 1) * 0.5;
      const col = Math.round(wx - shift);
      const dx = Math.abs(wx - col - shift);
      const dy = Math.abs(wy - row) * 0.866;
      const dist = Math.max(dx, 0.5 * dx + 0.866 * dy);
      if (dist < d) {
        d = dist;
        cellX = (col + 8) % 8;
        cellY = (row + 8) % 8;
      }
    }
    const shade = (d > 0.465 ? 15 : 39 + 16 * hash(cellX, cellY)) + 4 * hash(x, y);
    return [shade, shade + 1, shade + 2];
  });
  return {
    skin: material('Welded stainless steel', 0xffffff, 0.79, 0.27, {
      map: steelMap,
      normalMap: sheetNormal,
    }),
    frost: material('Frosted stainless steel', 0xf2f3ec, 0.38, 0.46, {
      map: steelMap,
      normalMap: sheetNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
    }),
    alloy: material('Satin stainless steel', 0xbfc3c0, 0.68, 0.36),
    rim: material('Machined steel rims', 0xc8c7ba, 0.72, 0.34),
    titanium: material('Oxidized metal', 0x5f605b, 0.68, 0.4),
    dark: material('Graphite steel', 0x393b3a, 0.57, 0.46),
    black: material('Recesses and engine throats', 0x1c201f, 0.32, 0.68),
    tiles: material('Hexagonal heat shield', 0xffffff, 0.18, 0.81, { map: tileMap }),
    frame: material('Tower primary steel', 0x777770, 0.48, 0.54),
    brace: material('Tower diagonals', 0x929189, 0.55, 0.44),
    conduit: material('Utility pipework', 0xa9aaa2, 0.61, 0.39),
    sand: material('Pad concrete', 0x99958a, 0.04, 0.92),
    deck: material('Tower landings', 0x505458, 0.46, 0.64),
    yellow: material('Safety handrail', 0x99743b, 0.43, 0.53),
    red: material('Aviation warning lights', 0xf05b46, 0.08, 0.4, {
      emissive: 0xff3520,
      emissiveIntensity: 2,
    }),
    lamp: material('Work lights', 0xffe4b8, 0, 0.4, { emissive: 0xffc88d, emissiveIntensity: 1.9 }),
    blue: material('Flag canton', 0x253747, 0.2, 0.5),
    redPaint: material('Flag stripes', 0x9e4638, 0.2, 0.5),
  };
}

// Angular surface with height-based UVs, even along a tapered nose.
function shell(profile, start = 0, span = TAU, sides = 72, textureMode = 'steel', aperture = false) {
  const vertices = [],
    normals = [],
    uvs = [],
    indices = [];
  for (let j = 0; j < profile.length; j++) {
    const [radius, h] = profile[j];
    const previous = profile[Math.max(0, j - 1)];
    const next = profile[Math.min(profile.length - 1, j + 1)];
    const slope = (previous[0] - next[0]) / (next[1] - previous[1] || 1);
    const length = Math.hypot(1, slope);
    for (let i = 0; i <= sides; i++) {
      let angle = start + (span * i) / sides;
      if (aperture) {
        // Fixed tangential width on the tapered hull gives a square opening
        // when seen head on. All rows share edges, including above and below it.
        const halfAngle = Math.asin(cockpitWindow.half / Math.max(4, radius));
        const left = cockpitWindow.azimuth - halfAngle, right = cockpitWindow.azimuth + halfAngle;
        if (i <= 6) angle = THREE.MathUtils.lerp(start, left, i / 6);
        else if (i <= 22) angle = THREE.MathUtils.lerp(left, right, (i - 6) / 16);
        else angle = THREE.MathUtils.lerp(right, start + span, (i - 22) / (sides - 22));
      }
      vertices.push(radius * Math.sin(angle), h, radius * Math.cos(angle));
      normals.push(Math.sin(angle) / length, slope / length, Math.cos(angle) / length);
      uvs.push(
        textureMode === 'tiles' ? (angle * 4.5) / 1.6 : angle / TAU,
        h / (textureMode === 'tiles' ? 1.6 : 14.64),
      );
      if (j > 0 && i > 0) {
        if (aperture && i > 6 && i <= 22 && previous[1] >= cockpitWindow.bottom && h <= cockpitWindow.top) continue;
        const k = j * (sides + 1) + i;
        indices.push(k - sides - 2, k - sides - 1, k, k - sides - 2, k, k - 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

function band(f, radius, h, thickness, material) {
  f.part(
    shell([
      [radius, h - thickness / 2],
      [radius, h + thickness / 2],
    ]),
    material,
  );
}

function nozzle(f, m, radius, height, position) {
  const profile = [
    [radius, 0],
    [radius * 0.91, height * 0.21],
    [radius * 0.65, height * 0.53],
    [radius * 0.43, height * 0.83],
    [radius * 0.41, height],
  ];
  f.part(shell(profile, 0, TAU, 20), m.titanium, position);
  // A reverse-wound inner bell stays hollow when inspected from below.
  const inner = profile.map(([r, h]) => [r * 0.95, h]);
  const inside = shell(inner, 0, TAU, 20);
  const index = inside.getIndex();
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    index.setX(i, index.getX(i + 1));
    index.setX(i + 1, a);
  }
  const normal = inside.getAttribute('normal');
  for (let i = 0; i < normal.count; i++)
    normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i));
  f.part(inside, m.black, position);
  f.part(
    shell(
      [
        [radius * 1.023, 0],
        [radius * 1.023, height * 0.05],
      ],
      0,
      TAU,
      20,
    ),
    m.rim,
    position,
  );
  f.cylinder(position.clone().add(vec(0, height, 0)), radius * 0.43, 0.07, m.black, 18);
  for (const t of [0.26, 0.58, 0.88]) {
    const r = radius * (1 - t * 0.65);
    f.part(
      shell(
        [
          [r, height * t],
          [r, height * t + 0.03],
        ],
        0,
        TAU,
        18,
      ),
      m.alloy,
      position,
    );
  }
}

function gridFin(f, m, angle) {
  // Closely spaced square cells project past the hull on horizontal box frames.
  const P = (r, y, t) => polar(r, y, angle).add(vec(t * Math.cos(angle), 0, -t * Math.sin(angle)));
  f.beam(P(4.18, 64.75, 0), P(5.6, 64.95, 0), 0.72, m.titanium, 0.72, true);
  const near = 5.0,
    far = 8.05,
    span = 1.62,
    y = 65.3;
  const L = (r, t, h = y) => P(r, h + (r - near) * 0.065, t);
  const corner = [
    L(near, -span),
    L(far - 0.4, -span),
    L(far, -span + 0.4),
    L(far, span - 0.4),
    L(far - 0.4, span),
    L(near, span),
  ];
  for (let i = 0; i < corner.length; i++)
    f.beam(corner[i], corner[(i + 1) % corner.length], 0.2, m.dark, 0.31);
  // Vertical metal webs make the lattice visible in raking light.
  for (let n = 1; n < 8; n++) {
    const r = near + ((far - near) * n) / 8;
    const t = span - Math.max(0, r - far + 0.4);
    f.block(L(r, 0), t * 2, 0.59, 0.066, m.dark, angle);
  }
  for (let n = 1; n < 9; n++) {
    const t = -span + (span * 2 * n) / 9;
    const end = far - Math.max(0, Math.abs(t) - span + 0.4);
    f.block(L((near + end) / 2, t), 0.065, 0.58, end - near, m.titanium, angle);
  }
}

function flag(f, m, angle, h) {
  const p = polar(4.515, h, angle);
  f.block(p, 1.58, 0.86, 0.045, m.alloy, angle);
  for (let i = 0; i < 7; i++) {
    const c = polar(4.55, h + 0.398 - i * 0.132, angle);
    f.block(c, 1.56, 0.066, 0.03, m.redPaint, angle);
  }
  const c = polar(4.575, h + 0.195, angle).add(vec(-0.44 * Math.cos(angle), 0, 0.44 * Math.sin(angle)));
  f.block(c, 0.66, 0.46, 0.035, m.blue, angle);
}

// Shift baked geometry into hinge-local coordinates without an extra transform per frame.
function jointAt(group, hinge) {
  for (const part of group.children) part.geometry.translate(-hinge.x, -hinge.y, -hinge.z);
  group.position.copy(hinge);
  return group;
}

function boosterModel(m, fins) {
  const f = new Fabrication();
  f.part(
    shell([
      [4.48, 1.05],
      [4.5, 14.6],
      [4.5, 20.2],
    ]),
    m.skin,
  );
  f.part(
    shell([
      [4.5, 20.2],
      [4.5, 57.4],
    ]),
    m.frost,
  );
  f.part(
    shell([
      [4.5, 57.4],
      [4.5, 67.65],
    ]),
    m.skin,
  );
  f.cylinder(vec(0, 1.91, 0), 4.46, 0.38, m.dark, 64);
  for (const [n, r, sz, rotation] of [
    [20, 3.71, 0.52, 0],
    [10, 2.25, 0.55, 0.12],
    [3, 0.86, 0.53, 0],
  ]) {
    for (let i = 0; i < n; i++) nozzle(f, m, sz, 1.42, polar(r, 0.05, rotation + (i * TAU) / n));
  }
  for (const h of [1.1, 2.55, 6.7, 14.6, 20.2, 57.4, 62.3, 67.5])
    band(f, 4.52, h, h < 3 ? 0.16 : 0.055, m.titanium);
  // Raceway covers, external lines, and their saddles.
  for (const a of [1.14, -2.0]) {
    f.block(polar(4.5, 35, a), 0.73, 57.3, 0.37, m.alloy, a);
    f.block(polar(4.71, 34.9, a), 0.07, 57.1, 0.07, m.rim, a);
    for (let h = 7.6; h < 64; h += 2.8) f.block(polar(4.73, h, a), 0.76, 0.08, 0.09, m.titanium, a);
  }
  for (const a of [0.73, 0.85, -1.1, -0.99]) {
    f.beam(polar(4.49, 5, a), polar(4.49, 16.7, a), 0.09, m.titanium, 0.09, true);
  }
  for (let i = 0; i < 18; i++) {
    const a = (TAU * i) / 18;
    f.block(polar(4.44, 2.17, a), 0.69, 1.62, 0.38, m.titanium, a);
    f.block(polar(4.65, 2.55, a), 0.38, 0.28, 0.06, m.black, a);
  }

  // Pins project over the contact surfaces of the catch arms.
  for (const side of [-1, 1]) {
    f.block(vec(0, 64.42, side * 4.61), 1.45, 0.75, 1.08, m.dark);
    f.block(vec(0, 64.14, side * 5.1), 1.12, 0.28, 0.82, m.rim);
  }
  flag(f, m, 0.1, 61.15);
  f.part(
    shell([
      [4.48, 67.5],
      [3.9, 68.05],
      [2.65, 68.36],
      [0.01, 68.55],
    ]),
    m.titanium,
  );
  const booster = f.build('Super Heavy · Booster 12');
  const ring = new Fabrication();
  band(ring, 4.525, 0.33, 0.7, m.skin);
  band(ring, 4.525, 2.93, 0.62, m.skin);
  for (let i = 0; i < 28; i++) {
    const a = (TAU * i) / 28;
    const tilt = i % 2 ? 0.05 : -0.05;
    ring.beam(polar(4.45, 0.46, a - tilt), polar(4.45, 2.83, a + tilt), 0.31, m.alloy, 0.3);
  }
  const hotRing = ring.build('hot-stage-ring');
  hotRing.position.y = 67.75;
  booster.add(hotRing);
  Object.defineProperty(booster.userData, 'hotRing', { value: hotRing });
  for (const [i, angle] of [0.3, 1.86, 3.44, 5].entries()) {
    const g = new Fabrication();
    gridFin(g, m, angle);
    const fin = jointAt(g.build('Grid fin ' + (i + 1)), polar(4.36, 64.95, angle));
    booster.add(fin);
    fins.push({ part: fin, axis: polar(1, 0, angle) });
  }
  booster.position.y = 17;
  return booster;
}

const shipProfile = [
  [4.5, 0.25],
  [4.5, 27.8],
  [4.49, 30.1],
  [4.44, 32.3],
  [4.32, 34.5],
  [4.12, 36.6],
  [3.83, 38.7],
  [3.45, 40.8],
  [2.99, 42.7],
  [2.45, 44.5],
  [1.88, 46.1],
  [1.25, 47.65],
  [0.66, 48.86],
  [0.23, 49.66],
  [0.08, 49.91],
  [0.0, 50],
];

function flap(f, m, polygon, angle, front) {
  const positions = [],
    normals = [],
    uvs = [],
    indices = [];
  const point = (r, y, t) => polar(r, y, angle).add(vec(t * Math.cos(angle), 0, -t * Math.sin(angle)));
  const coat = front ? m.skin : m.tiles;
  // Convex planform, tapered leading edges, with a shallow central stiffener.
  const centerR = polygon.reduce((s, p) => s + p[0], 0) / polygon.length;
  const centerH = polygon.reduce((s, p) => s + p[1], 0) / polygon.length;
  function triangle(a, b, c) {
    const start = positions.length / 3;
    const n = new THREE.Vector3()
      .crossVectors(new THREE.Vector3().subVectors(b, a), new THREE.Vector3().subVectors(c, a))
      .normalize();
    for (const p of [a, b, c]) {
      positions.push(p.x, p.y, p.z);
      normals.push(n.x, n.y, n.z);
      uvs.push(Math.hypot(p.x, p.z) / (front ? 14 : 1.6), p.y / (front ? 14.64 : 1.6));
    }
    indices.push(start, start + 1, start + 2);
  }
  for (let i = 0; i < polygon.length; i++) {
    const [r1, h1] = polygon[i],
      [r2, h2] = polygon[(i + 1) % polygon.length];
    const a = point(r1, h1, 0),
      b = point(r2, h2, 0);
    triangle(point(centerR, centerH, 0.31), b, a);
    triangle(point(centerR, centerH, -0.31), a, b);
    f.beam(a, b, 0.1, m.titanium, 0.14);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  f.part(geo, coat);
}

function starshipModel(m, flapJoints) {
  const f = new Fabrication();
  const divide = 0.27,
    tileSpan = 3.02;
  const steelProfile = shipProfile.slice();
  for (const h of [cockpitWindow.bottom, cockpitWindow.top]) {
    const i = steelProfile.findIndex((p) => p[1] > h);
    const [r0, h0] = steelProfile[i - 1], [r1, h1] = steelProfile[i];
    steelProfile.splice(i, 0, [THREE.MathUtils.lerp(r0, r1, (h - h0) / (h1 - h0)), h]);
  }
  f.part(shell(steelProfile, divide, TAU - tileSpan, 60, 'steel', true), m.skin);
  f.part(shell(shipProfile, divide - tileSpan, tileSpan, 48, 'tiles'), m.tiles);
  f.cylinder(vec(0, 3.16, 0), 4.43, 0.14, m.black, 64);
  for (let i = 0; i < 3; i++) {
    const a = (TAU * i) / 3;
    nozzle(f, m, 1.1, 2.79, polar(2.8, 0.31, a));
    nozzle(f, m, 0.61, 2.35, polar(0.94, 0.75, a + Math.PI / 3));
  }
  const lower = [
    [4.28, 1.05],
    [8.53, 0.52],
    [8.55, 3.74],
    [7.68, 6.25],
    [5.55, 11.9],
    [4.3, 14.6],
  ];
  const upper = [
    [4.18, 34.55],
    [6.73, 34.2],
    [6.66, 35.85],
    [5.84, 38.22],
    [3.44, 42.72],
    [3.05, 44.14],
  ];
  for (const a of [Math.PI * 0.54, Math.PI * 1.54]) {
    for (const [blade, isForward] of [
      [lower, false],
      [upper, true],
    ]) {
      const panel = new Fabrication();
      flap(panel, m, blade, a, a < Math.PI);
      const hinge = polar(isForward ? 4.29 : 4.4, isForward ? 34.68 : 1.16, a);
      const axis = polar(isForward ? -1.17 : 0, isForward ? 8.1 : 1, a).normalize();
      const part = jointAt(
        panel.build((isForward ? 'Forward' : 'Aft') + ' flap ' + (a < Math.PI ? 'A' : 'B')),
        hinge,
      );
      flapJoints.push({ part, axis, isForward, sign: a < Math.PI ? 1 : -1 });
    }
    f.beam(polar(4.4, 1.55, a), polar(4.4, 13.35, a), 0.47, m.titanium, 0.47, true);
    f.beam(polar(4.26, 35.1, a), polar(3.18, 42.65, a), 0.31, m.dark, 0.31, true);
    for (const h of [2.4, 5.9, 10.8]) f.block(polar(4.66, h, a), 0.83, 0.46, 0.51, m.dark, a);
  }
  flag(f, m, 0.86, 22.05);
  for (const h of [4.1, 11.5, 24.9, 28.3]) {
    const geometry = shell(
      [
        [4.515, h],
        [4.515, h + 0.075],
      ],
      divide,
      TAU - tileSpan,
      50,
    );
    f.part(geometry, m.titanium);
  }
  // Several access panels and the external raceway are visible on the leeward side.
  f.block(polar(4.49, 15.0, 1.31), 0.42, 24.0, 0.22, m.alloy, 1.31);
  for (let i = 0; i < 5; i++) {
    const a = 0.65 + i * 0.09;
    f.block(polar(4.512, 28.55, a), 0.22, 0.48, 0.057, m.dark, a);
  }
  const ship = f.build('Starship · Ship 30');
  for (const joint of flapJoints) ship.add(joint.part);
  ship.position.y = 88;
  return ship;
}

function handrail(f, a, b, m, safety = false) {
  const mat = safety ? m.yellow : m.brace;
  const rise = vec(0, 1.04, 0);
  f.beam(a.clone().add(rise), b.clone().add(rise), 0.055, mat);
  f.beam(a.clone().addScaledVector(rise, 0.49), b.clone().addScaledVector(rise, 0.49), 0.045, mat);
  const segments = Math.max(1, Math.ceil(a.distanceTo(b) / 2.2));
  for (let i = 0; i <= segments; i++) {
    const base = new THREE.Vector3().lerpVectors(a, b, i / segments);
    f.beam(base, base.clone().add(rise), 0.065, mat);
  }
}

function mount(f, m) {
  f.block(vec(0, 0.22, 0), 23.9, 0.44, 23.9, m.sand);
  f.block(vec(0, 0.59, 0), 13.6, 0.3, 13.6, m.titanium);
  // Visible rows of outlets show the extent of the water-cooled plate.
  for (let x = -5; x <= 5; x++) {
    for (let z = -5; z <= 5; z++) f.cylinder(vec(x * 1.1, 0.77, z * 1.1), 0.115, 0.03, m.black, 8);
  }
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6 + 0.19;
    const legBase = polar(9.1, 0.75, a),
      head = polar(7.45, 13.05, a);
    f.cylinder(legBase, 1.7, 0.67, m.sand, 12);
    f.beam(legBase, head, 1.11, m.frame, 1.11, true);
    const lowerLip = legBase.clone().lerp(head, 0.12);
    f.beam(legBase, lowerLip, 1.29, m.titanium, 1.29, true);
    f.block(polar(7.44, 13.7, a), 2.9, 2.16, 2.58, m.dark, a);
    f.beam(polar(8.54, 2.0, a + 0.11), polar(7.83, 12.5, a + 0.11), 0.205, m.conduit, 0.205, true);
    f.beam(polar(9.9, 0.52, a), polar(11, 0.52, a), 0.5, m.conduit, 0.5, true);
  }
  // An annular table leaves the engine cluster visible from beneath.
  const annulus = [
    [7.98, 13.25],
    [8.12, 13.56],
    [8.24, 15.6],
    [7.82, 16.86],
  ];
  f.part(shell(annulus), m.frame);
  const lip = new THREE.RingGeometry(4.99, 7.83, 72);
  lip.rotateX(-Math.PI / 2);
  f.part(lip, m.dark, vec(0, 16.86, 0));
  const lower = new THREE.RingGeometry(5.1, 8, 72);
  lower.rotateX(Math.PI / 2);
  f.part(lower, m.titanium, vec(0, 13.25, 0));
  band(f, 8.18, 14.1, 0.28, m.titanium);
  for (let i = 0; i < 24; i++) {
    const a = (TAU * i) / 24;
    f.block(polar(7.97, 15.07, a), 1.05, 1.42, 0.77, m.deck, a);
    f.block(polar(8.43, 15.15, a), 0.52, 0.42, 0.12, m.black, a);
    f.block(polar(5.04, 16.8, a), 0.55, 0.32, 1.19, m.titanium, a);
  }
  // Deluge feed pipes at the sides of the mount.
  for (const side of [-1, 1]) {
    const z = side * 8.62;
    f.beam(vec(-28, 1.15, z), vec(-9, 1.15, z), 0.48, m.conduit, 0.48, true);
    f.beam(vec(-9, 1.15, z), vec(-6.3, 1.15, side * 6.35), 0.48, m.conduit, 0.48, true);
    for (let x = -22; x <= -9; x += 2.7) {
      f.beam(vec(x, 1.15, z), vec(x + 0.17, 1.15, z), 0.55, m.titanium, 0.55, true);
    }
  }
}

const towerX = -19.0;
const halfTower = 5.3;

function tower(f, m) {
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([x, z]) => vec(towerX + x * halfTower, 0, z * halfTower));
  const at = (i, y) => vec(corners[i].x, y, corners[i].z);
  const base = 3.6,
    height = 138.6,
    bay = 15;
  f.block(vec(towerX, 0.57, 0), 14.55, 1.14, 14.55, m.sand);
  f.block(vec(towerX, 1.98, 0), 13.36, 2.13, 13.36, m.frame);
  for (let i = 0; i < 4; i++) {
    f.block(at(i, 70.66), 0.84, 135.88, 0.85, m.frame);
    f.block(at(i, 3.71), 1.83, 2.83, 1.83, m.deck);
    f.block(at(i, 4.22), 2.03, 0.35, 2.03, m.titanium);
    f.block(at(i, 138.48), 1.04, 1.77, 1.04, m.titanium);
    // Edge flanges catch highlights against the diagonal lattice.
    for (const dx of [-0.44, 0.44]) f.block(at(i, 71).add(vec(dx, 0, 0)), 0.14, 135.6, 1.01, m.brace);
  }
  for (let k = 0; k < 9; k++) {
    const lo = base + k * bay,
      hi = lo + bay;
    for (let face = 0; face < 4; face++) {
      const next = (face + 1) % 4;
      f.beam(at(face, lo), at(next, lo), 0.4, m.frame, 0.49);
      f.beam(at(face, hi - 0.53), at(next, hi - 0.53), 0.19, m.titanium, 0.29);
      f.beam(at(face, lo + 0.2), at(next, hi - 0.2), 0.47, m.brace);
      f.beam(at(next, lo + 0.2), at(face, hi - 0.2), 0.39, m.frame);
      const center = at(face, lo + bay / 2).lerp(at(next, lo + bay / 2), 0.5);
      f.block(center, face % 2 ? 0.67 : 1.04, 1.05, face % 2 ? 1.04 : 0.67, m.frame);
      f.beam(at(face, lo + bay / 2), center, 0.19, m.titanium);
    }
    // Open landings and a separate service/elevator shaft leave the truss transparent.
    f.block(vec(towerX - 3.8, hi - 0.13, 0), 2.85, 0.28, 10.35, m.deck);
    f.block(vec(towerX + 0.8, hi - 0.13, -4.15), 6.4, 0.28, 2.05, m.deck);
    handrail(f, vec(towerX - 2.37, hi, 5.1), vec(towerX - 2.37, hi, -3.12), m);
    if (k % 2 === 0) {
      f.block(vec(towerX + 1.25, hi - 0.08, 5.52), 6.23, 0.33, 1.31, m.deck);
      handrail(f, vec(towerX - 1.85, hi + 0.1, 6.13), vec(towerX + 4.35, hi + 0.1, 6.13), m, true);
      f.block(vec(towerX + 3.78, hi + 2.37, 5.48), 0.58, 0.18, 0.37, m.lamp);
    }
    for (let i = 0; i < 4; i++) {
      f.block(at(i, hi), 1.11, 0.6, 1.11, m.titanium);
    }
  }
  // The narrow switchback stair occupies two levels within each tower section.
  for (let flight = 0; flight < 18; flight++) {
    const baseY = base + flight * bay * 0.5;
    const fromZ = flight % 2 ? 3.86 : -3.86,
      toZ = -fromZ;
    const startX = towerX - (flight % 2 ? 1.63 : 0.28);
    for (const x of [startX - 0.52, startX + 0.52]) {
      f.beam(vec(x, baseY, fromZ), vec(x, baseY + bay * 0.5, toZ), 0.13, m.frame);
      f.beam(vec(x, baseY + 0.98, fromZ), vec(x, baseY + bay * 0.5 + 0.98, toZ), 0.055, m.brace);
    }
    for (let step = 0; step < 20; step++) {
      const t = step / 20;
      f.block(
        vec(startX, baseY + bay * 0.5 * t, THREE.MathUtils.lerp(fromZ, toZ, t)),
        1.14,
        0.085,
        0.43,
        m.deck,
      );
    }
    f.block(vec(towerX - 0.92, baseY + bay * 0.5, toZ), 2.64, 0.16, 1.16, m.deck);
  }
  for (const z of [-4.04, 4.04]) {
    for (let i = 0; i < 3; i++) {
      f.cylinder(vec(towerX + 5.98, 113.94, z + i * 0.23), 0.051, 48.54, m.titanium, 6);
    }
  }
  // Rear utility risers and exposed couplings.
  for (let i = 0; i < 6; i++) {
    const x = towerX - 3.55 + i * 1.03;
    const r = [0.5, 0.27, 0.35, 0.54, 0.27, 0.33][i];
    f.cylinder(vec(x, 63.6, -4.55), r, 121.9, i % 3 === 1 ? m.titanium : m.conduit, 12);
    for (let y = 8; y < 124; y += 12) {
      f.cylinder(vec(x, y, -4.55), r + 0.075, 0.26, m.titanium, 10);
    }
  }
  // Enclosed elevator, guide rails and sheave house.
  f.block(vec(towerX - 3.6, 69.8, -0.68), 2.3, 131.4, 2.65, m.deck);
  for (const x of [-4.82, -2.37]) {
    f.block(vec(towerX + x, 70.0, 0.81), 0.16, 131.8, 0.21, m.rim);
  }
  for (const z of [-4.5, 4.5]) {
    f.block(vec(towerX + 5.78, 69.8, z), 0.43, 131.8, 0.47, m.dark);
    f.block(vec(towerX + 6.0, 69.8, z), 0.18, 131.8, 0.21, m.rim);
  }
  for (let y = 5; y < 134; y += 3.7) {
    f.block(vec(towerX - 3.6, y, 0.7), 2.19, 0.16, 0.2, m.titanium);
  }
  f.block(vec(towerX, 139.05, 0), 12.45, 1.07, 12.37, m.deck);
  f.block(vec(towerX, 140.7, 0), 9.92, 2.4, 8.76, m.frame);
  f.block(vec(towerX, 142.08, 0), 11.15, 0.4, 9.55, m.brace);
  for (let i = 0; i < 8; i++)
    f.block(vec(towerX - 3.7 + i * 1.05, 140.75, 4.44), 0.54, 0.93, 0.13, m.dark);
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    handrail(f, at(i, 139.66), at(next, 139.66), m, true);
  }
  const mast = vec(towerX - 3.7, 142.07, -1.6);
  f.beam(mast, mast.clone().add(vec(0, 5.95, 0)), 0.12, m.conduit, 0.12, true);
  f.beam(
    mast.clone().add(vec(0, 5.25, 0)),
    mast.clone().add(vec(0, 9.02, 0)),
    0.056,
    m.rim,
    0.056,
    true,
  );
  for (const z of [-4.45, 4.45]) f.cylinder(vec(towerX + 4.9, 142.46, z), 0.18, 0.4, m.red, 8);
  f.cylinder(vec(towerX - 3.7, 151.15, -1.6), 0.14, 0.27, m.red, 8);
  // The carriage rides the vertical rails on the vehicle-facing side.
  f.block(vec(towerX + 5.82, 86.47, 0), 2.05, 7.08, 10.92, m.deck);
  for (const side of [-1, 1]) {
    f.block(vec(towerX + 6.53, 86.56, side * 4.8), 1.38, 8.02, 1.18, m.frame);
    f.cylinder(vec(towerX + 6.58, 86.96, side * 4.92), 0.79, 6.69, m.titanium, 12);
    f.beam(vec(towerX + 6.5, 87.03, side * 4.8), vec(towerX + 6.5, 82.92, -side * 4.8), 0.48, m.brace);
  }
}

function quickDisconnect(m) {
  const f = new Fabrication();
  const a = vec(towerX + 4.4, 96.0, -4.16),
    b = vec(-4.4, 96.0, -2.14);
  for (const offset of [-0.75, 0.75]) {
    const p = a.clone().add(vec(0, 0, offset)),
      q = b.clone().add(vec(0, 0, offset));
    f.beam(p, q, 0.46, m.brace);
    f.beam(p.clone().add(vec(0, 2.4, 0)), q.clone().add(vec(0, 2.4, 0)), 0.45, m.frame);
    for (let i = 0; i < 4; i++) {
      const left = p.clone().lerp(q, i / 4),
        right = p.clone().lerp(q, (i + 1) / 4);
      f.beam(left, right.clone().add(vec(0, 2.4, 0)), 0.22, m.brace);
    }
  }
  f.block(b.clone().add(vec(0, 1.07, 0)), 1.22, 2.57, 2.31, m.titanium);
  for (const offset of [-0.46, 0.0, 0.46]) {
    f.beam(
      a.clone().add(vec(0, 1.15, offset)),
      b.clone().add(vec(0, 1.15, offset)),
      0.15,
      m.conduit,
      0.15,
      true,
    );
  }
  return jointAt(f.build('Ship quick disconnect'), a);
}

function catchArm(m, side) {
  const f = new Fabrication();
  const length = 19.2;
  const inner = -side * 0.69,
    outer = side * 0.69;
  // Local origin is the carriage pin. The contact surface is y=90 in pad space.
  for (const z of [inner, outer]) {
    f.beam(vec(0, -0.24, z), vec(length, -0.24, z), 0.45, m.frame, 0.32);
    f.beam(vec(0, -4.45, z), vec(13.6, -2.02, z), 0.43, m.brace, 0.29);
    f.beam(vec(13.6, -2.02, z), vec(length, -0.49, z), 0.3, m.brace, 0.27);
    for (let i = 0; i < 7; i++) {
      const x = (i * length) / 7;
      const h = x <= 13.6 ? -4.45 + (2.43 * x) / 13.6 : -2.02 + (1.53 * (x - 13.6)) / 5.6;
      const end = ((i + 1) * length) / 7;
      f.beam(vec(x, -0.25, z), vec(x, h, z), 0.26, m.frame, 0.22);
      f.beam(vec(x, h, z), vec(end, -0.27, z), 0.27, m.brace, 0.22);
    }
  }
  f.block(vec(length / 2, -0.17, 0), length, 0.29, 1.83, m.deck);
  f.block(vec(length * 0.68, -0.028, -side * 0.46), length * 0.53, 0.18, 0.68, m.rim);
  handrail(f, vec(0, 0, outer), vec(8.4, 0, outer), m, true);
  for (let i = 0; i < 5; i++) {
    const x = 1 + i * 3.85;
    f.block(vec(x, -0.44, 0), 0.25, 0.44, 1.83, m.titanium);
  }
  f.cylinder(vec(0, -2, 0), 0.85, 4.9, m.titanium, 16);
  const arm = f.build(side > 0 ? 'Catch arm · south' : 'Catch arm · north');
  arm.position.set(towerX + 6.5, 90, side * 5.05);
  return arm;
}

export function createHardware() {
  const m = finishes();
  const fixed = new Fabrication();
  mount(fixed, m);
  tower(fixed, m);
  const pad = fixed.build('Orbital Launch Mount and integration tower');
  const arms = [-1, 1].map((side) => ({ side, arm: catchArm(m, side) }));
  pad.add(...arms.map((item) => item.arm));
  const setArms = (fraction) => {
    const openness = THREE.MathUtils.clamp(fraction, 0, 1);
    for (const { arm, side } of arms) arm.rotation.y = -side * openness * 0.68;
  };
  const umbilical = quickDisconnect(m);
  pad.add(umbilical);
  const fins = [],
    flaps = [];
  const booster = boosterModel(m, fins),
    ship = starshipModel(m, flaps);
  const cockpit = createCockpit(shipProfile, new Fabrication());
  ship.add(cockpit.group);
  const ease = THREE.MathUtils.smoothstep;
  // Staged visual poses keep the same orientation after a pause, jump, or reverse seek.
  function setFlightPose(t) {
    umbilical.rotation.y = 1.13 * ease(t, -2.4, 0);
    const descent = ease(t, 224, 268) * (1 - ease(t, 406, 416));
    fins.forEach(({ part, axis }, index) => {
      const turn = 0.35 + 0.16 * Math.sin(t * 0.063 + index * 1.4);
      part.quaternion.setFromAxisAngle(axis, descent * turn * (index % 2 ? 1 : -1));
    });
    const entry = ease(t, 2790, 2960) * (1 - ease(t, 3915, 3929));
    for (const { part, axis, isForward, sign } of flaps) {
      const flex = isForward ? 0.48 + 0.12 * Math.sin(t * 0.032) : 0.72 + 0.15 * Math.sin(t * 0.027);
      part.quaternion.setFromAxisAngle(axis, sign * entry * flex);
    }
  }
  setArms(1);
  setFlightPose(-10);
  return { pad, booster, ship, cockpit, setArms, setFlightPose };
}

// Standalone illustrative cargo support for the exhibit. Flight 5 carried no such display model.
export function createPayloadRack() {
  const m = finishes();
  const f = new Fabrication();
  const hx = 2.23,
    hz = 1.82;
  for (const x of [-hx, hx]) {
    for (const z of [-hz, hz]) {
      f.block(vec(x, 2.84, z), 0.16, 5.5, 0.18, m.alloy);
      f.block(vec(x, 0.13, z), 0.49, 0.26, 0.49, m.titanium);
      f.block(vec(x, 5.56, z), 0.3, 0.23, 0.31, m.yellow);
    }
  }
  const levels = [0.35, 2.11, 3.85, 5.52];
  for (const [i, y] of levels.entries()) {
    for (const x of [-hx, hx]) {
      f.block(vec(x, y, 0), 0.24, 0.19, 2 * hz, m.frame);
      if (i < levels.length - 1) f.beam(vec(x, y, -hz), vec(x, levels[i + 1], hz), 0.074, m.brace);
    }
    for (const z of [-hz, hz]) f.block(vec(0, y, z), 2 * hx + 0.16, 0.19, 0.19, m.titanium);
    if (i === levels.length - 1) continue;
    f.beam(vec(-hx, y, -hz), vec(hx, levels[i + 1], -hz), 0.068, m.brace);
    f.beam(vec(hx, y, -hz), vec(-hx, levels[i + 1], -hz), 0.068, m.brace);
    for (const x of [-1.52, 0, 1.52]) {
      f.block(vec(x, y + 0.03, 0), 0.25, 0.13, 2 * hz, m.dark);
      f.block(vec(x, y + 0.114, 0), 0.12, 0.055, 2 * hz, m.rim);
      f.block(vec(x, y + 0.13, hz - 0.12), 0.29, 0.21, 0.2, m.yellow);
    }
  }
  return f.build('Illustrative cargo rack');
}
