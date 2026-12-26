// A Library of about 150, as a household has after a year or two: for judging speed. The demo's own
// dishes again, one in five without its photo, and only what the Library reads of them.
import type { FakeDb } from "../../../src/backend/fake"

const COPIES = 120

export function seedManyRecipes(db: FakeDb, householdId: string) {
	const dishes = db
		.all("recipes")
		.filter((row) => row.householdId === householdId && !row.deletedAt && row.imageUrl)
	for (let n = 0; n < COPIES; n += 1) {
		const dish = dishes[n % dishes.length]
		if (!dish) return
		const { cuisine, times, tags, timesMade, lastMadeAt, imageUrl } = dish
		db.insert("recipes", {
			householdId,
			title: `${dish.title} no. ${n + 2}`,
			slug: `${dish.slug}-${n + 2}`,
			...{ cuisine, times, tags, timesMade, lastMadeAt },
			imageUrl: n % 5 === 4 ? undefined : imageUrl,
		})
	}
}
