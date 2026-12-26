# Experience 2.0 验收登记

基线 RUNTIME_VERIFIED · VISUAL_VERIFIED · AUDIO_VERIFIED。[网页演示全程录屏，静音](v2/baseline/V17-live.webm) · [基线记录](v2/baseline/summary.json) · [逐镜记录](AURORA_V2_SDD.md) · [V17 原始登记](V17_ACCEPTANCE_CHECKLIST.md)。声音来自单独审听的同版成片。真人语音状态独立登记。

## 01 · 车门 · RUNTIME_VERIFIED / VISUAL_VERIFIED

左右单开、双开、半窗、20 轮双门开关、两次展开复原、18.88% 开度反向关闭、展示开关和驾驶舱内关门均执行。普通操作比对 76 个原车网格，固定件矩阵最大差值 0，复原顶点最大误差 0。原版导演编排下新门体从 0 播至 54 秒，采样 7,757 帧，其中 2,428 帧有门打开，41 个固定节点矩阵最大变化 0。 [逐项证据和复现方法](VEHICLE_COMPONENT_MAP.md)。

## 02 · 中文指令 · UNIT_VERIFIED / RUNTIME_VERIFIED / AUDIO_VERIFIED

[多轮、真实模型解码与文件输入证据](VOICE_INTERACTION.md)。文字旧版 233 例及新增 194 例通过，另 81 项断句与调整检查通过。真人麦克风为 BLOCKED，尚无现场发声样本。驾驶控制在本阶段只核对选项与工具，路面、实车动力和音画另分阶段登记。


## 03 · 驾驶位 · RUNTIME_VERIFIED / VISUAL_VERIFIED

Chrome 162，高画质 1920 × 1080，实拍对比 [原驾驶位](v2/driver/baseDriver-compact.png)、[新版精简](v2/driver/corsa3-compact.png)、[完整](v2/driver/corsa3-full.png)、[隐藏](v2/driver/corsa3-none.png)、[驾驶舱](v2/driver/corsa3-ignition.png)、[方向盘](v2/driver/corsa3-grip.png)、[左](v2/driver/corsa3-steer-a.png)、[右](v2/driver/corsa3-steer-d.png)、[入弯](v2/driver/corsa3-curve.png)、[侧镜](v2/driver/corsa3-mirror.png)。同一方向盘角驱动轮缘和两手。静止驾驶位短采样 288 帧，帧时中位数 11.9 ms、P95 12.7 ms。此数值不涵盖后续天气与隧道。当前瓶颈仍有整车全精度几何、粗粒度材质批次、预热成本和多次反射渲染。

## 04 · 动力与听感 · UNIT_VERIFIED / RUNTIME_VERIFIED / AUDIO_VERIFIED

[逐半秒曲线](v2/powertrain.json)。在项目目录用 Node 24 执行 `node tests/powertrain.mjs`，附加 `--write` 重建曲线。平直干地，从静止持续 77% 油门。湿地、舒适、运动、赛道首次自动升挡前读数依次 4353、5284、6647、7499 rpm。6 秒分别为 66.70、84.23、107.73、117.16 km/h。所有模式共用 57 m/s 的模拟限速。30、60、120、144 Hz 测试中每种模式的换挡序列一致，12 秒距离与各自 120 Hz 的差均小于 2.5 米。静止升挡、最高挡升挡、一挡降挡、36 m/s 四降三与换挡重入均被拒绝。

Chrome 实际按 W、松油、切运动和手动、Q 降挡、E 升挡，核对转速变化、升降挡事件、只有两次主动拨片，卷积节点 48 kHz，缺失素材 0。首轮监听总线峰值 0.475，RMS 0.0888，测试录音采集器报告一次帧间隙，未将该文件用于交付。回听发现松油后自动升挡时机不理想，改为同时检查实时踏板需求。复验数据另附。



## 05 · 变速箱、拨片与模式 · UNIT_VERIFIED / RUNTIME_VERIFIED / VISUAL_VERIFIED / AUDIO_VERIFIED

[完整升降挡记录](v2/shifts.json)，重跑 `node tests/gearbox.mjs --write`。120 Hz 下自动换挡从提出到复位约 0.300、0.183、0.125、0.350 秒（Comfort / Sport / Race / Wet），减速时首次降挡的起始转速为 2083、2853、3331、1762。全程 1→8→1 连续手动换挡共 14 个接触事件、7 次补油，2–8 挡逐挡检查降挡超转拒绝。四种模式减速均回到 1 挡静止，松油后没有额外升挡。

[实机对照表](v2/driver/dynamic.json) · [加速与转速原始数据](v2/driver/motor2-rows.json) · [逐次声音事件](v2/driver/motor2-events.json) · [试听湿地、舒适、运动、赛道各 6 秒](v2/driver/four-modes.wav)。Chrome 162 同一出发点、1 挡静止、干地、77% 油门，到 6.02 秒后的第一帧车速依次为 66.92、84.60、108.13、117.51 km/h。加速段 0.25 至 5.92 秒的立体声总线 RMS 依次为 −20.61、−20.56、−19.99、−19.39 dBFS。峰值 0.429。采集器报告一次跨度为 384 采样点的间隙（8 ms），这是听感参考，不能用于样本级对齐。排气独立倍率依次为 0.51、0.64、1.08、1.29，总线还含发动机、风、路噪和换挡。

- [驾驶设置](v2/driver/settings.jpg)。G 收起，驾驶时 M 切换变速箱，1–4 模式，Q/E 主动换挡，L 远近灯，R 雨刮，V 语音。动力选择和语音走同一工具校验。自动切换不拉动手指。主动拨片会切到手动。
- [降挡前](v2/driver/blade-down-rest.jpg) · [左手施力](v2/driver/blade-down.jpg) · [升挡前](v2/driver/blade-up-rest.jpg) · [右手施力](v2/driver/blade-up.jpg)。对全部拨片顶点检查，主动侧最大位移 14.03 与 14.17 mm，另一侧为零，复位后两侧均为零。状态从 4 降到 3 再升到 4。
- [Comfort](v2/driver/comfort.jpg) · [Sport](v2/driver/sport.jpg) · [Race](v2/driver/race.jpg) · [Wet](v2/driver/wet.jpg)。四主题共用物理仪表屏，模式、转速、挡位和变速箱状态来自同一状态。



## 06 · 道路 · UNIT_VERIFIED / RUNTIME_VERIFIED / VISUAL_VERIFIED

[几何净空](v2/clearance.json) · [实跑统计](v2/route/lap.json) · [逐帧](v2/route/run.csv) · [演示踏板模拟](v2/route.json)。新环线平面弧长 1737.89 m，采样坡度最大绝对值约 8.19%。测试按 0.25 m 采样路线，首尾位置重合。三个铺装横向采样点的最大误差小于 0.07 mm。按 1 m 搜索最近路段，近侧路树根中心至车道边界最小约 1.84 m，林带约 3.57 m。数据不代表逐叶碰撞精度。

首次实跑后发现旧林带仍使用原始坐标，部分树干落入改线后的弯道，树冠穿入隧道。重算高程、坡面根部位置和禁种带，并将远景卡片按与相机的实际距离淡出。[弯道错误](v2/route/route1-311.jpg) → [弯道复查](v2/route/route2-311.jpg)，[隧道错误](v2/route/route1-1304.jpg) → [复查](v2/route/route2-1304.jpg)。桥侧出现重复裸土，再以真实坡面填补林地并增加多尺度岩石材质。[裸坡](v2/route/route2-l712.jpg) → [林带](v2/route/route3-698.jpg)。

第三轮 Chrome 162，高画质 1080p，无传送，以正常动力闭环跑过 [秋林](v2/route/route3-265.jpg)、[上坡](v2/route/route3-389.jpg)、[入桥](v2/route/route3-533.jpg)、[湖景](v2/route/route3-648.jpg)、[入洞](v2/route/route3-1057.jpg)、[洞内](v2/route/route3-1308.jpg)、[出口](v2/route/route3-1490.jpg)、[泊位](v2/route/route3-1590.jpg) 后越过起点。69.926 s 内采得 8850 帧，约 126.56 FPS，帧时 P50 / P95 / P99 为 6.1 / 12.2 / 18.1 ms，含截图开销。隧道内 2168 帧，实际通行 15.69 s。此轮只测试晴天，不替代雨夜性能。命令 `node tests/surface.mjs` 与 `node tests/route.mjs` 可复核净空和动力计算。



## 07 · 昼夜与灯光 · RUNTIME_VERIFIED / VISUAL_VERIFIED

在 Chrome 162、1920 × 1080、High，从 539.67 米驶至 1648.64 米。经文本入口执行切换黄昏、夜晚、远光、近光、恢复白天，全部成功，采到 [4,681 帧](v2/lighting/transition.json)。时间参数相邻样本最大变化 0.01474，前灯、尾灯、隧道照明和反射镜随行程更新。含截图和等待的测量不充当性能基准。查看 [桥上](v2/lighting/cycle3-start.jpg)、[夜间公路](v2/lighting/cycle3-870.jpg)、[洞口](v2/lighting/cycle3-1048.jpg)、[灯下手套](v2/lighting/cycle3-1182.jpg)、[出洞](v2/lighting/cycle3-1511.jpg)、[返回白天](v2/lighting/cycle3-day.jpg)。同位置对比 [关闭](v2/lighting/cycle2-22.jpg)、[近光](v2/lighting/cycle2-23.jpg)、[远光](v2/lighting/cycle2-24.jpg)。

首轮修正了展厅补光照亮夜间车门的问题。二次修正让暖色天空直接过渡到蓝调，桥上固定位置对比 15 个时刻，包括 [0.50](v2/lighting/evening-50.jpg)、[0.70](v2/lighting/evening-70.jpg)、[1.00](v2/lighting/evening-100.jpg)。室外光按时间与多云程度变化，隧道遮蔽按车辆里程独立计算。路灯采用三盏移动范围内点光源、路面局部光斑与发光灯具。隧道 12 米灯距决定墙面光带及两盏舱内补光的相位，限制作阴影的光源数量。



## 08 · 天气、车窗水膜与雨刮 · UNIT_VERIFIED / RUNTIME_VERIFIED / VISUAL_VERIFIED

- 执行 `node tests/weather.mjs --write` 在 [实际 Silk 网格和 30、60、120 Hz 环境](v2/weather.json) 验证。刮条中心线采样 18,291 点，全部有玻璃承托。相对三角表面的垂直间隙范围 0.27–2.18 mm。双臂中心线最小采样间距 37.44 mm。五种模式按 20 秒运行再断电归位，关、间歇、低、高、自动分别完成 0、6、17、28、25 周期。测试条件为恒定 92% 降雨、27 m/s。
- 首次按原车 205 面读取失败。运行时替换成精修件后的前挡有 820 面，改为从 555 号顶点遍历相连面。初次拟合漏掉内后视镜底座凹口，已按真实孔边修订支点与刮片长度。用相同雨量、机位查看 [接入倒影前期](v2/rain/rain3-1008.jpg) 与 [修正粒子朝向、积水漫反射和雨刮支点后](v2/rain/rain4-1008.jpg)。[挡风近景](v2/rain/rain4-before.jpg) → [扫过](v2/rain/rain4-middle.jpg) → [返回前](v2/rain/rain4-after.jpg) 通过逐步推进水滴时钟拍摄。另有 [左窗半开](v2/rain/rain4-driverhalf.jpg)、[全开](v2/rain/rain4-driveropen.jpg)、[右窗半开](v2/rain/rain4-passengerhalf.jpg) 和 [全开](v2/rain/rain4-passengeropen.jpg)。
- [Chrome 162 连续试驾与指令结果](v2/rain/run.json)，High、1080p。先测晴天、40% 雨、增雨、入夜、减至 47%、大雨 85% 与全部五档。暂停 1.124 秒前后的水滴、气候、车程快照完全相同。再从 822 米以 23 m/s 起步，按目标速度控制模拟油门和刹车，持续采样 31.23 秒共 2,981 帧，含截图，平均 95.4 FPS，P50 / P95 / P99 为 12.0 / 18.2 / 24.2 ms。
- 完全遮雨的 1,678 帧里，前挡与侧窗新撞击累计一直为 13,916 与 4,640。残滴从 3,520 逐渐降到 0，剩余水膜从 .583 降至 .092。自动雨刮完成当前周期归位。出洞后至 1,648 米，累计数升到 20,793 与 6,997。沿途七次压过湿积水区。切停降雨，室外湿度 0.963，14.75 秒后仍有 0.575。
- [晴天](v2/rain/rain5-clear.jpg)、[白天有雨](v2/rain/rain5-rain.jpg)、[大雨](v2/rain/rain5-heavy.jpg)、[间歇](v2/rain/rain5-intermittent.jpg)、[低速](v2/rain/rain5-low.jpg)、[高速](v2/rain/rain5-high.jpg)、[自动](v2/rain/rain5-auto.jpg)、[进洞瞬间](v2/rain/rain5-1056.jpg)、[洞内](v2/rain/rain5-1265.jpg)、[出口](v2/rain/rain5-1498.jpg)、[再次受雨](v2/rain/rain5-1528.jpg)、[停雨后](v2/rain/rain5-drying.jpg)。标作 light 的文件为从 72% 减至 47% 的中雨。小雨另行验证。



## 09 · 雨夜隧道联动 · RUNTIME_VERIFIED / AUDIO_VERIFIED

[回听与增益对照](AUDIO_SYSTEM.md) · [夜间 21% 小雨](v2/road-audio/light.jpg)。完成三次独立约 30 秒的动力与声音联调，另有两次恒速分段对照。这些运行在导演编排前进行，单独计数。最后一次从 942 米以 21.49 m/s、SPORT 手动四挡起步，图形和声音实时工作。时间标尺 121.957–137.513 秒车身进入至离开山洞，历时 15.556 秒。实际触发四降三、三升四、四升五时为 4,644、7,805、7,122 rpm。三次提交瞬间拨片行程均为 1。首次降挡进入三挡后首帧 5906 rpm、补油量 .63。停车 1631.74 米、横向 −5.84 米、速度 0、约 938 rpm。车顶、玻璃和外部雨声在隧道深处的平均通道增益均低于 .001，动力反射发送均值 .618，出口后雨声恢复。48 kHz PCM 峰值 .580，RMS .104。通过听审，无可辨削波。现场收音与音箱未测。

## 10 · 完整版导演与接管 · RUNTIME_VERIFIED / VISUAL_VERIFIED / AUDIO_VERIFIED

首轮 150 秒 [采样](v2/director/first-take.json) 对应 12 章。15 个驾驶者句子传入助手，7 条座舱回答。未观测到章节等待、车外驾驶视角或机位碰撞回退。里程 1630.90 m，横向 −5.84 m，速度归零后交接。回听 48 kHz 的实际混音，声道峰值 .713，RMS .071。录像、音频和日志同时采集会拖慢实际帧率，首轮墙钟约 151.65 秒，此处不采为跑分。

- 镜头修订。首轮 [右手挡在轮圈后](v2/director/full1-8876.jpg)，实测转角 .433 rad。升挡移至转弯前，并依据转角修正近景垂直取景。[接近](v2/director/controls2-finger8614.jpg) → [按下](v2/director/controls2-finger8654.jpg) → [复位](v2/director/controls2-finger8689.jpg)。[拆解远景](v2/director/full1-4074.jpg) 停留过长，改为共用执行器、延长分解和归位行程、减少压暗及增加后舱近景。[全景](v2/director/controls2-mech3819.jpg) → [动力总成](v2/director/controls2-mech4053.jpg) → [归位](v2/director/controls2-mech4496.jpg)。
- [控制回归](v2/director/controls.json) 在开场、开门后和隧道前暂停，音频上下文进入 suspended，时间、位移、车门位置在取样期间不变。前后跳章、恢复、音量 84% → 42%、静音与解除、退出全屏与重进、重播、回展厅、拆解和雨夜途中退出、恢复黑色车漆均有实际运行记录。首次接管自由试驾测试在刹车未结束时按 T，按键被行驶上下文拒绝。改为检查速度、退出驾驶及断电完成后再试，通过。
- 在已停车界面未申请录音权限。点击「开始语音体验」后，Chromium 的文件输入设备回放一条中文录音，经 SenseVoice 识别「有点闷，左边车窗开一半」，实际位置 0.5 / 0，音轨 ended。[接管效果](v2/director/controls2-voice.jpg)。这是录音端到端测试，真人现场项仍为 BLOCKED。

## 11 · 独立 45 秒与 30 秒 · RUNTIME_VERIFIED / VISUAL_VERIFIED / AUDIO_VERIFIED

- [快览初剪](v2/director/quick1.json) 10 章、3 个语音回答、3 次手动拨片，停在 1629.14 米。最初 [入口过近](v2/director/close-cut.jpg)，起点移到 1002 米后 [有了完整的接近过程](v2/director/wider-cut.jpg)。修复了选择器中文字继承页眉隐藏样式的问题。最后一章将中央交接标题与底部字幕错开。
- [首轮 30 秒录制版](v2/director/raincut1.json) 没有配乐及对白。窗上有水，外侧雨幕受洞口遮挡，停驶后仍有雨声与怠速。完成四降三、三升四、四升五。30.07 秒实录采样段（首末帧间），混音峰值 .617，RMS .100。实测隐藏状态下移鼠标和暂停均看不到网页控件，光标计算样式 none。
- [Edge 159 接管记录](v2/director/edge.json) 覆盖快览暂停、反向跳转、雨夜暂停、重播、退出、普通交接及推荐按钮。原先暂停时跳转会停在黑幕，改为展示新章节入口。点推荐词后，Esc 优先关闭语音栏，等语音栏收起再退出驾驶。按 W 接管可自动升挡。[驾驶](v2/director/takewheel.jpg)。
- 首次驾驶舱慢帧针对实际展厅光源与手套变形材质增加预编译。对比 [第二轮](v2/director/quick2.json) 与 [第三轮](v2/director/quick3.json)，增加弯道与夜雨离屏预热后，本次没有重现首次降雨处的 327 ms 慢帧。采集负载不同，不以此断言所有设备均能消除卡顿。正式性能在独立报告。
- [完整版每章控制回归](v2/director/chapters.json) 包括 12 次暂停、回跳到第一幕、每一幕独立退出，以及恢复自定义蓝色、右窗 37% 与相机，退出后一个音频上下文、零临时音源。

## 12 · 发布验收

|对象|状态|验收依据|
|---|---|---|
|门窗、驾驶和动力|UNIT_VERIFIED · RUNTIME_VERIFIED|[20 轮开关](v2/release/strokes.json) 和 [Edge 39 个驾驶检查点](v2/release/drive.json)。第二次独立的 20 轮采到 3,096 帧，固定网格及复位世界矩阵最大偏差均为 0。|
|手动控制与语音接管|RUNTIME_VERIFIED|[播放器和接管修复](FUNCTIONAL_REPORT.md)。原先 Edge 首次开窗出现约 56 秒长任务。改后通过手动开窗和录音接管两条路径。|
|第一人称影片|VISUAL_VERIFIED · AUDIO_VERIFIED|[实机画廊](experience.html) 含前后对比、关键姿态和实跑数据。[听审和解码](VIDEO_REVIEW.md) 包含三轮开发录像、三条正式影片和声画偏差，原始记录见 [采样汇总](v2/films/captures.json)。|
|中文语音|UNIT_VERIFIED · RUNTIME_VERIFIED|[文字与录音](VOICE_INTERACTION.md) 分组，含 [真实浏览器中的 22 步文字会话](v2/release/conversation.json)。[备用模型预热及四组回归](v2/release/after-warmup.json) 和 [复测页分组计数](v2/release/voice-check.json) 通过。强噪声下有两条需点击确认，真人麦克风未完成。|
|三种时长|RUNTIME_VERIFIED|[5 轮雨夜](v2/release/live30.json) · [3 轮快览](v2/release/live45.json) · [3 轮完整版](v2/release/live150.json)。每种最后都复核交回控制后返回展厅、无待办动作、无临时声音。Edge 也按同样轮数完成 [雨夜](v2/release/edge30.json)、[快览](v2/release/edge45.json) 和 [完整版](v2/release/edge150.json)。另有 [同页交替播放](v2/release/playlist.json)。|
|性能|RUNTIME_VERIFIED|[性能报告](PERFORMANCE.md) 记录各轮 FPS 和帧时分布，保留实际长帧。[浏览器与空白页对照](v2/release/frame-diagnostic.json) 查到部分停顿与 GPU 信息采集重合。未达到稳定每帧 30 或 60 FPS 的保证。|
|真人话筒、车型原厂声学与对外权利|BLOCKED|[原因与现场复测](KNOWN_ISSUES.md)。未将生成输入标为 LIVE_VOICE_VERIFIED。|

[交付文件清单](CHANGES.md) · [构建核验](v2/release/build.json) · [测试命令和依赖](../tests/README.md) · [素材来源](ASSET_MANIFEST.md)

### 公开演示前的准备

- **IMPLEMENTED**　交付网页、分镜、录音交互入口、车辆和场景功能均在项目内。上表按实测范围进一步给出执行、画面或声音状态。
- **BLOCKED**　没有真人使用现场麦克风，不能确认口音、收音距离、连续快句和扬声器回声。请用 [复测页](../Start-Voice-Check.cmd) 留存独立数据。演示者开口时，先确认已经在聆听。用文字交互可绕过会议室权限问题。
- **NOT_IMPLEMENTED**　没有开放式道路或真实车辆控制接口。虚拟车的动力参数和声浪用于交互演示。另见[现场建议及限制](KNOWN_ISSUES.md)。
