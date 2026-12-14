// Conceptual crew ingress. Seconds here are independent of the historical flight clock.
export const BOARDING_DURATION = 38;
const phases = [
  [0, '穿过登舱桥'],
  [9, '白室门前准备'],
  [13, '穿过舱门'],
  [20, '进入驾驶舱'],
  [26, '转身入座'],
  [31, '连接座椅与系紧束带'],
  [35, '舱门闭锁'],
];

export function boardingPhase(seconds) {
  return phases.findLast(([start]) => seconds >= start)?.[1] ?? phases[0][1];
}

const clamp = (n) => Math.max(0, Math.min(1, n));
export function progress(time, a, b) {
  const u = clamp((time - a) / (b - a));
  return u * u * (3 - 2 * u);
}

// Cabin coordinates, with +Z facing the primary window. At the aft hatch
// the recessed vestibule has three treads leading up to the flight deck.
const path = [
  [0, -3.65, -13.35],
  [6.3, 0, -8.48],
  [9.1, 0, -6.3],
  [12, 0, -6.3],
  [18.4, 0, -3.27],
  [20.6, 0, -1.66],
  [23.6, -1.57, -1.12],
  [26.3, -1.56, 0.73],
  [28.1, -0.78, 0.79],
  [29.3, -0.78, 0.79],
  [31.7, -0.78, -0.02],
  [BOARDING_DURATION, -0.78, -0.02],
];
const span = (a, b) => Math.hypot(b[1] - a[1], b[2] - a[2]);
const length = [0];
for (let i = 1; i < path.length; i++) length.push(length[i - 1] + span(path[i - 1], path[i]));
const yawKeys = [
  [0, 0.63],
  [5.5, 0.63],
  [7, 0],
  [19.5, 0],
  [21.1, -1.21],
  [22.5, -1.21],
  [24.25, 0],
  [25.5, 0],
  [26.75, 1.4],
  [27.8, 1.4],
  [29.3, 0],
  [BOARDING_DURATION, 0],
];

export function pilotPose(time) {
  const t = Math.max(0, Math.min(BOARDING_DURATION, time));
  const i = Math.min(
    path.length - 2,
    Math.max(
      0,
      path.findLastIndex(([s]) => t >= s),
    ),
  );
  const a = path[i],
    b = path[i + 1];
  const u = (t - a[0]) / (b[0] - a[0]);
  // A mild ease on short turns keeps the feet moving through adjoining segments.
  const f = u * 0.6 + progress(t, a[0], b[0]) * 0.4;
  const x = a[1] + (b[1] - a[1]) * f,
    z = a[2] + (b[2] - a[2]) * f;
  const strides = (length[i] + span(a, b) * f) / 1.16;
  const walking =
    progress(t, 0, 0.65) * (1 - progress(t, 8.3, 9.1) + progress(t, 12, 13)) * (1 - progress(t, 27.7, 28.2));
  const sit = progress(t, 29.3, 31.7);
  const y =
    -1.87 +
    0.65 * progress(z, -3.85, -2.03) +
    0.91 -
    0.27 * sit +
    0.028 * Math.abs(Math.sin(strides * Math.PI * 2)) * walking;
  const j = Math.min(
    yawKeys.length - 2,
    Math.max(
      0,
      yawKeys.findLastIndex(([s]) => t >= s),
    ),
  );
  const [ta, ya] = yawKeys[j],
    [tb, yb] = yawKeys[j + 1];
  return {
    x,
    y,
    z,
    yaw: ya + (yb - ya) * progress(t, ta, tb),
    sit,
    walking,
    strides,
    buckle: progress(t, 31, 32.6) * (1 - progress(t, 33.8, 34.8)),
    harness: progress(t, 31.3, 33.8),
    connected: progress(t, 32.9, 34.3),
    hatch: progress(t, 9.1, 12.1) * (1 - progress(t, 34.9, 37.5)),
  };
}
