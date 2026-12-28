// What happens to a cook that is left: begun and not finished, it waits in hand (CookInHand.tsx), under the
// dish that is to be cooked next. While it is on screen it has no pill.
import { useEffect, useLayoutEffect } from "react"
import { useSession } from "@/backend"
import { cooksInHand } from "@/lib/cook-in-hand"
import { cookPath } from "../rules"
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
	const begun = next !== undefined || state.step > 0 || state.timers.length > 0
	useEffect(() => {
		if (!by || ended.current || state.phase === "done") return
		if (!begun) return cooksInHand.drop(key)
		const dish = next ?? { recipeId: recipe._id, title: recipe.title, imageUrl: recipe.imageUrl }
		const at = meal && { slotId: meal.slotId, dishId: next?.dishId ?? meal.dishId }
		cooksInHand.keep({
			key,
			href: cookPath(dish.recipeId, { meal: at, servings: next ? undefined : servings }),
			title: dish.title,
			image: dish.imageUrl,
			recipeId: dish.recipeId,
			...at,
			by,
		})
	}, [by, ended, state.phase, begun, key, next, recipe, meal, servings])
}
