// The empty screens' still lifes: studio photos of real kitchen things, cut out like the catalog's
// ingredient pictures (public/art/still-lifes). Each is a few layers on a 160 x 120 stage that start
// a little out of place and come to rest once, each the way that thing would. Only position, turn
// and opacity move, so the browser composites it without redrawing. One picture per meaning: two
// screens that say the same thing show the same thing. The states food acts out are in
// food-scenes.ts.

export const STAGE = { width: 160, height: 120 } as const

export interface StillLifeLayer {
	/** public/art/still-lifes/<src>.webp, three pixels to a stage unit, more where it shows larger. */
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
	/** How it starts: how far from its resting place, in stage units and degrees. */
	from?: { x?: number; y?: number; turn?: number }
	/** Milliseconds it takes to settle, and to wait first. */
	ms: number
	delay?: number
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
	/** The pantry is empty. */
	canisters: [
		{ src: "canister-tall", x: 27, y: 24, w: 50, h: 87, from: { x: -14 }, ms: 560 },
		{ src: "canister-wide", x: 72, y: 54.5, w: 65, h: 57.7, from: { x: 14 }, ms: 560 },
		{ src: "canister-small", x: 58, y: 77, w: 35, h: 35.3, from: { y: 10 }, ms: 560, delay: 120 },
	],
	/** Your recipes live here. */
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
	/** Something failed to load. */
	toast: [{ src: "toast", x: 37, y: 22, w: 86, h: 82.7, from: { y: 22, turn: -5 }, ms: 480 }],
	/** Put away for later: archived. The jars are set down one after the other. */
	jarShelf: [
		{ src: "shelf", x: 14, y: 75.5, w: 132.1, h: 30.1, ms: 200 },
		{
			src: "jar-apricots",
			x: 23.1,
			y: 34,
			w: 39.5,
			h: 45.4,
			from: { y: -14 },
			ms: 420,
			delay: 120,
		},
		{
			src: "jar-pickles",
			x: 62.3,
			y: 33.3,
			w: 38.1,
			h: 46.1,
			from: { y: -14 },
			ms: 420,
			delay: 230,
		},
		{
			src: "jar-cherries",
			x: 100.2,
			y: 33.6,
			w: 37.3,
			h: 45.8,
			from: { y: -14 },
			ms: 420,
			delay: 340,
		},
	],
} as const satisfies Record<string, readonly StillLifeLayer[]>

export type StillLifeName = keyof typeof STILL_LIVES

export function stillLifeSrc(src: string): string {
	return `/art/still-lifes/${src}.webp`
}
