import { describe, expect, it } from "vitest"
import { penSchedule } from "./doodle-pen"
import { DOODLE_NAMES, DOODLES } from "./doodles.art"

function scheduleOf(name: string) {
	const art = DOODLES[name]
	if (!art) throw new Error(`no drawing ${name}`)
	return penSchedule(art.lines.map((line) => line.length))
}

describe("penSchedule", () => {
	it("draws every drawing in 0.55 to 1.0 s, one line at a time, none shorter than 80 ms", () => {
		for (const name of DOODLE_NAMES) {
			const { starts, durations, end } = scheduleOf(name)
			expect(end, name).toBeGreaterThanOrEqual(549.9)
			expect(end, name).toBeLessThanOrEqual(1000.1)
			for (const [i, duration] of durations.entries()) {
				expect(duration, `${name} line ${i}`).toBeGreaterThanOrEqual(79.9)
				if (i > 0)
					expect(starts[i], name).toBeCloseTo((starts[i - 1] ?? 0) + (durations[i - 1] ?? 0) + 40)
			}
		}
	})

	it("pins the pancakes at the 1.0 s cap and the drumstick at the 0.55 s floor, like native", () => {
		expect(scheduleOf("pancakes").end).toBeCloseTo(1000)
		expect(scheduleOf("drumstick").end).toBeCloseTo(550)
	})

	it("stamps the colour blocks when the outline closes, after any delay", () => {
		const { starts, durations, outlineClosed } = penSchedule([100, 20, 60], 200)
		expect(starts[0]).toBe(200)
		expect(outlineClosed).toBeCloseTo(200 + (durations[0] ?? 0))
	})

	it("paces lines by their length", () => {
		const { durations } = penSchedule([300, 150])
		expect((durations[0] ?? 0) / (durations[1] ?? 1)).toBeCloseTo(2)
	})
})
