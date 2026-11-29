import assert from 'node:assert/strict';
import test from 'node:test';
import { layouts, tankProfile } from '../src/tank-layout.js';
import { createVolumeSolver } from '../src/tank-volume.js';

const radius = 4.13, height = 22.6, cap = 1.8;
const solve = createVolumeSolver(radius, height, cap);

// Independent, body-fixed cross sections. Integrate their exact out-of-plane
// depth so an error in the normal-aligned volume solve is visible to this test.
function filledVolume(normal, modes, level, span, inwardFloor = false) {
  const stem = height / 2 - cap, steps = 340;
  let wet = 0, total = 0;
  for (let i = 0; i < steps; i++) {
    const y = height * ((i + 0.5) / steps - 0.5);
    const dome = Math.max(0, (inwardFloor ? y : Math.abs(y)) - stem) / cap;
    const r2 = radius ** 2 * (1 - dome ** 2);
    const floorDepth = (y + height / 2) / cap;
    const hole2 = inwardFloor && floorDepth < 1 ? radius ** 2 * (1 - floorDepth ** 2) : 0;
    const r = Math.sqrt(r2);
    for (let j = 0; j < steps; j++) {
      const x = r * (2 * (j + 0.5) / steps - 1);
      const weight = r * (Math.sqrt(Math.max(0, r2 - x * x)) - Math.sqrt(Math.max(0, hole2 - x * x)));
      const s = normal[1] * x - normal[0] * y;
      const phase = Math.PI * s / span;
      const wave = radius * (modes[0] * Math.sin(phase / 2) + modes[1] * Math.cos(phase));
      total += weight;
      if (normal[0] * x + normal[1] * y <= level + wave) wet += weight;
    }
  }
  return wet / total;
}

test('tank cutaway preserves volume and places its close-up on the fluid boundary through inversion', () => {
  for (const angle of [0, 0.6, Math.PI / 2 - 1e-8, 2.6, Math.PI, -1.45]) {
    const n = [Math.sin(angle), Math.cos(angle)], m = [0.12, -0.08];
    for (const fraction of [0.025, 0.285, 0.94]) {
      const { level, halfSpan, anchor: [x, y] } = solve(fraction, n, m);
      assert.ok(Math.abs(filledVolume(n, m, level, halfSpan) - fraction) < 0.0025,
        `independently integrated volume at angle ${angle}, fraction ${fraction}`);
      const depth = Math.max(0, Math.abs(y) - (height / 2 - cap)) / cap;
      assert.ok((x / radius) ** 2 + depth ** 2 <= 1 + 1e-8);
      const k = Math.PI * (n[1] * x - n[0] * y) / halfSpan;
      const elevation = n[0] * x + n[1] * y - level;
      assert.ok(Math.abs(elevation - radius * (m[0] * Math.sin(k / 2) + m[1] * Math.cos(k))) < 1e-8);
    }
  }
});

test('the surface of a quiet quarter tank follows the effective down direction', () => {
  const upright = solve(0.25, [0, 1], [0, 0]);
  const inverted = solve(0.25, [0, -1], [0, 0]);
  const sideways = solve(0.25, [1, 0], [0, 0]);
  assert.ok(upright.anchor[1] < -4);
  assert.ok(Math.abs(inverted.anchor[1] + upright.anchor[1]) < 1e-7);
  assert.ok(sideways.anchor[0] < -1 && Math.abs(sideways.anchor[1]) < 1e-7);
});

test('both booster vessels meet at one dome from the centre to the shoulder', () => {
  const [o0, o1] = layouts.booster.oxygen;
  const [m0, m1] = layouts.booster.methane;
  const oxygen = tankProfile(radius, o1 - o0, cap);
  const methane = tankProfile(radius, m1 - m0, cap, true);
  for (let k = 0; k <= 20; k++) {
    const [ro, yo] = oxygen.at(-1 - k);
    const [rm, ym] = methane[k];
    assert.ok(Math.abs(ro - rm) < 1e-12);
    assert.ok(Math.abs(yo + (o0 + o1) / 2 - ym - (m0 + m1) / 2) < 1e-12);
  }
});

test('methane volume and its surface anchor respect the inwardly dished floor', () => {
  const sample = createVolumeSolver(radius, height, cap, { inwardFloor: true });
  for (const angle of [0, 0.7, 1.57, -2.2, Math.PI]) {
    const n = [Math.sin(angle), Math.cos(angle)], modes = [0.03, -0.02];
    for (const fraction of [0.015, 0.41, 0.94]) {
      const { level, halfSpan, anchor: [x, y] } = sample(fraction, n, modes);
      const fill = filledVolume(n, modes, level, halfSpan, true);
      assert.ok(Math.abs(fill - fraction) < 0.003, `angle ${angle}, target ${fraction}, actual ${fill}`);
      const dome = cap * Math.sqrt(Math.max(0, 1 - (x / radius) ** 2));
      assert.ok(Math.abs(x) <= radius && y >= -height / 2 + dome && y <= height / 2 - cap + dome);
    }
  }
});
