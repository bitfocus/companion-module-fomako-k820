import type { FoMaKoConfig } from '../config.js'
import type { LogFn } from '../visca/client.js'

/**
 * K820 系列 HTTP CGI 通道 —— AI 跟踪 + Gen-3 参数。
 *
 * 真机实测（2026-11-20，K820 / VX752A / G50.MG，192.168.3.184）：
 *  - 开关：POST /cgi-bin/param.cgi?postfulltrack&common.track=1|0
 *    应答 {"Response":{"Result":"Success"}}，状态 0→1 / 1→0 生效。
 *  - 状态：GET /cgi-bin/param.cgi?getfulltrack → common.track="0|1"
 *  - 认证：网页根路径返回 401，但 **CGI 完全免认证**（带不带 Basic 都 Success）。
 *    保留 Basic 头无害；不能因为 root 401 就判定连接失败。
 *  - GET 写法返回 404，不可用；参数必须放在 URL query（B 通道）。
 *    （实测这台 K820 的 POST form-body 写法也生效，但统一用 query 与现有插件一致。）
 *  - Gen-3 参数：同一个 postfulltrack 接口，&<key>=<value> 逐项写入；
 *    10 个参数已用「写回原值」无损验证全部返回 Success（见 docs/真机实测报告-2026-11-20.md 第 4 节）。
 */
export class CgiClient {
	constructor(private cfg: FoMaKoConfig, private log: LogFn) {}

	private get base(): string {
		return `http://${this.cfg.host}`
	}

	private get auth(): string {
		return 'Basic ' + Buffer.from(`${this.cfg.httpUser}:${this.cfg.httpPassword}`).toString('base64')
	}

	private async request(path: string, method: 'GET' | 'POST' = 'GET', body?: string): Promise<string> {
		const headers: Record<string, string> = { Authorization: this.auth }
		if (body) headers['Content-Type'] = 'application/x-www-form-urlencoded'
		const controller = new AbortController()
		const timer = setTimeout(() => controller.abort(), 3000)
		try {
			const res = await fetch(this.base + path, {
				method,
				headers,
				body,
				signal: controller.signal,
			})
			const text = await res.text()
			if (this.cfg.debugLogging) this.log('debug', `CGI ${method} ${path} -> ${res.status} ${text.slice(0, 200)}`)
			if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 120)}`)
			return text
		} finally {
			clearTimeout(timer)
		}
	}

	/** 打开 / 关闭 AI 跟踪（B 通道：参数在 URL query）。 */
	async setTracking(on: boolean): Promise<string> {
		return this.request(`/cgi-bin/param.cgi?postfulltrack&common.track=${on ? '1' : '0'}`, 'POST')
	}

	/** 写入任一 Gen-3 参数，值原样透传（取值域尚未全部确认，不做钳制）。 */
	async setParam(key: string, value: string): Promise<string> {
		if (!/^[a-z][a-z0-9_.]*$/i.test(key)) throw new Error(`非法参数名: ${key}`)
		return this.request(`/cgi-bin/param.cgi?postfulltrack&${encodeURIComponent(key)}=${encodeURIComponent(value)}`, 'POST')
	}

	/** 查询跟踪状态。返回 null 表示读取失败。 */
	async getTracking(): Promise<boolean | null> {
		try {
			const text = await this.request('/cgi-bin/param.cgi?getfulltrack')
			const match = /common\.track\s*=\s*"?([01])"?/.exec(text)
			return match ? match[1] === '1' : null
		} catch (err) {
			this.log('warn', `读取跟踪状态失败: ${(err as Error).message}`)
			return null
		}
	}

	/** 读取完整 Gen-3 参数表（供排障 / Custom CGI 参考）。 */
	async getTrackingParams(): Promise<string> {
		return this.request('/cgi-bin/param.cgi?getfulltrack')
	}

	/** 自定义 CGI 请求：客户遇到未覆盖的参数可自行填写，无需等发版。 */
	async custom(path: string, method: 'GET' | 'POST', body?: string): Promise<string> {
		if (!path.startsWith('/')) throw new Error('路径必须以 / 开头')
		return this.request(path, method, body)
	}
}
