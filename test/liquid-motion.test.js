import test from 'node:test';
import assert from 'node:assert/strict';
import { layouts } from '../src/tank-layout.js';
import { createLiquidSampler } from '../src/liquid-motion.js';
import { sample, setDynamicsOptions } from '../src/mission.js';

const g = 9.80665;
function scene({ pitch = 0, acceleration = [0, 0], fraction = 0.6, attached = false } = {}) {
  function stage(mass) {
    return { ownMassTonnes: mass, propellantFraction: fraction,
      liquidKinematics: { gravity: [0, -g], acceleration } };
  }
  return { boosterAngle: pitch, shipAngle: pitch,
    dynamics: { mode: 'model', dragScale: 1, attached, booster: stage(100), ship: stage(50) } };
}
function close(actual, expected, tolerance = 1e-7) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${actual} ≈ ${expected} ± ${tolerance}`);
}
function checkNormal(surface, x, y, tolerance) {
  close(surface.normal[0], x, tolerance);
  close(surface.normal[1], y, tolerance);
}
const rad = deg => deg * Math.PI / 180;

test('a supported tilted or inverted tank has a horizontal surface in the world frame', () => {
  for (const pitch of [rad(30), -rad(80), rad(90), rad(179.99999), Math.PI]) {
    const liquid = createLiquidSampler(() => scene({ pitch }));
    const s = liquid('booster', 10).oxygen;
    checkNormal(s, Math.sin(pitch), Math.cos(pitch));
    close(s.effectiveGravity[0], -g * Math.sin(pitch));
    close(s.effectiveGravity[1], -g * Math.cos(pitch));
    close(s.surfaceSpeedMps, 0);
  }
});

test('a steady transverse acceleration settles to the analytical angle after the transient', () => {
  const liquid = createLiquidSampler(t => scene({ acceleration: t < 2 ? [0, 0] : [g, 0] }));
  const onset = liquid('ship', 2).methane;
  checkNormal(onset, 0, 1);
  const early = liquid('ship', 2.5).methane;
  assert.ok(early.normal[0] > 0 && early.normal[0] < Math.SQRT1_2);
  assert.ok(Math.abs(early.rates[0]) > 0.01);
  const settled = liquid('ship', 120).methane;
  checkNormal(settled, Math.SQRT1_2, Math.SQRT1_2, 1e-7);
  close(settled.surfaceSpeedMps, 0);
});

test('reversing the load moves liquid to the other end, and a nearly dry tank stays finite', () => {
  function reverse(fraction) {
    return createLiquidSampler(t => scene({ fraction, acceleration: [0, t >= 1 ? -2 * g : 0] }));
  }
  const liquid = reverse(0.6);
  checkNormal(liquid('booster', 1).methane, 0, 1);
  const crossing = liquid('booster', 2).methane;
  assert.ok(Math.abs(crossing.normal[0]) > 0.9);
  checkNormal(liquid('booster', 90).methane, 0, -1);
  const residual = reverse(1e-8)('booster', 90).methane;
  assert.ok([...residual.normal, ...residual.modes, ...residual.rates, residual.surfaceSpeedMps].every(Number.isFinite));
  assert.ok(residual.modes.every(x => Math.abs(x) < 1e-6));
});

test('zero effective gravity preserves the previous interface direction on long coasts', () => {
  const liquid = createLiquidSampler(t => scene({
    acceleration: t < 90 ? [g, 0] : [0, -g],
  }));
  const late = liquid('ship', 1500).oxygen;
  checkNormal(late, Math.SQRT1_2, Math.SQRT1_2);
  assert.equal(Math.hypot(...late.effectiveGravity), 0);
  const restored = liquid('ship', 2).oxygen;
  checkNormal(restored, Math.SQRT1_2, Math.SQRT1_2);
  assert.deepEqual(liquid('ship', 1500).oxygen, late);
});

test('turning motion produces opposite rotational increments at the two tank centres', () => {
  const liquid = createLiquidSampler(t => scene({
    acceleration: [0, -g], pitch: 0.05 * Math.max(0, t) ** 2,
  }));
  const { methane, oxygen } = liquid('booster', 1.5);
  assert.ok(methane.effectiveGravity[0] > 0 && oxygen.effectiveGravity[0] < 0);
  assert.ok(methane.effectiveGravity[1] > 0 && oxygen.effectiveGravity[1] < 0);
  const center = ([low, high]) => (low + high) / 2;
  const spacing = center(layouts.booster.methane) - center(layouts.booster.oxygen);
  close(methane.effectiveGravity[0] - oxygen.effectiveGravity[0], spacing * 0.1);
  assert.ok(methane.surfaceSpeedMps > 0.01);
  assert.ok(oxygen.surfaceSpeedMps > 0.01);
});

test('curved residual waves relax under surface tension in free fall without restoring world horizontal', () => {
  const liquid = createLiquidSampler(t => scene({
    acceleration: t <= 0 ? [0, 0] : t <= 1 ? [3, 0] : [0, -g],
  }), 0);
  const early = liquid('booster', 400).methane;
  const late = liquid('booster', 800).methane;
  assert.ok(Math.abs(early.modes[0]) > 0.01);
  assert.ok(Math.abs(late.modes[0]) < Math.abs(early.modes[0]));
  assert.ok(late.modes[0] * late.rates[0] < 0);
  assert.equal(Math.hypot(...late.effectiveGravity), 0);
  assert.ok(Math.abs(early.normal[0]) > 0.1);
  checkNormal(late, early.normal[0], early.normal[1]);
});

test('wave transport has inertial memory and its zero-mean modes redistribute the surface', () => {
  const liquid = createLiquidSampler(t => scene({
    acceleration: t > 0 && t < 1.5 ? [4, 0] : [0, 0],
    fraction: Math.max(0, 0.7 - 0.03 * Math.max(0, t)),
  }));
  const after = liquid('booster', 1.75);
  close(after.fraction, 0.7 - 1.75 * 0.03);
  const wave = after.methane;
  assert.ok(Math.abs(wave.modes[0]) > 0.001);
  assert.ok(Math.abs(wave.rates[0]) > 0.001);
  let integrated = 0, positive = 0, negative = 0;
  for (let i = 0; i < 100; i++) {
    const u = 2 * (i + 0.5) / 100 - 1;
    const d = wave.modes[0] * Math.sin(Math.PI / 2 * u) + wave.modes[1] * Math.cos(Math.PI * u);
    integrated += d;
    positive = Math.max(positive, d); negative = Math.min(negative, d);
  }
  close(integrated, 0);
  assert.ok(positive > 0.001 && negative < -0.001);
  const empty = liquid('booster', 30);
  assert.equal(empty.fraction, 0);
  assert.deepEqual(empty.methane.modes, [0, 0]);
  assert.deepEqual(empty.oxygen.rates, [0, 0]);
  assert.equal(empty.methane.surfaceSpeedMps, 0);
});

test('reverse seeks and paused samples reproduce both tanks under the current flight settings', () => {
  let reads = 0;
  const liquid = createLiquidSampler(t => { reads++; return sample(t); });
  const baseline = liquid('booster', 172.125);
  assert.equal(baseline.bodyAngle, sample(172.125).boosterAngle);
  assert.equal(baseline.fraction, sample(172.125).dynamics.booster.propellantFraction);
  const n = reads;
  const later = liquid('booster', 172.25);
  assert.equal(reads, n + 1);
  liquid('ship', 1453.25);
  liquid('booster', 413.75);
  liquid('booster', -10);
  assert.deepEqual(liquid('booster', 172.125), baseline);
  assert.deepEqual(liquid('booster', 172.25), later);
  try {
    setDynamicsOptions({ mode: 'reference', dragScale: 0 });
    const changed = liquid('booster', 172.125);
    assert.deepEqual(changed, createLiquidSampler(sample)('booster', 172.125));
    assert.notDeepEqual(changed.oxygen, baseline.oxygen);
  } finally {
    setDynamicsOptions({ mode: 'model', dragScale: 1 });
  }
  assert.deepEqual(liquid('booster', 172.125), baseline);
});

test('seeks outside the replay are bounded before advancing the liquid history', () => {
  const liquid = createLiquidSampler(sample, -10, 20);
  assert.deepEqual(liquid('booster', Infinity), liquid('booster', -10));
  assert.deepEqual(liquid('booster', -50), liquid('booster', -10));
  assert.deepEqual(liquid('booster', 99999), liquid('booster', 20));
});
