// The durations a step's own text states, for Cook's timer rule (rules.ts `stepTimers`). Pure: no
// React, no backend. Mirrors native StatedTime.swift.

const NUMBER = String.raw`(\d+(?:[.,]\d+)?(?:\s*(?:½|¼|¾))?|½|¼|¾)`
const STATED_TIME = new RegExp(
	String.raw`${NUMBER}(?:\s*(?:-|–|to)\s*${NUMBER})?\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b`,
	"giu",
)
const FRACTIONS: Record<string, number> = { "½": 0.5, "¼": 0.25, "¾": 0.75 }

function number(value: string): number {
	const fraction = Object.keys(FRACTIONS).find((f) => value.includes(f))
	const whole = Number.parseFloat(value.replace(",", ".").replace(/[½¼¾]/gu, "")) || 0
	return whole + (fraction ? (FRACTIONS[fraction] ?? 0) : 0)
}

/** Every duration the step's own text states, in minutes, both ends of a range included. */
export function statedMinutes(text: string): number[] {
	const minutes: number[] = []
	for (const match of text.matchAll(STATED_TIME)) {
		const unit = (match[3] ?? "").toLowerCase()
		const scale = unit.startsWith("h") ? 60 : unit.startsWith("s") ? 1 / 60 : 1
		for (const value of [match[1], match[2]]) if (value) minutes.push(number(value) * scale)
	}
	return minutes
}
