import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const centreY = 34.45;
export const cockpitWindow = { half: 2, azimuth: 0.88, bottom: centreY - 2, top: centreY + 2 };
const v = (x, y, z) => new THREE.Vector3(x, y, z);

function finish(color, metalness = 0.1, roughness = 0.55, glow = 0.12) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    emissive: color,
    emissiveIntensity: glow,
  });
}

// The two working screens are display-only instruments driven by the same
// replay state as the mission HUD. Texture coordinates follow each seat's gaze.
function instrument(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 332;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
  const ink = '#d8f0ea',
    soft = '#8dabae',
    teal = '#7edcce';
  function text(str, x, y, size, color = ink, align = 'left') {
    ctx.font = '600 ' + size + 'px "Barlow",system-ui,sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(str, x, y);
  }
  function stroke(x, y, x2, y2, color, width = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  let last = '';
  function update(t, state, localUp) {
    const seconds = Math.floor(Math.abs(t));
    const pitch = Math.round(THREE.MathUtils.radToDeg(state.shipAngle));
    const key =
      kind === 'attitude'
        ? [Math.round(t * 4), pitch, state.shipEngines].join('/')
        : [Math.sign(t), seconds, state.shipAlt, state.shipSpeed].join('/');
    if (key === last) return;
    last = key;
    ctx.fillStyle = '#0c1b20';
    ctx.fillRect(0, 0, 640, 332);
    text(kind === 'attitude' ? 'FLIGHT DIRECTOR' : 'FLIGHT DATA', 22, 41, 26);
    ctx.fillStyle = teal;
    ctx.fillRect(531, 23, 8, 8);
    text('REPLAY', 622, 33, 18, teal, 'right');
    stroke(22, 57, 618, 57, '#486069', 2);
    if (kind === 'attitude') {
      const cx = 145,
        cy = 191,
        r = 105;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#275263';
      ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      // In the seat frame screen right is -X, the glazing is toward +Z.
      // Project world up to rotate the apparent horizon as the cabin rolls.
      ctx.translate(cx, cy);
      ctx.rotate(Math.atan2(-localUp.x, localUp.y));
      const horizon = Math.asin(THREE.MathUtils.clamp(localUp.z, -1, 1)) * r;
      ctx.fillStyle = '#4f4438';
      ctx.fillRect(-2 * r, horizon, 4 * r, 4 * r);
      stroke(-r, horizon, r, horizon, '#f2d9ad', 4);
      for (let i = -5; i <= 5; i++) {
        if (i === 0) continue;
        const w = i % 2 ? 14 : 26;
        stroke(-w, horizon + i * 21, w, horizon + i * 21, '#9aada8', 2);
      }
      ctx.restore();
      stroke(cx - 53, cy, cx - 10, cy, '#ffd89b', 5);
      stroke(cx + 10, cy, cx + 53, cy, '#ffd89b', 5);
      text('TILT FROM VERTICAL', 298, 124, 22, soft);
      text((pitch > 0 ? '+' : '') + pitch + '°', 294, 205, 76);
      text('RAPTORS ONLINE', 298, 265, 19, soft);
      text(String(state.shipEngines).padStart(2, '0') + ' / 06', 298, 302, 29, teal);
    } else {
      const print = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US'));
      text('ALTITUDE', 26, 104, 22, soft);
      text(print(state.shipAlt), 22, 175, 63);
      text('km', 26, 207, 21, teal);
      stroke(278, 77, 278, 211, '#3c535b', 2);
      text('VELOCITY', 309, 104, 22, soft);
      text(print(state.shipSpeed), 305, 175, 59);
      text('km/h', 309, 207, 21, teal);
      stroke(22, 234, 618, 234, '#486069', 2);
      text('MISSION ELAPSED', 25, 284, 20, soft);
      const clock = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
        .map((value) => String(value).padStart(2, '0'))
        .join(':');
      text((t < 0 ? '−' : '+') + clock, 615, 290, 41, ink, 'right');
    }
    texture.needsUpdate = true;
  }
  return { material, update };
}

function pressureGlass() {
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xafdce2,
    metalness: 0.12,
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.3,
    opacity: 0.1,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    const normalChunk = '#include <normal_fragment_begin>';
    shader.fragmentShader = shader.fragmentShader.replace(
      normalChunk,
      normalChunk +
        `
      float grazing = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      diffuseColor.a += 0.45 * pow(grazing, 2.6);
    `,
    );
  };
  return material;
}

export function createCockpit(profile, f) {
  const group = new THREE.Group();
  group.name = 'Crew deck · conceptual interior';
  group.rotation.y = cockpitWindow.azimuth;
  group.position.y = centreY;
  const pearl = finish(0xbabbb2, 0.12, 0.62);
  const slate = finish(0x42505a, 0.25, 0.64);
  const black = finish(0x202c33, 0.18, 0.65);
  const rubber = finish(0x182329, 0.04, 0.8);
  const alloy = finish(0x929f9d, 0.65, 0.28);
  const cloth = finish(0x566769, 0.02, 0.94);
  const belt = finish(0xba7951, 0.09, 0.85);
  const seam = finish(0x747c7d, 0.25, 0.73);
  const glazingEdge = finish(0x73aaa9, 0.38, 0.18);
  const strip = new THREE.MeshBasicMaterial({ color: 0xffefd1, toneMapped: false });
  const status = new THREE.MeshBasicMaterial({ color: 0x89cfbf, toneMapped: false });
  const b = (x, y, z, w, h, d, m) => f.block(v(x, y, z), w, h, d, m);
  const rawCushion = new RoundedBoxGeometry(1, 1, 1, 2, 0.16);
  const cushion = mergeVertices(rawCushion);
  rawCushion.dispose();
  const rounded = (x, y, z, w, h, d, m, angle = 0) =>
    f.part(
      cushion,
      m,
      v(x, y, z),
      angle ? new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), angle) : null,
      v(w, h, d),
    );

  // From inside to outside the opening has a flat pressure pane, a gasket,
  // a recessed return and a steel flange following the actual tapered hull.
  const paneZ = 3.39;
  const half = cockpitWindow.half;
  function hullDepth(x, y) {
    const h = y + centreY,
      i = profile.findIndex((p) => p[1] >= h);
    const [r0, h0] = profile[i - 1],
      [r1, h1] = profile[i];
    const r = THREE.MathUtils.lerp(r0, r1, (h - h0) / (h1 - h0));
    return Math.sqrt(r * r - x * x);
  }
  function returnStrip(edge, flange) {
    const p = [],
      indices = [];
    for (let k = 0; k <= 24; k++) {
      const t = k / 12 - 1;
      for (let j = 0; j < 2; j++) {
        const extent = flange ? half + j * 0.085 : half - (1 - j) * 0.105;
        const x = [t, 1, -t, -1][edge] * extent;
        const y = [1, -t, -1, t][edge] * extent;
        const z = flange || j === 1 ? hullDepth(x, y) + 0.028 : paneZ;
        p.push(x, y, z);
      }
      if (k) {
        const s = k * 2;
        indices.push(s - 2, s - 1, s, s, s - 1, s + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    // Supply UVs for the standard shared fabrication layout.
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
    const m = flange ? alloy : slate;
    m.side = THREE.DoubleSide;
    f.part(g, m);
    g.dispose();
  }
  for (let side = 0; side < 4; side++) {
    returnStrip(side, true);
    returnStrip(side, false);
  }
  for (const side of [-1, 1]) {
    b(0, side * 1.92, paneZ, 3.91, 0.105, 0.12, rubber);
    b(side * 1.92, 0, paneZ, 0.105, 3.9, 0.12, rubber);
    // Two edge catches reveal the pane thickness even face-on.
    for (const depth of [-0.036, 0.036]) {
      b(0, side * 1.866, paneZ + depth, 3.75, 0.018, 0.012, glazingEdge);
      b(side * 1.866, 0, paneZ + depth, 0.018, 3.75, 0.012, glazingEdge);
    }
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.53;
      b(x, side * 2.04, hullDepth(x, side * 2.04) + 0.046, 0.034, 0.034, 0.027, black);
    }
  }
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.82, 3.82), pressureGlass());
  pane.position.z = paneZ;
  pane.name = 'Square pressure glass';
  group.add(pane);

  // Side liners, floor, and overhead all stay inside the sloping outer shell.
  b(0, -1.94, 0.82, 4.22, 0.14, 5.2, slate);
  b(0, 1.95, 0.82, 4.18, 0.14, 5.2, pearl);
  b(0, 0, -1.8, 4.18, 3.91, 0.14, pearl);
  for (const side of [-1, 1]) {
    b(side * 2.06, 0, 0.82, 0.14, 3.9, 5.21, seam);
    b(side * 1.95, 0.92, 0.8, 0.12, 0.065, 4.91, slate);
    b(side * 1.92, 0.86, 0.86, 0.05, 0.032, 4.64, strip);
    b(side * 1.96, -1.43, 0.82, 0.16, 0.4, 5.1, black);
    // Soft-edged shell liners, inset ventilation registers and service catches.
    for (let i = 0; i < 4; i++) {
      const z = -1.09 + i * 1.27;
      rounded(side * 1.985, -0.17, z, 0.094, 2.08, 1.249, pearl);
      rounded(side * 1.987, 1.38, z, 0.085, 0.77, 1.249, pearl);
      rounded(side * 1.925, 0.42, z, 0.045, 0.32, 0.73, seam);
      for (let louver = 0; louver < 5; louver++)
        b(side * 1.899, 0.31 + louver * 0.053, z, 0.02, 0.021, 0.56, black);
      rounded(side * 1.921, -0.65, z + 0.36, 0.036, 0.17, 0.09, alloy);
      b(side * 1.9, -0.65, z + 0.36, 0.015, 0.073, 0.031, black);
      rounded(side * 1.35, 1.859, z, 0.94, 0.08, 1.245, pearl);
    }
    for (let z = -0.9; z < 1; z += 0.23) b(side * 1.96, -0.97, z, 0.06, 0.045, 0.12, black);
    b(side * 1.82, 1.78, 0.78, 0.1, 0.045, 4.55, strip);
    b(side * 1.79, -0.02, 0.07, 0.065, 0.065, 1.32, alloy);
    for (const z of [-0.57, 0.71]) b(side * 1.88, -0.02, z, 0.21, 0.064, 0.068, alloy);
    for (let i = 0; i < 4; i++) b(side * 1.45, -1.855, i * 0.92 - 1, 0.67, 0.02, 0.031, alloy);
  }
  // A sealed rear pressure hatch reads from the exterior as well as from a seat.
  rounded(0, -0.04, -1.69, 1.48, 2.85, 0.16, alloy);
  rounded(0, -0.04, -1.61, 1.38, 2.75, 0.11, rubber);
  rounded(0, -0.04, -1.55, 1.3, 2.68, 0.15, pearl);
  rounded(0, 0.61, -1.46, 0.56, 0.39, 0.057, slate);
  rounded(0, 0.61, -1.43, 0.46, 0.29, 0.028, black);
  b(0.43, -0.09, -1.45, 0.19, 0.052, 0.07, alloy);
  for (const x of [-1.35, 1.35]) {
    rounded(x, 0.63, -1.66, 0.73, 1.23, 0.21, slate);
    rounded(x, 0.63, -1.54, 0.62, 1.13, 0.1, seam);
    for (let i = 0; i < 7; i++) b(x, 0.38 + i * 0.082, -1.481, 0.46, 0.025, 0.012, black);
    b(x - 0.17, 1.04, -1.483, 0.074, 0.027, 0.02, status);
  }

  const stations = [
    { x: 0.78, z: 0.4, instrument: 'attitude' },
    { x: -0.78, z: 0.02, instrument: 'data' },
  ];
  const displays = [];
  const cube = new THREE.BoxGeometry();
  for (const st of stations) {
    const { x, z } = st;
    // Keep harnesses and the seat back behind the eye, including at wide FOV.
    rounded(x, -1.46, z, 0.57, 0.78, 0.57, black);
    b(x, -0.92, z, 0.76, 0.14, 0.68, alloy);
    rounded(x, -0.79, z + 0.04, 0.76, 0.24, 0.73, cloth);
    rounded(x, -0.25, z - 0.39, 0.89, 1.38, 0.21, black, -0.12);
    rounded(x, -0.25, z - 0.28, 0.73, 1.25, 0.19, cloth, -0.12);
    rounded(x, 0.49, z - 0.405, 0.55, 0.36, 0.27, cloth);
    for (const s of [-1, 1]) {
      rounded(x + s * 0.333, -0.27, z - 0.19, 0.16, 1.04, 0.235, cloth, -0.12);
      rounded(x + s * 0.235, 0.48, z - 0.34, 0.105, 0.29, 0.25, black);
      f.beam(v(x + s * 0.23, 0.27, z - 0.235), v(x + s * 0.071, -0.52, z - 0.11), 0.07, belt, 0.035);
      f.beam(v(x + s * 0.071, -0.52, z - 0.11), v(x + s * 0.325, -0.72, z + 0.0), 0.068, belt, 0.035);
      rounded(x + s * 0.46, -0.62, z + 0.055, 0.12, 0.12, 0.6, black);
      b(x + s * 0.46, -0.81, z - 0.1, 0.07, 0.32, 0.08, alloy);
    }
    rounded(x, -0.53, z - 0.076, 0.16, 0.097, 0.042, alloy);
    const panelZ = 2.0;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.63, Math.PI, 0, 'YXZ'));
    const bezel = v(x, -0.68, panelZ);
    f.part(cushion, black, bezel, q, v(1.46, 0.84, 0.105));
    // The back-shell heat spreader and stand are visible through the window.
    for (let i = 0; i < 11; i++) {
      const fin = v((i - 5) * 0.081, 0, -0.067)
        .applyQuaternion(q)
        .add(bezel);
      f.part(cushion, slate, fin, q, v(0.032, 0.41, 0.049));
    }
    const display = instrument(st.instrument);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 0.694), display.material);
    screen.name = st.instrument === 'attitude' ? 'Attitude display' : 'Flight data display';
    screen.position.copy(bezel).add(v(0, 0, 0.057).applyQuaternion(q));
    screen.quaternion.copy(q);
    group.add(screen);
    displays.push(display);
    rounded(x, -1.36, panelZ + 0.06, 0.46, 0.69, 0.39, slate);
    rounded(x, -1.77, panelZ + 0.06, 0.9, 0.17, 0.48, black);
    for (let i = 0; i < 6; i++) {
      const key = v(i * 0.171 - 0.426, -0.391, 0.061)
        .applyQuaternion(q)
        .add(bezel);
      f.part(cube, i === 0 ? status : slate, key, q, v(0.1, 0.025, 0.014));
    }
    const gripX = x + Math.sign(x) * 0.66;
    f.beam(v(gripX, -0.83, 1.06), v(gripX, -0.59, 0.99), 0.08, rubber, 0.1, true);
    b(gripX, -0.57, 0.99, 0.105, 0.1, 0.12, black);
  }
  cube.dispose();
  cushion.dispose();
  b(0, -1.41, 0.66, 0.36, 0.82, 2.24, black);
  for (let i = 0; i < 4; i++) b(0, -0.98, 0.28 + i * 0.27, 0.19, 0.035, 0.115, i === 0 ? status : slate);
  group.add(f.build('Pressure cabin, seats and flight consoles'));
  const downlight = new THREE.PointLight(0xffe7c5, 9, 6, 2);
  downlight.position.set(-0.49, 1.64, 1.08);
  group.add(downlight);

  group.updateMatrix();
  const rotation = new THREE.Quaternion();
  const localUp = new THREE.Vector3();
  function view(ex, ey, ez, tx, ty, tz) {
    return {
      eye: v(ex, ey, ez).applyMatrix4(group.matrix),
      target: v(tx, ty, tz).applyMatrix4(group.matrix),
      up: v(0, 1, 0),
    };
  }
  return {
    group,
    seats: {
      commander: view(0.78, 0.17, 0.4, 0.5, -0.23, 3.62),
      pilot: view(-0.78, 0.22, 0.02, -0.46, -0.22, 3.62),
    },
    exterior: view(0.82, 0.16, 12, 0, -0.03, 2),
    update(time, state) {
      group.getWorldQuaternion(rotation).invert();
      localUp.set(0, 1, 0).applyQuaternion(rotation);
      for (const display of displays) display.update(time, state, localUp);
    },
  };
}
