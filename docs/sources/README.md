# 星舰仿真 · 数据、图纸与来源总目

核对日期为 2026 年 12 月 14 日。范围包括本地工作区的 Flight 15、Flight 5 和两者共用的素材。Flight 5 图解随上游提交 `7ac6078` 收录。Flight 15 的资料和模型来自这次本地更新。

**最重要的限制**是没有收到 Flight 15 的原厂 CAD、制造图或逐秒分箱遥测。项目中的箭体、塔架和座舱由程序建模。可以追溯外形参考和数字出处，但不能把渲染图当作实装图，或从示意液位读出实际装量。

## 按问题查资料

| 想核对的内容 | 直接打开 | 可以核对到什么程度 |
| --- | --- | --- |
| 二号塔、发射座和 V3 箭体外观 | [现场视频与模型对照](footage.md) · [特写机位](../../src/flight15-footage.js) | 11 支 YouTube 视频，按时间码、部位和适用对象索引。区分 B22、Ship 42 当次实拍，二号台施工和测试，以及同代 B19 的补充近景。 |
| Flight 15 实际发生了什么 | [飞后记录与回放说明](../../src/data/flight15.md) · [flight15-events.csv](data/flight15-events.csv) | 对照 SpaceX 的 12 条发射前时序和 26 条发射后时序，逐条标明项目采用、调整或跳过的内容。 |
| 二级在哪里、飞多高 | [flight15-raw.csv](data/flight15-raw.csv) · [flight15-ship42-track.json](../../src/data/flight15-ship42-track.json) | StarDash 记录的 SpaceX 公开定位共 2,862 条，回放使用其中连续的 2,632 条。速度和动压由程序估算。 |
| Flight 5 高度、速度 | [ift5-telemetry.json](../../src/data/ift5-telemetry.json) · [筛选、缺测与上游 CSV](../../src/data/README.md) · [IFT5-LICENSE.txt](../../src/data/IFT5-LICENSE.txt) | 一级 428 行、二级 3,774 行。这是直播屏幕 OCR 转录，部分字段为空。原始帧表与独立核对数据保留外链。 |
| 箭体、贮箱、发动机与塔架图纸 | [逐图索引](figures.md) · [Flight 5 图解正文](../starship-flight-5/README.md) | 19 张本地图，包括 9 张结构示意和转绘、7 张项目画面、2 张含实拍照片的图片和 1 张 NASA 第三次试飞简图。每张标明可支持的判断。 |
| 发射场、地球、大气、字体与图标 | [静态素材清单](assets.md) | 覆盖 `public/` 的 26 个文件，记录使用任务、出处、处理方式及已有许可信息。 |
| 查上游原件与本地版本 | [inputs.csv](data/inputs.csv) · [外部链接表](links.csv) · [本地文件表](files.csv) | 16 份上游文件或响应的摘要记录，另列文档与代码引用的网址，以及本地数据、图片、许可和素材的路径、大小与 SHA-256。 |

## 哪个数值用于哪次飞行

| 项目 | Flight 15 | Flight 5 | 来源与适用范围 |
| --- | --- | --- | --- |
| 高度 | 一级 72.3 m，二级 52.1 m，整箭 124.4 m | 一级 71 m，二级 50 m，整箭 121 m | Flight 15 采用 [Tony Tyson 2026 年 6 月 4 日报告第 20 页](https://www.nationalacademies.org/cdn/materials/a1f3af75-9ea8-40f0-a966-3ae70c7112e0#page=20)所引 SpaceX V3 列。Flight 5 采用[试飞当天的规格页](https://web.archive.org/web/20241013044835/https://www.spacex.com/vehicles/starship/)。 |
| 推进剂 | V3 名义装量为一级 3,650 t、二级 1,600 t | 早期设计容量为一级 3,400 t、二级 1,200 t | 单位为公吨，均合计液氧和甲烷。Flight 5 的容量也见 [FAA 咨询附录，PDF 第 230 页](https://www.faa.gov/media/94371#page=230)。没有两次任务的实际分级加注单。 |
| 发射塔 | 二号塔约 145 m，二级由塔臂接住 | 早期塔约 146 m，一级由塔臂接住 | 分别采用[场址资料所引的 476 英尺](https://orbinauts.com/launch-sites/starbase/)和 [SpaceX 场址介绍约 480 英尺](https://web.archive.org/web/20240915215154/https://www.spacex.com/vehicles/starship/assets/media/Starbase%20Overview.pdf#page=2)。臂长、支点、格构和设备间距按外观重建。 |
| 登舱与驾驶舱 | 两席、方窗、38 秒演练 | 共用概念设计 | 两次均为无人任务。动作顺序参考 [NASA Demo-2 流程](https://www.nasa.gov/wp-content/uploads/2020/02/ppt_launch_day_play-by-play_dm-2_508.pdf)，人物、服装和室内布局由项目制作。 |

**两份规格表的口径不同。** 2026 年对照表的 V1 列把一级名义装量列为 3,250 t、二级高度列为 50.3 m。历史回放保留 2024 年当日公开的容量 3,400 t 和高度 50 m。两份资料都没有给出 B12 起飞瞬间的实测质量。实现可查 [Flight 5 参数](../../src/flight5-spec.js)、[Flight 15 参数](../../src/flight15.js)和[共用外形模型](../../src/hardware.js)。

## 从来源到画面

1. **任务事件**　[SpaceX 飞后总结](https://www.spacex.com/launches/starship-flight-15/)决定实际结局。[任务接口](https://content.spacex.com/api/spacex-website/missions/starship-flight-15)里的时间表注明为约时，仍保留一级原定返塔计划。项目以海上终止替代，返推结束和海上终止的具体秒数用演示值。对照表用接口条目 ID 定位，回放秒数留空表示未采用该节点。
2. **位置记录**　[StarDash 档案页](https://stardash.live/archive)标注记录可免费使用。[原始 JSON 的 meta](https://stardash.live/data/flight15.json)说明数据由 SpaceX 发布、StarDash 记录，未作适用性担保。CSV 的 `met_sched` 是相对起飞零点的秒数，`lat`、`lon` 为度，`alt` 为 WGS84 椭球高，单位米。回放取覆盖任务时钟的最小连续样本段，经纬度保留五位小数，高度取整至米。原始 `spd` 全为零，界面另算相邻定位点间的地固平均速度。
3. **地表和天气**　[Flight 15](../../src/data/flight15.md) 使用两次 GOES-19 扫描和一张 VIIRS 日合成。[Flight 5](../../src/data/coastal-atmosphere.md) 使用 GOES-16 扫描和[当次航迹沿线合成图](../../src/data/earth-geography.md)。两次共用[历史航拍与地形网格](../../src/data/boca-chica-terrain.md)。云底、雾、海浪和再入辉光有视觉假设。
4. **模型与估计**　[Flight 15 姿态和进塔](../../src/flight15-visual-state.js)、[分段耗量与液面](../../src/flight15-tanks.js)是演示模型。Flight 5 有独立的[受力回放](../../src/dynamics.js)和[液体运动模块](../../src/liquid-motion.js)。两套回放的推算值均不代表官方飞控参数或实际流量。

## 尚缺的证据

- **原厂资料**　未取得 V3、二号塔和舱内的原厂工程图、分箱实装尺寸、实际加注与余量记录、完整一级航迹、逐秒姿态或单台发动机节流记录。
- **素材来源**　地坪、雾气、加载预览图和站点图标的原作者或生成记录待补。反射全景缺少完整的转换记录，详见[素材逐项说明](assets.md)。
- **归档边界**　原始飞行视频、外部报告、完整卫星 NetCDF 和部分上游测绘文件以出处链接或摘要登记。仓库内的数字指纹用于比对文件内容，不证明授权或工程精度。网址表保留不同页码与查询参数，未逐一验证全部外链的长期可用性。

## 离线核验

在仓库根目录运行 `node docs/sources/check.mjs`。脚本会核对原始位置表的摘要，逐条重建回放定位，检查事件时间、Flight 5 缺测计数、视频时间码与机位引用、图片与静态资源登记、本地文档链接及两份索引。脚本不会联网，也无需启动仿真。视频核验只检查文档与程序中的链接和秒数是否一致，无法检查原频道日后是否剪辑或下架。

更新素材或引用后，先核对资料来源及图注，再运行 `node docs/sources/check.mjs --write` 刷新文件表和网址表。这个选项不会改写原始数据、时序对照表或仿真参数。
