# 图纸、照片与仿真画面索引

核对日期为 2026 年 12 月 14 日。[Flight 5 图解](../starship-flight-5/README.md)的 [assets 目录](../starship-flight-5/assets/)共 19 张图，均随提交 [`7ac6078`](https://github.com/wslzzgdxh/Startship/commit/7ac6078) 入库。旧路径 `docs/booster-12` 指向同一目录，按一套资料计数。

**仓库未收录 SpaceX 原厂 CAD、带公差的尺寸图或 Flight 15 实装剖面。** 下表把原始摄影、外部报告配图、项目转绘和渲染截图分开。图注给出的出处可以用来核对部件关系。图上的像素距离、颜色与液位都不能直接换算成实物尺寸或飞行遥测。

## Flight 15 的外观和乘员参考

[现场视频与模型对照](footage.md)单列 11 支 YouTube 视频，可按部位跳到原片时间点。视频仅保留外链，不计入下方 19 张本地图。

| 用途 | 可查的资料 | 对应实现与边界 |
| --- | --- | --- |
| V3 箭体比例 | [Tony Tyson 在美国国家科学院会议上的报告，第 20 页](https://www.nationalacademies.org/cdn/materials/a1f3af75-9ea8-40f0-a966-3ae70c7112e0#page=20)引用 SpaceX 的代际构型表 | [构型参数](../../src/flight15.js)与[场景比例](../../src/flight15-world.js)。表中列的是 V3 规格，无法确认本次实际加注量或箱内结构。 |
| 二号台与二级回收 | [SpaceX 任务页](https://www.spacex.com/launches/starship-flight-15/)和[任务记录](https://content.spacex.com/api/spacex-website/missions/starship-flight-15)说明回收对象。[场址资料与航拍出处](../../src/data/flight15.md#发射场和乘员)供外观对照。 | [二号塔和发射座](../../src/pad-two.js)、[箭体](../../src/hardware.js)与[进塔动画](../../src/flight15-visual-state.js)。设备间距、姿态与塔臂接触过程是视觉重建。下列 B12 被捕获的图片仅适用于 Flight 5。 |
| 贮箱剖面 | [Flight 15 数据说明](../../src/data/flight15.md#v3-尺寸与装量) | [运行时绘制的 SVG](../../src/flight15-tanks.js)按假设演示两级余量、液面和微重力液团。未取得 V3 分箱实测尺寸及逐秒液位。 |
| 压力服、驾驶舱与登舱 | [NASA 商业载人计划](https://www.nasa.gov/commercial-crew-program-press-kit/)和 [Demo-2 发射日流程，第 5 至 7 页](https://www.nasa.gov/wp-content/uploads/2020/02/ppt_launch_day_play-by-play_dm-2_508.pdf#page=5)提供穿戴和登舱顺序参考。 | [乘员](../../src/iva-crew.js)、[舱内设备](../../src/cabin-equipment.js)、[双席与舷窗](../../src/cockpit.js)、[通道](../../src/crew-access.js)和[动作时间线](../../src/boarding.js)由项目构建。Flight 5 和 Flight 15 均为无人飞行，38 秒时长是演示设定。 |

## 摄影、照片对照与报告配图 · 3 张

| 文件 | 飞次与类型 | 来源与处理 |
| --- | --- | --- |
| [reference-b12-approach.jpg](../starship-flight-5/assets/reference-b12-approach.jpg) | Flight 5，B12 进场摄影 | Steve Jurvetson，2024-10-13，[Flickr 原照](https://www.flickr.com/photos/jurvetson/54063904149/)，[CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)。本地保留完整取景，分辨率为 719 × 1000。 |
| [comparison-return.png](../starship-flight-5/assets/comparison-return.png) | Flight 5，实拍与轮廓对照 | 左侧裁切并放大上述 [Steve Jurvetson 照片](https://www.flickr.com/photos/jurvetson/54063904149/)，摄影部分适用 [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)。右侧是项目绘制的外形示意。 |
| [nasa-ift3-transfer.png](../starship-flight-5/assets/nasa-ift3-transfer.png) | **Flight 3**，报告简图节选 | [NASA NTRS 20250003325](https://ntrs.nasa.gov/citations/20250003325)，[报告第 3 页右图](https://ntrs.nasa.gov/api/citations/20250003325/downloads/In-Space%20Cryogenic_Hauser.pdf#page=3)。图上明确标注几何已简化，说明第三次试飞的液氧转移试验。NTRS 标记可公开查阅，未据此认定图像可任意再发布。 |

## 结构示意与转绘 · 9 张

以下逐项列出[原图解的资料说明](../starship-flight-5/README.md#sources)及对应参考。仓库保存的是平面图片，未附逐张制图者署名、可编辑分层文件或生成脚本。

| 文件 | 适用对象与类型 | 参考与限制 |
| --- | --- | --- |
| [design-2d-section.png](../starship-flight-5/assets/design-2d-section.png) | Flight 5，B12 二维纵剖 | [The Ringwatchers 同代结构观察](https://ringwatchers.com/article/booster-prop-distribution)与 [B12 专题](https://ringwatchers.com/article/b12-updates)。可对照主箱相对位置，分箱尺寸未核实。 |
| [design-3d-overview.png](../starship-flight-5/assets/design-3d-overview.png) | Flight 5，B12 三维纵剖 | 依据[一级结构说明](../starship-flight-5/README.md#booster)展示整段关系。剖切角和内部几何为图示。 |
| [design-2d-aft.png](../starship-flight-5/assets/design-2d-aft.png) | Flight 5，B12 尾段与底视 | [同代结构分析](https://ringwatchers.com/article/booster-prop-distribution)和 [Flight 5 构型介绍](https://everydayastronaut.com/starship-super-heavy-flight-5/)。同代实拍不能确定 B12 每个部件的尺寸。 |
| [design-3d-aft.png](../starship-flight-5/assets/design-3d-aft.png) | Flight 5，B12 尾段三维剖切 | [原图解所引同代制造照](https://ringwatchers.com/api/images/2b53dbd7-9fc7-46d9-b3a1-5bc4ca723b77-original.jpg)可供辨认相对位置。未确认照片中硬件为 B12。 |
| [design-2d-video-comparison.png](../starship-flight-5/assets/design-2d-video-comparison.png) | Flight 5 图解，早期同系列制造视频转绘 | 左列根据 NASASpaceflight 视频 [05:35](https://www.youtube.com/watch?v=wciUEhOFAWg&t=335s)、[05:45](https://www.youtube.com/watch?v=wciUEhOFAWg&t=345s)、[06:15](https://www.youtube.com/watch?v=wciUEhOFAWg&t=375s)重绘，右列为项目建议画法。时间码沿用图注。 |
| [design-3d-domes.png](../starship-flight-5/assets/design-3d-domes.png) | Flight 5 图解，穹顶分解示意 | 参考[同一制造视频 02:30 起](https://www.youtube.com/watch?v=wciUEhOFAWg&t=150s)和[图解说明](../starship-flight-5/README.md#booster)。展开间距和加强件数量为演示设定。 |
| [ship-section.png](../starship-flight-5/assets/ship-section.png) | Flight 5，S30 二级纵剖说明 | 参考 [FAA 2023 年复核文件，PDF 第 39 页图 2](https://www.faa.gov/sites/faa.gov/files/20230414_Starship_ReEvaluationEA.pdf#page=39)和 [NASA 第三次试飞简图](https://ntrs.nasa.gov/api/citations/20250003325/downloads/In-Space%20Cryogenic_Hauser.pdf#page=3)。FAA 图示代表当时分析的末段下降状态，无法确认 S30 的实际液位或精确管线。 |
| [engine-layout.png](../starship-flight-5/assets/engine-layout.png) | Flight 5，B12 和 S30 底视布局 | [Everyday Astronaut 当次构型资料](https://everydayastronaut.com/starship-super-heavy-flight-5/)与[图解说明](../starship-flight-5/README.md#raptor)。位置角和单台编号未按实装图核实。 |
| [tower-catch.png](../starship-flight-5/assets/tower-catch.png) | Flight 5，发射台及一级捕获示意 | [FAA 2022 年评估 §2.1.4.3 和图 2-8](https://www.faa.gov/sites/faa.gov/files/2022-06/PEA_for_SpaceX_Starship_Super_Heavy_at_Boca_Chica_FINAL.pdf)说明塔与整箭的总体关系。[SpaceX 当次任务](https://www.spacex.com/launches/starship-flight-5)用于对照回收对象。 |

## 项目运行截图 · 7 张

下列图片记录的是旧版 Flight 5 界面。时钟取自[当时的图解](../starship-flight-5/README.md)，仅用来定位画面。更改模型、视角、光照或浏览器后，重新渲染的结果可能有所不同。

| 文件 | 飞次与画面 | 依据及限制 |
| --- | --- | --- |
| [scene-pad.webp](../starship-flight-5/assets/scene-pad.webp) | Flight 5，发射前全景 | 图解开篇，T−00:10。塔架与整箭为[场景渲染](../../src/world.js)。 |
| [scene-engine.webp](../starship-flight-5/assets/scene-engine.webp) | Flight 5，B12 底视 | [发动机章节](../starship-flight-5/README.md#raptor)，T−00:10。独立模型观察机位。 |
| [scene-ship.webp](../starship-flight-5/assets/scene-ship.webp) | Flight 5，S30 滑行 | [二级章节](../starship-flight-5/README.md#ship)，T+08:28。机体朝向和地球背景为回放画面。 |
| [scene-ship-tanks.webp](../starship-flight-5/assets/scene-ship-tanks.webp) | Flight 5，S30 贮箱透视 | [二级章节](../starship-flight-5/README.md#ship)，T−00:10。原图注明两主箱之间有可见间隙。 |
| [scene-capture.webp](../starship-flight-5/assets/scene-capture.webp) | Flight 5，B12 进塔 | [地面系统章节](../starship-flight-5/README.md#tower)，T+06:52。回收臂与一级相对位置为动画设定。 |
| [project-booster-updated.webp](../starship-flight-5/assets/project-booster-updated.webp) | Flight 5，B12 贮箱透视 | [一级章节](../starship-flight-5/README.md#booster)配图。展示尾部剖面，图注未给出回放时刻。 |
| [project-current.png](../starship-flight-5/assets/project-current.png) | Flight 5 文档目录，助推器界面截图 | 原图解正文未引用。图中 19.8% 为界面估算值。画面未标飞次、硬件编号和时刻，无法单凭文件名确认。 |
