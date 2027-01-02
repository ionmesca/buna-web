// Ana's Kitchen's Library: recipes (most without a photo), the Want to
// Try inbox, a weeknight collection, cooked and archived recipes, and imports in every state.
// Fictional throughout. `extra` adds plain recipes so paging can be exercised past one page.
import type { FakeDb } from "../../src/backend/fake"
import type { Teller, Told } from "../../src/backend/fake/handlers/library-activity"
import type { SeededHousehold } from "./index"

/** Stand-in pictures, any that ship with the app, for recipes that have a photo. */
export const PHOTOS = [
	"/art/still-lifes/bread.webp",
	"/art/still-lifes/pancake-top.webp",
	"/art/still-lifes/lemon.webp",
] as const

interface RecipeSeed {
	title: string
	minutes?: number
	cuisine?: string
	tags?: string[]
	photo?: number
	timesMade?: number
	archived?: boolean
	sourceUrl?: string
}

const RECIPES: RecipeSeed[] = [
	{ title: "Old-school lasagne", minutes: 95, cuisine: "Italian", archived: true },
	{ title: "Weeknight chicken pie", minutes: 70, tags: ["batch cooking"], timesMade: 4 },
	{ title: "Pea and mint soup", minutes: 25, tags: ["vegetarian", "quick"], timesMade: 2 },
	{ title: "Miso salmon", minutes: 30, cuisine: "Japanese", tags: ["quick"], photo: 0 },
	{ title: "Lemon farfalle", minutes: 20, cuisine: "Italian", tags: ["vegetarian", "quick"] },
	{
		title: "Shakshuka",
		minutes: 35,
		cuisine: "Middle Eastern",
		tags: ["vegetarian"],
		timesMade: 6,
	},
	{ title: "Greek salad", minutes: 15, cuisine: "Greek", tags: ["vegetarian", "quick"] },
	{ title: "Beef and ale stew", minutes: 180, cuisine: "British", tags: ["batch cooking"] },
	{ title: "Mushroom risotto", minutes: 45, cuisine: "Italian", tags: ["vegetarian"], photo: 1 },
	{ title: "Chicken satay skewers", minutes: 40, cuisine: "Indonesian", timesMade: 1 },
	{
		title: "Red lentil dal",
		minutes: 40,
		cuisine: "Indian",
		tags: ["vegetarian"],
		timesMade: 3,
		sourceUrl: "https://www.example.com/recipes/red-lentil-dal",
	},
	{ title: "Margherita pizza", minutes: 60, cuisine: "Italian", photo: 2 },
	{ title: "Buttermilk pancakes", minutes: 25, tags: ["breakfast"] },
	{ title: "Tomato and bread soup", minutes: 35, cuisine: "Italian", tags: ["vegetarian"] },
]

export interface SeededLibrary {
	recipes: Record<string, string>
	collections: { wantToTry: string; weeknight: string }
	imports: Record<"pulling" | "ready" | "failed" | "caption", string>
}

const DAY = 86_400_000

function seedRecipes(db: FakeDb, householdId: string, extra: number) {
	const ids: Record<string, string> = {}
	const now = Date.now()
	const all: RecipeSeed[] = [
		...Array.from({ length: extra }, (_, i) => ({ title: `Family recipe ${i + 1}`, minutes: 30 })),
		...RECIPES,
	]
	for (const [index, seed] of all.entries()) {
		ids[seed.title] = db.insert("recipes", {
			householdId,
			title: seed.title,
			slug: seed.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
			imageUrl: seed.photo === undefined ? undefined : PHOTOS[seed.photo],
			cuisine: seed.cuisine,
			times: seed.minutes ? { total: seed.minutes } : undefined,
			tags: seed.tags ?? [],
			timesMade: seed.timesMade ?? 0,
			lastMadeAt: seed.timesMade ? now - (index + 1) * DAY : undefined,
			deletedAt: seed.archived ? now - DAY : undefined,
			sourceUrl: seed.sourceUrl,
		})
	}
	return ids
}

function seedCollections(db: FakeDb, householdId: string, recipes: Record<string, string>) {
	const wantToTry = db.insert("recipeCollections", { householdId, name: "Want to Try" })
	const weeknight = db.insert("recipeCollections", { householdId, name: "Weeknight favourites" })
	const home = db.all("households").find((row) => row._id === householdId)
	if (home) db.patch(home._id, { trialCollectionId: wantToTry })
	const file = (collectionId: string, titles: string[]) => {
		for (const [index, title] of titles.entries()) {
			const recipeId = recipes[title]
			if (recipeId)
				db.insert("collectionMembers", { collectionId, recipeId, addedAt: 1000 + index })
		}
	}
	file(wantToTry, ["Beef and ale stew", "Tomato and bread soup", "Pea and mint soup"])
	file(weeknight, ["Lemon farfalle", "Miso salmon", "Shakshuka", "Weeknight chicken pie"])
	return { wantToTry, weeknight }
}

function seedImports(db: FakeDb, householdId: string): SeededLibrary["imports"] {
	const now = Date.now()
	const job = (fields: Record<string, unknown>) =>
		db.insert("importJobs", { householdId, createdAt: now, updatedAt: now, ...fields })
	return {
		pulling: job({
			url: "https://www.example.com/recipes/slow-roast-tomatoes",
			status: "extracting",
			platform: "blog",
			intakeContext: "url",
		}),
		ready: job({
			url: "https://www.example.com/recipes/lentil-curry",
			status: "review",
			platform: "blog",
			intakeContext: "url",
			readiness: "needs_review",
			extractedData: {
				title: "Lentil curry",
				servings: 4,
				ingredients: [
					"200 g red lentils",
					"1 onion, chopped",
					"1 tbsp curry powder",
					"400 ml coconut milk",
				],
				steps: [
					{ text: "Soften the onion with the curry powder." },
					{ text: "Add the lentils and coconut milk and simmer 20 minutes.", timerMinutes: 20 },
				],
				sourceUrl: "https://www.example.com/recipes/lentil-curry",
				sourceLabel: "example.com",
				confidence: { ingredients: [2] },
			},
		}),
		failed: job({
			url: "https://www.example.com/blog/our-holiday",
			status: "failed",
			platform: "blog",
			intakeContext: "url",
			failureKind: "no_recipe",
			error: "No recipe found",
			settledAt: now,
		}),
		caption: job({
			url: "https://www.instagram.com/reel/AbCdEf123/",
			status: "failed",
			platform: "instagram",
			intakeContext: "url",
			failureKind: "login_blocked",
			settledAt: now,
		}),
	}
}

const HOUR = 3_600_000

/** A few days of Activity, with a collection someone deleted that Undo still brings back. */
function seedActivity(db: FakeDb, householdId: string, collections: SeededLibrary["collections"]) {
	const now = Date.now()
	const id = (title: string) => String(db.all("recipes").find((row) => row.title === title)?._id)
	const deletedAt = now - 26 * HOUR
	const roasts = db.insert("recipeCollections", { householdId, name: "Sunday roasts", deletedAt })
	db.insert("changeRows", {
		runId: "seed_roasts",
		entityId: roasts,
		before: {},
		absent: ["deletedAt"],
		undone: false,
	})
	const tell = (hoursAgo: number, by: Teller, told: Told, details = {}) =>
		db.insert("auditLog", { householdId, by, told, details, createdAt: now - hoursAgo * HOUR })
	const named = (collection: string) => String(db.get(collection)?.name)
	const weeknight = named(collections.weeknight)
	const buna = { kind: "buna" } as const
	const member = (name: string) => ({ kind: "member", name }) as const
	tell(2, member("Ana"), {
		what: "filed",
		dishes: [{ recipeId: id("Miso salmon") }],
		collection: weeknight,
	})
	tell(
		5,
		buna,
		{
			what: "filed",
			dishes: [{ recipeId: id("Shakshuka") }],
			collection: named(collections.wantToTry),
		},
		{ reason: "You asked for more vegetarian dinners" },
	)
	tell(
		26,
		member("Chris"),
		{ what: "deletedCollection", names: ["Sunday roasts"] },
		{ runId: "seed_roasts" },
	)
	tell(72, member("Ana"), { what: "createdCollection", names: [weeknight] })
	const dal = db.all("recipes").find((row) => row.title === "Red lentil dal")
	if (dal)
		db.insert("cookLogs", {
			householdId,
			recipeId: dal._id,
			eventType: "cooked",
			actor: "Ana",
			occurredAt: now - 30 * HOUR,
		})
}

export function seedLibrary(
	db: FakeDb,
	{ householdId }: SeededHousehold,
	options: { extra?: number; imports?: boolean } = {},
): SeededLibrary {
	const recipes = seedRecipes(db, householdId, options.extra ?? 0)
	const collections = seedCollections(db, householdId, recipes)
	seedActivity(db, householdId, collections)
	const imports =
		options.imports === false ? ({} as SeededLibrary["imports"]) : seedImports(db, householdId)
	return { recipes, collections, imports }
}

/**
 * A second household Ana belongs to, not her default: a test switches her to it (as another tab
 * would) with `householdMembers:setDefaultHousehold`.
 */
export function seedSecondHousehold(db: FakeDb, { userIds }: SeededHousehold, name = "The cabin") {
	const householdId = db.insert("households", {
		name,
		measurementSystem: "metric",
		defaultServings: 2,
	})
	db.insert("householdMembers", { householdId, userId: userIds.ana, role: "owner" })
	return householdId
}
