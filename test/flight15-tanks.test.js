import test from 'node:test';
import assert from 'node:assert/strict';
import { flight15Times as T, flight15Spec } from '../src/flight15.js';
import { sampleFlight15Tanks } from '../src/flight15-tanks.js';

test('V3 tank illustrations start at nominal capacity and never increase', () => {
  for (const stage of ['ship', 'booster']) {
    assert.equal(sampleFlight15Tanks(stage, T.start).residualT, flight15Spec[stage].propellantT);
    let previous = 1;
    for (let t = T.start; t <= T.catch; t += 7) {
      const { fraction } = sampleFlight15Tanks(stage, t);
      if (fraction === null) break;
      assert.ok(fraction >= 0 && fraction <= previous);
      previous = fraction;
    }
  }
});

test('coasting preserves inventory, free liquid has no gravity level, and seeking backward is deterministic', () => {
  const at = (t) => sampleFlight15Tanks('ship', t);
  assert.equal(at(T.staging).fraction, 1);
  assert.ok(at(T.seco).fraction < at(T.staging).fraction);
  const before = at(T.deploy),
    later = at(T.deorbit - 1);
  assert.equal(before.fraction, later.fraction);
  assert.equal(before.free, 1);
  assert.equal(later.free, 1);
  assert.ok(at(T.deorbit + 10).fraction < later.fraction);
  assert.equal(at(T.entry + 161).free, 0);
  assert.deepEqual(at(T.deploy), before);
  assert.equal(at(T.catch).free, 0);
});

test('the booster monitor has no live inventory after its offshore termination', () => {
  assert.ok(sampleFlight15Tanks('booster', T.boosterOcean - 1).residualT > 0);
  assert.equal(sampleFlight15Tanks('booster', T.boosterOcean).residualT, null);
  assert.equal(sampleFlight15Tanks('booster', T.catch).fraction, null);
});
