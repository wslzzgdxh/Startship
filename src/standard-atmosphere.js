// U.S. Standard Atmosphere 1976, geometric altitude (km) and density (kg/m³).
// Rounded samples span the mission's full height range, including reentry.
// https://ntrs.nasa.gov/citations/19770009539
const logDensity = [
  [0, 1.225], [5, 0.7364], [10, 0.4135], [15, 0.1948], [20, 0.08891],
  [30, 0.01841], [40, 0.003996], [50, 0.001027], [60, 3.097e-4], [70, 8.283e-5],
  [80, 1.846e-5], [90, 3.44e-6], [100, 5.604e-7], [110, 9.674e-8], [120, 2.220e-8],
  [140, 3.831e-9], [160, 1.234e-9], [180, 5.194e-10], [200, 2.541e-10], [220, 1.367e-10],
].map(([km, density]) => [km, Math.log(density)]);

export function airDensity(altitudeKm) {
  const h = Math.max(0, altitudeKm);
  const i = logDensity.findIndex(([km]) => km > h);
  const upper = i < 0 ? logDensity.length - 1 : i;
  const [lo, logLo] = logDensity[upper - 1], [hi, logHi] = logDensity[upper];
  return Math.exp(logLo + (logHi - logLo) * (h - lo) / (hi - lo));
}
