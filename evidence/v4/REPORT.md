# AURORA Atelier · 2026-12-18 验收

## 资产与显示

Blender 4.5.9 LTS 后台实际执行了 atelier.py、environment.py 和 render.py。Berlinetta.glb 保留车身并将原车轮辐背板从轮胎分离。Atelier.glb 包含三款新轮辐、轮芯与带 120 个通孔的制动盘。Gallery.glb 包含展厅、座椅附件、仪表显示面。Autodrome.glb 包含道路、中心线、建筑、护栏、路标、树木、山景和天空球。接地阴影依据 Blender 场景网格向上投射后按高度加权。网页在 Blender 导出网格上实时处理车漆、玻璃、金属、皮革与织物细节，实时效果包含艺术近似。

- GPU Cycles 最高 96 采样，三张 PNG 均为 2560 × 1440。画廊验证了三张图片加载、分辨率及原图链接。
- Chrome 检查了六种车漆、四种轮毂、三种座椅、拆解复位、七个部件开关、旋转与缩放。见 gallery.log 与配图。
- Chrome 和 Edge 测试了行驶中语音开关窗、制动、暂停、重新起步和退出。Chrome 额外验证了鼠标转头、C 回正、停车自动看向副驾、行驶时侧窗小画面。见 drive.json、edge-drive.json、glass.jpg、right.jpg。
- 引擎采样已从同源加载，四条声音轨道均可解码，输出分析器在加速时有非零波形，暂停后静音。采用 [jtvdb 怠速](https://freesound.org/people/jtvdb/sounds/857147/) 和 [biholao 加速](https://freesound.org/people/biholao/sounds/370278/) 的 CC0 片段。循环、转速映射和混音为演示调校。没有足够证据将录音归为 SF90 XX。

## 语音边界

- 合成“帮我”与“打开车窗”之间插入约 1.8 秒静音后，浏览器双引擎诊断均得到完整口令，见 probe.json。按住说话测试松手后额外采集 288 毫秒，Paraformer 已执行开窗，见 shortopen7-held.json。
- 测试通过浏览器虚拟麦克风输入微软 Huihui 合成语音，不能代表真人快语速、房间回声、方言或不同麦克风的识别率。没有采集用户现场录音。
- 近期记录见本目录，v3 和更早记录仅用于历史对照。试驾使用辅助循迹，赛道和车声均非厂商标定。
