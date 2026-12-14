import { createPadTwo } from './pad-two.js';
import { padTwo } from './pad-two-layout.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cockpitWindow, createCockpit } from './cockpit.js';
import { crewHatch, flight5 } from './flight5-spec.js';
import { createTankFarm } from './environment.js';

const TAU = 2 * Math.PI;
const up = new THREE.Vector3(0, 1, 0);
const box = new THREE.BoxGeometry();
const tubes = new Map();
const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const polar = (r, y, a) => vec(r * Math.sin(a), y, r * Math.cos(a));
const hullRadius = flight5.diameterM / 2;
const mountHeight = 17;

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
function shell(profile, start = 0, span = TAU, sides = 72, textureMode = 'steel', opening) {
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
    // Keep both jambs at a constant tangential distance from their centreline
    // on a tapered hull. Rows above and below the opening share the same edges.
    const halfAngle = opening ? Math.asin(opening.half / Math.max(4, radius)) : 0;
    for (let i = 0; i <= sides; i++) {
      let angle = start + (span * i) / sides;
      if (opening) {
        const left = opening.azimuth - halfAngle, right = opening.azimuth + halfAngle;
        if (i <= 6) angle = THREE.MathUtils.lerp(start, left, i / 6);
        else if (i <= 22) angle = THREE.MathUtils.lerp(left, right, (i - 6) / 16);
        else angle = THREE.MathUtils.lerp(right, start + span, (i - 22) / (sides - 22));
      }
      vertices.push(radius * Math.sin(angle), h, radius * Math.cos(angle));
      normals.push(Math.sin(angle) / length, slope / length, Math.cos(angle) / length);
      uvs.push(
        textureMode === 'tiles' ? (angle * hullRadius) / 1.6 : angle / TAU,
        h / (textureMode === 'tiles' ? 1.6 : 14.64),
      );
      if (j > 0 && i > 0) {
        if (opening && i > 6 && i <= 22 && previous[1] >= opening.bottom && h <= opening.top) continue;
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

function gridFin(f, m, angle, version3, hingeY) {
  const P = (r, y, t) => polar(r, y, angle).add(vec(t * Math.cos(angle), 0, -t * Math.sin(angle)));
  if (version3) {
    // B22 rollout, NSF 01:01–01:08. The clipped corners and scalloped underside
    // are visible in profile. Cell spacing is illustrative, not a shop drawing.
    const rib = (x1, z1, x2, z2, thickness) => {
      const length = Math.hypot(x2 - x1, z2 - z1);
      const segments = 2 * Math.round(length / .42);
      const strip = new THREE.BoxGeometry(length, .52, thickness, segments);
      const vertices = strip.attributes.position;
      for (let i = 0; i < vertices.count; i++) {
        if (vertices.getY(i) > 0) continue;
        const column = Math.round((vertices.getX(i) / length + .5) * segments);
        vertices.setY(i, column % 2 ? -.35 : -.18);
      }
      strip.computeVertexNormals();
      const yaw = angle - Math.atan2(z2 - z1, x2 - x1);
      f.part(strip, m.dark, P(6.93 + (z1 + z2) / 2, hingeY, (x1 + x2) / 2),
        new THREE.Quaternion().setFromAxisAngle(up, yaw));
      strip.dispose();
    };
    // Diagonals clipped to an octagonal silhouette. Leave the cells open
    // to the sky instead of drawing a lattice texture across an opaque slab.
    const half = 2.04, bevel = 1.02, diagonal = 2 * half - bevel;
    for (const s of [-1, 1]) {
      rib(-bevel, s * half, bevel, s * half, .1);
      rib(s * half, -bevel, s * half, bevel, .1);
      for (let i = -7; i <= 7; i++) {
        const shift = i * diagonal / 7;
        const width = Math.min(diagonal, 2 * half - Math.abs(shift));
        const lo = (shift - width) / 2, hi = (shift + width) / 2;
        rib(lo, s * hi, hi, s * lo, Math.abs(i) === 7 ? .1 : .047);
      }
    }
    f.block(P(4.85, hingeY, 0), .68, .54, 1.22, m.dark, angle);
    return;
  }
  // Closely spaced square cells project past the hull on horizontal box frames.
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

function boosterModel(m, fins, version3) {
  const f = new Fabrication();
  const finAngles = version3 ? [Math.PI / 2, -Math.PI / 6, -5 * Math.PI / 6] : [0.3, 1.86, 3.44, 5];
  const hingeY = version3 ? 64.1 : 64.95;
  const upperSkin = version3 ? m.skin.clone() : m.skin;
  if (version3) {
    // Dotted seams around the upper rings and along the panels. Keep this
    // subtle at a distance by filtering the texture instead of adding studs.
    upperSkin.map = texture(512, 256, (x, y) => {
      const weld = y % 64 === 0 || x % 128 === 0;
      const dimple = x % 8 === 2 && y % 4 === 0;
      const steel = 193 + 6 * Math.sin(x * .11) + 4 * Math.cos(x * .27 + Math.floor(y / 64));
      const shade = steel - (weld ? 38 : dimple ? 70 : 0);
      return [shade, shade + 3, shade + 7];
    });
    upperSkin.map.repeat.set(2, 2);
    upperSkin.name = 'V3 upper barrel panels';
  }
  f.part(
    shell([
      [4.48, 1.05],
      [hullRadius, 14.6],
      [hullRadius, 20.2],
    ]),
    m.skin,
  );
  f.part(
    shell([
      [hullRadius, 20.2],
      [hullRadius, 57.4],
    ]),
    m.frost,
  );
  f.part(
    shell([
      [hullRadius, 57.4],
      [hullRadius, 67.65],
    ]),
    upperSkin,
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
  if (version3) {
    // The SpaceX B22 preflight photograph shows a bare silver dome, circular
    // fin collars, a corrugated belt and narrow strips along the upper barrel.
    const dome = Array.from({ length: 13 }, (_, j) => {
      const arc = j * Math.PI / 24;
      return [4.49 * Math.cos(arc), 67.55 + 1.97 * Math.sin(arc)];
    });
    const domeShell = shell(dome);
    // Reparameterize the cap along its arc instead of stretching the last
    // few millimetres of barrel texture over the whole centre of the dome.
    const rowSize = domeShell.attributes.uv.count / dome.length;
    for (let i = 0; i < domeShell.attributes.uv.count; i++) {
      domeShell.attributes.uv.setY(i, .25 * Math.floor(i / rowSize) / (dome.length - 1));
    }
    f.part(domeShell, upperSkin);
    domeShell.dispose();
    for (const angle of finAngles) {
      const orientation = new THREE.Quaternion().setFromUnitVectors(up, polar(1, 0, angle));
      for (const [r, depth, radius, finish] of [
        [4.48, .18, .72, m.rim], [4.6, .08, .6, m.black], [4.7, .14, .49, m.titanium],
      ]) {
        f.part(tube(32), finish, polar(r, hingeY, angle), orientation, vec(radius, depth, radius));
      }
      for (const side of [-1, 1]) {
        const a = angle + side * .24;
        f.beam(polar(4.46, 65.91, a), polar(4.55, 65.91, a), .27, m.rim, .27, true);
        f.beam(polar(4.55, 65.91, a), polar(4.57, 65.91, a), .16, m.titanium, .16, true);
      }
    }
    for (const a of [1.14, -2]) {
      f.block(polar(4.54, 64.51, a), .6, 1.92, .28, m.alloy, a);
      f.beam(polar(4.73, 45.85, a + .086), polar(4.73, 65.55, a + .086), .067, m.rim, .067, true);
      for (let h = 46.43; h < 65.6; h += 1.85)
        f.block(polar(4.64, h, a + .086), .19, .085, .33, m.titanium, a + .086);
    }
    for (const h of [44.52, 45.77, 65.84]) band(f, 4.516, h, .035, m.titanium);
    for (let i = 0; i < 112; i++) {
      const a = TAU * i / 112;
      f.block(polar(4.53, 45.14, a), .077, 1.23, .082, m.rim, a);
    }
  } else {
    f.part(
      shell([
        [4.48, 67.5],
        [3.9, 68.05],
        [2.65, 68.36],
        [0.01, 68.55],
      ]),
      m.titanium,
    );
  }
  const booster = f.build(version3 ? 'Super Heavy V3' : 'Super Heavy · Booster 12');
  const ring = new Fabrication();
  if (version3) {
    // The continuous V pattern, slim upper rim and forked dark strips under
    // the truss are also visible in the B19 close-up (NSF 06:00–06:12).
    const bays = 20, pitch = TAU / bays;
    const reducer = new THREE.CylinderGeometry(.11, .05, 1, 12);
    ring.part(shell([[4.48, 2.96], [4.53, 2.96], [4.53, 3.25], [4.42, 3.25], [4.42, 2.96]]), m.alloy);
    band(ring, 4.518, -.15, .09, m.rim);
    for (let i = 0; i < bays; i++) {
      const angle = pitch * i;
      ring.block(polar(4.5, -.28, angle), .35, .35, .17, m.dark, angle);
      for (const side of [-1, 1]) {
        const foot = polar(4.52, -.17, angle + side * .012);
        const tip = polar(4.46, 3.03, angle + side * (pitch / 2 - .009));
        const neck = foot.clone().lerp(tip, .22);
        const direction = new THREE.Quaternion().setFromUnitVectors(up, neck.clone().sub(foot).normalize());
        ring.part(reducer, m.rim, foot.clone().lerp(neck, .5), direction, vec(1, foot.distanceTo(neck), 1));
        ring.beam(neck, tip, .112, m.alloy, .112, true);
        const a = angle + side * .032;
        ring.block(polar(4.515, -.7, a), .063, .64, .07, m.dark, a);
      }
    }
    reducer.dispose();
  } else {
    band(ring, 4.525, 0.33, 0.7, m.skin);
    band(ring, 4.525, 2.93, 0.62, m.skin);
    for (let i = 0; i < 28; i++) {
      const a = (TAU * i) / 28;
      const tilt = i % 2 ? 0.05 : -0.05;
      ring.beam(polar(4.45, 0.46, a - tilt), polar(4.45, 2.83, a + tilt), 0.31, m.alloy, 0.3);
    }
  }
  const hotRing = ring.build(version3 ? 'Integrated vented interstage' : 'hot-stage-ring');
  hotRing.position.y = 67.75;
  booster.add(hotRing);
  Object.defineProperty(booster.userData, 'hotRing', { value: hotRing });
  for (const [i, angle] of finAngles.entries()) {
    const g = new Fabrication();
    gridFin(g, m, angle, version3, hingeY);
    const fin = jointAt(g.build('Grid fin ' + (i + 1)), polar(4.36, hingeY, angle));
    booster.add(fin);
    fins.push({ part: fin, axis: polar(1, 0, angle) });
  }
  booster.position.y = mountHeight;
  return booster;
}

const shipProfile = [
  [hullRadius, 0.25],
  [hullRadius, 27.8],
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
  [0, flight5.ship.heightM],
];

const tileEdge = 0.27, tileSpan = 3.02;
// Ship 42 meets the V3 interstage rim at local Y=0. The original Flight 5
// mesh starts slightly higher. Leave its profile and the cabin cutouts intact.
const ship42Profile = [[hullRadius, 0], ...shipProfile.slice(1).filter(([, y]) => y <= 44.5)];

// The front window and the opposite boarding door are actual hull openings:
// a camera or crew member crossing one never passes through an opaque face.
export function createShipHull(version3 = false) {
  const bodyProfile = version3 ? ship42Profile : shipProfile;
  function panel(start, span, sides, finish, opening) {
    const profile = bodyProfile.slice();
    for (const y of [opening.bottom, opening.top]) {
      const i = profile.findIndex((row) => row[1] > y);
      const [r0, h0] = profile[i - 1], [r1, h1] = profile[i];
      profile.splice(i, 0, [THREE.MathUtils.lerp(r0, r1, (y - h0) / (h1 - h0)), y]);
    }
    return shell(profile, start, span, sides, finish, opening);
  }
  return {
    steel: panel(tileEdge, TAU - tileSpan, 60, 'steel', cockpitWindow),
    tiles: panel(tileEdge - tileSpan, tileSpan, 48, 'tiles', crewHatch),
  };
}

// Both flaps on the vehicle present their tiled face to the same flow. The
// opposite faces remain steel, including when the hinge starts to fold.
function flap(f, m, polygon, angle) {
  const tangent = vec(Math.cos(angle), 0, -Math.sin(angle));
  const point = (r, y, t) => polar(r, y, angle).addScaledVector(tangent, t);
  const edges = polygon.map(([r, y]) => point(r, y, 0));
  const centre = edges.reduce((sum, p) => sum.add(p), vec(0, 0, 0)).divideScalar(edges.length);
  const windward = polar(1, 0, tileEdge - tileSpan / 2);

  for (const sign of [-1, 1]) {
    const tiled = sign * tangent.dot(windward) > 0;
    const ridge = centre.clone().addScaledVector(tangent, sign * 0.31);
    const vertices = [], uvs = [], indices = [];
    for (let i = 0; i < edges.length; i++) {
      const a = edges[i], b = edges[(i + 1) % edges.length];
      const start = vertices.length / 3;
      for (const p of sign > 0 ? [ridge, b, a] : [ridge, a, b]) {
        vertices.push(p.x, p.y, p.z);
        uvs.push(Math.hypot(p.x, p.z) / (tiled ? 1.6 : 14), p.y / (tiled ? 1.6 : 14.64));
      }
      indices.push(start, start + 1, start + 2);
    }
    const face = new THREE.BufferGeometry();
    face.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    face.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    face.setIndex(indices);
    face.computeVertexNormals();
    f.part(face, tiled ? m.tiles : m.skin);
  }
  for (let i = 0; i < edges.length; i++) {
    f.beam(edges[i], edges[(i + 1) % edges.length], 0.1, m.titanium, 0.14);
  }
}

function starshipModel(m, flapJoints, version3) {
  const f = new Fabrication();
  const hull = createShipHull(version3);
  if (version3) {
    // The low-angle tower view sees the back wall inside the skirt. Reverse
    // the winding there, keeping the centre open for the engine bells.
    f.part(shell([[4.44, 3.2], [4.44, 0], [4.5, 0]]), m.dark);
    // Ship 42's dark hood wraps around the rounded nose. Match each hull
    // panel's angular sampling at the join to keep the silhouette continuous.
    const shoulder = [ship42Profile.at(-1), [2.24, 45.1]];
    const crown = [shoulder[1], [1.88, 46.1], [1.29, 47.65], [0.8, 48.86],
      [0.46, 49.66], [0.34, 49.84], [0.21, 49.95], [0, 50]];
    for (const [start, span, segments, opening] of [
      [tileEdge, TAU - tileSpan, 60, cockpitWindow],
      [tileEdge - tileSpan, tileSpan, 48, crewHatch],
    ]) {
      f.part(shell(shoulder, start, span, segments, 'tiles', opening), m.black);
      f.part(shell(crown, start, span, segments, 'tiles', opening), m.tiles);
    }
  }
  f.part(hull.steel, m.skin);
  f.part(hull.tiles, m.tiles);
  f.cylinder(vec(0, 3.16, 0), 4.43, 0.14, m.black, 64);
  for (let i = 0; i < 3; i++) {
    const a = (TAU * i) / 3;
    nozzle(f, m, 1.1, 2.79, polar(2.8, 0.31, a));
    nozzle(f, m, 0.61, 2.35, polar(0.94, 0.75, a + Math.PI / 3));
  }
  // Ship 42 in profile and in the post-catch road footage. The sweep and
  // offsets are visual estimates. Heights are local to the unscaled mesh.
  const lower = version3 ? [
    [4.32, 0.63],
    [7.84, 0.51],
    [7.89, 5.92],
    [7.66, 7.59],
    [5.17, 13.27],
    [4.32, 14.33],
  ] : [
    [4.28, 1.05],
    [8.53, 0.52],
    [8.55, 3.74],
    [7.68, 6.25],
    [5.55, 11.9],
    [4.3, 14.6],
  ];
  const upper = version3 ? [
    [3.51, 39.97],
    [6.17, 39.09],
    [6.05, 40.41],
    [5.66, 41.19],
    [2.49, 45.79],
    [1.66, 46.49],
  ] : [
    [4.18, 34.55],
    [6.73, 34.2],
    [6.66, 35.85],
    [5.84, 38.22],
    [3.44, 42.72],
    [3.05, 44.14],
  ];
  for (const a of [tileEdge, tileEdge - tileSpan + TAU]) {
    for (const [blade, isForward] of [
      [lower, false],
      [upper, true],
    ]) {
      const panel = new Fabrication();
      // V3 carries the narrower forward flaps farther around the leeward side.
      const swept = isForward && version3;
      const finAngle = swept ? a + (a < Math.PI ? 0.34 : -0.34) : a;
      const finish = version3 ? { ...m, skin: isForward ? m.titanium : m.dark, titanium: m.black } : m;
      flap(panel, finish, blade, finAngle);
      const hinge = swept
        ? polar(...blade[0], finAngle)
        : polar(isForward ? 4.29 : 4.4, isForward ? 34.68 : 1.16, finAngle);
      const axis = swept
        ? polar(...blade.at(-1), finAngle).sub(hinge).normalize()
        : polar(isForward ? -1.17 : 0, isForward ? 8.1 : 1, finAngle).normalize();
      if (version3) {
        // The root fairing stays against the hull as the darker blade turns.
        const root = swept
          ? [[3.72, 39.46], [3.46, 40.8], [3.02, 42.7], [2.47, 44.5], [1.71, 46.49]]
          : [[4.48, 0.63], [4.48, 12.96], [4.39, 14.62]];
        for (let i = 1; i < root.length; i++) {
          const p = polar(...root[i - 1], finAngle);
          const q = polar(...root[i], finAngle);
          const radius = swept ? 0.24 : 0.33;
          f.beam(p, q, radius, m.dark, radius, true);
        }
        for (let i = 2; i < blade.length; i++) {
          panel.beam(polar(...blade[i - 1], finAngle), polar(...blade[i], finAngle), 0.11, m.black, 0.11, true);
        }
      }
      const part = jointAt(
        panel.build((isForward ? 'Forward' : 'Aft') + ' flap ' + (a < Math.PI ? 'A' : 'B')),
        hinge,
      );
      flapJoints.push({ part, axis, isForward, sign: a < Math.PI ? 1 : -1 });
    }
    if (version3) continue;
    f.beam(polar(4.4, 1.55, a), polar(4.4, 13.35, a), 0.47, m.titanium, 0.47, true);
    f.beam(polar(4.26, 35.1, a), polar(3.18, 42.65, a), 0.31, m.dark, 0.31, true);
    for (const h of [2.4, 5.9, 10.8]) f.block(polar(4.66, h, a), 0.83, 0.46, 0.51, m.dark, a);
  }
  if (!version3) flag(f, m, 0.86, 22.05);
  for (const h of version3 ? [4.1, 20.48, 29.12] : [4.1, 11.5, 24.9, 28.3]) {
    const geometry = shell(
      [
        [4.515, h],
        [4.515, h + 0.075],
      ],
      tileEdge,
      TAU - tileSpan,
      50,
    );
    f.part(geometry, m.titanium);
  }
  if (version3) {
    // Visible longitudinal strips flank the dispenser. The exact panel
    // spacing and surface details below are illustrative.
    for (const a of [1.53, 2.51]) {
      f.block(polar(4.505, 17.01, a), 0.44, 26.4, 0.14, m.titanium, a);
      f.block(polar(4.563, 17.01, a), 0.34, 26.4, 0.12, m.alloy, a);
      for (const h of [3.86, 6.4, 11.8, 17.2, 22.6, 28, 30.17]) {
        f.block(polar(4.596, h, a), 0.38, 0.06, 0.095, m.rim, a);
      }
    }
    // Dark patches on the upper barrel and the front shoulder. No internal
    // structure or function is inferred from the telephoto footage.
    for (const a of [1.17, 2.71]) {
      f.beam(polar(4.46, 30.63, a), polar(4.56, 30.63, a), 0.28, m.rim, 0.28, true);
      f.beam(polar(4.55, 30.63, a), polar(4.58, 30.63, a), 0.22, m.black, 0.22, true);
      f.block(polar(3.83, 38.55, a), 0.67, 0.63, 0.17, m.dark, a);
    }
    // Wrap the painted "42" strokes flush to the skin above the concept glazing.
    for (const line of [
      [[-0.17, 0.31], [-0.5, -0.08], [-0.05, -0.08]],
      [[-0.17, 0.31], [-0.17, -0.31]],
      [[0.06, 0.2], [0.14, 0.31], [0.38, 0.31], [0.46, 0.21], [0.46, 0.09],
        [0.06, -0.22], [0.06, -0.31], [0.5, -0.31]],
    ]) {
      for (let i = 1; i < line.length; i++) {
        const [x, y] = line[i - 1], [u, v] = line[i];
        const stroke = new THREE.PlaneGeometry(0.075, Math.hypot(u - x, v - y) + 0.04);
        stroke.rotateZ(-Math.atan2(u - x, v - y)).translate((x + u) / 2, (y + v) / 2, 0);
        const vertices = stroke.attributes.position;
        for (let j = 0; j < vertices.count; j++) {
          const h = vertices.getY(j);
          const p = polar(4.065 - 0.14 * h, 37.1 + h, 0.66 + vertices.getX(j) / 4.06);
          vertices.setXYZ(j, p.x, p.y, p.z);
        }
        stroke.computeVertexNormals();
        f.part(stroke, m.frost);
      }
    }
    // Keep the underside level with the tower's upper rail in the catch view.
    for (const side of [-1, 1]) {
      f.block(vec(0, padTwo.shipContact + 0.38, side * 4.14), 1.12, 0.64, 0.82, m.dark);
      f.block(vec(0, padTwo.shipContact + 0.12, side * 4.88), 0.95, 0.24, 0.91, m.rim);
    }
    // Follow the curvature of the steel skin around the horizontal dark slot.
    f.part(shell([[4.53, 29.48], [4.53, 30.12]], 1.71, 0.68, 20), m.rim);
    f.part(shell([[4.55, 29.59], [4.55, 30.01]], 1.73, 0.64, 20), m.black);
  } else {
    f.block(polar(4.49, 15.0, 1.31), 0.42, 24.0, 0.22, m.alloy, 1.31);
    for (let i = 0; i < 5; i++) {
      const a = 0.65 + i * 0.09;
      f.block(polar(4.512, 28.55, a), 0.22, 0.48, 0.057, m.dark, a);
    }
  }
  const ship = f.build(version3 ? 'Starship V3' : 'Starship · Ship 30');
  for (const joint of flapJoints) ship.add(joint.part);
  ship.position.y = mountHeight + flight5.booster.heightM;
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

// Visible hoist sheaves and carriage guide wheels. The rope runs and wheel
// dimensions are a visual reconstruction of the launch-tower mechanisms.
function carriageHoist(f, m, side) {
  const x = towerX + 6.23, z = side * 3.68;
  const upper = 140.82, lower = 90.74, radius = 0.73;
  const wheelRim = new THREE.TorusGeometry(radius, 0.067, 6, 24);
  for (const y of [upper, lower]) {
    for (const offset of [-0.15, 0.15]) f.part(wheelRim, m.rim, vec(x, y, z + offset));
    for (let i = 0; i < 4; i++) {
      const dx = radius * Math.cos(i * Math.PI / 4);
      const dy = radius * Math.sin(i * Math.PI / 4);
      f.beam(vec(x - dx, y - dy, z), vec(x + dx, y + dy, z), 0.10, m.titanium, 0.16);
    }
    f.beam(vec(x, y, z - 0.45), vec(x, y, z + 0.45), 0.19, m.deck, 0.19, true);
    for (const offset of [-0.32, 0.32]) {
      f.beam(vec(x - 0.45, y - 1.46, z + offset), vec(x, y, z + offset), 0.18, m.frame);
    }
  }
  wheelRim.dispose();
  for (const dx of [-radius, radius]) {
    f.cylinder(vec(x + dx, (upper + lower) / 2, z), 0.045, upper - lower, m.dark, 8);
  }
  for (const y of [83.24, 89.73]) {
    const cx = towerX + 6.43, cz = side * 4.50;
    f.beam(vec(cx, y, cz - 0.29), vec(cx, y, cz + 0.29), 0.34, m.titanium, 0.34, true);
    f.beam(vec(cx, y, cz - 0.41), vec(cx, y, cz + 0.41), 0.13, m.rim, 0.13, true);
  }
}

function tower(f, m, tip) {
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
  const mast = (y) => vec(towerX - 3.7, y, -1.6);
  f.beam(mast(142.07), mast(tip - 1.7), 0.12, m.conduit, 0.12, true);
  f.beam(mast(tip - 1.7), mast(tip - 0.14), 0.056, m.rim, 0.056, true);
  for (const z of [-4.45, 4.45]) f.cylinder(vec(towerX + 4.9, 142.46, z), 0.18, 0.4, m.red, 8);
  f.cylinder(mast(tip - 0.135), 0.14, 0.27, m.red, 8);
  // The carriage rides the vertical rails on the vehicle-facing side.
  f.block(vec(towerX + 5.82, 86.47, 0), 2.05, 7.08, 10.92, m.deck);
  for (const side of [-1, 1]) {
    carriageHoist(f, m, side);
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

function createPadOne(m, towerHeight = flight5.tower.heightM) {
  const fixed = new Fabrication();
  mount(fixed, m);
  tower(fixed, m, towerHeight);
  const pad = fixed.build('Orbital Launch Mount and integration tower');
  const arms = [-1, 1].map((side) => ({ side, arm: catchArm(m, side) }));
  const umbilical = quickDisconnect(m);
  pad.add(...arms.map((item) => item.arm), umbilical);
  return { pad, arms, umbilical };
}

export function createHardware({ version3 = false, towerHeight } = {}) {
  const m = finishes();
  const { pad, arms, umbilical } = version3
    ? createPadTwo(Fabrication, handrail, m, towerHeight)
    : createPadOne(m, towerHeight);
  if (version3) createTankFarm(pad, true);
  const setArms = (fraction) => {
    const openness = THREE.MathUtils.clamp(fraction, 0, 1);
    for (const { arm, side } of arms) arm.rotation.y = -side * openness * (version3 ? 0.62 : 0.68);
  };
  const fins = [],
    flaps = [];
  const booster = boosterModel(m, fins, version3),
    ship = starshipModel(m, flaps, version3);
  const cockpit = createCockpit(shipProfile, new Fabrication());
  ship.add(cockpit.group);
  const ease = THREE.MathUtils.smoothstep;
  // Staged visual poses keep the same orientation after a pause, jump, or reverse seek.
  function setFlightPose(t, state) {
    umbilical.rotation.y = 1.13 * ease(t, -2.4, 0);
    const descent = state?.finActivity ?? ease(t, 224, 268) * (1 - ease(t, 406, 416));
    fins.forEach(({ part, axis }, index) => {
      const turn = 0.35 + 0.16 * Math.sin(t * 0.063 + index * 1.4);
      part.quaternion.setFromAxisAngle(axis, descent * turn * (index % 2 ? 1 : -1));
    });
    const entry = state?.flapActivity ?? ease(t, 2790, 2960) * (1 - ease(t, 3915, 3929));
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
