import { cmd } from '../visca/commands.js'
import { build, dropdownField, opt, type ActionMap } from './helpers.js'
import type { FoMaKoInstance } from '../instance.js'

export function systemActions(inst: FoMaKoInstance): ActionMap {
	return build(inst, {
		power: {
			name: 'Power Camera',
			options: [dropdownField('state', 'State', [
				{ id: 'on', label: 'On' }, { id: 'off', label: 'Off' }, { id: 'toggle', label: 'Toggle' },
			], 'on')],
			run: (i, o) => {
				const state = opt(o, 'state', 'on')
				const on = state === 'on' || (state === 'toggle' && !i.powerState)
				i.setPower(on)
			},
		},
		menuOn: { name: 'OSD Menu On', run: (i) => i.sendVisca(cmd.menuOn(i.address)) },
		menuOff: { name: 'OSD Menu Off', run: (i) => i.sendVisca(cmd.menuOff(i.address)) },
		factoryReset: {
			name: 'Factory Reset (DANGEROUS)',
			options: [dropdownField('confirm', 'Confirm', [{ id: 'no', label: 'No' }, { id: 'yes', label: 'Yes, reset' }], 'no')],
			run: (i, o) => {
				if (opt(o, 'confirm', 'no') !== 'yes') {
					i.log('warn', 'Factory reset 被取消：需把 Confirm 设为 Yes')
					return
				}
				i.sendVisca(cmd.factoryReset(i.address))
			},
		},
		refreshStatus: {
			name: 'Refresh Camera Status (variables + feedbacks)',
			run: (i) => i.refreshStatus(),
		},
	})
}
