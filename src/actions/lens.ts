import { cmd } from '../visca/commands.js'
import { build, dropdownField, numberField, opt, type ActionMap, type Spec } from './helpers.js'
import type { FoMaKoInstance } from '../instance.js'

const focusModes = [
	{ id: 0x02, label: 'Auto' },
	{ id: 0x03, label: 'Manual' },
	{ id: 0x04, label: 'One Push' },
]

export function lensActions(inst: FoMaKoInstance): ActionMap {
	const specs: Record<string, Spec> = {
		zoomIn: { name: 'Zoom In (Tele)', run: (i) => i.sendVisca(cmd.zoomTele(i.address)) },
		zoomOut: { name: 'Zoom Out (Wide)', run: (i) => i.sendVisca(cmd.zoomWide(i.address)) },
		zoomStop: { name: 'Zoom Stop', run: (i) => i.sendVisca(cmd.zoomStop(i.address)) },
		zoomInVariable: {
			name: 'Zoom In (variable speed 0–15)',
			options: [numberField('speed', 'Speed', 0, 15, 8)],
			run: (i, o) => i.sendVisca(cmd.zoomTeleVariable(opt(o, 'speed', 8), i.address)),
		},
		zoomOutVariable: {
			name: 'Zoom Out (variable speed 0–15)',
			options: [numberField('speed', 'Speed', 0, 15, 8)],
			run: (i, o) => i.sendVisca(cmd.zoomWideVariable(opt(o, 'speed', 8), i.address)),
		},
		zoomDirect: {
			name: 'Set Zoom Position (direct)',
			options: [numberField('position', 'Position (0–0x4000)', 0, 0x4000, 0)],
			run: (i, o) => i.sendVisca(cmd.zoomDirect(opt(o, 'position', 0), i.address)),
		},
		zoomSpeed: {
			name: 'Set Zoom Speed (0–7)',
			options: [numberField('speed', 'Speed', 0, 7, 3)],
			run: (i, o) => i.sendVisca(cmd.zoomSpeed(opt(o, 'speed', 3), i.address)),
		},

		focusNear: { name: 'Focus Near', run: (i) => i.sendVisca(cmd.focusNear(i.address)) },
		focusFar: { name: 'Focus Far', run: (i) => i.sendVisca(cmd.focusFar(i.address)) },
		focusStop: { name: 'Focus Stop', run: (i) => i.sendVisca(cmd.focusStop(i.address)) },
		focusNearVariable: {
			name: 'Focus Near (variable speed 0–15)',
			options: [numberField('speed', 'Speed', 0, 15, 8)],
			run: (i, o) => i.sendVisca(cmd.focusNearVariable(opt(o, 'speed', 8), i.address)),
		},
		focusFarVariable: {
			name: 'Focus Far (variable speed 0–15)',
			options: [numberField('speed', 'Speed', 0, 15, 8)],
			run: (i, o) => i.sendVisca(cmd.focusFarVariable(opt(o, 'speed', 8), i.address)),
		},
		focusMode: {
			name: 'Focus Mode',
			options: [dropdownField('mode', 'Mode', focusModes, 0x02)],
			run: (i, o) => {
				const mode = opt(o, 'mode', 0x02)
				const bytes = mode === 0x03 ? cmd.focusModeManual(i.address) : mode === 0x04 ? cmd.focusModeOnePush(i.address) : cmd.focusModeAuto(i.address)
				i.sendVisca(bytes)
			},
		},
		focusOnePush: { name: 'One Push AF', run: (i) => i.sendVisca(cmd.focusModeOnePush(i.address)) },
		focusDirect: {
			name: 'Set Focus Position (direct)',
			options: [numberField('position', 'Position', 0, 0xffff, 0)],
			run: (i, o) => i.sendVisca(cmd.focusDirect(opt(o, 'position', 0), i.address)),
		},
		focusSpeed: {
			name: 'Set Focus Speed (0–7)',
			options: [numberField('speed', 'Speed', 0, 7, 3)],
			run: (i, o) => i.sendVisca(cmd.focusSpeed(opt(o, 'speed', 3), i.address)),
		},
		afSensitivity: {
			name: 'AF Sensitivity',
			options: [dropdownField('level', 'Level', [{ id: 1, label: 'High' }, { id: 2, label: 'Normal' }, { id: 3, label: 'Low' }], 2)],
			run: (i, o) => i.sendVisca(cmd.afSensitivity(opt(o, 'level', 2) as 1 | 2 | 3, i.address)),
		},
		afZone: {
			name: 'AF Zone',
			options: [
				dropdownField('zone', 'Zone', [
					{ id: 0, label: 'Top' }, { id: 1, label: 'Center' }, { id: 2, label: 'Bottom' }, { id: 3, label: 'All' },
				], 3),
			],
			run: (i, o) => i.sendVisca(cmd.afZone(opt(o, 'zone', 3) as 0 | 1 | 2 | 3, i.address)),
		},
	}

	return build(inst, specs)
}
