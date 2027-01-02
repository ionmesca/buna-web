// What happens to a cook that is left: begun and not finished, it waits in hand (CookInHand.tsx), under the
// dish that is to be cooked next. While it is on screen it has no pill.
import { useEffect, useLayoutEffect } from "react"
import { useSession } from "@/backend"
import { cooksInHand } from "@/lib/cook-in-hand"
import { inHand } from "./in-hand"
import type { CookViewProps } from "./types"
import type { CookSession } from "./useCookSession"

export function useInHandAfter(
	{ recipe, meal, queue, servings }: CookViewProps,
	{ state, key, ended }: CookSession,
) {
	const session = useSession()
	const by = session.status === "signedIn" ? session.user.id : undefined
	useLayoutEffect(() => cooksInHand.show(key), [key])
	const next = state.phase === "handoff" ? queue?.next : undefined
	const moved = next !== undefined || state.step > 0 || state.timers.length > 0
	useEffect(() => {
		if (!by || ended.current || state.phase === "done") return
		// Only looked at is not begun; what was begun stays so, at its first step again or at the next dish's.
		if (!moved && !cooksInHand.has(key)) return
		const dish = next ?? { recipeId: recipe._id, title: recipe.title, imageUrl: recipe.imageUrl }
		const at = meal && { slotId: meal.slotId, dishId: next?.dishId ?? meal.dishId }
		cooksInHand.keep(inHand(dish, { key, by, meal: at, servings: next ? undefined : servings }))
	}, [by, ended, state.phase, moved, key, next, recipe, meal, servings])
}
