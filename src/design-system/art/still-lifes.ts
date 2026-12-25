// The empty screens' still lifes: studio photos of real kitchen things, cut out like the catalog's
// ingredient pictures (public/art/still-lifes). Each is a few layers on a 160 x 120 stage that start
// a little out of place and come to rest once. Only position, turn and opacity move, so the browser
// composites it without redrawing. One picture per meaning: two screens that say the same thing
// show the same thing.

export const STAGE = { width: 160, height: 120 } as const

export interface StillLifeLayer {
	/** public/art/still-lifes/<src>.webp, three pixels to a stage unit. */
	src: string
	/** Where it rests, in stage units. The height comes with the picture. */
	x: number
	y: number
	w: number
	h: number
	/** Degrees at rest. */
	turn?: number
	/** What it turns around (CSS transform-origin). Its middle by default. */
	pivot?: string
	/** Hides this share of the top: the front of a box, drawn again over what sits inside. */
	clipTop?: number
	/** How far from its resting place it starts, in stage units and degrees. */
	from?: { x?: number; y?: number; turn?: number }
	/** Milliseconds it takes to settle, and to wait first. */
	ms: number
	delay?: number
	/** Seen in its starting place before it moves (a lid still on its pot). */
	waits?: boolean
}

export const STILL_LIVES = {
	/** Shopping has nothing to buy. */
	bag: [
		{ src: "bag", x: 36, y: 14, w: 72, h: 97.3, from: { y: -10 }, ms: 420 },
		{
			src: "lemon",
			x: 104,
			y: 85,
			w: 31,
			h: 28.3,
			from: { x: 44, turn: 200 },
			ms: 760,
			delay: 120,
		},
	],
	/** Nothing to cook: no meals planned, no steps. */
	pot: [
		{ src: "pot", x: 14, y: 54, w: 104, h: 56, ms: 200 },
		{
			src: "lid",
			x: 76,
			y: 76,
			w: 80,
			h: 34.3,
			from: { x: -50, y: -35 },
			ms: 620,
			delay: 240,
			waits: true,
		},
	],
	/** The pantry is empty. */
	canisters: [
		{ src: "canister-tall", x: 27, y: 24, w: 50, h: 87, from: { x: -14 }, ms: 560 },
		{ src: "canister-wide", x: 72, y: 54.5, w: 65, h: 57.7, from: { x: 14 }, ms: 560 },
		{ src: "canister-small", x: 58, y: 77, w: 35, h: 35.3, from: { y: 10 }, ms: 560, delay: 120 },
	],
	/** No recipes yet. */
	cookbook: [
		{
			src: "cookbook",
			x: 42,
			y: 10,
			w: 70,
			h: 101.7,
			pivot: "0% 100%",
			from: { turn: -13 },
			ms: 560,
		},
		{ src: "basil", x: 100, y: 86, w: 38, h: 28, from: { y: -30, turn: -28 }, ms: 560, delay: 200 },
	],
	/** A search or filter let everything through. */
	colander: [
		{
			src: "colander",
			x: 18,
			y: 38,
			w: 118,
			h: 69.7,
			pivot: "50% 100%",
			from: { turn: -8 },
			ms: 560,
		},
		{
			src: "tomato",
			x: 122,
			y: 89,
			w: 25,
			h: 25.7,
			from: { x: -48, turn: -220 },
			ms: 760,
			delay: 80,
		},
	],
	/** What was here is gone, or never was. */
	eggshell: [
		{
			src: "egg-cap",
			x: 84,
			y: 56,
			w: 57,
			h: 58.3,
			from: { x: -41, y: -24, turn: -88 },
			ms: 640,
			delay: 240,
			waits: true,
		},
		{
			src: "egg-cup",
			x: 22,
			y: 64,
			w: 59,
			h: 49,
			from: { x: 20 },
			ms: 640,
			delay: 240,
			waits: true,
		},
	],
	/** Something failed to load. */
	toast: [{ src: "toast", x: 37, y: 22, w: 86, h: 82.7, from: { y: 22, turn: -5 }, ms: 480 }],
	/** Nothing written down yet: activity, past chats. */
	notepad: [
		{ src: "notepad", x: 44, y: 14, w: 70, h: 99, from: { y: -8 }, ms: 420 },
		{
			src: "pencil",
			x: 98,
			y: 44,
			w: 15,
			h: 68.7,
			turn: 24,
			from: { x: -26, y: -8, turn: 10 },
			ms: 640,
			delay: 180,
		},
	],
	/** Nothing cooked yet. */
	pan: [
		{ src: "pan", x: 6, y: 52, w: 122, h: 60.7, from: { x: -10 }, ms: 420 },
		{
			src: "spatula",
			x: 98,
			y: 8,
			w: 25,
			h: 85,
			turn: 212,
			from: { x: 14, y: -26, turn: 16 },
			ms: 620,
			delay: 160,
		},
	],
	/** Recipes land here: imports, archived. */
	recipeBox: [
		{ src: "box", x: 34, y: 41, w: 92, h: 72.3, ms: 200 },
		{
			src: "card",
			x: 51,
			y: 22,
			w: 60,
			h: 64,
			turn: -3,
			from: { y: -26, turn: -7 },
			ms: 560,
			delay: 140,
		},
		{ src: "box", x: 34, y: 41, w: 92, h: 72.3, clipTop: 0.306, ms: 200 },
	],
} as const satisfies Record<string, readonly StillLifeLayer[]>

export type StillLifeName = keyof typeof STILL_LIVES

export function stillLifeSrc(src: string): string {
	return `/art/still-lifes/${src}.webp`
}
