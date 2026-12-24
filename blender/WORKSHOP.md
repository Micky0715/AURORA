# AlpineStudio · Blender 4.5.9

直接打开 AlpineStudio.blend。Scene 保留原车，AURORA | Coachwork 包含精修曲面和其余装配件，AURORA | Alpine loop 可单独检查路面、坡地与共享网格的植被。切换场景后可在大纲视图中选中物体，按小键盘句点聚焦。网页另有实时反射、透射、叶片孔隙和实例裁剪，Blender 实体视图仅用于检查造型。

## 重建
本次通过 Blender MCP 在 Aurora.blend 的工作副本上分阶段执行。下列脚本已改成随包相对路径。建议复制一份完整项目再操作，重建会改写两个 GLB 和 AlpineStudio.blend。

1. 在 Blender 图形界面打开同目录原始 Aurora.blend，保持 Scene 活动。通过脚本工作区逐个打开脚本并运行，保持在同一个 Blender 会话。
2. coach.py 生成五块漆面、四块玻璃，写出 Silk.glb。保留 _PAIR 顶点映射，不要单独重排原始车模顶点。
3. 切回 Scene，执行 alpine.py 生成地形、三种植被原型和实例位置，写出 Alpine.glb。赛道中心线已嵌入，若修改赛道需同步更新。
4. workshop10.py 组装整车，stage10.py 放置共享植被并导入 Autodrome.glb，save10.py 另存工程。每轮从原始文件重新开始。
5. 从 Studio 目录重新构建网页以同步 public 与 dist。正常运行交付版无需 Blender 或 MCP。
