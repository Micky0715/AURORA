# AURORA EXPERIENCE 2.0 / 45 秒快速版

由 [编排](../score.ts) 生成。另见 [时间轴数据](TIMELINE.json) 和 [放映手册](DEMO_TIMELINE.md)。秒数自本版放映开始计算。快览版的三句预录来自座舱助手。雨夜按三段实际行车剪接，换景参数见表。

展示不请求麦克风。动作须满足前置条件和依赖。入点表示最早允许触发的时间。章末核对事件和车辆状态，超时则退出展示，恢复展厅。

|章|时段 / 秒|标题|目标|
|---|---|---|---|
|01|0–4|AWAKENING · 唤醒|日行灯开启|
|02|4–8|PERSONALIZATION · 个性化|恢复赛车红|
|03|8–14|INTERACTION · 车身交互|所有门盖、车窗及灯光关闭|
|04|14–20|ENGINEERING · 机械美学|拆至 100% 再复原|
|05|20–23|ENTER · 进入驾驶舱|进入主驾并关门|
|06|23–25|IGNITION · 启动|引擎完成启动|
|07|25–29|THE DRIVE · 出发|湖畔驾驶|
|08|29–33|PERFORMANCE · 动力体验|车窗关闭，运动模式与手动升挡|
|09|33–42|RAINY NIGHT · 雨夜隧道|四降三、三升四、进入停车带|
|10|42–45|YOUR TURN · 交给你了|停稳并归还控制权|

## 01　AWAKENING / 唤醒

入场条件为展厅，静止整车。本章限时 10 秒。

|秒|起始镜头|终点镜头|移动时长 / 秒|
|---|---|---|---|
|0|DRL|CAM_01|1.22|
|1.22|CAM_01|CAM_02|2.52|

|秒|事件|对白、动作或声音|允许执行 / 秒|依赖完成|
|---|---|---|---|---|
|0.08|`chime`|解锁迎宾声|0.08|—|
|0.84|`drl`|开关日间行车灯 `set_drl {"enabled":true}`|0.84|—|
|1.53|`welcome`|AURORA「欢迎来到 AURORA。」 · 1.88 秒|1.53|—|

## 02　PERSONALIZATION / 个性化

入场条件为完整整车。本章限时 10 秒。

|秒|起始镜头|终点镜头|移动时长 / 秒|
|---|---|---|---|
|4|CAM_02|SIDE|1.97|
|5.97|CAM_04|FORGED|1.37|
|7.34|SPOILER|CAM_05|0.66|

|秒|事件|对白、动作或声音|允许执行 / 秒|依赖完成|
|---|---|---|---|---|
|4.1|`black`|切换车漆 `set_car_color {"color":"black"}`|4.1|—|
|4.96|`blue`|切换车漆 `set_car_color {"color":"blue"}`|4.96|—|
|5.46|`yellow`|切换车漆 `set_car_color {"color":"yellow"}`|5.46|—|
|5.95|`rosso`|切换车漆 `set_car_color {"color":"red"}`|5.95|—|
|6.32|`rim1`|调整选配 `configure {"key":"wheelDesign","index":1}`|6.32|—|
|7|`rim3`|调整选配 `configure {"key":"wheelDesign","index":3}`|7|—|
|7.37|`rear`|开关尾灯 `set_tail {"enabled":true}`<br>操作转向灯 `set_indicator {"side":"both","enabled":true}`|7.37|—|

## 03　INTERACTION / 车身交互

入场条件为静止，完整整车。本章限时 12 秒。

|秒|起始镜头|终点镜头|移动时长 / 秒|
|---|---|---|---|
|8|CAM_06|BUTTERFLY|1.42|
|9.42|PANE|CAM_07|1.26|
|10.68|HINGE|CAM_08|1.37|
|12.05|SERVICE|SERVICE|1.95|

|秒|事件|对白、动作或声音|允许执行 / 秒|依赖完成|
|---|---|---|---|---|
|8.02|`doors`|开关车门 `set_door {"side":"both","open":true}`<br>开关前照灯与尾灯 `set_headlights {"enabled":true}`|8.02|—|
|9.28|`panes`|调节侧窗开度 `set_window {"side":"both","openRatio":1}`|9.28|doors|
|10.73|`covers`|开关舱盖 `set_cover {"cover":"front","open":true}`<br>开关舱盖 `set_cover {"cover":"engine","open":true}`|10.73|—|
|11.88|`seal`|调节侧窗开度 `set_window {"side":"both","openRatio":0}`|11.88|panes|
|12.45|`close`|开关舱盖 `set_cover {"cover":"front","open":false}`<br>开关舱盖 `set_cover {"cover":"engine","open":false}`<br>开关车门 `set_door {"side":"both","open":false}`|12.45|covers|
|13.4|`dark`|开关前照灯与尾灯 `set_headlights {"enabled":false}`<br>开关日间行车灯 `set_drl {"enabled":false}`<br>操作转向灯 `set_indicator {"side":"both","enabled":false}`|13.4|—|

## 04　ENGINEERING / 机械美学

入场条件为熄火，部件已闭合。本章限时 12 秒。

|秒|起始镜头|终点镜头|移动时长 / 秒|
|---|---|---|---|
|14|ASSEMBLED|SECTION|1.99|
|15.99|SECTION|CAM_09|1.96|
|17.95|CAM_09|ASSEMBLED|2.05|

|秒|事件|对白、动作或声音|允许执行 / 秒|依赖完成|
|---|---|---|---|---|
|14.04|`engineering`|移动拆解进度 `set_exploded_view {"amount":1}`|14.04|—|
|17.97|`restore`|复原车体 `restore_vehicle`|17.97|engineering|

## 05　ENTER / 进入驾驶舱

入场条件为静止，完整整车。本章限时 9 秒。

|秒|起始镜头|终点镜头|移动时长 / 秒|
|---|---|---|---|
|20|ENTRY|INGRESS|1.48|
|21.48|LATCH|LATCH|0.86|
|22.34|LATCH|HANDS|0.66|

|秒|事件|对白、动作或声音|允许执行 / 秒|依赖完成|
|---|---|---|---|---|
|20.07|`door`|开关车门 `set_door {"side":"driver","open":true}`|20.07|—|
|21.46|`enter`|进入驾驶位 `enter_cockpit`|21.46|door|
|21.72|`latch`|开关车门 `set_door {"side":"driver","open":false}`|21.72|enter|
|22.62|`belt`|座舱安全带锁扣|22.62|—|
|22.62|`cockpitDRL`|开关日间行车灯 `set_drl {"enabled":true}`|22.62|latch|
|22.72|`instrument`|仪表上电自检，1.25 秒转速扫表|22.72|—|

## 06　IGNITION / 启动

入场条件为主驾视角，门盖闭合。本章限时 8 秒。

|秒|起始镜头|终点镜头|移动时长 / 秒|
|---|---|---|---|
|23|HANDS|CAM_13|1.06|
|24.06|CAM_13|CAM_12|0.94|

|秒|事件|对白、动作或声音|允许执行 / 秒|依赖完成|
|---|---|---|---|---|
|23.03|`start`|启动发动机 `start_engine`|23.03|—|

## 07　THE DRIVE / 出发

入场条件为怠速，车门闭合。本章限时 10 秒。

|秒|起始镜头|终点镜头|移动时长 / 秒|
|---|---|---|---|
|25|CAM_12|CAM_12|0.1|

|秒|事件|对白、动作或声音|允许执行 / 秒|依赖完成|
|---|---|---|---|---|
|25.03|`drive`|进入试驾 `start_test_drive`|25.03|—|
|25.24|`tail`|开关尾灯 `set_tail {"enabled":true}`|25.24|drive|

## 08　PERFORMANCE / 动力体验

入场条件为湖畔，车窗闭合。本章限时 10 秒。

|秒|起始镜头|终点镜头|移动时长 / 秒|
|---|---|---|---|
|29|驾驶员眼点|随路况与手部动作调整|4|

|秒|事件|对白、动作或声音|允许执行 / 秒|依赖完成|
|---|---|---|---|---|
|29.03|`sport`|选择动力响应 `set_drive_mode {"mode":"sport"}`|29.03|—|
|29.22|`sportMode`|AURORA「运动模式。」 · 1.1 秒|29.22|sport|
|29.86|`manual`|切换变速箱 `set_transmission {"mode":"manual"}`|29.86|sport|
|31.33|`mountainShift`|拨片换挡 `shift_gear {"direction":"up"}`|31.33|manual|

## 09　RAINY NIGHT / 雨夜隧道

入场条件为运动模式，剪接到入口前雨夜。本章限时 15 秒。

|秒|起始镜头|终点镜头|移动时长 / 秒|
|---|---|---|---|
|33|驾驶员眼点|随路况与手部动作调整|9|

|秒|事件|对白、动作或声音|允许执行 / 秒|依赖完成|
|---|---|---|---|---|
|33|`approach`|时段过渡 `set_time {"time":1}`<br>调整降雨 `set_rain {"intensity":0.72}`<br>雨刮速度 `set_wiper {"speed":"auto"}`<br>切换远近光 `set_beam {"beam":"low"}`<br>剪接至 1002 m，24.1 m/s，M4，横向 -1.53 m，湿度 0.816|33|—|
|36.07|`downshift`|拨片换挡 `shift_gear {"direction":"down"}`|36.07|approach|
|37.62|`accelerate`|剪接至 1451.7 m，31.3 m/s，M3，横向 -1.53 m，湿度 0.846|37.62|downshift|
|38.31|`acceleration`|拨片换挡 `shift_gear {"direction":"up"}`|38.31|accelerate|
|40.64|`pullIn`|剪接至 1625.3 m，8.4 m/s，M2，横向 -5.71 m，湿度 0.92|40.64|acceleration|

## 10　YOUR TURN / 交给你了

入场条件为道路试驾。本章限时 9 秒。

|秒|起始镜头|终点镜头|移动时长 / 秒|
|---|---|---|---|
|42|驾驶员眼点|随路况与手部动作调整|3|

|秒|事件|对白、动作或声音|允许执行 / 秒|依赖完成|
|---|---|---|---|---|
|42|`brake`|平稳制动至静止 `stop_vehicle`|42|—|
|42.18|`handover`|AURORA「接下来，交给你了。」 · 1.98 秒|42.18|brake|

## 转场与接管

压暗的中心点 / 单边秒数依次为 5.97 / 0.106，7.34 / 0.092，8 / 0.115，9.42 / 0.12，10.68 / 0.12，12.05 / 0.12，14 / 0.15，20 / 0.146，21.48 / 0.227，25.03 / 0.24，30.98 / 0.103，32.19 / 0.108，33 / 0.19，37.62 / 0.135，40.64 / 0.187。

停车后控制权交给操作者。可选择自己说话、自由试驾、回展厅或重播。
