# 博卡奇卡发射场地形

地面三角网使用 USGS 3DEP 裸地高程。向 ImageServer 的 `exportImage` 请求浮点 GeoTIFF，选择 `rasterFunction=None` 和双线性重采样。美国本土高程以米计，垂直基准为 NAVD88。区域栅格覆盖 15 × 15 千米，513 × 513 个样点，地面间距约 29 米。场区栅格覆盖 1.1 × 1.1 千米，129 × 129 个样点，间距约 8.5 米。两种分辨率在场区边缘渐变衔接。[USGS 3DEP 高程服务](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer) · [USGS 高程基准说明](https://www.usgs.gov/faqs/what-projection-horizontal-datum-vertical-datum-and-resolution-a-usgs-digital-elevation-model)

地表颜色取自 Texas GIO 发布的 USDA 2022 NAIP 航拍影像。两个高程请求沿用相应航拍影像的经纬度边界和 Web Mercator 输出投影。两幅图中心均为北纬 25.9975°、西经 97.156°。区域图的经纬度边界依次为西 −97.230958°、南 25.930127°、东 −97.081042°、北 26.064873°。画面中的海滩、潮沟和潟湖边界随影像绘制，远海与南缘缺少航拍的部分用邻近颜色过渡。高程服务的空白海域按海面零高程绘制。[Texas GIO 2022 NAIP 影像](https://imagery.geographic.texas.gov/server/rest/services/NAIP/NAIP22_NCCIR_60cm/ImageServer)

场景 +X 向东，+Z 向南。发射台的场景原点位于影像中心以东 175 米、以南 140 米。纵向采用实高比例，按原点的细网格插值高程约 1.19 米扣除公共偏移。为与场内已有设施对齐，基座和罐区占地经过局部整平，地面比模型零点低 0.16 米。潮位随航拍及测量时期而定。

`public/assets/boca-chica-terrain.bin` 是离线采样的三角网。文件依次存储一个小端 uint32 顶点数、每顶点三个 float32 场景坐标，以及每三角形三个 uint16 索引。覆盖区以外仅向远景薄雾延伸。
