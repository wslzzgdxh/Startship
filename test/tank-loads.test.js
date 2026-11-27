import assert from 'node:assert/strict';
import test from 'node:test';
import { createReplayDynamics } from '../src/dynamics.js';
import { END, sample } from '../src/mission.js';

function straightFlight({ speed, engines, altitude = 1, dragScale = 1 }) {
  return createReplayDynamics({
    start: -4, separation: 30, catchTime: 48, end: 64,
    reference: (_stage, t) => [0, t, 0, 0],
    airState: (_stage, t) => ({ altitudeKm: altitude, speedKmh: 3.6 * speed(t) }),
    engineCount: engines,
  }, { dragScale });
}

test('a supported vehicle has zero translational acceleration with local gravity still present', () => {
  for (const [stage, time] of [['ship', -1], ['booster', 0], ['booster', 416], ['booster', 1500], ['ship', END]]) {
    const k = sample(time).dynamics[stage].liquidKinematics;
    assert.deepEqual(k.acceleration, [0, 0]);
    assert.equal(k.gravity[0], 0);
    assert.ok(Math.abs(k.gravity[1] + 9.80665) < 0.001);
  }
  const beforeContact = sample(416 - 0.0001).dynamics.booster.liquidKinematics.acceleration;
  assert.ok(Math.hypot(...beforeContact) < 0.001);
});

test('aligned powered ascent recovers the speed slope without applying gravity or drag twice', () => {
  const flight = straightFlight({ speed: t => 4 * t, engines: () => 1 });
  for (const t of [8, 10.25, 13.625]) {
    const d = flight('booster', t);
    assert.ok(d.dragAcceleration > 0);
    assert.ok(Math.abs(d.liquidKinematics.acceleration[0]) < 1e-12);
    assert.ok(Math.abs(d.liquidKinematics.acceleration[1] - 4) < 1e-12);
  }
});

test('coasting acceleration differs from gravity by exactly the aerodynamic force per unit mass', () => {
  for (const dragScale of [0, 1, 2]) {
    const flight = straightFlight({ speed: () => 180, engines: () => 0, dragScale });
    const d = flight('ship', 36.75);
    const { gravity, acceleration } = d.liquidKinematics;
    assert.ok(Math.abs(acceleration[0]) < 1e-12);
    assert.ok(Math.abs(acceleration[1] - gravity[1] + d.dragAcceleration) < 1e-12);
  }
  const k = sample(2000).dynamics.ship.liquidKinematics;
  assert.ok(Math.abs(k.gravity[1]) < 9.5);
  assert.ok(Math.hypot(k.acceleration[0], k.acceleration[1] - k.gravity[1]) < 0.001);
});

test('tank centres share translational motion while stacked and sample independent loads after separation', () => {
  for (const t of [4, 62.7, 160.99]) {
    const { booster, ship } = sample(t).dynamics;
    assert.deepEqual(booster.liquidKinematics, ship.liquidKinematics);
  }
  const { booster, ship } = sample(260).dynamics;
  assert.notDeepEqual(booster.liquidKinematics.acceleration, ship.liquidKinematics.acceleration);
  // A missing HUD channel must not give the liquids an impulse or NaN.
  for (const [stage, t] of [['ship',161.5], ['booster',177], ['booster',395], ['ship',602]]) {
    const { acceleration, gravity } = sample(t).dynamics[stage].liquidKinematics;
    assert.ok([...acceleration, ...gravity].every(Number.isFinite));
  }
});
