// What someone other than the hand on this screen just changed (native AppStore.agentChanges): the
// keys of the things an agent's turn touched, for the short wash where they show. A key outlives the
// change by a few seconds, so the wash still plays when the change is made in one room and the person
// opens the other; once it has played it is over, so coming back does not play it again. Keys are the
// caller's: this file knows nothing about what they name.
import { useEffect, useSyncExternalStore } from "react"

/** How long after the last change its things still light up. */
export const JUST_CHANGED_MS = 8000
/** How long a thing on screen keeps its light (`--dur-highlight-hold`): after that it has been seen. */
export const SEEN_MS = 2200

type Changes = ReadonlyMap<string, number>

const NONE: Changes = new Map()
let changes: Changes = NONE
let forget: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function set(next: Changes) {
	changes = next
	for (const listener of listeners) listener()
}

/** Notes these keys as changed now. */
export function noteChanged(keys: readonly string[]): void {
	if (!keys.length) return
	const now = Date.now()
	set(new Map([...changes, ...keys.map((key) => [key, now] as const)]))
	clearTimeout(forget)
	forget = setTimeout(() => set(NONE), JUST_CHANGED_MS)
}

const subscribe = (listener: () => void) => {
	listeners.add(listener)
	return () => listeners.delete(listener)
}

/** When each thing last changed, by key; empty a few seconds after the last change. */
export const justChanged = (): Changes => changes

/** When this thing was just changed, for the row that shows it; undefined once it has been seen. */
export function useJustChanged(key: string): number | undefined {
	const at = useSyncExternalStore(subscribe, () => changes.get(key))
	useEffect(() => {
		if (at === undefined) return
		setTimeout(() => {
			if (changes.get(key) === at) set(new Map([...changes].filter(([other]) => other !== key)))
		}, SEEN_MS)
	}, [key, at])
	return at
}
