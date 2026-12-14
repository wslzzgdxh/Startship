import { lookupWebcast, webcastSource } from './webcast.js';
import { createAirState } from './air-state.js';
import { createReplayDynamics } from './dynamics.js';
import { flight5 } from './flight5-spec.js';

// Integrated Flight Test 5, October 13, 2024.
// Mission elapsed time is in seconds. Intermediate cue times are approximate.
export const START = -10;
export const END = 3940;
export const STAGING = 161;
export const RING_RELEASE = 224;
export const CATCH = 416;

export const sources = [
  {
    title: 'SpaceX · Starship’s Fifth Flight Test',
    url: 'https://www.spacex.com/launches/starship-flight-5',
    note: '试飞日期、事件顺序、塔架回收与溅落时刻。',
  },
  {
    title: 'SpaceX · Flight 5 任务影像',
    url: 'https://www.youtube.com/watch?v=hI9HQfCAw64',
    note: '发射台、机体外观、级间分离与回收动作的影像参考。',
  },
  {
    title: 'SpaceX · 试飞当天的星舰规格',
    url: 'https://web.archive.org/web/20241013044835/https://www.spacex.com/vehicles/starship/',
    note: '2024 年 10 月 13 日网页存档。整箭高 121 m、直径 9 m，一级和二级分别高 71 m 和 50 m。表中推进剂数值为设计容量。',
  },
  {
    title: 'SpaceX · Starbase 发射回收塔',
    url: 'https://web.archive.org/web/20240915215154/https://www.spacex.com/vehicles/starship/assets/media/Starbase%20Overview.pdf#page=2',
    note: '2024 年现场介绍第 2 页给出约 480 英尺（146 米）的塔高，并说明堆叠、发射与捕获用途。绳轮、车架和导轨按外观重建。',
  },
  {
    title: 'SpaceX · 助推器进塔连续镜头',
    url: 'https://x.com/SpaceX/status/1845442658397049011',
    note: '参考 T+6:42 至 6:52 机体相对塔架的倾斜方向与摆正顺序。画面未提供三维姿态角。',
  },
  {
    title: 'FAA · 早期构型推进剂容量',
    url: 'https://www.faa.gov/media/94371#page=230',
    note: '环评咨询附录列出一级 3,400 t、二级 1,200 t 的容量。模型以此设定满箱初值，两级实际加注量与流量为估算。',
  },
  {
    title: 'NASA Glenn · 空气阻力',
    url: 'https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/drag-equation/',
    note: '按空气密度、相对速度、参考面积和阻力系数估算阻力。',
  },
  {
    title: 'NASA / NOAA · 1976 美国标准大气',
    url: 'https://ntrs.nasa.gov/citations/19770009539',
    note: '从海平面至 220 km 的稀薄大气密度，用于上升、滑行和再入时的动压估算。',
  },
  {
    title: 'Sofie · Flight 5 直播仪表转录',
    url: webcastSource,
    note: '从直播画面提取的高度和速度，按任务时钟筛选为每秒一次。采用 MIT 许可。',
  },
  {
    title: 'FAA · Boca Chica 环境复评（2023）',
    url: 'https://www.faa.gov/media/72816',
    note: '水冷钢板的位置、喷水方向和吸收热量与声能的作用。',
  },
  {
    title: 'NASA · Starship Hot Staging',
    url: 'https://www.nas.nasa.gov/SC24/research/project24.php',
    note: '热分离时的发动机点火顺序与级间开口的排气作用。',
  },
  {
    title: 'NASA · 星舰推进剂贮箱示意图',
    url: 'https://ntrs.nasa.gov/citations/20250003325',
    note: '第三次试飞的推进剂转移研究给出了星舰主贮箱布局。透视视窗用青蓝与琥珀两种示意色区分液氧和液态甲烷。',
  },
  {
    title: 'NASA · ISS Fluid Slosh',
    url: 'https://www.nasa.gov/directorates/stmd/game-changing-development-program/iss-fluid-slosh/',
    note: '空间站实验观察容器运动时液体的响应，为低重力晃动的视觉表现提供参考。',
  },
  {
    title: '宾州州立大学 · 加速容器中的自由液面',
    url: 'https://www.me.psu.edu/cimbala/me320/Lesson_Notes/Fluid_Mechanics_Lesson_03E.pdf',
    note: '用重力减去容器平动加速度得到有效重力，解释稳定液面的倾斜方向。',
  },
];

const cues = [
  [
    'prelaunch',
    START,
    '发射准备',
    'Prelaunch',
    '星舰与超级重型助推器竖立在博卡奇卡发射台。回收臂张开，留出起飞通道。',
  ],
  [
    'deluge',
    -7,
    '发射台喷水',
    'Water deluge',
    '发射台下方的钢板向上喷水，水和随后生成的蒸汽带走热量，缓和发动机排气造成的声学载荷。',
  ],
  [
    'ignition',
    -3,
    '一级点火',
    'Raptor ignition',
    '助推器底部的猛禽发动机陆续点火。排气与水幕相遇，蒸汽开始向四周扩散。',
  ],
  ['liftoff', 0, '起飞', 'Liftoff', '超级重型助推器托举星舰离开发射台，向墨西哥湾上空爬升。'],
  ['maxq', 62, '最大动压', 'Max Q', '组合体穿过本次上升段空气动力压力最大的区域，继续加速爬升。'],
  [
    'meco',
    153,
    '一级主发动机关机',
    'Booster MECO',
    '一级大部分发动机关闭，中心发动机继续工作，准备热分离。',
  ],
  [
    'staging',
    STAGING,
    '热分离',
    'Hot staging',
    '星舰在两级仍相连时启动六台猛禽。废气由级间环开口排出，星舰随后与助推器分离。',
  ],
  [
    'boostback',
    168,
    '一级返推',
    'Boostback',
    '助推器翻转并再次点火，改变航向，返回星基地。星舰独立加速。',
  ],
  [
    'descent',
    221,
    '一级滑行与下降',
    'Booster coast',
    '返推结束。助推器经过最高点后下降，栅格舵帮助调整姿态。',
  ],
  ['landing', 393, '一级着陆点火', 'Landing burn', '助推器发动机重新点火减速，飞向发射塔两臂之间。'],
  [
    'catch',
    CATCH,
    '发射塔捕获',
    'Tower catch',
    '塔臂承接助推器顶部附近的支点，发动机关机。第五次试飞首次完成一级塔架回收。',
  ],
  ['coast', 507, '星舰无动力滑行', 'Ship coast', '星舰完成上升段点火，沿亚轨道弧线飞向印度洋。'],
  [
    'entry',
    2883,
    '星舰再入',
    'Atmospheric entry',
    '星舰以隔热瓦一侧迎向气流。襟翼帮助它在大气层中保持受控姿态。',
  ],
  [
    'flip',
    3915,
    '星舰翻转',
    'Landing flip',
    '接近海面时，星舰从腹部迎风的下降姿态转向发动机朝下，准备溅落。',
  ],
  [
    'shiplanding',
    3920,
    '星舰着陆点火',
    'Ship landing burn',
    '星舰重新点燃海平面猛禽发动机，降低最后一段下降速度。',
  ],
  [
    'splashdown',
    END,
    '印度洋溅落',
    'Splashdown',
    '星舰在印度洋预定海域溅落。SpaceX 公布的全程时长为 1 小时 5 分 40 秒。',
  ],
];

export const events = cues.map(([id, t, title, en, description]) => ({ id, t, title, en, description }));

// World-space keyframes are authored for a camera-scale exhibit. The path over
// the ocean compresses the intercontinental trip to the visible scene.
const boosterPose = [
  // time, x, y (base), z, rotation about z
  [START, 0, 17, 0, 0],
  [0, 0, 17, 0, 0],
  [3, 0, 19, 0, 0],
  [8, 0, 35, 0, 0],
  [18, 1, 99, 0, -0.014],
  [40, 25, 294, -4, -0.12],
  [62, 115, 536, -12, -0.27],
  [105, 362, 925, -28, -0.47],
  [153, 761, 1322, -55, -0.74],
  [STAGING, 830, 1365, -61, -0.79],
  [168, 871, 1409, -66, 0.04],
  [183, 899, 1491, -67, 1.92],
  [211, 797, 1594, -59, 1.44],
  [232, 675, 1615, -49, 0.48],
  [268, 496, 1490, -37, 0.15],
  [330, 261, 1150, -25, 0.12],
  [372, 136, 900, -11, 0.08],
  [393, 90, 690, -5, 0.06],
  // Broadside catch footage shows a reversal of lean during the final approach.
  // These angles describe the silhouette in this view, not recovered onboard data.
  [402, 62, 310, -2.6, 0.013],
  [404.5, 46, 220, -2, 0.13],
  [406.7, 28, 155, -1.3, 0],
  [409, 12, 98, -0.5, -0.085],
  [412, 2, 43, 0, -0.017],
  [414, 0, 27, 0, 0],
  [CATCH, 0, 26, 0, 0],
  [END, 0, 26, 0, 0],
];

function shipJoint([x, y, z, angle]) {
  const jointHeight = flight5.booster.heightM;
  return [x - jointHeight * Math.sin(angle), y + jointHeight * Math.cos(angle), z, angle];
}

const shipPose = [
  // Include the preceding attached poses to carry ascent velocity through separation.
  ...boosterPose.filter((frame) => frame[0] <= STAGING).map(([t, ...pose]) => [t, ...shipJoint(pose)]),
  [168, 980, 1478, -70, -0.82],
  [221, 1512, 1881, -124, -0.98],
  [393, 2436, 3027, -256, -1.29],
  [507, 2855, 3680, -380, -1.43],
  [1440, 3720, 5200, -515, -1.52],
  [2400, 4700, 4385, -596, -1.53],
  [2883, 5360, 3360, -681, -1.36],
  [3370, 5955, 1703, -793, -1.17],
  [3754, 6380, 640, -860, -1.37],
  [3880, 6460, 264, -894, -1.48],
  [3915, 6480, 124, -898, -1.51],
  [3920, 6489, 86, -899, -1.08],
  [3927, 6496, 38, -900, -0.25],
  [3934, 6499, 10, -900, -0.04],
  [END, 6500, 0, -900, 0],
];

// Shape-preserving interpolation keeps the ship above the water and the
// captured booster stationary, including while scrubbing backwards.
function tangent(frames, i, column) {
  if (i === 0 || i === frames.length - 1) return 0;
  const [a, b, c] = [frames[i - 1], frames[i], frames[i + 1]];
  const h0 = b[0] - a[0],
    h1 = c[0] - b[0];
  const left = (b[column] - a[column]) / h0;
  const right = (c[column] - b[column]) / h1;
  if (left * right <= 0) return 0;
  const w1 = 2 * h1 + h0,
    w2 = h1 + 2 * h0;
  return (w1 + w2) / (w1 / left + w2 / right);
}

function trajectory(frames) {
  const slopes = frames.map((row, i) => row.map((_, column) => tangent(frames, i, column)));
  return (t) => {
    if (t <= frames[0][0]) return frames[0].slice(1);
    const i = frames.findIndex((row) => row[0] > t);
    if (i < 0) return frames.at(-1).slice(1);
    const a = frames[i - 1],
      b = frames[i];
    const dt = b[0] - a[0],
      u = (t - a[0]) / dt;
    const endWeight = u * u * (3 - 2 * u);
    return a.slice(1).map((value, index) => {
      const k = index + 1;
      const position =
        value +
        (b[k] - value) * endWeight +
        dt * u * (1 - u) * ((1 - u) * slopes[i - 1][k] - u * slopes[i][k]);
      return Math.max(Math.min(value, b[k]), Math.min(Math.max(value, b[k]), position));
    });
  };
}

const getBoosterPose = trajectory(boosterPose);
const getShipPose = trajectory(shipPose);
const waterLevel = trajectory([
  [START, 0],
  [-7, 0],
  [-5, 1],
  [9, 1],
  [19, 0],
]);
const armOpening = trajectory([
  [START, 1],
  [411, 1],
  [414, 0.28],
  [CATCH, 0],
]);

// Counts and plume brightness are visual cues, not engine commands.
function enginesAt(t, cues) {
  return cues.findLast(([start]) => t >= start)?.[1] ?? 0;
}

const boosterFiring = [
  [-3, 3],
  [-2, 13],
  [-1, 33],
  [153, 3],
  [168, 13],
  [221, 0],
  [393, 13],
  [406, 3],
  [CATCH, 0],
];
const shipFiring = [
  [STAGING - 0.75, 6],
  [507, 0],
  [3920, 3],
  [END, 0],
];

const replay = {
  start: START,
  end: END,
  separation: STAGING,
  catchTime: CATCH,
  // The landing ignition, pronounced lean on the tower camera and the start of
  // the ship flip are identifiable cues on the mission clock.
  landmarks: { booster: [393, 404.5], ship: [3915] },
  reference: (stage, t) => (stage === 'booster' ? getBoosterPose(t) : getShipPose(t)),
  airState: createAirState(STAGING, CATCH, END),
  engineCount: (stage, t) => enginesAt(t, stage === 'booster' ? boosterFiring : shipFiring),
};
let mode = 'model';
let dragScale = 1;
export const replayAirState = replay.airState;
let sampleDynamics = createReplayDynamics(replay, { dragScale });

export function setDynamicsOptions(options = {}) {
  if (options.mode === 'reference' || options.mode === 'model') mode = options.mode;
  if (!Number.isFinite(options.dragScale)) return;
  const scale = Math.max(0, Math.min(2, options.dragScale));
  if (scale !== dragScale) {
    dragScale = scale;
    sampleDynamics = createReplayDynamics(replay, { dragScale });
  }
}

// Before separation the two vehicles share the stack's displayed telemetry.
export function readoutAt(t, stage) {
  if (t < 0) return { altitude: 0, speed: 0, source: '初始状态' };
  const shared = stage === 'ship' && t < STAGING;
  const reading = lookupWebcast(t, shared ? 'booster' : stage);
  if (reading) {
    return { ...reading, source: shared ? '组合体转录' : '直播转录' };
  }
  return {
    altitude: null,
    speed: null,
    source: stage === 'booster' && t >= 428 ? '转录结束' : '转录缺测',
  };
}

export function sample(time) {
  const t = Number.isFinite(time) ? Math.min(END, Math.max(START, time)) : START;
  const booster = sampleDynamics('booster', t, mode);
  const ship = sampleDynamics('ship', t, mode);
  const modeled = mode === 'model';
  const bp = getBoosterPose(modeled ? booster.trackTime : t);
  if (modeled) bp[3] = booster.angle;
  const sp = t <= STAGING ? shipJoint(bp) : getShipPose(modeled ? ship.trackTime : t);
  if (modeled && t > STAGING) sp[3] = ship.angle;
  const b = readoutAt(t, 'booster');
  const u = readoutAt(t, 'ship');
  const boosterEngines = enginesAt(t, boosterFiring),
    shipEngines = enginesAt(t, shipFiring);
  return {
    booster: bp.slice(0, 3),
    ship: sp.slice(0, 3),
    boosterAngle: bp[3],
    shipAngle: sp[3],
    dynamics: { mode, dragScale, attached: t < STAGING, booster, ship },
    boostPower: Math.sqrt(boosterEngines / 33),
    shipPower: Math.sqrt(shipEngines / 6),
    water: waterLevel(t)[0],
    arms: armOpening(t)[0],
    boosterAlt: b.altitude,
    shipAlt: u.altitude,
    boosterSpeed: b.speed,
    shipSpeed: u.speed,
    boosterSource: b.source,
    shipSource: u.source,
    boosterEngines,
    shipEngines,
    phaseId: events.findLast((event) => event.t <= t).id,
  };
}
