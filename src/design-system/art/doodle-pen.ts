// The pen's schedule for one drawing (native DoodlePen): lines one at a time at 520 box-units
// per second, a 40 ms lift between lines, the whole drawing clamped to 0.55–1.0 s, no line
// shorter than 0.08 s. A short line is pinned at the minimum and its time comes out of the long
// lines, so the 1.0 s cap holds. Times in milliseconds.

const SPEED = 0.52 // box units per ms
const LIFT = 40
const SHORTEST = 80
const WHOLE = { min: 550, max: 1000 }

export interface PenSchedule {
	starts: number[]
	durations: number[]
	/** When the first line (the outline) ends: the colour blocks stamp in here. */
	outlineClosed: number
	/** When the last line ends. */
	end: number
}

function shareDurations(lengths: number[], drawing: number): number[] {
	const pinned = new Set<number>()
	for (;;) {
		const free = lengths.reduce((sum, length, i) => (pinned.has(i) ? sum : sum + length), 0)
		const budget = drawing - SHORTEST * pinned.size
		const durations = lengths.map((length, i) =>
			pinned.has(i) || free <= 0 ? SHORTEST : (budget * length) / free,
		)
		const short = lengths
			.map((_, i) => i)
			.filter((i) => !pinned.has(i) && (durations[i] ?? 0) < SHORTEST)
		if (short.length === 0) return durations
		for (const i of short) pinned.add(i)
	}
}

export function penSchedule(lengths: number[], delay = 0): PenSchedule {
	const total = Math.max(
		lengths.reduce((sum, length) => sum + length, 0),
		1,
	)
	const whole = Math.min(WHOLE.max, Math.max(WHOLE.min, total / SPEED))
	const durations = shareDurations(lengths, whole - LIFT * Math.max(lengths.length - 1, 0))
	const starts: number[] = []
	let t = delay
	for (const duration of durations) {
		starts.push(t)
		t += duration + LIFT
	}
	const outlineClosed = (starts[0] ?? delay) + (durations[0] ?? 0)
	return { starts, durations, outlineClosed, end: t - (durations.length ? LIFT : 0) }
}
