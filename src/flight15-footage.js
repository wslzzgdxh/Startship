import { flight15Times as times } from './flight15.js';

// Camera targets are local to the tracked stage. The linked video clocks
// are independent of mission time, especially for slow motion and ground tests.
export const structureViews = {
  mount: {
    title: '二号台发射座',
    note: '沿导流槽看两侧斜墙、内凹的端板和上方护罩。施工期视频只用于核对外形。',
    mode: 'wide',
    t: times.start,
    center: [0, -7, 0],
    eye: [0.33, 0.06, 1],
    distance: 51,
    clips: [
      ['NSF · 二号台测试', 'https://www.youtube.com/watch?v=HLxvHWYIvtM&t=594s'],
      ['NSF · 施工期', 'https://www.youtube.com/watch?v=lraIzk1uGz8&t=316s'],
    ],
  },
  interstage: {
    title: 'B22 级间段',
    note: '观察三片栅格舵的切角、根座和上方的三角桁架。另两段为同代 B19 特写。',
    mode: 'booster',
    t: times.start,
    center: [0, 67, 0],
    eye: [0.65, 0.19, -1],
    distance: 33,
    clips: [
      ['NSF · B22', 'https://www.youtube.com/watch?v=-JqfrRfbCs8&t=61s'],
      ['NSF · B19 舵面', 'https://www.youtube.com/watch?v=BbMgpSDhFcI&t=335s'],
      ['NSF · B19 全景', 'https://www.youtube.com/watch?v=RyW6t7uiIHY&t=285s'],
    ],
  },
  nose: {
    title: 'Ship 42 鼻锥',
    note: '从侧面看深色鼻帽、肩部环带和上移的前翼。回厂画面带有飞行后的表面痕迹。',
    mode: 'ship',
    t: times.start,
    center: [0, 37, 0],
    eye: [0.92, 0, -1],
    distance: 53,
    clips: [
      ['NSF · 返回近景', 'https://www.youtube.com/watch?v=fAGdYMJDqGk&t=495s'],
      ['NSF · 回厂', 'https://www.youtube.com/watch?v=1GRcSKc6u0M&t=4530s'],
    ],
  },
  tower: {
    title: '二号塔上段',
    note: '沿塔身辨认连续的 V 形斜撑和侧导轨，比较上方回收臂与下方快断平台的位置。',
    mode: 'wide',
    t: times.start,
    center: [-14, 96, 0],
    eye: [0.24, 0.04, 1],
    distance: 110,
    clips: [
      ['NSF · 发射前', 'https://www.youtube.com/watch?v=9XM0lpVlvo0&t=20600s'],
      ['NSF · 塔身节点', 'https://www.youtube.com/watch?v=HLxvHWYIvtM&t=737s'],
    ],
  },
  carriage: {
    title: '回收臂与滑架',
    note: '从下方看张开的回收臂、臂底三角支架和靠塔一侧的双层走道。',
    mode: 'ship',
    t: times.start,
    center: [-14, 37, 0],
    eye: [1, -0.12, 0.54],
    distance: 63,
    clips: [
      ['Everyday Astronaut', 'https://www.youtube.com/watch?v=rfiXcucN-2E&t=131s'],
      ['NSF · 夜间侧视', 'https://www.youtube.com/watch?v=HkMt_JJaoh4&t=130s'],
    ],
  },
  arms: {
    title: '二级塔捕',
    note: '二级被接住后，鼻尖接近塔顶，船底高于快断平台。承接位置按两处机位的画面比例估算。',
    mode: 'ship',
    t: times.catch,
    // Low, long-lens viewpoint, matching the near side-on projection at 04:30.
    center: [-10, 24, 0],
    eye: [0.11, -0.21, 1],
    distance: 510,
    fov: 8.5,
    clips: [
      ['NSF · 塔捕', 'https://www.youtube.com/watch?v=fAGdYMJDqGk&t=270s'],
      ['Spaceflight Now', 'https://www.youtube.com/watch?v=Ei8iOKB_zFw&t=508s'],
    ],
  },
};
