import { cmd } from '../visca/commands.js'
import { build, dropdownField, numberField, opt, type ActionMap, type Spec } from './helpers.js'
import type { FoMaKoInstance } from '../instance.js'

/** FoMaKo 新增分类：PTZOptics 模块完全没有图像参数动作。 */
export function imageActions(inst: FoMaKoInstance): ActionMap {
	const specs: Record<string, Spec> = {}

	const directGroups: { id: string; label: string; max: number; fn: (v: number, addr?: number) => number[] }[] = [
		{ id: 'sharpness', label: 'Sharpness / Aperture (0–15)', max: 15, fn: cmd.apertureDirect },
		{ id: 'saturation', label: 'Saturation (0–14)', max: 14, fn: cmd.saturationDirect },
		{ id: 'brightness', label: 'Picture Brightness (0–14)', max: 14, fn: cmd.brightnessDirect },
		{ id: 'contrast', label: 'Contrast (0–14)', max: 14, fn: cmd.contrastDirect },
		{ id: 'nr2d', label: '2D Noise Reduction (0–8, 0=Off)', max: 8, fn: cmd.nr2d },
		{ id: 'nr3d', label: '3D Noise Reduction (0–8, 0=Off)', max: 8, fn: cmd.nr3d },
	]
	for (const g of directGroups) {
		specs[g.id] = {
			name: `Set ${g.label}`,
			options: [numberField('value', `Value (0–${g.max})`, 0, g.max, 0, 12)],
			run: (i, o) => i.sendVisca(g.fn(opt(o, 'value', 0), i.address)),
		}
	}

	specs.apertureReset = { name: 'Sharpness Reset', run: (i) => i.sendVisca(cmd.apertureReset(i.address)) }
	specs.flip = {
		name: 'Image Flip',
		options: [dropdownField('mode', 'Mode', [
			{ id: 0, label: 'Off' }, { id: 1, label: 'Horizontal' }, { id: 2, label: 'Vertical' }, { id: 3, label: 'Horizontal + Vertical' },
		], 0)],
		run: (i, o) => i.sendVisca(cmd.flip(opt(o, 'mode', 0) as 0 | 1 | 2 | 3, i.address)),
	}
	specs.flicker = {
		name: 'Anti-Flicker',
		options: [dropdownField('mode', 'Mode', [
			{ id: 0, label: 'Off' }, { id: 1, label: '50 Hz' }, { id: 2, label: '60 Hz' },
		], 0)],
		run: (i, o) => i.sendVisca(cmd.flicker(opt(o, 'mode', 0) as 0 | 1 | 2, i.address)),
	}
	specs.lowLightOn = { name: 'Low Light / Super Low Light On', run: (i) => i.sendVisca(cmd.lowLightOn(i.address)) }
	specs.lowLightOff = { name: 'Low Light / Super Low Light Off', run: (i) => i.sendVisca(cmd.lowLightOff(i.address)) }
	specs.gamma = {
		name: 'Gamma',
		options: [dropdownField('mode', 'Mode', [
			{ id: 0, label: 'Default' }, { id: 1, label: '0.45' }, { id: 2, label: '0.50' }, { id: 3, label: '0.55' }, { id: 4, label: '0.63' },
		], 0)],
		run: (i, o) => i.sendVisca(cmd.gamma(opt(o, 'mode', 0), i.address)),
	}
	specs.digitalZoomOn = { name: 'Digital Zoom On', run: (i) => i.sendVisca(cmd.digitalZoomOn(i.address)) }
	specs.digitalZoomOff = { name: 'Digital Zoom Off', run: (i) => i.sendVisca(cmd.digitalZoomOff(i.address)) }
	specs.pictureEffect = {
		name: 'Color / B&W',
		options: [dropdownField('mode', 'Mode', [{ id: 0, label: 'Color' }, { id: 4, label: 'B&W' }], 0)],
		run: (i, o) => i.sendVisca(cmd.pictureEffect(opt(o, 'mode', 0) as 0 | 4, i.address)),
	}

	return build(inst, specs)
}
