// The demo household's pictures as URLs. Vite serves them from here in dev, Storybook and the
// browser tests; nothing outside the demo imports them, so a production build never ships one
// (scripts/check-dist.ts keeps fixtures out). Who owns them: photos/NOTICE.md.
const DISHES = import.meta.glob<string>("./photos/dishes/*.webp", {
	eager: true,
	query: "?url",
	import: "default",
})
const CUTS = import.meta.glob<string>("./photos/cuts/*.webp", {
	eager: true,
	query: "?url",
	import: "default",
})
const DRAWN = import.meta.glob<string>("./photos/drawn/*.webp", {
	eager: true,
	query: "?url",
	import: "default",
})
const LARDER = import.meta.glob<string>("./photos/larder/*.webp", {
	eager: true,
	query: "?url",
	import: "default",
})
const PEOPLE = import.meta.glob<string>("./photos/people/*.webp", {
	eager: true,
	query: "?url",
	import: "default",
})

function pick(photos: Record<string, string>, path: string) {
	const url = photos[path]
	if (!url) throw new Error(`No demo picture at ${path}`)
	return url
}

export const dishPhoto = (name: string) => pick(DISHES, `./photos/dishes/${name}.webp`)
/** The dish cut out of its photo, for the few the catalog has one of. */
export const dishCutout = (name: string): string | undefined => CUTS[`./photos/cuts/${name}.webp`]
/** What the backend draws of a recipe without a photo: three of its ingredients standing in a row. */
export const dishDrawn = (slug: string): string | undefined => DRAWN[`./photos/drawn/${slug}.webp`]
export const larderPhoto = (name: string) => pick(LARDER, `./photos/larder/${name}.webp`)
export const personPhoto = (name: string) => pick(PEOPLE, `./photos/people/${name}.webp`)
