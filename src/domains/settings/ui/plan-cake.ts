// The cake stand on the Plan card, as data: the layers the pavlova is put together from when a
// household gets Cloud Plus, where each sits in the photo (shares of it, in percent) and when it
// comes in. The files are cut from one photo (public/art/plan-cake), so together they are that photo.

/** The photo, and how many of its rows, from the top, hold only the cake. */
export const PHOTO = { width: 1536, height: 770, rise: 152 } as const

export const cakeSrc = (file: string) => `/art/plan-cake/${file}.webp`

export interface CakeLayer {
	file: string
	x: number
	y: number
	w: number
	/** When it starts, ms after the first. */
	at: number
}

/** The nest on the free stand grows into this. */
export const MERINGUE: CakeLayer = { file: "meringue", x: 25.13, y: 18.57, w: 46.48, at: 0 }
export const CREAM: CakeLayer = { file: "cream", x: 29.43, y: 11.17, w: 40.69, at: 380 }

/** Back to front, as they lie. They fall in a different order: the middle first, then outwards. */
export const BERRIES: readonly CakeLayer[] = [
	{ file: "berries-1", x: 31.18, y: 11.56, w: 9.11, at: 900 },
	{ file: "berries-2", x: 50.72, y: 7.79, w: 8.53, at: 850 },
	{ file: "berries-3", x: 55.14, y: 13.12, w: 8.66, at: 980 },
	{ file: "berries-4", x: 38.93, y: 8.96, w: 6.84, at: 800 },
	{ file: "berries-5", x: 51.17, y: 11.56, w: 5.27, at: 760 },
	{ file: "berries-6", x: 45.7, y: 6.75, w: 5.79, at: 680 },
	{ file: "berries-7", x: 40.04, y: 2.34, w: 11.46, at: 1190 },
	{ file: "berries-8", x: 42.25, y: 12.99, w: 5.66, at: 720 },
	{ file: "berries-9", x: 58.66, y: 22.34, w: 7.75, at: 1090 },
	{ file: "berries-10", x: 37.57, y: 17.79, w: 5.79, at: 940 },
	{ file: "berries-11", x: 31.58, y: 21.69, w: 4.95, at: 1140 },
	{ file: "berries-12", x: 41.93, y: 16.23, w: 9.05, at: 1030 },
]

/** A few miss the cake and land on the counter, last. */
export const FALLEN: CakeLayer = { file: "fallen", x: 56.25, y: 82.21, w: 17.64, at: 1290 }

const STEPS = 24

/** A spring from `from` to 1 with a little give, as keyframes: `at` turns its value into a frame. */
export function springFrames(from: number, at: (value: number) => Keyframe): Keyframe[] {
	return Array.from({ length: STEPS + 1 }, (_, i) => {
		const t = i / STEPS
		const left = i === STEPS ? 0 : Math.exp(-4.4 * t) * Math.cos(5 * t)
		return at(1 + (from - 1) * left)
	})
}

/** A fall from `height`, one small bounce, and rest: distances above the landing place. */
export function fallFrames(height: number, at: (above: number, t: number) => Keyframe): Keyframe[] {
	const land = 0.62
	return Array.from({ length: STEPS + 1 }, (_, i) => {
		const t = i / STEPS
		if (t <= land) return at(height * (1 - (t / land) ** 2), t)
		const hop = (t - land) / (1 - land)
		return at(height * 0.07 * 4 * hop * (1 - hop), t)
	})
}
