# Starship 整体设计与仿真图解

**第五次综合试飞（IFT-5）｜2024 年 10 月 13 日｜Super Heavy Booster 12 + Starship Ship 30｜得克萨斯州 Starbase**

发射时，33 台发动机的一级托举二级离开发射台。热分离时，二级点燃自己的 6 台发动机，两个飞行器由此走向不同的终点。一级掉头返回发射场，首次由发射塔双臂捕获。二级继续加速，滑行、再入，最后在印度洋目标区溅落。本文以这次无人试飞为基准，用结构剖面、现场影像和项目三维视图说明整箭如何与地面设施配合。[SpaceX 第五次试飞任务记录](https://www.spacex.com/launches/starship-flight-5)

[一级剖面](#booster) · [二级剖面](#ship) · [发动机](#raptor) · [发射塔与回收臂](#tower) · [飞行时序](#flight) · [仿真与实物](#simulation) · [参考资料](#sources)

| 发射前的整箭与塔架 · 项目三维视图，T−00:10 |
|---|
| ![发射台上的组合体与旁侧发射塔，顶部是 Ship 30，下部是 Booster 12](assets/scene-pad.webp) |

## 整箭从哪里分开，哪些部件留在地面

Starship 既是整个运输系统的名称，也是二级飞行器的名称。下文用 **B12** 指一级 Super Heavy 助推器，用 **S30** 指二级 Starship 飞行器。这一代组合体高度约 120 米、箭体直径约 9 米。表中从鼻端读至地面，可以沿支承关系找到发射台。从发动机端向上读，则能辨认出两个飞行器的推进与控制系统。[FAA 系统介绍](https://www.faa.gov/space/stakeholder_engagement/spacex_starship/starship_super_heavy) · [第五次试飞构型资料](https://everydayastronaut.com/starship-super-heavy-flight-5/)

| 部位 | 和谁相连 | 在第五次试飞中承担什么工作 |
|---|---|---|
| 二级 S30 | 尾部坐在一级顶部的级间环上，地面准备时接塔侧脐带 | 头箱、载荷区、两座主箱和尾舱沿箭体排列。六台发动机完成上升，防热瓦与四片襟翼参与受控再入。 |
| 热分离环 | 夹在 S30 发动机端与 B12 前端之间 | 堆叠时连接两级。二级点火时，排气从环侧开口逸出。星舰离开后，该环先随一级飞行，随后一级单独抛环。 |
| 一级 B12 | 尾部连接发射台，上段两侧有捕获支点 | 两座主箱为尾部发动机群供应推进剂。返回时，栅格舵帮助控制姿态，发动机完成减速，支点把一级重量交给塔臂。 |
| 发射台与喷水钢板 | 台面支承一级，钢板位于发动机排气下方 | 起飞前台面承重。喷水系统保护发动机下方地面设施，并缓和点火与起飞时的热和声学作用。 |
| 发射与回收塔 Mechazilla | 塔上装有快断臂，以及另一对可以升降、开合的机械臂 | 快断臂连接地面服务。俗称“筷子”的双臂吊装堆叠箭体，并在一级返回时承接其上段支点。 |

<a id="booster"></a>

## 一级 Super Heavy（Booster 12）

B12 的主体是由不锈钢筒段连接而成的承力壳体。靠近级间环的一端是前端，33 台发动机所在的一端是尾端。上段外侧的四片栅格舵在返回大气层时调节气动力。其附近还有独立的捕获支点。内部沿轴向传递推进剂，外部通过不同部件完成姿态控制和载荷交接。[B12 制造观察](https://ringwatchers.com/article/b12-updates) · [第五次试飞实拍](https://www.youtube.com/watch?v=hI9HQfCAw64)

![一级纵剖的三维示意，发动机端在左、热分离环在右，甲烷降液管贯穿主液氧箱](assets/design-3d-overview.png)

### 从前穹顶到尾部供给区

| 一级纵剖 · 部件定位 | 实际运行的贮箱透视 · 项目截图 |
|---|---|
| ![一级二维纵剖，标出主甲烷箱、共用穹顶、主液氧箱、降液管与尾段](assets/design-2d-section.png) | ![当前助推器透视，显示两座主箱以及尾部着陆液氧箱和中央甲烷降液管](assets/project-booster-updated.webp) |

从前端开始，**前穹顶**封住主甲烷箱，**共用穹顶**既是甲烷箱底，也是主液氧箱顶。再往下，**尾穹顶**把液氧主箱与发动机安装区隔开。沿甲烷的供给方向看，甲烷从上部主箱进入中央降液管，管道贯穿下方主液氧箱，到达尾部集液与分配区。管里的甲烷和管外的液氧始终有实体边界。[同代 33 发构型的制造实拍与部件图解](https://ringwatchers.com/article/booster-prop-distribution)

尾部纵剖中，降液管两侧的青绿色截面属于**同一个环绕中央管的着陆液氧箱**。它使一级在返回末段可以使用集中在尾部的液氧。该位置靠近甲烷集液区，辨认二者最可靠的办法是沿中央管看它穿过哪里、最后通向哪里。同代照片能支持套合关系。B12 各小箱的精确尺寸和单独装量仍缺少公开实测数据。[着陆液氧箱与降液管的制造照片](https://ringwatchers.com/api/images/2b53dbd7-9fc7-46d9-b3a1-5bc4ca723b77-original.jpg) · [B12 构型观察](https://ringwatchers.com/article/b12-updates)

| 尾部供给区与发动机底视 · 二维图 | 降液管、着陆液氧箱与集液区 · 三维剖切 |
|---|---|
| ![左侧表示尾部套合关系，右侧表示一级发动机三个圈层](assets/design-2d-aft.png) | ![剖开的尾部着陆液氧箱环绕甲烷降液管，管底为甲烷集液区](assets/design-3d-aft.png) |

### 从制造影像读出壳体形状

NASASpaceflight 的制造视频中，02:30–02:45 展示弧形分片组合成穹顶，05:35 和 05:45 分别标出前、尾穹顶，06:15 可从敞开的筒体看到纵向加强件。左图对这几处做了转绘，右图沿轴向拉开部件，让穹顶与筒壁的接合位置露出来。视频摄于第五次试飞前，图中的分解距离、剖切角和加强件数量用于辨认构件。[分片成形](https://www.youtube.com/watch?v=wciUEhOFAWg&t=150s) · [前穹顶](https://www.youtube.com/watch?v=wciUEhOFAWg&t=335s) · [尾穹顶](https://www.youtube.com/watch?v=wciUEhOFAWg&t=345s) · [筒内实拍](https://www.youtube.com/watch?v=wciUEhOFAWg&t=375s)

| 视频观察与二维转绘 | 穹顶和筒段的三维分解图 |
|---|---|
| ![制造视频中穹顶与筒壁的空间关系，旁列项目绘法](assets/design-2d-video-comparison.png) | ![拉开的筒段展示穹顶和轴向加强件](assets/design-3d-domes.png) |

<a id="ship"></a>

## 二级 Starship（Ship 30）

Ship 30 在热分离时点燃六台猛禽，随后独立完成上升、滑行和受控再入。迎风侧的热防护系统覆盖再入时承受主要热流的表面。前后各两片襟翼改变气动力，帮助星舰在下降中控制姿态。末段星舰翻转并点火减速，在印度洋目标区域溅落。这一任务顺序决定了仿真中迎风面的朝向、襟翼转动和尾焰出现的时机。[SpaceX 第五次试飞任务记录](https://www.spacex.com/launches/starship-flight-5) · [SpaceX《Starbase Overview》](https://www.spacex.com/vehicles/starship/assets/media/Starbase%20Overview.pdf)

![Starship 二级纵剖与两类管路的连接关系](assets/ship-section.png)

**鼻端、载荷区与主箱。** 从鼻端向尾端看，液氧头箱在前，甲烷头箱在其下方，载荷区域位于主箱前穹顶之前。主甲烷箱在上，主液氧箱在下，两座主箱以共用穹顶分隔。尾舱容纳三台海平面型与三台真空型猛禽，底视时可按喷管出口尺寸区分。FAA 文件所附 SpaceX 图 2 提供了载荷区、主箱、头箱及发动机端的相对位置。该剖面出自 2023 年环境分析中的代表性构型，图中液体着色对应所分析的末段下降状态。[FAA 文件，整份 PDF 第 39 页、附件内页 4 图 2](https://www.faa.gov/sites/faa.gov/files/20230414_Starship_ReEvaluationEA.pdf#page=39) · [第五次试飞构型资料](https://everydayastronaut.com/starship-super-heavy-flight-5/)

**供给管与试验转移管。** FAA 附件图 2 中的 *Fuel Transfer Tube* 用于甲烷供给，穿过主液氧箱通往尾部。图中还标出了液氧头箱供给管 *LOX Header Feedline*。NASA 汇报第 3 页讲的是第三次试飞的一项跨箱试验，其蓝色 *LOX Transfer Line* 表示液氧从鼻端头箱转移到尾部主液氧箱。这张流程图可用于判断起点、终点和流向，管道的实际弯折、阀门位置及第五次试飞各箱液位仍缺少公开实测依据。[FAA 附件图 2 及前页说明](https://www.faa.gov/sites/faa.gov/files/20230414_Starship_ReEvaluationEA.pdf#page=39) · [NASA 低重力推进剂转移研究，第 3 页](https://ntrs.nasa.gov/api/citations/20250003325/downloads/In-Space%20Cryogenic_Hauser.pdf#page=3)

| NASA 第 3 页的配图 · 第三次试飞 | 项目当前二级贮箱透视 · S30，T−00:10 |
|---|---|
| ![NASA 图中蓝线从鼻端液氧头箱通向主液氧箱，原图标明几何已简化](assets/nasa-ift3-transfer.png) | ![仿真中的二级贮箱透视，可沿鼻端两头箱向下找到两座主箱，当前主箱各自绘有封头](assets/scene-ship-tanks.webp) |
| 图中粉色为甲烷、蓝色为液氧。沿蓝线读出介质和流向。原图注明外形与管路均作简化。[NASA 第 3 页原图](https://ntrs.nasa.gov/api/citations/20250003325/downloads/In-Space%20Cryogenic_Hauser.pdf#page=3) | 项目用琥珀色画甲烷、青蓝色画液氧。两座主箱之间目前有可见间隙，可与上方结构图中的共用穹顶直接对照。截图右侧是液面放大窗。 |

头箱储备供末段发动机工作的推进剂。将它们与大容量主箱分开，有助于在主箱接近耗尽且姿态大幅变化时保持供给。DeepSpaceCourier 的装配动画适合观察从外壳逐层看到舱内的顺序。涉及两类管路的具体用途，请对照上面的 FAA 剖面和 NASA 试验图。[FAA 附件图 2](https://www.faa.gov/sites/faa.gov/files/20230414_Starship_ReEvaluationEA.pdf#page=39) · [二级装配动画](https://www.youtube.com/watch?v=neV49JBo024)

![项目中的二级在地球上空滑行，可辨认迎风侧深色防热瓦和前后襟翼](assets/scene-ship.webp)

*项目三维外观，T+08:28。深色区域是再入时的迎风面。前、后襟翼分别位于鼻锥和尾舱两侧。*

**项目表现。** 外形模型已经区分钢壳与热防护瓦表面、四片可动襟翼和两种喷管。贮箱透视已绘制两座主箱、两个鼻端头箱与示意管路。两主箱在当前二级渲染器中仍各自生成两个封头。后续检视可按 FAA 剖面把共用穹顶独立出来，分别标注燃料供给和跨箱转移用途。已有双席驾驶舱、舷窗和空载货架用于概念演示。载荷区在飞行原型中的位置有文件依据，这些舱内陈设属于项目设计。[项目外形与襟翼模型](../../src/hardware.js) · [项目贮箱透视](../../src/tank-view.js) · [项目驾驶舱与货架说明](../../README.md)

<a id="raptor"></a>

## Raptor 2 发动机与两级推进

一级与二级都使用液态甲烷作为燃料、液氧作为氧化剂。猛禽采用分级燃烧循环，驱动涡轮泵的气流随后进入主燃烧室，燃气再通过喷管膨胀产生推力。海平面与真空环境的外部压力不同，两级因而采用不同的喷管组合。下面从尾部向箭体内部观察，两个圆盘分别展示 Booster 12 和 Ship 30 的安装布局。[SpaceX 对 Raptor 和 RVac 的介绍](https://new.spacex.com/vehicles/starship) · [FAA 对 Raptor 推进剂的说明](https://www.faa.gov/space/stakeholder_engagement/spacex_starship/starship_super_heavy) · [第五次试飞硬件与布局图](https://everydayastronaut.com/starship-super-heavy-flight-5/)

![一级三个安装圈层与二级两类发动机的底视对照](assets/engine-layout.png)

**一级用 33 台海平面型 Raptor 2。** 中央 3 台呈三角形，中圈 10 台，外圈 20 台。中央和中圈共 13 台可通过摆动改变推力方向，外围 20 台固定安装。看热分离画面时要同时看两级，一级中央发动机仍在工作，二级六台发动机已经点火。分离后一级返推，随后滑行，再通过着陆点火减速并接近塔臂。[第五次试飞任务记录](https://www.spacex.com/launches/starship-flight-5) · [一级发动机布局与上升段点火说明](https://everydayastronaut.com/starship-super-heavy-flight-5/)

**二级用 3 台海平面型和 3 台真空型。** 中央三个较小喷口对应可摆动的海平面型。外侧三个较大喷口对应真空优化型 Raptor Vacuum（RVac）。真空型的喷管更大，燃气在低环境压力下可以继续膨胀，适合高空工作。二级在热分离时使用六台发动机继续上升，关机后沿亚轨道轨迹滑行。再入时四片襟翼控制气动姿态，临近海面时中央海平面型参与翻转与减速，Ship 30 最终在印度洋溅落。[二级发动机、喷管与襟翼布置](https://everydayastronaut.com/starship-super-heavy-flight-5/) · [SpaceX 第五次试飞影像](https://www.youtube.com/watch?v=hI9HQfCAw64)

在仿真中，「发动机底视」用于观察模型中喷口的空间排列，「飞行遥测」中的亮点显示项目给定的工作台数。一级上升、返推、着陆点火、末段接近依次使用 33、13、13、3 台的主要回放提示。二级上升段点亮 6 个喷口，溅落前点亮中央 3 个。代码用任务时钟驱动这些提示，图中的位置角和逐台亮灭属于示意。要复核实际事件的先后，应以第五次试飞影像为准。[项目点火时序](../../src/mission.js) · [喷口发光实例](../../src/engine-glow.js) · [发动机圈层与喷管几何](../../src/hardware.js)

![从项目发动机机位仰看 B12 的喷管，中央三台、周围十台、外圈二十台](assets/scene-engine.webp)

*项目三维底视，T−00:10。读圈层时从中央的三角形向外数，上方二维图用颜色区分安装圈层。*

<a id="tower"></a>

## 地面系统 · Starbase 发射台与 Mechazilla

IFT-5 从得克萨斯州博卡奇卡的发射场起飞。垂直堆叠时，**轨道发射台**（Orbital Launch Mount，OLM）从底部支承 Super Heavy，星舰叠在助推器上。旁边的**集成与发射塔**提供升降和地面连接。SpaceX 把发射与回收塔称为 **Mechazilla**，将塔上成对工作的机械臂称为 **chopsticks**。两臂可以吊起并堆叠星舰，返回时还可承接一级。[FAA 2022 年环境评估 §2.1.4.3、图 2-8](https://www.faa.gov/sites/faa.gov/files/2022-06/PEA_for_SpaceX_Starship_Super_Heavy_at_Boca_Chica_FINAL.pdf) · [SpaceX《Starbase Overview》，发射与回收塔小节](https://www.spacex.com/vehicles/starship/assets/media/Starbase%20Overview.pdf)

![左为发射前塔架、快速断开臂、发射台与喷水钢板，右为回收双臂承接一级上部支点的立面与俯视图](assets/tower-catch.png)

| 阶段 | 观察哪个接口 | 当时发生的事 |
|---|---|---|
| 堆叠与发射准备 | 台面与一级尾端，塔侧快速断开臂与二级 | 双臂完成堆叠后，箭体由发射台支承。星舰快速断开臂（Ship QD arm）向二级提供地面脐带连接。起飞时接头分离、臂体退让。现场测试影像能分别辨认一级快断与星舰快断的动作。[NSF 现场实拍，04:19](https://www.youtube.com/watch?v=vO5bbPxZScM&t=259s) |
| 一级点火与起飞 | 发动机下方的水冷钢板 | 水从钢板孔口喷出，在钢板与发动机排气之间形成水层，吸收热量与部分声能。火箭升空后，环形发射台留在原位。[FAA 2023 年 11 月复核，第 3 页](https://www.faa.gov/media/72816#page=3) |
| 一级返回与捕获 | 一级上段两侧的承接支点，塔臂上表面 | 返推与滑行后，助推器用着陆点火减速，进入两条机械臂之间。两侧支点由臂面承接，发动机端离地悬空。第五次试飞首次完成这一动作。二级随后在印度洋溅落。[SpaceX 第五次试飞记录](https://www.spacex.com/launches/starship-flight-5) · [SpaceX 回收镜头](https://x.com/SpaceX/status/1845442658397049011) |

**回放如何呈现。** 项目将环形台面、水冷钢板、桁架塔、二级快断臂和双回收臂分别建模。喷水效果与倒计时同步。快断臂在起飞前摆开。回收镜头按任务时钟将两臂由张开带到承接位置，并在一级上部外壳画出成对支点。可以在 T−7 秒看喷水，在 T+06:33 看着陆点火，再到 T+06:56 看项目设定的捕获姿态。塔臂开度、接触位置与动作时刻属于画面重建。仿真使用预设运动学，未求解塔臂与支点的接触载荷。[设施与活动部件](../../src/hardware.js) · [任务时钟](../../src/mission.js) · [喷水与排气效果](../../src/effects.js)

| 当次返回实拍与设计轮廓 | 项目三维回放 · 捕获前，T+06:52 |
|---|---|
| ![左为 B12 真实进场照片的裁切，右为对应构型的轮廓示意](assets/comparison-return.png) | ![仿真中的一级悬在发射台上方，塔臂位于一级上段附近](assets/scene-capture.webp) |

从栅格舵向下沿筒壁找支点，两条塔臂承接的高度便容易辨认。左图实拍取自 Steve Jurvetson 于 2024 年 10 月 13 日所摄照片，右图来自本项目。视角和比例各异。文中保留了[完整取景](assets/reference-b12-approach.jpg)，对照图另作了裁切。[作者原照](https://www.flickr.com/photos/jurvetson/54063904149/) · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)

<a id="flight"></a>

## 两级如何交接，又如何分别返回

热分离可以从同一片级间环的两侧理解。对 S30 来说，环侧开口给六台发动机提供了排气通道，使二级能在两级仍接近时开始加速。对 B12 来说，二级离开时环还在自己顶部，返推后才抛掉。NASA 为 SpaceX 开展的流场研究显示了尾气从开口向外扩散的过程。研究团队使用第二次试飞数据验证了计算结果。第五次试飞的分离和返回顺序可与 SpaceX 当次影像对照。[NASA 热分离流场研究](https://www.nas.nasa.gov/SC24/research/project24.php) · [第五次试飞影像](https://www.youtube.com/watch?v=hI9HQfCAw64)

下表的 T 表示距起飞的时间。各行列出项目回放的定位点。终点 T+1:05:40 同时得到 SpaceX 任务记录确认。[项目事件定义](../../src/mission.js) · [SpaceX 任务记录](https://www.spacex.com/launches/starship-flight-5)

| 回放时刻 | B12 与发射场 | S30 |
|---|---|---|
| T−00:07 至 T+00:00 | 喷水、一级点火、整箭离台 | 随一级垂直起飞 |
| T+02:41 | 多数发动机已关闭，一级中央发动机仍在工作 | 六台猛禽启动，尾气经级间环排出，两级分离 |
| T+02:48 至 T+03:44 | 完成返推、转入滑行，随后抛掉级间环 | 独立加速，远离返回的一级 |
| T+06:33 至 T+06:56 | 着陆点火减速，进入塔臂之间，由双臂承接 | 继续上升 |
| T+08:27 | 已由塔臂承接 | 上升段关机，沿亚轨道弧线无动力滑行 |
| T+48:03 | — | 回放进入再入段，防热面迎风，四片襟翼调节姿态 |
| T+1:05:15 至 T+1:05:40 | — | 从腹部迎风转向尾部朝下，着陆点火减速，最终在印度洋目标区溅落 |

<a id="simulation"></a>

## 仿真设计与证据边界

剖面图保留壳体切边和共用穹顶，让人可以沿一条管路读到终点。两级发动机统一从尾部观察。塔架同时使用立面和俯视图，便于看出机械臂、箭体支点与台面的前后关系。二维设计图、三维剖切和实际运行截图均随文档保存在本地。图中部件着色依各图图例，液面高度须结合图注里的飞行状态解读。

| 观察对象 | 项目目前如何呈现 | 使用时怎样判断 |
|---|---|---|
| 主箱边界与液位 | 一级两座主箱共享一道穹顶，液面随姿态变化。二级透视仍分别绘制两个完整箱体。 | 判断 S30 的共用边界时对照 FAA 图 2。两种推进剂当前都用本级估算余量推算液位，一级尾部内构的排液体积作了简化，着陆箱单独装量未知。[箱体几何](../../src/tank-layout.js) · [容积模型](../../src/tank-volume.js) · [一级内部件](../../src/booster-interior.js) |
| 顶部构型与塔架接触 | 主场景和一级剖视使用同一抛环时刻。返回塔架和机械臂按任务时钟运动。 | 可在 T+03:43 和 03:45 比较一级顶部，再看 06:56 的承接姿态。接触力、臂上载荷和承接机构的形变未纳入本项目计算。[主场景](../../src/world.js) · [剖视](../../src/tank-view.js) · [塔臂模型](../../src/hardware.js) |
| 发动机与遥测 | 三维喷口、底视仪表和尾焰显示同一任务阶段。高度与速度来自直播转录，点火台数是回放设定。 | 喷口计数可核对 3＋10＋20 及 3＋3，逐台编号和实际节流曲线缺少飞行数据。后续可让底视、发光和模型共用同一组安装位置。[任务时序](../../src/mission.js) · [发动机发光](../../src/engine-glow.js) · [遥测来源与处理](../../src/data/README.md) |
| 外形与舱内 | 外壳、襟翼、栅格舵和喷管由项目建模，驾驶舱与空载货架用于专项观察。 | B12 和 S30 的外形可对照当次任务影像。双席、舷窗和货架属于概念设计，空载货架在独立场景中展示。[项目观察入口](../../README.md) |

<a id="sources"></a>

## 参考资料

每条资料列出它能回答的问题及对应的飞行器或任务。制造照片、飞行实拍和动画重建分别标注。外链指向原发布者，图片的来源与编辑情况随图注明。

### 官方文档

| 发布者与资料 | 提供的主要信息 |
|---|---|
| FAA，2023 年 4 月，《Starship 再入环境评估复核》，[附件 1 图 2，PDF 第 39 页](https://www.faa.gov/sites/faa.gov/files/20230414_Starship_ReEvaluationEA.pdf#page=39) | 附件内页 4 的 SpaceX 纵剖标出载荷区、两座主箱、共用穹顶、头箱、燃料输送管、液氧头箱供给管和发动机端。前一页说明燃料管贯穿主液氧箱。用于辨认二级相对位置，代表 2023 年分析构型。 |
| NASA Glenn 等，2025 年，[《In-Space Cryogenic Propellant Transfer》，第 3 页](https://ntrs.nasa.gov/api/citations/20250003325/downloads/In-Space%20Cryogenic_Hauser.pdf#page=3) · [报告条目与作者](https://ntrs.nasa.gov/citations/20250003325) | 第三次试飞在低重力下将液氧从鼻端头箱转到主液氧箱。第 3 页给出介质、起点、终点和流向，并注明几何已简化。报告全名为 *In-Space Cryogenic Propellant Transfer: Modeling and Validation of Two-Phase Flow Dynamics in Low-Gravity*。 |
| SpaceX，2024 年 10 月 13 日，[《Starship’s Fifth Flight Test》](https://www.spacex.com/launches/starship-flight-5) | 当次飞行的一手任务记录。确认二级热分离时点燃六台发动机、一级首次塔架捕获、二级受控再入，以及起飞后 1 小时 5 分 40 秒在印度洋溅落。 |
| FAA，[《Starship/Super Heavy》项目介绍](https://www.faa.gov/space/stakeholder_engagement/spacex_starship/starship_super_heavy) | 说明 Super Heavy 与 Starship 的级别关系、Raptor 使用的液氧与甲烷，以及 Starbase 场址。 |
| SpaceX，[Starship 车型介绍，Raptor Engines 小节](https://new.spacex.com/vehicles/starship) | 给出甲烷氧分级燃烧、海平面型与真空型的分工，以及一级内侧 13 台可摆动与外圈 20 台的分组。本文只引用与本次构型相符的内容。 |
| SpaceX，[《Starbase Overview》原址](https://www.spacex.com/vehicles/starship/assets/media/Starbase%20Overview.pdf) · [2023 年版存档](https://web.archive.org/web/20230404085552/https://www.spacex.com/vehicles/starship/assets/media/Starbase%20Overview.pdf) | 发射与回收塔承担吊装、堆叠、捕获的设计用途，二级的襟翼和返回方式。 |
| FAA，2022 年，[博卡奇卡最终环境评估，§2.1.4.3、图 2-8](https://www.faa.gov/sites/faa.gov/files/2022-06/PEA_for_SpaceX_Starship_Super_Heavy_at_Boca_Chica_FINAL.pdf) | 图 2-8 展示发射台、集成塔与整箭的相对位置。印刷页 34 说明先将一级置于台面，再将二级堆叠在一级顶部。 |
| FAA，2023 年 11 月，[水冷钢板复核，PDF 第 3 页](https://www.faa.gov/media/72816#page=3) | 介绍发射台下水系统、钢板孔口、水流与发动机排气之间的作用。用于解释喷水装置的位置和用途。 |
| NASA，2024 年，[《SpaceX Starship Hot Staging – From Concept to Flight》](https://www.nas.nasa.gov/SC24/research/project24.php) | 说明热分离时二级点火、环侧排气以及对一级的影响。流场研究与第二次试飞对比，可说明原理。 |

### 官方视频

| 发布者与影像 | 提供的主要信息 |
|---|---|
| SpaceX，[第五次试飞影像](https://www.youtube.com/watch?v=hI9HQfCAw64) | 当次任务的外形、点火与热分离、一级进塔、二级再入及溅落，适合将模型与飞行画面逐阶段对照。 |
| SpaceX，[一级返回与塔臂捕获镜头](https://x.com/SpaceX/status/1845442658397049011) | 可观察 B12 接近塔架时的姿态、两臂的相对位置和捕获后的悬挂状态。用于回收镜头取景和轮廓对照。 |

### 非官方文档

| 作者与资料 | 提供的主要信息 |
|---|---|
| The Ringwatchers，[《Feeding the Beast》及照片说明](https://ringwatchers.com/article/booster-prop-distribution) | 结合同代制造实拍与作者重建解释 33 发一级的中央降液管、着陆液氧箱及尾部分配区。[穿管套合实拍](https://ringwatchers.com/api/images/2b53dbd7-9fc7-46d9-b3a1-5bc4ca723b77-original.jpg) · [明确标为 Booster 9 的照片](https://ringwatchers.com/api/images/e1c8afae-3a9e-4d7e-adeb-b2a8a56a49ba-original.jpg)，摄影 Kevin Randolph / WAI Media。 |
| The Ringwatchers，[29 发与 33 发助推器供给系统比较](https://ringwatchers.com/article/prop-dist-29v33) | 通过两代尾穹顶与安装区的差异，帮助识别哪些早期一级照片适合与 B12 对照。 |
| The Ringwatchers，[Booster 12 构型专题](https://ringwatchers.com/article/b12-updates) | 记录可定位到 B12 的制造观察。文章讨论的附加小罐有后续 B15 照片，本文将 B12 是否采用该细节保留为未知。 |
| Everyday Astronaut，[《Starship/Super Heavy，Flight #5》](https://everydayastronaut.com/starship-super-heavy-flight-5/) | 当次硬件编号、一级主箱上下关系、一级 33 台与二级 6 台发动机的布局，以及再入用襟翼。 |
| Steve Jurvetson，2024 年 10 月 13 日，[一级返回末段原始摄影](https://www.flickr.com/photos/jurvetson/54063904149/) | B12 当次飞行的侧面外观、栅格舵、发动机端及姿态。文中对照图裁切放大，完整取景另附，采用 [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)。 |
| Sofie Brink，[第五次试飞仪表 OCR 数据](https://github.com/SofieBrink/StarshipTelemetryExtractor/blob/88c01a780ea26c862923e1145b70dad1aaf52583/Examples/IFT-5%20Telemetry.csv) | 从直播画面识别的高度与速度，用于项目回放。文件没有给出单箱液位、逐台发动机编号或塔臂载荷。 |

### 非官方视频

| 作者与视频 | 提供的主要信息 |
|---|---|
| NASASpaceflight，2023 年，[《Building SpaceX’s Starship Super Heavy One Ring At A Time》](https://www.youtube.com/watch?v=wciUEhOFAWg) | 一级制造讲解。02:30–02:45 穹顶分片、05:35 前穹顶、05:45 尾穹顶、06:15 筒内加强件。用于一级壳体分解图。NASASpaceflight 是独立媒体。 |
| DeepSpaceCourier，2021 年，[《Inside the SpaceX Starship: A Narrated Assembly Animation》](https://www.youtube.com/watch?v=neV49JBo024) | 二级内部装配的作者动画。可借鉴逐层露出箱体与舱段的表现方式。发布早于 S30，本文用 FAA、NASA 和当次任务影像分别核对结构与飞行。 |
| NASASpaceflight，[发射场快断机构现场测试，04:19 起](https://www.youtube.com/watch?v=vO5bbPxZScM&t=259s) | 画面显示一级快断与二级快断臂的退让动作，可与塔上捕获双臂区分。属于地面测试影像。 |
