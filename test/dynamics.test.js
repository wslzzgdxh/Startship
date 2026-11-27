import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createReplayDynamics } from '../src/dynamics.js';
import { START, END, readoutAt, sample, setDynamicsOptions } from '../src/mission.js';

const stages = ['booster', 'ship'];
const staging = 161;
const caught = 416;
const defaults = { mode: 'model', dragScale: 1 };
afterEach(() => setDynamicsOptions(defaults));

function distance(a, b) {
  return Math.hypot(...a.map((value, i) => value - b[i]));
}

function attachedShip(frame) {
  const [x, y, z] = frame.booster;
  return [x - 71 * Math.sin(frame.boosterAngle), y + 71 * Math.cos(frame.boosterAngle), z];
}

test('stage propellant stays bounded and never increases throughout the flight', () => {
  let previous = sample(START).dynamics;
  for (let t = START; t <= END; t++) {
    const current = sample(t).dynamics;
    for (const stage of stages) {
      const { propellantFraction, massTonnes, dynamicPressureKPa, dragKN, angle, angularRate } = current[stage];
      assert.ok(propellantFraction >= 0 && propellantFraction <= 1, `${stage} fraction at ${t}`);
      assert.ok(propellantFraction <= previous[stage].propellantFraction + 1e-10, `${stage} refilled at ${t}`);
      assert.ok(Number.isFinite(massTonnes) && massTonnes > 0, `${stage} mass at ${t}`);
      assert.ok(Number.isFinite(dynamicPressureKPa) && dynamicPressureKPa >= 0, `${stage} pressure at ${t}`);
      assert.ok(Number.isFinite(dragKN) && dragKN >= 0, `${stage} drag at ${t}`);
      assert.ok(Number.isFinite(angle) && Number.isFinite(angularRate), `${stage} attitude at ${t}`);
    }
    previous = current;
  }
});

test('each stage consumes propellant while firing and holds its inventory while coasting', () => {
  for (const [stage, start, end, firing] of [
    ['booster', 30, 115, true],
    ['booster', 240, 375, false],
    ['booster', 395, 409, true],
    ['booster', caught + 1, END, false],
    ['ship', 250, 380, true],
    ['ship', 700, 3500, false],
    ['ship', 3922, 3935, true],
  ]) {
    const from = sample(start).dynamics[stage];
    const to = sample(end).dynamics[stage];
    const context = `${stage} ${start}–${end} s`;
    if (firing) {
      assert.ok(to.propellantFraction < from.propellantFraction, `fuel during burn: ${context}`);
      assert.ok(to.massTonnes < from.massTonnes, `mass during burn: ${context}`);
    } else {
      assert.equal(to.propellantFraction, from.propellantFraction, `fuel during coast: ${context}`);
      assert.equal(to.massTonnes, from.massTonnes, `mass during coast: ${context}`);
    }
  }
});

test('both vehicles share one rigid pose before staging and depart continuously', () => {
  for (const dragScale of [0, 1, 2]) {
    setDynamicsOptions({ mode: 'model', dragScale });
    for (const t of [START, 0, 30.25, 100, 155.7, staging - 0.001, staging]) {
      const frame = sample(t);
      assert.ok(distance(frame.ship, attachedShip(frame)) < 1e-7, `joint at ${t}`);
      assert.equal(frame.shipAngle, frame.boosterAngle);
    }
    const before = sample(staging - 0.001);
    const after = sample(staging + 0.001);
    assert.equal(before.dynamics.booster.massTonnes, before.dynamics.ship.massTonnes);
    assert.ok(Math.abs(before.dynamics.booster.massTonnes - before.dynamics.booster.ownMassTonnes
      - before.dynamics.ship.ownMassTonnes) < 1e-7);
    for (const stage of stages) {
      assert.equal(after.dynamics[stage].massTonnes, after.dynamics[stage].ownMassTonnes);
      assert.ok(distance(before[stage], after[stage]) < 0.1, `${stage} staging position`);
      assert.ok(Math.abs(before[stage + 'Angle'] - after[stage + 'Angle']) < 0.002, `${stage} staging angle`);
      assert.ok(Math.abs(before.dynamics[stage].angularRate - after.dynamics[stage].angularRate) < 0.002,
        `${stage} staging angular velocity`);
    }
    const detached = sample(staging + 30);
    assert.ok(distance(detached.ship, attachedShip(detached)) > 10);
    assert.ok(Math.abs(detached.shipAngle - detached.boosterAngle) > 0.3);
  }
});

test('modelled attitude rotates the vehicle and the body turns continuously', () => {
  const angles = [170, 175, 180].map((t) => sample(t).boosterAngle);
  assert.ok(Math.max(...angles) - Math.min(...angles) > 0.1);
  for (const [stage, t] of [['booster', 175], ['ship', 3925]]) {
    const frame = sample(t);
    assert.equal(frame[stage + 'Angle'], frame.dynamics[stage].angle);
    const dt = 0.001;
    const rate = (sample(t + dt)[stage + 'Angle'] - sample(t - dt)[stage + 'Angle']) / (2 * dt);
    assert.ok(Math.abs(rate) > 0.001);
    assert.ok(Math.abs(frame.dynamics[stage].angularRate - rate) < 0.001);
  }
});

test('changing atmospheric drag changes along-track progress and rendered position', () => {
  const frames = [0, 1, 2].map((dragScale) => {
    setDynamicsOptions({ mode: 'model', dragScale });
    return sample(60);
  });
  const [vacuum, nominal, doubled] = frames.map((frame) => frame.dynamics.booster);
  assert.equal(vacuum.dragKN, 0);
  assert.equal(vacuum.dragAcceleration, 0);
  assert.ok(nominal.dragKN > 0 && doubled.dragKN > nominal.dragKN);
  assert.ok(Math.abs(nominal.dragAcceleration - nominal.dragKN / nominal.massTonnes) < 1e-8);
  assert.ok(nominal.dynamicPressureKPa > 0);
  assert.ok(nominal.trackTime < vacuum.trackTime && doubled.trackTime < nominal.trackTime);
  assert.ok(distance(frames[0].booster, frames[1].booster) > 0.001);
  assert.ok(distance(frames[1].booster, frames[2].booster) > 0.001);
  assert.ok(Math.abs(frames[0].boosterAngle - frames[1].boosterAngle) > 1e-5);
});

test('consuming mass alters both motion and attitude under the same airspeed and engine history', () => {
  const scenario = {
    start: -5, end: 150, separation: 60, catchTime: 95,
    reference: (_stage, t) => [t, 2 * t, 0, -0.2],
    airState: (_stage, t) => ({ altitudeKm: 2, speedKmh: Math.max(0, t) * 6 }),
    engineCount: (stage, t) => stage === 'booster' && t >= 0 && t < 60 ? 20 : 0,
  };
  const fullMass = createReplayDynamics(scenario, { consumptionScale: 0 })('booster', 40);
  const burning = createReplayDynamics(scenario, { consumptionScale: 1 })('booster', 40);
  assert.ok(burning.massTonnes < fullMass.massTonnes);
  assert.equal(burning.dynamicPressureKPa, fullMass.dynamicPressureKPa);
  assert.ok(burning.dragAcceleration > fullMass.dragAcceleration);
  assert.ok(burning.trackTime > fullMass.trackTime);
  assert.ok(Math.abs(burning.angle - fullMass.angle) > 1e-6);
});

test('dynamic pressure uses standard-atmosphere density from sea level through reentry', () => {
  const stateAt = createReplayDynamics({
    start: -5, end: 180, separation: 140, catchTime: 160,
    reference: (_stage, t) => [0, t, 0, 0],
    airState: (_stage, t) => ({ altitudeKm: Math.max(0, t - 10), speedKmh: 360 }),
    engineCount: () => 0,
  });
  for (const [altitude, density] of [[0, 1.225], [10, 0.4135], [80, 1.846e-5], [120, 2.22e-8]]) {
    const q = stateAt('booster', altitude + 10).dynamicPressureKPa;
    const expected = 0.5 * density * 100 ** 2 / 1000;
    assert.ok(Math.abs(q / expected - 1) < 0.001, 'dynamic pressure at ' + altitude + ' km');
  }
});

test('the pad, tower catch and splashdown remain fixed across drag settings', () => {
  for (const dragScale of [0, 1, 2]) {
    setDynamicsOptions({ mode: 'model', dragScale });
    assert.ok(distance(sample(START).booster, [0, 17, 0]) < 1e-7);
    const captured = sample(caught);
    assert.ok(distance(captured.booster, [0, 26, 0]) < 1e-7);
    assert.ok(Math.abs(captured.boosterAngle) < 1e-7);
    const end = sample(END);
    assert.deepEqual(end.booster, captured.booster);
    assert.equal(end.boosterAngle, captured.boosterAngle);
    assert.ok(distance(end.ship, [6500, 0, -900]) < 1e-7);
    assert.ok(Math.abs(end.shipAngle) < 1e-7);
    for (const [stage, t] of [['booster', caught], ['ship', END]]) {
      const before = sample(t - 0.001);
      const terminal = sample(t);
      assert.ok(distance(before[stage], terminal[stage]) < 0.05, `${stage} terminal position`);
      assert.ok(Math.abs(before[stage + 'Angle'] - terminal[stage + 'Angle']) < 0.001);
    }
  }
});

test('the returning booster leans both ways before settling parallel to the tower', () => {
  const radians = Math.PI / 180;
  for (const mode of ['model', 'reference']) {
    setDynamicsOptions({ mode, dragScale: 1 });
    const left = sample(405).boosterAngle;
    const right = sample(409).boosterAngle;
    const settling = sample(412).boosterAngle;
    // A positive Z rotation moves the top of the upright mesh toward negative X.
    assert.ok(left > 3 * radians, `${mode} positive tilt before the final counter-lean`);
    assert.ok(right < -3 * radians, `${mode} opposite tilt during tower approach`);
    assert.ok(settling > right && settling < 0, `${mode} still rotating toward the tower`);
    assert.ok(Math.abs(sample(414).boosterAngle) < 0.5 * radians);
    assert.equal(sample(caught).boosterAngle, 0);
  }
});

test('reference mode preserves the historical animation and switching back reproduces the model', () => {
  const model = sample(105);
  setDynamicsOptions({ mode: 'reference', dragScale: 1 });
  const reference = sample(105);
  assert.deepEqual(reference.booster, [362, 925, -28]);
  assert.equal(reference.boosterAngle, -0.47);
  assert.ok(distance(reference.ship, attachedShip(reference)) < 1e-7);
  assert.ok(distance(model.booster, reference.booster) > 0.001);
  setDynamicsOptions(defaults);
  assert.deepEqual(sample(105), model);
});

test('re-sampling a frozen time, seeking backward and restarting reproduce the same frame', () => {
  const times = [START, 41.75, staging - 0.1, staging + 0.1, 380, caught, 3112.125, END];
  const expected = times.map((t) => structuredClone(sample(t)));
  for (const i of [7, 1, 1, 5, 2, 4, 3, 0, 6, 7]) {
    assert.deepEqual(sample(times[i]), expected[i], `seeking to ${times[i]}`);
  }
  assert.deepEqual(sample(START - 100), expected[0]);
  assert.deepEqual(sample(END + 100), expected.at(-1));
});

test('HUD telemetry retains the transcribed values, shared readings and original gaps in every mode', () => {
  for (const [mode, dragScale] of [['reference', 1], ['model', 1], ['model', 2], ['model', 0]]) {
    setDynamicsOptions({ mode, dragScale });
    for (const [t, stage, altitude, speed, source] of [
      [30.8, 'ship', 2, 525, '组合体转录'],
      [161, 'ship', null, null, '转录缺测'],
      [177, 'booster', null, 4188, '直播转录'],
      [395, 'booster', 0, null, '直播转录'],
      [428, 'booster', null, null, '转录结束'],
      [602, 'ship', 161, null, '直播转录'],
      [END, 'ship', 0, 48, '直播转录'],
    ]) {
      const frame = sample(t);
      assert.deepEqual(readoutAt(t, stage), { altitude, speed, source });
      assert.equal(frame[stage + 'Alt'], altitude);
      assert.equal(frame[stage + 'Speed'], speed);
      assert.equal(frame[stage + 'Source'], source);
    }
  }
});
