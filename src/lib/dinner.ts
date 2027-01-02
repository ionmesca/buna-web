// Whether a recipe is somebody's dinner. A household's recipes don't say which meal they are for: only their tags
// and their name do.

const NOT_DINNER =
	/\b(porridge|oats|granola|berr(y|ies)|(breakfast|dessert|snack|drink|smoothie|pancake|waffle|muffin|cookie|brownie|cheesecake|crumble|ice[ -]cream)s?)\b/i

/** Only as a tag: meatballs in tomato sauce are a dinner. */
const PART_OF_ONE = /\b(sauces?|dressings?|dips?|baking|baked goods|cocktails?|brunch)\b/i

export const isDinner = ({ title, tags = [] }: { title: string; tags?: readonly string[] }) =>
	!NOT_DINNER.test([title, ...tags].join(" ")) && !tags.some((tag) => PART_OF_ONE.test(tag))

/** From this hour on, tonight's dinner is over. */
export const LATE_HOUR = 21
