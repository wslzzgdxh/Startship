import { lookupWebcast } from './webcast.js';

// The force model needs a continuous airspeed and altitude. Interpolation and
// filtering are confined to this input, so gaps stay visible on the webcast HUD.
function buildChannel(rows, key) {
  const values = new Float64Array(rows.length);
  let previous = 0;
  for (let i = 1; i < rows.length; i++) {
    const next = rows[i]?.[key];
    if (!Number.isFinite(next)) continue;
    const from = values[previous];
    for (let j = previous + 1; j <= i; j++) {
      values[j] = from + (next - from) * ((j - previous) / (i - previous));
    }
    previous = i;
  }
  const smoothed = values.slice();
  for (let i = 1; i < values.length - 1; i++) {
    smoothed[i] = (values[i - 1] + 2 * values[i] + values[i + 1]) / 4;
  }
  return smoothed;
}

export function createAirState(separation, catchTime, end) {
  function buildStage(stage, stop) {
    const rows = Array.from({ length: stop + 1 }, (_, t) =>
      lookupWebcast(t, stage === 'ship' && t <= separation ? 'booster' : stage),
    );
    rows[0] = rows[stop] = { altitude: 0, speed: 0 };
    const altitude = buildChannel(rows, 'altitude');
    const speed = buildChannel(rows, 'speed');
    // A single 1 km HUD altitude step would imply 1000 m/s over one second.
    // Estimate climb/descent across a wider window; confidence fades when the
    // total distance flown in the window approaches the altitude resolution.
    const verticalSpeed = new Float64Array(rows.length);
    for (let i = 0; i <= stop; i++) {
      const lo = Math.max(0, i - 8), hi = Math.min(stop, i + 8);
      verticalSpeed[i] = (altitude[hi] - altitude[lo]) * 1000 / (hi - lo);
    }
    return { altitude, speed, verticalSpeed, stop };
  }
  const channels = { booster: buildStage('booster', catchTime), ship: buildStage('ship', end) };
  for (const key of ['altitude', 'speed', 'verticalSpeed']) {
    channels.ship[key][separation] = channels.booster[key][separation];
  }
  return (stage, time) => {
    const { altitude, speed, verticalSpeed, stop } = channels[time <= separation ? 'booster' : stage];
    const t = Math.min(stop, Math.max(0, time));
    const i = Math.floor(t);
    const j = Math.min(stop, i + 1);
    const blend = t - i;
    const interpolate = (series) => series[i] + blend * (series[j] - series[i]);
    const speedKmh = interpolate(speed);
    const windowSeconds = Math.min(stop, t + 8) - Math.max(0, t - 8);
    const distanceKm = speedKmh * windowSeconds / 3600;
    return {
      altitudeKm: interpolate(altitude),
      speedKmh,
      verticalSpeedMps: interpolate(verticalSpeed),
      directionConfidence: Math.max(0, Math.min(1, (distanceKm - 1) / 4)),
    };
  };
}
