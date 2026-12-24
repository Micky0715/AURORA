# AURORA · 展厅与沿山环线 · 2026-12-20

[12 组同机位截图](../../dist/compare9/index.html) · [光学效果开关测试](ab.json) · [演示流程](demo.json) · [Edge 测试](edge.json)

## 观察方法

展厅选轮圈检查轮眉的高光与弧线，选整车观察前盖和风挡，选开门观察侧窗。试驾起点保持原车速、机位与路段，观察树冠空隙、护栏阴影、天空和远山。对比页放大仅改变显示比例。截图来自浏览器，未进行补光或生成式处理。

## 改动与限制

- 启动时在五个车漆网格上进行一轮共享边细分，增加 32870 个顶点。新点沿两端切平面修正，偏移上限 3.5 毫米。保留开放边和硬折角，不改装配位置。基础 GLB 沿用原车，非整车 CAD 重建。原始接缝、轮胎、黑色遮罩的多边形轮廓仍可能可见。
- 压低两张局部反射贴图中的强光，放宽清漆反光、柔化灯板边缘。依据左右门、前盖和发动机盖实际网格生成四张正交投影，选配变化时刷新。反射向量与当前部件变换后的平面相交，取最近有效颜色。分解、驾驶与内舱时关闭。该方法近似曲面深度，无法处理多次反射、背面差异和所有互相遮挡。
- 展厅外部视角在玻璃绘制前复制一次画面。依据 Snell 折射、Fresnel 反射和厚度衰减模拟薄玻璃，折射率 1.51，侧窗 4 毫米，其余玻璃 5.4 毫米，均为演示假设。屏幕外景物和多层玻璃无法准确还原，驾驶与车内使用轻量透明材质。
- 隔离页分别关闭折射偏移和活动件反射。初版整车有 6706 个像素、开门视角有 538 个像素至少一个颜色通道相差超过 2 级。用于验证两项作用可见，不能证明物理准确。此后只改动道路外观。
- 试驾使用本地 HDR 天空及其预滤波环境光、方向一致的阴影、雾化山脊、沥青纹理和护栏明暗。Blender Cycles 生成三套枝叶透明素材，沿赛道用交叉平面实例化。侧向近看仍可能看出平面与重复。远山使用分层轮廓，未重建真实地形。
- 天空来源为 Greg Zaal 和 Jarod Guest 的 [Kloppenheim 03 (Pure Sky)](https://polyhaven.com/a/kloppenheim_03_puresky)，CC0。原车授权限制仍见 [资源清单](../../public/assets/CREDITS.txt)。

## 性能

Chrome 162 无头模式，RTX 4060 Laptop，ANGLE D3D11，1440 × 900，DPR 1。每个场景每版一次，跳过 12 帧，采集 240 个 requestAnimationFrame 间隔，单位毫秒。平均 FPS 按总时长折算。最后一列保留最长间隔，可能含启动或其他进程干扰。测试不覆盖 4K、其他硬件、持续热负载及输入延迟。

|场景|平均 FPS|中位|P95|最大|
|---|---:|---:|---:|
|[环绕 · 上一版](before.json)|151.75|6.1|12.1|12.2|
|[环绕 · 新版](after.json)|137.51|6.1|12.2|12.3|
|[加速 · 上一版](beforedrive.json)|132.01|6.1|6.2|357.7|
|[加速 · 新版](afterdrive.json)|138.95|6.1|6.2|278.7|


短测中，两版试驾分别有一次 357.7 ms 和 278.7 ms 的长帧。新版环绕平均帧率下降约 9.4%，240 帧中最长 12.3 ms。短测均值受单次长帧影响，不能据此认定试驾提速。

[连续加速复测](steady.json) 在天空和六段音频就绪后等待 3 秒，再连续记录 1200 个间隔，平均 153.86 FPS，P95 为 6.2 ms，最大 272.6 ms，超过 33 ms 的间隔有 2 次，超过 100 ms 的有 2 次。连续加速的两个长帧均在最初 12 帧，后续 1188 帧最大 6.3 ms。[独立预编译实验](warm.json) 在首次试驾绘制前调用 compileAsync，仍有一次约 267 ms 的长帧，因此未将该实验并入交付。另有两次独立无头启动在等待静止采样达到 8 时超时（Edge 85 秒、Chrome 125 秒），重启浏览器后完成测试。未证实与长帧同源，无法保证每次冷启动耗时。

Edge 159.0.4402.72 验证拖动、缩放、四款轮毂、三套座椅、六种漆色与七项开关，Chrome 演示流程覆盖环绕、拆解复原、开窗、试驾加速和返回。语音使用合成音频测试麦克风，未测真人快语速。脚本依赖测试目录 work/v9、Python Playwright、Pillow 与 NumPy。

## GitHub 技术参考

- [Three.js 动态立方体贴图](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_materials_cubemap_dynamic.html) 用于评估动态捕获成本。本版选择可复用的四张部件投影。
- [Drei MeshTransmissionMaterial](https://github.com/pmndrs/drei/blob/master/src/core/MeshTransmissionMaterial.tsx) 用于比较透射背景缓冲的取法。沿用原生 Three.js。
- [Three.js 实例散布](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_instancing_scatter.html) 对应道路两侧树木的批量绘制。
- [Takram Three Geospatial](https://github.com/takram-design-engineering/three-geospatial) 可用于后续动态大气与云层研究。本次采用固定天气和本地 HDR，未安装该依赖。
