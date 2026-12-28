// What Buna's public catalog says of each recipe that comes with a self-hosted Buna, and the name the
// two know it by (self-host/catalog/about.json, built by scripts/build-self-host-about.ts).

/** What self-host/catalog/about.json says of a recipe. */
export interface About {
	summary?: string
	meal: string
	/** The total, when the source gives one. */
	minutes?: number
	/** What the steps add up to, when it doesn't. */
	minutesAtLeast?: number
	diets: string[]
	contains: string[]
	mayContain: string[]
}

/** A recipe's name at heybuna.com, which its photo carries. */
export const slugOfPhoto = (imageUrl: unknown): string | undefined =>
	/^https:\/\/heybuna\.com\/catalog\/images\/\d+\/([a-z0-9-]+)\.webp$/.exec(String(imageUrl))?.[1]
