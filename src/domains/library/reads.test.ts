import { expect, test } from "vitest"
import { readRecipePage } from "./reads"

const read = (fields: Record<string, string>) =>
	readRecipePage({
		recipes: [{ _id: "r1", _creationTime: 1, title: "Dal", ...fields }],
		hasMore: false,
		cursor: null,
	}).items[0]

test("a cuisine has one name, however the recipe writes it", () => {
	const written = ["italian", "Italian", "middle-eastern", " "]
	expect(written.map((cuisine) => read({ cuisine })?.cuisine)).toEqual([
		"Italian",
		"Italian",
		"Middle Eastern",
		undefined,
	])
	expect(read({})?.cuisine).toBeUndefined()
})

test("a card shows the small picture and knows when it is drawn, not a photo", () => {
	const photo = "https://files.example/photo.jpg"
	const small = "https://files.example/small.webp"
	expect(read({ imageUrl: photo, thumbUrl: small })).toMatchObject({
		imageUrl: small,
		drawn: false,
	})
	expect(read({ thumbUrl: small })).toMatchObject({ imageUrl: small, drawn: true })
	expect(read({})).toMatchObject({ imageUrl: undefined, drawn: false })
})
