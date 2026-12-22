import * as dgram from 'node:dgram'
import * as net from 'node:net'
import type { FoMaKoConfig } from '../config.js'
import {
	assertViscaCommand,
	describeError,
	isAck,
	isError,
	parseUdpDatagram,
	splitFrames,
	stripViscaOverIpHeader,
	toHex,
	viscaOverIpHeader,
} from './bytes.js'

export type LogFn = (level: 'debug' | 'info' | 'warn' | 'error', message: string) => void

interface Waiter {
	resolve: (frame: number[]) => void
	reject: (error: Error) => void
	timer: NodeJS.Timeout
	/**
	 * 仅对真机确认「只回标准 ACK (90 4y FF)、不回 Completion」的私有指令置 true。
	 * ⚠️ 错误帧 z0 6y ee FF（如 90 60 02 FF）一律 reject，不在此列。
	 */
	acceptAck: boolean
	/** UDP 模式下的发送序号，用于把应答精确匹配回对应指令（ACK 与 Completion 共用同一 seq）。 */
	sequence?: number
}

/**
 * FoMaKo PTZ 双协议 VISCA 传输层。
 *
 * 真机实测（2026-11-20，K30NS / K330N / K600N）：
 *  - UDP 52381 与 TCP 5678 都开放、都正常应答；默认按配置切换。
 *  - UDP 发送头 [01 00 | length | seq]，应答头 [01 11 | length | seq] + payload。
 *  - 普通设置指令 = ACK(90 4y FF) + Completion(90 5y FF) 两个 datagram，**seq 相同**；
 *    查询 = 一个数据帧(90 50 ... FF)；部分固件还会先发一个「指令回显」datagram
 *    （payload 以 8x 开头、无 FF），必须整包丢弃。
 *  - ★ 2026-11-20 本地 Companion 联调修复：旧实现把 UDP 字节流按 0xFF 累积切分并用
 *    FIFO 匹配 waiter，快速连按 / 轮询与动作并发时会把应答配给错误指令，出现
 *    「VISCA 应答超时」或把粘连帧误判为 Syntax Error。现改为：
 *      ① 按 datagram 边界解析（回显包/残留不再粘连）
 *      ② 按 sequence 精确匹配 waiter（找不到再退回 FIFO 兼容）
 *      ③ 错误帧严格 4 字节，长粘连帧直接丢弃，不假成功也不误报
 *      ④ TCP 仍按字节流切分（裸 VISCA 无 seq）
 *  - AI 跟踪指令 8x 0A 01 32（**没有 01 前缀**）实测是标准 ACK + Completion；
 *    写成 81 01 0A 01 32... 会被相机判为语法错误（90 60 02 FF）。
 *  - 错误帧：90 60 02 FF = Syntax Error、90 61 41 FF = Command Not Executable，一律 reject。
 */
export class ViscaClient {
	private tcp?: net.Socket
	private udp?: dgram.Socket
	private seq = 1
	/** 仅 TCP 用：裸 VISCA 字节流的未完成缓冲。UDP 每个 datagram 独立解析，不共用。 */
	private rx: number[] = []
	private waiters: Waiter[] = []
	private connected = false
	private connecting?: Promise<void>

	constructor(private cfg: FoMaKoConfig, private log: LogFn) {}

	get isConnected(): boolean {
		return this.connected
	}

	async connect(): Promise<void> {
		if (this.connected) return
		if (this.connecting) return this.connecting
		this.connecting = this.open()
		try {
			await this.connecting
		} finally {
			this.connecting = undefined
		}
	}

	private async open(): Promise<void> {
		if (this.cfg.protocol === 'tcp') {
			this.tcp = net.createConnection({ host: this.cfg.host, port: this.cfg.port })
			await new Promise<void>((resolve, reject) => {
				this.tcp!.once('connect', () => resolve())
				this.tcp!.once('error', reject)
			})
			this.tcp.on('data', (data) => this.onData([...data]))
			this.tcp.on('close', () => this.onClose())
			this.tcp.on('error', (err) => this.log('error', `TCP ${this.cfg.host}: ${err.message}`))
		} else {
			this.udp = dgram.createSocket('udp4')
			this.udp.on('message', (msg) => this.onData([...msg]))
			this.udp.on('error', (err) => this.log('error', `UDP ${this.cfg.host}: ${err.message}`))
			await new Promise<void>((resolve, reject) => {
				this.udp!.once('error', reject)
				this.udp!.connect(this.cfg.port, this.cfg.host, () => resolve())
			})
		}
		this.connected = true
		this.log('info', `VISCA ${this.cfg.protocol.toUpperCase()} connected ${this.cfg.host}:${this.cfg.port}`)
	}

	/** 发送一条指令，等待 Completion / inquiry 数据帧；收到错误帧则 reject。 */
	async send(bytes: number[], timeoutMs = 2500, acceptAck = false): Promise<number[]> {
		assertViscaCommand(bytes)
		await this.connect()
		return new Promise<number[]>((resolve, reject) => {
			const timer = setTimeout(() => {
				this.waiters = this.waiters.filter((w) => w !== waiter)
				reject(new Error(`VISCA 应答超时 (${timeoutMs}ms): ${toHex(bytes)}`))
			}, timeoutMs)
			const waiter: Waiter = {
				resolve: (frame) => {
					clearTimeout(timer)
					resolve(frame)
				},
				reject: (err) => {
					clearTimeout(timer)
					reject(err)
				},
				timer,
				acceptAck,
			}
			this.waiters.push(waiter)
			try {
				const seq = this.write(bytes)
				if (this.cfg.protocol === 'udp') waiter.sequence = seq
			} catch (err) {
				this.waiters = this.waiters.filter((w) => w !== waiter)
				clearTimeout(timer)
				reject(err as Error)
			}
		})
	}

	/**
	 * 仅供真机确认「只回标准 ACK (90 4y FF)、不回 Completion」的私有指令使用。
	 * ⚠️ 错误帧仍然会 reject，不会被这里吞掉。
	 */
	async sendAckOnly(bytes: number[], timeoutMs = 1500): Promise<number[]> {
		return this.send(bytes, timeoutMs, true)
	}

	/** 返回本次 UDP 发送所用的 sequence（TCP 返回 0，未使用）。 */
	private write(bytes: number[]): number {
		if (this.cfg.debugLogging) this.log('debug', `TX ${toHex(bytes)}`)
		if (this.cfg.protocol === 'udp') {
			const seq = this.seq++
			const header = viscaOverIpHeader(bytes.length, seq)
			this.udp!.send(Buffer.from([...header, ...bytes]))
			return seq
		}
		this.tcp!.write(Buffer.from(bytes))
		return 0
	}

	private onData(data: number[]): void {
		if (this.cfg.debugLogging) this.log('debug', `RX ${toHex(data)}`)

		let frames: number[][] = []
		let sequence: number | undefined

		if (this.cfg.protocol === 'udp') {
			const parsed = parseUdpDatagram(data)
			if (parsed) {
				sequence = parsed.sequence
				frames = splitFrames(parsed.payload)
			} else {
				// 非标准应答（无 8 字节头）：退回兼容路径
				frames = splitFrames(data).map(stripViscaOverIpHeader)
			}
		} else {
			// TCP：裸 VISCA 字节流，取最后一个 0xFF 之前的完整帧，其余留作残留
			this.rx.push(...data)
			const lastFF = this.rx.lastIndexOf(0xff)
			if (lastFF < 0) return
			const complete = this.rx.slice(0, lastFF + 1)
			this.rx = this.rx.slice(lastFF + 1)
			frames = splitFrames(complete).map(stripViscaOverIpHeader)
		}

		for (const frame of frames) {
			// 丢弃指令回显包（8x 开头）、空帧与无效应答
			if (frame.length === 0 || (frame[0] & 0xf0) !== 0x90) continue

			const { waiter, index } = this.findWaiter(sequence)
			if (!waiter) continue // 迟到的应答，无等待者，直接丢弃

			// 错误类帧：严格 4 字节；长度异常的粘连帧直接丢弃，绝不假成功也不误报
			if ((frame[1] & 0xf0) === 0x60) {
				if (isError(frame)) {
					this.removeWaiter(index)
					const err = new Error(`VISCA 相机拒绝指令: ${describeError(frame)}`)
					this.log('error', err.message)
					waiter.reject(err)
				}
				continue
			}

			if (isAck(frame)) {
				if (waiter.acceptAck) {
					this.removeWaiter(index)
					waiter.resolve(frame)
				}
				continue // 普通指令：ACK 只是「收到」，继续等同一 seq 的 Completion
			}

			// Completion (90 5y FF) 或 inquiry 数据帧 (90 50 ... FF)
			this.removeWaiter(index)
			waiter.resolve(frame)
		}
	}

	/**
	 * UDP 且解析出 sequence：必须精确匹配。匹配不到说明是迟到的重复应答（或已超时移除的
	 * 旧指令），直接丢弃，绝不退回 FIFO —— 否则会把上一轮的重复 Completion 配给新指令，
	 * 造成「动作假成功 + 下一条指令超时」的错配。
	 * TCP 或固件应答无标准 8 字节头（sequence === undefined）时，才退回 FIFO 兼容。
	 */
	private findWaiter(sequence?: number): { waiter?: Waiter; index: number } {
		if (sequence !== undefined) {
			const index = this.waiters.findIndex((w) => w.sequence === sequence)
			return index >= 0 ? { waiter: this.waiters[index], index } : { index: -1 }
		}
		return { waiter: this.waiters[0], index: 0 }
	}

	private removeWaiter(index: number): void {
		this.waiters.splice(index, 1)
	}

	private onClose(): void {
		this.connected = false
		this.failAll(new Error('VISCA 连接已关闭'))
	}

	private failAll(err: Error): void {
		for (const w of this.waiters) w.reject(err)
		this.waiters = []
	}

	close(): void {
		this.failAll(new Error('模块正在停止'))
		this.rx = []
		try {
			this.tcp?.destroy()
			this.udp?.close()
		} catch {
			// 忽略关闭时的竞态
		}
		this.tcp = undefined
		this.udp = undefined
		this.connected = false
	}
}
