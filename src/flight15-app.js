import { icon, mountIcons } from './icons.js';
import { engineMap } from './engine-map.js';
import { BOARDING_DURATION, boardingPhase } from './boarding.js';
import {
  flight15Events,
  flight15Engines,
  flight15Times,
  flight15Sources,
  flight15Spec,
  sampleFlight15,
  sampleFlight15Track,
} from './flight15.js';
import { createFlight15Map } from './flight15-map.js';
import { structureViews } from './flight15-footage.js';
import { createViewportRecorder } from './viewport-recorder.js';

const $ = (id) => document.getElementById(id);
const times = flight15Times;
const start = times.start,
  end = times.catch;
const cameras = {
  wide: '全景追踪',
  booster: '助推器',
  ship: '星舰',
  engine: '发动机',
  cabin: '驾驶舱',
  boarding: '入舱演练',
};
const stations = { commander: '指令长席', pilot: '驾驶员席', overview: '全舱', exterior: '舷窗外侧' };
const navTitles = { console: '仿真控制台', systems: '系统检视', archive: '任务档案' };
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const btn = (key, value, label) =>
  '<button type="button" data-' + key + '="' + value + '">' + label + '</button>';
function clock(seconds, short = false) {
  const s = Math.floor(Math.abs(seconds) + 0.0001);
  const parts = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60];
  if (short && !parts[0]) parts.shift();
  return parts.map((n) => String(n).padStart(2, '0')).join(':');
}
const met = (t, short) => (t < 0 ? '−' : '+') + clock(t, short);
const heading = (name, mark, en) =>
  '<div class="panel-head"><h2><span class="accent-icon">' +
  icon(mark) +
  '</span>' +
  name +
  ' <small>' +
  en +
  '</small></h2></div>';
const sources = flight15Sources
  .map(
    (s) =>
      '<div class="source-item"><a href="' +
      s.url +
      '" target="_blank" rel="noopener noreferrer">' +
      s.title +
      '</a><small>' +
      s.note +
      '</small></div>',
  )
  .join('');
const milestones = [
  [0, '升空'],
  [times.staging, '热分离'],
  [times.boosterOcean, '一级海上终止'],
  [times.deploy, '部署卫星'],
  [times.deorbit, '离轨'],
  [times.entry, '再入'],
  [end, '二级塔捕'],
];
const query = new URLSearchParams(location.search);
let detail = Object.hasOwn(structureViews, query.get('detail')) ? query.get('detail') : null;
const view = structureViews[detail]?.mode ?? query.get('view'),
  queryTime = Number(query.get('t'));
const isTimedLink = query.has('t') && Number.isFinite(queryTime);
let missionTime =
  structureViews[detail]?.t ?? (view !== 'boarding' && isTimedLink ? clamp(queryTime, start, end) : start);
let mode = Object.hasOwn(cameras, view) ? view : 'wide';
if (mode === 'booster' && missionTime >= times.boosterOcean + 8) mode = 'wide';
let seat = Object.hasOwn(stations, query.get('seat')) ? query.get('seat') : 'commander';
let boardTime = mode === 'boarding' && isTimedLink ? clamp(queryTime, 0, BOARDING_DURATION) : 0;
let boardPlaying = mode === 'boarding' && !isTimedLink,
  previousMode = 'wide';
let tab = 'console',
  playing = false,
  rate = 1,
  lastFrame = performance.now(),
  lastPaint = -Infinity;
let world,
  monitor = 'booster',
  monitorAuto = true;

$('camera-buttons').innerHTML = Object.entries(cameras)
  .map(([k, v]) => btn('cam', k, v))
  .join('');
$('milestones').innerHTML = milestones
  .map(
    ([t, name]) =>
      '<button data-jump-time="' +
      t +
      '"><b></b><span>' +
      name +
      '</span><small>' +
      met(t, true) +
      '</small></button>',
  )
  .join('');
$('scrub').min = start;
$('scrub').max = end;
$('boarding-scrub').max = BOARDING_DURATION;
for (const speed of [1000, 3600]) $('rate').add(new Option(speed + '×', String(speed)));
document
  .querySelector('.sequence-panel')
  .insertAdjacentHTML(
    'beforeend',
    '<div class="phase-summary"><strong id="phase-title"></strong><p id="phase-desc"></p></div>',
  );

const booster = flight15Spec.booster,
  ship = flight15Spec.ship;
function vehicleTable() {
  return (
    '<table class="vehicle-specs"><thead><tr><th>级段</th><th>高度</th><th>发动机</th><th>名义推进剂装量</th></tr></thead><tbody>' +
    [
      [booster, 'Super Heavy'],
      [ship, 'Starship'],
    ]
      .map(
        ([v, name]) =>
          '<tr><th scope="row">' +
          name +
          '</th><td>' +
          v.heightM +
          ' m</td><td>' +
          v.engines +
          ' 台</td><td>' +
          v.propellantT.toLocaleString('en-US') +
          ' t</td></tr>',
      )
      .join('') +
    '</tbody></table>'
  );
}
const specNote = '名义装量合计液氧与液态甲烷。第五次试飞与第十五次飞行采用不同代际的箭体。';
document.querySelector('.dynamics-panel').innerHTML =
  heading('V3 箭体与推进剂', 'systems', 'VEHICLE') +
  '<div class="detail-body">' +
  vehicleTable() +
  '<p>整箭高约 124.4 m，筒段直径 9 m。' +
  specNote +
  '</p></div>';
document.querySelector('.dynamics-panel h2').id = 'dynamics-title';
const enginePanel = document.querySelector('.panel.engines');
enginePanel.querySelector('h2 small').textContent = '点火示意';
document.querySelector('.main-column').append(enginePanel);
document.querySelector('.side-column').innerHTML =
  '<section class="panel telemetry">' +
  heading('任务状态', 'pulse', 'FLIGHT 15') +
  '<div class="status-rows"><div><span>任务时钟</span><b id="f15-met"></b></div>' +
  '<div><span>Super Heavy</span><b id="f15-booster"></b></div><div><span>Starship</span><b id="f15-ship"></b></div>' +
  '<div><span>Starlink V3</span><b id="f15-payload"></b></div></div><div id="f15-track"></div></section>' +
  '<section class="panel tank-panel" id="f15-tanks">' +
  heading('推进剂贮箱', 'drop', 'PROPELLANT') +
  '<div class="tele-target"><span>监测对象</span><div class="stage-switch">' +
  btn('monitor', 'booster', '助推器') +
  btn('monitor', 'ship', '星舰') +
  '</div></div>' +
  '<div id="f15-section"></div><div class="status-rows"><div><span>本级名义装量</span><b id="f15-nominal"></b></div>' +
  '<div><span>飞行实际余量</span><b>无公开逐秒读数</b></div></div></section>' +
  '<section class="panel ground">' +
  heading('任务依据', 'book', 'SOURCES') +
  '<div class="detail-body"><p>时钟采用 SpaceX 公布的近似时序。两级结局取自飞后复盘，二级星下点与椭球高度来自存档位置记录。一级航迹与箭体姿态为可视化估算。</p>' +
  '<a class="mission-link" href="#archive">查看任务记录与来源</a></div></section>';
const cards = [
  [
    'catch',
    'Starbase 二号台',
    '二号塔高约 145 m，配有导流槽和较短的电动回收臂。Flight 15 的发射与二级回收均在二号台完成。',
    'wide',
    start,
    '查看发射台',
  ],
  [
    'flight',
    'Super Heavy V3',
    '一级采用三片栅格舵和一体式热分离结构。返推提前结束后转向海上，最终悬停关机并触发飞行终止系统。',
    'booster',
    times.staging,
    '跟随一级分离',
  ],
  [
    'orbit',
    '卫星部署与返航',
    '星舰部署 26 颗 Starlink V3，经历长时间在轨飞行，随后离轨、再入并返回得州。',
    'ship',
    times.deploy,
    '查看部署',
  ],
  [
    'catch',
    '二级进塔',
    '返回时星舰穿过云层，点燃三台发动机进行着陆翻转，塔臂首次从轨道飞行后接住星舰二级。',
    'wide',
    end - 24,
    '查看最后 24 秒',
  ],
  [
    'view',
    '乘员概念驾驶舱',
    '可从两个驾驶席和舷窗观察任务，或在全舱查看飞行员与设备。此次任务为无人卫星发射。',
    'cabin',
    42617,
    '进入驾驶舱',
  ],
  [
    'view',
    '飞行员入舱',
    '演练参考 NASA 商业载人任务的入舱流程，使用独立的 38 秒时钟。',
    'boarding',
    0,
    '开始入舱演练',
  ],
];
function videoLinks(preset) {
  return preset.clips
    .map(([name, url]) => {
      const seconds = parseInt(new URL(url).searchParams.get('t'), 10);
      return `<a class="mission-link" href="${url}" target="_blank" rel="noopener noreferrer">${name} · ${clock(seconds, true)} ↗</a>`;
    })
    .join('');
}
const comparisons = Object.entries(structureViews)
  .map(
    ([key, preset]) =>
      `<article class="footage-item">
    <div><h3>${preset.title}</h3><p>${preset.note}</p></div>
    <div class="footage-links">${videoLinks(preset)}</div>
    <button type="button" data-structure="${key}" aria-label="查看${preset.title}的模型特写">模型特写</button>
  </article>`,
  )
  .join('');
$('systems-view').innerHTML =
  '<section class="panel footage">' +
  heading('现场影像对照', 'camera', 'FLIGHT 15') +
  '<p>选择模型特写后可拖动旋转、滚轮缩放。下列链接在 YouTube 打开，时间码为视频进度。NSF 指 NASASpaceflight。</p>' +
  comparisons +
  '</section>' +
  '<div class="system-list">' +
  cards
    .map(
      ([mark, title, desc, cam, t, action]) =>
        '<article class="panel system-card">' +
        icon(mark) +
        '<h3>' +
        title +
        '</h3><p>' +
        desc +
        '</p>' +
        '<button data-inspect-mode="' +
        cam +
        '" data-inspect-time="' +
        t +
        '">' +
        action +
        '</button></article>',
    )
    .join('') +
  '</div>';
$('archive-view').innerHTML =
  '<div class="detail-grid"><article class="panel">' +
  heading('第十五次飞行', 'flight', 'STARSHIP FLIGHT 15') +
  '<div class="detail-body"><small class="eyebrow">2026.11.13–14 &nbsp; / &nbsp; STARBASE, TX</small>' +
  '<h3>二级从轨道返回发射塔</h3><p>Super Heavy 从二号台升空并完成热分离，之后转向海上。星舰进入轨道、释放 26 颗卫星，约 22.5 小时后回到发射场，由塔臂捕获。</p>' +
  '<p>事件结果采用飞后复盘。轨道与再入动画在公开事件间插值，回放中的驾驶舱和航天员是概念设计。航天员流程参考 NASA 的商业载人计划。</p>' +
  '<a class="mission-link" href="?mission=5#archive">2024 年 Flight 5 历史档案</a></div></article><article class="panel">' +
  heading('原始资料', 'book', 'REFERENCES') +
  '<div class="detail-body sources">' +
  sources +
  '<div class="source-item"><a href="https://www.nasa.gov/wp-content/uploads/2020/02/ppt_launch_day_play-by-play_dm-2_508.pdf" target="_blank" rel="noopener">NASA · Demo-2 发射日乘员流程</a><small>概念登舱演练与约束带操作参考。</small></div></div></article></div>';
const updateMap = createFlight15Map($('f15-track'), sampleFlight15Track);
mountIcons();

function setPressed(attr, value) {
  document.querySelectorAll('[' + attr + ']').forEach((el) => {
    const selected = el.getAttribute(attr) === value;
    el.setAttribute('aria-pressed', selected);
    el.classList.toggle('selected', selected);
  });
}
function selectDetail(key) {
  if (detail === key) return;
  detail = key;
  const url = new URL(location.href);
  for (const name of ['view', 'seat', 't', 'detail']) url.searchParams.delete(name);
  if (detail) url.searchParams.set('detail', detail);
  history.replaceState(null, '', url);
}
function setMode(next, key = null) {
  selectDetail(key);
  if (next === 'boarding' && mode !== 'boarding') {
    previousMode = mode;
    playing = false;
    boardTime = 0;
    boardPlaying = true;
  } else if (next !== 'boarding') boardPlaying = false;
  if (mode !== next) monitorAuto = next !== 'engine';
  mode = next;
  lastFrame = performance.now();
  paint();
  draw();
}
function go(t, next = mode, key = null) {
  missionTime = clamp(t, start, end);
  playing = false;
  if (next === 'boarding') next = previousMode;
  setMode(next === 'booster' && missionTime >= times.boosterOcean + 8 ? 'wide' : next, key);
}
function jumpTime(t) {
  const next = t === times.boosterOcean ? 'booster' : t >= times.insertion && t !== end ? 'ship' : 'wide';
  go(t, mode === 'cabin' || mode === 'engine' ? mode : next);
}
function toggle() {
  selectDetail(null);
  if (mode === 'boarding') {
    if (boardTime >= BOARDING_DURATION) boardTime = 0;
    boardPlaying = !boardPlaying;
  } else {
    if (missionTime >= end) missionTime = start;
    playing = !playing;
  }
  lastFrame = performance.now();
  paint();
  draw();
}
function scrubBoard(t) {
  boardTime = clamp(t, 0, BOARDING_DURATION);
  boardPlaying = false;
  paint();
  draw();
}
const sections = { console: 'MISSION CONTROL', systems: 'HARDWARE INSPECTION', archive: 'MISSION ARCHIVE' };
function showTab(name) {
  tab = Object.hasOwn(sections, name) ? name : 'console';
  for (const key of Object.keys(sections)) $(key + '-view').hidden = key !== tab;
  document.querySelectorAll('[data-tab]').forEach((button) => {
    button.classList.toggle('active', button.dataset.tab === tab);
    if (button.dataset.tab === tab) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  $('page-title').innerHTML = tab === 'console' ? '<em>Starship</em> 飞行仿真台' : navTitles[tab];
  $('page-kicker').textContent = sections[tab];
  if (tab !== 'console') playing = boardPlaying = false;
  if (location.hash !== '#' + tab) history.replaceState(null, '', '#' + tab);
  paint();
  draw();
}
function setText(id, value) {
  const el = $(id);
  if (el.textContent !== value) el.textContent = value;
}
function progress(input, t, lo, hi) {
  input.value = t;
  input.style.setProperty('--pct', (100 * (t - lo)) / (hi - lo) + '%');
}
let previousEngineKey;
function paintEngines(t) {
  const count = flight15Engines(t)[monitor];
  const isBooster = monitor === 'booster';
  const status = count ? '点火运行' : t < (isBooster ? -3 : times.staging) ? '待点火' : '已关机';
  const key = monitor + count + status;
  if (key === previousEngineKey) return;
  previousEngineKey = key;
  const total = flight15Spec[monitor].engines;
  setText('engine-stage', isBooster ? 'SUPER HEAVY' : 'STARSHIP');
  setText('engine-name', isBooster ? 'Raptor 3' : 'Raptor / RVac');
  setText('engine-total', String(total).padStart(2, '0'));
  setText('engine-count', String(count).padStart(2, '0'));
  setText('engine-status', status);
  $('engine-dot').style.background = count ? 'var(--orange)' : '#8db89f';
  $('engine-map').innerHTML = engineMap(total);
  $('engine-map')
    .querySelectorAll('[data-engine]')
    .forEach((n) => {
      n.classList.toggle('lit', Number(n.dataset.engine) < count);
    });
}
function paint() {
  const board = mode === 'boarding',
    cabin = mode === 'cabin';
  const t = board ? start : missionTime;
  if (monitorAuto)
    monitor =
      board || cabin || mode === 'ship' || (mode !== 'booster' && t >= times.boosterOcean + 5)
        ? 'ship'
        : 'booster';
  const phase = sampleFlight15(t).event;
  const ingress = boardingPhase(boardTime);
  const now = board ? '入舱 ' + clock(boardTime, true) : 'T' + met(t);
  setText('camera-code', 'CAM 0' + (Object.keys(cameras).indexOf(mode) + 1));
  setText(
    'camera-name',
    structureViews[detail]?.title ??
      (cabin ? stations[seat] : mode === 'engine' ? cameras[monitor] + '发动机' : cameras[mode]),
  );
  setText('hud-time', now);
  $('pause-status').hidden = board ? boardPlaying : playing || t === start;
  setText('location-kicker', board ? 'CREW INGRESS' : 'FLIGHT 15');
  setText('location-name', board ? ingress : phase.en);
  setText('coords', board ? ingress : cabin ? '乘员概念驾驶舱 · ' + stations[seat] : phase.title);
  $('viewbox').classList.toggle('is-cabin', cabin || board);
  $('crew-stations').hidden = !cabin;
  $('boarding-panel').hidden = !board;
  $('flight-playback').hidden = board;
  setText('gesture-text', cabin || board ? '拖动环顾' : '拖动旋转');
  setPressed('data-cam', mode);
  setPressed('data-crew-seat', seat);
  if (board) {
    progress($('boarding-scrub'), boardTime, 0, BOARDING_DURATION);
    $('boarding-scrub').setAttribute('aria-valuetext', ingress + ' ' + clock(boardTime, true));
    setText('boarding-phase', ingress);
    setText('boarding-clock', clock(boardTime, true) + ' / ' + clock(BOARDING_DURATION, true));
    setText(
      'boarding-play',
      boardPlaying ? '暂停演练' : boardTime >= BOARDING_DURATION ? '重新演练' : '继续演练',
    );
  }
  progress($('scrub'), t, start, end);
  $('scrub').setAttribute('aria-valuetext', 'T' + met(t));
  setText('play-label', playing ? '暂停仿真' : t >= end ? '重新播放' : t <= start ? '开始仿真' : '继续仿真');
  $('pause-icon').hidden = !playing;
  $('play-icon').hidden = playing;
  const index = milestones.findLastIndex(([time]) => t >= time);
  $('milestones')
    .querySelectorAll('button')
    .forEach((el, i) => {
      el.classList.toggle('current', i === index);
      el.classList.toggle('past', i < index);
    });
  setText('phase-title', phase.title);
  setText('phase-desc', phase.description);
  setText('f15-met', 'T' + met(t));
  setText(
    'f15-booster',
    t < 0
      ? '发射台待命'
      : t < times.staging
        ? '组合体上升'
        : t < times.boosterOcean
          ? '返推与海上返回'
          : '海上飞行终止',
  );
  setText(
    'f15-ship',
    t < 0
      ? '发射台待命'
      : t < times.staging
        ? '与一级连接'
        : t < times.insertion
          ? '上升与滑行'
          : t < times.deorbit
            ? '轨道飞行'
            : t < times.entry
              ? '离轨返回'
              : t < end
                ? '再入与着陆'
                : '已由二号塔捕获',
  );
  setText(
    'f15-payload',
    t < times.deploy ? '26 颗待部署' : t < times.deployEnd ? '部署阶段' : '26 颗部署完成',
  );
  setPressed('data-monitor', monitor);
  setText('f15-nominal', flight15Spec[monitor].propellantT.toLocaleString('en-US') + ' t');
  updateMap(t);
  paintEngines(t);
  paintSection(monitor, t);
}

const recorder = createViewportRecorder($('record-viewport'), $('record-status'), () => draw(true));
let drawTanks;
function paintSection(stage, t) {
  drawTanks?.(stage, t);
}
function draw(force = false) {
  if (!world || tab !== 'console' || document.hidden) return;
  if (
    world.render(mode === 'boarding' ? start : missionTime, mode, seat, boardTime, force, monitor, detail)
  ) {
    const canvas = $('canvas-mount').querySelector('canvas');
    setText('viewport-resolution', canvas.width + ' × ' + canvas.height);
    const bearing = world.getBearing?.();
    if (Number.isFinite(bearing))
      $('needle').setAttribute('transform', 'rotate(' + Math.round(-bearing) + ' 21 21)');
    recorder.capture(canvas);
  }
}
let pending = null;
function frame(now) {
  const delta = Math.max(0, (now - lastFrame) / 1000);
  lastFrame = now;
  if (tab === 'console' && !document.hidden) {
    const advancing = world && (playing || boardPlaying);
    if (advancing && mode === 'boarding') {
      boardTime = Math.min(BOARDING_DURATION, boardTime + delta);
      if (boardTime >= BOARDING_DURATION) boardPlaying = false;
    } else if (advancing) {
      missionTime = Math.min(end, missionTime + delta * rate);
      if (mode === 'booster' && missionTime >= times.boosterOcean + 8) {
        setMode('wide');
      }
      if (missionTime >= end) playing = false;
    }
    if (advancing && (now - lastPaint >= 80 || (!playing && !boardPlaying))) {
      paint();
      lastPaint = now;
    }
    draw();
  }
  pending = requestAnimationFrame(frame);
}
function dialog(title, body) {
  setText('dialog-title', title);
  $('dialog-body').innerHTML = body;
  $('dialog').showModal();
}
$('event-list').onclick = () =>
  dialog(
    'Flight 15 任务事件',
    flight15Events
      .map(
        (e) =>
          '<button class="event-row" data-jump-time="' +
          e.t +
          '"><time>T' +
          met(e.t) +
          '</time><span><strong>' +
          e.title +
          '</strong><small>' +
          e.timing +
          ' · ' +
          e.description +
          '</small></span></button>',
      )
      .join(''),
  );
$('help').onclick = () =>
  dialog(
    '操作指南',
    '<div class="detail-body"><p>选择任务节点可直接跨过长时间在轨段。空格播放或暂停，左右键前后移动 5 秒，速率最高为 3600×。</p><p>拖动主视窗环绕箭体，滚轮缩放。「驾驶舱」可切换两个驾驶位和全舱。「入舱演练」支持暂停、倒拖和进入驾驶员席。用页首的任务选单可以打开 Flight 5。</p></div>',
  );
$('close').onclick = () => $('dialog').close();
$('dialog').onclick = (e) => {
  if (e.target === $('dialog')) $('dialog').close();
};
$('play').onclick = toggle;
$('reset').onclick = () => {
  world?.resetView();
  go(start, 'wide');
};
$('scrub').oninput = (e) => go(Number(e.target.value));
$('rate').onchange = (e) => {
  rate = Number(e.target.value);
  lastFrame = performance.now();
};
$('boarding-play').onclick = toggle;
$('boarding-scrub').oninput = (e) => scrubBoard(Number(e.target.value));
$('boarding-return').onclick = () => setMode(previousMode);
$('boarding-seat').onclick = () => {
  seat = 'pilot';
  go(start, 'cabin');
};
$('center-look').onclick = () => {
  world?.resetView();
  draw(true);
};
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $('viewport-panel').requestFullscreen();
  } catch {
    $('viewport-panel').classList.toggle('expanded');
  }
  draw(true);
};
document.addEventListener('fullscreenchange', () => {
  const label = document.fullscreenElement ? '退出全屏' : '放大视窗';
  $('fullscreen').title = label;
  $('fullscreen').setAttribute('aria-label', label);
});
document.addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  const d = button.dataset;
  if (d.tab) showTab(d.tab);
  else if (d.cam === 'booster' && missionTime >= times.boosterOcean + 8) go(times.boosterOcean, 'booster');
  else if (d.cam) setMode(d.cam);
  else if (d.crewSeat) {
    seat = d.crewSeat;
    world?.resetView();
    paint();
    draw();
  } else if (d.monitor) {
    monitor = d.monitor;
    monitorAuto = false;
    paint();
  } else if (d.jumpTime !== undefined) {
    if ($('dialog').open) $('dialog').close();
    jumpTime(Number(d.jumpTime));
  } else if (Object.hasOwn(structureViews, d.structure)) {
    const preset = structureViews[d.structure];
    world?.resetView();
    go(preset.t, preset.mode, d.structure);
    showTab('console');
    $('viewport-panel').scrollIntoView({ block: 'nearest' });
  } else if (d.inspectMode) {
    showTab('console');
    if (d.inspectMode === 'boarding') {
      if (mode !== 'boarding') setMode('boarding');
      else {
        scrubBoard(0);
        toggle();
      }
    } else go(Number(d.inspectTime), d.inspectMode);
  }
});
document.addEventListener('keydown', (e) => {
  if (
    tab !== 'console' ||
    $('dialog').open ||
    e.defaultPrevented ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    e.target.closest('input,select,button,a')
  )
    return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) toggle();
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const delta = e.key === 'ArrowLeft' ? -5 : 5;
    e.preventDefault();
    if (mode === 'boarding') scrubBoard(boardTime + delta);
    else go(missionTime + delta);
  }
});
window.addEventListener('hashchange', () => showTab(location.hash.slice(1)));
document.addEventListener('visibilitychange', () => {
  lastFrame = performance.now();
});
showTab(location.hash.slice(1));
try {
  const { createFlight15World } = await import('./flight15-world.js');
  world = createFlight15World($('canvas-mount'));
  const canvas = $('canvas-mount').querySelector('canvas');
  recorder.connect(canvas);
  if (tab === 'console') draw(true);
  $('load-status').hidden = true;
} catch (e) {
  console.error('Flight 15 三维场景加载失败', e);
  $('load-status').textContent = '当前浏览器未能建立三维视窗。请启用 WebGL 2 后刷新。';
}
try {
  const { createFlight15TankPanel } = await import('./flight15-tanks.js');
  drawTanks = createFlight15TankPanel($('f15-section'));
  paint();
} catch (e) {
  console.error('Flight 15 贮箱视图加载失败', e);
  $('f15-section').textContent = '贮箱透视暂不可用';
}
lastFrame = performance.now();
pending = requestAnimationFrame(frame);
window.addEventListener('pagehide', (e) => {
  if (e.persisted) return;
  cancelAnimationFrame(pending);
  world?.dispose?.();
});
