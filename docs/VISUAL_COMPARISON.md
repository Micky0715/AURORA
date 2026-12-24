# 视觉验收与阶段对照

打开 [本地拖动对照和截图浏览器](compare.html)。直接双击即可，不需要服务器。所有文件来自浏览器 WebGL 画面，含 UI。影片 JPEG 为浏览器逐帧采集的编码前图像。其余为实际操作时截取的 PNG。未对前后图做换背景、二次打光或生成式修图。[原始基准](VISUAL_BASELINE.md) 保留更早的 V16。五轮对照各自选择问题出现与修正后的同机位阶段版本，不把它们混写成一个版本差异。

|阶段与问题|观察、处理与复核重点|同机位 1920 × 1080|
|---|---|---|
|1 · 展厅光带|先压低硬白线，再通过软箱边界和遮光控制高光宽度。观察前盖隆起、挡风玻璃和左前轮拱。|[前](images/film17-home.png) / [后](images/detail17-home.png)|
|2 · 侧窗反射|原来的高亮反射横穿车侧，遮住内饰。调整反射与透射平衡，再检查玻璃上沿。|[前](images/p4-closed.png) / [后](images/p4b-closed.png)|
|3 · 驾驶路面|同一停靠位，比较标线、柏油面和阳光落点。两次打方向的采样帧略有差异。|[前](images/p3-turn.png) / [后](images/p3b-turn.png)|
|4 · 车尾暗部|同一追车机位，里程 150 米。车尾的进气格栅和碳纤维现在可以接到湖面与天光反射。|[前](images/carb0-r150.png) / [后](images/carb1-r150.png)|
|5 · 镜中湖面|同一停车位，向右转头约 65°。观察画面左上方中央镜的左半边。前视相机的投影曾在水面留下白蓝色断边。改用后方专用湖面投影，三面后视镜共享。|[前](images/ridingEdge-rightMirror.png) / [后](images/mirrorNew-rightMirror.png)|

## 画面取舍

- 保留大字和车身关系。削弱正前盖的过亮条纹，再单独照亮轮圈与刹车部件。侧玻璃有可见上沿。观察 0%、50%、100% 三张同机位截图，远景过暗时应在侧窗近景检查。
- 调整握持点、掌部、袖口和虎口遮挡，默认使用精简手套。眼点试验先分离高度与前后移动，再比较水平 75°、85°、95°。较窄的角度会裁掉更多两侧信息。默认在基准位置上抬 1.2 厘米、前移 5.2 厘米，俯仰约 −9.3°、水平 95°，窄屏会限制垂直视角。具体见 [驾驶设置](../driver.ts)。
- 调整开门镜头，避免窗框挡住半开玻璃。近景交接处用遮挡与短过渡。行驶中的镜面内容随车辆和视线更新，三面镜共享一张按里程更新的 320 × 128 后向湖面反射。外景尾部使用较低分辨率环境探针。植被远景仍能看出复用，强反差下镜面和玻璃边缘会出现简化。
- 窗口分辨率等于 CSS 显示尺寸时也会因画质档改变内部分辨率。纵屏只作为适配检查。推荐横屏。字幕和仪表是网页真实构图的一部分。原始截图尺寸与 SHA-256 见 [图像索引](images.json)。

## 实测图录

### 展厅

[默认英雄机位](images/studio17-home.png) · [12 秒无操作后](images/studio17-standby.png) · [红色车漆](images/studio17-red.png) · [曜石黑](images/studio17-black.png) · [双侧开门](images/studio17-doors.png) · [车窗关闭](images/studio17-closed.png) · [车窗半开](images/studio17-window50.png) · [车窗全开](images/studio17-window100.png) · [门窗、舱盖与灯](images/studio17-all.png) · [拆解 50%](images/studio17-assembly50.png) · [拆解 100%](images/studio17-assembly100.png) · [复原](images/studio17-assembly0.png) · [外观选配](images/studio17-spec.png) · [内饰选配](images/studio17-interior.png) · [座椅](images/studio17-seats.png) · [车尾](images/studio17-rear.png)

### 玻璃与灯

[车窗关闭 · 近景](images/p4b-closed.png) · [半开 · 近景](images/p4b-half.png) · [全开 · 近景](images/p4b-open.png) · [车门铰接](images/p4b-hinge.png) · [日间行车灯](images/p4b-drl.png) · [前灯](images/p4b-headlight.png) · [尾灯](images/p4b-tail.png) · [指示灯](images/p4b-blink1.png)

### 公路

[精简手套](images/ridingEdge-compact.png) · [完整驾驶员](images/ridingEdge-full.png) · [隐藏驾驶员](images/ridingEdge-none.png) · [向左转向](images/ridingEdge-left.png) · [向右转向](images/ridingEdge-right.png) · [阳光下的座舱](images/ridingEdge-sun.png) · [树荫下的座舱](images/ridingEdge-shade.png) · [驾驶侧后视镜](images/mirrorNew-mirrors.png) · [副驾驶后视镜](images/mirrorNew-rightMirror.png) · [中央后视镜](images/mirrorNew-centreMirror.png) · [车外跟拍](images/ridingEdge-chase.png) · [观景视角](images/ridingEdge-scenic.png) · [车窗下降](images/ridingEdge-passenger.png) · [试驾设置](images/ridingEdge-settings.png) · [移动时的中央后视镜](images/mirrorNew-movingMirror.png) · [移动时的主驾外后视镜](images/mirrorNew-movingLeft.png) · [沿湖公路行驶](images/mirrorNew-haze.png) · [后景修订后 · 追车](images/mirrorNew-chase.png) · [后景修订后 · 观景](images/mirrorNew-scenic.png)

### 语音

[预录输入 · 聆听](images/speech17-listen.png) · [识别过程](images/speech17-interim.png) · [预录输入 · 实际识别](images/speech17-asr.png) · [文字 · 执行进度](images/speech17-action.png) · [文字 · 执行完成](images/speech17-done.png) · [文字 · 中断](images/speech17-cancel.png) · [离线引擎设置](images/speech17-settings.png) · [未获麦克风授权](images/micblocked-denied.png) · [文字 · 指定副驾驶位](images/talk17-passenger.png) · [文字 · 等待明确开关](images/talk17-clarify.png) · [文字 · 换漆开灯入座](images/talk17-compound.png) · [文字 · 行驶中拦截开门](images/talk17-refuse.png) · [文字 · 停车后才开门](images/talk17-brake.png)

### 90 秒

[01.13 s  ·  唤醒](images/film90-0034.jpg) · [05.13 s  ·  全貌](images/film90-0154.jpg) · [10.73 s  ·  黑色车漆](images/film90-0322.jpg) · [13.57 s  ·  轮毂](images/film90-0407.jpg) · [20.33 s  ·  两侧车门](images/film90-0610.jpg) · [25.00 s  ·  玻璃下降](images/film90-0750.jpg) · [29.77 s  ·  舱盖](images/film90-0893.jpg) · [39.73 s  ·  拆解](images/film90-1192.jpg) · [48.77 s  ·  入座](images/film90-1463.jpg) · [54.13 s  ·  通电自检](images/film90-1624.jpg) · [57.33 s  ·  点火](images/film90-1720.jpg) · [67.00 s  ·  驶入公路](images/film90-2010.jpg) · [70.63 s  ·  车外追拍](images/film90-2119.jpg) · [78.87 s  ·  主驾开窗一半](images/film90-2366.jpg) · [81.53 s  ·  再开大一点](images/film90-2446.jpg) · [84.00 s  ·  另一边也一样](images/film90-2520.jpg) · [88.27 s  ·  交给用户](images/film90-2648.jpg) · [停稳后的交接界面](images/roll90-handoff.png)

### 45 秒

[01.07 s  ·  迎宾](images/film45-0032.jpg) · [06.00 s  ·  漆面](images/film45-0180.jpg) · [07.03 s  ·  轮毂](images/film45-0211.jpg) · [13.00 s  ·  联动展示](images/film45-0390.jpg) · [19.00 s  ·  机械结构](images/film45-0570.jpg) · [25.00 s  ·  入座](images/film45-0750.jpg) · [31.13 s  ·  启动](images/film45-0934.jpg) · [37.00 s  ·  沿湖加速](images/film45-1110.jpg) · [39.83 s  ·  玻璃下降](images/film45-1195.jpg) · [44.33 s  ·  交接标题](images/film45-1330.jpg) · [停稳后的交接界面](images/roll45-handoff.png)

### 眼点试验

[原眼点](images/eyes-origin.png) · [抬高 3 厘米](images/eyes-h03.png) · [抬高 6 厘米](images/eyes-h06.png) · [前移 3 厘米](images/eyes-f03.png) · [前移 6 厘米](images/eyes-f06.png) · [前移 8 厘米](images/eyes-f08.png) · [俯仰 −0.12 弧度](images/eyes-p12.png) · [水平 75°](images/eyes-a75.png) · [水平 85°](images/eyes-a85.png) · [水平 95°](images/eyes-a95.png) · [95° 高视点](images/eyes-hi95.png) · [95° 低视点](images/eyes-lo95.png)

### 显示适配

[1920 像素宽](images/idle17-1920.png) · [1440 像素宽](images/idle17-1440.png) · [1366 像素宽](images/idle17-1366.png) · [4∶3](images/idle17-1024.png) · [窄屏](images/idle17-800.png) · [纵屏](images/idle17-390.png) · [拆解部件选中](images/idle17-selected.png) · [高画质](images/idle17-highRoad.png) · [中画质](images/idle17-mediumRoad.png) · [低画质](images/idle17-lowRoad.png)
