// A recipe coming in is a kernel of popcorn. Cold: nothing is coming in. Trembling in the heat: Buna
// is reading it. Popped: it opens into the recipe's photo. The one that never pops: it failed.
import {
	between,
	type FoodScene,
	falling,
	gathering,
	part,
	type Sprite,
	slowing,
	trembling,
	wobble,
} from "./food-motion"

const kernel = (w: number, src = "kernel"): Sprite => ({ src, w, h: w * 1.426 })
const shadow = (w: number, h: number): Sprite => ({ src: "shadow", w, h })

/** On an import's own tile, 4:3 like the photo to come. */
const TILE = { width: 160, height: 120 }
const GROUND = 94
const KERNEL = kernel(38)
const POPCORN: Sprite = { src: "popcorn", w: 58, h: 50.8 }
const STANDS = { x: 80, y: GROUND - KERNEL.h / 2 }

/** Heat that comes on and goes off between two moments. */
const burst = (t: number, from: number, to: number) => Math.sin(Math.PI * part(t, from, to)) ** 2

/** Nothing is coming in: a cold kernel. It lands, tries once, and waits. */
const coldKernel: FoodScene = {
	stage: { width: 160, height: 96 },
	seconds: 2.2,
	sprites: { shadow: shadow(58, 9), kernel: kernel(46) },
	at(t) {
		const up = falling(t - 0.1, 44, 0.34)
		const shake = trembling(t, 0.75 * burst(t, 1.1, 2.1))
		return {
			shadow: { x: 80, y: 87, scale: [1 - up / 110, 1] },
			kernel: { x: 80 + shake.x, y: 54.2 - up - shake.up, turn: up * 0.5 + shake.turn },
		}
	},
}

/** Buna is reading it: it trembles, harder the second time, for as long as that takes. */
const heatingKernel: FoodScene = {
	stage: TILE,
	seconds: 3.4,
	loops: true,
	// The popcorn is there from the start, out of sight, so that it is loaded when it pops.
	sprites: { shadow: shadow(52, 8), kernel: KERNEL, popcorn: POPCORN },
	at(t) {
		const shake = trembling(t, 0.55 * burst(t, 0.3, 1.5) + burst(t, 1.9, 3.3))
		return {
			shadow: { x: 80, y: GROUND - 1, scale: [1 - shake.up / 40, 1] },
			kernel: { x: STANDS.x + shake.x * 0.8, y: STANDS.y - shake.up * 0.8, turn: shake.turn },
			popcorn: { x: 80, y: GROUND - 25, opacity: 0 },
		}
	},
}

/** It failed: it trembles, burns, and falls over without popping. */
const dudKernel: FoodScene = {
	stage: TILE,
	seconds: 2.6,
	sprites: { shadow: shadow(52, 8), kernel: KERNEL, burnt: kernel(38, "kernel-burnt") },
	at(t) {
		const shake = trembling(t, 0.8 * burst(t, 0.1, 1.3))
		const over = gathering(part(t, 1.5, 1.85))
		const pose = {
			x: STANDS.x + over * 4 + shake.x * 0.8,
			y: STANDS.y + over * 8 - shake.up * 0.8,
			turn: 78 * over - 7 * wobble(t - 1.85, 22, 7) + shake.turn,
		}
		return {
			shadow: { x: 80 + over * 4, y: GROUND - 1, scale: [1 + 0.3 * over, 1] },
			kernel: pose,
			burnt: { ...pose, opacity: part(t, 0.8, 1.5) },
		}
	},
}

/** When the photo starts to open out of the popcorn, and how long that takes (PoppedPhoto). */
export const POP_OPENS = { after: 0.75, takes: 0.5 } as const

/** It's in: one last tremble, it pops, and hands over to the photo. Ends with nothing left of it. */
export const POPPING: FoodScene = {
	stage: TILE,
	seconds: POP_OPENS.after + POP_OPENS.takes,
	sprites: { shadow: shadow(52, 8), kernel: KERNEL, popcorn: POPCORN },
	at(t) {
		const pops = 0.3
		const shake = trembling(t, 1.2 * part(t, 0, pops))
		const jump = part(t, pops, pops + 0.5)
		const gone = part(t, POP_OPENS.after + 0.12, POP_OPENS.after + 0.34)
		const size = between(0.4, 1, slowing(part(t, pops, pops + 0.15))) * (1 + gone * 0.5)
		return {
			shadow: { x: 80, y: GROUND - 1, opacity: 1 - gone },
			kernel: {
				x: STANDS.x + shake.x * 0.8,
				y: STANDS.y - shake.up * 0.8,
				turn: shake.turn,
				opacity: t < pops ? 1 : 0,
			},
			popcorn: {
				x: 80,
				y: GROUND - 25 - 4 * 24 * jump * (1 - jump),
				turn: -20 + 26 * jump,
				scale: [size, size],
				opacity: t < pops ? 0 : 1 - gone,
			},
		}
	},
}

export const IMPORT_SCENES = { coldKernel, heatingKernel, dudKernel }
