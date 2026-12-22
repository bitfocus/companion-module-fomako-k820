/**
 * FoMaKo K820 系列机型清单（7 款）。
 *
 * 数据来源：docs/新机型插件快速接入SOP.md 第 1 节、K820 Stream Deck 插件工程。
 * 真机依据：docs/真机实测报告-2026-11-20.md（K820 / VX752A / G50.MG，192.168.3.184）。
 *
 * 本模块**只服务 K820 系列**：AI 跟踪固定走 B 类 HTTP CGI（参数在 URL query），
 * 实测免认证，状态查询用 getfulltrack。
 * K30NS 系列请使用独立模块 companion-module-fomako-k30ns。
 *
 * ✅ 用户 2026-11-20 决定：B 类不再测试，7 款全部以本机 K820 实测参数为基线定稿。
 *    这是「以单台实测为全系列基线」的明确决策，不等于 7 款都已逐台验证；
 *    个别机型固件行为不同时可用 customCgi / customVisca 自救。
 */

export type TrackingType = 'B'
export type Family = 'K820'

export interface ModelInfo {
	id: string
	label: string
	family: Family
	tracking: TrackingType
	protocol: 'udp' | 'tcp'
	port: number
}

const K820_MODELS = ['K820', 'K820N', 'K820S', 'K20', 'KN20', 'K30', 'KN30']

function build(list: string[]): ModelInfo[] {
	return list.map((label) => ({
		id: `k820-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
		label: `FoMaKo ${label}`,
		family: 'K820' as Family,
		tracking: 'B' as TrackingType,
		protocol: 'tcp' as const,
		port: 5678,
	}))
}

export const MODELS: ModelInfo[] = build(K820_MODELS)

export const DEFAULT_MODEL_ID = MODELS[0].id

export function modelChoices(): { id: string; label: string }[] {
	return MODELS.map((m) => ({ id: m.id, label: m.label }))
}

export function resolveModel(id: string | undefined): ModelInfo {
	return MODELS.find((m) => m.id === id) ?? MODELS[0]
}

export const TRACKING_LABEL = 'B · HTTP CGI (postfulltrack, query) · Gen-3 AI tracking'
