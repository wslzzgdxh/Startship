import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARDING_DURATION, boardingPhase, pilotPose } from '../src/boarding.js';

test('scrubbing through ingress reproduces the pilot, hatch and restraint states', () => {
  const times = [0, 4.8, 10.1, 15.75, 22.4, 30.2, 33, 36, BOARDING_DURATION];
  const frames = times.map(pilotPose);
  for (let i = times.length - 1; i >= 0; i--) assert.deepEqual(pilotPose(times[i]), frames[i]);
  assert.deepEqual(pilotPose(-1), frames[0]);
  assert.deepEqual(pilotPose(BOARDING_DURATION + 1), frames.at(-1));
});

test('the pilot crosses an open hatch, takes the seat, secures restraints and closes the hatch', () => {
  const approaching = pilotPose(5);
  const crossing = pilotPose(16);
  const seated = pilotPose(32);
  const secured = pilotPose(BOARDING_DURATION);
  assert.ok(approaching.walking > 0 && approaching.hatch === 0);
  assert.equal(crossing.hatch, 1);
  assert.ok(crossing.z > approaching.z && crossing.sit === 0);
  assert.equal(seated.sit, 1);
  assert.equal(seated.walking, 0);
  assert.equal(seated.hatch, 1);
  assert.equal(secured.harness, 1);
  assert.equal(secured.connected, 1);
  assert.equal(secured.hatch, 0);
  assert.notEqual(boardingPhase(5), boardingPhase(16));
  assert.notEqual(boardingPhase(16), boardingPhase(BOARDING_DURATION));
});
