// The fake clock (ADR 0004): time moves only when a test says so.
import type { Clock } from "../clock"

export interface FakeClock extends Clock {
	/** Moves time forward, firing every timer that falls due, in order. */
	advance(ms: number): void
}

/** A fixed Monday morning, so tests never depend on the day they run. */
export const FAKE_NOW = Date.parse("2026-10-05T09:00:00.000Z")

export function createFakeClock(start = FAKE_NOW): FakeClock {
	let now = start
	let nextId = 0
	const timers = new Map<number, { due: number; fn: () => void }>()
	return {
		now: () => now,
		after(ms, fn) {
			const id = nextId++
			timers.set(id, { due: now + Math.max(0, ms), fn })
			return () => {
				timers.delete(id)
			}
		},
		advance(ms) {
			const target = now + ms
			for (;;) {
				const due = [...timers]
					.filter(([, t]) => t.due <= target)
					.sort(([, a], [, b]) => a.due - b.due)
				const first = due[0]
				if (!first) break
				const [id, timer] = first
				timers.delete(id)
				now = timer.due
				timer.fn()
			}
			now = target
		},
	}
}
