# 静态素材与地理数据清单

核对日期为 2026 年 12 月 14 日。范围是 [public](../../public/) 下的 26 个文件，包含 22 个场景资源、两款字体、一份字体许可和一个站点图标。表格按实际代码引用区分任务。「共用」指 Flight 5 和 Flight 15 都会使用。尺寸为文件像素数，地面采样间距见各自的配准说明。

**有来源、能复算、可再分发是三个不同问题。** 表中标注原始产品、程序用途与核对结果。只有拿到许可文本或上游明确说明时才列出许可。对于没有记录加工过程的文件，现有来源不能证明每个像素的出处。

## 发射场与地球底图

Flight 5 的读取与投影见 [environment.js](../../src/environment.js) 和 [flightfx.js](../../src/flightfx.js)，Flight 15 见 [flight15-earth.js](../../src/flight15-earth.js)。两次飞行共用历史测绘资料。场内新增设施由程序绘制，航拍年份早于两次飞行。

| 本地文件 | 任务和用途 | 来源与核对结果 |
| --- | --- | --- |
| [boca-chica-terrain.bin](../../public/assets/boca-chica-terrain.bin) | 共用，场区与海岸三角网 | [USGS 3DEP](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer) 离线重采样。[配准与整平记录](../../src/data/boca-chica-terrain.md)中 513 × 513 和 129 × 129 是输入请求的样点数。本地文件头和长度对应 20,289 个顶点、40,572 个三角形。未保留两份原始 GeoTIFF 及网格简化脚本。 |
| [starbase.webp](../../public/assets/starbase.webp) · [gulf.webp](../../public/assets/gulf.webp) | 共用，分别覆盖约 1.1 km 和 15 km 见方的场区，均为 2048 × 2048 | [Texas Geographic Information Office / USDA 2022 NAIP](https://imagery.geographic.texas.gov/server/rest/services/NAIP/NAIP22_NCCIR_60cm/ImageServer)。[地形资料](../../src/data/boca-chica-terrain.md)记录范围、基准与空白海域补色方法。二号台场景对共用网格另做平移。 |
| [boca-water.png](../../public/assets/boca-water.png) | Flight 5，1024 × 1024 水面掩膜 | [四波段 NAIP 与处理说明](../../src/data/coastal-atmosphere.md)。用绿色、近红外波段估计水陆边界。Flight 15 的近海波浪与泡沫由 [着色器](../../src/flight15-water.js)模拟。 |
| [boca-regional.webp](../../public/assets/boca-regional.webp) | 共用，1024 × 896 的无云海岸底色 | [NASA Blue Marble 无云底图](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/)及[本地说明](../../src/data/coastal-atmosphere.md)。两套着色器按西经 100° 至 92°、北纬 23° 至 30° 配准。缺原始图层请求及裁切记录。 |
| [earth-october.webp](../../public/assets/earth-october.webp) | 共用，3072 × 1536 全球底图，另用于 Flight 15 星下点地图 | [项目所列出处](../../README.md#资料)为 NASA / Reto Stöckli 的 [Blue Marble Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/) 与[云图](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/)。十月合成图无法说明 Flight 15 当日云况。 |
| [earth-relief.png](../../public/assets/earth-relief.png) | 共用，4096 × 2048 全球地表高程 | [NOAA ETOPO 2022](https://doi.org/10.25921/fd45-gt74)。[项目处理记录](../../src/data/earth-geography.md)列出原始 60 角秒栅格、采样与平方根编码，并将原数据标作 CC0。 |

## 分任务的卫星影像和云层

| 本地文件 | 任务和用途 | 来源与时间范围 |
| --- | --- | --- |
| [boca-clouds.png](../../public/assets/boca-clouds.png) | Flight 5，800 × 350，两次观测左右排列 | [GOES-16 四个源文件与转换说明](../../src/data/coastal-atmosphere.md)。2024-10-13 两次扫描中点约为 12:22、12:32 UTC。[云层读取程序](../../src/coastal-weather.js)在两次观测之间过渡。 |
| [earth-track-0.webp](../../public/assets/earth-track-0.webp) · [earth-track-1.webp](../../public/assets/earth-track-1.webp) · [earth-track-2.webp](../../public/assets/earth-track-2.webp) · [earth-track-3.webp](../../public/assets/earth-track-3.webp) | Flight 5，沿航线的四块 2048 × 1536 图层 | [NASA GIBS 图层、经纬度范围及合成记录](../../src/data/earth-geography.md)。2024-10-13 Suomi NPP / VIIRS 日合成，缺测处以 NOAA-20 和 Blue Marble 补齐。 |
| [earth-gulf-caribbean.webp](../../public/assets/earth-gulf-caribbean.webp) · [earth-southern-africa.webp](../../public/assets/earth-southern-africa.webp) | Flight 5，墨西哥湾及加勒比海 3072 × 1480、南部非洲 4096 × 3072 | [NASA GIBS 区域影像与边界](../../src/data/earth-regions.md)。2024-10-13 Suomi NPP、NOAA-20 及 Blue Marble 合成。 |
| [flight15-clouds-launch.png](../../public/assets/flight15-clouds-launch.png) · [flight15-clouds-return.png](../../public/assets/flight15-clouds-return.png) | Flight 15，发射、返回各一张 400 × 350 图层 | [GOES-19 四个源文件与通道说明](../../src/data/flight15.md#当地云况)。扫描分别始于 2026-11-13 22:46 与 11-14 21:21 UTC。返回扫描晚于捕获约一分钟，云底与能见度由模型估算。 |
| [flight15-viirs-nov14.jpg](../../public/assets/flight15-viirs-nov14.jpg) | Flight 15，7680 × 2560，南纬 60° 至北纬 60° | [NASA GIBS 原始请求与投影范围](../../src/data/flight15.md#在轨地表)。2026-11-14 NOAA-20、NOAA-21 VIIRS 真彩色日合成。场景按时间、高度及纬度渐变加载，无法呈现逐秒天气。 |

重新请求 [NASA GIBS 日合成](../../src/data/flight15.md#在轨地表)后，返回的 JPEG 与本地 `flight15-viirs-nov14.jpg` 的 SHA-256 一致，均为 `6f8d0a515900ac7c3488efec080f80681110016fe61ad7b767abe3a76f4d793c`。

为便于日后复核，以下是 [GOES-16](../../src/data/coastal-atmosphere.md) 和 [GOES-19](../../src/data/flight15.md#当地云况) 资料表所链的原始 NetCDF 文件 SHA-256。本次逐一核对了 NOAA 存档与生成纹理时的临时输入文件，八份内容一致。仓库保留转换结果，临时输入文件不随项目分发。

| 卫星与扫描起始时间 UTC | ACMC 云掩膜 | ACHAC 云顶高度 |
| --- | --- | --- |
| GOES-16 · 2024-10-13 12:21 | `76202cdf898006a031f856ccdb8f536d7e19feec3a11f26245fa2a2964e971da` | `5942e584c0846e8a6b277ab8319ca022595f94849bcbad59b3a5600d267fc81d` |
| GOES-16 · 2024-10-13 12:31 | `f578eb26c429f74af7d67ed0027e5829c82aed0c11eca3437aa5bc0d1f2c6c08` | `d7bfb47a9b51d452c7678f0a4bf34fe107e300b6cbee6b127bd6ce11d00c4521` |
| GOES-19 · 2026-11-13 22:46 | `8314b88d5116d018d4c71e9eb1d1869ecf514a3bd7aa3ef0145a453388e59b32` | `060762874fd4f18ddcf16efa882657a6e3bf8cbc15990ed615d93ab0c0b1a7ab` |
| GOES-19 · 2026-11-14 21:21 | `f6cc210e63c46f713c9a482c9c1732fbe8ca734e579f62b8d7f4254eca2fd34c` | `47ea7797ad05a8c5d6000aca577efd7bc0ec448194ade5c1a650e140473277b3` |

## 外观、字体和界面

| 本地文件 | 任务和用途 | 来源与核对结果 |
| --- | --- | --- |
| [dawn-sky.webp](../../public/assets/dawn-sky.webp) | Flight 5，3072 × 1536 低空天空全景 | [环境代码注释](../../src/environment.js)和[项目资料](../../README.md#资料)指向 [Poly Haven · Belfast Sunset (Pure Sky)](https://polyhaven.com/a/belfast_sunset_puresky)，[上游许可为 CC0](https://polyhaven.com/license)。缺色调映射和 WebP 转换记录。Flight 15 的天空由着色器计算。 |
| [pad-reflections.hdr](../../public/assets/pad-reflections.hdr) | 共用，1024 × 512 环境反射 | [项目资料](../../README.md#资料)同样指向 Belfast Sunset (Pure Sky)。本地文件 1,504,738 字节，和 [Poly Haven 1K HDR 清单](https://api.polyhaven.com/files/belfast_sunset_puresky)的 1,190,247 字节不同。两者上半部天空亮度分布高度吻合，下半部存在差异。原始文件版本、下半部来源与转换记录待补。 |
| [apron.webp](../../public/assets/apron.webp) | 共用，1024 × 1024，台基和罐区硬化地面 | [环境构建程序](../../src/environment.js)调用。原作者、来源和许可待补，现有记录无法证明该纹理源于 NAIP。 |
| [vapor.webp](../../public/assets/vapor.webp) | 共用，176 × 176，雾、排气与泄放粒子 | [粒子效果代码](../../src/effects.js)调用。未找到素材出处或生成脚本，作者和许可待补。 |
| [pad-preview.webp](../../public/assets/pad-preview.webp) | Flight 5，962 × 428，场景加载占位图 | [样式表](../../src/style.css)为 Flight 15 单独覆盖为纯色背景。原图出处或渲染版本、生成过程及许可待补。 |
| [barlow-semibold.ttf](../../public/fonts/barlow-semibold.ttf) · [barlow-extrabold-italic.ttf](../../public/fonts/barlow-extrabold-italic.ttf) · [OFL.txt](../../public/fonts/OFL.txt) | 共用，界面字体和字体许可 | The Barlow Project Authors，字体内部版本 1.408，SIL OFL 1.1。两份文件的 SHA-256 分别与 Google Fonts 的 [600 常规](https://fonts.gstatic.com/s/barlow/v13/7cHqv4kjgoGqM7E30-8c4A.ttf)和 [800 斜体](https://fonts.gstatic.com/s/barlow/v13/7cHsv4kjgoGqM7E_CfOc5lop.ttf)相符，许可文本与 [Google Fonts 许可副本](https://github.com/google/fonts/blob/main/ofl/barlow/OFL.txt)一致。 |
| [mark.svg](../../public/mark.svg) | 共用，浏览器图标与页首标记 | [页面入口](../../index.html)直接引用。文件仅含矢量路径，未声明作者、原始设计或许可。工具栏另用 [代码内联图标](../../src/icons.js)。 |

**优先补录的内容**包括地坪、雾气、加载预览与站点图标四个文件的创作或取材记录，以及反射全景的加工链。上述文件均已出现在仓库首个版本 `62fbc29` 中。提交历史可确认文件何时进入仓库，无法据此判断原作者或再分发许可。
