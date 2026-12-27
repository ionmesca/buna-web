// The cake stand on the Plan page, as data: the pieces the pavlova is put together from, where each
// sits in the picture (shares of it, in percent) and when it comes in. The pieces are cut out of the
// whole cake (public/art/plan-cake), so together they are that picture.

export const cakeSrc = (file: string) => `/art/plan-cake/${file}.webp`

export interface CakeLayer {
	file: string
	x: number
	y: number
	w: number
	/** When it starts, ms after the first. */
	at: number
}

/** The meringue with its cream on. The nest on the free stand grows into it. */
export const CAKE: CakeLayer = { file: "cake", x: 3.67, y: 9.81, w: 92.74, at: 0 }

/** Back to front, as they lie. They fall in a different order: the pile grows
 *  from the middle, front berries after the ones they cover. */
export const BERRIES: readonly CakeLayer[] = [
	{ file: "berries-1", x: 47.13, y: 4.07, w: 15.55, at: 750 },
	{ file: "berries-2", x: 38.2, y: 6.86, w: 9.25, at: 850 },
	{ file: "berries-3", x: 33.25, y: 10.53, w: 12.92, at: 710 },
	{ file: "berries-4", x: 62.52, y: 9.01, w: 8.29, at: 890 },
	{ file: "berries-5", x: 26.79, y: 11.72, w: 8.85, at: 985 },
	{ file: "berries-6", x: 46.09, y: 10.21, w: 11.88, at: 680 },
	{ file: "berries-7", x: 17.54, y: 15.63, w: 13.88, at: 1085 },
	{ file: "berries-8", x: 35.33, y: 15.55, w: 15.15, at: 780 },
	{ file: "berries-9", x: 57.42, y: 13.56, w: 16.91, at: 820 },
	{ file: "berries-10", x: 71.05, y: 17.7, w: 10.53, at: 1050 },
	{ file: "berries-11", x: 28.63, y: 19.7, w: 16.91, at: 950 },
	{ file: "berries-12", x: 44.98, y: 18.66, w: 12.6, at: 920 },
	{ file: "berries-13", x: 64.91, y: 19.78, w: 7.18, at: 1015 },
	{ file: "berries-14", x: 70.57, y: 24, w: 15.47, at: 1120 },
	{ file: "berries-15", x: 20.65, y: 26.16, w: 7.42, at: 1190 },
	{ file: "berries-16", x: 38.92, y: 27.59, w: 7.42, at: 1155 },
]

/** Every piece of the whole cake, back to front. */
export const CAKE_LAYERS: readonly CakeLayer[] = [CAKE, ...BERRIES]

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
