// The clock seam (ADR 0004): "now" and timers, real in the app and fake in tests, so Plan's
// "today", cook timers, the voice controller and the reconnect grace window are testable without
// waiting. Domains receive a Clock; they never read Date.now() or call setTimeout for behaviour.

export interface Clock {
	/** Milliseconds since the epoch. */
	now(): number
	/** Runs `fn` once after `ms`; the returned function cancels it (safe to call twice). */
	after(ms: number, fn: () => void): () => void
}

export const realClock: Clock = {
	now: () => Date.now(),
	after(ms, fn) {
		const handle = globalThis.setTimeout(fn, ms)
		return () => globalThis.clearTimeout(handle)
	},
}
