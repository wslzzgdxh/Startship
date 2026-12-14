// Display poses for the publicly reported sequence. Distances and attitudes
// between the events are illustrative keyframes, not Flight 15 telemetry.
import { flight15Times as T, flight15Spec as spec, sampleFlight15Track } from './flight15.js';
import { padTwo } from './pad-two-layout.js';

const rad = Math.PI / 180;
const slide = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
function smooth(t, a, b) {
  const u = slide(t, a, b);
  return u * u * (3 - 2 * u);
}
const interp = (a, b, p) => a + (b - a) * p;
export const pad2Location = { latitude: 25.99677, longitude: -97.15799 };
export const mountTop = padTwo.mountTop;
const caughtBase = padTwo.railHeight - (padTwo.shipContact * spec.ship.heightM) / 50;

// time, downrange in site coordinates (east/south), altitude in metres,
// body tilt in radians relative to local vertical. The second-stage camera
// leaves this local tangent frame in orbit and returns for final approach.
const ascent = [
  [0, 0, 0, mountTop, 0],
  [6, 0.15, 0, 40, -0.002],
  [18, 9, 0, 262, -0.038],
  [48, 900, -150, 5300, -0.19],
  [82, 7400, -400, 18500, -0.47],
  [T.staging, 39500, -1800, 66600, -0.89],
];
const boosterPath = [
  ...ascent,
  [T.staging + 5, 43000, -2000, 70500, -1.4],
  [T.staging + 28, 44300, -2200, 88800, 0.49],
  [215, 36500, -2050, 97500, 0.09],
  [292, 24100, -1710, 63500, 0.065],
  [350, 15600, -1310, 15800, 0.12],
  [370, 14500, -1140, 3700, 0.07],
  [T.boosterOcean - 5, 13700, -1050, 114, 0.016],
  [T.boosterOcean, 13640, -1045, 5, 0],
];
const upper = spec.booster.heightM;
function shipFromStack([t, x, z, h, angle]) {
  return [t, x - upper * Math.sin(angle), z, h + upper * Math.cos(angle), angle];
}
const shipPath = [
  ...ascent.map(shipFromStack),
  [T.staging + 9, 46000, -2070, 73500, -0.99],
  [260, 250000, -17000, 109000, -1.27],
  [489, 1160000, -48000, 165000, -1.49],
  [T.insertion, 4600000, -50000, 275000, -1.51],
  [T.deorbit, 4600000, -50000, 275000, -1.51],
  [T.entry, -4250000, 117000, 94000, -1.45],
  [T.entry + 590, -1660000, 55000, 65000, -1.43],
  [T.catch - 270, -130000, 8300, 32000, -1.45],
  [T.catch - 141, -11900, 1750, 14500, -1.48],
  [T.catch - 48, -1600, 390, 3900, -1.48],
  [T.catch - 18, -210, 82, 1020, -1.48],
  [T.catch - 12, -70, 25, 445, -0.83],
  [T.catch - 7, -10, 6, 150, -0.24],
  [T.catch - 3, -0.6, 0.5, caughtBase + 17, -0.03],
  [T.catch, 0, 0, caughtBase, 0],
];
function evaluate(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const a = keys[i],
    b = keys[i + 1],
    p = slide(t, a[0], b[0]);
  return {
    x: interp(a[1], b[1], p),
    z: interp(a[2], b[2], p),
    y: interp(a[3], b[3], p),
    angle: interp(a[4], b[4], p),
  };
}
// Tie the scene to the reported antenna position while keeping the door, launch
// clamps and catch lugs aligned at the two endpoints. The tracker resolves
// neither the first seconds above the mount nor the final seconds in the arms.
const groundFix = sampleFlight15Track(0);
const landingStart = T.flip - 2;
function localPosition(fix) {
  const rawX = (fix.longitude - groundFix.longitude) * 111190 * Math.cos(groundFix.latitude * rad);
  const rawZ = (groundFix.latitude - fix.latitude) * 111190;
  const rawY = (fix.altitudeKm - groundFix.altitudeKm) * 1000 + mountTop + upper;
  return { x: rawX, y: rawY, z: rawZ };
}
const approach = localPosition(sampleFlight15Track(landingStart));
function trackerPose(t, fallback) {
  const fix = sampleFlight15Track(t);
  if (!fix) return fallback;
  // The final pair of fixes straddles tower contact. Mixing their heights
  // with the planned flip keyframes would make the ship climb mid-descent.
  // Join the observed approach to the display model's lug height.
  if (t >= landingStart) {
    const progress = smooth(t, landingStart, T.catch - 10);
    return {
      x: interp(approach.x, 0, progress),
      z: interp(approach.z, 0, progress),
      y: interp(caughtBase, approach.y, (1 - slide(t, landingStart, T.catch)) ** 2.5),
      angle: fallback.angle,
    };
  }
  const raw = localPosition(fix);
  const weight = slide(t, 1, 29.5);
  return {
    x: interp(fallback.x, raw.x, weight),
    y: interp(fallback.y, raw.y, weight),
    z: interp(fallback.z, raw.z, weight),
    angle: fallback.angle,
  };
}
function stackBottom(ship, angle) {
  return { x: ship.x + upper * Math.sin(angle), y: ship.y - upper * Math.cos(angle), z: ship.z, angle };
}
const separation = stackBottom(trackerPose(T.staging, evaluate(shipPath, T.staging)), ascent.at(-1)[4]);
export function flight15VisualState(t) {
  const ship = trackerPose(t, evaluate(shipPath, t));
  // Turn the heat shield toward Earth before reentry. The archive does not
  // contain a roll history. The two ship lugs are symmetric under a half-turn.
  const coastRoll = -0.61 * smooth(t, T.deployEnd, T.deployEnd + 240);
  ship.roll = interp(coastRoll, -Math.PI, smooth(t, T.deorbit - 900, T.deorbit - 120));
  if (t <= T.staging) return { ship, booster: stackBottom(ship, ship.angle) };
  const booster = evaluate(boosterPath, t);
  const blend = 1 - slide(t, T.staging, 245);
  const base = ascent.at(-1);
  booster.x += (separation.x - base[1]) * blend;
  booster.z += (separation.z - base[2]) * blend;
  booster.y += (separation.y - base[3]) * blend;
  // For the first seconds after ignition the departing vehicles still share
  // nearly the same translation. Keep the gap continuous in the close-up.
  const dt = t - T.staging;
  const apart = smooth(dt, 5, 52);
  const follow = stackBottom(ship, separation.angle);
  const gap = 1.8 * dt + 1.6 * dt * dt;
  booster.x = interp(follow.x + gap * Math.sin(separation.angle), booster.x, apart);
  booster.y = interp(follow.y - gap * Math.cos(separation.angle), booster.y, apart);
  booster.z = interp(follow.z, booster.z, apart);
  return { booster, ship };
}
export function geographyForView(t, body, ship) {
  if (ship || t <= T.staging) {
    const fix = sampleFlight15Track(t);
    if (fix) return fix;
  }
  return {
    latitude: pad2Location.latitude - body.z / 111190,
    longitude: pad2Location.longitude + body.x / (111190 * Math.cos(pad2Location.latitude * rad)),
  };
}
