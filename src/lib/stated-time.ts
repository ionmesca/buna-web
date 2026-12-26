// The durations a step's own text states, and which of a recipe's timers may be offered by them.
// Pure: no React, no backend. Mirrors native StatedTime.swift.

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

/**
 * Whether a timer may be offered. A trusted recipe (never imported, or a cook-ready import) offers
 * all of them. Any other import offers a timer only when the step's own text states that time: the
 * cook reads that text anyway, so the timer is as right as the step, and a time the model made up
 * stays off (owner ruling, 2026-11-12).
 */
export function offersTime(minutes: number, text: string, trusted: boolean): boolean {
	if (!(minutes > 0)) return false
	return trusted || statedMinutes(text).some((stated) => Math.abs(stated - minutes) < 0.01)
}
