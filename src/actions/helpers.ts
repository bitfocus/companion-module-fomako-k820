import type { CompanionActionDefinition } from '@companion-module/base'
import type { FoMaKoInstance } from '../instance.js'

export type ActionMap = Record<string, CompanionActionDefinition>
export type Opts = Record<string, any>

export interface Spec {
	name: string
	/** Companion 动作下拉里显示的说明文字（可选）。 */
	description?: string
	options?: any[]
	run: (inst: FoMaKoInstance, o: Opts) => void | Promise<void>
}

/** 把一张动作定义表批量转换成 CompanionActionDefinitions。 */
export function build(inst: FoMaKoInstance, specs: Record<string, Spec>): ActionMap {
	const map: ActionMap = {}
	for (const [id, spec] of Object.entries(specs)) {
		const def: any = {
			name: spec.name,
			options: spec.options ?? [],
			callback: async (action: any) => {
				try {
					await spec.run(inst, (action.options ?? {}) as Opts)
				} catch (err) {
					inst.log('error', `${spec.name}: ${(err as Error).message}`)
				}
			},
		}
		if (spec.description) def.description = spec.description
		map[id] = def
	}
	return map
}

/**
 * 读取动作选项。Companion 传来的 options 是运行时的动态值，
 * 这里统一返回 any，避免字面量默认值（如 'off'）被推断成唯一类型后
 * 与 'on' 比较触发 TS2367。调用处需要窄类型时自行 as。
 */
export const opt = (o: Opts, key: string, fallback: any): any => o[key] ?? fallback

export const dropdownField = (
	id: string,
	label: string,
	choices: { id: string | number; label: string }[],
	defaultValue: string | number,
	width = 6,
) => ({ type: 'dropdown', id, label, width, default: defaultValue, choices }) as const

export const numberField = (
	id: string,
	label: string,
	min: number,
	max: number,
	defaultValue: number,
	width = 6,
) => ({ type: 'number', id, label, width, min, max, default: defaultValue }) as const

export const textField = (id: string, label: string, defaultValue = '', width = 12) =>
	({ type: 'textinput', id, label, width, default: defaultValue }) as const

/** 云台速度选项：Companion 里用 1–24 / 1–20 的 VISCA 原生档位。 */
export const panSpeedField = numberField('panSpeed', 'Pan speed (1–24)', 1, 24, 12)
export const tiltSpeedField = numberField('tiltSpeed', 'Tilt speed (1–20)', 1, 20, 10)
export const ptSpeedOptions = [panSpeedField, tiltSpeedField]
