// The Plan's rolling forward window (native PlanForwardHorizon, owner ruling 2026-07-26): a reach
// to the end always widens short of the cap, a prefetch gives up once a wider window finds
// nothing new, a reach that arrives while a window is in flight is queued, never lost, and a
// failed extension rolls back to the last good width.
import { expect, test } from "vitest"
import {
	HORIZON,
	initialHorizon,
	noteArrival,
	requestPrefetch,
	requestUserReach,
	rollBackFailedExtension,
} from "./machine"

test("the window starts at 7 days and a reach to the end widens it by 7", () => {
	const start = initialHorizon()
	expect(start.days).toBe(7)
	const { state, open } = requestUserReach(start, 4)
	expect(open).toBe(true)
	expect(state).toMatchObject({ days: 14, extending: true })
})

test("a gap week never latches the window: a reach after an empty answer still widens", () => {
	let state = requestUserReach(initialHorizon(), 4).state
	state = noteArrival(state, 4).state // week two was empty: nothing new
	expect(state.prefetchExhausted).toBe(true)
	expect(requestPrefetch(state, 4).open).toBe(false)
	const reach = requestUserReach(state, 4)
	expect(reach.open).toBe(true)
	// Past an empty week it looks all the way out at once, where the party in week three is.
	expect(reach.state.days).toBe(HORIZON.max)
})

test("weeks that find meals widen a week at a time; an empty one sends the next reach to the cap", () => {
	let state = requestUserReach(initialHorizon(), 4).state
	state = noteArrival(state, 6).state // week two found more
	state = requestUserReach(state, 6).state
	expect(state.days).toBe(21)
	state = noteArrival(state, 6).state // week three found nothing
	state = requestUserReach(state, 6).state
	expect(state.days).toBe(HORIZON.max)
	// Rolled back from the jump, it is back where it was, and the next reach tries the jump again.
	const rolled = rollBackFailedExtension(state).state
	expect(rolled.days).toBe(21)
	expect(requestUserReach(rolled, 6).state.days).toBe(HORIZON.max)
})

test("a quiet household reaches the cap in three asks, not twenty-six", () => {
	let state = initialHorizon()
	let asks = 1
	for (;;) {
		const reach = requestUserReach(state, 0)
		if (!reach.open) break
		asks++
		state = noteArrival(reach.state, 0).state
	}
	expect(state.days).toBe(HORIZON.max)
	expect(asks).toBe(3)
})

test("a reach that lands while a window is in flight is queued and issued on arrival", () => {
	let state = requestPrefetch(initialHorizon(), 4).state
	const busy = requestUserReach(state, 4)
	expect(busy.open).toBe(false)
	state = busy.state
	expect(state.queuedReach).toBe(true)
	const arrived = noteArrival(state, 6)
	expect(arrived.open).toBe(true)
	expect(arrived.state).toMatchObject({ days: 21, extending: true, queuedReach: false })
})

test("a failed extension rolls back to the last good width and drops a queued reach", () => {
	let state = requestUserReach(initialHorizon(), 4).state
	state = requestUserReach(state, 4).state
	const rolled = rollBackFailedExtension(state)
	expect(rolled.rolledBack).toBe(true)
	expect(rolled.state).toMatchObject({ days: 7, extending: false, queuedReach: false })
	// A failure with no extension in flight belongs to the screen, not the window.
	expect(rollBackFailedExtension(initialHorizon()).rolledBack).toBe(false)
})

test("the window stops at 26 weeks", () => {
	let state = initialHorizon()
	for (let i = 0; i < 40; i++) {
		const reach = requestUserReach(state, i)
		state = reach.open ? noteArrival(reach.state, i + 1).state : reach.state
	}
	expect(state.days).toBe(HORIZON.max)
	expect(requestUserReach(state, 99).open).toBe(false)
})
