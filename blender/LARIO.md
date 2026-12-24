# Lario · October

打开 Lario.blend，在 Lario | October 场景中按小键盘 0 查看构图。Lario | Plant nursery 包含三维树枝、轻量树冠及四种蕨类。其余场景保留原有车模和旧赛道。浏览器独立计算标线、道桩、补植、材质、光照和湖面动画，工程视窗用于看布局。实时效果以运行网页为准。

## 建模记录
- 用 Blender 4.5.9 通过本机 MCP 在工程副本中操作，保留原文件。树木资源的高精度叶片超过 190 万面，因此先以固定随机种子采样空间分布，Blender 中简化枝干并导出 Grove.glb。蕨类使用带扫描素材的模型，树冠是重建的几何，逐簇使用叶片透明度贴图。
- Lario.glb 包含自建环湖道路、地形、三层山体、湖面、落叶及植被位置。道路网格的 line、grove 和 bounce 自定义属性为网页运行所需。1,040 个采样点按周边叶冠位置估算遮挡和暖色反弹强度，浏览器依车辆位置插值，联动天空光、车内补光与环境贴图强度。它是动态间接光近似，没有实时多次反弹光线追踪。
- 全部网页资产均已本地化。来源与 CC0 署名在 public/assets/CREDITS.txt。只运行演示无需下载或重建。

## 复现顺序
建议在副本中从 Studio 目录执行 python blender/lario-source/get.py 和 python blender/lario-source/trim.py，需 curl、NumPy 和网络。下载结果应全部为 True。以同目录 AlpineStudio.blend 为起点，在 Blender 图形界面同一会话中依次运行 plants.py、grove.py、lario.py、studio.py。导出会覆盖同名资源和 Lario.blend。执行 npm run build 同步网页。随附脚本按交付目录调整了路径，供审阅，未从全新机器复跑。
