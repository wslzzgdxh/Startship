import * as THREE from 'three';
import { padTwo as layout } from './pad-two-layout.js';

// Visual references, camera angles and limits are in docs/sources/footage.md.
// Static meshes are merged by surface finish, with the arms and service bridge
// kept in separate local frames so moving parts never rotate around the site.
const point = (x, y, z) => new THREE.Vector3(x, y, z);
const X = layout.towerX;
const rail = layout.railHeight;
const pivot = X + 8.6;
const half = 6.05;

// A solid panel with independently offset top and bottom rectangles.
function panel(f, m, low, high) {
  const shape = new THREE.BoxGeometry(1, 1, 1);
  const vertices = shape.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const [x, y, z, w, d] = vertices.getY(i) > 0 ? high : low;
    vertices.setXYZ(i, x + vertices.getX(i) * w, y, z + vertices.getZ(i) * d);
  }
  shape.computeVertexNormals();
  f.part(shape, m);
  shape.dispose();
}

function portal(f, m) {
  const top = layout.mountTop;
  f.block(point(0, 0.06, 0), 42, 0.16, 65, m.sand);
  f.block(point(0, 0.18, 0), 13, 0.14, 63, m.dark);
  // End view: the tapered cheeks and recessed lintel form a clear opening.
  // The exits point along Z, away from the tower and the enclosed service side.
  for (const s of [-1, 1]) {
    panel(f, m.sand, [s * 12.2, 0.22, 0, 11, 27], [s * 9.1, top - 0.55, 0, 5, 18]);
    for (let i = 0; i < 6; i++) {
      const y0 = 0.24 + i * 2.67,
        y1 = y0 + 2.62;
      const outer = (y) => 17.84 - 0.381 * y;
      panel(
        f,
        i % 3 === 0 ? m.facing : m.sand,
        [s * outer(y0), y0, 0, 0.23, 26.9 - y0 * 0.53],
        [s * outer(y1), y1, 0, 0.23, 26.9 - y1 * 0.53],
      );
    }
    f.block(point(s * 6.63, 4.5, 0), 0.18, 8.4, 22, m.titanium);
    f.block(point(s * 8.95, top - 0.4, 0), 5.46, 0.78, 18.3, m.deck);
    f.block(point(s * 5.55, top - 0.29, 0), 2.53, 0.58, 9.1, m.frame);
    // Visible housings on the upper corners, with a seam below each cap.
    for (const end of [-1, 1]) {
      const z = end * 7.5;
      panel(f, m.rim, [s * 7.5, top, z, 5.2, 3.35], [s * 6.8, top + 2.78, z * 0.94, 3.38, 2.92]);
      panel(
        f,
        m.facing,
        [s * 6.8, top + 2.82, z * 0.94, 3.42, 2.95],
        [s * 6.3, top + 4.27, z * 0.92, 2.38, 2.38],
      );
      f.block(point(s * 5.06, top + 1.63, z * 0.92), 0.42, 1.55, 1.42, m.dark);
      for (let j = 0; j < 3; j++) {
        const foot = point(s * (8.55 + j * 3.32), 0.2, end * 13.52);
        const upper = point(s * (7.47 + j * 1.68), top - 0.31, end * 9.16);
        f.beam(foot, upper, 0.12, m.titanium, 0.17);
      }
    }
    // The light-grey end panels leave a dark shaded opening underneath.
    const z = s * 8.61;
    f.block(point(0, 12.35, z), 13.5, 7.4, 1.42, m.facing);
    f.block(point(0, 8.61, z), 13.66, 0.46, 1.67, m.dark);
    f.block(point(0, 12.35, z + s * 0.729), 13.28, 0.045, 0.04, m.titanium);
    f.beam(point(-10.3, 16.14, z + s * 0.7), point(10.3, 16.14, z + s * 0.7), 0.61, m.titanium, 0.61, true);
    for (let j = -8; j <= 8; j++) {
      const x = j * 0.8;
      f.beam(point(x, 15.12, z + s * 0.73), point(x, 16.14, z + s * 1.12), 0.11, m.frame, 0.15);
    }
    for (const x of [-5, 5]) f.block(point(x, 8.23, z), 0.18, 0.32, 0.2, m.lamp);
    // Floor lining and the faceted, raised middle of the channel.
    panel(f, m.titanium, [0, 0.27, s * 6.1, 12.9, 12.18], [0, 3.28, s * 0.195, 12.9, 0.39]);
    for (const side of [-1, 1]) {
      panel(f, m.sand, [side * 9, 0.15, s * 18.8, 4.2, 16], [side * 8.6, 5.7, s * 12.8, 3, 3.7]);
    }
  }
}

function truss(f, m, tip, handrail) {
  const base = 10,
    crown = tip - 8,
    bays = 23;
  const tier = (crown - base) / bays;
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const at = (i, y) => point(X + corners[i][0] * half, y, corners[i][1] * half);
  panel(f, m.sand, [X, 0, 0, 19.3, 21], [X, base, 0, 13.8, 14.2]);
  for (let i = 0; i < 4; i++) {
    f.block(at(i, (base + crown) / 2), 1.12, crown - base + 1, 1.08, m.facing);
    f.block(at(i, base), 1.42, 0.84, 1.42, m.titanium);
  }
  // In the side views each repeated bay meets in a V over a horizontal deck.
  for (let k = 0; k < bays; k++) {
    const lo = base + k * tier,
      hi = lo + tier;
    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4;
      const mid = at(i, lo).lerp(at(next, lo), 0.5);
      f.beam(at(i, lo), at(next, lo), 0.29, m.brace, 0.36);
      for (const end of [i, next]) {
        f.beam(mid, at(end, hi - 0.23), 0.43, m.brace, 0.47);
        f.beam(mid, mid.clone().lerp(at(end, hi - 0.23), 0.23), 0.64, m.facing, 0.55);
      }
      f.block(mid, i % 2 ? 0.58 : 1.95, 0.64, i % 2 ? 1.95 : 0.58, m.facing);
    }
    // Shadowed interior landings, switchbacks and upright cable runs.
    f.block(point(X - 3.08, lo, 0), 4.55, 0.17, 11.58, m.deck);
    const start = point(X - 1, lo, k % 2 ? -4 : 4),
      end = point(X - 1, hi, -start.z);
    f.beam(start, end, 1.44, m.frame, 0.16);
    f.beam(start.add(point(0.74, 0.94, 0)), end.add(point(0.74, 0.94, 0)), 0.057, m.conduit);
    if (k % 2 === 0) f.block(point(X + 4.8, lo, -1), 1.25, 0.25, 9.2, m.deck);
  }
  for (let i = 0; i < 7; i++) {
    const y1 = i < 3 ? layout.serviceDeck : crown;
    f.cylinder(
      point(X + 1.4 + i * 0.52, (y1 + base) / 2, -4.5),
      i % 3 === 0 ? 0.32 : 0.19,
      y1 - base,
      m.titanium,
      10,
    );
  }
  for (const s of [-1, 1]) {
    f.block(point(X + 6.63, 73, s * 4.88), 0.48, 126, 0.62, m.deck);
    f.block(point(X + 6.94, 73, s * 4.88), 0.15, 126, 0.39, m.rim);
    for (const dx of [7.5, 8.22])
      f.cylinder(point(X + dx, (crown + rail) / 2, s * 4.95), 0.055, crown - rail, m.black, 8);
    f.block(point(X - 3.71, 73, s * 2.1), 2.44, 126, 1.3, m.deck);
  }
  // A clad lower face and open upper shaft replace the old all-height X lattice.
  for (let k = 0; k < 14; k++) {
    const z = -5.85 + 0.9 * k;
    const h = layout.serviceDeck - 15;
    f.block(point(X + 6.32, base + h / 2, z), 0.32, h, 0.877, k % 4 ? m.titanium : m.deck);
  }
  for (const side of [-1, 1]) {
    f.block(point(X + 4.73, 45.5, side * 6.13), 2.27, 71, 0.35, m.frame);
    for (let i = 0; i < 8; i++) f.block(point(X + 4.78, 12 + i * 9, side * 6.34), 2.62, 0.11, 0.11, m.dark);
  }
  // Projecting tower head with a ribbed face, open rear and roof railing.
  for (const y of [crown, tip - 1.35]) f.block(point(X + 1.42, y, 0), 16.38, 0.61, 13.54, m.deck);
  f.block(point(X + 5.34, tip - 4.65, 0), 8.04, 6.13, 13.22, m.frame);
  for (let j = -11; j <= 11; j++) {
    f.block(point(X + 9.45, tip - 4.65, j * 0.58), 0.19, 6.05, 0.14, m.titanium);
  }
  for (const s of [-1, 1]) {
    f.block(point(X - 5.97, tip - 4.62, s * 6), 1.16, 6.29, 1.14, m.facing);
    f.beam(point(X - 6, crown, s * 6), point(X + 1.37, tip - 1.63, s * 6), 0.6, m.brace);
    for (let i = 0; i < 13; i++)
      f.block(point(X + 1.6 + 0.62 * i, tip - 4.66, s * 6.68), 0.11, 6.15, 0.18, m.titanium);
    handrail(f, point(X - 6.57, tip - 1.04, s * 6.48), point(X + 9.38, tip - 1.04, s * 6.48), m);
    handrail(f, point(X + 1.4 + s * 8, tip - 1.04, -6.46), point(X + 1.4 + s * 8, tip - 1.04, 6.46), m);
    f.cylinder(point(X + 9.12, tip - 0.23, s * 6.3), 0.14, 0.41, m.red, 8);
  }
}

function carriage(f, m, handrail) {
  // Two walkways wrap the rail-side uprights. The large empty bays leave
  // the V-braces visible through the black frame in a side view.
  for (const y of [rail - 0.46, rail - 17.48, layout.serviceDeck - 0.68]) {
    for (const s of [-1, 1]) {
      const z = 7 * s;
      f.block(point(X + 3.91, y, z), 10.74, 0.28, 1.67, m.dark);
      handrail(f, point(X - 1.25, y + 0.14, z + 0.72 * s), point(X + 9.13, y + 0.14, z + 0.72 * s), m);
      f.beam(point(X - 1.44, y - 1, z), point(X + 9.1, y - 1, z), 0.21, m.dark);
      for (let j = 0; j < 7; j++) {
        const x = X - 1.4 + j * 1.5;
        f.beam(point(x, y - 0.99, z), point(x + 1.5, y, z), 0.14, m.dark);
        f.beam(point(x, y, z), point(x + 1.5, y - 0.99, z), 0.14, m.dark);
      }
    }
    f.block(point(X + 8.6, y, 0), 2.15, 0.42, 14.66, m.dark);
    f.beam(point(X + 9.45, y - 1, 7), point(X + 9.45, y - 1, -7), 0.2, m.deck);
  }
  for (const s of [-1, 1]) {
    f.block(point(pivot - 0.7, rail - 9, s * 5.64), 1.31, 17.6, 1.46, m.dark);
    f.cylinder(point(pivot, rail - 9, s * 5.69), 0.57, 17.85, m.titanium, 16);
    f.beam(point(pivot, rail - 0.46, s * 5.5), point(pivot, rail - 17.48, -s * 5.5), 0.48, m.dark);
    f.beam(
      point(pivot - 0.6, rail - 0.41, s * 5.68),
      point(pivot - 0.6, rail - 0.41, s * 4.51),
      0.8,
      m.deck,
      0.8,
      true,
    );
    for (const y of [rail - 1.25, rail - 16.99])
      f.cylinder(point(pivot, y, s * 5.67), 0.95, 0.72, m.frame, 16);
  }
}

function chopstick(f, m, side, handrail) {
  // Upper catwalk, stepped lower chord and the small underslung tip brace
  // seen from below the open arms. Coordinates are relative to the carriage.
  const at = (x, y, z = 0) => point(x, y, z * side);
  const span = 27.4;
  const nodes = [
    [0, -17.62],
    [8.6, -7.95],
    [11.4, -6.86],
    [16.8, -6.86],
    [22.15, -6.86],
    [24.7, -6.86],
    [span, -0.7],
  ];
  for (const z of [-0.83, 0.83]) {
    f.beam(at(0, -0.54, z), at(span, -0.54, z), 0.64, m.dark, 0.54);
    nodes.slice(0, -1).forEach(([x, y], i) => {
      const [bx, by] = nodes[i + 1];
      f.beam(at(x, y, z), at(bx, by, z), 0.42, m.dark, 0.42, true);
      f.beam(at(x, y, z), at(x, -0.54, z), 0.32, m.dark, 0.32, true);
      if (i < 4) f.beam(at(x, y, z), at(bx, -0.54, z), i === 0 ? 0.48 : 0.34, m.dark, 0.34, true);
    });
    f.beam(at(0, -0.66, z), at(8.6, -7.95, z), 0.35, m.dark, 0.35, true);
    f.beam(at(24.7, -6.86, z), at(24.7, -9.18, z), 0.16, m.dark);
    f.beam(at(24.7, -9.18, z), at(16.82, -6.86, z), 0.136, m.dark, 0.136, true);
    f.beam(at(24.7, -6.86, z), at(22.16, -0.54, z), 0.27, m.dark);
  }
  for (const [x, y] of nodes) f.beam(at(x, y, -0.83), at(x, y, 0.83), 0.29, m.dark);
  for (let k = 0; k < 18; k++) {
    const x = (span * k) / 18;
    f.beam(at(x, -0.7, -1), at(x, -0.7, 1), 0.14, m.deck);
    f.beam(at(x, -0.59, -0.9), at(x + span / 18, -0.59, 0.9), 0.1, m.brace);
  }
  f.block(at(span / 2, -0.28), span, 0.27, 2.04, m.deck);
  f.block(at(18.2, -0.075, -0.84), 15.8, 0.15, 0.71, m.titanium);
  handrail(f, at(1, -0.14, 1.04), at(10, -0.14, 1.04), m);
  for (const x of [17, 23.8]) {
    for (const dx of [-0.29, 0.29])
      f.beam(at(x + dx, -0.42, 1.11), at(x + dx, -6.87, 1.11), 0.058, m.titanium);
    for (let i = 0; i < 12; i++) f.block(at(x, -0.77 - i * 0.52, 1.12), 0.65, 0.053, 0.07, m.brace);
  }
  for (let i = 0; i < 24; i++) f.block(at(10.4 + i * 0.69, -0.11, 0.81), 0.11, 0.24, 0.35, m.titanium);
  f.block(at(span - 0.2, -0.41), 0.31, 0.68, 2.17, m.titanium);
  const arm = f.build(side > 0 ? 'Pad 2 south chopstick' : 'Pad 2 north chopstick');
  arm.position.set(pivot, rail, side * 5.76);
  return { arm, side };
}

function serviceBridge(f, m, handrail) {
  const length = 15.95;
  for (const s of [-1, 1]) {
    const z = s * 1.51;
    f.beam(point(0, 0, z), point(length, 0, z), 0.55, m.frame);
    f.beam(point(0, -6.12, z), point(8.2, -2.86, z), 0.44, m.dark);
    f.beam(point(8.2, -2.86, z), point(length, -2.86, z), 0.48, m.deck);
    for (let i = 0; i < 4; i++) {
      const a = (i * length) / 4,
        b = ((i + 1) * length) / 4,
        y = i >= 2 ? -2.86 : -6.12 + 1.63 * i;
      f.beam(point(a, 0, z), point(a, y, z), 0.26, m.deck);
      f.beam(point(a, y, z), point(b, 0, z), 0.29, m.dark);
    }
    for (let i = -1; i <= 1; i++)
      f.beam(
        point(0, -1.24, z * 0.55 + i * 0.45),
        point(length, -1.24, z * 0.55 + i * 0.45),
        0.18,
        m.conduit,
        0.18,
        true,
      );
    handrail(f, point(0, 0.23, z), point(length - 1, 0.23, z), m);
  }
  f.block(point(length / 2, 0.11, 0), length, 0.25, 3.13, m.deck);
  f.block(point(length - 0.5, -0.46, 0), 1.45, 3.11, 3.41, m.titanium);
  f.block(point(length + 0.21, -0.44, 0), 0.35, 2.17, 2.37, m.dark);
  const bridge = f.build('Pad 2 ship service bridge');
  bridge.position.set(X + 6.33, layout.serviceDeck, -2.62);
  return bridge;
}

export function createPadTwo(Fabrication, handrail, finishes, tip = layout.towerTip) {
  const facing = new THREE.MeshStandardMaterial({ color: 0xbabbb7, roughness: 0.74, metalness: 0.19 });
  facing.name = 'Pale cladding';
  const m = { ...finishes, facing };
  const f = new Fabrication();
  portal(f, m);
  truss(f, m, tip, handrail);
  carriage(f, m, handrail);
  const pad = f.build('Pad 2 tower and launch mount');
  const arms = [-1, 1].map((side) => chopstick(new Fabrication(), m, side, handrail));
  const umbilical = serviceBridge(new Fabrication(), m, handrail);
  pad.add(umbilical, ...arms.map((x) => x.arm));
  return { pad, arms, umbilical };
}
