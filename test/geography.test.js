import assert from 'node:assert/strict';
import test from 'node:test';
import { geoAt, launchSiteFrame } from '../src/geography.js';
import { STAGING, CATCH, END, replayAirState, sample } from '../src/mission.js';

test('the shared stack, booster catch and ship splashdown use their own locations', () => {
  const pad = geoAt(0);
  assert.ok(Math.abs(pad.latitude - 25.99624) < 1e-8);
  assert.ok(Math.abs(pad.longitude + 97.15425) < 1e-8);
  assert.deepEqual(geoAt(-10, 'ship'), pad);
  assert.deepEqual(geoAt(STAGING, 'booster'), geoAt(STAGING, 'ship'));
  assert.ok(geoAt(STAGING + 25, 'booster').longitude > geoAt(STAGING, 'booster').longitude);
  assert.deepEqual(geoAt(CATCH, 'booster'), pad);
  assert.deepEqual(geoAt(END, 'booster'), pad);
  const splash = geoAt(END, 'ship');
  assert.ok(splash.longitude > 100 && splash.longitude < 110 && splash.latitude < -15);
  assert.equal(splash.altitudeKm, 0);
});

test('ground track crosses the Atlantic and southern Africa without reversing or jumping after a seek', () => {
  const saved = geoAt(2150.25);
  assert.ok(saved.longitude > 10 && saved.longitude < 25 && saved.latitude < -10);
  let previous = geoAt(0);
  for (let t = 10; t <= END; t += 10) {
    const current = geoAt(t);
    assert.ok(current.longitude >= previous.longitude);
    assert.ok(current.longitude - previous.longitude < 1);
    assert.equal(current.altitudeKm, replayAirState('ship', t).altitudeKm);
    previous = current;
  }
  assert.deepEqual(geoAt(2150.25), saved);
});

test('at T+6:08 the tower is 14 km below and about 8 km away horizontally in the chase camera frame', () => {
  const actor = sample(368).booster;
  const geo = geoAt(368, 'booster');
  const eye = { x: actor[0], y: actor[1] + 36, z: actor[2] };
  const { offset, cameraHeightKm, viewGeo } = launchSiteFrame(geo, actor, eye);
  const [dx, dy, dz] = offset.map((component, i) => component - actor[i]);
  assert.ok(dx < 0 && Math.hypot(dx, dz) > 7900 && Math.hypot(dx, dz) < 8200);
  assert.ok(dy <= -14000 && dy > -14010); // Includes the drop due to Earth's curvature.
  assert.ok(Math.abs(cameraHeightKm - 14.036) < 1e-8);
  assert.equal(viewGeo.longitude, geo.longitude);
  const orbited = launchSiteFrame(geo, actor, { ...eye, x: eye.x + 1000, y: eye.y + 500 });
  assert.deepEqual(orbited.offset, offset);
  assert.ok(orbited.viewGeo.longitude - viewGeo.longitude > .009);
});

test('launch, final catch and the Indian Ocean retain their own ground references when scrubbing', () => {
  for (const t of [0, 398, CATCH]) {
    const actor = sample(t).booster;
    const frame = launchSiteFrame(geoAt(t, 'booster'), actor, { x: 60, y: actor[1] + 30, z: 125 });
    assert.equal(Math.hypot(...frame.offset), 0);
    assert.equal(frame.cameraHeightKm, (actor[1] + 30) / 1000);
  }
  const ship = sample(END).ship;
  const atSea = launchSiteFrame(geoAt(END, 'ship'), ship, { x: ship[0], y: ship[1] + 40, z: ship[2] });
  assert.ok(Math.hypot(...atSea.offset) > 10000000);
  assert.equal(atSea.cameraHeightKm, .04);
});
