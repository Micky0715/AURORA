# V16 基准 / 1920 × 1080

在独立 Chrome 162.0.8222.0 进程、ANGLE / D3D11 / RTX 4060 Laptop 上实际运行原始源代码。仅在临时构建副本注入精确机位及 renderer.info 帧统计。正前/后分别放在 (0, 0.99, ±7.62) 和 (0, 1, −7.62)，侧面 (9.14, 1.2, 0)，三者对准 (0, 0.603, 0)。其余使用原功能。无图像后期。采集记录见 [数据](baseline/baseline.json) 与 [日志](baseline/base.log)。

|约 4.6 秒连续绘制|帧数|平均 FPS|P50 / P95 / P99 毫秒|调用 / 三角形中位数|几何 / 纹理|
|---|---:|---:|---|---|---|
|环绕|726|157.01|6.1 / 6.3 / 12.1|245 / 626202|129 / 71|
|驾驶加速|448|96.64|12.1 / 12.3 / 18.2|307 / 9567865|129 / 71|

基准从页面导航到首张静止八次采样完成截图后读数 14.13 秒，含截图开销，不能当作首次可见时间。FPS 为帧间隔均值的倒数，按帧累计全部 pass，非显示器呈现保证，静止休眠不纳入。后续另外记录首屏、预热及长区间。

|默认 / 轮廓|对比机位|
|---|---|
|![展厅](baseline/base-home.png)|![侧面](baseline/base-side.png)|
|![正前](baseline/base-front.png)|![正后](baseline/base-back.png)|
|![左门](baseline/base-door.png)|![左窗半开](baseline/base-half.png)|
|![拆解](baseline/base-explode.png)|![座舱](baseline/base-cabin.png)|
|![驾驶](baseline/base-drive.png)|![公路](baseline/base-road.png)|
|![原语音面板](baseline/base-voice.png)|![原展示](baseline/base-tour.png)|

## 视觉判断

首页车体占幅与背景字标合理，保持构图。正前挡风玻璃有硬白弧，车门红漆暗面缺层次。半窗在全景中接近不可辨，复测要同时保存侧向近景。拆解暗件容易混在地面。试驾侧栏固定压缩视野，近处手臂遮挡明显，地平线可见区窄，需先比较座椅眼点与视角，再调整路面和手部。