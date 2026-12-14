# 第五次试飞的直播仪表读数

[两次任务资料总目](../../docs/sources/README.md) · [Flight 15 位置记录与精度](flight15.md)

数据文件按整秒保存一级和二级的高度（千米）、速度（千米/小时）。每行依次存放高度和速度，数组第一行的任务秒数由 `start` 指定。各字段独立使用 `null` 表示本秒没有通过筛选的读数。页面可以按秒重放直播仪表，精度受屏幕分辨率、视频时间轴和字符识别影响。

两级数值均取自 Sofie 对 SpaceX 第五次试飞直播仪表的 OCR 转录。输入 CSV 共 118,590 帧，SHA-256 为 `83c4e2ab424f3b548cf74919f4ddbf10bf88b4ee2d1aa142f949b47292fa4891`。原作者随仓库提供 MIT 许可证，完整声明见同目录的 IFT5-LICENSE.txt。[原始文件](https://github.com/SofieBrink/StarshipTelemetryExtractor/blob/88c01a780ea26c862923e1145b70dad1aaf52583/Examples/IFT-5%20Telemetry.csv) · [作者处理方法](https://github.com/SofieBrink/StarshipTelemetryExtractor/tree/88c01a780ea26c862923e1145b70dad1aaf52583) · [SpaceX 直播](https://www.youtube.com/watch?v=hI9HQfCAw64)

## 时钟与筛选

- 源 CSV 的 MissionTime 以天为单位，由行号除以 30 × 86,400 得到。用另一份带直播屏幕任务时钟的独立转录核对上升、返回和再入阶段快速变化的速度读数后，将零起算的 CSV 行号除以 30，再减约 1 秒，对齐到直播任务时间。时间精度为秒级。[CSV 时间列生成代码](https://github.com/SofieBrink/StarshipTelemetryExtractor/blob/88c01a780ea26c862923e1145b70dad1aaf52583/StarshipTelemetryExtractor/FileIO.cs) · [独立时钟校验来源](https://github.com/philipswan/StarshipTestflightData/blob/9df3fd435ab9962d1380d9b7d00d091e82c1f0f1/CleanedUpData/StarshipIFT5.zip)
- 对任务秒数 `s`，读取索引 `(s+1)*30` 前后各 7 帧。仅保留原始数值与作者校正值一致的数字读数。每个字段至少需要三帧，最终结果取中位数并四舍六入五成双至整数。此处理排除了仅由原作者插值生成的记录。
- 独立转录中的时钟和字段置信度均达到 75、同秒至少五个有效观测时，使用中位数复核。两次转录相差超过 1 千米或 100 千米/小时时丢弃对应字段。第二份转录仅用于质量核对。两份转录都可能受到直播遮挡、OCR 误识别和显示延迟影响。

## 有效时间

| 通道 | 整秒覆盖区间 | 高度空值（任务秒） | 速度空值（任务秒） |
| --- | --- | --- | --- |
| Super Heavy | 0–427 | 177、421 | 395 |
| Starship | 167–3940 | 1531 | 602、921、1785、1786、1810、2107、2110、2111 |

一级和二级高度读数最大值分别为 96 千米和 212 千米。一级被捕获时仪表仍以整千米显示 0，末端速度也可能存在小幅读数。二级数据取到 SpaceX 公布的任务结束秒数。两级堆叠阶段的上面级独立通道不可读。
