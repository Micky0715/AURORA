# 复测指南

面向维护者。仅演示网页时直接使用上一级启动器，不需要安装这些开发依赖。先完整解压。在 Studio 目录执行命令。Windows 桌面 Python 指开发环境中的解释器，随包嵌入版只用于启动。

## 状态与语义

使用 Node.js 24。用例将场景端口隔离，使用真实车辆执行器、意图判断和上下文逻辑。重建报告会覆盖 docs 下同名 JSON，建议在副本中运行。

```powershell
node tests/actuators.mjs
node tests/adjustments.mjs
node tests/mandarin.mjs
node tests/export-spec.mjs
```

## 本地录音转写

使用桌面 Python 3.12 x64、本地权重及 FFmpeg。脚本读取的是已经随包的示范语音。不会打开麦克风或上传语音。

```powershell
python tests/replay.py
node tests/mandarin.mjs --recordings
node tests/mandarin.mjs --checked
```

FFmpeg 未加入 PATH 时可在脚本后追加其可执行文件路径。独立模型回归含有真实失败样本，会以非零状态退出。检查记录后再执行带观察意图复核的批次。勿把复核批次与独立批次的分母合并。

## 真实浏览器测试

使用系统内已安装的桌面版 Chrome 或 Edge 与 Playwright Python。仅在开发机需要执行 `python -m pip install playwright`。每次都会启动绑定到本机的临时服务和新的无头浏览器，完成后自动关闭。终端会列出输出文件夹，使用 `--output 目录` 可指定父目录。运行时请勿关闭浏览器进程。性能测试单独进行。

无需 npm 的发行包检查可以这样运行。

```powershell
python tests/browser.py playback --quick
python tests/browser.py playback
python tests/browser.py handoff
python tests/browser.py handoff --missing
python tests/browser.py engines
python tests/browser.py conversation
python tests/browser.py benchmark --edge
```

- `playback` 运行三轮并在最后一轮交接。读取实际帧间隔和片尾状态，不包含音频总线采集器。
- `handoff` 逐章跳转到片尾，测试推荐语句、重播、退出、进入语音。`--missing` 只在这次页面测试故意给对白返回不可解码的数据，确认字幕降级。
- `conversation` 用文字走真实输入框，检查澄清、多轮、左右方向、转述与否定。在试驾中先请求开门，再按顺序停车开门。
- `engines` 将自带的生成语音经 Chromium 文件设备喂给输入链。录音来自半开车窗示范。比较单引擎、双引擎、浏览器 Vosk 和按住说话。采集轨应在完成时结束。实际设备验证仍然要由真人进行。
- `benchmark` 在同一会话冷启与重载，环绕、起步和追车各测一个时间窗。`--cycles` 增加四轮跳章与退出。`--quality medium`、`--quality low` 切换档位。Windows 使用 GPU 进程的性能计数器。取不到时保留空值。

审计测试会在临时副本构建应用，只在副本插入渲染统计和状态读取。先执行 `npm ci` 安装锁定的开发依赖。

```powershell
python tests/browser.py showroom
python tests/browser.py drive --edge
python tests/browser.py controls
python tests/browser.py controls --quick
python tests/browser.py voice
python tests/browser.py voice --denied
python tests/browser.py benchmark --audit --cycles
```

测试的画布尺寸为 1920 × 1080。展厅点击测试会使用实际画布坐标，与默认机位和 CSS 布局有关。更改构图后请同步复核点击位置。`--denied` 使用不带自动允许参数的全新无头测试环境。录音回放路径不会使用真人输入设备。单独使用 `--edge` 选 Edge。保留测试报告时避免带上本机私有路径、临时网址和个人录音。

## 真人会话

详细步骤见 [语音验收](../docs/VOICE_REPORT.md)。需要用户明确点击麦克风并授权，才进入真人拾音流程。隐私提示被拒绝时仍可以用斜杠输入文字或手动控车。

## 车窗语音复测

[复测页](../public/voice-check.html) 由 [独立启动器](../Start-Voice-Check.cmd) 打开。页面自己不发起麦克风授权。用下列命令重放已有的生成录音，检查页面是否能正确区分键入文字、文件音频、取消或拒绝授权。自动测试在独立临时 Chromium 配置中使用文件设备，不使用电脑麦克风。

```powershell
python tests/voice_check.py
python tests/voice_check.py --edge --fast ffmpeg
python tests/voice_check.py --denied
python tests/road_speech.py --ffmpeg ffmpeg
python tests/voice_check.py --cabin ffmpeg --tempo 1.4
python tests/voice_check.py --cabin ffmpeg --tempo 1.65
```

[复测页回归](voice_check.py) 标准路径会故意把第二次的期望值设为全开，实际仍播放半开车窗录音，用于验证不匹配提示。加速路径依赖 FFmpeg。[车内噪声试验](road_speech.py) 直接用本地两套识别器、Node.js 24 与 FFmpeg，比对不同语速与背景声的组合。结果保存在系统临时目录 AuroraResults 的独立子目录，或用 `--output` 指定父目录。失败样本也会写入结果。该试验只使用已有生成音频，未采集真人或实际车内噪声。

[短句策略检查](adjustments.mjs) 包含否定、不完整数量、变更侧别、撤销和过期。时间与文字输入为单元测试条件，无音频解码。带 `--cabin` 的记录在 50% 开度起步，播放真实模型需要识别的生成录音。若弹出确认提示，会另点确认并再次读数。脚本允许 50% 原地保持或 70% 正确完成两种可接受的保护状态，具体是否独立成功看 JSON 中的 `matched`。运行通过本身不能当作语音准确率。
