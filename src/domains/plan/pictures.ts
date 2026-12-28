/** The pictures of a dish, as its recipe has them. */
export interface DishPictures {
	/** The photo, or what is drawn of a recipe without one. */
	imageUrl?: string
	/** `imageUrl` is drawn from the ingredients: a pale picture. */
	drawn?: boolean
	/** The dish by itself, cut out of its photo: a recipe from Buna's catalog has it, large and small. */
	cutoutUrl?: string
	cutoutThumbUrl?: string
}

export const picturesOf = (recipe: DishPictures | undefined): DishPictures => ({
	imageUrl: recipe?.imageUrl,
	drawn: recipe?.drawn,
	cutoutUrl: recipe?.cutoutUrl,
	cutoutThumbUrl: recipe?.cutoutThumbUrl,
})
