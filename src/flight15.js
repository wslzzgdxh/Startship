import shipTrack from './data/flight15-ship42-track.json' with { type: 'json' };
import { airDensity } from './standard-atmosphere.js';
import { padTwo } from './pad-two-layout.js';

// Mission elapsed seconds. Flight 15's postflight narrative determines outcomes.
// Times except liftoff are approximate. The official timeline predates launch
// and still lists a booster catch which did not happen.
const hms = (h, m, s) => h * 3600 + m * 60 + s;
export const flight15Times = Object.freeze({
  start: -17,
  liftoff: 0,
  staging: hms(0, 2, 21),
  boostback: hms(0, 2, 26),
  coast: hms(0, 2, 51), // Earlier than the planned 03:02, exact time unknown.
  landingBurn: hms(0, 6, 10),
  boosterOcean: hms(0, 6, 30), // Illustrative position on the clock only.
  seco: hms(0, 8, 9),
  insertion: hms(0, 26, 10),
  deploy: hms(0, 35, 1),
  deployEnd: hms(1, 17, 40),
  deorbit: hms(21, 35, 57),
  entry: hms(22, 10, 46),
  flip: hms(22, 32, 18),
  catch: hms(22, 32, 34),
});

// Generation-level nominal values. The actual loading of B22/S42 is unknown.
export const flight15Spec = {
  diameterM: 9,
  tower: { heightM: padTwo.towerTip },
  booster: { heightM: 72.3, propellantT: 3650, engines: 33 },
  ship: { heightM: 52.1, propellantT: 1600, engines: 6 },
};

const times = flight15Times;
const published = 'SpaceX 任务表约时';
export const flight15Events = [
  [
    'prelaunch',
    times.start,
    '发射准备',
    'Pad 2',
    '2026 年 11 月 13 日，星舰与超级重型助推器在得克萨斯州 Starbase 二号工位准备起飞。',
  ],
  [
    'liftoff',
    times.liftoff,
    '起飞',
    'Liftoff',
    '助推器以 33 台猛禽发动机起飞。此刻为任务计时零点。',
    '任务零点',
  ],
  ['maxQ', 58, '最大动压', 'Max Q', '组合体穿过最大动压区，继续爬升。'],
  ['meco', times.staging - 2, '一级大部分发动机关机', 'Booster MECO', '一级收减推力，准备热分离。'],
  ['staging', times.staging, '热分离', 'Hot staging', '两级分离，星舰的六台发动机继续加速。'],
  [
    'boostback',
    times.boostback,
    '助推器返推',
    'Boostback',
    '助推器翻转并重启 32 台发动机。返推提前结束，随后取消返塔，转向海上。',
  ],
  [
    'coast',
    times.coast,
    '一级滑行转向近海',
    'Offshore coast',
    '返推因燃料余量偏低提前结束。一级在滑行时取消返塔，转向近海。',
    '演示约时，实际秒数未知',
  ],
  [
    'landingBurn',
    times.landingBurn,
    '一级海上着陆点火',
    'Offshore burn',
    '一级在墨西哥湾上空点火减速。点火时间沿用原计划近似值。',
    '计划约时，实际秒数未知',
  ],
  [
    'boosterOcean',
    times.boosterOcean,
    '一级海上终止',
    'Offshore divert',
    '助推器在墨西哥湾上空悬停关机，随后触发飞行终止系统。此节点以约六分半定位。',
    '演示约时，实际秒数未知',
  ],
  ['seco', times.seco, '二级上升段关机', 'Ascent cutoff', '星舰结束上升段燃烧，先沿亚轨道弧线短暂滑行。'],
  ['insertion', times.insertion, '入轨点火', 'Orbit insertion', '一台猛禽重新点火，将星舰送入绕地轨道。'],
  ['deploy', times.deploy, '开始部署卫星', 'Deployment', '星舰开始释放 Starlink V3 卫星。'],
  [
    'deployEnd',
    times.deployEnd,
    '卫星部署完成',
    'Orbital coast',
    '26 颗卫星全部部署并建立联系。星舰继续在轨滑行，地面团队监测飞船系统。',
  ],
  [
    'deorbit',
    times.deorbit,
    '离轨点火',
    'Deorbit burn',
    '一台海平面猛禽发动机再次点火，星舰开始返回得克萨斯州。',
  ],
  [
    'entry',
    times.entry,
    '大气再入',
    'Atmospheric entry',
    '星舰穿过大气层，飞向得克萨斯州东岸，在墨西哥湾上空转弯接近 Starbase。',
  ],
  [
    'transonic',
    hms(22, 29, 34),
    '跨声速下降',
    'Transonic descent',
    '星舰速度降至声速附近，逐渐转入亚声速下降。',
  ],
  ['subsonic', hms(22, 30, 13), '亚声速下降', 'Subsonic descent', '星舰继续减速，接近发射场上空。'],
  ['shipBurn', times.flip - 2, '二级着陆点火', 'Ship landing burn', '星舰穿出云层，三台发动机点火。'],
  [
    'flip',
    times.flip,
    '二级着陆翻转',
    'Landing flip',
    '星舰穿出云层，三台猛禽点火，机体转为直立，减速接近回收臂。',
  ],
  [
    'catch',
    times.catch,
    '二级塔架捕获',
    'Ship catch',
    '当地时间 11 月 14 日，塔臂首次接住从轨道返回的星舰上面级，全程约 22.5 小时。',
  ],
].map(([id, t, title, en, description, timing = published]) => ({ id, t, title, en, description, timing }));

export const flight15Sources = [
  {
    title: 'SpaceX · Starship Flight 15',
    url: 'https://www.spacex.com/launches/starship-flight-15/',
    note: '飞后总结记录两级的实际结局和 26 颗卫星的部署。官方任务表中的时刻为约数。',
  },
  {
    title: 'SpaceX · Flight 15 官方任务数据',
    url: 'https://content.spacex.com/api/spacex-website/missions/starship-flight-15',
    note: '任务页的同源内容接口。飞后总结和发射前发布的时序表分别保留。',
  },
  {
    title: 'SpaceX · Flight 15 任务直播',
    url: 'https://x.com/i/broadcasts/2brajgZlOKRMka',
    note: '官方任务页所列的直播回放。',
  },
  {
    title: 'StarDash · Flight 15 二级公开位置存档',
    url: 'https://stardash.live/archive',
    note: '归档 SpaceX 发布的 Ship 42 WGS84 位置，约每 30 秒一次。使用 UTC 对齐发射时刻，按相邻定位点插值。',
  },
  {
    title: 'SpaceX · 第三代星舰与发射台更新',
    url: 'https://new.spacex.com/updates',
    note: '较短的电动回收臂、导流槽和第三代箭体的外形参考。',
  },
  {
    title: 'Orbinauts · Starbase 场址资料',
    url: 'https://orbinauts.com/launch-sites/starbase/',
    note: '二号塔高度按场址资料所引的 476 英尺重建。塔架细节与设备间距为视觉估算。',
  },
  {
    title: 'NASA Worldview · 2026 年 11 月 14 日',
    url: 'https://worldview.earthdata.nasa.gov/?t=2026-11-14',
    note: '轨道视角使用 NOAA-20 与 NOAA-21 的 VIIRS 真彩色日合成，不能反映每一时刻的云带变化。',
  },
  {
    title: 'NOAA · GOES-19 ABI 云况产品',
    url: 'https://www.ncei.noaa.gov/products/goes-terrestrial-weather-abi-glm',
    note: '二号场址周边采用 11 月 13 日 22:46 与 11 月 14 日 21:21 UTC 两次扫描的云掩膜和云顶高度。',
  },
  {
    title: 'National Academies · Starship V3 构型资料，第 20 页',
    url: 'https://www.nationalacademies.org/cdn/materials/a1f3af75-9ea8-40f0-a966-3ae70c7112e0#page=20',
    note: '2026 年 6 月报告所引的 SpaceX 构型对照表。装量为 V3 设计值，Flight 15 实际加注量未知。',
  },
];

// Stateless seeking keeps orbital coast and the next day's recovery on the
// same clock even when the viewer jumps straight between them.
export function sampleFlight15(seconds) {
  const time = Math.max(times.start, Math.min(times.catch, Number.isFinite(seconds) ? seconds : times.start));
  const index = flight15Events.findLastIndex((event) => event.t <= time);
  const event = flight15Events[index];
  const next = flight15Events[index + 1];
  return {
    time,
    event,
    progress: (time - times.start) / (times.catch - times.start),
    phaseProgress: next ? (time - event.t) / (next.t - event.t) : 1,
  };
}

function trackIndex(t) {
  if (!Number.isFinite(t) || t < shipTrack[0][0] || t > shipTrack.at(-1)[0]) return -1;
  let lo = 0,
    hi = shipTrack.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (shipTrack[mid][0] < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

// Position of the tracker's reference point above the WGS84 ellipsoid.
export function sampleFlight15Track(t) {
  const lo = trackIndex(t);
  if (lo < 0) return null;
  const next = shipTrack[lo];
  if (next[0] === t)
    return { latitude: next[1], longitude: next[2], altitudeKm: next[3] / 1000, interpolated: false };
  const prev = shipTrack[lo - 1];
  if (next[0] - prev[0] > 45) return null;
  // Hold the last pad fix until liftoff: a straight interpolation from the
  // previous fix to the first airborne fix would lift the ship before T-0.
  const start = prev[0] < 0 && next[0] > 0 ? 0 : prev[0];
  const u = Math.max(0, (t - start) / (next[0] - start));
  const arc = ((next[2] - prev[2] + 540) % 360) - 180;
  return {
    latitude: prev[1] + (next[1] - prev[1]) * u,
    longitude: ((prev[2] + u * arc + 540) % 360) - 180,
    altitudeKm: (prev[3] + (next[3] - prev[3]) * u) / 1000,
    interpolated: true,
  };
}

// This archive contains positions only. Use the chord between successive
// Earth-fixed positions for the interval average displayed on the instrument.
function earthFixed([, latitude, longitude, height]) {
  const phi = (latitude * Math.PI) / 180;
  const lambda = (longitude * Math.PI) / 180;
  const eccentricitySquared = 0.00669437999014;
  const radius = 6378137 / Math.sqrt(1 - eccentricitySquared * Math.sin(phi) ** 2);
  const xy = (radius + height) * Math.cos(phi);
  return [
    xy * Math.cos(lambda),
    xy * Math.sin(lambda),
    (radius * (1 - eccentricitySquared) + height) * Math.sin(phi),
  ];
}

export function trackIntervalSpeed(t) {
  const i = trackIndex(t);
  if (i < 1 || t > times.catch) return null;
  if (t <= 0 || t === times.catch) return 0;
  const a = shipTrack[i - 1],
    b = shipTrack[i];
  const elapsed = b[0] - Math.max(0, a[0]);
  if (elapsed <= 0 || b[0] - a[0] > 45) return null;
  const [x0, y0, z0] = earthFixed(a),
    [x1, y1, z1] = earthFixed(b);
  return Math.round((3.6 * Math.hypot(x1 - x0, y1 - y0, z1 - z0)) / elapsed);
}

// Show a representative dynamic pressure for the sampled interval. Using
// the changing instantaneous altitude with a fixed 30 s speed would produce
// spurious peaks at every new fix. No wind or instantaneous airspeed feed.
export function trackIntervalPressure(t) {
  const speed = trackIntervalSpeed(t);
  if (speed == null || speed === 0) return speed;
  const i = trackIndex(t);
  const meanKm = (shipTrack[i - 1][3] + shipTrack[i][3]) / 2000;
  if (meanKm > 120) return null;
  return (0.5 * airDensity(meanKm) * (speed / 3.6) ** 2) / 1000;
}

// Engine counts illustrate the published sequence. The exact throttle history
// and the identities of individual engines are not available in this feed.
export function flight15Engines(t) {
  let booster = 0;
  if (t >= -3 && t < times.staging - 2) booster = 33;
  else if (t >= times.staging - 2 && t < times.boostback) booster = 3;
  else if (t >= times.boostback && t < times.coast) booster = 32;
  else if (t >= times.landingBurn && t < times.boosterOcean) booster = 3;
  let ship = 0;
  if (t >= times.staging && t < times.seco) ship = 6;
  else if (t >= times.insertion && t < times.insertion + 20) ship = 1;
  else if (t >= times.deorbit && t < times.deorbit + 10) ship = 1;
  else if (t >= times.flip - 2 && t < times.catch) {
    ship = t < times.catch - 8 ? 3 : t < times.catch - 1 ? 2 : 1;
  }
  return { booster, ship };
}
