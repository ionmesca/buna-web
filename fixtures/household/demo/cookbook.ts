// The demo's recipes: every one the other seeds made by title alone gets its full page (./weeknights,
// ./weekends), and the cooks behind them. Times made, last made, the ratings, a recipe's History and
// the Library's Activity all come from the one list of cooks below, so they agree everywhere.
import type { FakeDb } from "../../../src/backend/fake"
import { BAKING } from "./baking"
import { type RecipeNote, recipeBody } from "./notation"
import { dishCutout, dishDrawn, dishPhoto } from "./photos"
import { WEEKENDS } from "./weekends"
import { WEEKNIGHTS } from "./weeknights"

const DAY = 86_400_000

export const COOKBOOK: Record<string, RecipeNote> = { ...WEEKNIGHTS, ...WEEKENDS, ...BAKING }

/** A recipe's id by title; the demo's seeds only name recipes that exist. */
export function recipeCalled(db: FakeDb, title: string) {
	const recipe = db.all("recipes").find((row) => row.title === title)
	if (!recipe) throw new Error(`The demo has no recipe called “${title}”`)
	return recipe
}

const slugOf = (title: string) =>
	title
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")

/** Recipe, days ago, who cooked it; then how it went, and a note. */
type Cook = readonly [string, number, "Ana" | "Chris" | "Mia", ("up" | "down")?, string?]

const COOKS: readonly Cook[] = [
	["Yoghurt and berry bowls", 0, "Mia"],
	["Charred broccoli grain bowl", 1, "Ana", "down", "Dry. Double the tahini next time."],
	["Beef ragu with pappardelle", 2, "Chris", "up", "Three hours, not two. Worth it."],
	["Red lentil dal", 5, "Ana", "up", "Mia had seconds."],
	["Shakshuka", 6, "Chris"],
	["Weeknight chicken pie", 8, "Ana", "up"],
	["Lentil and squash soup", 9, "Ana"],
	["Yoghurt and berry bowls", 10, "Mia"],
	["Fish tacos", 11, "Chris", "up"],
	["Pea and mint soup", 12, "Chris"],
	["Mushroom risotto", 13, "Ana"],
	["Shakshuka", 15, "Ana", "up", "Harissa instead of paprika. Keep it."],
	["Old-school lasagne", 16, "Chris", "up"],
	["Lentil curry", 17, "Mia"],
	["Red lentil dal", 19, "Chris"],
	["Fish tacos", 20, "Ana"],
	["Chicken satay skewers", 21, "Chris", "down", "Too sweet for Ana. Half the honey."],
	["Weeknight chicken pie", 26, "Ana"],
	["Lentil and squash soup", 31, "Chris", "up"],
	["Shakshuka", 37, "Mia", "up", "My first one!"],
	["Red lentil dal", 48, "Ana"],
	["Weeknight chicken pie", 61, "Chris"],
	["Shakshuka", 75, "Ana"],
	["Pea and mint soup", 90, "Ana"],
	["Weeknight chicken pie", 120, "Ana", "up", "Froze half. Fine a month later."],
]

function writeCooks(db: FakeDb, householdId: string, now: number) {
	for (const row of db.all("cookLogs")) db.delete(row._id)
	for (const recipe of db.all("recipes"))
		db.patch(recipe._id, { timesMade: 0, lastMadeAt: undefined, feedbackSummary: undefined })
	for (const [title, daysAgo, actor, sentiment, note] of COOKS) {
		const recipe = recipeCalled(db, title)
		const occurredAt = now - daysAgo * DAY
		const told = sentiment !== undefined || note !== undefined
		db.insert("cookLogs", {
			householdId,
			recipeId: recipe._id,
			// History shows a cook only when it says how it went; the Plan's own cooks are "cooked".
			eventType: told ? "manual" : "cooked",
			actor,
			occurredAt,
			sentiment,
			note,
		})
		const { upCount = 0, downCount = 0 } = (recipe.feedbackSummary ?? {}) as Record<string, number>
		db.patch(recipe._id, {
			timesMade: Number(recipe.timesMade ?? 0) + 1,
			lastMadeAt: Math.max(Number(recipe.lastMadeAt ?? 0), occurredAt),
			feedbackSummary: {
				upCount: upCount + (sentiment === "up" ? 1 : 0),
				downCount: downCount + (sentiment === "down" ? 1 : 0),
			},
		})
	}
}

/** The cooks as the Plan's past days: a dinner each, with what was said of it. The last few days have
 *  their meals from the Plan's own seed (../plan.ts), and only take the words. */
function writePastMeals(db: FakeDb, householdId: string, now: number) {
	const said = (sentiment?: string, note?: string) => (sentiment ? { sentiment, note } : undefined)
	for (const [title, daysAgo, , sentiment, note] of COOKS) {
		const recipeId = recipeCalled(db, title)._id
		const date = new Date(now - daysAgo * DAY).toLocaleDateString("en-CA")
		const planned = db
			.all("mealSlots")
			.find((row) => row.date === date && row.recipeId === recipeId)
		const dish = { dishId: `cooked-${daysAgo}`, recipeId, status: "cooked" }
		const dishes = [{ ...dish, feedback: said(sentiment, note) }]
		if (planned) db.patch(planned._id, { dishes })
		else if (daysAgo > 3)
			db.insert("mealSlots", {
				householdId,
				date,
				mealType: title.startsWith("Yoghurt") ? "breakfast" : "dinner",
				status: "cooked",
				dishes,
				recipeId,
				alternatives: [],
			})
	}
}

/** Fills in every recipe by title (adding the ones no other seed made), then writes the cooks. */
export function dressCookbook(db: FakeDb, householdId: string, now: number) {
	for (const [title, note] of Object.entries(COOKBOOK)) {
		const found = db.all("recipes").find((row) => row.title === title)
		const id = found?._id ?? db.insert("recipes", { householdId, title, slug: slugOf(title) })
		// Undefined fields are left out, so a recipe keeps what its own seed gave it (its cuisine).
		const body = Object.entries(recipeBody(title, note)).filter(([, value]) => value !== undefined)
		const drawn = note.photo ? undefined : dishDrawn(slugOf(title))
		db.patch(id, {
			...Object.fromEntries(body),
			thumbUrl: drawn,
			displayUrl: drawn,
			imageUrl: note.photo ? dishPhoto(note.photo) : undefined,
			// One picture for both sizes: the demo's are small.
			cutoutUrl: note.photo ? dishCutout(note.photo) : undefined,
			cutoutThumbUrl: note.photo ? dishCutout(note.photo) : undefined,
		})
	}
	writeCooks(db, householdId, now)
	writePastMeals(db, householdId, now)
}
