// The empty screens' still lifes: studio photos of real kitchen things, cut out like the catalog's
// ingredient pictures (public/art/still-lifes). Each is a few layers on a 160 x 120 stage that start
// a little out of place and come to rest once, each the way that thing would. Only position, turn,
// size and opacity move, so the browser composites it without redrawing. Steam alone keeps going, and
// only where Buna is working. One picture per meaning: two screens that say the same thing show the
// same thing.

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
	/** How it starts: how far from its resting place, in stage units and degrees, and its size across
	 * and up against the size it rests at. */
	from?: { x?: number; y?: number; turn?: number; scale?: readonly [number, number] }
	/** Milliseconds it takes to settle, and to wait first. */
	ms: number
	delay?: number
	/** Steam: it rises and fades over and over, the first wisp or the one half a turn behind it. */
	steam?: 1 | 2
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
	/** Nothing planned past the last day: the end of the Plan, where Buna can plan ahead. */
	calendar: [{ src: "calendar", x: 27.7, y: 22, w: 104.6, h: 86.2, from: { y: -10 }, ms: 420 }],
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
	/** Nothing written down yet: activity, past chats, imports. */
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
	/** Nothing cooked yet: a cold skillet, and the butter waiting in it. */
	skillet: [
		{ src: "skillet", x: 30, y: 27.6, w: 100, h: 84.4, from: { x: -10 }, ms: 420 },
		{
			src: "butter",
			x: 59.5,
			y: 67.5,
			w: 17.5,
			h: 17.5,
			from: { x: 30, y: 6, turn: 50 },
			ms: 640,
			delay: 160,
		},
	],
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
	/** The first recipe is still to come: it grows. The same pot as `wiltedBasil`, at the same size. */
	seedling: [
		{ src: "basil-pot", x: 45.7, y: 37.6, w: 68.7, h: 78, ms: 200 },
		{
			src: "sprout",
			x: 58,
			y: 12.4,
			w: 42,
			h: 35.8,
			pivot: "53% 98%",
			from: { scale: [0.4, 0.3], turn: -8 },
			ms: 820,
			delay: 140,
		},
	],
	/** An invite that can't be used any more: the leaves sink, and one comes off. */
	wiltedBasil: [
		{ src: "wilted-pot", x: 47.3, y: 33.4, w: 65.2, h: 82, ms: 200 },
		{
			src: "fallen-leaf",
			x: 58.6,
			y: 94.2,
			w: 20.7,
			h: 7.8,
			from: { x: -5, y: -30, turn: -55 },
			ms: 560,
			delay: 380,
		},
		{
			src: "wilted-leaves",
			x: 31.1,
			y: 4.4,
			w: 101.7,
			h: 81.9,
			pivot: "48% 43%",
			from: { scale: [0.95, 1.12] },
			ms: 900,
			waits: true,
		},
	],
	/** Buna is working on it. The steam rises for as long as it does. */
	kettle: [
		{ src: "kettle", x: 50, y: 34, w: 73.2, h: 78.1, from: { y: -6 }, ms: 420 },
		{ src: "kettle-steam", x: 35.9, y: 25.9, w: 19.7, h: 41.3, ms: 200, steam: 1 },
		{ src: "kettle-steam", x: 35.9, y: 25.9, w: 19.7, h: 41.3, ms: 200, steam: 2 },
	],
	/** Worth a taste before you rely on it: a recipe Buna completed. */
	tastingSpoon: [
		{ src: "tasting-spoon", x: 28, y: 44.2, w: 104, h: 67.8, from: { y: -6 }, ms: 420 },
	],
	/** Cooked, eaten, washed up: the plates go in one by one, the mug last. */
	dryingRack: [
		{ src: "rack", x: 27.6, y: 63.9, w: 104.8, h: 48.6, ms: 200 },
		{
			src: "plate-large",
			x: 37.7,
			y: 29.2,
			w: 34.3,
			h: 57.3,
			from: { y: -18 },
			ms: 420,
			delay: 120,
		},
		{
			src: "plate-medium",
			x: 51.6,
			y: 38,
			w: 29.9,
			h: 49.3,
			from: { y: -18 },
			ms: 420,
			delay: 230,
		},
		{ src: "plate-small", x: 66.9, y: 48.2, w: 25, h: 41.7, from: { y: -18 }, ms: 420, delay: 340 },
		{
			src: "mug",
			x: 91.6,
			y: 65.6,
			w: 34.5,
			h: 29.3,
			from: { y: -14, turn: 5 },
			ms: 420,
			delay: 480,
		},
		{ src: "rack-front", x: 27.6, y: 68.2, w: 104.2, h: 44.2, ms: 200 },
	],
} as const satisfies Record<string, readonly StillLifeLayer[]>

export type StillLifeName = keyof typeof STILL_LIVES

export function stillLifeSrc(src: string): string {
	return `/art/still-lifes/${src}.webp`
}
