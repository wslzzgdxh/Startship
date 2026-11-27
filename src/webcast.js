import telemetry from './data/ift5-telemetry.json' with { type: 'json' };

export const webcastSource =
  'https://github.com/SofieBrink/StarshipTelemetryExtractor/blob/88c01a780ea26c862923e1145b70dad1aaf52583/Examples/IFT-5%20Telemetry.csv';
export const webcastLicense = new URL('./data/IFT5-LICENSE.txt', import.meta.url).href;

// The public HUD shows integer km and km/h. Hold the last displayed second
// instead of inventing additional precision or interpolating across a dropout.
export function lookupWebcast(time, stage) {
  if (!Number.isFinite(time) || (stage !== 'booster' && stage !== 'ship')) return null;
  const { start, samples } = telemetry[stage];
  const row = samples[Math.floor(time) - start];
  if (!row || (row[0] === null && row[1] === null)) return null;
  return { altitude: row[0], speed: row[1] };
}
