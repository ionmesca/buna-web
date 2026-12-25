// The kept screens' reads (kept.tsx): a hidden screen's live reads are held, so a return within
// KEPT_READS_HOLD_MS finds them current; nothing is held while a screen is shown or once it is gone.
import { useEffect, useLayoutEffect, useState } from "react"
import { timedHold, useBackend } from "@/backend"

/** How long a hidden kept screen's reads stay live: a return within it finds them current. */
export const KEPT_READS_HOLD_MS = 10 * 60_000

type ScreenHold = ReturnType<typeof timedHold> & { hidden: boolean }

/** One hold per kept screen, holding only while it is hidden, let go when the screen goes. */
export function useScreenHolds<Id extends string>(drawn: Id[], shown: Id | null) {
	const { clock } = useBackend()
	const [holds] = useState(() => new Map<Id, ScreenHold>())
	const holdOf = (id: Id) => {
		let hold = holds.get(id)
		if (!hold) {
			const made: ScreenHold = Object.assign(
				timedHold(clock, KEPT_READS_HOLD_MS, () => made.hidden),
				{ hidden: false },
			)
			hold = made
			holds.set(id, hold)
		}
		return hold
	}
	// Before the commit's effects let go of a screen being hidden (its reads leave in passive effects).
	useLayoutEffect(() => {
		for (const [id, hold] of holds) hold.hidden = id !== shown
	})
	useEffect(() => {
		for (const [id, hold] of holds)
			if (!drawn.includes(id)) {
				hold.releaseAll()
				holds.delete(id)
			}
	})
	// Shown again, its reads came back during this commit; any still held were left behind (a pane
	// or a sheet its new search closed) and go now.
	useEffect(() => {
		if (shown) holds.get(shown)?.releaseAll()
	}, [holds, shown])
	useEffect(
		() => () => {
			for (const hold of holds.values()) hold.releaseAll()
		},
		[holds],
	)
	return holdOf
}
