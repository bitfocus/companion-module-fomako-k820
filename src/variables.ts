import { VariableId } from './actions/actionid.js'

/** 变量可用于按钮文字、触发器表达式，以及跨设备联动（Companion 的强项）。 */
export function getVariableDefinitions(): { variableId: string; name: string }[] {
	return [
		{ variableId: VariableId.Power, name: 'Camera power (on/off)' },
		{ variableId: VariableId.Tracking, name: 'AI tracking (on/off/unknown)' },
		{ variableId: VariableId.Model, name: 'Configured camera model' },
		{ variableId: VariableId.Protocol, name: 'Active transport (udp/tcp)' },
		{ variableId: VariableId.LastPreset, name: 'Last recalled preset number' },
		{ variableId: VariableId.LastAction, name: 'Last action name' },
		{ variableId: VariableId.Zoom, name: 'Zoom position (inquiry)' },
		{ variableId: VariableId.Pan, name: 'Pan position (inquiry)' },
		{ variableId: VariableId.Tilt, name: 'Tilt position (inquiry)' },
		{ variableId: VariableId.WbMode, name: 'White balance mode (inquiry)' },
		{ variableId: VariableId.AeMode, name: 'Exposure mode (inquiry)' },
	]
}
