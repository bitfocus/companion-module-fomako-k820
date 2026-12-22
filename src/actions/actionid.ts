/** feedback / preset 需要引用的动作 ID（其余动作 ID 见各分类文件）。 */
export const ActionId = {
	Power: 'power',
	TrackingOn: 'trackingOn',
	TrackingOff: 'trackingOff',
	TrackingToggle: 'trackingToggle',
	PresetRecall: 'presetRecall',
	PresetSet: 'presetSet',
} as const

/** feedback 类型 ID。 */
export const FeedbackId = {
	Power: 'powerState',
	Tracking: 'trackingState',
	Connection: 'connectionState',
} as const

/** 变量 ID。 */
export const VariableId = {
	Power: 'power',
	Tracking: 'tracking',
	Model: 'model',
	Protocol: 'protocol',
	LastPreset: 'last_preset',
	LastAction: 'last_action',
	Zoom: 'zoom_position',
	Pan: 'pan_position',
	Tilt: 'tilt_position',
	WbMode: 'wb_mode',
	AeMode: 'ae_mode',
} as const
