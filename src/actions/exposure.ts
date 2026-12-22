import { AE_MODES, cmd } from '../visca/commands.js'
import { build, dropdownField, numberField, opt, type ActionMap, type Spec } from './helpers.js'
import type { FoMaKoInstance } from '../instance.js'

type SimpleFn = (addr?: number) => number[]
type DirectFn = (value: number, addr?: number) => number[]

interface StepGroup {
	id: string
	label: string
	up: SimpleFn
	down: SimpleFn
	reset: SimpleFn
	direct?: DirectFn
	max: number
}

const GROUPS: StepGroup[] = [
	{ id: 'shutter', label: 'Shutter', up: cmd.shutterUp, down: cmd.shutterDown, reset: cmd.shutterReset, direct: cmd.shutterDirect, max: 0xffff },
	{ id: 'iris', label: 'Iris', up: cmd.irisUp, down: cmd.irisDown, reset: cmd.irisReset, direct: cmd.irisDirect, max: 0xffff },
	{ id: 'bright', label: 'Brightness (AE bright mode)', up: cmd.brightUp, down: cmd.brightDown, reset: cmd.brightReset, direct: cmd.brightDirect, max: 0xffff },
	{ id: 'expComp', label: 'Exposure Compensation', up: cmd.expCompUp, down: cmd.expCompDown, reset: cmd.expCompReset, direct: cmd.expCompDirect, max: 14 },
]

export function exposureActions(inst: FoMaKoInstance): ActionMap {
	const specs: Record<string, Spec> = {}

	for (const g of GROUPS) {
		specs[`${g.id}Up`] = { name: `${g.label} Up`, run: (i) => i.sendVisca(g.up(i.address)) }
		specs[`${g.id}Down`] = { name: `${g.label} Down`, run: (i) => i.sendVisca(g.down(i.address)) }
		specs[`${g.id}Reset`] = { name: `${g.label} Reset`, run: (i) => i.sendVisca(g.reset(i.address)) }
		if (g.direct) {
			const direct = g.direct
			specs[`${g.id}Direct`] = {
				name: `Set ${g.label} (direct)`,
				options: [numberField('value', `Value (0–${g.max})`, 0, g.max, 0, 12)],
				run: (i, o) => i.sendVisca(direct(opt(o, 'value', 0), i.address)),
			}
		}
	}

	specs.exposureMode = {
		name: 'Exposure Mode',
		options: [dropdownField('mode', 'Mode', [
			{ id: AE_MODES.fullAuto, label: 'Full Auto' },
			{ id: AE_MODES.manual, label: 'Manual' },
			{ id: AE_MODES.shutterPriority, label: 'Shutter Priority (SAE)' },
			{ id: AE_MODES.irisPriority, label: 'Iris Priority (AAE)' },
			{ id: AE_MODES.bright, label: 'Bright' },
		], AE_MODES.fullAuto)],
		run: (i, o) => i.sendVisca(cmd.aeMode(opt(o, 'mode', 0), i.address)),
	}
	specs.gainLimit = {
		name: 'Gain Limit (0–3)',
		options: [numberField('level', 'Level', 0, 3, 0, 12)],
		run: (i, o) => i.sendVisca(cmd.gainLimit(opt(o, 'level', 0), i.address)),
	}
	specs.expCompOn = { name: 'Exposure Compensation On', run: (i) => i.sendVisca(cmd.expCompOn(i.address)) }
	specs.expCompOff = { name: 'Exposure Compensation Off', run: (i) => i.sendVisca(cmd.expCompOff(i.address)) }
	specs.backlightOn = { name: 'Backlight Compensation On', run: (i) => i.sendVisca(cmd.backlightOn(i.address)) }
	specs.backlightOff = { name: 'Backlight Compensation Off', run: (i) => i.sendVisca(cmd.backlightOff(i.address)) }
	specs.wdr = {
		name: 'WDR Level (0–8)',
		options: [numberField('level', 'Level', 0, 8, 0, 12)],
		run: (i, o) => i.sendVisca(cmd.wdrDirect(opt(o, 'level', 0), i.address)),
	}

	return build(inst, specs)
}
