import { engineMap } from './engine-map.js';
import { webcastLicense } from './webcast.js';
import { createTelemetryChart } from './telemetry-chart.js';
import { icon, mountIcons } from './icons.js';
import { START, END, events, sources, sample, setDynamicsOptions } from './mission.js';
import { createLiquidSampler } from './liquid-motion.js';
import { geoAt } from './geography.js';
import { createViewportRecorder } from './viewport-recorder.js';
import { BOARDING_DURATION, boardingPhase } from './boarding.js';
import { flight5 } from './flight5-spec.js';

const $ = (id) => document.getElementById(id);
const cameras = [
  ['wide', '全景追踪', 'CAM 01', 'WIDE'],
  ['booster', '助推器', 'CAM 02', 'BOOSTER'],
  ['ship', '星舰', 'CAM 03', 'SHIP'],
  ['engine', '发动机', 'CAM 04', 'ENGINE BAY'],
  ['cabin', '驾驶舱', 'CAM 05', 'CREW DECK'],
  ['boarding', '入舱演练', 'CAM 06', 'INGRESS'],
];
const stations = {
  commander: ['指令长席', 'COMMANDER'],
  pilot: ['驾驶员席', 'PILOT'],
  overview: ['全舱', 'CABIN INTERIOR'],
  exterior: ['舷窗外侧', 'WINDOW'],
};
const rackCamera = ['rack', '货架', 'INSPECT', 'CARGO RACK'];
const stages = [
  ['prelaunch', '发射准备'],
  ['liftoff', '点火升空'],
  ['staging', '热分离'],
  ['boostback', '一级返推'],
  ['catch', '塔架捕获'],
  ['splashdown', '星舰溅落'],
].map(([id, label]) => ({ ...events.find((e) => e.id === id), label }));
let time = START,
  playing = false,
  rate = 1,
  camera = 'wide',
  crewStation = 'commander',
  stage = 'booster',
  tab = 'console',
  world = null,
  tankView = null;
let previousFlight = null, boardingTime = 0, boardingPlaying = false;
const sampleLiquid = createLiquidSampler(sample, START, END);
let lastTankTime = NaN, lastTankStage = null;
let lastLiquid, drawnLiquid;
const tankDetails = { booster: 'aft', ship: 'methane' };
let followTelemetry = true;
const dynamicsOptions = { mode: 'model', dragScale: 1 };
const oneDecimal = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 });
function signedDegrees(radians) {
  const degrees = Math.round((radians * 1800) / Math.PI) / 10;
  return (degrees > 0 ? '+' : degrees < 0 ? '−' : '') + Math.abs(degrees).toFixed(1);
}
function changeDynamics(changes) {
  Object.assign(dynamicsOptions, changes);
  setDynamicsOptions(dynamicsOptions);
  lastTankTime = NaN;
  world?.invalidateDynamics();
  document.querySelectorAll('[data-dynamics-mode]').forEach((button) => {
    const selected = button.dataset.dynamicsMode === dynamicsOptions.mode;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', selected);
  });
  $('drag-scale').disabled = dynamicsOptions.mode === 'reference';
  paint();
  refreshWorld();
  lastFrame = performance.now();
}
const formatTime = (t, full = false) => {
  const value = Math.floor(Math.abs(t) + 0.0001),
    hours = Math.floor(value / 3600),
    minutes = Math.floor(value / 60) % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return (
    (t < 0 ? '−' : '+') + (full || hours ? pad(hours) + ':' : '') + pad(minutes) + ':' + pad(value % 60)
  );
};
mountIcons();
$('camera-buttons').innerHTML = cameras
  .map(([id, name]) => '<button data-cam="' + id + '">' + name + '</button>')
  .join('');
$('milestones').innerHTML = stages
  .map(
    (e) =>
      '<button title="' +
      e.title +
      ' · T' +
      formatTime(e.t) +
      '" data-event="' +
      e.id +
      '"><b></b><span>' +
      e.label +
      '</span><small>' +
      formatTime(e.t) +
      '</small></button>',
  )
  .join('');
$('scrub').min = START;
$('scrub').max = END;
$('boarding-scrub').max = BOARDING_DURATION;

function setStage(which, manual = true) {
  stage = which;
  $('ship-tank-note').hidden = stage !== 'ship';
  $('booster-tank-note').hidden = stage !== 'booster';
  updateTankDetail();
  if (manual) followTelemetry = false;
  document.querySelectorAll('[data-stage], [data-tank-stage]').forEach((b) => {
    const selected = (b.dataset.stage || b.dataset.tankStage) === stage;
    b.classList.toggle('selected', selected);
    b.setAttribute('aria-pressed', selected);
  });
  $('engine-stage').textContent = stage === 'booster' ? 'SUPER HEAVY' : 'STARSHIP';
  $('engine-name').textContent = stage === 'booster' ? 'Raptor 2' : 'Raptor / RVac';
  $('engine-total').textContent = String(flight5[stage].engines).padStart(2, '0');
  $('engine-map').innerHTML = engineMap(flight5[stage].engines);
  world?.setStage(stage);
  engineKey = '';
  paint();
}
function setCrewStation(which) {
  crewStation = which;
  document.querySelectorAll('[data-crew-seat]').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.crewSeat === which);
  });
  $('camera-name').textContent = stations[which][1];
  world?.setCrewStation(which);
  paint();
}
function setCamera(which) {
  const boarding = which === 'boarding';
  const returning = camera === 'boarding' && !boarding ? previousFlight : null;
  if (boarding && camera !== 'boarding') {
    previousFlight = { camera, time, stage, followTelemetry };
    time = START;
    playing = false;
    boardingTime = 0;
    boardingPlaying = true;
    lastFrame = performance.now();
  } else if (returning) {
    time = returning.time;
    followTelemetry = returning.followTelemetry;
    previousFlight = null;
    boardingPlaying = false;
  }
  camera = which;
  document.querySelectorAll('[data-cam]').forEach((b) => {
    b.classList.toggle('selected', b.dataset.cam === which);
    b.setAttribute('aria-pressed', b.dataset.cam === which);
  });
  const info = cameras.find((x) => x[0] === which) || rackCamera;
  $('camera-code').textContent = info[2];
  const cabin = which === 'cabin';
  $('camera-name').textContent = cabin ? stations[crewStation][1] : info[3];
  $('crew-stations').hidden = !cabin;
  $('boarding-panel').hidden = !boarding;
  $('flight-playback').hidden = boarding;
  $('viewbox').classList.toggle('is-cabin', cabin || boarding);
  $('gesture-text').textContent = cabin || boarding ? '拖动环顾' : '拖动旋转';
  world?.setCamera(which);
  if (returning && which === returning.camera) {
    setStage(returning.stage, false);
  } else if (boarding || cabin || which === 'ship' || which === 'booster') {
    followTelemetry = true;
    setStage(cabin || boarding ? 'ship' : which, false);
  } else if (returning) setStage(returning.stage, false);
  paint();
}
function paintBoarding() {
  const clock = formatTime(boardingTime).slice(1);
  const phase = boardingPhase(boardingTime);
  if ($('boarding-phase').textContent !== phase) $('boarding-phase').textContent = phase;
  $('boarding-scrub').value = boardingTime;
  $('boarding-scrub').style.setProperty('--pct', (100 * boardingTime / BOARDING_DURATION) + '%');
  $('boarding-scrub').setAttribute('aria-valuetext', phase + ' ' + clock);
  $('boarding-clock').textContent = clock + ' / ' + formatTime(BOARDING_DURATION).slice(1);
  $('boarding-play').textContent = boardingPlaying ? '暂停演练' : boardingTime >= BOARDING_DURATION ? '重新演练' : '继续演练';
  $('hud-time').textContent = '入舱 ' + clock;
  $('pause-status').hidden = boardingPlaying || boardingTime >= BOARDING_DURATION;
  $('coords').textContent = phase;
}
function seekBoarding(seconds) {
  boardingTime = Math.max(0, Math.min(BOARDING_DURATION, seconds));
  boardingPlaying = false;
  paintBoarding();
  refreshWorld();
}
function toggleBoarding() {
  if (boardingTime >= BOARDING_DURATION) boardingTime = 0;
  boardingPlaying = !boardingPlaying;
  lastFrame = performance.now();
  paintBoarding();
}
function updateClock() {
  $('hud-time').textContent = 'T' + formatTime(time, true);
  $('elapsed').textContent = formatTime(time);
  $('scrub').value = time;
  $('scrub').style.setProperty('--pct', (100 * (time - START)) / (END - START) + '%');
  $('scrub').setAttribute('aria-valuetext', 'T' + formatTime(time, true));
}
const drawChart = createTelemetryChart($('trend'));
let engineKey = '';
function paintDynamics(s) {
  const { mode, attached } = s.dynamics;
  const modeled = mode === 'model';
  const angle = signedDegrees(s[stage + 'Angle']);
  $('angle').textContent = angle;
  $('angle-label').textContent = modeled ? '俯仰角 · 估算' : '俯仰角 · 关键帧';
  $('dynamics-stage').textContent = stage === 'booster' ? '助推器' : '星舰';
  $('dynamics-readings').hidden = !modeled;
  $('dynamics-note').textContent = modeled
    ? '俯仰角以竖直为 0°。切换阻力倍率可比较同一时刻的姿态，高度和速度取自直播转录。'
    : '当前关键帧俯仰角为 ' + angle + '°。切换到受力回放可比较同一时刻的估算结果。';
  if (!modeled) return;
  const d = s.dynamics[stage];
  $('mass-label').textContent = attached ? '组合体质量' : '本级质量';
  $('drag-label').textContent = attached ? '组合体阻力' : '本级阻力';
  $('propellant').textContent = (d.propellantFraction * 100).toFixed(1);
  $('propellant-bar').value = d.propellantFraction;
  $('propellant-tonnes').textContent = oneDecimal.format(d.propellantTonnes);
  $('fuel-flow').textContent = oneDecimal.format(d.flowTonnesPerSecond);
  $('mass').textContent = oneDecimal.format(d.massTonnes);
  $('drag').textContent = formatLoad(d.dragKN);
  $('dynamic-pressure').textContent = formatLoad(d.dynamicPressureKPa);
  $('dynamics-angle').textContent = angle;
  $('pitch-rate').textContent = signedDegrees(d.angularRate);
}
function formatLoad(value) {
  return value > 0 && value < 0.05 ? '<0.1' : oneDecimal.format(value);
}
// Both the readouts and the mesh use the same physical sample at a given MET.
function liquidAt(state) {
  if (time !== lastTankTime || stage !== lastTankStage) {
    lastLiquid = sampleLiquid(stage, time, state);
    lastTankTime = time;
    lastTankStage = stage;
  }
  return lastLiquid;
}
function paintTankLoads(liquid) {
  const surface = liquid[tankDetails[stage]];
  const [gx, gy] = surface.effectiveGravity;
  const g = Math.hypot(gx, gy) / 9.80665;
  $('tank-g').textContent = g > 0 && g < 0.005 ? '<0.01' : g.toFixed(2);
  // SVG y runs down the screen. The resting arrow already points toward the tail.
  const vector = $('tank-vector');
  vector.style.visibility = g < 0.005 ? 'hidden' : 'visible';
  vector.setAttribute('transform', 'rotate(' + (Math.atan2(-gx, -gy) * 180 / Math.PI) + ' 8 8)');
  const [nx, ny] = surface.normal;
  $('tank-angle').textContent = liquid.fraction > 0 ? signedDegrees(Math.atan2(-nx, ny)) : '—';
  $('tank-motion').textContent = liquid.fraction > 0 ? surface.surfaceSpeedMps.toFixed(2) : '—';
}
function updateTankDetail() {
  const detail = tankDetails[stage];
  document.querySelectorAll('[data-tank-detail]').forEach((button) => {
    button.hidden = button.dataset.tankDetail === 'aft' && stage !== 'booster';
    button.setAttribute('aria-pressed', button.dataset.tankDetail === detail);
  });
  $('tank-aft-note').hidden = detail !== 'aft';
  $('tank-loads').hidden = detail === 'aft';
  tankView?.setDetail(detail);
}
function paint() {
  const s = sample(time);
  if (followTelemetry && camera === 'wide') {
    const wanted = time >= 440 ? 'ship' : 'booster';
    if (wanted !== stage) {
      setStage(wanted, false);
      return;
    }
  }
  const event = events.find((e) => e.id === s.phaseId);
  drawChart(stage, time, s);
  const alt = s[stage + 'Alt'];
  $('alt').textContent = alt === null ? '—' : time < 0 ? alt.toFixed(1) : String(alt);
  const speed = s[stage + 'Speed'];
  $('speed').textContent = speed === null ? '—' : speed.toLocaleString('en-US');
  $('tele-source').textContent = s[stage + 'Source'];
  $('tank-fraction').textContent = (100 * s.dynamics[stage].propellantFraction).toFixed(1);
  if (tankDetails[stage] !== 'aft') paintTankLoads(liquidAt(s));
  paintDynamics(s);
  updateClock();
  const active = s[stage + 'Engines'];
  if (engineKey !== stage + active) {
    $('engine-map')
      .querySelectorAll('[data-engine]')
      .forEach((n) => n.classList.toggle('lit', Number(n.dataset.engine) < active));
    $('engine-count').textContent = String(active).padStart(2, '0');
    engineKey = stage + active;
  }
  $('engine-status').textContent = active
    ? '点火运行'
    : time < (stage === 'booster' ? -3 : 160.25)
      ? '待点火'
      : '已关机';
  $('engine-dot').style.background = active ? 'var(--orange)' : '#8db89f';
  $('water-stat').textContent = s.water > 0.02 ? '喷水中' : time > 18 ? '已关闭' : '就绪';
  $('stack-stat').textContent = s.dynamics.attached ? '已锁定' : '已分离';
  $('catch-stat').textContent = s.arms >= 0.999 ? '已张开' : s.arms > 0 ? '正在收拢' : '捕获完成';
  const selected = stages.findLastIndex((e) => e.t <= time);
  $('milestones')
    .querySelectorAll('button')
    .forEach((b, i) => {
      b.classList.toggle('current', i === selected);
      b.classList.toggle('past', i < selected);
    });
  let place = event.en, kicker = 'MISSION EVENT', caption = event.title;
  if (camera === 'cabin') {
    const { latitude, longitude } = geoAt(time, 'ship');
    const lat = Math.abs(latitude).toFixed(1) + '° ' + (latitude < 0 ? 'S' : 'N');
    const lon = Math.abs(longitude).toFixed(1) + '° ' + (longitude < 0 ? 'W' : 'E');
    place = stations[crewStation][0];
    kicker = 'STARSHIP / CREW DECK';
    caption = '估算星下点  ·  ' + lat + '  /  ' + lon;
  } else if (camera === 'wide' && time < -7) {
    place = 'Starbase, Texas';
    kicker = 'LAUNCH SITE';
    caption = '25.996° N  /  97.154° W';
  } else if (camera === 'rack' || camera === 'engine') {
    kicker = 'HARDWARE INSPECTION';
    place = camera === 'rack' ? 'Cargo Rack' : stage === 'ship' ? 'Starship Engines' : 'Super Heavy Engines';
    caption = camera === 'rack' ? '货舱内部 · 示意模型' : '发动机舱 · 隔离检视';
  }
  $('location-name').textContent = place;
  $('location-kicker').textContent = kicker;
  $('coords').textContent = caption;
  $('current-desc').textContent = event.description;
  $('current-phase').textContent = event.title;
  const playLabel = playing ? '暂停仿真' : time >= END ? '重新播放' : time === START ? '开始仿真' : '继续仿真';
  if ($('play-label').textContent !== playLabel) {
    $('play-label').textContent = playLabel;
    $('play-icon').hidden = playing;
    $('pause-icon').hidden = !playing;
  }
  $('pause-status').hidden = playing || time === START || time === END;
  if (camera === 'boarding') paintBoarding();
}
function go(t, cam, run = false) {
  const leavingBoarding = camera === 'boarding';
  if (leavingBoarding) setCamera(cam || previousFlight.camera);
  time = Math.max(START, Math.min(END, t));
  playing = run;
  world?.forceFrame();
  if (cam && !leavingBoarding) setCamera(cam);
  paint();
  refreshWorld();
}
function jump(id) {
  const e = events.find((x) => x.id === id);
  if (!e) return;
  followTelemetry = true;
  closeDialog();
  const nextCamera = ['entry', 'flip', 'shiplanding', 'splashdown', 'coast'].includes(id) ? 'ship' : 'wide';
  go(e.t, camera === 'cabin' ? undefined : nextCamera);
}
function togglePlay() {
  if (camera === 'boarding') {
    toggleBoarding();
    return;
  }
  if (time >= END) go(START, 'wide');
  playing = !playing;
  paint();
  lastFrame = performance.now();
}
function showDialog(title, html) {
  $('dialog-title').textContent = title;
  $('dialog-body').innerHTML = html;
  if (!$('dialog').open) $('dialog').showModal();
}
function closeDialog() {
  if ($('dialog').open) $('dialog').close();
}
const eventButtons = () =>
  events
    .map(
      (e) =>
        '<button class="event-row" data-jump="' +
        e.id +
        '"><time>T' +
        formatTime(e.t) +
        '</time><span><strong>' +
        e.title +
        '</strong><small>' +
        e.description +
        '</small></span></button>',
    )
    .join('');

const tankDescription =
  '助推器默认放大尾部剖面，可看到液氧着陆箱环绕中央甲烷降液管。选择「甲烷液面」或「液氧液面」可观察相应主箱的晃动，箭首在放大图中朝上。箭头表示贮箱中心的有效重力，倾角以贮箱横截面为零度。两座主箱的装量按本级剩余比例估算。';

const systems = [
  [
    'drop',
    '水冷钢板',
    '升空前，发射台下的多孔钢板向上喷水。点火后可以看到水雾与排气相遇。',
    'deluge',
    'wide',
    '观察喷水',
  ],
  [
    'engine',
    '猛禽发动机',
    '助推器的 33 台发动机分三圈排列。切换至星舰，可比较三台海平面发动机与三台真空发动机的喷管。',
    'ignition',
    'engine',
    '检视发动机舱',
  ],
  [
    'layers',
    '级间热分离',
    '上面级先点火，排气穿过镂空级间环。两级脱离后，星舰向前加速，助推器开始返推。',
    'staging',
    'wide',
    '观察热分离',
  ],
  [
    'catch',
    '塔架与筷子',
    '助推器减速并对准两臂之间的空间。塔臂收拢，承托箭体上部两侧的支点。',
    'landing',
    'wide',
    '观察回收进场',
  ],
  [
    'flight',
    '不锈钢机体与隔热瓦',
    '转动星舰观察不锈钢外壳、迎风侧的深色隔热瓦和前后襟翼。',
    'coast',
    'ship',
    '环绕星舰',
  ],
  [
    'view',
    '二级驾驶舱',
    '通过方形舷窗观察舱体，再切换到指令长或驾驶员的座位看窗外。双席布局为这次无人试飞回放的概念设计。',
    'coast',
    'cabin',
    '进入滑行段驾驶舱',
  ],
  [
    'view',
    '航天员入舱',
    '从塔侧通道跟随驾驶员进入右座，观察舱门和约束带。此段为参考 Crew Dragon 登舱流程制作的概念演练。',
    'prelaunch',
    'boarding',
    '开始入舱演练',
  ],
  [
    'flight',
    '星舰再入大气层',
    '从再入段观察地球边缘、迎风侧辉光与减速过程。辉光亮度随回放高度和速度变化。',
    'entry',
    'ship',
    '观察大气再入',
  ],
  [
    'crate',
    '货舱与支撑架',
    '独立展示货舱内的通用支撑架，用于理解货架与舱体的尺度关系。该结构为概念示意。',
    'prelaunch',
    'rack',
    '检视货架',
  ],
];
function head(name, en, ic) {
  return (
    '<div class="panel-head"><h2><span class="accent-icon">' +
    icon(ic) +
    '</span>' +
    name +
    ' <small>' +
    en +
    '</small></h2></div>'
  );
}
$('systems-view').innerHTML =
  '<div class="system-list">' +
  systems
    .map(
      ([ic, name, desc, e, c, action]) =>
        '<article class="panel system-card">' +
        icon(ic) +
        '<h3>' +
        name +
        '</h3><p>' +
        desc +
        '</p><button data-inspect="' +
        e +
        '" data-camera="' +
        c +
        '">' +
        action +
        '</button></article>',
    )
    .join('') +
  '</div><article class="panel control-notes">' +
  head('箭体与发射塔尺寸', 'FLIGHT 5', 'flight') +
  '<div class="detail-body"><table class="vehicle-specs"><thead><tr><th scope="col">飞行器</th><th scope="col">高度</th><th scope="col">直径</th><th scope="col">发动机</th><th scope="col">推进剂容量</th></tr></thead><tbody>' +
  ['booster', 'ship'].map((stage) => {
    const body = flight5[stage];
    return '<tr><th scope="row">' + (stage === 'booster' ? '助推器' : '星舰') + '</th><td>约 ' + body.heightM +
      ' m</td><td>' + flight5.diameterM + ' m</td><td>' + body.engines + ' 台</td><td>' +
      oneDecimal.format(body.propellantCapacityT) + ' t</td></tr>';
  }).join('') +
  '</tbody></table><p>发射塔高约 ' + Math.round(flight5.tower.heightM) + ' m。表中为同代公开设计值，推进剂容量合计液氧和液态甲烷。回放以满载为起点估算余量，第五次试飞的实际加注量未公开。</p></div></article><article class="panel control-notes">' +
  head('飞行控制策略', 'FLIGHT SEQUENCE', 'sequence') +
  '<div class="detail-body"><p>两级在热分离前一起上升。分离后，助推器按任务时序返推、滑行、着陆点火并进入回收臂。星舰继续滑行、再入、翻转并溅落。</p><p>受力回放沿参考航迹更新各级推进剂余量，将质量变化和气动力计入俯仰响应。分离前按组合体计算，分离后分别计算两级。切换到关键帧可查看作为对照的原始动作。</p><p>' +
  tankDescription + '</p></div></article>';
const mediaSources = [
  {
    title: 'NOAA · GOES-16 发射区云况',
    url: 'https://www.ncei.noaa.gov/products/goes-terrestrial-weather-abi-glm',
    note: '发射区采用 2024-10-13 12:21 与 12:31 UTC 两次 ABI 扫描的云掩膜和云顶高度。云底与两次观测之间的变化为估算。',
  },
  {
    title: 'NASA · Demo-2 发射日乘员流程',
    url: 'https://www.nasa.gov/wp-content/uploads/2020/02/ppt_launch_day_play-by-play_dm-2_508.pdf',
    note: '登舱廊桥、乘员就座、系紧约束带与关闭舱门的流程参考。演练时长经过压缩。',
  },
  {
    title: 'NASA · Commercial Crew 舱内压力服',
    url: 'https://www.nasa.gov/commercial-crew-program-press-kit/',
    note: '航天员舱内服的轮廓、头盔和触屏手套参考。星舰舱内布局为概念设计。',
  },
  {
    title: 'The Ringwatchers · Super Heavy 推进剂分配系统',
    url: 'https://ringwatchers.com/article/booster-prop-distribution',
    note: '同代助推器的制造照片与部件重建，用于核对一级尾部液氧着陆箱、甲烷降液管及集液区的相对位置。',
  },
  {
    title: 'NASA Worldview · 试飞当天的真彩色影像',
    url: 'https://worldview.earthdata.nasa.gov/?t=2024-10-13',
    note: '飞行沿线使用 2024 年 10 月 13 日的日合成影像。卫星过境时刻与任务时钟不同。',
  },
  {
    title: 'USGS · 3D Elevation Program',
    url: 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer',
    note: '博卡奇卡裸地高程，与航空影像按地理位置配准。',
  },
  {
    title: 'NOAA · ETOPO 2022',
    url: 'https://doi.org/10.25921/fd45-gt74',
    note: '全球陆地与海底高程，采样后用于高空地形显示。',
  },
  {
    title: 'FAA · 印度洋溅落区',
    url: 'https://www.faa.gov/media/76836',
    note: '图 1 给出溅落区域。回放中的星下点沿估算航迹移动。',
  },
  {
    title: 'NASA Visible Earth · 全球云图',
    url: 'https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/',
    note: '全球云层的合成参考图。发射区另使用 GOES-16 的当日观测。',
  },
  {
    title: 'NASA Earth Observatory · Blue Marble',
    url: 'https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/',
    note: 'NASA / Reto Stöckli，十月地球表面合成影像。',
  },
  {
    title: 'USDA / TxGIO · NAIP 2022',
    url: 'https://imagery.geographic.texas.gov/server/rest/services/NAIP/NAIP22_NCCIR_60cm/ImageServer',
    note: '博卡奇卡地表使用 2022 年航空影像。设施位置与 2024 年现场可有差异。',
  },
  {
    title: 'Poly Haven · Belfast Sunset (Pure Sky)',
    url: 'https://polyhaven.com/a/belfast_sunset_puresky',
    note: 'CC0 天空全景，用于重建晨昏光照。',
  },
];
$('archive-view').innerHTML =
  '<div class="detail-grid"><article class="panel">' +
  head('第五次综合飞行试验', 'FLIGHT TEST 05', 'flight') +
  '<div class="detail-body"><small class="eyebrow">2024.10.13 &nbsp; / &nbsp; STARBASE, TX</small><h3>首次塔架捕获</h3><p>第五次试飞从得克萨斯州博卡奇卡起飞。两级热分离后，Super Heavy 返回发射场，首次由塔架回收臂捕获。星舰继续飞行，最终在印度洋受控溅落，全程 1 小时 5 分 40 秒。</p><h3>复刻依据与精度</h3><p>机体轮廓、发动机布局、塔架动作与关键事件参考任务资料和公开影像。高度与速度采用第五次试飞直播仪表的 OCR 转录，按整秒播放，分辨率分别为 1 km 和 1 km/h。分离前两级共用组合体读数，缺测以横线显示。直播显示存在延迟。</p><p>推进剂余量、质量、阻力、动压和俯仰角为模型估算。关键帧模式可用作姿态对照。发动机点火数量和塔臂运动按任务时序近似，飞行距离与高空环境按观察尺度压缩。驾驶舱与货架为概念设计。星下点沿估算路线移动，地表和地形采用地理数据。云图与天气为视觉重建。</p><button class="play-btn" id="archive-launch">' +
  icon('play') +
  '回到发射台</button></div></article><article class="panel">' +
  head('资料来源', 'REFERENCES', 'book') +
  '<div class="detail-body sources">' +
  [...sources, ...mediaSources]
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
    .join('') +
  '<div class="source-item"><a href="' +
  webcastLicense +
  '" download="IFT5-MIT.txt">直播转录数据许可 · MIT</a><small>Copyright © 2024 Sofie</small></div></div></article></div>';
$('archive-launch').onclick = () => {
  switchTab('console');
  go(START, 'wide');
};
const phaseSummary = document.createElement('details');
phaseSummary.className = 'phase-summary';
phaseSummary.innerHTML =
  '<summary><span>阶段说明</span><strong id="current-phase"></strong></summary><p id="current-desc"></p>';
document.querySelector('.sequence-panel').append(phaseSummary);
const titles = {
  console: ['MISSION CONTROL', '<em>Starship</em> 飞行仿真台'],
  systems: ['HARDWARE INSPECTION', '系统检视'],
  archive: ['MISSION ARCHIVE', '任务档案'],
};
function switchTab(next) {
  if (!titles[next]) next = 'console';
  tab = next;
  Object.keys(titles).forEach((id) => ($(id + '-view').hidden = id !== tab));
  document.querySelectorAll('[data-tab]').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tab);
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  $('page-kicker').textContent = titles[tab][0];
  $('page-title').innerHTML = titles[tab][1];
  if (location.hash.slice(1) !== tab) history.replaceState(null, '', '#' + tab);
  if (tab === 'console') refreshWorld();
  else {
    playing = false;
    boardingPlaying = false;
    paint();
  }
}
document.querySelector('.brand').onclick = (e) => {
  e.preventDefault();
  switchTab('console');
};
window.addEventListener('hashchange', () => switchTab(location.hash.slice(1)));
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.tab) switchTab(b.dataset.tab);
  if (b.dataset.cam) setCamera(b.dataset.cam);
  if (b.dataset.crewSeat) setCrewStation(b.dataset.crewSeat);
  if (b.dataset.stage || b.dataset.tankStage) setStage(b.dataset.stage || b.dataset.tankStage);
  if (b.dataset.tankDetail) {
    tankDetails[stage] = b.dataset.tankDetail;
    updateTankDetail();
    if (tankDetails[stage] !== 'aft') paintTankLoads(liquidAt(sample(time)));
  }
  if (b.dataset.dynamicsMode && b.dataset.dynamicsMode !== dynamicsOptions.mode) {
    changeDynamics({ mode: b.dataset.dynamicsMode });
  }
  if (b.dataset.jump || b.dataset.event) jump(b.dataset.jump || b.dataset.event);
  if (b.dataset.inspect) {
    switchTab('console');
    if (b.dataset.camera === 'boarding') {
      if (camera === 'boarding') {
        seekBoarding(0);
        toggleBoarding();
      } else setCamera('boarding');
      return;
    }
    if (b.dataset.camera === 'engine') setStage('booster', false);
    if (b.dataset.camera === 'cabin' && crewStation === 'exterior') setCrewStation('commander');
    const dynamic = ['deluge', 'staging', 'landing', 'entry'].includes(b.dataset.inspect);
    if (dynamic) {
      rate = 1;
      $('rate').value = '1';
    }
    go(events.find((x) => x.id === b.dataset.inspect).t, b.dataset.camera, dynamic);
  }
});
$('play').onclick = togglePlay;
$('boarding-play').onclick = toggleBoarding;
$('boarding-scrub').oninput = (e) => seekBoarding(Number(e.target.value));
$('boarding-return').onclick = () => setCamera(previousFlight.camera);
$('boarding-seat').onclick = () => {
  go(START, 'cabin');
  setCrewStation('pilot');
};
$('center-look').onclick = () => world?.setCrewStation(crewStation);
$('reset').onclick = () => {
  followTelemetry = true;
  go(START, 'wide');
};
$('scrub').oninput = (e) => {
  time = Number(e.target.value);
  playing = false;
  paint();
  refreshWorld();
};
$('rate').onchange = (e) => {
  rate = Number(e.target.value);
};
$('drag-scale').onchange = (e) => changeDynamics({ dragScale: Number(e.target.value) });
$('event-list').onclick = () => showDialog('全部任务事件', eventButtons());
$('help').onclick = () =>
  showDialog(
    '操作指南',
    '<div class="detail-body"><p>拖动主视窗环绕观察，滚轮或双指缩放。驾驶舱可选两个座席、全舱和舷窗外侧。拖动或聚焦画布后按方向键环顾，双击视窗或点击「回正」恢复视线。</p><p>选择「入舱演练」跟随驾驶员登舱。可暂停或拖动演练进度，选择「进入驾驶员席」从发射前开始，或返回进入演练时的飞行时刻。</p><p>空格键播放或暂停。画布环顾以外，左右方向键前后移动 5 秒。点击任务节点可定位到对应时刻。</p><p>贮箱透视与遥测面板共用同一监测对象。跳至「一级返推」可观察助推器转向时的液面晃动。</p></div>',
  );
$('close').onclick = closeDialog;
$('dialog').onclick = (e) => {
  if (e.target === $('dialog')) closeDialog();
};
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $('viewport-panel').requestFullscreen();
  } catch {
    $('viewport-panel').classList.toggle('expanded');
  }
};
document.addEventListener('fullscreenchange', () => {
  const label = document.fullscreenElement ? '退出全屏' : '放大视窗';
  $('fullscreen').title = label;
  $('fullscreen').setAttribute('aria-label', label);
});
document.addEventListener('keydown', (e) => {
  if (
    tab !== 'console' ||
    $('dialog').open ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    e.target.closest('input,select,button,a')
  )
    return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) togglePlay();
  }
  if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
    e.preventDefault();
    const seconds = e.key === 'ArrowRight' ? 5 : -5;
    if (camera === 'boarding') seekBoarding(boardingTime + seconds);
    else go(time + seconds);
  }
});
const viewportRecorder = createViewportRecorder(
  $('record-viewport'),
  $('record-status'),
  () => refreshWorld(true),
);
function refreshWorld(force = false) {
  if (tab !== 'console' || (!world && !tankView)) return;
  const state = sample(time);
  if (camera === 'boarding') world?.setBoardingTime(boardingTime);
  const result = world?.render(time, state, force);
  if (result) {
    const canvas = $('canvas-mount').firstElementChild;
    const resolution = `${canvas.width} × ${canvas.height}`;
    if ($('viewport-resolution').textContent !== resolution) {
      $('viewport-resolution').textContent = resolution;
    }
    viewportRecorder.capture(canvas);
    $('needle').setAttribute('transform', 'rotate(' + Math.round(-result.bearing) + ' 21 21)');
  }
  if (tankView) {
    const liquid = liquidAt(state);
    if (drawnLiquid !== liquid) {
      tankView.render(stage, liquid, time);
      drawnLiquid = liquid;
    }
  }
}
let lastFrame = performance.now(),
  lastPaint = -1;
function frame(now) {
  const delta = Math.max(0, (now - lastFrame) / 1000);
  lastFrame = now;
  if (boardingPlaying && tab === 'console' && !document.hidden && world) {
    boardingTime = Math.min(BOARDING_DURATION, boardingTime + delta);
    if (boardingTime >= BOARDING_DURATION) boardingPlaying = false;
    if (now - lastPaint > 80 || !boardingPlaying) {
      paintBoarding();
      lastPaint = now;
    }
  } else if (playing && tab === 'console') {
    time = Math.min(END, time + delta * rate);
    if (time >= END) playing = false;
    if (now - lastPaint > 80 || !playing) {
      paint();
      lastPaint = now;
    }
  }
  if (tab === 'console' && !document.hidden) refreshWorld();
  requestAnimationFrame(frame);
}
const entry = new URLSearchParams(location.search);
const requestedView = entry.get('view');
const entryCamera = cameras.some(([id]) => id === requestedView) ? requestedView : 'wide';
const requestedTime = Number(entry.get('t') ?? START);
if (entryCamera !== 'boarding' && Number.isFinite(requestedTime)) time = Math.max(START, Math.min(END, requestedTime));
if (entryCamera === 'cabin' && Object.hasOwn(stations, entry.get('seat'))) setCrewStation(entry.get('seat'));
setStage(entryCamera === 'ship' || entryCamera === 'cabin' ? 'ship' : 'booster', false);
setCamera(entryCamera);
if (entryCamera === 'boarding' && entry.has('t') && Number.isFinite(requestedTime)) seekBoarding(requestedTime);
switchTab(location.hash.slice(1));
try {
  const { createWorld } = await import('./world.js');
  world = createWorld($('canvas-mount'));
  world.setStage(stage);
  world.setCrewStation(crewStation);
  world.setCamera(camera);
  refreshWorld();
  $('load-status').hidden = true;
  viewportRecorder.connect($('canvas-mount').firstElementChild);
} catch (error) {
  console.error('三维场景初始化失败', error);
  world = null;
  $('canvas-mount').replaceChildren();
  $('load-status').textContent = '当前显示发射台静帧。启用浏览器 WebGL 2 后刷新可进入三维视图。';
}
try {
  const { createTankView } = await import('./tank-view.js');
  tankView = createTankView($('tank-mount'));
  updateTankDetail();
  refreshWorld();
  $('tank-status').hidden = true;
} catch (error) {
  console.error('贮箱视窗初始化失败', error);
  tankView?.dispose();
  tankView = null;
  $('tank-mount').replaceChildren();
  $('tank-status').textContent = '贮箱三维视图加载失败，可在下方查看推进剂余量。';
}
lastFrame = performance.now();
document.addEventListener('visibilitychange', () => { lastFrame = performance.now(); });
requestAnimationFrame(frame);
