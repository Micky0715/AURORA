# 车辆工具注册表

共 30 个工具。源定义见 [vehicle.ts](../vehicle.ts)，可机读版本见 [TOOL_REGISTRY.json](TOOL_REGISTRY.json)。交互端只能提交注册的名称和明确列出的参数。程序拒绝额外字段、缺失字段、非有限数字、越界索引和跨场景机位。

|工具|功能|参数与合法值|执行前检查|
|---|---|---|---|
|`set_window`|调节侧窗开度|`side` driver / passenger / both<br>`openRatio` 0..1|车身已复原|
|`set_door`|开关车门|`side` driver / passenger / both<br>`open` boolean|停车，车身已复原|
|`set_cover`|开关舱盖|`cover` front / engine<br>`open` boolean|停车，车身已复原|
|`set_headlights`|开关前照灯与尾灯|`enabled` boolean|车身已复原|
|`set_drl`|开关日间行车灯|`enabled` boolean|车身已复原|
|`set_tail`|开关尾灯|`enabled` boolean|车身已复原|
|`set_indicator`|操作转向灯|`side` driver / passenger / both<br>`enabled` boolean|车身已复原|
|`set_car_color`|切换车漆|`color` red / yellow / white / blue / graphite / black / silver|已加载|
|`configure`|调整选配|`key` wheelDesign / seatDesign / rim / brakes / accent / paint / seat / detail<br>`index` integer|索引在对应选项内|
|`set_camera`|切换观察角度|`view` front / face / side / rear / back / wheel / seats / inside / cabin / scenic / leftGlass / rightGlass|视角属于当前场景|
|`enter_cockpit`|进入驾驶位|无|车身已复原|
|`exit_cockpit`|从外部观察|无|车身已复原|
|`set_exploded_view`|移动拆解进度|`amount` 0..1|展厅，发动机关闭|
|`restore_vehicle`|复原车体|无|展厅|
|`focus_component`|查看部件|`part` doorL / doorR / windowL / windowR / front / engine / wheel / seat / lights / body / rim / brakes / glass|已拆解|
|`start_engine`|启动发动机|无|车身已复原|
|`stop_engine`|熄火|无|停车|
|`rev_engine`|原地升转速|无|停车，已点火|
|`start_test_drive`|进入试驾|无|复原且门盖关闭|
|`stop_vehicle`|平稳制动至静止|无|已进入驾驶或已停车|
|`return_showroom`|退出试驾并返回展厅|无|停车|
|`set_drive_mode`|选择动力响应|`mode` comfort / sport / race / wet / electric / hybrid / performance / qualifying|试驾及预设|
|`get_drive_mode`|当前动力模式|无|已载入|
|`set_transmission`|切换变速箱|`mode` auto / manual|试驾及预设|
|`shift_gear`|拨片换挡|`direction` up / down|试驾且允许换挡|
|`set_time`|时段过渡|`time` 0..1|试驾及预设|
|`set_rain`|调整降雨|`intensity` 0..1|试驾及预设|
|`set_wiper`|雨刮速度|`speed` off / intermittent / low / high / auto|试驾及预设|
|`set_beam`|切换远近光|`beam` low / high|车身已复原|
|`set_volume`|调整音量|`channel` master / engine / ambient / assistant / music<br>`value` 0..1|已载入|

## 调用约定

左右均以驾驶员面向车头为准。driver 是主驾，passenger 是副驾，both 同时操作两侧。openRatio 代表车窗已打开的比例，0 为全关，1 为全开。amount 代表拆解比例。主灯联动尾灯，单独切换转向灯会取消另一侧，双闪须传 both。

configure 使用从零开始的整数。paint 为 0–6，seatDesign 为 0–2，wheelDesign、rim、brakes、accent、seat 和 detail 为 0–3。座椅保持原车结构时，额外缝线色板隐藏。

set_time 和 set_rain 的参数范围是 0–1。时段从白天经过黄昏进入夜晚，雨量为零时停止降雨。shift_gear 的 up 对应右拨片，down 对应左拨片。超转、转速过低或越界时可能拒绝。

start_test_drive 还要求已点火。行驶中禁止开门、舱盖、熄火或空挡升转。engine 代表后动力舱盖，front 是前备箱。车辆不含单独的常规后备箱。

示例将主驾车窗降至一半。

```json
{
  "tool": "set_window",
  "arguments": {
    "side": "driver",
    "openRatio": 0.5
  }
}
```

结果包含 ok 和 message，可带 cancelled 或 unchanged。动作在状态达到目标时完成，取消或超时会停止后续步骤。可用 node tests/export-spec.mjs 从源码重建本表与分镜。
