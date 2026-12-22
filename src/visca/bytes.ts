import { clamp, nibbles, packet, toHex } from './commands.js'

export { clamp, nibbles, packet, toHex }

/** 把 "81 01 04 3F 02 00 FF" 或 "8101043F0200FF" 解析成字节数组。 */
export function parseHex(input: string): number[] {
	const cleaned = input.replace(/[^0-9a-fA-F]/g, '')
	if (cleaned.length === 0 || cleaned.length % 2 !== 0) {
		throw new Error('VISCA 命令必须是偶数个十六进制字符')
	}
	const out: number[] = []
	for (let i = 0; i < cleaned.length; i += 2) out.push(parseInt(cleaned.slice(i, i + 2), 16))
	return out
}

/** 校验一条裸 VISCA 指令：以 8x 开头、以 FF 结尾，中间不含 FF。 */
export function assertViscaCommand(bytes: number[]): void {
	if (bytes.length < 3) throw new Error('命令太短（至少 addr + 1 字节 + FF）')
	if ((bytes[0] & 0xf0) !== 0x80) throw new Error(`首字节必须是 8x，收到 0x${bytes[0].toString(16)}`)
	if (bytes[bytes.length - 1] !== 0xff) throw new Error('命令必须以 FF 结尾')
	if (bytes.slice(1, -1).includes(0xff)) throw new Error('命令中间不能出现 FF')
}

/**
 * Sony VISCA over IP 的 UDP 封装头（8 字节）。
 * 发送方向格式：[01 00 | length(2) | sequence(4)] + payload
 */
export function viscaOverIpHeader(payloadLength: number, sequence: number): number[] {
	return [
		0x01,
		0x00,
		(payloadLength >> 8) & 0xff,
		payloadLength & 0xff,
		(sequence >>> 24) & 0xff,
		(sequence >>> 16) & 0xff,
		(sequence >>> 8) & 0xff,
		sequence & 0xff,
	]
}

/**
 * 从相机应答里剥掉 UDP 封装头。
 * 实测不同固件的应答头长度不固定，统一做法是找第一个 VISCA 应答起始字节 0x90。
 */
export function stripViscaOverIpHeader(bytes: number[]): number[] {
	const start = bytes.findIndex((b) => b === 0x90)
	return start > 0 ? bytes.slice(start) : bytes
}

/**
 * 解析 Sony VISCA over IP 的 UDP 应答 datagram。
 *
 * 真机抓包（2026-11-20，K600N 192.168.3.216 UDP 52381）确认格式：
 *   [01 11 | payload length(2) | sequence(4)] + payload
 * 例：01 11 00 03 00 00 00 67 90 41 FF  →  seq=0x67, payload=90 41 FF (ACK)
 *    01 11 00 03 00 00 00 67 90 51 FF  →  同一 seq，payload=90 51 FF (Completion)
 *    01 11 00 05 00 00 00 66 81 09 04 00 → 指令回显包，payload 无 FF、无 0x90，必须整包丢弃
 *
 * ★ 关键：ACK 与 Completion 是两个独立 datagram，但 sequence 相同；
 *   必须按 datagram 边界解析 + 按 sequence 匹配 waiter，不能把字节流按 0xFF 累积切分，
 *   否则回显包的残留会与下一个 datagram 粘连，造成误判或应答错配。
 */
export interface UdpDatagram {
	sequence: number
	payload: number[]
}

export function parseUdpDatagram(data: number[]): UdpDatagram | null {
	if (data.length < 8) return null
	if (data[0] !== 0x01 || (data[1] !== 0x11 && data[1] !== 0x00)) return null
	const length = (data[2] << 8) | data[3]
	const sequence = ((data[4] << 24) | (data[5] << 16) | (data[6] << 8) | data[7]) >>> 0
	// 部分固件的回显包 length 字段比实际 payload 多 1（末尾 FF 丢失），取实际可用长度
	const end = Math.min(data.length, 8 + length)
	return { sequence, payload: data.slice(8, end) }
}

/** 把字节流按 0xFF 切分成完整的 VISCA 帧。 */
export function splitFrames(bytes: number[]): number[][] {
	const frames: number[][] = []
	let frame: number[] = []
	for (const b of bytes) {
		frame.push(b)
		if (b === 0xff) {
			frames.push(frame)
			frame = []
		}
	}
	return frames
}

/**
 * 真 ACK = z0 4y FF（3 字节，如 90 41 FF）；真 Completion = z0 5y FF（3 字节，如 90 51 FF）。
 * ⚠️ 4 字节的 z0 6y ee FF 是**错误帧**，不是 ACK，详见 isError()。
 */
export function isAck(frame: number[]): boolean {
	return frame.length === 3 && frame[0] === 0x90 && (frame[1] & 0xf0) === 0x40
}
export function isCompletion(frame: number[]): boolean {
	return frame.length === 3 && frame[0] === 0x90 && (frame[1] & 0xf0) === 0x50
}

/**
 * VISCA 错误帧：z0 6y ee FF（y = socket / 0，ee = 错误码），长度 >= 4。
 *
 * 三台 K30NS 系列真机实测（2026-11-20）：
 *  - 90 60 02 FF = Syntax Error —— 指令格式/长度错误，或该机型固件不支持该指令
 *    （截断 81 FF、太短 81 01 04 FF、未知指令、UV490 变体跟踪指令都回这一帧）
 *  - 90 61 41 FF = Command Not Executable —— 指令合法但当前状态不可执行（如自动聚焦下 focusStop）
 *
 * ★ 这类帧必须 reject 调用方，绝不能当成成功应答。
 *   此前把 90 60 02 FF 误判为「只回 ACK 不回 Completion」是错误结论，已纠正。
 *
 * ⚠️ 长度必须严格 === 4。此前用 >= 4，导致「残留字节 + 下一个 datagram」粘连成的长帧
 *    （如 90 60 02 01 11 00 03 ... 90 41 FF）被误判为 Syntax Error，把正常动作报失败。
 */
export function isError(frame: number[]): boolean {
	return frame.length === 4 && frame[0] === 0x90 && (frame[1] & 0xf0) === 0x60
}

/** 把错误帧翻译成可读信息（含原始字节），写进 Companion 日志。 */
export function describeError(frame: number[]): string {
	const code = frame[2] ?? 0
	const names: Record<number, string> = {
		0x02: 'Syntax Error（指令格式错误或该机型不支持）',
		0x03: 'Command Buffer Full',
		0x04: 'No Socket',
		0x05: 'Command Not Cancelable',
		0x41: 'Command Not Executable（当前状态不可执行）',
	}
	return `${names[code] ?? `错误码 0x${code.toString(16)}`} [${toHex(frame)}]`
}

/** 把 inquiry 应答里的 nibble 字节还原成整数，如 90 50 0p 0q 0r 0s FF。 */
export function parseNibble(frame: number[], start: number, count: number): number {
	let value = 0
	for (let i = 0; i < count; i++) value = (value << 4) | ((frame[start + i] ?? 0) & 0x0f)
	return value
}
