import { ActionId, FeedbackId } from './actions/actionid.js'

/** 可拖到按钮网格上的预设，对标 PTZOptics 的 src/presets/ 分类结构。 */
export function getPresets(): Record<string, any> {
	const presets: Record<string, any> = {}

	const button = (
		id: string,
		category: string,
		name: string,
		text: string,
		actions: { actionId: string; options?: Record<string, unknown> }[],
		feedbacks: { feedbackId: string; options?: Record<string, unknown>; style?: Record<string, unknown> }[] = [],
	) => {
		presets[id] = {
			type: 'button',
			category,
			name,
			style: { text, size: 'auto', bgcolor: 0x222222, color: 0xffffff },
			steps: [{ down: actions, up: [] }],
			feedbacks,
		}
	}

	const directions: [string, string, string][] = [
		['upLeft', '↖', 'Up Left'], ['tiltUp', '↑', 'Tilt Up'], ['upRight', '↗', 'Up Right'],
		['panLeft', '←', 'Pan Left'], ['stop', '■', 'P/T Stop'], ['panRight', '→', 'Pan Right'],
		['downLeft', '↙', 'Down Left'], ['tiltDown', '↓', 'Tilt Down'], ['downRight', '↘', 'Down Right'],
	]
	for (const [actionId, glyph, label] of directions) {
		button(`pt-${actionId}`, 'Pan / Tilt', label, glyph, [{ actionId }])
	}
	button('pt-home', 'Pan / Tilt', 'Home', 'HOME', [{ actionId: 'home' }])

	button('zoom-in', 'Lens', 'Zoom In', 'Z+', [{ actionId: 'zoomIn' }])
	button('zoom-out', 'Lens', 'Zoom Out', 'Z−', [{ actionId: 'zoomOut' }])
	button('zoom-stop', 'Lens', 'Zoom Stop', 'Z■', [{ actionId: 'zoomStop' }])
	button('focus-near', 'Lens', 'Focus Near', 'F−', [{ actionId: 'focusNear' }])
	button('focus-far', 'Lens', 'Focus Far', 'F+', [{ actionId: 'focusFar' }])
	button('one-push-af', 'Lens', 'One Push AF', '1P AF', [{ actionId: 'focusOnePush' }])

	for (let n = 0; n <= 9; n++) {
		button(`preset-recall-${n}`, 'Presets', `Recall Preset ${n}`, `P${n}`, [
			{ actionId: ActionId.PresetRecall, options: { preset: n } },
		])
		button(`preset-save-${n}`, 'Presets', `Save Preset ${n}`, `SAVE ${n}`, [
			{ actionId: ActionId.PresetSet, options: { preset: n } },
		])
	}

	button('tracking-on', 'AI Tracking', 'Tracking On', 'TRK ON', [{ actionId: ActionId.TrackingOn }])
	button('tracking-off', 'AI Tracking', 'Tracking Off', 'TRK OFF', [{ actionId: ActionId.TrackingOff }])
	button('tracking-toggle', 'AI Tracking', 'Tracking Toggle', 'TRK', [{ actionId: ActionId.TrackingToggle }], [
		{ feedbackId: FeedbackId.Tracking, options: { state: 'on' } },
	])
	button('tracking-refresh', 'AI Tracking', 'Refresh Tracking', 'TRK ?', [{ actionId: 'refreshTrackingStatus' }])

	button('power-on', 'System', 'Power On', 'PWR ON', [{ actionId: 'power', options: { state: 'on' } }])
	button('power-off', 'System', 'Power Off', 'PWR OFF', [{ actionId: 'power', options: { state: 'off' } }])
	button('status-refresh', 'System', 'Refresh Status', 'STATUS', [{ actionId: 'refreshStatus' }])

	return presets
}
