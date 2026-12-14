import { trackIntervalPressure, trackIntervalSpeed } from './flight15.js';

// The basemap is equirectangular. Plot upper-stage fixes on the same datum
// and break the path at the antimeridian and wherever the feed has a gap.
const cx = (lon) => lon + 180;
const cy = (lat) => 90 - lat;

export function createFlight15Map(container, sampleTrack) {
  container.innerHTML = `<figure class="ship-track">
    <div class="ship-track-map"><svg viewBox="0 0 360 180" role="img" aria-label="二级星下点与最近九十分钟的地面航迹">
      <path class="ship-track-grid" d="M0 45H360 M0 90H360 M0 135H360 M90 0V180 M180 0V180 M270 0V180"/>
      <path class="ship-track-path"/><circle r="2.6" class="ship-track-fix" visibility="hidden"/></svg></div>
    <figcaption><b>二级位置</b><span class="track-position">—</span></figcaption>
    <figcaption><b>椭球高度</b><span class="track-height">—</span></figcaption>
    <figcaption><b>区间均速（估算）</b><span class="track-speed">—</span></figcaption>
    <figcaption><b>区间动压（估算）</b><span class="track-pressure">—</span></figcaption>
    <p>二级近 90 分钟航迹。位置在相邻点间插值。动压按区间均速和标准大气估算，仅在 120 km 以下显示。</p></figure>`;
  const trail = container.querySelector('.ship-track-path');
  const marker = container.querySelector('.ship-track-fix');
  const position = container.querySelector('.track-position');
  const height = container.querySelector('.track-height');
  const speed = container.querySelector('.track-speed');
  const pressure = container.querySelector('.track-pressure');
  const degrees = (n, positive, negative) => Math.abs(n).toFixed(2) + '° ' + (n < 0 ? negative : positive);
  let lastBucket = null;
  return (t) => {
    const bucket = Math.floor(t / 30);
    if (lastBucket !== bucket) {
      let previous = null,
        path = '';
      for (let sample = bucket * 30 - 5400; sample <= t; sample += 30) {
        const fix = sampleTrack(sample);
        if (fix) {
          const continuous = previous && Math.abs(previous.longitude - fix.longitude) <= 180;
          path +=
            (continuous ? 'L' : 'M') + cx(fix.longitude).toFixed(2) + ' ' + cy(fix.latitude).toFixed(2) + ' ';
        }
        previous = fix;
      }
      trail.setAttribute('d', path);
      lastBucket = bucket;
    }
    const fix = sampleTrack(t);
    marker.setAttribute('visibility', fix ? 'visible' : 'hidden');
    if (fix) {
      marker.setAttribute('cx', cx(fix.longitude));
      marker.setAttribute('cy', cy(fix.latitude));
    }
    position.textContent = fix
      ? degrees(fix.latitude, 'N', 'S') + ' · ' + degrees(fix.longitude, 'E', 'W')
      : '该时刻无位置样本';
    height.textContent = fix ? fix.altitudeKm.toFixed(1) + ' km' : '—';
    const average = trackIntervalSpeed(t);
    speed.textContent = average == null ? '—' : average.toLocaleString('en-US') + ' km/h';
    const q = trackIntervalPressure(t);
    pressure.textContent = q == null ? '—' : q.toFixed(2) + ' kPa';
  };
}
