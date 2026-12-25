// A household is a clementine: an invite is its last segment, and one that can't be used any more
// leaves only the peel.
import { type FoodScene, falling, landing, part, slowing, smooth, wobble } from "./food-motion"

const MIDDLE = { x: 160, y: 112 }

/** x, y, w, h: where each segment sits in the whole fruit. */
const SEGMENTS = [
	[156.6, 56.5, 47.3, 73.1],
	[115.5, 70.3, 62.1, 61.6],
	[201.5, 69.4, 65, 59.2],
	[215.1, 112.3, 73.8, 52.1],
	[105.2, 116.7, 74.4, 46.1],
	[200.2, 154.3, 57.5, 66.1],
	[117.9, 153.2, 65.8, 58.8],
	[158.5, 166.1, 48.3, 75.5],
] as const
const LAST = 2

/** An invite to a household: the last segment slides into its place. */
const clementine: FoodScene = {
	stage: { width: 320, height: 218 },
	seconds: 2.4,
	sprites: {
		shadow: { src: "shadow", w: 190, h: 30 },
		...Object.fromEntries(
			SEGMENTS.map(([, , w, h], i) => [`segment${i}`, { src: `segment-${i}`, w, h }]),
		),
	},
	at(t) {
		const away = 1 - smooth(part(t, 0.7, 1.4))
		const nudge = wobble(t - 1.3, 18, 5)
		const segments = SEGMENTS.map(([x, y], i) => {
			const angle = Math.atan2(y - MIDDLE.y, x - MIDDLE.x)
			// The others make a little room, and settle around it.
			const out = i === LAST ? away * 46 + 2 * nudge : 5 * nudge
			return [
				`segment${i}`,
				{
					x: x + Math.cos(angle) * out,
					y: y + Math.sin(angle) * out,
					turn: i === LAST ? away * 18 : 0,
				},
			]
		})
		return { shadow: { x: 160, y: 198, opacity: 0.6 }, ...Object.fromEntries(segments) }
	},
}

/** An invite that can't be used any more: it drops, springs, and only the peel is left. */
const peel: FoodScene = {
	stage: { width: 320, height: 222 },
	seconds: 1.8,
	sprites: {
		shadow: { src: "shadow", w: 170, h: 22 },
		peel: { src: "peel", w: 206, h: 190.5 },
	},
	at(t) {
		const up = falling(t - 0.1, 90, 0.25)
		const spring = wobble(t - 0.1 - landing(90), 17, 3.4)
		return {
			shadow: { x: 160, y: 209, scale: [1 - up / 300, 1], opacity: 1 - up / 140 },
			peel: {
				x: 160,
				y: 118 - up,
				turn: up * 0.12,
				scale: [1 + 0.05 * spring, 1 - 0.13 * spring],
				opacity: slowing(part(t, 0.05, 0.2)),
			},
		}
	},
}

export const INVITE_SCENES = { clementine, peel }
