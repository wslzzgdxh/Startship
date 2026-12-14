import { flight15Times as T, flight15Spec } from './flight15.js';
import { createVolumeSolver } from './tank-volume.js';

const saturate = (value) => Math.max(0, Math.min(1, value));
function ramp(t, a, b) {
  const p = saturate((t - a) / (b - a));
  return p * p * (3 - 2 * p);
}

// Fractions spent are illustration inputs, not B22/S42 measurements. The first
// boostback ended early. Published insertion and deorbit windows last 20/10 s.
const burns = {
  booster: [
    [T.liftoff, T.staging, 0.83],
    [T.boostback, T.coast, 0.11],
    [T.landingBurn, T.boosterOcean, 0.04],
  ],
  ship: [
    [T.staging, T.seco, 0.86],
    [T.insertion, T.insertion + 20, 0.043],
    [T.deorbit, T.deorbit + 10, 0.025],
    [T.flip - 2, T.catch, 0.052],
  ],
};

export function sampleFlight15Tanks(stage, seconds) {
  const t = Math.max(T.start, Math.min(T.catch, Number.isFinite(seconds) ? seconds : T.start));
  if (stage === 'booster' && t >= T.boosterOcean) {
    return { t, fraction: null, residualT: null, free: 0, tilt: 0, label: '一级海上终止 · 监测结束' };
  }
  let fraction = 1;
  for (const [begin, end, spent] of burns[stage]) fraction -= spent * saturate((t - begin) / (end - begin));
  let free, tilt;
  if (stage === 'booster') {
    free = ramp(t, T.coast, T.coast + 14) * (1 - ramp(t, T.landingBurn, T.landingBurn + 5));
    tilt = 0.6 * Math.sin(Math.PI * saturate((t - T.staging) / 24));
  } else {
    const beforeInsertion = ramp(t, T.seco, T.seco + 12) * (1 - ramp(t, T.insertion, T.insertion + 5));
    const orbitalCoast =
      ramp(t, T.insertion + 20, T.insertion + 32) * (1 - ramp(t, T.deorbit, T.deorbit + 4));
    const afterDeorbit = ramp(t, T.deorbit + 10, T.deorbit + 22) * (1 - ramp(t, T.entry, T.entry + 160));
    free = beforeInsertion + orbitalCoast + afterDeorbit;
    tilt = 1.25 * ramp(t, T.entry, T.entry + 160) * (1 - ramp(t, T.flip - 2, T.catch));
  }
  const reentry = stage === 'ship' && t > T.entry && t < T.flip;
  const label =
    free > 0.5
      ? '滑行 · 微重力液团示意'
      : t < T.liftoff || t === T.catch
        ? '支承状态 · 液体沉降'
        : reentry
          ? '再入减速 · 向迎风侧聚集'
          : '受推或过渡 · 液面响应';
  return { t, fraction, residualT: flight15Spec[stage].propellantT * fraction, free, tilt, label };
}

// Dimensionless domed vessels avoid implying a measured internal V3 layout.
const cap = 0.44;
const tanks = [
  { key: 'methane', short: 'CH₄', title: '液态甲烷', color: '#ecac68', dark: '#70503a', height: 2.35 },
  { key: 'oxygen', short: 'LOX', title: '液氧', color: '#6dd1df', dark: '#285268', height: 3 },
];
const solveVolume = tanks.map(({ height }) => createVolumeSolver(1, height, cap, { slices: 12, strips: 24 }));
function outline(height) {
  const s = height / 2 - cap;
  return (
    'M-1 ' +
    s +
    ' V' +
    -s +
    ' A1 ' +
    cap +
    ' 0 0 1 1 ' +
    -s +
    ' V' +
    s +
    ' A1 ' +
    cap +
    ' 0 0 1 -1 ' +
    s +
    ' Z'
  );
}

function fluidProfile(i, state) {
  const { fraction, t, tilt } = state;
  const nx = -Math.sin(tilt),
    ny = Math.cos(tilt);
  const disturbance = t > 0 && t < T.catch ? Math.min(1, (t - T.liftoff) / 3) : 0;
  const modes = [
    0.095 * disturbance * Math.sin(0.64 * t + i),
    0.031 * disturbance * Math.sin(1.03 * t + 2 * i),
  ];
  const fill = 0.94 * fraction;
  const { level, halfSpan } = solveVolume[i](fill, [nx, ny], modes);
  const coords = (s, w) => (ny * s + nx * w).toFixed(4) + ' ' + (-nx * s + ny * w).toFixed(4);
  let surface = '';
  for (let j = 0; j <= 32; j++) {
    const s = halfSpan * (j / 16 - 1),
      k = (Math.PI * s) / halfSpan;
    const w = level + modes[0] * Math.sin(k / 2) + modes[1] * Math.cos(k);
    surface += (j === 0 ? 'M' : ' L') + coords(s, w);
  }
  return { surface, liquid: surface + ' L' + coords(halfSpan, -4) + ' L' + coords(-halfSpan, -4) + ' Z' };
}

let panelId = 0;
export function createFlight15TankPanel(mount) {
  const prefix = 'v3-tank-' + ++panelId + '-';
  const id = (name) => prefix + name;
  function tankDef(tank) {
    const key = tank.key,
      shape = outline(tank.height);
    return `<linearGradient id="${id(key + '-paint')}">
        <stop stop-color="${tank.dark}"/><stop offset=".35" stop-color="${tank.color}" stop-opacity=".86"/>
        <stop offset=".78" stop-color="${tank.dark}"/><stop offset="1" stop-color="${tank.color}" stop-opacity=".7"/>
      </linearGradient>
      <clipPath id="${id(key + '-clip')}"><path d="${shape}"/></clipPath>
      <g id="${id(key)}">
        <path d="${shape}" fill="#162b36"/>
        <g clip-path="url(#${id(key + '-clip')})">
          <g data-settled="${key}">
            <path data-fill="${key}" fill="url(#${id(key + '-paint')})"/>
            <path data-surface="${key}" fill="none" stroke="${tank.color}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
          </g>
          <g data-free="${key}" fill="url(#${id(key + '-paint')})" stroke="${tank.color}" stroke-width=".01">
            <circle/><circle/><circle/></g>
          <path d="M-.89 -2 V2 M.91 -2 V2" opacity=".18" stroke="#c1dce3" stroke-width=".026"/>
        </g>
        <path d="${shape}" fill="none" stroke="#bed0d4" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
      </g>`;
  }
  mount.innerHTML = `<figure class="tank-figure">
    <svg role="img" aria-label="贮箱示意剖面和所选推进剂的局部视图" viewBox="0 0 360 218" width="100%" style="display:block;background:#10202a">
      <defs>
        <pattern id="${id('grid')}" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0 H0 V18" fill="none" stroke="#8bb4bd" opacity=".12"/></pattern>
        ${tanks.map(tankDef).join('')}
      </defs>
      <rect width="360" height="218" fill="url(#${id('grid')})"/>
      <g font-family="sans-serif" font-size="12" fill="#b5ced3">
        <text x="16" y="20" data-stage-name></text><text x="160" y="20" data-detail-name></text>
      </g>
      <g data-drawing>
        <g fill="#9db2be" fill-opacity=".12" stroke="#9db2be" stroke-linejoin="round">
          <path data-hull/><path data-hardware/>
        </g>
        <use href="#${id('methane')}" transform="translate(62 87) scale(16 -16)"/>
        <use href="#${id('oxygen')}" transform="translate(62 136) scale(16 -16)"/>
        <path data-leader fill="none" stroke="#88a7ab" stroke-dasharray="3 4"/>
        <use data-focus transform="translate(215 113) scale(52 -52)"/>
      </g>
      <text x="215" y="207" data-label text-anchor="middle" fill="#b2c5c7" font-family="sans-serif" font-size="11"></text>
    </svg>
    <figcaption class="tank-caption"><div class="tank-reading"><span>本级模型余量</span><strong data-estimate></strong></div>
      <div class="tank-legend" role="group" aria-label="切换贮箱局部视图">
        ${tanks.map((p) => `<button type="button" data-vessel="${p.key}"><i class="${p.key}-key"></i>${p.title}<b>${p.short}</b></button>`).join('')}
      </div>
    </figcaption>
    <p class="tank-note">模型假设满载起飞，按点火阶段扣减。两箱同步按比例显示，箱形、分段耗量和液体运动均为示意。</p></figure>`;
  const get = (selector) => mount.querySelector(selector);
  const bindings = tanks.map(({ key }) => ({
    settled: get('[data-settled="' + key + '"]'),
    free: get('[data-free="' + key + '"]'),
    fill: get('[data-fill="' + key + '"]'),
    surface: get('[data-surface="' + key + '"]'),
  }));
  const drawing = get('[data-drawing]'),
    label = get('[data-label]'),
    estimate = get('[data-estimate]');
  const stageName = get('[data-stage-name]'),
    hull = get('[data-hull]'),
    hardware = get('[data-hardware]');
  let stage, time;
  function update(nextStage, seconds) {
    if (time === seconds && stage === nextStage) return;
    if (nextStage !== stage) {
      stage = nextStage;
      const ship = stage === 'ship';
      stageName.textContent = ship ? '二级星舰' : '超级重型助推器';
      hull.setAttribute(
        'd',
        ship ? 'M42 174 V85 Q42 48 62 29 Q82 48 82 85 V174 Z' : 'M42 42 L82 42 V174 H42 Z',
      );
      hardware.setAttribute(
        'd',
        ship
          ? 'M42 71 L33 78 L33 63 L44 57 M82 71 L91 78 L91 63 L80 57 M42 149 L29 172 L29 180 L42 174 M82 149 L95 172 L95 180 L82 174'
          : 'M42 53 L29 59 V66 L42 62 M82 53 L95 59 V66 L82 62 M42 171 L36 181 H88 L82 171',
      );
    }
    time = seconds;
    const state = sampleFlight15Tanks(stage, time);
    label.textContent = state.label;
    if (state.fraction === null) {
      estimate.textContent = '—';
      drawing.setAttribute('opacity', '.35');
      for (const view of bindings) {
        view.settled.setAttribute('opacity', '0');
        view.free.setAttribute('opacity', '0');
      }
      return;
    }
    drawing.setAttribute('opacity', '1');
    estimate.textContent = '约 ' + (Math.round(state.residualT / 10) * 10).toLocaleString('zh-CN') + ' t';
    tanks.forEach((tank, i) => {
      const view = bindings[i];
      view.settled.setAttribute('opacity', 1 - state.free);
      view.free.setAttribute('opacity', state.free);
      if (state.free < 1) {
        const { surface, liquid } = fluidProfile(i, state);
        view.surface.setAttribute('d', surface);
        view.fill.setAttribute('d', liquid);
      }
      if (state.free > 0) {
        // In coast, show one free-surface configuration without a preferred down.
        // Sphere volumes scale with the illustrated inventory in this domed vessel.
        const sphereR = Math.cbrt(0.75 * (tank.height - 2 * cap + (4 * cap) / 3) * 0.94 * state.fraction);
        const phase = state.t / 41 + i;
        const offsets = [
          [0.22 * Math.cos(phase), 0.24 * Math.sin(phase)],
          [0.68, -0.45],
          [-0.57, 0.72],
        ];
        const shares = [0.94, 0.04, 0.02];
        [...view.free.children].forEach((circle, j) => {
          circle.setAttribute('r', sphereR * Math.cbrt(shares[j]));
          circle.setAttribute('cx', offsets[j][0]);
          circle.setAttribute('cy', offsets[j][1] + 0.044 * Math.sin(phase + j));
        });
      }
    });
  }
  const buttons = [...mount.querySelectorAll('[data-vessel]')];
  function focus(tank) {
    get('[data-focus]').setAttribute('href', '#' + id(tank.key));
    get('[data-detail-name]').textContent = tank.title + ' · 局部剖面';
    get('[data-leader]').setAttribute(
      'd',
      'M83 ' + (tank.key === 'methane' ? 87 : 136) + ' H108 L142 113 H161',
    );
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vessel === tank.key)));
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => focus(tanks[i])));
  focus(tanks[0]);
  update('booster', T.start);
  return update;
}
