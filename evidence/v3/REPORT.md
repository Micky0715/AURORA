# AURORA Studio · 2026-12-18 验收

测试环境为本机 Windows、桌面 Chrome 和 Edge 无头模式、生产构建。所有语音输入均来自 Huihui 中文合成音频与浏览器测试麦克风。没有使用真人语音或测量房间扬声器回声。

| 检查 | 结果与证据 |
|---|---|
| 漏字复现与回归 | 同一条“帮我”停顿约 1 秒再说“打开车窗”，旧版只收到“帮我”，新版开窗到 100%。见 before.json 和 pauseopen-studio.json。 |
| 按住说话 | Paraformer 松开提交并完成开窗，浏览器读到回放时长 2.76 秒。见 shortopen7-held.json。 |
| 诊断与保护 | probe.json 包含 Silero 自动断句、两份转写和分引擎耗时。双引擎对“不要打开车窗”未执行，见 no7-dual.json。 |
| 文本回归 | node evidence/check.mjs 复核 144 条旧转写、同音、否定、百分比与选配。voice-3.json 为新版解析器重放，并未重新录制 144 条音频。Vosk 仍有一次目标侧别错误。 |
| 暗场展厅 | 同机位 before.jpg 和 whole.jpg，另有 paint0 至 paint5。查看轮廓光、地台反射、驾驶席和拆解图。 |
| 操作与复原 | controls.json 记录七项开合和灯光，orbit.jpg 为旋转缩放结果。滑杆 0、50、100、0 往返，切换双叉轮毂及赛车束带后再次拆解复位，选配保留。 |
| 第一人称 | drive.json 和 edge-drive.json 记录加速、两方向转向、升挡、制动至停、暂停、回到起点与退出。速度字段单位为 m/s。 |
| 行驶中语音 | Chrome 持续加速时按 V 开窗，Edge 持续加速时按 V 关窗，均验证车窗状态。试驾中另测车灯，见 controls.json。 |
| 引擎声 | Web Audio 输出分析器测到怠速与加速非零波形，暂停、音量归零及退出后读数为零。未做扬声器听感或实车音色比对。 |

## GitHub 参考与实现

- [Silero VAD](https://github.com/snakers4/silero-vad/blob/master/src/silero_vad/utils_vad.py) 与 [vad-web](https://github.com/ricky0123/vad/blob/master/packages/web/src/frame-processor.ts) 用于比对人声阈值、音频帧与断句等待。随包提供 Silero v5 及 ONNX Runtime Web，加载失败时使用音量判断。
- [Three.js 车漆](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_materials_car.html) 与 [RoomEnvironment](https://github.com/mrdoob/three.js/blob/dev/examples/jsm/environments/RoomEnvironment.js) 用于比对清漆和面光源反射。展厅自建软箱环境、低亮度墙面和模糊地台反射。
- [Three.js 曲线](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_geometry_extrude_splines.html) 与 [音频示例](https://github.com/mrdoob/three.js/blob/dev/examples/webaudio_sandbox.html) 用于参考闭合曲线和振荡器。试驾道路、驾驶状态与合成音频由项目实现。
