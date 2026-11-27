import { START, END, readoutAt } from './mission.js';

const width = 300,
  height = 48,
  pad = 3;
const ordinate = (value, max) => height - pad - (value / max) * (height - pad * 2);
function trace(values, max) {
  let d = '',
    gap = true;
  for (let i = 0; i < values.length; i++) {
    const val = values[i];
    if (val === null) {
      gap = true;
      continue;
    }
    // Keep gap boundaries and a representative sample per screen pixel.
    const stride = Math.max(1, Math.floor(values.length / width));
    if (!gap && i % stride && i !== values.length - 1 && values[i + 1] !== null) continue;
    const x = pad + ((width - 2 * pad) * i) / (values.length - 1);
    d += (gap ? 'M' : 'L') + x.toFixed(2) + ' ' + ordinate(val, max).toFixed(2) + ' ';
    gap = false;
  }
  return d;
}
export function createTelemetryChart(container) {
  container.innerHTML = `<div class="plot-label"><span>全程趋势</span><div><i></i>高度 <i></i>速度</div></div>
    <svg viewBox="0 0 300 48" preserveAspectRatio="none" role="img" aria-label="当前级直播高度与速度的全程趋势，两条曲线分别归一化">
      <defs><pattern id="chart-grid" width="30" height="15" patternUnits="userSpaceOnUse"><path d="M30 0H0v15" fill="none" stroke="#303638" stroke-width=".7"/></pattern></defs>
      <rect width="300" height="48" fill="url(#chart-grid)"/>
      <path class="alt-line"/><path class="vel-line"/>
      <g class="plot-cursor"><path d="M0 0v48"/><circle r="2.6"/></g>
    </svg>`;
  const altitudePath = container.querySelector('.alt-line'),
    speedPath = container.querySelector('.vel-line');
  const cursor = container.querySelector('.plot-cursor'),
    dot = cursor.querySelector('circle');
  let selected, endTime, highest;
  return (stage, time, state) => {
    if (selected !== stage) {
      selected = stage;
      endTime = stage === 'booster' ? 427 : END;
      const readings = Array.from({ length: endTime - START + 1 }, (_, i) =>
        readoutAt(START + i, stage),
      );
      const altitudes = readings.map((reading) => reading.altitude);
      const speeds = readings.map((reading) => reading.speed);
      highest = Math.max(...altitudes);
      altitudePath.setAttribute('d', trace(altitudes, highest));
      speedPath.setAttribute('d', trace(speeds, Math.max(...speeds)));
    }
    const x = pad + (width - 2 * pad) * Math.min(1, (time - START) / (endTime - START));
    cursor.setAttribute('transform', 'translate(' + x.toFixed(2) + ' 0)');
    const altitude = state[stage + 'Alt'];
    dot.style.display = altitude === null ? 'none' : '';
    if (altitude !== null) dot.setAttribute('cy', ordinate(altitude, highest).toFixed(2));
  };
}
