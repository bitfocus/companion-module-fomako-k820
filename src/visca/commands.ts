/**
 * VISCA 指令库 —— 严格对应《通用VISCA协议表20261110.xlsx》
 *
 * 来源：直接复用 D:\workbuddy\Stream Deck Plugin\plugin\src\visca\commands.ts
 *       （PTZ 插件 v1.0，2026-11-16 UV602 真机双向验证通过）。
 *       本文件是 FoMaKo Companion 模块与 Stream Deck 插件的**共用命令表**，
 *       任何一侧修 bug 都请同步改两份，避免两个生态行为漂移。
 *
 * 约定：
 *  - addr：摄像机地址位，默认 0x81（地址 1 + 8 = z0 应答 0x90）
 *  - 所有函数返回 number[]，可直接交给 ViscaClient 发送
 *  - 数值类参数统一用 nibble（每个字节高 4 位为 0）编码，与相机固件一致
 */

/** 默认摄像机地址：0x81 表示地址 1 */
export const DEFAULT_ADDRESS = 0x81;

/** 云台速度上限（来自 Pan-tiltMaxSpeedInq 实测：Pan 0x18 / Tilt 0x14） */
export const PAN_SPEED_MAX = 0x18;
export const TILT_SPEED_MAX = 0x14;

export const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, Math.round(v)));

/** 把一个整数编码成 count 个 nibble 字节，如 (0x0400, 3) -> [0x00,0x04,0x00] */
export function nibbles(value: number, count: number): number[] {
  const out: number[] = [];
  for (let i = count - 1; i >= 0; i--) out.push((value >> (i * 4)) & 0x0f);
  return out;
}

/** 组装一条 VISCA 指令：addr + body + FF */
export function packet(addr: number, body: number[]): number[] {
  return [addr, ...body, 0xff];
}

export type PTZDirection =
  | 'up' | 'down' | 'left' | 'right'
  | 'upLeft' | 'upRight' | 'downLeft' | 'downRight'
  | 'stop';

const DIRECTION_CODES: Record<PTZDirection, [number, number]> = {
  up: [0x03, 0x01],
  down: [0x03, 0x02],
  left: [0x01, 0x03],
  right: [0x02, 0x03],
  upLeft: [0x01, 0x01],
  upRight: [0x02, 0x01],
  downLeft: [0x01, 0x02],
  downRight: [0x02, 0x02],
  stop: [0x03, 0x03],
};

export type TrackingVariant = 'generic' | 'uv490';
export type TrackingMode = 'realtime' | 'zone';

/** 白平衡模式（pq 值，取自协议表右侧对照列） */
export const WB_MODES = {
  auto: 0x00,
  k3000: 0x01,
  k4000: 0x02,
  onePush: 0x03,
  k5000: 0x04,
  manual: 0x05,
  k6500: 0x06,
  k3500: 0x07,
  k4500: 0x08,
  k5500: 0x09,
  k6000: 0x0a,
  k7000: 0x0b,
} as const;

/** 曝光模式 */
export const AE_MODES = {
  fullAuto: 0x00,
  manual: 0x03,
  shutterPriority: 0x0a,
  irisPriority: 0x0b,
  bright: 0x0d,
} as const;

export const cmd = {
  /* ---------------- 5.2 设备控制 ---------------- */

  /** I/F Clear：清除命令队列 */
  ifClear: (addr = DEFAULT_ADDRESS) => packet(0x88, [0x01, 0x00, 0x01]),

  /** 电源 */
  powerOn: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x00, 0x02]),
  powerOff: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x00, 0x03]),

  /* ---------------- 云台 Pan/Tilt ---------------- */

  /**
   * 云台方向驱动（持续运动，需再发 stop 停止）
   * 8x 01 06 01 VV WW YY ZZ FF
   */
  panTiltDrive: (
    direction: PTZDirection,
    panSpeed = 0x0c,
    tiltSpeed = 0x0a,
    addr = DEFAULT_ADDRESS,
  ) => {
    const [yy, zz] = DIRECTION_CODES[direction];
    return packet(addr, [
      0x01, 0x06, 0x01,
      clamp(panSpeed, 0x01, PAN_SPEED_MAX),
      clamp(tiltSpeed, 0x01, TILT_SPEED_MAX),
      yy, zz,
    ]);
  },

  panTiltStop: (panSpeed = 0x0c, tiltSpeed = 0x0a, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x06, 0x01, clamp(panSpeed, 1, PAN_SPEED_MAX), clamp(tiltSpeed, 1, TILT_SPEED_MAX), 0x03, 0x03]),

  /** 绝对位置 8x 01 06 02 VV WW 0Y0Y0Y0Y 0Z0Z0Z0Z FF */
  panTiltAbsolute: (pan: number, tilt: number, panSpeed = 0x10, tiltSpeed = 0x10, addr = DEFAULT_ADDRESS) =>
    packet(addr, [
      0x01, 0x06, 0x02,
      clamp(panSpeed, 1, PAN_SPEED_MAX), clamp(tiltSpeed, 1, TILT_SPEED_MAX),
      ...nibbles(pan, 4), ...nibbles(tilt, 4),
    ]),

  /** 相对位置 8x 01 06 03 VV WW 0Y0Y0Y0Y 0Z0Z0Z0Z FF */
  panTiltRelative: (dPan: number, dTilt: number, panSpeed = 0x10, tiltSpeed = 0x10, addr = DEFAULT_ADDRESS) =>
    packet(addr, [
      0x01, 0x06, 0x03,
      clamp(panSpeed, 1, PAN_SPEED_MAX), clamp(tiltSpeed, 1, TILT_SPEED_MAX),
      ...nibbles(dPan, 4), ...nibbles(dTilt, 4),
    ]),

  /** 回中位 */
  home: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x06, 0x04]),
  /** 云台复位 */
  panTiltReset: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x06, 0x05]),

  /** 云台整体速度（0~10）8x 01 02 xx FF */
  panTiltSpeed: (speed: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x02, clamp(speed, 0, 10)]),

  /* ---------------- 变倍 Zoom ---------------- */

  zoomStop: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x07, 0x00]),
  /** 标准速度拉近 / 推远 */
  zoomTele: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x07, 0x02]),
  zoomWide: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x07, 0x03]),
  /** 变速变倍，speed 0..15 */
  zoomTeleVariable: (speed: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x07, 0x20 | (clamp(speed, 0, 15) & 0x0f)]),
  zoomWideVariable: (speed: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x07, 0x30 | (clamp(speed, 0, 15) & 0x0f)]),
  /** 直接变倍位置，max = 0x04000000 */
  zoomDirect: (position: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x47, ...nibbles(position, 4)]),
  /** 变倍速度 0~7 */
  zoomSpeed: (speed: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x07, clamp(speed, 0, 7)]),

  /* ---------------- 聚焦 Focus ---------------- */

  focusStop: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x08, 0x00]),
  focusFar: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x08, 0x02]),
  focusNear: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x08, 0x03]),
  focusFarVariable: (speed: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x08, 0x20 | (clamp(speed, 0, 15) & 0x0f)]),
  focusNearVariable: (speed: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x08, 0x30 | (clamp(speed, 0, 15) & 0x0f)]),
  focusDirect: (position: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x48, ...nibbles(position, 4)]),

  /** 聚焦模式：2 auto / 3 manual / 4 one-push */
  focusModeAuto: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x38, 0x02]),
  focusModeManual: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x38, 0x03]),
  focusModeOnePush: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x38, 0x04]),
  /** 聚焦速度 0~7 */
  focusSpeed: (speed: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x08, clamp(speed, 0, 7)]),

  /** 聚焦灵敏度：1 high / 2 normal / 3 low */
  afSensitivity: (level: 1 | 2 | 3, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x58, level]),
  /** 聚焦区域：0 top / 1 center / 2 bottom / 3 all */
  afZone: (zone: 0 | 1 | 2 | 3, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0xaa, zone]),

  /* ---------------- 预置位 Preset ---------------- */

  /** 调用预置位 8x 01 04 3F 02 pp FF */
  presetRecall: (index: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x3f, 0x02, clamp(index, 0, 254)]),
  /** 保存预置位 */
  presetSet: (index: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x3f, 0x01, clamp(index, 0, 254)]),
  /** 删除预置位 */
  presetClear: (index: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x3f, 0x00, clamp(index, 0, 254)]),
  /** 预置位调用速度 1~10 */
  presetSpeed: (speed: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x01, clamp(speed, 1, 10)]),

  /* ---------------- 曝光 Exposure ---------------- */

  aeMode: (mode: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x39, mode & 0xff]),
  shutterReset: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x0a, 0x00]),
  shutterUp: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x0a, 0x02]),
  shutterDown: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x0a, 0x03]),
  shutterDirect: (position: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x4a, 0x00, 0x00, ...nibbles(position, 2)]),

  irisReset: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x0b, 0x00]),
  irisUp: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x0b, 0x02]),
  irisDown: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x0b, 0x03]),
  irisDirect: (position: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x4b, 0x00, 0x00, ...nibbles(position, 2)]),

  /** 增益限制 0~3 */
  gainLimit: (level: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x2c, clamp(level, 0, 3)]),

  brightReset: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x0d, 0x00]),
  brightUp: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x0d, 0x02]),
  brightDown: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x0d, 0x03]),
  brightDirect: (position: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x4d, 0x00, 0x00, ...nibbles(position, 2)]),

  expCompOn: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x3e, 0x02]),
  expCompOff: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x3e, 0x03]),
  expCompReset: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x0e, 0x00]),
  expCompUp: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x0e, 0x02]),
  expCompDown: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x0e, 0x03]),
  /** 曝光补偿等级 0~14（对应 -7~+7） */
  expCompDirect: (level: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x4e, 0x00, 0x00, ...nibbles(clamp(level, 0, 14), 2)]),

  backlightOn: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x33, 0x02]),
  backlightOff: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x33, 0x03]),

  /** WDR 0~8 */
  wdrDirect: (level: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x51, 0x00, 0x00, 0x00, clamp(level, 0, 8)]),

  /* ---------------- 白平衡 White Balance ---------------- */

  wbMode: (mode: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x35, mode & 0xff]),
  /** One Push 触发（需先处于 One Push 模式） */
  wbOnePushTrigger: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x10, 0x05]),
  /** 白平衡灵敏度 0 low / 1 normal / 2 high */
  awbSensitivity: (level: 0 | 1 | 2, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0xa9, level]),
  rGainReset: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x03, 0x00]),
  rGainUp: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x03, 0x02]),
  rGainDown: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x03, 0x03]),
  bGainReset: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x04, 0x00]),
  bGainUp: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x04, 0x02]),
  bGainDown: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x04, 0x03]),

  /* ---------------- 图像 Image ---------------- */

  /** 锐度 0~15 */
  apertureDirect: (value: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x42, 0x00, 0x00, ...nibbles(clamp(value, 0, 15), 2)]),
  apertureReset: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x02, 0x00]),
  /** 黑白模式 0 彩色 / 4 黑白 */
  pictureEffect: (mode: 0 | 4, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x63, mode]),
  /** 饱和度 0~14 */
  saturationDirect: (value: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x49, 0x00, 0x00, 0x00, clamp(value, 0, 14)]),
  /** 亮度 0~14 */
  brightnessDirect: (value: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0xa1, 0x00, 0x00, ...nibbles(clamp(value, 0, 14), 2)]),
  /** 对比度 0~14 */
  contrastDirect: (value: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0xa2, 0x00, 0x00, ...nibbles(clamp(value, 0, 14), 2)]),
  /** 翻转：0 off / 1 H / 2 V / 3 HV */
  flip: (mode: 0 | 1 | 2 | 3, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0xa4, mode]),
  /** 抗闪烁 0 off / 1 50Hz / 2 60Hz */
  flicker: (mode: 0 | 1 | 2, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x23, mode]),
  /** 超低照度 */
  lowLightOn: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x2d, 0x01]),
  lowLightOff: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0x2d, 0x00]),
  /** 降噪 2D/3D 0~8，0 = OFF */
  nr2d: (level: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x53, clamp(level, 0, 8)]),
  nr3d: (level: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x54, clamp(level, 0, 8)]),
  /** 伽马 0 default / 1 0.45 / 2 0.50 / 3 0.55 / 4 0.63 */
  gamma: (mode: number, addr = DEFAULT_ADDRESS) =>
    packet(addr, [0x01, 0x04, 0x5b, clamp(mode, 0, 4)]),
  /** 电子变倍开关 */
  digitalZoomOn: (addr = DEFAULT_ADDRESS) => packet(addr, [0x0a, 0x01, 0x24, 0x02]),
  digitalZoomOff: (addr = DEFAULT_ADDRESS) => packet(addr, [0x0a, 0x01, 0x24, 0x03]),

  /* ---------------- 菜单 / 恢复出厂 ---------------- */

  menuOn: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x06, 0x06, 0x02]),
  menuOff: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x06, 0x06, 0x03]),
  factoryReset: (addr = DEFAULT_ADDRESS) => packet(addr, [0x01, 0x04, 0xa0, 0x10]),

  /* ---------------- AI 智能追踪 ---------------- */
  /**
   * 通用机型（UV430/420/570/480/602 等）：
   *   开 8x 0A 01 32 00 00 02 0m FF   关 8x 0A 01 32 00 00 03 00 FF
   *   m = 0 实时跟踪 / 1 区域跟踪
   * UV490D3 机型：8x 0A 01 32 00 00 00 0m FF  m = 0关/1实时/2舞台/3区域/4智能取景
   */
  trackingOn: (mode: TrackingMode = 'realtime', addr = DEFAULT_ADDRESS, variant: TrackingVariant = 'generic') =>
    variant === 'generic'
      ? packet(addr, [0x0a, 0x01, 0x32, 0x00, 0x00, 0x02, mode === 'zone' ? 0x01 : 0x00])
      : packet(addr, [0x0a, 0x01, 0x32, 0x00, 0x00, 0x00, mode === 'zone' ? 0x03 : 0x01]),
  trackingOff: (addr = DEFAULT_ADDRESS, variant: TrackingVariant = 'generic') =>
    variant === 'generic'
      ? packet(addr, [0x0a, 0x01, 0x32, 0x00, 0x00, 0x03, 0x00])
      : packet(addr, [0x0a, 0x01, 0x32, 0x00, 0x00, 0x00, 0x00]),
  /** 分段控制：智能取景 / 语音跟踪 / 跟踪模式（电影或平移） */
  trackingOptions: (
    opts: { smartFraming?: boolean; voiceTracking?: boolean; cinema?: boolean },
    addr = DEFAULT_ADDRESS,
  ) =>
    packet(addr, [
      0x0a, 0x01, 0x33, 0x00,
      opts.smartFraming ? 0x02 : 0x03,
      opts.voiceTracking ? 0x02 : 0x03,
      opts.cinema ? 0x02 : 0x01,
    ]),
  /** UV490D2 风格：0 F1关跟踪 / 1 F2开跟踪 / 2 F3切换模式 / 3 F4换人跟 */
  trackingControl: (action: 0 | 1 | 2 | 3, addr = DEFAULT_ADDRESS) =>
    [addr, 0x0a, 0x01, 0x40, action, 0xff],
  /** 老师/学生跟踪（教育机型） */
  teacherTracking: (on: boolean, addr = 0x81) => [addr, 0x0a, 0x08, 0x01, on ? 0x02 : 0x03, 0xff],

  /* ---------------- 5.3 查询 ---------------- */

  inquiry: {
    power: (addr = DEFAULT_ADDRESS) => packet(addr, [0x09, 0x04, 0x00]),
    version: (addr = DEFAULT_ADDRESS) => packet(addr, [0x09, 0x00, 0x02]),
    zoomPosition: (addr = DEFAULT_ADDRESS) => packet(addr, [0x09, 0x04, 0x47]),
    focusMode: (addr = DEFAULT_ADDRESS) => packet(addr, [0x09, 0x04, 0x38]),
    focusPosition: (addr = DEFAULT_ADDRESS) => packet(addr, [0x09, 0x04, 0x48]),
    wbMode: (addr = DEFAULT_ADDRESS) => packet(addr, [0x09, 0x04, 0x35]),
    aeMode: (addr = DEFAULT_ADDRESS) => packet(addr, [0x09, 0x04, 0x39]),
    presetLast: (addr = DEFAULT_ADDRESS) => packet(addr, [0x09, 0x04, 0x3f]),
    videoSystem: (addr = DEFAULT_ADDRESS) => packet(addr, [0x09, 0x06, 0x23]),
    panTiltMaxSpeed: (addr = DEFAULT_ADDRESS) => packet(addr, [0x09, 0x06, 0x11]),
    panTiltPosition: (addr = DEFAULT_ADDRESS) => packet(addr, [0x09, 0x06, 0x12]),
    menuMode: (addr = DEFAULT_ADDRESS) => packet(addr, [0x09, 0x06, 0x06]),
    flip: (addr = DEFAULT_ADDRESS) => packet(addr, [0x09, 0x04, 0xa4]),
    saturation: (addr = DEFAULT_ADDRESS) => packet(addr, [0x09, 0x04, 0x49]),
  },
};

export const toHex = (bytes: number[]): string =>
  bytes.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
