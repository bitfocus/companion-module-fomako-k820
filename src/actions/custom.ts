import { assertViscaCommand, parseHex, toHex } from '../visca/bytes.js'
import { build, dropdownField, textField, opt, type ActionMap } from './helpers.js'
import type { FoMaKoInstance } from '../instance.js'

/**
 * 对标 PTZOptics 的 "Custom command"，并额外提供 "Custom CGI request"。
 * 客户遇到某条指令在自家固件上不生效时，不必等我们发版，自己填字节即可。
 */
export function customActions(inst: FoMaKoInstance): ActionMap {
	return build(inst, {
		customVisca: {
			name: 'Custom VISCA Command',
			options: [
				textField('bytes', 'VISCA bytes, e.g. 81 01 04 3F 02 00 FF', '81 01 04 3F 02 00 FF', 12),
			],
			run: (i, o) => {
				const bytes = parseHex(String(opt(o, 'bytes', '')))
				assertViscaCommand(bytes)
				i.log('info', `Custom VISCA: ${toHex(bytes)}`)
				i.sendVisca(bytes)
			},
		},
		customCgi: {
			name: 'Custom HTTP CGI Request',
			options: [
				textField('path', 'Path, e.g. /cgi-bin/param.cgi?getfulltrack', '/cgi-bin/param.cgi?getfulltrack', 12),
				dropdownField('method', 'Method', [{ id: 'GET', label: 'GET' }, { id: 'POST', label: 'POST' }], 'GET'),
				textField('body', 'POST body (form-urlencoded, optional)', '', 12),
			],
			run: async (i, o) => {
				const result = await i.cgi.custom(String(opt(o, 'path', '/')), opt(o, 'method', 'GET'), String(opt(o, 'body', '')) || undefined)
				i.log('info', `Custom CGI response: ${result.slice(0, 300)}`)
			},
		},
	})
}
