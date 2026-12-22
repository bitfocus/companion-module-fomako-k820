import { cmd, type PTZDirection } from '../visca/commands.js'
import { build, dropdownField, numberField, opt, ptSpeedOptions, type ActionMap, type Spec } from './helpers.js'
import type { FoMaKoInstance } from '../instance.js'

const DIRECTIONS: Record<string, [string, PTZDirection]> = {
	panLeft: ['Pan Left', 'left'],
	panRight: ['Pan Right', 'right'],
	tiltUp: ['Tilt Up', 'up'],
	tiltDown: ['Tilt Down', 'down'],
	upLeft: ['Up Left', 'upLeft'],
	upRight: ['Up Right', 'upRight'],
	downLeft: ['Down Left', 'downLeft'],
	downRight: ['Down Right', 'downRight'],
}

export function panTiltActions(inst: FoMaKoInstance): ActionMap {
	const specs: Record<string, Spec> = {}

	for (const [id, [label, dir]] of Object.entries(DIRECTIONS)) {
		specs[id] = {
			name: label,
			options: [...ptSpeedOptions],
			run: (i, o) => i.sendVisca(cmd.panTiltDrive(dir, opt(o, 'panSpeed', 12), opt(o, 'tiltSpeed', 10), i.address)),
		}
	}

	specs.stop = {
		name: 'P/T Stop',
		options: [...ptSpeedOptions],
		run: (i, o) => i.sendVisca(cmd.panTiltStop(opt(o, 'panSpeed', 12), opt(o, 'tiltSpeed', 10), i.address)),
	}
	specs.home = { name: 'P/T Home', run: (i) => i.sendVisca(cmd.home(i.address)) }
	specs.reset = { name: 'P/T Reset / Recalibrate', run: (i) => i.sendVisca(cmd.panTiltReset(i.address)) }
	specs.setSpeed = {
		name: 'P/T Speed (0–10, global)',
		options: [numberField('speed', 'Speed', 0, 10, 5)],
		run: (i, o) => i.sendVisca(cmd.panTiltSpeed(opt(o, 'speed', 5), i.address)),
	}
	specs.absolutePosition = {
		name: 'Move to Absolute Position',
		options: [
			numberField('pan', 'Pan position', -99999, 99999, 0),
			numberField('tilt', 'Tilt position', -99999, 99999, 0),
			numberField('panSpeed', 'Pan speed (1–24)', 1, 24, 16),
			numberField('tiltSpeed', 'Tilt speed (1–20)', 1, 20, 16),
		],
		run: (i, o) =>
			i.sendVisca(cmd.panTiltAbsolute(opt(o, 'pan', 0), opt(o, 'tilt', 0), opt(o, 'panSpeed', 16), opt(o, 'tiltSpeed', 16), i.address)),
	}
	specs.relativePosition = {
		name: 'Move by Relative Offset',
		options: [
			numberField('dPan', 'Pan offset', -99999, 99999, 0),
			numberField('dTilt', 'Tilt offset', -99999, 99999, 0),
			numberField('panSpeed', 'Pan speed (1–24)', 1, 24, 16),
			numberField('tiltSpeed', 'Tilt speed (1–20)', 1, 20, 16),
		],
		run: (i, o) =>
			i.sendVisca(cmd.panTiltRelative(opt(o, 'dPan', 0), opt(o, 'dTilt', 0), opt(o, 'panSpeed', 16), opt(o, 'tiltSpeed', 16), i.address)),
	}
	specs.ifClear = {
		name: 'Clear Command Queue (I/F Clear)',
		run: (i) => i.sendVisca(cmd.ifClear()),
	}

	return build(inst, specs)
}
