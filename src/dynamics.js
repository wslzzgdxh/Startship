// Flight 5 exhibit assumptions. Tank loads are representative of the early
// vehicle configuration. Dry masses and firing rates are illustrative. A lit
// engine contributes a constant equivalent flow, including during hot staging.
// Rates represent total liquid oxygen + methane in metric tonnes per second.
const bodies = {
  booster: { load: 3400, dry: 230, length: 71, flow: 0.53 },
  ship: { load: 1200, dry: 110, length: 50, flow: 0.55 },
};
const diameter = 9; // metres
const frontalArea = Math.PI * (diameter / 2) ** 2;
const dragCoefficient = 0.45;
const step = 0.25; // simulated seconds, independent of render rate

// U.S. Standard Atmosphere 1976, geometric altitude (km) and density (kg/m³).
// Rounded samples span the mission's full height range, including reentry.
// https://ntrs.nasa.gov/citations/19770009539
const logDensity = [
  [0, 1.225], [5, 0.7364], [10, 0.4135], [15, 0.1948], [20, 0.08891],
  [30, 0.01841], [40, 0.003996], [50, 0.001027], [60, 3.097e-4], [70, 8.283e-5],
  [80, 1.846e-5], [90, 3.44e-6], [100, 5.604e-7], [110, 9.674e-8], [120, 2.220e-8],
  [140, 3.831e-9], [160, 1.234e-9], [180, 5.194e-10], [200, 2.541e-10], [220, 1.367e-10],
].map(([km, density]) => [km, Math.log(density)]);

function airDensity(altitudeKm) {
  const h = Math.max(0, altitudeKm);
  const i = logDensity.findIndex(([km]) => km > h);
  const upper = i < 0 ? logDensity.length - 1 : i;
  const [lo, logLo] = logDensity[upper - 1], [hi, logHi] = logDensity[upper];
  return Math.exp(logLo + (logHi - logLo) * (h - lo) / (hi - lo));
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, u) => a + u * (b - a);
const radiansBetween = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
function smooth(u) {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

// Pitch inertia of a uniform cylinder about its centre (kg m²).
function pitchInertia(massTonnes, length) {
  return (1000 * massTonnes * (length ** 2 + 3 * (diameter / 2) ** 2)) / 12;
}

function describeBody(stage, attached, boosterMass, shipMass) {
  if (!attached) {
    const mass = stage === 'booster' ? boosterMass : shipMass;
    const length = bodies[stage].length;
    return { mass, length, inertia: pitchInertia(mass, length) };
  }
  const mass = boosterMass + shipMass;
  const length = bodies.booster.length + bodies.ship.length;
  // The parallel-axis term uses the distance between the two stage centres.
  const inertia = pitchInertia(boosterMass, bodies.booster.length)
    + pitchInertia(shipMass, bodies.ship.length)
    + 1000 * (boosterMass * shipMass / mass) * (length / 2) ** 2;
  return { mass, length, inertia };
}

function aero(angle, flowAngle, qKPa, body, dragScale) {
  const incidence = radiansBetween(flowAngle, angle);
  const area = frontalArea * Math.abs(Math.cos(incidence))
    + diameter * body.length * Math.abs(Math.sin(incidence));
  const dragKN = qKPa * dragCoefficient * area * dragScale;
  return { incidence, area, dragKN };
}

function flowDirection(dx, dy, previous, air, speed) {
  const distance = Math.hypot(dx, dy);
  if (distance < 1e-6) return previous;
  const tangent = Math.atan2(-dx, dy);
  if (speed <= 0 || !Number.isFinite(air.verticalSpeedMps) || !Number.isFinite(air.directionConfidence)) {
    return tangent;
  }
  // The webcast supplies speed and altitude but no horizontal heading. Infer
  // its sign from the reference. Within ~2° of a vertical reference tangent
  // fade the sign cue out continuously, including where the booster turns back.
  const headingWeight = smooth(Math.abs(dx) / (distance * 0.035));
  const weight = clamp(air.directionConfidence, 0, 1) * headingWeight;
  const tilt = Math.acos(clamp(air.verticalSpeedMps / speed, -1, 1));
  const measured = dx < 0 ? tilt : -tilt;
  return tangent + weight * radiansBetween(measured, tangent);
}

// Inertial acceleration of the vehicle centre, expressed in instantaneous local
// horizontal/up axes (m/s²). This is an estimate for the liquid visualisation.
// A scalar speed observation constrains only the along-track component. Its
// four-second derivative is formed from the physical speed envelope, independent
// of the camera-compressed flight path and the HUD's missing-value formatting.
function tankKinematics(a, b, u, body, angle, flowAngle, q, dragScale, flightWeight) {
  const g = lerp(a.gravity, b.gravity, u);
  const gravity = [0, -g];
  if (!flightWeight) return { gravity, acceleration: [0, 0] };

  const axisX = -Math.sin(angle), axisY = Math.cos(angle);
  const flowX = -Math.sin(flowAngle), flowY = Math.cos(flowAngle);
  const alignment = axisX * flowX + axisY * flowY;
  // Nominal drag is already in the observed speed history. Remove it when
  // estimating the powered contribution, then apply the selected drag once.
  const nominalDrag = aero(angle, flowAngle, q, body, 1).dragKN / body.mass;
  const drag = nominalDrag * dragScale;
  const powered = lerp(a.powered, b.powered, u);
  const speedRate = lerp(a.speedRate, b.speedRate, u);
  const axialProjection = speedRate + g * flowY + nominalDrag;
  // A near-sideways thrust is poorly observable in scalar speed. Project the
  // observation onto the body axis and blend the unobserved part toward the
  // representative axial load from this burn. No division by cos(incidence).
  const burnLoad = lerp(a.burnLoad, b.burnLoad, u);
  const thrust = powered * (Math.max(0, axialProjection * alignment) + burnLoad * (1 - alignment ** 2));
  return {
    gravity,
    acceleration: [
      flightWeight * (thrust * axisX - drag * flowX),
      flightWeight * (-g + thrust * axisY - drag * flowY),
    ],
  };
}

// For the part of a turn where speed alone cannot resolve axial loading, use
// the median from reliably aligned samples in this same continuous burn.
function prepareTankLoads(rows, dt) {
  const reach = Math.max(1, Math.round(2 / dt));
  for (let i = 0; i < rows.length; i++) {
    const lo = Math.max(0, i - reach), hi = Math.min(rows.length - 1, i + reach);
    rows[i].speedRate = (rows[hi].speed - rows[lo].speed) / ((hi - lo) * dt);
  }
  for (let start = 0; start < rows.length;) {
    if (!rows[start].powered) {
      start++;
      continue;
    }
    let end = start;
    const readings = [];
    while (end < rows.length && rows[end].powered) {
      const r = rows[end++];
      const alignment = Math.cos(r.angle - r.flowAngle);
      if (Math.abs(alignment) < 0.7) continue;
      const force = (r.speedRate + r.gravity * Math.cos(r.flowAngle) + r.nominalDrag) / alignment;
      if (force >= 0) readings.push(force);
    }
    readings.sort((x, y) => x - y);
    // About one g is an explicit display assumption for entirely unresolved burns.
    const representative = readings.length ? readings[Math.floor(readings.length / 2)] : rows[start].gravity;
    for (let i = start; i < end; i++) rows[i].burnLoad = representative;
    start = end;
  }
}

// The reference fixes the exhibition corridor and observed mission landmarks.
// We integrate only motion *relative* to that corridor. Under a still-air
// assumption, airspeed comes from the physical km/h envelope and inclination
// from vertical speed where the altitude data resolve its slope.
export function createReplayDynamics({
  start, end, separation, catchTime, reference, airState, engineCount, landmarks = {},
}, options = {}) {
  const dragScale = clamp(options.dragScale ?? 1, 0, 2);
  const consumptionScale = clamp(options.consumptionScale ?? 1, 0, 2);
  const dryMassScale = clamp(options.dryMassScale ?? 1, 0.5, 2);
  const fuel = (stage, spent, scale) => Math.max(0, bodies[stage].load - spent * scale);
  const initial = {
    boosterSpent: 0, shipSpent: 0, velocityError: 0, clockOffset: 0,
    pitchOffset: 0, pitchVelocity: 0, flowAngle: 0,
  };

  function integrate(stage, from, to, seed, attached, inheritedRate) {
    const count = Math.max(1, Math.ceil((to - from) / step));
    const dt = (to - from) / count;
    const marks = [from, ...(landmarks[stage] ?? []).filter(t => t > from && t < to), to]
      .sort((a, b) => a - b);
    const rows = [];
    let mark = 1;
    let state = { ...seed };
    let lastSpeed = null;

    for (let i = 0; i <= count; i++) {
      const t = i === count ? to : from + i * dt;
      const elapsed = i === 0 ? 0 : dt;
      const mid = t - elapsed / 2;
      const boosterLit = attached || stage === 'booster' ? engineCount('booster', mid) : 0;
      const shipLit = attached || stage === 'ship' ? engineCount('ship', mid) : 0;
      state.boosterSpent += elapsed * boosterLit * bodies.booster.flow;
      state.shipSpent += elapsed * shipLit * bodies.ship.flow;
      const boosterFuel = fuel('booster', state.boosterSpent, consumptionScale);
      const shipFuel = fuel('ship', state.shipSpent, consumptionScale);
      const body = describeBody(stage, attached, boosterFuel + bodies.booster.dry * dryMassScale,
        shipFuel + bodies.ship.dry * dryMassScale);

      while (mark < marks.length - 1 && t > marks[mark]) mark++;
      // Both offset and its derivative vanish at observational anchors.
      const weight = smooth((t - marks[mark - 1]) / 10) * smooth((marks[mark] - t) / 10);
      const active = t > 0 && (attached || t < to);
      const air = airState(stage, t);
      const speed = active ? Math.max(0, air.speedKmh) / 3.6 : 0;
      const density = airDensity(air.altitudeKm);
      const q = 0.0005 * density * speed ** 2; // kPa
      const behind = reference(stage, Math.max(from, t - step));
      const ahead = reference(stage, Math.min(to, t + step));
      const dx = ahead[0] - behind[0];
      const dy = ahead[1] - behind[1];
      state.flowAngle = flowDirection(dx, dy, state.flowAngle, air, speed);

      const preliminaryTime = clamp(t + state.clockOffset * weight, from, to);
      const nominalAngle = reference(stage, preliminaryTime)[3];
      const attitude = nominalAngle + weight * 0.14 * Math.tanh(state.pitchOffset / 0.14);
      const loads = aero(attitude, state.flowAngle, q, body, dragScale);

      if (active && elapsed > 0) {
        // The supplied speed envelope already includes a powered acceleration
        // history at nominal load. Scale its along-track impulse with a changed
        // mass budget during a burn. Gravity and thrust are implicit in the
        // recorded corridor. Drag always subtracts along-track acceleration.
        const nominalBooster = bodies.booster.dry + fuel('booster', state.boosterSpent, 1);
        const nominalShip = bodies.ship.dry + fuel('ship', state.shipSpent, 1);
        const nominalMass = attached ? nominalBooster + nominalShip
          : stage === 'booster' ? nominalBooster : nominalShip;
        const burning = (boosterLit > 0 && boosterFuel > 0) || (shipLit > 0 && shipFuel > 0);
        const speedSlope = (speed - (lastSpeed ?? speed)) / elapsed;
        const massResponse = burning ? speedSlope * (nominalMass / body.mass - 1) : 0;
        const acceleration = massResponse - loads.dragKN / body.mass; // kN/t = m/s²
        // Reconcile with the recorded velocity envelope over 12 s and the
        // displayed phase over 8 s. A bounded pace keeps replay time monotone.
        state.velocityError += elapsed * (acceleration - state.velocityError / 12);
        const paceError = 0.25 * Math.tanh(state.velocityError / (0.25 * Math.max(20, speed)));
        state.clockOffset += elapsed * (paceError - state.clockOffset / 8);

        // A representative 1.5%-length moment arm couples broadside load to
        // pitch. sin(2α) gives axial symmetry for both nose- and tail-first
        // flight. The damped residual is relative to the recorded attitude.
        const moment = q * 1000 * (diameter * body.length) * (0.015 * body.length)
          * dragScale * Math.sin(2 * loads.incidence); // N m
        const angularAcceleration = moment / body.inertia - 1.3 * state.pitchVelocity
          - 0.65 * state.pitchOffset;
        state.pitchVelocity += elapsed * angularAcceleration;
        state.pitchOffset += elapsed * state.pitchVelocity;
      }
      lastSpeed = speed;
      const trackTime = clamp(t + weight * state.clockOffset, from, to);
      const angle = reference(stage, trackTime)[3] + weight * 0.14 * Math.tanh(state.pitchOffset / 0.14);
      const boosterPowered = (attached || stage === 'booster') && boosterFuel > 0 && engineCount('booster', t) > 0;
      const shipPowered = (attached || stage === 'ship') && shipFuel > 0 && engineCount('ship', t) > 0;
      rows.push({
        trackTime, angle, boosterFuel, shipFuel, q, flowAngle: state.flowAngle, angularRate: 0,
        speed, gravity: 9.80665 * (6371 / (6371 + Math.max(0, air.altitudeKm))) ** 2,
        powered: Number(boosterPowered || shipPowered), burnLoad: 0,
        nominalDrag: aero(angle, state.flowAngle, q, body, 1).dragKN / body.mass,
      });
    }

    if (inheritedRate !== undefined && dt > 0) {
      // The two authored orientation curves can have different tangents at
      // release. Preserve the measured stack angular velocity through that seam.
      const difference = inheritedRate - (rows[1].angle - rows[0].angle) / dt;
      const duration = Math.min(2, to - from);
      for (let i = 1; i < rows.length && i * dt < duration; i++) {
        const x = i * dt / duration;
        rows[i].angle += difference * i * dt * (1 - x) ** 2;
      }
    }
    for (let i = 0; i <= count; i++) {
      const a = Math.max(0, i - 1), b = Math.min(count, i + 1);
      rows[i].angularRate = dt > 0 ? (rows[b].angle - rows[a].angle) / ((b - a) * dt) : 0;
    }
    if (inheritedRate !== undefined) rows[0].angularRate = inheritedRate;
    if (!attached) rows[count].angularRate = 0;
    prepareTankLoads(rows, dt);
    return { from, to, dt, rows, state };
  }

  const pad = integrate('booster', start, 0, initial, true);
  const stack = integrate('booster', 0, separation, pad.state, true);
  const releaseRate = stack.rows.at(-1).angularRate;
  const booster = integrate('booster', separation, catchTime, stack.state, false, releaseRate);
  const ship = integrate('ship', separation, end, stack.state, false, releaseRate);

  return function sample(stage, time, mode = 'model') {
    const t = clamp(Number.isFinite(time) ? time : start, start, end);
    const attached = t < separation;
    const table = t < 0 ? pad : attached ? stack : stage === 'booster' ? booster : ship;
    const x = clamp((t - table.from) / table.dt, 0, table.rows.length - 1);
    const i = Math.floor(x), u = x - i;
    const a = table.rows[i], b = table.rows[Math.min(i + 1, table.rows.length - 1)];
    const boosterFuel = lerp(a.boosterFuel, b.boosterFuel, u);
    const shipFuel = lerp(a.shipFuel, b.shipFuel, u);
    const boosterMass = boosterFuel + bodies.booster.dry * dryMassScale;
    const shipMass = shipFuel + bodies.ship.dry * dryMassScale;
    const body = describeBody(stage, attached, boosterMass, shipMass);
    // Hermite interpolation keeps pitch and the displayed angular velocity
    // continuous across scrub positions, separation and the instant of contact.
    const dt = table.dt;
    const da = b.angle - a.angle;
    const angle = a.angle + da * u * u * (3 - 2 * u)
      + dt * u * (1 - u) * ((1 - u) * a.angularRate - u * b.angularRate);
    const angularRate = (6 * u * (1 - u) * da) / dt
      + (1 - u) * (1 - 3 * u) * a.angularRate + u * (3 * u - 2) * b.angularRate;
    const q = lerp(a.q, b.q, u);
    const flowAngle = a.flowAngle + u * radiansBetween(b.flowAngle, a.flowAngle);
    const loads = aero(angle, flowAngle, q, body, dragScale);
    const propellantTonnes = stage === 'booster' ? boosterFuel : shipFuel;
    const visibleAngle = mode === 'reference' ? reference(attached ? 'booster' : stage, t)[3] : angle;
    const contact = stage === 'booster' ? catchTime : end;
    // Blend to support over the last second and release support over the first.
    const flightWeight = smooth(Math.min(t, contact - t));
    return {
      trackTime: lerp(a.trackTime, b.trackTime, u), angle,
      liquidKinematics: tankKinematics(a, b, u, body, visibleAngle, flowAngle, q, dragScale, flightWeight),
      angularRate, incidence: loads.incidence,
      propellantFraction: propellantTonnes / bodies[stage].load, propellantTonnes,
      flowTonnesPerSecond: propellantTonnes > 0 ? engineCount(stage, t) * bodies[stage].flow * consumptionScale : 0,
      ownMassTonnes: stage === 'booster' ? boosterMass : shipMass,
      massTonnes: body.mass, dynamicPressureKPa: q, dragKN: loads.dragKN,
      dragAcceleration: loads.dragKN / body.mass, projectedAreaM2: loads.area,
    };
  };
}
