import { cmd } from '../visca/commands.js'
import { build, numberField, opt, type ActionMap, type Spec } from './helpers.js'
import { VariableId } from './actionid.js'
import type { FoMaKoInstance } from '../instance.js'

const presetField = numberField('preset', 'Preset number (0–254)', 0, 254, 0, 12)

export function presetActions(inst: FoMaKoInstance): ActionMap {
	const specs: Record<string, Spec> = {
		presetRecall: {
			name: 'Recall Preset',
			options: [presetField],
			run: (i, o) => {
				const n = opt(o, 'preset', 0)
				i.setVariable(VariableId.LastPreset, String(n))
				i.sendVisca(cmd.presetRecall(n, i.address))
			},
		},
		presetSet: {
			name: 'Save Preset',
			options: [presetField],
			run: (i, o) => i.sendVisca(cmd.presetSet(opt(o, 'preset', 0), i.address)),
		},
		presetClear: {
			name: 'Clear Preset',
			options: [presetField],
			run: (i, o) => i.sendVisca(cmd.presetClear(opt(o, 'preset', 0), i.address)),
		},
		presetSpeed: {
			name: 'Preset Drive Speed (1–10)',
			options: [numberField('speed', 'Speed', 1, 10, 5, 12)],
			run: (i, o) => i.sendVisca(cmd.presetSpeed(opt(o, 'speed', 5), i.address)),
		},
	}
	return build(inst, specs)
}
