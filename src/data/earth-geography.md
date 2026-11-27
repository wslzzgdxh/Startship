# 高空地球的地貌与航迹

地球曲面使用 6,371 千米的平均半径。着色器先求视线与球面的交点，再用交点的实际高程修正位置，并用邻近高程求局部坡向。高程源为 NOAA NCEI 的 ETOPO 2022 V1 地表高程模型，采用 60 角秒的像元中心网格。沿经纬两轴每五个原始像元取正中一个，翻转行序并重采样至 4096 × 2048。海洋表面以海平面表示。随项目提供的 earth-relief.png 使用单通道平方根编码，归一化像素值的平方乘以 9,000 得到米。图像最北端在上，东西边沿在 180° 经线相接。全球采样尺度约为赤道处 9.8 千米，适于呈现山系与高原。[NOAA ETOPO 2022（CC0）](https://doi.org/10.25921/fd45-gt74) · [原始 60 角秒地表栅格](https://www.ngdc.noaa.gov/thredds/dodsC/global/ETOPO2022/60s/60s_surface_elev_netcdf/ETOPO_2022_v1_60s_N90W180_surface.nc.html)

高空沿线使用 NASA GIBS 的 2024 年 10 月 13 日 VIIRS 真彩色日合成，以 Suomi NPP 观测为主，空白像元由 NOAA-20 观测和 Blue Marble 依次补齐。云层和地表颜色记录的是各卫星当天过境时的情景。四张 2048 × 1536 的区域图采用经纬度等距投影，均随项目打包。在当前地平线范围内才加载对应区域，离开后释放纹理。沿线以外使用已有的 NASA Blue Marble 十月底图和云层合成。墨西哥湾和南部非洲另有更高分辨率区域影像。[NASA GIBS 图层](https://gibs.earthdata.nasa.gov/layer-metadata/v1.0/VIIRS_SNPP_CorrectedReflectance_TrueColor.json) · [NASA GIBS 地理投影服务](https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetCapabilities&VERSION=1.1.1) · [区域影像说明](earth-regions.md)

| 影像 | 西界 | 南界 | 东界 | 北界 |
| --- | ---: | ---: | ---: | ---: |
| earth-track-0.webp | −112° | −1° | −54° | 48° |
| earth-track-1.webp | −56° | −27° | 2° | 35° |
| earth-track-2.webp | 0° | −43° | 58° | 9° |
| earth-track-3.webp | 56° | −44° | 114° | 0° |

上面级的估计星下点从发射台沿墨西哥湾、佛罗里达海峡、大西洋和南部非洲到达印度洋。回放用若干大圆弧段连接这些区域，再用直播速度的水平分量估算各时刻沿程进度。一级在分离前共用这条路径，返推与进塔之间按估算曲线返回发射台。两级分别使用对应直播高度的连续插值。印度洋终点表示公开溅落区域，逐秒位置和一级返程仅用于地理景观回放。[SpaceX 第五次试飞](https://www.spacex.com/launches/starship-flight-5) · [FAA 印度洋溅落区，图 1](https://www.faa.gov/media/76836) · [直播遥测说明](README.md)
