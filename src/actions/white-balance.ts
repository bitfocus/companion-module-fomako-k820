import { WB_MODES, cmd } from '../visca/commands.js'
import { build, dropdownField, opt, type ActionMap, type Spec } from './helpers.js'
import type { FoMaKoInstance } from '../instance.js'

type SimpleFn = (addr?: number) => number[]

const GAIN_GROUPS: { id: string; label: string; up: SimpleFn; down: SimpleFn; reset: SimpleFn }[] = [
	{ id: 'rGain', label: 'R Gain', up: cmd.rGainUp, down: cmd.rGainDown, reset: cmd.rGainReset },
	{ id: 'bGain', label: 'B Gain', up: cmd.bGainUp, down: cmd.bGainDown, reset: cmd.bGainReset },
]

export function whiteBalanceActions(inst: FoMaKoInstance): ActionMap {
	const specs: Record<string, Spec> = {
		wbMode: {
			name: 'White Balance Mode',
			options: [dropdownField('mode', 'Mode', [
				{ id: WB_MODES.auto, label: 'Auto' },
				{ id: WB_MODES.onePush, label: 'One Push' },
				{ id: WB_MODES.manual, label: 'Manual' },
				{ id: WB_MODES.k3000, label: '3000K' },
				{ id: WB_MODES.k3500, label: '3500K' },
				{ id: WB_MODES.k4000, label: '4000K' },
				{ id: WB_MODES.k4500, label: '4500K' },
				{ id: WB_MODES.k5000, label: '5000K' },
				{ id: WB_MODES.k5500, label: '5500K' },
				{ id: WB_MODES.k6000, label: '6000K' },
				{ id: WB_MODES.k6500, label: '6500K' },
				{ id: WB_MODES.k7000, label: '7000K' },
			], WB_MODES.auto)],
			run: (i, o) => i.sendVisca(cmd.wbMode(opt(o, 'mode', 0), i.address)),
		},
		wbOnePushTrigger: { name: 'One Push WB Trigger', run: (i) => i.sendVisca(cmd.wbOnePushTrigger(i.address)) },
		awbSensitivity: {
			name: 'AWB Sensitivity',
			options: [dropdownField('level', 'Level', [
				{ id: 0, label: 'Low' }, { id: 1, label: 'Normal' }, { id: 2, label: 'High' },
			], 1)],
			run: (i, o) => i.sendVisca(cmd.awbSensitivity(opt(o, 'level', 1) as 0 | 1 | 2, i.address)),
		},
	}

	for (const g of GAIN_GROUPS) {
		specs[`${g.id}Up`] = { name: `${g.label} Up`, run: (i) => i.sendVisca(g.up(i.address)) }
		specs[`${g.id}Down`] = { name: `${g.label} Down`, run: (i) => i.sendVisca(g.down(i.address)) }
		specs[`${g.id}Reset`] = { name: `${g.label} Reset`, run: (i) => i.sendVisca(g.reset(i.address)) }
	}

	return build(inst, specs)
}
