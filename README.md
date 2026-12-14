# Starbase · Starship 飞行仿真台

Three.js 星舰任务回放。默认打开 **Flight 15**，也可以在页首「选择任务」切换到 **Flight 5** 历史回放。两次任务各自使用对应代际的箭体、发射台、回收对象和任务时钟。

查阅[数据、图纸与来源总目](docs/sources/README.md)，可按任务找到原始记录、图解、静态素材、回放假设和待补资料。

## 本地运行

需要 Node.js 22.12 或更高版本，以及支持 WebGL 2 的浏览器。

```sh
npm ci
npm run dev
```

打开终端中显示的本地地址。使用 `npm test` 检查动力学回归用例，使用 `npm run build` 构建生产版本。字体、模型纹理、天空和航空影像随项目提供。

## Flight 15 · V3 与二级返塔

2026 年 11 月 13 日，V3 从 Starbase 二号台起飞。助推器返推提前结束，转向墨西哥湾并在海上悬停关机后触发飞行终止系统。星舰部署 26 颗 Starlink V3，于当地次日下午由二号台塔臂捕获，任务约 22.5 小时。时序取自 SpaceX 公开的近似任务表，事件结果取自飞后复盘。[SpaceX Flight 15](https://www.spacex.com/launches/starship-flight-15/) · [官方任务页数据](https://content.spacex.com/api/spacex-website/missions/starship-flight-15)

- 点击「任务时序」可直接跳至分离、一级海上终止、卫星部署、再入或二级塔捕。播放速率最高为 3600×，适合浏览长时间在轨段。
- 在「系统检视 → 现场影像对照」查看发射座、B22 级间段、Ship 42 鼻锥、二号塔、回收臂和塔捕的六个模型特写。点击时间码可另开 YouTube 实拍。用 `?mission=15&detail=arms#console` 直接打开塔捕长焦视角。[11 支视频的时间码和建模依据](docs/sources/footage.md)
- 用 `?mission=15&view=wide&t=81130#console` 打开回收前约 24 秒，用 `?mission=15&view=boarding#console` 进入概念登舱演练。演练与飞行回放分别计时，支持暂停与倒拖。
- V3 一级约 72.3 m、二级约 52.1 m、整箭约 124.4 m，筒段直径 9 m。两级名义推进剂装量分别为 3,650 t 和 1,600 t，合计液氧与液态甲烷。Flight 15 的实际加注量与余量没有逐秒公开。[SpaceX 构型对照表，第 20 页](https://www.nationalacademies.org/cdn/materials/a1f3af75-9ea8-40f0-a966-3ae70c7112e0#page=20)
- 「任务状态」使用 2,632 个 Ship 42 位置样本。星下点与高度按时间插值，均速和动压按相邻样本估计。二号台周边使用两次 GOES-19 观测，在轨视角使用 11 月 14 日的 VIIRS 真彩色合成。[数据来源与精度说明](src/data/flight15.md)
- 从「发动机」观察喷口，在「推进剂贮箱」切换级段，查看相应的点火示意。各级耗量、液面和微重力液团按阶段演示。一级海上终止后停止显示其余量。
- 在「驾驶舱」可切换指令长席、驾驶员席、全舱和舷窗外侧。用 `?mission=15&view=cabin&seat=pilot&t=42617#console` 直接查看在轨昼面。此次卫星任务没有乘员，驾驶舱、压力服与 38 秒入舱演练为概念设计。演练结束可返回原来的任务时刻，也可从驾驶员席开始发射倒计时。[NASA 商业载人计划](https://www.nasa.gov/commercial-crew-program-press-kit/)

## Flight 5 · 历史回放

历史模式以 2024 年 10 月 13 日的 Starship 第五次综合试飞为基准。任务从 T−10 秒开始，到 T+1:05:40 星舰在印度洋溅落结束。

[Starship 整体设计与仿真图解](docs/starship-flight-5/README.md) 收录本次试飞的一、二级剖面、猛禽发动机布局、发射塔与 Mechazilla 捕获过程，并逐项标明资料出处。

「系统检视」可查 Flight 5 同代两级尺寸、发动机数量与推进剂容量。模型使用试飞当天的规格页，发射塔高约 146 m，整箭高约 121 m，直径 9 m。[箭体与塔架比例及原始出处](src/data/flight5-hardware.md)

发射场云层来自此次试飞当天的 GOES-16 扫描。[Flight 5 海岸与大气资料](src/data/coastal-atmosphere.md)

### Flight 5 操作

主仿真画布固定以 3840 × 2160（4K UHD）渲染，按比例适配视窗。点击「开始录制」和「结束录制」即可下载同分辨率的 MP4 视频，录制以 30 帧/秒、48 Mbps 为目标，实际帧率和码率取决于设备与浏览器。

- 在「仿真控制台」开始播放。拖动轨道视角、滚轮缩放，或使用机位按钮切换全景、一级、二级及发动机底视图。
- 选择「入舱演练」跟随驾驶员从塔侧通道穿过舱门，到右座就座并系好束带。38 秒的演练可独立暂停、倒拖与重播。「返回飞行回放」恢复进入演练前的任务时刻，「进入驾驶员席」则从发射前的驾驶员第一视角开始。用 `?mission=5&view=boarding&t=15#console` 可在穿过舱门时暂停打开。舱内压力服与入舱顺序参考商业载人飞船，内部尺寸、座席和通道为概念设计。[NASA 商业载人计划](https://www.nasa.gov/commercial-crew-program-press-kit/) · [NASA Demo-2 发射日流程](https://www.nasa.gov/wp-content/uploads/2020/02/ppt_launch_day_play-by-play_dm-2_508.pdf)
- 选择「驾驶舱」可在当前任务时刻进入二级上段。指令长席正对姿态仪，驾驶员席正对速度和高度屏。「全舱」可同时观察两名乘员和工作区域，「舷窗外侧」可透过方窗看进舱内。拖动环顾，双击视窗或点击「回正」恢复默认视线。画布聚焦时也可用方向键环顾，Home 回正。
- 在「系统检视」点击「进入滑行段驾驶舱」可直接看到弯曲的地平线。本地地址后可加 `?mission=5&view=cabin&seat=pilot&t=507#console` 在 T+8:27 暂停打开驾驶员视角。舷窗和双席驾驶舱是为本次无人试飞回放设计的概念内饰。[SpaceX 第五次试飞记录](https://www.spacex.com/launches/starship-flight-5)
- 点击「全部事件」可精确跳至喷水、热分离、返推、回收、再入等节点。空格播放或暂停，左右方向键移动五秒。
- 在「飞行遥测」切换监测级。发动机平面图随点火变化，发动机机位用于观察实际搭建的喷管几何。
- 「贮箱透视」与主视窗同步。选择助推器或星舰，可从透明外壳看到两座主贮箱的液位。助推器默认放大尾部剖面，显示穿过液氧着陆箱的甲烷降液管及下方集液区。点击「甲烷液面」或「液氧液面」可观察对应主箱的液面。跳至「一级返推」以 1× 播放，能看到助推器转向时液面滞后和回摆。暂停、倒拖或复位会同时作用于两幅画面。
- 「系统检视」提供专项观察入口。货架为独立的空载概念模型，未装入本次试飞组合体。
- 在「动力学估算」选择「受力回放」或「关键帧」。暂停后切换 0×、1×、2× 阻力可比较同一任务时刻的机体姿态。0× 关闭气动力，动压仍按空气密度与速度显示。
- 「任务档案」列出飞行和视觉素材来源。观察一级进塔时，可从 T+6:42 开始以 1× 播放，比较塔身与机体轴线。

高度与速度来自直播仪表 OCR 转录。上升段使用组合体读数，一级独立通道保留到 T+427 秒，二级独立通道从 T+167 秒开始。仪表保留直播的整数分辨率，缺失字段显示为横线。来源、时间对齐和筛选方法见 [遥测数据说明](src/data/README.md)。发动机数量与姿态指示为回放示意。

### Flight 5 的地形与天气

发射场周围 15 × 15 公里的地面使用 USGS 3DEP 裸地高程，叠加 2022 年 NAIP 航空影像。发射台附近高程采样间距约 8.5 米，外围约 29 米，保留博卡奇卡海岸和湿地的低矮起伏。基座和罐区占地做了局部整平。[本地地形配准说明](src/data/boca-chica-terrain.md)

发射场与墨西哥湾附近的云来自 GOES-16 在 12:21 和 12:31 UTC 开始的两次扫描。云掩膜决定云区位置，云顶产品给出高度。云底、云内光照和扫描之间的变化采用近似值。发射台附近当时较晴朗，抬头或向下观察会看到不同的云区。[NOAA GOES 卫星产品](https://www.ncei.noaa.gov/products/goes-terrestrial-weather-abi-glm)

升到高空后，地球曲率随高度变化，NOAA ETOPO 2022 高程决定地面交点及山地明暗。在 NASA Blue Marble 全球底图上，飞行沿线使用试飞当天的真彩色卫星影像。墨西哥湾和南部非洲使用约 1 千米采样间距的区域影像，可以看到海岸和山地的细节。云层反映卫星过境时的观测。[区域影像与采样说明](src/data/earth-regions.md) · [NOAA ETOPO 2022](https://doi.org/10.25921/fd45-gt74)

高度和速度沿用任务回放。逐秒经纬度用直播速度、参考路线和印度洋溅落区域估算，舱内标为「估算星下点」。[地球高程与航迹说明](src/data/earth-geography.md) · [FAA 印度洋溅落区，图 1](https://www.faa.gov/media/76836)

### Flight 5 的受力回放

- **质量与消耗**　每个贮箱按本级点火台数累计消耗液氧和甲烷的总质量。模型用公开容量作为满箱初值，一级 3,400 t、二级 1,200 t。干质量分别假设为 230 t 和 110 t，每台点火发动机的等效消耗分别假设为 0.53 t/s 和 0.55 t/s。第五次试飞的实际加注量和逐秒节流数据没有纳入。热分离前按组合体质量和转动惯量计算，分离后使用各级自身的数值。[FAA 咨询附录，第 230 页](https://www.faa.gov/media/94371#page=230)
- **空气阻力**　在静风假设下，用直播速度近似相对空速。根据高度在标准大气密度表上作对数插值，再用动压和迎风面积估算阻力。迎风面积会随箭体相对气流的倾角变化。模型采用 0.45 的固定阻力系数，跨声速、再入段的力值仅供量级比较。[1976 美国标准大气](https://ntrs.nasa.gov/citations/19770009539) · [NASA Glenn 阻力方程](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/drag-equation/)
- **飞行方向与俯仰**　估算气流方向时，使用约 16 秒内的高度变化与速度推算爬升或下降倾角，水平方向取自参考航迹。低速时，直播的整千米高度难以分辨升降，模型逐步转用画面航迹的切线。气动力矩、随质量变化的转动惯量和阻尼共同改变单轴俯仰。仪表以当地竖直为 0°，正角使机头偏向场景的负 X 方向。一级进塔的参考倾斜方向与换向时机取自[官方回收镜头](https://x.com/SpaceX/status/1845442658397049011)，具体角度是画面估计。
- **轨迹约束**　重力与推进造成的大尺度运动来自第五次试飞的参考航迹。在这条航迹上，以 0.25 秒步长积分沿程速度偏差和俯仰偏差。相同的阻力作用在较轻的箭体上会带来更大的减速度。回放在起飞、分离、进塔、捕获和溅落等观测节点对齐任务时钟，期间沿程偏移限制在约 2 秒以内。用这种方式可以比较同一次飞行，也可以在任意时刻暂停、倒拖并复现相同状态。

### 贮箱内的推进剂

一级的上部主甲烷箱与下部主液氧箱共用一道穹顶；下箱内的甲烷降液管、环绕它的着陆液氧箱和甲烷集液区按同代公开照片示意。一级着陆箱的独立装量未知，液面计算近似忽略尾部内构的排液体积。[同代一级尾部制造照片](https://ringwatchers.com/article/booster-prop-distribution)

琥珀色代表液态甲烷，青蓝色代表液氧。两箱用本级的推进剂剩余比例估算各自装量，满载时保留气相空间。飞行画面以箭体外部为参照，液面放大图使用贮箱坐标。[NASA 星舰贮箱示意图](https://ntrs.nasa.gov/citations/20250003325)

- **液体受力**　在任务回放的俯仰平面内，从当地重力减去贮箱随箭体平动的加速度，再换算到箭体坐标，并计入贮箱偏离转动中心产生的切向和向心加速度。静止贮箱的液面最终与地平线平行。向右持续加速时，液面左侧升高。自由落体时，平动加速度抵消当地重力，液面回到地平线的趋势也随之消失。[宾州州立大学《加速参考系中的流体静力学》](https://www.me.psu.edu/cimbala/me320/Lesson_Notes/Fluid_Mechanics_Lesson_03E.pdf)
- **液体运动**　受力改变会推动液体重新分布。模型随任务时钟积分界面整体转动、两个长波模态和各自的横向流量。流入和流出某处的液量差决定该处液面如何升降，封闭侧壁的法向流量为零。波的响应取决于有效重力和平均液深，阻尼与大幅波动的限幅为展示假设。液面可转向侧壁或另一端的封头，绘制时按剩余体积确定液面位置。[MIT《界面现象》第 19 讲](https://ocw.mit.edu/courses/18-357-interfacial-phenomena-fall-2010/229785489c81648500f89044a97c0e51_MIT18_357F10_Lecture19.pdf)
- **仪表**　“有效重力”的箭头给出当前贮箱中心感受到的加速度方向，使用箭首朝上的参考系。有效重力很小时隐藏方向箭头。“液面相对倾角”以贮箱横截面为零度。“液面晃动速率”表示液面相对贮箱的代表性运动速度，不含燃烧消耗造成的平均液位下降。

波形也受表面张力驱动。在有效重力接近零时，表面张力仍可缓慢抚平已有波形。甲烷与氧的密度、表面张力取自约 1 bar 饱和液体的参考物性，实际飞行贮箱内的温度和压力会变化。[NIST 流体物性数据库](https://webbook.nist.gov/chemistry/fluid/)

回放输入来自直播高度、速度与重建的俯仰姿态。加速度只在飞行平面内估算。点火时用平滑的速度变化约束轴向加速度，速度读数对横向运动的约束较弱时采用同次燃烧段的估值。第五次试飞的分箱液位、贮箱内加速度和流速没有用于校准。结果描述大尺度液体迁移与晃动，失重时的液滴分裂、壁面润湿和低温两相流超出本模型范围。[NASA 空间站液体晃动实验](https://www.nasa.gov/directorates/stmd/game-changing-development-program/iss-fluid-slosh/)

## 项目结构

| 模块                                                      | 用途                                             |
| --------------------------------------------------------- | ------------------------------------------------ |
| `src/main.js`、`src/flight15-app.js`、`src/flight15.js` | 任务选择、Flight 15 时序与 Ship 42 位置档案 |
| `src/flight15-world.js`、`src/flight15-visual-state.js`、`src/flight15-earth.js` | V3 外景、姿态插值、轨道视角与返回云层 |
| `src/flight15-map.js`、`src/flight15-tanks.js` | Flight 15 星下点、区间均速、动压与贮箱剖面 |
| `src/mission.js`                                          | 事件、任务时钟、关键帧及确定性状态采样           |
| `src/dynamics.js`、`src/air-state.js`                     | 分级质量、气流估计、阻力与俯仰响应               |
| `src/liquid-motion.js`、`src/tank-volume.js`、`src/tank-view.js` | 贮箱受力、自由液面运动、体积积分与三维透视 |
| `src/hardware.js`                                         | 箭体、发动机、塔架、活动舵面和回收臂             |
| `src/cockpit.js`、`src/cabin-camera.js`、`src/iva-crew.js`、`src/boarding.js` | 二级驾驶舱、乘员、入舱演练和第一人称机位 |
| `src/geography.js`                                        | 估算星下点和地球曲率                             |
| `src/environment.js`                                      | 地表影像、工业设施、天空与光照                   |
| `src/effects.js`、`src/engine-glow.js`、`src/flightfx.js` | 喷水、尾焰、发动机喷口、高空地球、再入辉光与溅落 |
| `src/webcast.js`、`src/data/`                             | 按任务时钟查询的直播 OCR 转录及许可              |
| `src/world.js`                                            | 场景整合、跟踪机位和硬件检视                     |
| `src/app.js`、`src/telemetry-chart.js`                    | 回放操作、监测仪表与资料界面                     |

## 资料

以下是 Flight 5 与共用素材的参考资料。Flight 15 的时间、构型和数据来源见[分项记录](src/data/flight15.md)。

- 高度与速度取自 [Sofie 的 Flight 5 转录](https://github.com/SofieBrink/StarshipTelemetryExtractor/blob/88c01a780ea26c862923e1145b70dad1aaf52583/Examples/IFT-5%20Telemetry.csv)，采用 [MIT 许可](src/data/IFT5-LICENSE.txt)。
- 日期、飞行顺序、回收结果和总时长依据 [SpaceX 第五次试飞记录](https://www.spacex.com/launches/starship-flight-5)。
- 喷水钢板与排气交互参考 [FAA 博卡奇卡环境复评](https://www.faa.gov/media/72816)。热分离结构参考 [NASA NAS 热分离研究](https://www.nas.nasa.gov/SC24/research/project24.php)。
- 地表取自 [Texas GIO / USDA 2022 NAIP 航空影像](https://imagery.geographic.texas.gov/server/rest/services/NAIP/NAIP22_NCCIR_60cm/ImageServer)。地面设施以试飞构型进行视觉复建。
- 天空与反射取自 Poly Haven 的 CC0 [Belfast Sunset (Pure Sky)](https://polyhaven.com/a/belfast_sunset_puresky)。晨昏光照按场景调色。
- 高空地表与云图来自 NASA / Reto Stöckli 的 [Blue Marble Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/) 和 [Blue Marble 云图](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/)。
- Barlow 字体的 SIL Open Font License 随附在 `public/fonts/OFL.txt`。
