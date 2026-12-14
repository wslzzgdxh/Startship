# Flight 15 回放依据

[资料总目](../../docs/sources/README.md) · [逐项时序对照](../../docs/sources/data/flight15-events.csv) · [原始位置表](../../docs/sources/data/flight15-raw.csv) · [上游文件校验值](../../docs/sources/data/inputs.csv)

2026 年 11 月 13 日，Starship 从得克萨斯州 Starbase 的二号工位起飞。助推器返推提前结束，取消返塔，在墨西哥湾上空悬停关机，随后触发飞行终止系统。上面级部署 26 颗 Starlink V3 卫星，在轨道上滑行，次日返回原发射场，首次由塔臂捕获。两级的结局取自 SpaceX 飞后总结。[SpaceX Flight 15](https://www.spacex.com/launches/starship-flight-15/)

## 任务时钟

SpaceX 在同一页保留了发射前公布的近似时序。热分离约 T+02:21、入轨点火约 T+26:10、部署约 T+35:01 至 T+1:17:40、离轨点火约 T+21:35:57、再入约 T+22:10:46、捕获约 T+22:32:34。起飞计时零点取 Ship 42 定位存档采用的 2026-11-13 22:47:36 UTC。任务表中的助推器返塔捕获是原计划，界面将约六分半的节点用于展示实际海上终止，具体秒数未知。[SpaceX 任务页原始数据](https://content.spacex.com/api/spacex-website/missions/starship-flight-15) · [官方任务直播](https://x.com/i/broadcasts/2brajgZlOKRMka) · [位置存档说明](https://stardash.live/archive)

## Ship 42 位置

StarDash 记录了 SpaceX 公开的 `starship_tracker_public.json`，在归档页标注“Recorded telemetry · free to use”。原始文件带记录方说明，保留 SpaceX 作为来源。CSV 文件的 SHA-256 为 `9568292f90c5b7a5d3d72494351d8e6c6a2fd5e007afef28557650f5edc69be5`。[原始 CSV](https://stardash.live/data/flight15-raw.csv) · [含来源与单位的原始 JSON](https://stardash.live/data/flight15.json)

原表共 2,862 行数据。取覆盖回放 T−17 至 T+81,154 秒的最小连续样本范围，包含起点之前和终点之后最近的记录。得到本地 [ship42-track](flight15-ship42-track.json) 的 2,632 组数据，首尾为 T−40.624 秒和 T+81,166.815 秒。每行为相对发射零点的秒数（`met_sched`）、纬度、经度、WGS84 椭球高（米）。经纬度保留五位小数，高度四舍五入至米。使用秒数与 UTC 对齐，原文件中的飞船内部时钟在发射前重置过。归档原始速度全程为零。

采样通常间隔 30 秒。界面在相邻点间插值；跨越 ±180° 经线时沿较短的经度弧插值。零点前保持末次发射台定位，超过 45 秒的间隔返回缺测。轨迹中，首次腾空定位在 T+29.461 秒，高度约 1.91 km。次日首个在塔上稳定的定位为 21:20:22 UTC，其高度约 105 m，指定位参考点相对 WGS84 椭球的位置。摄影机、机体姿态与塔臂接触帧保留演示重建的细节。

原始速度列未用于回放。位置换算到 WGS84 地心地固坐标系，区间均速取两点三维直线距离除以时间差。首个区间从起飞零点起算，发射前与捕获结束时按静止显示。动压采用该段平均高度处的标准大气密度和区间均速，忽略风速。区间均高超过 120 km 时隐藏动压。这些量用于认识趋势，不能分辨点火、最大动压或捕获瞬间的速度与载荷。[美国标准大气 1976](https://ntrs.nasa.gov/citations/19770009539)

在最后 18 秒，三维场景从着陆点火附近的插值位置平滑过渡到塔臂接触位置。地面地图和驾驶舱继续显示定位记录的插值，参考点与模型底端不同。一级返推提前关机与海上终止分别放在约 T+02:51 和 T+06:30，海上着陆点火沿用发射前时序表的约 T+06:10。一级位置、姿态、单台发动机点火顺序与卫星逐颗释放时刻均有演示假设。

## 模型量与观测量

任务表给出的二级捕获约时是 T+22:32:34，对应 11 月 14 日 21:20:10 UTC。归档中首个塔上定位为 T+22:32:46.815，即 21:20:22.815 UTC。这两个时间相差约 13 秒，反映的是时序表和采样记录的不同口径，不能据此断定实际接触延迟。

一级和二级的[贮箱剖面](../flight15-tanks.js)分别按预设的点火段扣减总装量。液氧与甲烷使用同一剩余比例，液面、波动和微重力液团按阶段演示。Flight 5 的受力回放模块未用于推算 Flight 15 的真实分箱存量。二级飞行位置来自存档插值，[姿态与近塔运动](../flight15-visual-state.js)另以动画关键帧重建。座舱仪表与任务面板共用同一套[时钟和区间速度估算](../flight15.js)。

## 在轨地表

11 月 14 日在轨视角采用 NASA GIBS 的 NOAA-20 与 NOAA-21 VIIRS 真彩色日合成。离线文件 `flight15-viirs-nov14.jpg` 为经度 ±180°、纬度 ±60° 的 7680 × 2560 经纬网格，北向上。日合成记录不同过境时刻，无法逐秒重现云带。高空视线与地球交点按 ETOPO 2022 高程调整，近场过渡到美国地质调查局地形网格和当地航拍。地图空白处及早期高空段沿用 Blue Marble 底图。[NASA Worldview](https://worldview.earthdata.nasa.gov/?t=2026-11-14) · [GIBS 原始图层请求](https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=VIIRS_NOAA20_CorrectedReflectance_TrueColor,VIIRS_NOAA21_CorrectedReflectance_TrueColor&STYLES=&FORMAT=image%2Fjpeg&SRS=EPSG%3A4326&BBOX=-180,-60,180,60&WIDTH=7680&HEIGHT=2560&TIME=2026-11-14) · [高程资料](earth-geography.md) · [场区地形](boca-chica-terrain.md)

## 当地云况

从 NOAA GOES-19 ABI 的 CONUS 云掩膜 ACMC 与云顶高度 ACHAC 获取两对场址附近的扫描，采用原文件内的静止卫星投影、椭球参数与质量标志。云掩膜的星下点标称分辨率约 2 km，云顶高度约 10 km。两幅 PNG 均为 400 × 350，网格间距 0.02°，西界 −100°、东界 −92°、南界 23°、北界 30°，顶边朝北。数据用于发射和返回附近的当地天气。[NOAA GOES ABI 产品目录](https://www.ncei.noaa.gov/products/goes-terrestrial-weather-abi-glm)

| 影像 | 扫描时间 UTC | 云掩膜 | 云顶 |
| --- | --- | --- | --- |
| flight15-clouds-launch.png | 2026-11-13 22:46:17 至 22:48:55 | [ACMC](https://noaa-goes19.s3.amazonaws.com/ABI-L2-ACMC/2026/317/22/OR_ABI-L2-ACMC-M6_G19_s20263172246174_e20263172248548_c20263172249325.nc) | [ACHAC](https://noaa-goes19.s3.amazonaws.com/ABI-L2-ACHAC/2026/317/22/OR_ABI-L2-ACHAC-M6_G19_s20263172246174_e20263172248548_c20263172250529.nc) |
| flight15-clouds-return.png | 2026-11-14 21:21:17 至 21:23:55 | [ACMC](https://noaa-goes19.s3.amazonaws.com/ABI-L2-ACMC/2026/318/21/OR_ABI-L2-ACMC-M6_G19_s20263182121175_e20263182123549_c20263182124319.nc) | [ACHAC](https://noaa-goes19.s3.amazonaws.com/ABI-L2-ACHAC/2026/318/21/OR_ABI-L2-ACHAC-M6_G19_s20263182121175_e20263182123549_c20263182125465.nc) |

红通道将高质量 ACM 的晴与可能晴、有云可能、有云三类合并为 0、0.5、1 后做双线性重采样。绿通道每个整数单位代表 65 m 云顶高度，使用质量为 good 或 marginal 的正值，零代表缺测。蓝通道 255 表示最近云掩膜样本通过质量标志。发射时场址像元为晴。返回时场址像元有云，检索的云顶约 3.0 km。返回扫描比塔架捕获晚约一分钟开始，云底、云内能见度与几何形态均由场景近似。

## 发射场和乘员

[现场视频索引](../../docs/sources/footage.md)收录 11 支 YouTube 视频的时间码、观察部位和适用范围。以 B22、Ship 42 和当次二号塔画面为主，B19 特写供同代对照。模型参考 [NASASpaceflight 04:30](https://www.youtube.com/watch?v=fAGdYMJDqGk&t=270s) 和 [Spaceflight Now 08:28](https://www.youtube.com/watch?v=Ei8iOKB_zFw&t=508s) 的相对高度，区分上方承接二级的双臂与下方收起的快断平台。捕获后鼻尖略低于塔冠。场景以塔脚为高度原点，未用定位记录中的 WGS84 椭球高推定臂高。

二号塔高度按公开场址资料的 476 英尺取约 145 m。V3 使用双侧火焰沟、较短的电动回收臂和三片栅格舵。塔架、泵房、管廊和储罐区按公开资料做外观重建，塔臂接触高度、构件间距与开合角度未经工程图核实。海面、喷水、烟雾和再入辉光为视觉效果。[SpaceX 第三代星舰更新](https://new.spacex.com/updates) · [Starbase 场址资料](https://orbinauts.com/launch-sites/starbase/) · [场区航拍](https://x.com/RGVaerialphotos/status/1913314086642761936)

Flight 15 为无人卫星发射。方形舷窗、驾驶台、乘员、通道与舱门属于概念演示。入舱操作参考商业载人飞船的任务流程，动作压缩至 38 秒。[NASA Demo-2 乘员流程](https://www.nasa.gov/wp-content/uploads/2020/02/ppt_launch_day_play-by-play_dm-2_508.pdf)

## V3 尺寸与装量

2026 年 6 月美国国家科学院会议报告引用的 SpaceX 表格列出 V3 助推器高 72.3 m、上面级高 52.1 m，合计 124.4 m；名义推进剂装量分别为 3,650 t 与 1,600 t。表格列出的上面级配置为三台海平面发动机和三台真空发动机。飞后总结确认起飞时一级 33 台发动机工作，热分离后二级使用六台。Flight 15 的实际加注量与贮箱逐秒剩余量没有随定位记录发布。[美国国家科学院会议资料，第 20 页](https://www.nationalacademies.org/cdn/materials/a1f3af75-9ea8-40f0-a966-3ae70c7112e0#page=20) · [SpaceX 飞后总结](https://www.spacex.com/launches/starship-flight-15/)
