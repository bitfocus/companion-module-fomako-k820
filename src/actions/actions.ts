import type { FoMaKoInstance } from '../instance.js'
import type { ActionMap } from './helpers.js'
import { panTiltActions } from './pan-tilt.js'
import { lensActions } from './lens.js'
import { presetActions } from './presets.js'
import { exposureActions } from './exposure.js'
import { whiteBalanceActions } from './white-balance.js'
import { imageActions } from './image.js'
import { trackingActions } from './tracking.js'
import { systemActions } from './system.js'
import { customActions } from './custom.js'

/** 全部动作在此汇总注册，结构与 PTZOptics 的 actions.ts 一致。 */
export function getActions(inst: FoMaKoInstance): ActionMap {
	return {
		...panTiltActions(inst),
		...lensActions(inst),
		...presetActions(inst),
		...exposureActions(inst),
		...whiteBalanceActions(inst),
		...imageActions(inst),
		...trackingActions(inst),
		...systemActions(inst),
		...customActions(inst),
	}
}
