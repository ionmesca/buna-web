// The states acted out by food (public/art/still-lifes): each is a short scene, played once, that
// ends on what is true of the screen. The peas roll out and leave the pod empty. The stone rolls
// away from its avocado. The gingerbread man is gone. One food per meaning: two screens that say the
// same thing show the same thing. An import is popcorn (import-scenes.ts), a household a
// clementine (invite-scenes.ts).
import {
	between,
	type FoodScene,
	falling,
	landing,
	part,
	type Sprite,
	slowing,
	smooth,
	smoothAt,
	wobble,
} from "./food-motion"
import { IMPORT_SCENES } from "./import-scenes"
import { INVITE_SCENES } from "./invite-scenes"

const shadow = (w: number, h: number): Sprite => ({ src: "shadow", w, h })

const POD = { x: 142, y: 62 }
const PEAS = [69.6, 96.9, 125.4, 153.2, 182.7, 211.2, 239.5]

/** Nothing to cook: the pod is full, tips, and the peas roll out. */
const peaPod: FoodScene = {
	stage: { width: 320, height: 118 },
	seconds: 2.7,
	leaves: true,
	sprites: {
		shadow: shadow(236, 24),
		pod: { src: "pea-pod", w: 268, h: 51.6 },
		...Object.fromEntries(PEAS.map((_, i) => [`pea${i}`, { src: "pea", w: 27, h: 27.3 }])),
	},
	at(t) {
		const out = t - 0.7
		const tilt =
			9 * slowing(part(out, 0, 0.3)) * (1 - smooth(part(out, 1.05, 1.5))) -
			1.6 * wobble(out - 1.45, 16, 5)
		const angle = (tilt * Math.PI) / 180
		const peas = PEAS.map((x, i) => {
			const since = Math.max(0, out - 0.1 - (PEAS.length - 1 - i) * 0.045)
			const rolled = 520 * since * since + 30 * since
			const along = Math.min(x + rolled, 350) - POD.x
			const past = Math.max(0, along + POD.x - 268)
			const pose = {
				x: POD.x + along * Math.cos(angle),
				y: POD.y + 2.7 + along * Math.sin(angle) + past * past * 0.006,
				turn: i * 47 + rolled * 3,
				opacity: 1 - part(past, 40, 70),
			}
			return [`pea${i}`, pose]
		})
		return {
			shadow: { x: POD.x, y: POD.y + 34, opacity: 0.9 },
			pod: { ...POD, turn: tilt },
			...Object.fromEntries(peas),
		}
	},
}

const PANCAKES = [
	{ src: "pancake-a", h: 96, x: 160, lands: 0.35 },
	{ src: "pancake-b", h: 104.4, x: 163, lands: 0.7 },
	{ src: "pancake-a", h: 96, x: 157, lands: 1 },
	{ src: "pancake-top", h: 100.9, x: 161, lands: 1.3 },
]

/** The first recipe is still to come: a plate, and what could be on it. */
const pancakes: FoodScene = {
	stage: { width: 320, height: 230 },
	seconds: 2.4,
	sprites: {
		shadow: shadow(250, 26),
		plate: { src: "plate", w: 238, h: 139.4 },
		...Object.fromEntries(PANCAKES.map(({ src, h }, i) => [`cake${i}`, { src, w: 164, h }])),
	},
	at(t) {
		const drop = 90
		const since = PANCAKES.map(({ lands }) => t - lands - landing(drop))
		const give = since.reduce((sum, s) => sum + 1.6 * wobble(s, 26, 10), 0)
		const cakes = PANCAKES.map(({ x, lands }, i) => {
			const up = falling(t - lands, drop, 0.12)
			const own = since[i] ?? 0
			// Soft: it gives as it lands, and a little under each one that lands on it.
			let squash = own < 0 ? 0 : 0.2 * (1 - part(own, 0, 0.5)) * Math.cos(26 * own)
			for (const later of since.slice(i + 1)) squash += 0.07 * wobble(later, 24, 8)
			const pose = {
				x,
				y: 141 - i * 20.5 - up + give + squash * 10,
				turn: -up * 0.05,
				scale: [1 + squash * 0.35, 1 - squash],
				opacity: part(t - lands, 0, 0.08),
			} as const
			return [`cake${i}`, pose]
		})
		return {
			shadow: { x: 160, y: 212 },
			plate: { x: 160, y: 156 + give },
			...Object.fromEntries(cakes),
		}
	},
}

/** A search or filter found nothing: the one you want has rolled away. */
const avocado: FoodScene = {
	stage: { width: 320, height: 216 },
	seconds: 2.6,
	sprites: {
		shadow: shadow(110, 16),
		stoneShadow: shadow(70, 11),
		avocado: { src: "avocado", w: 136, h: 193.3 },
		stone: { src: "avocado-stone", w: 80.5, h: 82.3 },
	},
	at(t) {
		const moved = part(t, 0.5, 1.4)
		const p = smooth(moved)
		const rock = wobble(t - 1.35, 9, 3)
		const x = between(140.2, 270, p) + 6 * rock
		return {
			shadow: { x: 140, y: 205, opacity: 0.9 },
			stoneShadow: { x, y: 205, opacity: part(p, 0.6, 1) * 0.9 },
			avocado: { x: 140, y: 110, turn: -3 * wobble(t - 0.5, 20, 7) },
			stone: {
				x,
				y: between(127.8, 165, p) - 46 * Math.sin(Math.PI * moved),
				turn: 250 * p + 20 * rock,
			},
		}
	},
}

/** What was here is gone, or never was: he wakes up and runs. */
const gingerbread: FoodScene = {
	stage: { width: 320, height: 206 },
	seconds: 2.6,
	leaves: true,
	sprites: {
		shadow: shadow(250, 22),
		dough: { src: "dough", w: 240, h: 180.5 },
		man: { src: "gingerbread-man", w: 98, h: 118.9 },
	},
	at(t) {
		const wakes = part(t, 0.4, 1)
		const steps = Math.max(0, (t - 1.1) / 0.36)
		const step = steps % 1
		const side = Math.floor(steps) % 2 ? 9 : -9
		return {
			shadow: { x: 160, y: 193, opacity: 0.7 },
			dough: { x: 160, y: 106, turn: 0.6 * wobble(t - 1.1, 24, 8) },
			man: {
				x: 158.9 + steps * 62,
				y: 103.3 - 34 * 4 * step * (1 - step) + Math.min(1, steps / 2) * 12,
				turn: steps ? side * Math.sin(Math.PI * step) : wakes * 7 * Math.sin(t * 26),
				scale: [1 + 0.05 * wakes, 1 + 0.05 * wakes],
				opacity: 1 - part(steps, 3.6, 4),
			},
		}
	},
}

/** Nothing cooked yet: the fried egg goes back in its shell. */
const egg: FoodScene = {
	stage: { width: 320, height: 176 },
	seconds: 2.4,
	sprites: {
		shadow: shadow(150, 18),
		fried: { src: "egg-fried", w: 216, h: 165.3 },
		whole: { src: "egg-whole", w: 100, h: 135.1 },
		cap: { src: "egg-cap", w: 98, h: 100.3 },
		cup: { src: "egg-cup", w: 98, h: 81.4 },
	},
	at(t) {
		const closes = 1.35
		const left = Math.max(0, closes - t)
		const shell = left ? 1 - part(left, 0.3, 0.62) : 0
		// Up out of the way of the shell, then down into it.
		const up = 34 * Math.sin(Math.PI * part(left, 0, 0.4))
		const size = between(0.3, 1, smooth(part(left, 0, 0.3)))
		return {
			shadow: { x: 160, y: 164, scale: left ? [1.25, 1] : [0.5, 0.8] },
			fried: {
				x: 160,
				y: between(100, 81.4, part(left, 0, 0.3)) - up,
				scale: [size, size],
				opacity: part(left, 0, 0.05),
			},
			whole: { x: 160, y: 96.5, turn: 12 * wobble(t - closes, 13, 4.5), opacity: left ? 0 : 1 },
			cap: {
				x: 160 + 190 * left,
				y: 72.5 - 150 * left + 620 * left * left,
				turn: -28 + 260 * left,
				opacity: shell,
			},
			cup: {
				x: 160 - 190 * left,
				y: 116.5 - 110 * left + 620 * left * left,
				turn: -240 * left,
				opacity: shell,
			},
		}
	},
}

const CRUMBS = [
	{ src: "crumb-11", x: 304, y: 105, w: 7, h: 6.4 },
	{ src: "crumb-6", x: 288, y: 99, w: 9, h: 9.4 },
	{ src: "crumb-10", x: 270, y: 106, w: 14, h: 11 },
	{ src: "crumb-3", x: 252, y: 92, w: 9, h: 7.1 },
	{ src: "crumb-9", x: 238, y: 101, w: 17, h: 16 },
	{ src: "crumb-2", x: 214, y: 107, w: 16, h: 11.9 },
	{ src: "crumb-1", x: 196, y: 97, w: 19, h: 15 },
	{ src: "crumb-5", x: 166, y: 103, w: 22, h: 18 },
]

/** Activity: whatever goes by leaves crumbs. */
const bread: FoodScene = {
	stage: { width: 320, height: 122 },
	seconds: 2.4,
	sprites: {
		shadow: shadow(130, 20),
		bread: { src: "bread", w: 132, h: 96.4 },
		...Object.fromEntries(CRUMBS.map(({ src, w, h }) => [src, { src, w, h }])),
	},
	at(t) {
		const [from, to, starts, ends] = [240, 80, 0.3, 1.8]
		const p = part(t, starts, ends)
		const x = between(from, to, smooth(p))
		const hop = Math.sin(Math.PI * p) * 2.5 * Math.abs(Math.sin(t * 15))
		const crumbs = CRUMBS.map((crumb) => {
			// It drops off the back as the loaf goes by.
			const passed = part(crumb.x - 56, from, to)
			const since = t - between(starts, ends, smoothAt(passed))
			const up = falling(since, 34, 0.35)
			const pose = {
				x: crumb.x,
				y: crumb.y - up,
				turn: crumb.x + up * 6,
				opacity: part(since, 0, 0.05),
			}
			return [crumb.src, pose]
		})
		return {
			shadow: { x, y: 111 },
			bread: { x, y: 64 - hop, turn: -hop * 0.6 - 3 * wobble(t - ends + 0.1, 14, 6) },
			...Object.fromEntries(crumbs),
		}
	},
}

/** No past chats: it opens, and nothing is written yet. */
const fortuneCookie: FoodScene = {
	stage: { width: 320, height: 164 },
	seconds: 2.4,
	sprites: {
		shadow: shadow(190, 18),
		slip: { src: "slip", w: 150, h: 26 },
		whole: { src: "cookie-whole", w: 172, h: 139.6 },
		left: { src: "cookie-left", w: 82.1, h: 122.9 },
		right: { src: "cookie-right", w: 82.1, h: 123.8 },
	},
	at(t) {
		const opens = 1
		const since = t - opens
		const p = slowing(part(since, 0, 0.55))
		const gap = between(48, 104, p)
		const rock = 3 * wobble(since, 20, 6)
		const open = since >= 0 ? 1 : 0
		return {
			shadow: { x: 160, y: 150, scale: [0.8 + 0.45 * p, 1] },
			slip: {
				x: 160,
				y: 80,
				turn: -2,
				scale: [between(0.3, 1, p), 1],
				opacity: part(p, 0.05, 0.2),
			},
			whole: { x: 160, y: 80, turn: part(t, 0.3, 1) * 4 * Math.sin(t * 34), opacity: 1 - open },
			left: { x: 160 - gap, y: 84, turn: -9 * p - rock, opacity: open },
			right: { x: 160 + gap, y: 84, turn: 9 * p + rock, opacity: open },
		}
	},
}

export const FOOD_SCENES = {
	peaPod,
	pancakes,
	avocado,
	gingerbread,
	egg,
	bread,
	fortuneCookie,
	...IMPORT_SCENES,
	...INVITE_SCENES,
} satisfies Record<string, FoodScene>

export type FoodSceneName = keyof typeof FOOD_SCENES
