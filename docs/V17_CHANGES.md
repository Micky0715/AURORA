# V16 → V17 实际文件变更

与开工时保留的 V16 源码和素材快照按相对路径与 SHA-256 比较。可比范围修改 19 项、新增 92 项、移除 0 项。未纳入基准快照的旧模型权重、旧推理库不宣称重新制作。另登记本次加入的便携 Python、验收材料和本次完整构建。见 [逐文件、字节数与摘要](V17_changes.json)。文件清单与本页互相引用，为避免循环哈希这两项只在此处登记。

[离线阅读 21 份项目材料](../开始使用.html) 可按章节查看本页和各项验收记录。

## 改动入口

|模块|本轮工作|
|---|---|
|车辆|将前端按钮、拾取、文字、语音和导演动作接入统一执行器。对象锁、中断、顺序、实际结果和错误反馈见 [状态说明](VEHICLE.md)。|
|展示|引入命名镜头、剪辑表、片中字幕、声音解锁、预设语音、暂停恢复和交接。改为两条独立时间轴。|
|渲染|细分车身反射和玻璃、调整展厅明暗、改进动力舱与拆解高亮、重新计算驾驶视点、仪表和手套、路边细节和远景档位。|
|声音|制作实录循环及短声，两个版本的音乐与二十条本地对白。文件来源和处理方式见 [清单](ASSET_MANIFEST.md)。|
|语音|增加上下文、状态感知、比例、子任务和确认。在不支持的部件、模糊指令和环境错误上停止动作。保留本地双引擎、浏览器识别和键入路径。|
|启动和质量保证|支持解压后直接运行，保留服务启动脚本和回归测试。[复测指南](../tests/README.md) 写明可直接运行的发布版检查和需要开发依赖的诊断测试。|

## 应用及制作文件

|变动|相对路径|大小（字节）|
|---|---|---:|
|修改|[README.md](../README.md)|8,724|
|修改|[Start-AURORA.cmd](../Start-AURORA.cmd)|573|
|新增|[Start-Voice-Check.cmd](../Start-Voice-Check.cmd)|76|
|新增|[assistant.ts](../assistant.ts)|7,272|
|新增|[audio/session.py](../audio/session.py)|5,467|
|新增|[blender/Club.blend](../blender/Club.blend)|1,828,775|
|新增|[blender/club.py](../blender/club.py)|7,380|
|新增|[cinema.ts](../cinema.ts)|8,034|
|新增|[dialogue.ts](../dialogue.ts)|1,270|
|修改|[drive.ts](../drive.ts)|56,557|
|新增|[driver.ts](../driver.ts)|6,741|
|修改|[explode.ts](../explode.ts)|8,577|
|修改|[gauntlet.ts](../gauntlet.ts)|4,064|
|新增|[glass.ts](../glass.ts)|3,041|
|修改|[index.html](../index.html)|15,890|
|新增|[inspection.ts](../inspection.ts)|3,673|
|新增|[instruments.ts](../instruments.ts)|3,502|
|新增|[language.ts](../language.ts)|25,598|
|修改|[lens.ts](../lens.ts)|8,563|
|修改|[photography.ts](../photography.ts)|24,574|
|修改|[public/asr/accelerated.js](../public/asr/accelerated.js)|8,051|
|新增|[public/asr/check-reading.js](../public/asr/check-reading.js)|3,619|
|修改|[public/asr/local.js](../public/asr/local.js)|4,511|
|修改|[public/assets/CREDITS.txt](../public/assets/CREDITS.txt)|5,169|
|新增|[public/assets/Club.glb](../public/assets/Club.glb)|1,947,856|
|新增|[public/film.css](../public/film.css)|9,562|
|新增|[public/speech.css](../public/speech.css)|4,546|
|修改|[public/studio.css](../public/studio.css)|29,287|
|新增|[public/voice-check.html](../public/voice-check.html)|12,337|
|修改|[public/voice-control.js](../public/voice-control.js)|11,148|
|新增|[quality.ts](../quality.ts)|2,102|
|修改|[recognition.py](../recognition.py)|2,630|
|新增|[roadprobe.ts](../roadprobe.ts)|2,178|
|修改|[scene.ts](../scene.ts)|52,958|
|新增|[score.ts](../score.ts)|8,163|
|修改|[serve.py](../serve.py)|5,739|
|新增|[sound.ts](../sound.ts)|17,301|
|修改|[stage.ts](../stage.ts)|4,913|
|新增|[tests/README.md](../tests/README.md)|5,729|
|新增|[tests/actuators.mjs](../tests/actuators.mjs)|2,659|
|新增|[tests/adjustments.mjs](../tests/adjustments.mjs)|3,983|
|新增|[tests/browser.py](../tests/browser.py)|7,497|
|新增|[tests/browser/benchmark.py](../tests/browser/benchmark.py)|5,444|
|新增|[tests/browser/controls.py](../tests/browser/controls.py)|3,258|
|新增|[tests/browser/conversation.py](../tests/browser/conversation.py)|2,853|
|新增|[tests/browser/drive.py](../tests/browser/drive.py)|5,472|
|新增|[tests/browser/engines.py](../tests/browser/engines.py)|2,737|
|新增|[tests/browser/gpumem.py](../tests/browser/gpumem.py)|1,349|
|新增|[tests/browser/handoff.py](../tests/browser/handoff.py)|3,428|
|新增|[tests/browser/playback.py](../tests/browser/playback.py)|3,296|
|新增|[tests/browser/showroom.py](../tests/browser/showroom.py)|6,083|
|新增|[tests/browser/voice.py](../tests/browser/voice.py)|1,988|
|新增|[tests/export-spec.mjs](../tests/export-spec.mjs)|7,324|
|新增|[tests/mandarin.mjs](../tests/mandarin.mjs)|23,145|
|新增|[tests/replay.py](../tests/replay.py)|2,039|
|新增|[tests/road_speech.py](../tests/road_speech.py)|6,616|
|新增|[tests/voice_check.py](../tests/voice_check.py)|10,516|
|修改|[tour.ts](../tour.ts)|20,312|
|新增|[trim.ts](../trim.ts)|6,852|
|新增|[vehicle.ts](../vehicle.ts)|17,335|
|修改|[woodland.ts](../woodland.ts)|4,138|
|新增|[开始使用.html](../开始使用.html)|271,891|

## 音效、配乐与对白

所有文件均位于 [public/assets/acoustics](../public/assets/acoustics/)。每个文件的来源明细见 [素材台账](ASSET_MANIFEST.md)。原始制作母带、外部服务临时链接和用户私人录音未放进交付包。

|变动|文件|大小（字节）|
|---|---|---:|
|新增|[public/assets/acoustics/Score45.mp3](../public/assets/acoustics/Score45.mp3)|1,081,196|
|新增|[public/assets/acoustics/Score90.mp3](../public/assets/acoustics/Score90.mp3)|2,161,196|
|新增|[public/assets/acoustics/buckle.wav](../public/assets/acoustics/buckle.wav)|99,884|
|新增|[public/assets/acoustics/cutout.wav](../public/assets/acoustics/cutout.wav)|50,604|
|新增|[public/assets/acoustics/exhaust.wav](../public/assets/acoustics/exhaust.wav)|82,968|
|新增|[public/assets/acoustics/flare.wav](../public/assets/acoustics/flare.wav)|159,404|
|新增|[public/assets/acoustics/forest.wav](../public/assets/acoustics/forest.wav)|2,092,844|
|新增|[public/assets/acoustics/highRelease.wav](../public/assets/acoustics/highRelease.wav)|136,830|
|新增|[public/assets/acoustics/insideClose.wav](../public/assets/acoustics/insideClose.wav)|39,084|
|新增|[public/assets/acoustics/lake.wav](../public/assets/acoustics/lake.wav)|1,689,644|
|新增|[public/assets/acoustics/latch.wav](../public/assets/acoustics/latch.wav)|22,444|
|新增|[public/assets/acoustics/lift.wav](../public/assets/acoustics/lift.wav)|42,924|
|新增|[public/assets/acoustics/liftEnd.wav](../public/assets/acoustics/liftEnd.wav)|19,116|
|新增|[public/assets/acoustics/liftRun.wav](../public/assets/acoustics/liftRun.wav)|95,788|
|新增|[public/assets/acoustics/liftStart.wav](../public/assets/acoustics/liftStart.wav)|12,332|
|新增|[public/assets/acoustics/lowRelease.wav](../public/assets/acoustics/lowRelease.wav)|70,490|
|新增|[public/assets/acoustics/paddle.wav](../public/assets/acoustics/paddle.wav)|24,364|
|新增|[public/assets/acoustics/room.wav](../public/assets/acoustics/room.wav)|518,444|
|新增|[public/assets/acoustics/shiftDown.wav](../public/assets/acoustics/shiftDown.wav)|21,164|
|新增|[public/assets/acoustics/shiftUp.wav](../public/assets/acoustics/shiftUp.wav)|19,244|
|新增|[public/assets/acoustics/sources.json](../public/assets/acoustics/sources.json)|6,031|
|新增|[public/assets/acoustics/starter.wav](../public/assets/acoustics/starter.wav)|99,884|
|新增|[public/assets/acoustics/thunk.wav](../public/assets/acoustics/thunk.wav)|30,124|
|新增|[public/assets/acoustics/tick.wav](../public/assets/acoustics/tick.wav)|19,244|
|新增|[public/assets/acoustics/tires.wav](../public/assets/acoustics/tires.wav)|851,244|
|新增|[public/assets/acoustics/tock.wav](../public/assets/acoustics/tock.wav)|18,604|
|新增|[public/assets/acoustics/unlock.wav](../public/assets/acoustics/unlock.wav)|10,284|
|新增|[public/assets/acoustics/unseal.wav](../public/assets/acoustics/unseal.wav)|37,804|
|新增|[public/assets/acoustics/voice/black.wav](../public/assets/acoustics/voice/black.wav)|85,580|
|新增|[public/assets/acoustics/voice/depart.wav](../public/assets/acoustics/voice/depart.wav)|54,738|
|新增|[public/assets/acoustics/voice/doors.wav](../public/assets/acoustics/voice/doors.wav)|84,422|
|新增|[public/assets/acoustics/voice/drive.wav](../public/assets/acoustics/voice/drive.wav)|121,024|
|新增|[public/assets/acoustics/voice/engineering.wav](../public/assets/acoustics/voice/engineering.wav)|84,380|
|新增|[public/assets/acoustics/voice/enter.wav](../public/assets/acoustics/voice/enter.wav)|129,684|
|新增|[public/assets/acoustics/voice/half.wav](../public/assets/acoustics/voice/half.wav)|133,328|
|新增|[public/assets/acoustics/voice/home.wav](../public/assets/acoustics/voice/home.wav)|77,616|
|新增|[public/assets/acoustics/voice/light.wav](../public/assets/acoustics/voice/light.wav)|71,522|
|新增|[public/assets/acoustics/voice/match.wav](../public/assets/acoustics/voice/match.wav)|62,210|
|新增|[public/assets/acoustics/voice/more.wav](../public/assets/acoustics/voice/more.wav)|65,322|
|新增|[public/assets/acoustics/voice/ok.wav](../public/assets/acoustics/voice/ok.wav)|42,204|
|新增|[public/assets/acoustics/voice/opened.wav](../public/assets/acoustics/voice/opened.wav)|63,640|
|新增|[public/assets/acoustics/voice/painted.wav](../public/assets/acoustics/voice/painted.wav)|95,030|
|新增|[public/assets/acoustics/voice/panes.wav](../public/assets/acoustics/voice/panes.wav)|91,712|
|新增|[public/assets/acoustics/voice/quick.wav](../public/assets/acoustics/voice/quick.wav)|94,256|
|新增|[public/assets/acoustics/voice/rev.wav](../public/assets/acoustics/voice/rev.wav)|90,240|
|新增|[public/assets/acoustics/voice/start.wav](../public/assets/acoustics/voice/start.wav)|66,094|
|新增|[public/assets/acoustics/voice/stop.wav](../public/assets/acoustics/voice/stop.wav)|74,308|
|新增|[public/assets/acoustics/voice/welcome.wav](../public/assets/acoustics/voice/welcome.wav)|95,016|
|新增|[public/assets/acoustics/wind.wav](../public/assets/acoustics/wind.wav)|785,964|

## 运行时、文档与产物

- 新增 [Windows x64 运行时](../runtime/cpython-amd64/AURORA-NOTICE.txt) 共 36 项，包含 [Python 许可证](../runtime/cpython-amd64/LICENSE.txt)。原来的 sherpa-onnx 及两套量化权重继续使用。
- [文档与验收材料](../README.md) 共 244 项，另有本页及 changes.json。包含旧版基准、对照图、逐例数据和实际浏览器日志。
- dist 共 310 项。当前应用入口为 [assets/index-DzXhI-vw.js](../dist/assets/index-DzXhI-vw.js)。构建后逐个对照 public 原件校验。发行包不携带 node_modules、开发临时工作目录或性能探针入口。
- 同级另交付 AURORA-Studio-V17-90s.mp4 和 AURORA-Studio-V17-45s.mp4。体积与 SHA-256 见 [90 秒成片参数](evidence/final90-output.json) 及 [45 秒成片参数](evidence/final45-output.json)。二者独立于网页运行。
