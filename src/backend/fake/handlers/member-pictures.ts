// Which of Buna's own pictures each member of a household goes by without a photo, as in the backend's
// memberPictures.ts: the one on their kitchen card, else the next free animal, in the order they joined.
import type { FakeDb } from "../db"

/** In the order they are handed out: the next free one, never by a person's name or looks. */
const ANIMALS = "sheep pig duck rabbit hen cow hedgehog snail squirrel toucan crab turtle".split(
	" ",
)

export const freeAnimal = (taken: readonly string[]): string =>
	ANIMALS.find((animal) => !taken.includes(animal)) ?? String(ANIMALS[taken.length % 12])

const first = (name: unknown) => String(name).trim().split(/\s+/)[0]?.toLowerCase()

export function memberPictures(
	db: FakeDb,
	members: ReadonlyArray<{ userId: unknown; name: string; joinedAt: number }>,
): Map<unknown, string> {
	const cards = db.all("kitchenPeople")
	const taken = cards.map((card) => String(card.picture))
	const pictures = new Map<unknown, string>()
	const joined = [...members].sort((a, b) => a.joinedAt - b.joinedAt)
	const used = new Set<unknown>()
	for (const { userId, name } of joined) {
		const card =
			cards.find((each) => each.userId === userId) ??
			cards.find((each) => !each.userId && first(each.name) === first(name))
		if (!card || used.has(card._id)) continue
		used.add(card._id)
		pictures.set(userId, String(card.picture))
	}
	for (const { userId } of joined) {
		if (pictures.has(userId)) continue
		const picture = freeAnimal(taken)
		taken.push(picture)
		pictures.set(userId, picture)
	}
	return pictures
}
