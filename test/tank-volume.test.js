import assert from 'node:assert/strict';
import test from 'node:test';
import { createVolumeSolver } from '../src/tank-volume.js';

const radius = 4.13, height = 22.6, cap = 1.8;
const solve = createVolumeSolver(radius, height, cap);

// Independent, body-fixed cross sections. Integrate their exact out-of-plane
// depth so an error in the normal-aligned volume solve is visible to this test.
function filledVolume(normal, modes, level, span) {
  const stem = height / 2 - cap, steps = 340;
  let wet = 0, total = 0;
  for (let i = 0; i < steps; i++) {
    const y = height * ((i + 0.5) / steps - 0.5);
    const dome = Math.max(0, Math.abs(y) - stem) / cap;
    const r2 = radius ** 2 * (1 - dome ** 2);
    const r = Math.sqrt(r2);
    for (let j = 0; j < steps; j++) {
      const x = r * (2 * (j + 0.5) / steps - 1);
      const weight = r * Math.sqrt(Math.max(0, r2 - x * x));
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
