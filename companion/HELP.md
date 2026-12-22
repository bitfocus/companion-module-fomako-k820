# FoMaKo K820 Series · Bitfocus Companion 模块

> 模块 id `fomako-k820` ｜ v1.0.0 ｜ 7 款机型 ｜ **105 个动作**
> 真机依据：K820 / VX752A / G50.MG @ `192.168.3.184`，2026-11-20 实测，见 `docs/真机实测报告-2026-11-20.md`

Bitfocus Companion connection module for **FoMaKo K820 series PTZ cameras**.
Controls pan/tilt/zoom/focus, presets, exposure, white balance and image parameters over VISCA over IP,
plus **Gen-3 AI tracking and its parameters over HTTP CGI**.

---

## 1. 适用机型（7 款）

`K820`、`K820N`、`K820S`、`K20`、`KN20`、`K30`、`KN30`

> ⚠️ **K30NS / FMK / K / KN 23 款不在此模块**。请另装 `FoMaKo: K30NS Series PTZ Camera (23 models)`。
> 这与 Sony 的做法一致：按系列拆成独立模块，在 Companion → Connections → Add New Connection
> 里分别搜索安装。两个模块互不影响，可同时添加。

---

## 2. 连接配置

| 字段 | 默认值 | 说明 |
|---|---|---|
| Camera IP | *(必填)* | 相机 LAN IP |
| VISCA port | `5678` | VISCA 端口 |
| Transport | `TCP 5678` | 推荐 TCP 裸 VISCA；可切 `UDP 52381`（Sony VISCA over IP） |
| VISCA address | `0x81` | 可选 0x81–0x87（相机 1–7） |
| Camera model | `FoMaKo K820` | 7 款下拉 |
| HTTP user / password | `admin` / `admin` | **实测 CGI 免认证**，此项仅作兼容保留，通常不用改 |
| Status poll interval | `5` 秒 | 0 = 关闭轮询 |
| Log raw VISCA / CGI bytes | off | 排障时打开 |

**一个 Connection = 一台相机**。多机位请在 Companion 里添加多个本模块实例。

### 端口实测结论（回答「是否确为 UDP 52381 / TCP 5678」）

**不是「某系列只能用某端口」。K30NS 与 K820 两台被测机的 UDP 52381 和 TCP 5678 都开放、都正常应答。**
默认值是推荐策略（B 系列沿用 K820 插件的 TCP），不是硬件限制，配置页可随时切换。
注意 52381 是 **UDP** 端口，用 TCP 端口扫描工具会误报 closed。

---

## 3. HTTP CGI / AI 跟踪实测要点（重要）

- 开关跟踪：`POST /cgi-bin/param.cgi?postfulltrack&common.track=1|0`
  → `{"Response":{"Result":"Success"}}`，状态 `common.track` 0↔1 生效。
- 查询状态：`GET /cgi-bin/param.cgi?getfulltrack` → `common.track="0|1"`。
- **认证**：网页根路径返回 401，但 **CGI 完全免认证**（带不带 Basic 都 Success）。
  模块不会因为 root 401 判定连接失败。
- **GET 写法返回 404，不可用**；参数必须放在 URL query（B 通道）。
  （实测这台 K820 的 POST form-body 写法也生效，但模块统一用 query，与现有 K820 Stream Deck 插件一致。）
- 实测矩阵里跟踪开关短暂置 1 后**已恢复为 0**，Gen-3 参数全部「写回原值」，相机配置未改变。

### Gen-3 参数表（真实抓包，非猜测）

`GET /cgi-bin/param.cgi?getfulltrack` 全文：

```
common.track_mode="tracking"          common.track="0"
common.debug_mode="4"                 common.osd_mode="1"
tracking.auto_zoom="1"                tracking.auto_tilt="1"
tracking.return_preset_time="6"       tracking.preset="-1"
tracking.stop_direction="median"      autoframe.zoom_thresh="360.0"
tracking.body_thresh="80"             tracking.body_mode="0"
tracking.sensitivity_thresh_level="0" tracking.top_control_thresh_level="-1"
```

**10 个参数已用「写回原值」无损验证全部返回 Success，且写回后配置逐字节未变**
→ 参数名真实、可写、写入路径正确。

> ⚠️ 骨架早期版本用的 `track_sensitivity` 是**占位猜测值，已废弃**；
> 真实灵敏度参数是 **`tracking.sensitivity_thresh_level`**。
>
> **7 款机型统一以本机 K820 实测参数为基线定稿**（用户 2026-11-20 决定，不再逐款抽检、不再补抓取值域）。
> 各参数取值域未逐项枚举，因此 Gen-3 动作一律用**文本原样透传**、不做钳制，默认值 = 本机实测当前值；
> 填写时请以**相机网页端能设置的值**为准。需要写非常规值时可用 `customCgi` 直接发原始参数。

---

## 4. 动作清单（105 个）

参数列格式：`参数名=默认值`；`—` 表示无参数。

### 4.1 Pan / Tilt（15）

| ID | 动作 | 参数 |
|---|---|---|
| `panLeft` | Pan Left | panSpeed=12, tiltSpeed=10 |
| `panRight` | Pan Right | panSpeed=12, tiltSpeed=10 |
| `tiltUp` | Tilt Up | panSpeed=12, tiltSpeed=10 |
| `tiltDown` | Tilt Down | panSpeed=12, tiltSpeed=10 |
| `upLeft` | Up Left | panSpeed=12, tiltSpeed=10 |
| `upRight` | Up Right | panSpeed=12, tiltSpeed=10 |
| `downLeft` | Down Left | panSpeed=12, tiltSpeed=10 |
| `downRight` | Down Right | panSpeed=12, tiltSpeed=10 |
| `stop` | P/T Stop | panSpeed=12, tiltSpeed=10 |
| `home` | P/T Home | — |
| `reset` | P/T Reset / Recalibrate | — |
| `setSpeed` | P/T Speed (0–10, global) | speed=5 |
| `absolutePosition` | Move to Absolute Position | pan=0, tilt=0, panSpeed=16, tiltSpeed=16 |
| `relativePosition` | Move by Relative Offset | dPan=0, dTilt=0, panSpeed=16, tiltSpeed=16 |
| `ifClear` | Clear Command Queue (I/F Clear) | — |

### 4.2 Lens · Zoom / Focus（18）

| ID | 动作 | 参数 |
|---|---|---|
| `zoomIn` / `zoomOut` / `zoomStop` | Zoom In (Tele) / Zoom Out (Wide) / Zoom Stop | — |
| `zoomInVariable` / `zoomOutVariable` | Zoom In/Out (variable speed 0–15) | speed=8 |
| `zoomDirect` | Set Zoom Position (direct) | position=0 |
| `zoomSpeed` | Set Zoom Speed (0–7) | speed=3 |
| `focusNear` / `focusFar` / `focusStop` | Focus Near / Far / Stop | — |
| `focusNearVariable` / `focusFarVariable` | Focus Near/Far (variable speed 0–15) | speed=8 |
| `focusMode` | Focus Mode | mode=2 |
| `focusOnePush` | One Push AF | — |
| `focusDirect` | Set Focus Position (direct) | position=0 |
| `focusSpeed` | Set Focus Speed (0–7) | speed=3 |
| `afSensitivity` | AF Sensitivity | level=2 |
| `afZone` | AF Zone | zone=3 |

### 4.3 Presets（4）

| ID | 动作 | 参数 |
|---|---|---|
| `presetRecall` | Recall Preset | preset=0 |
| `presetSet` | Save Preset | preset=0 |
| `presetClear` | Clear Preset | preset=0 |
| `presetSpeed` | Preset Drive Speed (1–10) | speed=5 |

### 4.4 Exposure（23）

| ID | 动作 | 参数 |
|---|---|---|
| `shutterUp` / `shutterDown` / `shutterReset` | Shutter Up / Down / Reset | — |
| `shutterDirect` | Set Shutter (direct) | value=0 |
| `irisUp` / `irisDown` / `irisReset` | Iris Up / Down / Reset | — |
| `irisDirect` | Set Iris (direct) | value=0 |
| `brightUp` / `brightDown` / `brightReset` | Brightness (AE bright) Up / Down / Reset | — |
| `brightDirect` | Set Brightness (AE bright) (direct) | value=0 |
| `expCompUp` / `expCompDown` / `expCompReset` | Exposure Compensation Up / Down / Reset | — |
| `expCompDirect` | Set Exposure Compensation (direct) | value=0 |
| `exposureMode` | Exposure Mode | mode=0 |
| `gainLimit` | Gain Limit (0–3) | level=0 |
| `expCompOn` / `expCompOff` | Exposure Compensation On / Off | — |
| `backlightOn` / `backlightOff` | Backlight Compensation On / Off | — |
| `wdr` | WDR Level (0–8) | level=0 |

### 4.5 White Balance（9）

| ID | 动作 | 参数 |
|---|---|---|
| `wbMode` | White Balance Mode | mode=0 |
| `wbOnePushTrigger` | One Push WB Trigger | — |
| `awbSensitivity` | AWB Sensitivity | level=1 |
| `rGainUp` / `rGainDown` / `rGainReset` | R Gain Up / Down / Reset | — |
| `bGainUp` / `bGainDown` / `bGainReset` | B Gain Up / Down / Reset | — |

### 4.6 Image（15）

| ID | 动作 | 参数 |
|---|---|---|
| `sharpness` | Set Sharpness / Aperture (0–15) | value=0 |
| `saturation` | Set Saturation (0–14) | value=0 |
| `brightness` | Set Picture Brightness (0–14) | value=0 |
| `contrast` | Set Contrast (0–14) | value=0 |
| `nr2d` | Set 2D Noise Reduction (0–8, 0=Off) | value=0 |
| `nr3d` | Set 3D Noise Reduction (0–8, 0=Off) | value=0 |
| `apertureReset` | Sharpness Reset | — |
| `flip` | Image Flip | mode=0 |
| `flicker` | Anti-Flicker | mode=0 |
| `lowLightOn` / `lowLightOff` | Low Light / Super Low Light On / Off | — |
| `gamma` | Gamma | mode=0 |
| `digitalZoomOn` / `digitalZoomOff` | Digital Zoom On / Off | — |
| `pictureEffect` | Color / B&W | mode=0 |

### 4.7 AI Tracking + Gen-3（14）★ 差异化核心

| ID | 动作 | CGI 参数 / 说明 |
|---|---|---|
| `trackingOn` | AI Tracking On (HTTP CGI) | `common.track=1` |
| `trackingOff` | AI Tracking Off (HTTP CGI) | `common.track=0` |
| `trackingToggle` | AI Tracking Toggle (HTTP CGI) | 依据当前状态翻转 |
| `refreshTrackingStatus` | Refresh AI Tracking Status (HTTP getfulltrack) | 读取相机真实 `common.track` 并刷新变量/反馈 |
| `trackingSensitivity` | Gen-3 · Tracking Sensitivity | `tracking.sensitivity_thresh_level`，默认 `0` |
| `trackingBodyThreshold` | Gen-3 · Body / Target Size Threshold | `tracking.body_thresh`，默认 `80` |
| `trackingBodyMode` | Gen-3 · Body Mode | `tracking.body_mode`，默认 `0` |
| `trackingReturnPresetTime` | Gen-3 · Return-to-preset Delay (秒) | `tracking.return_preset_time`，默认 `6` |
| `trackingReturnPreset` | Gen-3 · Return Preset Number (-1 = 不回) | `tracking.preset`，默认 `-1` |
| `trackingStopDirection` | Gen-3 · Stop Direction | `tracking.stop_direction`，默认 `median` |
| `trackingFrameZoomThreshold` | Gen-3 · Auto-frame Zoom Threshold | `autoframe.zoom_thresh`，默认 `360.0` |
| `trackingCommonMode` | Gen-3 · Tracking Mode | `common.track_mode`，默认 `tracking` |
| `trackingAutoZoom` | Gen-3 · Auto Zoom | `tracking.auto_zoom`，1=On / 0=Off |
| `trackingAutoTilt` | Gen-3 · Auto Tilt | `tracking.auto_tilt`，1=On / 0=Off |

> 所有 Gen-3 动作都走 `POST /cgi-bin/param.cgi?postfulltrack&<key>=<value>`，
> 值**原样透传**；执行结果写进 Companion 日志（`Gen-3 <key>=<value> -> ...`）。
> 未覆盖的参数请用 `customCgi` 动作自行填写。

### 4.8 System（5）

| ID | 动作 | 参数 |
|---|---|---|
| `power` | Power Camera | state=on / off / toggle |
| `menuOn` / `menuOff` | OSD Menu On / Off | — |
| `factoryReset` | Factory Reset (DANGEROUS) | confirm=no（必须设为 Yes 才执行） |
| `refreshStatus` | Refresh Camera Status (variables + feedbacks) | — |

### 4.9 Custom（2）

| ID | 动作 | 参数 |
|---|---|---|
| `customVisca` | Custom VISCA Command | bytes=`81 01 04 3F 02 00 FF` |
| `customCgi` | Custom HTTP CGI Request | path=`/cgi-bin/param.cgi?getfulltrack`, method=GET/POST, body（可选） |

---

## 5. Feedbacks / Variables / Presets

**Feedbacks（3）**：`AI Tracking state`、`Camera power state`、`Connection status`。
（PTZOptics 模块没有 feedbacks。）

**Variables（11）**：`power`、`tracking`、`model`、`protocol`、`last_preset`、`last_action`、
`zoom_position`、`pan_position`、`tilt_position`、`wb_mode`、`ae_mode`。

**Presets**：Pan/Tilt 九宫格 + Home、Zoom/Focus、Preset 0–9、AI Tracking On/Off/Toggle/Refresh、电源与状态刷新。

---

## 6. 与 PTZOptics VISCA 模块对照 / 迁移

| 维度 | PTZOptics `ptzoptics-visca` v4.0.0 | 本模块 |
|---|---|---|
| 动作数 | 43 | **105** |
| 传输 | 仅 TCP 5678 | **TCP 5678 + UDP 52381 可切换** |
| Feedbacks / Variables | 无 / 无 | **3 / 11** |
| 图像参数 | 无 | 15 个 |
| AI 跟踪 | 1 个 Auto Tracking（PTZOptics 私有指令，FoMaKo 上无效） | **14 个：HTTP CGI 开关 + 10 个已验证 Gen-3 参数** |
| 自定义 | Custom command | Custom VISCA **+ Custom CGI** |
| 帮助文档 | HELP.md 几乎空白 | 完整动作清单 + 真机参数表 |

**迁移映射**：Pan/Tilt/Zoom/Focus/Preset 等标准 VISCA 动作同名同参；
`Auto Tracking` → `trackingOn` / `trackingOff`（协议完全不同，勿沿用旧字节）；
`Custom command` → `customVisca`。

---

## 7. 故障排查

| 现象 | 排查 |
|---|---|
| 连接失败 / ConnectionFailure | 确认 IP；确认端口与 Transport 匹配（TCP 5678 ↔ UDP 52381） |
| 网页打不开但模块正常 | 正常——该固件网页根路径返回 401，CGI 免认证，模块不受影响 |
| 跟踪开关无反应 | 打开日志看 CGI 应答；确认是 POST（GET 会 404）；用 `customCgi` 手动 GET `getfulltrack` 看 `common.track` |
| Gen-3 参数写入无效 | 日志会打印原始应答；确认参数名拼写；取值域未知时先试网页端能设的值 |
| 用端口扫描工具看不到 52381 | 正常——那是 UDP 端口 |
| 日志出现 `VISCA 相机拒绝指令: Syntax Error` | 指令格式不被该机型接受，检查 VISCA address 与字节；`90 60 02 FF` 是错误帧，不是 ACK |
| 日志出现 `Command Not Executable` | 指令合法但当前状态不可执行，模块已如实报错、不会假报成功 |
| 某机型某动作无应答 | 用 `customVisca` / `customCgi` 手动验证，并记录固件版本反馈给我们 |

---

## 8. 已知限制 / 基线说明

1. **本模块 7 款机型统一以 K820 单台实测为基线定稿**（VX752A / G50.MG / SOC v2.0.33，
   2026-11-20 用户决定不再逐款抽检）。这**不等于 7 款都已逐台验证**；
   若个别机型固件行为不同，请用 `customCgi` / `customVisca` 适配并把固件版本反馈给我们。
2. Gen-3 各参数**取值域未逐项枚举**（灵敏度、body_thresh、track_mode 其它值等），
   动作一律**原样透传、不钳制**，默认值 = 本机实测当前值；填写时以相机网页端能设的值为准。
3. `common.track_mode` 已知合法值 `tracking`，其它取值未验证；需要时用 `customCgi` 写入。
4. OSD 菜单导航字节未抓包，目前只有 Menu On/Off。
5. `factoryReset` 为危险动作，默认 `Confirm=No`。
6. `autoframe.zoom_thresh` 与 `tracking.top_control_thresh_level` 未单独做写入验证（前者已做成动作，后者可用 `customCgi`）。
