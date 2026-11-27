import { radius, cap, workingFill, layouts } from './tank-layout.js';

// A planar free surface plus two standing waves in a closed, moving vessel.
// All lengths and loads below refer to the schematic cutaway, in metres and SI.
const interval = 0.25;
const substeps = 4;
const dt = interval / substeps;
// Surface tension / liquid density (m³/s²). Rounded NIST WebBook saturation
// properties near 1 bar; temperature and pressure in the flight tanks vary.
const capillarity = { methane: 0.01295 / 422.6, oxygen: 0.01318 / 1142 };
const lerp = (a, b, u) => a + (b - a) * u;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function readInput(stage, frame) {
  const dynamics = frame.dynamics[stage];
  const { gravity, acceleration } = dynamics.liquidKinematics;
  let origin = layouts[stage].length / 2;
  if (frame.dynamics.attached) {
    const boosterMass = frame.dynamics.booster.ownMassTonnes;
    const shipMass = frame.dynamics.ship.ownMassTonnes;
    const stackCentre = layouts.booster.length / 2
      + shipMass / (boosterMass + shipMass) * (layouts.booster.length + layouts.ship.length) / 2;
    origin = stackCentre - (stage === 'ship' ? layouts.booster.length : 0);
  }
  return {
    angle: frame[stage + 'Angle'],
    gx: gravity[0] - acceleration[0], gy: gravity[1] - acceleration[1],
    fraction: clamp(dynamics.propellantFraction, 0, 1), origin,
  };
}

// R(-θ)(g−a), minus the Euler and centripetal accelerations of the tank
// centre relative to the stage/stack centre. Both centres lie on body axis y.
function localGravity(input, angle, bounds, omega, alpha) {
  const offset = (bounds[0] + bounds[1]) / 2 - input.origin;
  const c = Math.cos(angle), s = Math.sin(angle);
  return [c * input.gx + s * input.gy + alpha * offset,
    -s * input.gx + c * input.gy + omega * omega * offset];
}

function initialSurface(input, bounds) {
  const [gx, gy] = localGravity(input, input.angle, bounds, 0, 0);
  const tilt = Math.hypot(gx, gy) > 1e-8 ? Math.atan2(gx, -gy) : 0;
  return {
    heading: input.angle + tilt, turnRate: 0,
    odd: 0, even: 0, oddFlux: 0, evenFlux: 0,
  };
}

// Project the cylinder and its ellipsoidal heads on the instantaneous tangent
// and normal. Use the mean liquid depth for the two-mode strip approximation.
function stripDimensions(relativeAngle, bounds, fraction) {
  const s = Math.sin(relativeAngle), c = Math.cos(relativeAngle);
  const barrelHalf = (bounds[1] - bounds[0]) / 2 - cap;
  const span = barrelHalf * Math.abs(s) + Math.hypot(radius * c, cap * s);
  const height = 2 * (barrelHalf * Math.abs(c) + Math.hypot(radius * s, cap * c));
  const depth = height * fraction * workingFill;
  return { span, depth, clearance: height - depth, k: Math.PI / (2 * span) };
}

function advance(previous, input, bounds, omega, alpha, sigmaOverRho) {
  const next = { ...previous };
  if (input.fraction <= 0) return initialSurface(input, bounds);
  for (let i = 0; i < substeps; i++) {
    const bodyAngle = input.angle + omega * (i + 0.5) * dt;
    const relative = next.heading - bodyAngle;
    const [gx, gy] = localGravity(input, bodyAngle, bounds, omega, alpha);
    const g = Math.hypot(gx, gy);
    const tangentLoad = gx * Math.cos(relative) + gy * Math.sin(relative);
    const { k, depth, clearance } = stripDimensions(relative, bounds, input.fraction);
    const depth1 = Math.tanh(k * depth) / k;
    const depth2 = Math.tanh(2 * k * depth) / (2 * k);
    // Curvature resists each wave even in free fall. It has no preferred
    // orientation for the flat bulk interface.
    const gravity1 = g + sigmaOverRho * k ** 2;
    const gravity2 = g + sigmaOverRho * (2 * k) ** 2;
    const w1 = k * Math.sqrt(gravity1 * depth1);
    const w2 = 2 * k * Math.sqrt(gravity2 * depth2);

    // Bulk orientation is an unwrapped inertial angle. No preferred down and
    // no hydrostatic restoring moment when the tank falls with the liquid.
    const target = bodyAngle + Math.atan2(gx, -gy);
    const error = clamp(wrap(target - next.heading), -Math.PI / 2, Math.PI / 2);
    const bulkRestoring = g * depth1 * k ** 2;
    next.turnRate += dt * (bulkRestoring * error - (0.68 * Math.sqrt(bulkRestoring) + 0.07) * (next.turnRate - omega));
    next.heading += dt * next.turnRate;

    // q(s) = Q1 cos(ks) − Q2 sin(2ks): q vanishes at both walls.
    // ∂η/∂t = −∂q/∂s transports liquid between the two sides of the tank.
    // Momentum comes from the tangential load and hydrostatic wave pressure.
    // The odd mode accounts for residual cross-tank flow beyond the bulk tilt.
    // The even mode captures the centrifugal and advective rise at the walls.
    const oddVelocity = next.oddFlux / Math.max(depth, 1e-4);
    const oddDrive = 0.20 * 4 / Math.PI * tangentLoad;
    const evenDrive = -omega * omega / k - 0.5 * k * oddVelocity ** 2;
    next.oddFlux += dt * (depth1 * (oddDrive - gravity1 * radius * k * next.odd)
      - (0.50 * w1 + 0.21) * next.oddFlux);
    next.evenFlux += dt * (depth2 * (evenDrive - gravity2 * radius * 2 * k * next.even)
      - (0.57 * w2 + 0.27) * next.evenFlux);
    next.odd += dt * k * next.oddFlux / radius;
    next.even += dt * 2 * k * next.evenFlux / radius;

    // Beyond small-wave theory the wall or head breaks the wave. Limit its
    // excursion and dissipate only the flux directed further into the wall.
    const limit = 0.38 * Math.tanh(Math.min(depth, clearance) / radius);
    if (Math.abs(next.odd) > limit) {
      if (next.odd * next.oddFlux > 0) next.oddFlux = 0;
      next.odd = clamp(next.odd, -limit, limit);
    }
    if (Math.abs(next.even) > limit) {
      if (next.even * next.evenFlux > 0) next.evenFlux = 0;
      next.even = clamp(next.even, -limit, limit);
    }
  }
  return next;
}

function result(a, b, u, input, bounds, omega, alpha) {
  const heading = lerp(a.heading, b.heading, u);
  const relative = heading - input.angle;
  const { span, k } = stripDimensions(relative, bounds, input.fraction);
  const odd = lerp(a.odd, b.odd, u), even = lerp(a.even, b.even, u);
  const oddRate = k * lerp(a.oddFlux, b.oddFlux, u) / radius;
  const evenRate = 2 * k * lerp(a.evenFlux, b.evenFlux, u) / radius;
  const angularSpeed = lerp(a.turnRate, b.turnRate, u) - omega;
  // RMS normal speed at eight sample points along the surface, in the vessel
  // frame. Includes tilt and waves, excludes uniform draining of the tank.
  let speedSquared = 0;
  for (let i = 0; i < 8; i++) {
    const x = span * ((i + 0.5) / 4 - 1);
    const v = angularSpeed * x
      + radius * (oddRate * Math.sin(k * x) + evenRate * Math.cos(2 * k * x));
    speedSquared += v * v;
  }
  const wet = input.fraction > 0;
  return {
    normal: [-Math.sin(relative), Math.cos(relative)],
    modes: wet ? [odd, even] : [0, 0], rates: wet ? [oddRate, evenRate] : [0, 0],
    effectiveGravity: localGravity(input, input.angle, bounds, omega, alpha),
    surfaceSpeedMps: wet ? Math.sqrt(speedSquared / 8) : 0,
  };
}

// Append fixed-time states only when the clock passes them. Direct seeks and
// backwards scrubbing reuse the same history, including a long unforced coast.
export function createLiquidSampler(readFlight, start = -10, end = Infinity) {
  let activeMode, activeDrag;
  const tables = { booster: [], ship: [] };

  function extend(stage, index) {
    const rows = tables[stage], layout = layouts[stage];
    if (rows.length === 0) {
      const input = readInput(stage, readFlight(start));
      rows.push({ input, omega: 0, alpha: 0,
        methane: initialSurface(input, layout.methane), oxygen: initialSurface(input, layout.oxygen) });
    }
    while (rows.length <= index) {
      const previous = rows.at(-1);
      const input = readInput(stage, readFlight(start + rows.length * interval));
      const omega = wrap(input.angle - previous.input.angle) / interval;
      const alpha = (omega - previous.omega) / interval;
      rows.push({ input, omega, alpha,
        methane: advance(previous.methane, previous.input, layout.methane, omega, alpha, capillarity.methane),
        oxygen: advance(previous.oxygen, previous.input, layout.oxygen, omega, alpha, capillarity.oxygen) });
    }
  }

  return function sampleLiquid(stage, time, frame) {
    const t = Number.isFinite(time) ? clamp(time, start, end) : start;
    if (!frame || t !== time) frame = readFlight(t);
    if (activeMode !== frame.dynamics.mode || activeDrag !== frame.dynamics.dragScale) {
      tables.booster.length = tables.ship.length = 0;
      activeMode = frame.dynamics.mode;
      activeDrag = frame.dynamics.dragScale;
    }
    const x = (t - start) / interval;
    const i = Math.floor(x), u = x - i;
    const rows = tables[stage], layout = layouts[stage];
    extend(stage, u > 0 ? i + 1 : i);
    const a = rows[i], b = u > 0 ? rows[i + 1] : a;
    const input = readInput(stage, frame);
    const omega = lerp(a.omega, b.omega, u), alpha = lerp(a.alpha, b.alpha, u);
    return {
      fraction: input.fraction, bodyAngle: input.angle,
      methane: result(a.methane, b.methane, u, input, layout.methane, omega, alpha),
      oxygen: result(a.oxygen, b.oxygen, u, input, layout.oxygen, omega, alpha),
    };
  };
}
