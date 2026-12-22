import { FeedbackId } from './actions/actionid.js'
import type { FoMaKoInstance } from './instance.js'

/**
 * PTZOptics 模块没有 feedbacks —— 这是本模块的一个重要差异化：
 * 按钮可以根据相机真实状态变色（跟踪开/关、电源、连接状态）。
 */
export function getFeedbacks(inst: FoMaKoInstance): Record<string, any> {
	const stateOptions = [
		{ type: 'dropdown', id: 'state', label: 'State', width: 6, default: 'on', choices: [
			{ id: 'on', label: 'On / Active' }, { id: 'off', label: 'Off / Inactive' },
		] },
	]

	return {
		[FeedbackId.Tracking]: {
			type: 'boolean',
			name: 'AI Tracking state',
			description: 'Change button style while AI tracking is on',
			defaultStyle: { bgcolor: 0x00aa00, color: 0xffffff },
			options: stateOptions,
			callback: async (feedback: any) => inst.trackingState === (feedback.options?.state !== 'off'),
		},
		[FeedbackId.Power]: {
			type: 'boolean',
			name: 'Camera power state',
			defaultStyle: { bgcolor: 0x0066cc, color: 0xffffff },
			options: stateOptions,
			callback: async (feedback: any) => inst.powerState === (feedback.options?.state !== 'off'),
		},
		[FeedbackId.Connection]: {
			type: 'boolean',
			name: 'Connection status',
			defaultStyle: { bgcolor: 0xcc0000, color: 0xffffff },
			options: [],
			callback: async () => inst.viscaConnected,
		},
	}
}
