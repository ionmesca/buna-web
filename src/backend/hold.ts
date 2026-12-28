// Stores that start on their first subscriber and stop after their last, and the hold that keeps one
// going a while longer (a kept screen, hidden: shell/kept.tsx). Framework-free, timed by the clock seam.
import type { Clock } from "./clock"

/**
 * Keeps a store going after its last subscriber leaves (a kept screen, hidden): asked at that
 * moment whether to hold, then holds until `start`'s release is due, unless a subscriber comes back.
 */
export interface Hold {
	active(): boolean
	/** Holds; calls `release` when the hold runs out. The returned function ends it, unreleased. */
	start(release: () => void): () => void
}

/** How long the reads of a screen that is hidden or left stay live: a return within it finds them current. */
export const KEPT_READS_HOLD_MS = 10 * 60_000

/** A hold of `ms` while `active()` says so; `releaseAll` lets go of everything it holds now. */
export function timedHold(clock: Clock, ms: number, active: () => boolean = () => true) {
	const due = new Set<() => void>()
	return {
		active,
		start(release: () => void) {
			let cancel = () => {}
			const end = () => {
				due.delete(end)
				cancel()
				release()
			}
			due.add(end)
			cancel = clock.after(ms, end)
			return () => {
				due.delete(end)
				cancel()
			}
		},
		releaseAll() {
			for (const end of [...due]) end()
		},
	}
}

/**
 * Lets go once the change of screens under way is done: React ends the old screen's subscriptions
 * and starts the new one's in one go, so what both of them read never stops in between.
 */
function handOver(release: () => void) {
	let on = true
	queueMicrotask(() => {
		if (on) release()
	})
	return () => {
		on = false
	}
}

/**
 * A store of listeners that starts on the first subscriber and stops after the last, or, with a
 * `hold` that is active then, once the hold runs out unless a subscriber comes back first.
 */
export function lazyListeners(start: () => () => void, hold?: Hold) {
	const listeners = new Set<() => void>()
	let stop: (() => void) | undefined
	let held: (() => void) | undefined
	const halt = () => {
		held = undefined
		stop?.()
		stop = undefined
	}
	return {
		emit: () => {
			for (const listener of [...listeners]) listener()
		},
		subscribe(listener: () => void) {
			listeners.add(listener)
			if (listeners.size === 1) {
				if (held) held()
				else stop = start()
				held = undefined
			}
			return () => {
				if (!listeners.delete(listener) || listeners.size > 0) return
				held = hold?.active() ? hold.start(halt) : handOver(halt)
			}
		},
	}
}
