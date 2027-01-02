// What a question can say about where it was asked; the backend reads the recipe itself.

/** Where in Cook a question was asked. Positions are the recipe's own, from 0. */
export interface ChatAbout {
	recipeId: string
	step?: number
	ingredient?: number
	/** How the cook reads the recipe, so the answer can speak in the same amounts. */
	servings?: number
	units?: "metric" | "us"
}
