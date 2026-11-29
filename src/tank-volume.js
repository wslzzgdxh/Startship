// Integrate wet chord lengths normal to the moving interface. Each ordinary
// tank is convex. A shared dome rising into the booster methane tank removes
// a half-ellipsoid from its otherwise flat-bottomed vessel.
export function createVolumeSolver(radius, height, cap, options = {}, legacyStrips = 40) {
  const { slices = 22, strips = 40, inwardFloor = false } =
    typeof options === 'number' ? { slices: options, strips: legacyStrips } : options;
  const stem = height / 2 - cap;
  const count = slices * strips * (inwardFloor ? 2 : 1);
  const lengths = new Float64Array(count);
  const starts = new Float64Array(count);
  const weights = new Float64Array(count);
  const radiusAt = new Float64Array(slices);
  const dz = new Float64Array(slices);
  const chord = [0, 0];
  for (let i = 0; i < slices; i++) {
    const angle = Math.PI * ((i + 0.5) / slices - 0.5);
    radiusAt[i] = radius * Math.cos(angle);
    dz[i] = radiusAt[i] * Math.PI / slices;
  }

  function interval(s, nx, ny, r, a, span, chord) {
    // T=(ny,-nx), N=(nx,ny). The cylinder has two straight walls, joined
    // to end ellipses. The extrema on this line determine its exact endpoints.
    let lower = Infinity, upper = -Infinity;
    if (Math.abs(nx) > 1e-10) {
      for (let side = -1; side <= 1; side += 2) {
        const w = (side * r - s * ny) / nx;
        if (Math.abs(-nx * s + ny * w) <= stem + 1e-9) {
          lower = Math.min(lower, w);
          upper = Math.max(upper, w);
        }
      }
    }
    const shear = nx * ny * (r * r - a * a) / (span * span);
    for (let end = -1; end <= 1; end += 2) {
      const y = end * stem;
      const ds = s + nx * y;
      if (Math.abs(ds) > span) continue;
      const middle = ny * y + shear * ds;
      const width = r * a / span * Math.sqrt(Math.max(0, 1 - (ds / span) ** 2));
      lower = Math.min(lower, middle - width);
      upper = Math.max(upper, middle + width);
    }
    chord[0] = lower;
    chord[1] = upper;
  }

  // Full ellipse at a given axial centre, expressed in interface coordinates.
  // At the bottom, intersecting it with the flat-bottomed vessel leaves only
  // its inward half. Its volume is subtracted from the outer integration.
  function ellipseChord(s, nx, ny, r, a, span, centerY, result) {
    const ds = s + nx * centerY;
    if (Math.abs(ds) > span) {
      result[0] = Infinity;
      result[1] = -Infinity;
      return;
    }
    const shear = nx * ny * (r * r - a * a) / (span * span);
    const middle = ny * centerY + shear * ds;
    const width = r * a / span * Math.sqrt(Math.max(0, 1 - (ds / span) ** 2));
    result[0] = middle - width;
    result[1] = middle + width;
  }

  function clipBand(chord, axis, offset, min, max) {
    if (Math.abs(axis) < 1e-10) {
      if (offset < min || offset > max) {
        chord[0] = Infinity;
        chord[1] = -Infinity;
      }
      return;
    }
    const p = (min - offset) / axis;
    const q = (max - offset) / axis;
    chord[0] = Math.max(chord[0], Math.min(p, q));
    chord[1] = Math.min(chord[1], Math.max(p, q));
  }

  function solve(fraction, normal, modes) {
    const [nx, ny] = normal;
    const endSpan = Math.hypot(radius * ny, cap * nx);
    const halfSpan = inwardFloor
      ? Math.abs(nx) * height / 2 + Math.abs(ny) * radius
      : Math.abs(nx) * stem + endSpan;
    function displacement(s) {
      const k = Math.PI * s / halfSpan;
      return radius * (modes[0] * Math.sin(k / 2) + modes[1] * Math.cos(k));
    }

    let capacity = 0, low = Infinity, high = -Infinity;
    let index = 0;
    for (let i = 0; i < slices; i++) {
      const r = radiusAt[i], a = r * cap / radius;
      const span = endSpan * r / radius;
      const extent = inwardFloor
        ? Math.abs(nx) * height / 2 + Math.abs(ny) * r
        : Math.abs(nx) * stem + span;
      // Integrating s=extent*sin(angle) also resolves the narrow domed ends.
      for (let j = 0; j < strips; j++) {
        const phi = Math.PI * ((j + 0.5) / strips - 0.5);
        const s = extent * Math.sin(phi);
        const weight = dz[i] * extent * Math.cos(phi) * Math.PI / strips;
        if (inwardFloor) {
          chord[0] = -Infinity;
          chord[1] = Infinity;
          clipBand(chord, nx, s * ny, -r, r);
          clipBand(chord, ny, -s * nx, -height / 2, stem);
          const rectLow = chord[0], rectHigh = chord[1];
          ellipseChord(s, nx, ny, r, a, span, stem, chord);
          if (rectLow <= rectHigh) {
            chord[0] = Math.min(chord[0], rectLow);
            chord[1] = Math.max(chord[1], rectHigh);
          }
        } else {
          interval(s, nx, ny, r, a, span, chord);
        }
        const outerLow = chord[0], outerHigh = chord[1];
        if (outerLow >= outerHigh) continue;
        const wave = displacement(s);
        const length = outerHigh - outerLow;
        starts[index] = outerLow - wave;
        lengths[index] = length;
        weights[index++] = weight;
        capacity += weight * length;
        low = Math.min(low, outerLow - wave);
        high = Math.max(high, outerHigh - wave);
        if (inwardFloor) {
          ellipseChord(s, nx, ny, r, a, span, -height / 2, chord);
          const excludedLow = Math.max(outerLow, chord[0]);
          const excludedLength = Math.min(outerHigh, chord[1]) - excludedLow;
          if (excludedLength > 0) {
            starts[index] = excludedLow - wave;
            lengths[index] = excludedLength;
            weights[index++] = -weight;
            capacity -= weight * excludedLength;
          }
        }
      }
    }
    const target = Math.max(0, Math.min(1, fraction)) * capacity;
    for (let iteration = 0; iteration < 18; iteration++) {
      const h = (low + high) / 2;
      let volume = 0;
      for (let k = 0; k < index; k++) {
        volume += weights[k] * Math.min(lengths[k], Math.max(0, h - starts[k]));
      }
      if (volume < target) low = h;
      else high = h;
    }
    const level = (low + high) / 2;
    // Centre the magnifier on a visible patch. The mean plane's intercept
    // with the tank centreline may be outside the vessel during a turn.
    if (inwardFloor) {
      // A low fill can form two disconnected patches at z=0. Their average
      // would put the camera inside the dome. Pick a point with clearance to
      // both ends and the sidewall instead.
      let clearance = -Infinity;
      let anchor = [0, 0];
      for (let k = 0; k <= 200; k++) {
        const s = halfSpan * Math.sin(Math.PI * (k / 200 - 0.5));
        const w = level + displacement(s);
        const x = ny * s + nx * w;
        const y = -nx * s + ny * w;
        const dome = cap * Math.sqrt(Math.max(0, 1 - (x / radius) ** 2));
        const gap = Math.min(radius - Math.abs(x), y + height / 2 - dome, stem + dome - y);
        if (gap > clearance) {
          clearance = gap;
          anchor = [x, y];
        }
      }
      return { level, halfSpan, anchor };
    }
    let bestS = 0, widest = -Infinity, sum = 0, area = 0;
    for (let k = 0; k < 81; k++) {
      const phi = Math.PI * ((k + 0.5) / 81 - 0.5);
      const s = halfSpan * Math.sin(phi);
      const w = level + displacement(s);
      const x = ny * s + nx * w;
      const y = -nx * s + ny * w;
      const capDepth = Math.max(0, Math.abs(y) - stem) / cap;
      const zz = radius ** 2 * (1 - capDepth ** 2) - x * x;
      if (zz > widest) { widest = zz; bestS = s; }
      if (zz > 0) {
        const weight = Math.sqrt(zz) * Math.cos(phi);
        sum += s * weight;
        area += weight;
      }
    }
    if (area > 0) {
      const mean = sum / area;
      interval(mean, nx, ny, radius, cap, endSpan, chord);
      const w = level + displacement(mean);
      if (w >= chord[0] && w <= chord[1]) bestS = mean;
    }
    interval(bestS, nx, ny, radius, cap, endSpan, chord);
    const w = Math.max(chord[0], Math.min(chord[1], level + displacement(bestS)));
    return { level, halfSpan, anchor: [ny * bestS + nx * w, -nx * bestS + ny * w] };
  }
  return solve;
}
