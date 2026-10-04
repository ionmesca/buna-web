// The Read page's address, apart from the handlers so that importing it keeps them lazy.

/**
 * The Read page's address: `/recipes/<id>`, with the meal it was opened from and, coming back from
 * Cook or Done, the servings it showed. A dish without its slot names nothing, so it is dropped.
 */
export function recipePath(
	recipeId: string,
	meal?: { slotId?: string; dishId?: string },
	servings?: number,
): string {
	const search = new URLSearchParams()
	if (meal?.slotId) search.set("slot", meal.slotId)
	if (meal?.slotId && meal.dishId) search.set("dish", meal.dishId)
	if (servings !== undefined) search.set("servings", String(servings))
	const query = search.toString()
	return `/recipes/${encodeURIComponent(recipeId)}${query ? `?${query}` : ""}`
}
