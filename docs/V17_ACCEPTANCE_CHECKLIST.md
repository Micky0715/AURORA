# V17 验收登记

交付入口为 [启动与体验](../README.md)。现场核查建议先看 [45 秒脚本](SCRIPT_45.md)，再按 [连续对话](VOICE_ARCHITECTURE.md) 和 [试驾说明](../README.md) 操作。完整片另见 [90 秒脚本](SCRIPT_90.md)。本表按功能列出已经具备的证据，不将实现、编译或页面加载当作体验验收。

|状态|本项目含义|
|---|---|
|IMPLEMENTED|已实现，有源码或本地素材|
|UNIT_VERIFIED|执行隔离测试，断言满足期望|
|RUNTIME_VERIFIED|在实际浏览器或本机运行时完成对应操作和结果检查|
|VISUAL_VERIFIED|已查看实际渲染图、对照图或成片抽帧，未进行独立观众评分|
|AUDIO_VERIFIED|实际采集和回听音频，并检查相应信号数据。未做会议室音响或多人听评|
|LIVE_VOICE_VERIFIED|真人在实际输入设备上说话并成功控制车模。本轮未获得此状态|
|BLOCKED|需要外部输入、权利证明或另一套设备|
|NOT_IMPLEMENTED|此版本没有相应功能|

## 各阶段

|阶段与功能|验收状态|验收范围与证据|
|---|---|---|
|0 · 旧项目、依赖与基准|RUNTIME_VERIFIED · VISUAL_VERIFIED|[13 项原功能盘点](FEATURE_INVENTORY.md)、[模型结构](baseline/models.json)、[原始画面与性能](VISUAL_BASELINE.md)。保留用户场景，未新增常驻热点。|
|1 · 统一车况、工具与执行|IMPLEMENTED · UNIT_VERIFIED · RUNTIME_VERIFIED|[状态管理](VEHICLE.md)、[22 个工具](TOOL_REGISTRY.md)、[执行器测试](evidence/tests-state.log)。检查并行、顺序、反转、重复、取消、非法参数和拆解端点。|
|2 · 发动机及分层声场|IMPLEMENTED · RUNTIME_VERIFIED · AUDIO_VERIFIED|[声音系统](AUDIO_SYSTEM.md) 与 [实测](evidence/p2.log)。启动、空挡、升转、行驶、升挡、收油、熄火、门窗、环境、对白、音乐、内外滤波。特定车型原声认证见下表。|
|3 · 手套、机位、仪表和日照|IMPLEMENTED · RUNTIME_VERIFIED · VISUAL_VERIFIED|[眼点试验](evidence/eyes.json) 与 [画廊](compare.html)。实际查看精简、完整和隐藏模式、双侧转向与阳光/树荫。|
|4 · 门窗、舱盖、玻璃、灯光|IMPLEMENTED · UNIT_VERIFIED · RUNTIME_VERIFIED · VISUAL_VERIFIED · AUDIO_VERIFIED|[45 项展厅](evidence/studio17-cases.json) 与 [玻璃和灯](evidence/p4b.log)。检查窗沿和左右开度、父子联动、舱盖、实际光源、机械声。|
|5 · 意图、参数、复合与约束|IMPLEMENTED · UNIT_VERIFIED · RUNTIME_VERIFIED|[语音专项](VOICE_REPORT.md) 与 [22 步页面文字交互](evidence/talk17.json)。分开统计状态约束拦截与执行成功。|
|6 · 麦克风输入链及预设|IMPLEMENTED · RUNTIME_VERIFIED · VISUAL_VERIFIED · AUDIO_VERIFIED|[本地文件音源](evidence/allvoices.json)、[权限拒绝](evidence/micblocked-states.json)、[字幕降级](evidence/noaudio17.json)。五条采集路径和语音 UI 已核查。[数量残句](evidence/adjustments.log) 与 [车窗复测页](evidence/check-chrome-nominal.json) 另测。真人验证单列。|
|7 · 镜头、驶入公路和镜面|IMPLEMENTED · RUNTIME_VERIFIED · VISUAL_VERIFIED|[相机代码](../cinema.ts)、[机位检查](evidence/cams17b.log)、[后向倒影](evidence/mirrorNew-cases.json)。含命名机位、驾驶员视角、车外、工程视角与动态后视镜。|
|8 · 90 秒展示|IMPLEMENTED · RUNTIME_VERIFIED · VISUAL_VERIFIED · AUDIO_VERIFIED|[九章](evidence/controlb-controls.json)、[连续三轮](evidence/roll90.log)、[成片](evidence/final90-output.json)。|
|9 · 45 秒剪辑、控制与交接|IMPLEMENTED · RUNTIME_VERIFIED · VISUAL_VERIFIED · AUDIO_VERIFIED|[八章](evidence/controlq-controls.json)、[连续三轮](evidence/roll45.log)、[七项接管](evidence/handoff17.json)、[成片](evidence/final45-output.json)。持续时间存在异常轮次，详见性能报告。|
|10 · 全屏、待机、选配、工程、质量档|IMPLEMENTED · RUNTIME_VERIFIED · VISUAL_VERIFIED|[窗口尺寸与待机](evidence/idle17.log)、[功能报告](FUNCTIONAL_REPORT.md)、[性能报告](PERFORMANCE.md)。观察了不同屏幕比例和一套物理设备上的多档结果。|
|11 · 回归、对照、试听与交付|RUNTIME_VERIFIED · VISUAL_VERIFIED · AUDIO_VERIFIED|[Chrome 驾驶](evidence/riding17-cases.json)、[Edge 驾驶](evidence/ridingEdge-cases.json)、[同机位对照及图集](VISUAL_COMPARISON.md)、[浏览器图集检查](evidence/gallery17.json)、[本地启动](../README.md)。ZIP 外另附发布校验，避免将压缩包自身摘要写回压缩包。|

## 尚不能通过的项目

|项目|状态|原因|
|---|---|---|
|真人自然语速、快语速、噪声、口音|BLOCKED · 未达 LIVE_VOICE_VERIFIED|没有真人口述数据。不能用生成录音或文本回归代替。|
|特定 SF90 XX 车型完整分挡实录|BLOCKED|缺少经认证且授权的完整录音。实际声场为真实多来源采样混合。|
|任何电脑都保持 60 / 30 FPS|BLOCKED|实测有长帧，放电阶段部分试驾样本平均低于 30 FPS。未覆盖其他物理机器。|
|面向公众的在线地址与外部分发|BLOCKED|车辆权利链和识别模型权重用途需复核。本地回环版本可运行。|
|不存在的独立后备箱、后窗、电动折镜、完整人体 IK|NOT_IMPLEMENTED|提供前备箱与后动力舱盖。镜面有后景，手套和手腕随方向盘转动。|
|外部大模型服务与额外地图|NOT_IMPLEMENTED|本地规则、离线识别和一条湖滨公路覆盖本轮场景。|
|完整历史编程桌面录像|NOT_IMPLEMENTED|交付两条产品展示影片与可追溯的开发阶段证据。|

[实际文件清单](CHANGES.md) · [模型与声音许可](ASSET_MANIFEST.md) · [问题及使用建议](KNOWN_ISSUES.md)
