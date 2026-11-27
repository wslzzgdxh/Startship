# 航线区域卫星影像

墨西哥湾和南部非洲的地表颜色来自 2024 年 10 月 13 日的 NASA GIBS VIIRS 真彩色日合成。主图取自 Suomi NPP。约 9% 的区域融合了同日 NOAA-20 重叠轨道观测，以减轻星下视角变化引起的条带亮度接缝。缺测部分按覆盖情况回退至 NASA Blue Marble 无云底图，边缘逐步过渡。云层反映卫星当天过境的观测。两张影像只提供颜色，高程由独立地形数据提供。[Suomi NPP / VIIRS 图层](https://gibs.earthdata.nasa.gov/layer-metadata/v1.0/VIIRS_SNPP_CorrectedReflectance_TrueColor.json) · [NOAA-20 / VIIRS 图层](https://gibs.earthdata.nasa.gov/layer-metadata/v1.0/VIIRS_NOAA20_CorrectedReflectance_TrueColor.json) · [NASA Blue Marble 无云底图](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/)

| 资源 | 西界 | 南界 | 东界 | 北界 | 宽 × 高 |
| --- | ---: | ---: | ---: | ---: | ---: |
| `earth-southern-africa.webp` | 8° | −33° | 44° | −6° | 4096 × 3072 |
| `earth-gulf-caribbean.webp` | −100° | 18° | −73° | 31° | 3072 × 1480 |

两个区域均按 WMS 1.1.1 的 EPSG:4326 获取并裁至表内经纬度边界，图像向右为东、向上为北。南北方向的采样间距约为 0.98 千米，东西方向的间距约为此值乘以当地纬度的余弦。WebP 为 sRGB，使用 Three.js 默认翻转后，UV 原点位于西南角，东北角为 (1, 1)。[NASA GIBS 地理投影服务](https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetCapabilities&VERSION=1.1.1)
