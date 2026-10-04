// The Read page's address, apart from the handlers so that importing it keeps them lazy.

/** The Read page's address: `/recipes/<id>`, with the meal it was opened from. */
export function recipePath(recipeId: string, meal?: { slotId?: string; dishId?: string }): string {
	const search = new URLSearchParams()
	if (meal?.slotId) search.set("slot", meal.slotId)
	if (meal?.slotId && meal.dishId) search.set("dish", meal.dishId)
	const query = search.toString()
	return `/recipes/${encodeURIComponent(recipeId)}${query ? `?${query}` : ""}`
}
