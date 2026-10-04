/**
 * The Library's part of Ana's Kitchen (S5): more recipes than one Library page (48) holds, so a
 * search and a collection can reach past page one, a few with cuisines and tags for the filters,
 * and two collections: "Weeknight favourites" and "Long shelf", whose one member is the oldest
 * recipe (the last page, newest first). Recipes are written directly (no model calls).
 */
import type { Seeder } from "./index.ts"

/** Over one page of 48, so page two exists. */
export const LIBRARY_EXTRA = 50
export const OLDEST_TITLE = "Pantry recipe 1"
export const LONG_SHELF = "Long shelf"

const NAMED = [
	{ title: "Lemon farfalle", cuisine: "Italian", tags: ["vegetarian", "quick"], total: 20 },
	{ title: "Miso salmon", cuisine: "Japanese", tags: ["quick"], total: 30 },
	{ title: "Pea and mint soup", tags: ["vegetarian"], total: 25 },
	{ title: "Beef and ale stew", cuisine: "British", tags: ["batch cooking"], total: 180 },
]

type Created = { id: string }

async function createRecipe(
	ctx: Parameters<Seeder["seed"]>[0],
	recipe: { title: string; cuisine?: string; tags?: string[]; total: number },
): Promise<string> {
	const created = await ctx.session.mutation<Created>("recipes:create", {
		title: recipe.title,
		servings: 3,
		times: { total: recipe.total },
		cuisine: recipe.cuisine,
		tags: recipe.tags ?? [],
		ingredients: [{ raw: "300 g rice" }, { raw: "1 lemon" }],
		steps: [{ text: "Simmer the rice 15 minutes." }, { text: "Squeeze over the lemon." }],
		actor: "e2e-seed",
	})
	return created.id
}

export const seeder: Seeder = {
	name: "library",
	order: 10,
	async seed(ctx) {
		const ids: string[] = []
		for (let n = 1; n <= LIBRARY_EXTRA; n += 1)
			ids.push(await createRecipe(ctx, { title: `Pantry recipe ${n}`, total: 30 }))
		const named: string[] = []
		for (const recipe of NAMED) named.push(await createRecipe(ctx, recipe))
		const collection = async (name: string, recipeIds: string[]) => {
			const made = await ctx.session.mutation<{ ok: boolean; id?: string }>("collections:create", {
				name,
			})
			if (!made.ok || !made.id) throw new Error(`collection ${name} was not created`)
			await ctx.session.mutation("collections:file", { collectionId: made.id, recipeIds })
		}
		await collection("Weeknight favourites", named.slice(0, 3))
		await collection(LONG_SHELF, ids.slice(0, 1))
		ctx.log(`${ids.length + named.length} recipes, 2 collections`)
	},
}
