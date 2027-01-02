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

const CATALOG_PHOTO = /^https:\/\/heybuna\.com\/catalog\/photos\/([a-z0-9-]+)-\d+\.\w+$/

/** The catalog keeps the dish by itself for each of its photos: a recipe that has the photo has it, too. */
export function catalogCutout(photo: string | undefined): string | undefined {
	const slug = photo && CATALOG_PHOTO.exec(photo)?.[1]
	return slug ? `https://heybuna.com/catalog/cuts/${slug}-1000.webp` : undefined
}

export const picturesOf = (recipe: DishPictures | undefined): DishPictures => ({
	imageUrl: recipe?.imageUrl,
	drawn: recipe?.drawn,
	cutoutUrl: recipe?.cutoutUrl,
	cutoutThumbUrl: recipe?.cutoutThumbUrl,
})
