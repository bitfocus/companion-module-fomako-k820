import { build, dropdownField, textField, opt, type ActionMap } from './helpers.js'
import type { FoMaKoInstance } from '../instance.js'

const onOff = [
	{ id: '1', label: 'On / Enable' },
	{ id: '0', label: 'Off / Disable' },
]

/**
 * ★ K820 系列差异化核心：AI 跟踪走 HTTP CGI（B 通道）+ Gen-3 参数。
 *
 * 真机实测（K820 / VX752A / G50.MG，192.168.3.184）：
 *  - 开关：POST /cgi-bin/param.cgi?postfulltrack&common.track=1|0（免认证，GET 会 404）
 *  - 状态：GET /cgi-bin/param.cgi?getfulltrack → common.track="0|1"
 *  - 下列 Gen-3 参数名全部来自 getfulltrack 原文，并已用「写回原值」无损验证可写
 *    （见 docs/真机实测报告-2026-11-20.md 第 4 节）。
 *
 * ✅ 用户 2026-11-20 决定：7 款机型全部以本机 K820 参数为基线定稿，不再逐款抽检、
 *    也不再补抓取值域。动作一律用文本**原样透传**、不做钳制；默认值 = 本机实测当前值，
 *    填写时以相机网页端能设置的值为准。
 */
export function trackingActions(inst: FoMaKoInstance): ActionMap {
	const param = (id: string, name: string, key: string, defaultValue: string, hint: string) => ({
		name,
		options: [textField('value', `${key} · ${hint}`, defaultValue, 12)],
		run: (i: FoMaKoInstance, o: Record<string, any>) => i.setGen3Param(key, String(opt(o, 'value', defaultValue))),
	})

	return build(inst, {
		trackingOn: {
			name: 'AI Tracking On (HTTP CGI)',
			run: (i) => i.setTracking(true),
		},
		trackingOff: {
			name: 'AI Tracking Off (HTTP CGI)',
			run: (i) => i.setTracking(false),
		},
		trackingToggle: {
			name: 'AI Tracking Toggle (HTTP CGI)',
			run: (i) => i.setTracking(!i.trackingState),
		},
		refreshTrackingStatus: {
			name: 'Refresh AI Tracking Status (HTTP getfulltrack)',
			description: 'Reads common.track from the camera and updates variables / feedbacks.',
			run: (i) => i.refreshTracking(),
		},

		/* ---------- Gen-3 AI tracking parameters (verified on real hardware) ---------- */
		trackingSensitivity: param(
			'trackingSensitivity',
			'Gen-3 · Tracking Sensitivity (tracking.sensitivity_thresh_level)',
			'tracking.sensitivity_thresh_level', '0', 'observed default 0; passthrough - use values available in camera web UI',
		),
		trackingBodyThreshold: param(
			'trackingBodyThreshold',
			'Gen-3 · Body / Target Size Threshold (tracking.body_thresh)',
			'tracking.body_thresh', '80', 'observed default 80; passthrough - use values available in camera web UI',
		),
		trackingBodyMode: param(
			'trackingBodyMode',
			'Gen-3 · Body Mode (tracking.body_mode)',
			'tracking.body_mode', '0', 'observed default 0; passthrough - use values available in camera web UI',
		),
		trackingReturnPresetTime: param(
			'trackingReturnPresetTime',
			'Gen-3 · Return-to-preset Delay (tracking.return_preset_time, seconds)',
			'tracking.return_preset_time', '6', 'observed default 6; passthrough - use values available in camera web UI',
		),
		trackingReturnPreset: param(
			'trackingReturnPreset',
			'Gen-3 · Return Preset Number (tracking.preset, -1 = disabled)',
			'tracking.preset', '-1', 'observed default -1',
		),
		trackingStopDirection: param(
			'trackingStopDirection',
			'Gen-3 · Stop Direction (tracking.stop_direction)',
			'tracking.stop_direction', 'median', '"median" from K820; passthrough - use values available in camera web UI',
		),
		trackingFrameZoomThreshold: param(
			'trackingFrameZoomThreshold',
			'Gen-3 · Auto-frame Zoom Threshold (autoframe.zoom_thresh)',
			'autoframe.zoom_thresh', '360.0', 'observed default 360.0',
		),
		trackingCommonMode: param(
			'trackingCommonMode',
			'Gen-3 · Tracking Mode (common.track_mode)',
			'common.track_mode', 'tracking', '"tracking" from K820; passthrough - use values available in camera web UI',
		),
		trackingAutoZoom: {
			name: 'Gen-3 · Auto Zoom (tracking.auto_zoom)',
			options: [dropdownField('value', 'Auto zoom', onOff, '1')],
			run: (i, o) => i.setGen3Param('tracking.auto_zoom', String(opt(o, 'value', '1'))),
		},
		trackingAutoTilt: {
			name: 'Gen-3 · Auto Tilt (tracking.auto_tilt)',
			options: [dropdownField('value', 'Auto tilt', onOff, '1')],
			run: (i, o) => i.setGen3Param('tracking.auto_tilt', String(opt(o, 'value', '1'))),
		},
	})
}
