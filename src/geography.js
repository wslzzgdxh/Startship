import { STAGING, CATCH, END, replayAirState } from './mission.js';

export const EARTH_RADIUS_KM = 6371;
const rad = Math.PI / 180;
const pad = [25.99624, -97.15425];
const padLat = pad[0] * rad;

// Approximate ground track for placing the landscape. The webcast supplies speed
// and altitude but no geographic fixes. The endpoints and intervening landmarks
// describe an eastbound corridor across the Gulf, Atlantic and southern Africa.
const corridor = [pad, [23.7, -81], [12, -38], [-11, 3], [-25, 45], [-24, 82], [-19.5, 104]];
const unit = ([lat, lon]) => [
  Math.cos(lat * rad) * Math.cos(lon * rad), Math.sin(lat * rad), Math.cos(lat * rad) * Math.sin(lon * rad),
];
const vertices = corridor.map(unit);
let totalAngle = 0;
const segments = vertices.slice(1).map((end, i) => {
  const start = vertices[i];
  const dot = start.reduce((sum, v, j) => sum + v * end[j], 0);
  const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
  const from = totalAngle;
  totalAngle += angle;
  return { start, end, angle, from };
});

// Time along the corridor follows the horizontal component of webcast speed.
// Integrate once so a reverse seek yields the same location as forward playback.
const travel = new Float64Array(END + 1);
let lastSpeed = 0;
for (let t = 1; t <= END; t++) {
  const state = replayAirState('ship', t);
  const horizontalKms = Math.sqrt(Math.max(0, (state.speedKmh / 3600) ** 2 - (state.verticalSpeedMps / 1000) ** 2));
  travel[t] = travel[t - 1] + (lastSpeed + horizontalKms) * 0.5;
  lastSpeed = horizontalKms;
}

function distanceAt(t) {
  const i = Math.floor(t);
  return travel[i] + (travel[Math.min(i + 1, END)] - travel[i]) * (t - i);
}

function boosterDistance(t) {
  // The visual turnaround follows the boostback phase, then rejoins the pad at
  // capture. This short return leg has no published position samples.
  const afterStaging = t - STAGING;
  const turnSeconds = 25;
  const departureSpeed = travel[STAGING] - travel[STAGING - 1];
  const apexDistance = travel[STAGING] + 0.5 * departureSpeed * turnSeconds;
  if (afterStaging < turnSeconds) {
    return travel[STAGING] + departureSpeed * afterStaging * (1 - 0.5 * afterStaging / turnSeconds);
  }
  const u = Math.min(1, (afterStaging - turnSeconds) / (CATCH - STAGING - turnSeconds));
  return apexDistance * (1 - u * u * (3 - 2 * u));
}

export function geoAt(time, stage = 'ship') {
  const t = Math.max(0, Math.min(END, time));
  const distance = stage === 'booster' && t > STAGING ? boosterDistance(t) : distanceAt(t);
  const along = totalAngle * distance / travel[END];
  const segment = segments.find(({ from, angle }) => along <= from + angle) ?? segments.at(-1);
  const arc = along - segment.from;
  const a = Math.sin(segment.angle - arc) / Math.sin(segment.angle);
  const b = Math.sin(arc) / Math.sin(segment.angle);
  const [x, y, z] = segment.start.map((v, i) => a * v + b * segment.end[i]);
  return {
    latitude: Math.atan2(y, Math.hypot(x, z)) / rad,
    longitude: Math.atan2(z, x) / rad,
    altitudeKm: replayAirState(stage, t).altitudeKm,
  };
}

// The replay keeps vehicle and camera coordinates compact. Place the fixed
// launch site in that frame using its offset on the spherical Earth.
export function launchSiteFrame(geo, actor, eye) {
  const latitude = geo.latitude * rad;
  const dLon = (pad[1] - geo.longitude) * rad;
  const radiusM = EARTH_RADIUS_KM * 1000;
  const haversine = Math.sin((padLat - latitude) / 2) ** 2
    + Math.cos(padLat) * Math.cos(latitude) * Math.sin(dLon / 2) ** 2;
  const chordM = 2 * radiusM * Math.sqrt(Math.max(0, haversine));
  const east = radiusM * Math.cos(padLat) * Math.sin(dLon);
  const north = radiusM * (Math.sin(padLat) * Math.cos(latitude)
    - Math.cos(padLat) * Math.sin(latitude) * Math.cos(dLon));
  const up = -2 * radiusM * haversine - geo.altitudeKm * 1000;

  // The last webcast kilometre is rounded to zero before catch. Preserve
  // the authored final approach and launch mount where the footage has detail.
  function ease(fraction) {
    const u = Math.max(0, Math.min(1, fraction));
    return u * u * (3 - 2 * u);
  }
  const vertical = ease(Math.max((geo.altitudeKm - 0.5) / 2, (chordM - 5000) / 7000));
  // Downrange interpolation follows continuous geographic distance, so a 1 km
  // step on the webcast altimeter cannot whip the coast sideways during descent.
  const lateral = ease(Math.max((chordM - 1800) / 5200, (geo.altitudeKm - 3) / 11));
  const physicalHeight = geo.altitudeKm + (eye.y - actor[1]) / 1000;
  const eyeEast = eye.x - actor[0] + (1 - lateral) * (actor[0] + east);
  const eyeNorth = actor[2] - eye.z + (1 - lateral) * (north - actor[2]);
  return {
    offset: [lateral * (actor[0] + east), vertical * (actor[1] + up), lateral * (actor[2] - north)],
    cameraHeightKm: Math.max(0, (1 - vertical) * eye.y / 1000 + vertical * physicalHeight),
    // The camera can orbit more than a kilometre from the reported subpoint.
    // Use its own ground position so the orbital and local coastlines coincide.
    viewGeo: {
      ...geo,
      latitude: geo.latitude + eyeNorth / radiusM / rad,
      longitude: geo.longitude + eyeEast / (radiusM * Math.cos(latitude)) / rad,
    },
  };
}
