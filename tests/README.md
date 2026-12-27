# AURORA 3.0 复测与录制

仅维护者需要下列工具。用户直接运行上一级的 Start-AURORA.cmd。命令在含 package.json 的项目根目录运行，测试用桌面版 Python 3.12 x64，不使用启动器内的精简解释器。推荐 Node.js 24。重新写入报告时先保存需要留档的旧数据。

## 车辆、道路、天气、语义

```powershell
npm ci
npm run build
node tests/actuators.mjs
node tests/hinges.mjs
node tests/roots.mjs
node tests/surface.mjs
node tests/grip.mjs
node tests/shift3.mjs
node tests/powertrain.mjs
node tests/gearbox.mjs
node tests/modes3.mjs
node tests/weather.mjs
node tests/route.mjs
node tests/adjustments.mjs
node tests/mandarin.mjs
node tests/dialogue-v2.mjs
node tests/language3.mjs
node tests/voice-summary.mjs
node tests/export-spec.mjs
```

- 机构与植被脚本读取实际 GLB 和渲染实例。手指用 113 个方向盘角度、65 个拉动进度和左右两只手测量。它量化食指距拨片表面的间隙，无法单独排除整手在所有姿态下的交叠。重建手套后可用 `node tests/grip.mjs --fit` 重写 finger-offsets.ts，再重测。
- hinges、roots、grip、shift3、modes3、weather、route、language3 使用 `--write` 更新 docs/v3。export-spec 核对 30 个动作、两条时间轴、镜头和依赖，生成 docs/SCRIPT_115.md、SCRIPT_38.md、TIMELINE.json 与 TOOL_REGISTRY。中文和连续上下文测试分别更新 docs/v3 的 voice-cases.json 和 text-execution.json。
- 用 `npm run dev`，在 Vite 地址后加 `?vegetation=1`。试驾时观察默认树木，也可填写 Tree ID 回车或选择跟踪最近。用相同 ID 对比根点、地面、区块、距离和过渡比例。开启自动展示时面板隐藏。正式构建不含此调试入口。

## 本地语音

```powershell
python -X utf8 tests/utterance3.py --ffmpeg ffmpeg --write
```

将 ffmpeg 换成实际可执行文件。14 句驾驶员录音分别使用原速、1.35 倍、1.35 倍加 8 dB 信噪比、1.5 倍加 4 dB 信噪比。路噪来自本项目音频总线，原始四秒保留为 docs/v3/road-mask.wav。每句交给两个真实的本地模型，再用实际转写跑动作校验。文本命中、目标动作、拒识和错误动作分别保留。麦克风、普通话口音、声学反馈和真实快读需另用 Start-Voice-Check.cmd 检查。

## 浏览器

```powershell
python -m pip install playwright
$checks = Join-Path $env:TEMP ("Aurora3-" + [guid]::NewGuid().ToString("N"))
python -X utf8 tests/browser.py showroom --edge --output $checks
python -X utf8 tests/browser.py mechanisms --edge --output $checks
python -X utf8 tests/browser.py drive --edge --output $checks
python -X utf8 tests/browser.py vegetation --edge --output $checks
python -X utf8 tests/browser.py road_controls --edge --output $checks
python -X utf8 tests/browser.py controls --edge --output $checks
python -X utf8 tests/browser.py controls --edge --quick --output $checks
python -X utf8 tests/browser.py run_controls --edge --output $checks
python -X utf8 tests/browser.py handoff --edge --missing --output $checks
python -X utf8 tests/browser.py playback --edge --audit --output $checks
python -X utf8 tests/browser.py playback --edge --quick --clean --output $checks
python -X utf8 tests/browser.py playlist --edge --output $checks
python -X utf8 tests/browser.py lifecycle --edge --output $checks
python -X utf8 tests/browser.py voice --edge --output $checks
python -X utf8 tests/browser.py voice --edge --denied --output $checks
python -X utf8 tests/browser.py engines --edge --output $checks
python -X utf8 tests/browser.py conversation --edge --output $checks
python -X utf8 tests/browser.py benchmark --edge --audit --rain --tiers --output $checks
python -X utf8 tests/blank_control3.py $checks
python -X utf8 tools/v3/browser_report.py $checks docs/v3/browser.json
```

使用已安装的 Chrome 或加 --edge 选择 Edge。各套件独立运行，完成后关闭测试浏览器与服务。每轮构建用 --output 指定单独的结果父目录。browser_report.py 仅合并已产生 passed.json 的 16 组功能测试。没有通过标记的组必须检查后重新运行。性能和生命周期另存，不合并计数。blank_control3 在无项目代码的本地空页面对照自动化工具首次点击前后的事件监听器数量。这样可以区分工具开销和多轮播放时发生的变化。需查看场景内部状态的测试在临时文件夹构建带观测代码的版本。性能测试请单独运行，记录硬件、分辨率、浏览器、电源和后台负载。GPU 时间仅在计时扩展可用时报告，进程显存不等同于纹理占用。

- playback 正常连续播放三遍，--quick 选择 38 秒版，--clean 关闭宣传文案、配乐与对白。playlist 在自定义车漆和玻璃开度下连续运行 38、115 和 38 秒。lifecycle 在同一页面四轮切章并复测回收后堆、DOM、监听器与 GPU 资源。
- controls 测试暂停、跳章、重播和退出。handoff --missing 故意破坏对白，检查无麦克风请求、正常回退和状态恢复。voice、engines 使用指定录音充当测试输入设备。它们不代表现场真人通过麦克风测试。
- 植被验证只在测试中固定车速。比较同一 ID 的真实实例变换与视锥内根点、树冠中心的提交情况。镜头侧向、桥前路段和后视镜仍需逐帧复核。

## 导演入口

在本机服务的首页网址后添加下列参数，再按 T 或 Shift + T，保留首次用户手势。

|参数|用途|
|---|---|
|`?director=1&shot=tunnel&single=1`|单独播放隧道段|
|`?director=1&shot=assembly`|从拆装继续|
|`?record=1&frame=9x16`|竖屏构图并隐藏控制条|
|`?record=1&clean=1&frame=9x16`|竖屏纯净画面|
|`?director=1&music=0&cc=0`|关闭配乐和字幕|

调试时 window.auroraDirector 暴露 stats()、events()、cuts()、pause(true)、pause(false)、seek('storm')、replay()、captions(false)、music(false)、frame('auto')、stop()。横竖画幅参数为 landscape 和 portrait。每次跳章重放历史动作到检查点，暂停中跳章保持音频时钟暂停。

## 生成媒体

另装 Pillow、NumPy、SciPy、imageio-ffmpeg。包含浏览器地址栏的两段在 Windows 上还需 pywin32 和 Chrome。准备可写且有充足空间的新目录，剪辑与录制使用当前 dist。所有命令均可在项目根目录运行，示例路径可以整体替换。已有成品时请改用新的目录。

```powershell
python -m pip install pillow numpy scipy imageio-ffmpeg pywin32
$workDir = 'D:/AuroraCapture'
$media = "$workDir/release"
python tools/v3/proof.py "$workDir/nativeH"
python tools/v3/proof.py "$workDir/nativeV" --portrait
python tools/v3/capture.py cinematic "$workDir/C" --plates 270 310 780 2520 5834
python tools/v3/capture.py social "$workDir/H"
python tools/v3/capture.py douyin "$workDir/V"
python tools/v3/capture.py clean "$workDir/K" --plates 0 8 16 22 28 1822 1830 1840
python tools/v3/master.py "$workDir/C" $media
python tools/v3/master.py "$workDir/H" $media --native "$workDir/nativeH"
python tools/v3/master.py "$workDir/V" $media --native "$workDir/nativeV"
python tools/v3/master.py "$workDir/K" $media
foreach ($version in 'C','H','V','K') { python tools/v3/verify.py "$workDir/$version" $media }
python tools/v3/fidelity.py "$workDir/C" $media
python tools/v3/fidelity.py "$workDir/V" $media --native "$workDir/nativeV"
python tools/v3/fidelity.py "$workDir/H" $media --native "$workDir/nativeH"
python tools/v3/fidelity.py "$workDir/K" $media
python tools/v3/continuity.py "$workDir/C" "$workDir/V" "$workDir/K" "$workDir/H"
python tools/v3/watch.py $media "$workDir/check" --mode all
python tools/v3/posters.py "$workDir/C" "$workDir/K" "$workDir/posters"
Copy-Item -Path "$workDir/posters/AURORA_3.0_Cover*.png" -Destination $media
python tools/v3/preview.py "$workDir/C" "$workDir/H" "$media/AURORA_3.0_GitHub_Preview.webp"
```

capture.py 每次固定推进 1/60 秒，同时取得 WebGL、DOM 和 48 kHz 双声道混音。导出耗时不代表实时帧率。--draft 只作稀疏选帧，不能交给编码器。proof.py 只录自己启动的本机浏览器窗口，保留实际地址和真实输入事件，窗口尺寸受系统桌面限制。master.py 对照帧序、哈希、声音事件和时钟，音频用恒定增益留出峰值余量。verify.py 逐帧解码成品，并将 AAC 与原始混音对齐。watch.py 使用实际 HTML 视频播放，完整看一遍再以四分之一速回放关键段落，fidelity.py 将每个已解码视频帧与同色彩空间的编码输入比较，用于定位压缩损失。检查报告、截图、声音、素材授权和真实平台裁切后再考虑发布。

## 放映室与本机交付

在桌面交付前，用 Windows 上的 PowerShell 7 在源码根目录执行命令。要求 docs/v3 内已有本轮实际核验结果。此例沿用上面的工作目录。package.py 只复制展厅运行必需的站点与本机解释器、识别器和文档。影片目录需要先有四个 MP4、两个 PNG 与一个动态 WebP。可另用 --zip 指定一个未占用的路径，归档独立展厅。发布前另核车辆与语音权重权限。

```powershell
python tools/v3/receipt.py $media docs/v3 "$workDir/check" "$workDir/posters" "$workDir/nativeV" "$workDir/nativeH" --cinematic "$workDir/C" --social "$workDir/H" --douyin "$workDir/V" --clean "$workDir/K"
pwsh -NoProfile -File tools/v3/report.ps1
python tools/v3/package.py $media
python tools/v3/lobby.py $media --cinematic "$workDir/C" --social "$workDir/H" --douyin "$workDir/V" --clean "$workDir/K"
python tests/screening3.py $media "$workDir/player-checks"
python tests/replay3.py $media "$workDir/player-checks/local-replay.json"
```

receipt.py 在编码、解码、全片对比、实播、状态连续性检查完成后，重新计算四个文件的散列并校验封面来源。若需要再测播放掉帧，在生成报告前另跑 `python tools/v3/watch.py $media "$workDir/check" --edition douyin --mode full`。新一轮 full.json 和第一次的 all.json 分开归档。更新文字结论前务必核对实际结果。

screening3.py 在断网浏览器上下文用 file URL 播放，核对文件哈希、桌面和窄屏布局、四个片源、变速、跳章与报告链接。检查视口宽度为 1500、1280、390 和 360 像素。窄屏模拟不替代手机实机验证。replay3.py 使用独立的 Chrome 离线上下文，逐个点击实际交付页的四个片源，在正常速度下完整播放。过程中不读回画面，只在结束时核对时长、解码与浏览器报告的丢帧数。浏览器丢帧并不等同于源文件缺帧。

### 片中文字和构图线

在编译完成后用 Edge 实际播放单章。下列命令可单独检查当前版本。若要对照，可在命令末尾另传 `--old-css` 和改动前的完整 `film.css` 路径。计时和截图分开运行。请为计时使用一个新目录。

```powershell
python tests/title_timing3.py "$workDir/title-timing"
python tests/titles3.py "$workDir/title-stills"
```

title_timing3.py 在独立浏览器中按「摄影、片尾、摄影、片尾」实播四个章节。region 记录距离目标时间 −60 到 +530 毫秒内开始的帧间隔。peaks 保留整章最慢的六帧。数组依次为前后两次导演时间（秒）、浏览器回调间隔（毫秒）、网格是否隐藏、片尾透明度、实际采样间隔（毫秒）。导演在卡顿时限制单步推进量，不能用相邻导演时间代替帧耗时。没有读取屏幕像素或修改播放速度。

titles3.py 暂停在真实导演时间，保留当前车模与镜头，分别以 1920 × 1080、1080 × 1920 保存无控制栏的画面。提供旧样式时在同一暂停状态切换整份样式，另存两次读回的 RGB 平均绝对差。此处只比较对应静帧。

### 桌面启动器

解压后的启动检查可在一个命令窗口执行 `./Start-AURORA.cmd --no-browser`，在另一个窗口将下方网址替换为启动器打印的实际本机地址。脚本只允许 127.0.0.1 和服务分配的本机端口，使用独立测试会话和预置音频，不申请访问物理麦克风。

```powershell
python tests/entry3.py guide "$workDir/guide-checks" --site "$media/AURORA_3.0"
python tests/portable3.py $media http://127.0.0.1:4210/ "$workDir/launcher-checks"
```
