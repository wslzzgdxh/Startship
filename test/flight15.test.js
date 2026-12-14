import test from 'node:test';
import assert from 'node:assert/strict';
import {
  flight15Events,
  flight15Times as t,
  sampleFlight15,
  sampleFlight15Track,
  flight15Engines,
  trackIntervalSpeed,
  flight15Spec,
  trackIntervalPressure,
} from '../src/flight15.js';
import { flight15VisualState } from '../src/flight15-visual-state.js';
import { padTwo } from '../src/pad-two-layout.js';
import { structureViews } from '../src/flight15-footage.js';

test('structure cameras show the pad or the caught ship, with time-coded source clips', () => {
  assert.equal(structureViews.arms.t, t.catch);
  assert.equal(structureViews.interstage.mode, 'booster');
  for (const preset of Object.values(structureViews)) {
    assert.ok([t.start, t.catch].includes(preset.t));
    if (preset.t === t.catch) assert.notEqual(preset.mode, 'booster');
    assert.ok(preset.distance >= 12 && preset.distance <= 1200);
    assert.ok(Math.hypot(...preset.eye) > 0);
    assert.ok(preset.clips.length > 0);
    for (const [, link] of preset.clips) {
      const url = new URL(link);
      assert.equal(url.origin, 'https://www.youtube.com');
      assert.match(url.searchParams.get('v'), /^[\w-]{11}$/);
      assert.match(url.searchParams.get('t'), /^\d+s$/);
    }
  }
});

test('Flight 15 event selection is repeatable through the long coast and ends with the ship catch', () => {
  const stamps = flight15Events.map((event) => event.t);
  assert.deepEqual(
    stamps,
    [...new Set(stamps)].sort((a, b) => a - b),
  );
  for (const e of [...flight15Events].reverse()) {
    assert.equal(sampleFlight15(e.t).event.id, e.id);
  }
  assert.equal(sampleFlight15(-1000).event.id, 'prelaunch');
  assert.equal(sampleFlight15(400).event.id, 'boosterOcean');
  assert.equal(sampleFlight15(18 * 3600).event.id, 'deployEnd');
  assert.equal(sampleFlight15(t.catch + 1).event.id, 'catch');
  assert.equal(sampleFlight15(t.catch + 1).progress, 1);
  assert.ok(t.catch > 22 * 3600);
});

test('Ship 42 positions retain the archive datum, handle liftoff and bound the period of coverage', () => {
  assert.equal(sampleFlight15Track(-100), null);
  assert.equal(sampleFlight15Track(t.catch + 300), null);
  assert.equal(sampleFlight15Track(NaN), null);
  assert.equal(sampleFlight15Track(0).altitudeKm, 0.093);
  const firstAirborne = sampleFlight15Track(29.461);
  assert.equal(firstAirborne.altitudeKm, 1.908);
  assert.equal(firstAirborne.interpolated, false);
  assert.equal(sampleFlight15Track(15).interpolated, true);
  assert.ok(sampleFlight15Track(15).altitudeKm < firstAirborne.altitudeKm);
});

test('interpolation follows the recorded ground track across the date line', () => {
  const before = sampleFlight15Track(4829.541);
  const after = sampleFlight15Track(4859.541);
  assert.ok(before.longitude > 178 && after.longitude < -179);
  const mid = sampleFlight15Track(4844.541);
  assert.ok(mid.longitude > 179);
  assert.ok(mid.altitudeKm > 265 && mid.altitudeKm < 267);
  assert.equal(mid.interpolated, true);
});

test('interval averages use Earth-fixed positions even at the date line', () => {
  assert.equal(trackIntervalSpeed(-10), 0);
  assert.equal(trackIntervalSpeed(0), 0);
  assert.equal(trackIntervalSpeed(t.catch), 0);
  assert.equal(trackIntervalSpeed(NaN), null);
  assert.equal(trackIntervalSpeed(-100), null);
  assert.equal(trackIntervalSpeed(t.catch + 100), null);
  const crossing = trackIntervalSpeed(4844.541);
  assert.ok(crossing > 24000 && crossing < 30000);
  assert.equal(crossing, trackIntervalSpeed(4859.541));
  assert.equal(trackIntervalPressure(0), 0);
  assert.equal(trackIntervalPressure(4844.541), null);
  assert.equal(trackIntervalPressure(t.catch + 1), null);
  assert.ok(trackIntervalPressure(58) > 0);
  assert.equal(trackIntervalPressure(51), trackIntervalPressure(58));
});

test('Flight 15 monitors use the offshore divert and the upper-stage landing sequence', () => {
  assert.deepEqual(flight15Engines(0), { booster: 33, ship: 0 });
  assert.deepEqual(flight15Engines(145), { booster: 3, ship: 6 });
  assert.deepEqual(flight15Engines(146), { booster: 32, ship: 6 });
  assert.equal(flight15Engines(t.coast).booster, 0);
  assert.equal(sampleFlight15(385).event.id, 'landingBurn');
  assert.deepEqual(flight15Engines(t.boosterOcean), { booster: 0, ship: 6 });
  assert.equal(flight15Engines(t.insertion).ship, 1);
  assert.equal(flight15Engines(t.deploy).ship, 0);
  assert.deepEqual(
    [18, 8, 1, 0].map((s) => flight15Engines(t.catch - s).ship),
    [3, 2, 1, 0],
  );
});

test('both stages share a frame through hot staging and separate without a jump', () => {
  function distance(time) {
    const { ship, booster } = flight15VisualState(time);
    return Math.hypot(ship.x - booster.x, ship.y - booster.y, ship.z - booster.z);
  }
  for (const time of [t.start, 0, 70, t.staging]) {
    assert.ok(Math.abs(distance(time) - flight15Spec.booster.heightM) < 1e-7);
  }
  let last = distance(t.staging);
  for (let i = 1; i <= 50; i++) {
    const now = distance(t.staging + i / 10);
    assert.ok(now > last && now - last < 2);
    last = now;
  }
  assert.equal(Math.abs(flight15VisualState(t.entry).ship.roll), Math.PI);
  const final = flight15VisualState(t.catch).ship;
  assert.equal(final.x, 0);
  assert.equal(final.z, 0);
  assert.ok(
    Math.abs(final.y + (padTwo.shipContact * flight15Spec.ship.heightM) / 50 - padTwo.railHeight) < 1e-6,
  );
  const roofGap = flight15Spec.tower.heightM - final.y - flight15Spec.ship.heightM;
  assert.ok(roofGap >= 0 && roofGap < 4, 'caught nose should be close to tower crown');
  assert.ok(final.y > padTwo.serviceDeck, 'lower service bridge should remain below ship');
});

test('interpolated ship descent never reverses while joining the tower catch', () => {
  let height = Infinity;
  for (let i = 600; i >= 0; i--) {
    const { ship } = flight15VisualState(t.catch - i / 10);
    assert.ok(ship.y < height);
    if (ship.y < 146) assert.ok(ship.x > -7, 'visual model overlaps the tower truss');
    height = ship.y;
  }
});
