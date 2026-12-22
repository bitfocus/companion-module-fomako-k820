import { Regex, type SomeCompanionConfigField } from '@companion-module/base'
import { DEFAULT_MODEL_ID, modelChoices, resolveModel } from './models.js'

/** K820 系列连接配置。CGI 实测免认证，账号密码仅作兼容保留。 */
export interface FoMaKoConfig {
	host: string
	port: number
	protocol: 'udp' | 'tcp'
	address: number
	model: string
	httpUser: string
	httpPassword: string
	pollInterval: number
	debugLogging: boolean
}

export function defaultConfig(): FoMaKoConfig {
	return {
		host: '',
		port: 5678,
		protocol: 'tcp',
		address: 0x81,
		model: DEFAULT_MODEL_ID,
		httpUser: 'admin',
		httpPassword: 'admin',
		pollInterval: 5,
		debugLogging: false,
	}
}

/** 把 Companion 传来的（可能缺字段、类型不对的）配置收敛成强类型。 */
export function validateConfig(raw: Record<string, unknown>): FoMaKoConfig {
	const d = defaultConfig()
	const model = resolveModel(typeof raw.model === 'string' ? raw.model : undefined)
	return {
		host: typeof raw.host === 'string' ? raw.host.trim() : '',
		port: Number.isFinite(Number(raw.port)) && Number(raw.port) > 0 ? Number(raw.port) : model.port,
		protocol: raw.protocol === 'udp' ? 'udp' : 'tcp',
		address: Number.isFinite(Number(raw.address)) ? Number(raw.address) : d.address,
		model: model.id,
		httpUser: typeof raw.httpUser === 'string' ? raw.httpUser : d.httpUser,
		httpPassword: typeof raw.httpPassword === 'string' ? raw.httpPassword : d.httpPassword,
		pollInterval: Number.isFinite(Number(raw.pollInterval)) ? Math.max(0, Number(raw.pollInterval)) : d.pollInterval,
		debugLogging: Boolean(raw.debugLogging),
	}
}

export function getConfigFields(): SomeCompanionConfigField[] {
	return [
		{
			type: 'static-text',
			id: 'info',
			width: 12,
			label: 'Information',
			value:
				'FoMaKo K820 Series (7 models) — VISCA over IP + HTTP CGI AI tracking. ' +
				'TCP 5678 (raw VISCA, recommended) and UDP 52381 (Sony VISCA over IP) are BOTH supported. ' +
				'AI tracking uses POST /cgi-bin/param.cgi?postfulltrack&... (verified auth-free on K820 / VX752A). ' +
				'One connection = one camera. For K30NS series cameras, add the separate "FoMaKo K30NS Series" module instead.',
		},
		{ type: 'textinput', id: 'host', label: 'Camera IP', width: 6, default: '', regex: Regex.IP, required: true },
		{ type: 'textinput', id: 'port', label: 'VISCA port', width: 6, default: '5678', regex: Regex.PORT, required: true },
		{
			type: 'dropdown',
			id: 'protocol',
			label: 'Transport',
			width: 6,
			default: 'tcp',
			choices: [
				{ id: 'tcp', label: 'TCP 5678 · raw VISCA (recommended)' },
				{ id: 'udp', label: 'UDP 52381 · Sony VISCA over IP' },
			],
		},
		{
			type: 'dropdown',
			id: 'address',
			label: 'VISCA address',
			width: 6,
			default: 0x81,
			choices: [1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: 0x80 + n, label: `0x${(0x80 + n).toString(16).toUpperCase()} (camera ${n})` })),
		},
		{ type: 'dropdown', id: 'model', label: 'Camera model (7)', width: 12, default: DEFAULT_MODEL_ID, choices: modelChoices() },
		{
			type: 'static-text',
			id: 'httpInfo',
			width: 12,
			label: 'HTTP CGI',
			value: 'Tracking CGI is auth-free on tested firmware (root path returns 401, but /cgi-bin/param.cgi works without login). Credentials below are kept for compatibility / custom CGI only.',
		},
		{ type: 'textinput', id: 'httpUser', label: 'HTTP user (optional)', width: 6, default: 'admin' },
		{ type: 'textinput', id: 'httpPassword', label: 'HTTP password (optional)', width: 6, default: 'admin' },
		{
			type: 'number',
			id: 'pollInterval',
			label: 'Status poll interval (seconds, 0 = off)',
			width: 6,
			default: 5,
			min: 0,
			max: 120,
		},
		{
			type: 'checkbox',
			id: 'debugLogging',
			label: 'Log raw VISCA / CGI bytes for troubleshooting',
			width: 6,
			default: false,
		},
	]
}
