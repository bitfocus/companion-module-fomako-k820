import { InstanceBase, InstanceStatus, type SomeCompanionConfigField } from '@companion-module/base'
import { getActions } from './actions/actions.js'
import { FeedbackId, VariableId } from './actions/actionid.js'
import { defaultConfig, getConfigFields, validateConfig, type FoMaKoConfig } from './config.js'
import { getFeedbacks } from './feedbacks.js'
import { CgiClient } from './http/cgi.js'
import { resolveModel } from './models.js'
import { getPresets } from './presets.js'
import { cmd } from './visca/commands.js'
import { ViscaClient, type LogFn } from './visca/client.js'
import { getVariableDefinitions } from './variables.js'
import { parseNibble, toHex } from './visca/bytes.js'

export class FoMaKoInstance extends InstanceBase<FoMaKoConfig> {
	private cfg: FoMaKoConfig = defaultConfig()
	private visca!: ViscaClient
	public cgi!: CgiClient
	private pollTimer?: NodeJS.Timeout

	public trackingState = false
	public powerState = false

	private readonly logFn: LogFn = (level, message) => this.log(level as any, message)

	get address(): number {
		return this.cfg.address
	}
	get viscaConnected(): boolean {
		return this.visca?.isConnected ?? false
	}

	async init(config: FoMaKoConfig): Promise<void> {
		this.cfg = validateConfig(config as unknown as Record<string, unknown>)
		this.visca = new ViscaClient(this.cfg, this.logFn)
		this.cgi = new CgiClient(this.cfg, this.logFn)

		this.updateStatus(InstanceStatus.Connecting)
		this.setActionDefinitions(getActions(this) as any)
		this.setFeedbackDefinitions(getFeedbacks(this) as any)
		this.setVariableDefinitions(getVariableDefinitions() as any)
		this.setPresetDefinitions(getPresets() as any)
		this.pushStaticVariables()
		this.startPolling()
		void this.testConnection()
	}

	getConfigFields(): SomeCompanionConfigField[] {
		return getConfigFields()
	}

	async configUpdated(config: FoMaKoConfig): Promise<void> {
		this.visca?.close()
		this.cfg = validateConfig(config as unknown as Record<string, unknown>)
		this.visca = new ViscaClient(this.cfg, this.logFn)
		this.cgi = new CgiClient(this.cfg, this.logFn)
		this.pushStaticVariables()
		this.startPolling()
		await this.testConnection()
	}

	async destroy(): Promise<void> {
		if (this.pollTimer) clearInterval(this.pollTimer)
		this.visca?.close()
	}

	/** 发送一条普通 VISCA 指令（等 Completion）。 */
	sendVisca(bytes: number[]): void {
		void this.visca.send(bytes).then(
			(frame) => {
				if (this.cfg.debugLogging) this.log('debug', `VISCA OK ${toHex(frame)}`)
				this.updateStatus(InstanceStatus.Ok)
			},
			(err) => this.log('error', `VISCA 失败: ${(err as Error).message}`),
		)
	}

	/**
	 * 预留：仅供真机确认「只回标准 ACK (90 4y FF)、不回 Completion」的私有指令使用。
	 * 本系列当前无此类动作；错误帧 z0 6y ee FF 一律 reject，不会被这里吞掉。
	 */
	sendViscaAckOnly(bytes: number[]): void {
		void this.visca.sendAckOnly(bytes).then(
			(frame) => {
				if (this.cfg.debugLogging) this.log('debug', `VISCA ACK ${toHex(frame)}`)
				this.updateStatus(InstanceStatus.Ok)
			},
			(err) => this.log('error', `VISCA 失败: ${(err as Error).message}`),
		)
	}

	async inquire(bytes: number[]): Promise<number[] | null> {
		try {
			return await this.visca.send(bytes)
		} catch (err) {
			this.log('warn', `查询失败: ${(err as Error).message}`)
			return null
		}
	}

	setPower(on: boolean): void {
		this.powerState = on
		this.sendVisca(on ? cmd.powerOn(this.address) : cmd.powerOff(this.address))
		this.setVariable(VariableId.Power, on ? 'on' : 'off')
		this.refreshFeedbacks()
	}

	/** K820 系列：AI 跟踪固定走 HTTP CGI（B 通道，参数在 URL query）。 */
	async setTracking(on: boolean): Promise<void> {
		try {
			const raw = await this.cgi.setTracking(on)
			if (this.cfg.debugLogging) this.log('debug', `Tracking CGI: ${raw.slice(0, 200)}`)
			this.trackingState = on
			this.setVariable(VariableId.Tracking, on ? 'on' : 'off')
			this.refreshFeedbacks()
		} catch (err) {
			this.log('error', `设置 AI 跟踪失败: ${(err as Error).message}`)
		}
	}

	/** 写入任一 Gen-3 参数（真实参数名来自 getfulltrack 抓包）。 */
	async setGen3Param(key: string, value: string): Promise<void> {
		try {
			const raw = await this.cgi.setParam(key, value)
			this.log('info', `Gen-3 ${key}=${value} -> ${raw.slice(0, 120)}`)
		} catch (err) {
			this.log('error', `Gen-3 ${key} 写入失败: ${(err as Error).message}`)
		}
	}

	/** 读取相机真实跟踪状态（K820 有 getfulltrack）。 */
	async refreshTracking(): Promise<void> {
		const state = await this.cgi.getTracking()
		if (state === null) return
		this.trackingState = state
		this.setVariable(VariableId.Tracking, state ? 'on' : 'off')
		this.refreshFeedbacks()
	}

	/** 查询电源 / 变倍 / 云台 / 白平衡 / 曝光，刷新变量与反馈。 */
	async refreshStatus(): Promise<void> {
		const power = await this.inquire(cmd.inquiry.power(this.address))
		if (power && power.length >= 3) {
			this.powerState = (power[2] & 0x0f) === 0x02
			this.setVariable(VariableId.Power, this.powerState ? 'on' : 'off')
		}
		const zoom = await this.inquire(cmd.inquiry.zoomPosition(this.address))
		if (zoom) this.setVariable(VariableId.Zoom, String(parseNibble(zoom, 2, 4)))
		const pt = await this.inquire(cmd.inquiry.panTiltPosition(this.address))
		if (pt) {
			this.setVariable(VariableId.Pan, String(parseNibble(pt, 2, 4)))
			this.setVariable(VariableId.Tilt, String(parseNibble(pt, 6, 4)))
		}
		const wb = await this.inquire(cmd.inquiry.wbMode(this.address))
		if (wb) this.setVariable(VariableId.WbMode, String(parseNibble(wb, 2, 1)))
		const ae = await this.inquire(cmd.inquiry.aeMode(this.address))
		if (ae) this.setVariable(VariableId.AeMode, String(parseNibble(ae, 2, 1)))
		await this.refreshTracking()
		this.refreshFeedbacks()
	}

	setVariable(id: string, value: string): void {
		this.setVariableValues({ [id]: value })
	}

	private refreshFeedbacks(): void {
		;(this as any).checkFeedbacks?.(FeedbackId.Tracking, FeedbackId.Power, FeedbackId.Connection)
	}

	private pushStaticVariables(): void {
		this.setVariableValues({
			[VariableId.Model]: resolveModel(this.cfg.model).label,
			[VariableId.Protocol]: `${this.cfg.protocol.toUpperCase()} ${this.cfg.port}`,
			[VariableId.Power]: 'unknown',
			[VariableId.Tracking]: 'unknown',
			[VariableId.LastPreset]: '-',
			[VariableId.LastAction]: '-',
		})
	}

	private startPolling(): void {
		if (this.pollTimer) clearInterval(this.pollTimer)
		if (this.cfg.pollInterval <= 0) return
		this.pollTimer = setInterval(() => void this.refreshStatus(), this.cfg.pollInterval * 1000)
	}

	private async testConnection(): Promise<void> {
		if (!this.cfg.host) {
			this.updateStatus(InstanceStatus.BadConfig, '请在 Connections 页填写相机 IP')
			return
		}
		try {
			await this.visca.connect()
			this.updateStatus(InstanceStatus.Ok)
			void this.refreshStatus()
		} catch (err) {
			this.updateStatus(InstanceStatus.ConnectionFailure, (err as Error).message)
		}
	}
}
