// What one open Read page remembers while it is open (native RecipeDetailStore): the servings the
// stepper is on, which ingredients are gathered, and whether the missing ones were just sent to the
// list. Servings may live in the URL (`?servings=`), so the route can own them.
import { useState } from "react"

const MIN_SERVINGS = 1
const MAX_SERVINGS = 20

export interface ReadState {
	servings: number
	maxServings: number
	/** Selected servings over the recipe's own: what every amount is multiplied by. */
	scale: number
	stepServings(delta: 1 | -1): void
	gathered: ReadonlySet<number>
	toggleGathered(index: number): void
	/** The cart sent this recipe's missing ingredients; its offer stands down until reopened. */
	added: boolean
	setAdded(added: boolean): void
}

export function useReadState(
	base: number,
	controlled?: { servings?: number; onServingsChange?: (servings: number) => void },
): ReadState {
	const [own, setOwn] = useState<number>()
	const [gathered, setGathered] = useState<ReadonlySet<number>>(() => new Set())
	const [added, setAdded] = useState(false)
	const servings = controlled?.servings ?? own ?? base
	return {
		servings,
		maxServings: MAX_SERVINGS,
		scale: servings / base,
		stepServings(delta) {
			const next = Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, servings + delta))
			if (next === servings) return
			if (controlled?.onServingsChange) controlled.onServingsChange(next)
			else setOwn(next)
		},
		gathered,
		toggleGathered(index) {
			setGathered((previous) => {
				const next = new Set(previous)
				if (!next.delete(index)) next.add(index)
				return next
			})
		},
		added,
		setAdded,
	}
}
