// Planned meals fill the shopping list. A dish someone confirmed puts its groceries on the list once,
// then the list is theirs: what they delete stays deleted, and a move to another day carries the
// groceries along (docs/decisions/2026-10-19-plan-move-to-another-day.md). A meal that comes off the
// plan takes its own amounts back, unless they are in the basket already.
//
// It runs after any rule that changed a planned meal (lib/host.ts), so the app, an agent's tools and
// Undo all end the same way. One `mealGroceries` row per dish remembers what was done for it.
import type { FakeDoc } from "../../../src/backend/fake/db"
import { shoppingHandlers } from "../../../src/backend/fake/handlers/shopping"
import { openList } from "../../../src/backend/fake/handlers/shopping-shared"
import type { FakeContext, FakeHandler, FakeHandlers } from "../../../src/backend/fake/live-queries"
import { dedupName } from "../../../src/lib/food-name"
import { aisleFor } from "./aisle"
import { addLine, type OpenLines, openLines, takeBack } from "./shoppingLines"

const DAY_MS = 86_400_000
const KEEP_DAYS = 30

interface Dish {
	key: string
	recipeId: string
	date: string
	status: string
}

interface Ingredient {
	raw?: string
	name?: string
	displayName?: string
	amount?: number
	unit?: string
	category?: string
	imageUrl?: string
}

interface Groceries extends FakeDoc {
	meal: string
	slotId: string
	/** Pantry rows that covered an ingredient, so the list left it out. */
	held: string[]
	/** Foods taken back with the meal, to put back if the meal returns; null while it is planned. */
	away: string[] | null
}

const dayFrom = (now: number, days: number) =>
	new Date(now + days * DAY_MS).toISOString().slice(0, 10)

/** Every dish on the plan that names a recipe. A dish swapped for another recipe is another dish. */
function dishesOf(slots: FakeDoc[]): Dish[] {
	return slots
		.filter((slot) => slot.deletedAt === undefined)
		.flatMap((slot) => {
			const own = slot.dishes as Array<{ dishId: string; recipeId?: string; status?: string }>
			const dishes = own?.length ? own : [{ dishId: "slot", recipeId: slot.recipeId as string }]
			return dishes.flatMap(({ dishId, recipeId, status }: (typeof own)[number]) =>
				recipeId
					? [
							{
								key: `${slot._id}:${dishId}:${recipeId}`,
								recipeId,
								date: String(slot.date),
								status: status ?? String(slot.status),
							},
						]
					: [],
			)
		})
}

const dishesOnPlan = (ctx: FakeContext) => dishesOf(ctx.db.all("mealSlots"))

const isConfirmed = (dish: Dish) => dish.status === "accepted" || dish.status === "swapped"

/** Confirmed and still ahead. A day of slack: this server's midnight isn't the household's. */
const isAhead = (dish: Dish, now: number) => isConfirmed(dish) && dish.date >= dayFrom(now, -1)

const nameOf = (item: Ingredient) => String(item.name || item.displayName || item.raw || "").trim()

const TAP_WATER =
	/^(?:(?:cold|hot|warm|lukewarm|boiling|iced?|tap|pasta|potato|cooking|starchy|reserved) )*water(?: for \w+)?$/i

/** Worth a line: anything with an amount, and fresh food without one. "Salt, to taste" is not. */
function isBought(item: Ingredient): boolean {
	const name = nameOf(item)
	if (!name || TAP_WATER.test(name)) return false
	return item.amount !== undefined || (item.category ?? aisleFor(name)) !== "pantry"
}

/** The list and the pantry, read once for however many meals a call adds. */
interface Kitchen {
	open: OpenLines
	pantry: Map<string, string>
}

function kitchenOf(ctx: FakeContext): Kitchen {
	const make = shoppingHandlers["shoppingLists:createOrGetActiveList"] as FakeHandler
	const { listId } = make(ctx, {} as never) as { listId: string }
	const home = ctx.db.all("pantryItems").filter((row) => row.removedAt === undefined)
	return {
		open: openLines(ctx, listId),
		pantry: new Map(home.map((row) => [dedupName(String(row.name)), row._id])),
	}
}

/** The dish's groceries on the list (`only` these foods when it comes back), less what's at home. */
function addGroceries(
	ctx: FakeContext,
	{ open, pantry }: Kitchen,
	dish: Dish,
	only?: Set<string>,
): string[] {
	const recipe = ctx.db.get(dish.recipeId)
	if (!recipe || recipe.deletedAt !== undefined) return []
	const held: string[] = []
	for (const item of (recipe.ingredients as Ingredient[] | undefined) ?? []) {
		if (!isBought(item)) continue
		const name = nameOf(item)
		const food = dedupName(name)
		if (only && !only.has(food)) continue
		const atHome = only ? undefined : pantry.get(food)
		if (atHome) {
			held.push(atHome)
			continue
		}
		addLine(ctx, open, {
			name,
			displayName: item.displayName,
			category: item.category ?? aisleFor(name),
			imageUrl: item.imageUrl,
			source: {
				amount: item.amount,
				unit: item.unit,
				origin: { kind: "recipe", recipeId: dish.recipeId, recipeTitle: String(recipe.title) },
				meal: dish.key,
			},
		})
	}
	return held
}

const remember = (ctx: FakeContext, dish: Dish, held: string[]) =>
	ctx.db.insert("mealGroceries", {
		meal: dish.key,
		slotId: dish.key.slice(0, dish.key.indexOf(":")),
		held,
		away: null,
	})

/**
 * `before` is the plan as it was before the call. A Buna that had a plan before it had this rule
 * starts from there: those meals may be shopped for already, so they add nothing.
 */
export function syncMealGroceries(ctx: FakeContext, before: FakeDoc[]): void {
	const now = ctx.now()
	const dishes = new Map(dishesOnPlan(ctx).map((dish) => [dish.key, dish]))
	if (ctx.db.all("mealGroceries").length === 0)
		for (const dish of dishesOf(before)) if (isAhead(dish, now)) remember(ctx, dish, [])
	const known = new Map(
		(ctx.db.all("mealGroceries") as Groceries[]).map((row) => [row.meal, row] as const),
	)
	for (const row of known.values()) {
		const dish = dishes.get(row.meal)
		const slot = ctx.db.get(row.slotId)
		if (!slot || String(slot.date) < dayFrom(now, -KEEP_DAYS)) ctx.db.delete(row._id)
		else if (row.away === null && !(dish && (isConfirmed(dish) || dish.status === "cooked"))) {
			const list = openList(ctx)
			const away = list ? [...takeBack(ctx, list._id, row.meal)] : []
			ctx.db.patch(row._id, { away })
		}
	}
	// By date, so the soonest meal's words head a line two meals share.
	const wanting = [...dishes.values()]
		.filter((dish) => isAhead(dish, now) && known.get(dish.key)?.away !== null)
		.sort((a, b) => a.date.localeCompare(b.date))
	if (wanting.length === 0) return
	const kitchen = kitchenOf(ctx)
	for (const dish of wanting) {
		const row = known.get(dish.key)
		if (!row) remember(ctx, dish, addGroceries(ctx, kitchen, dish))
		else {
			addGroceries(ctx, kitchen, dish, new Set(row.away))
			ctx.db.patch(row._id, { away: null })
		}
	}
}

/** "Already in your pantry": what the meals ahead use that the list left out. */
function pantryExclusions(ctx: FakeContext) {
	const ahead = new Set(
		dishesOnPlan(ctx)
			.filter((dish) => isAhead(dish, ctx.now()))
			.map((dish) => dish.key),
	)
	const held = new Set(
		(ctx.db.all("mealGroceries") as Groceries[]).flatMap((row) =>
			ahead.has(row.meal) ? row.held : [],
		),
	)
	const items = ctx.db
		.all("pantryItems")
		.filter((row) => row.removedAt === undefined && held.has(row._id))
		.map((row) => ({
			id: row._id,
			name: String(row.displayName ?? row.name),
			pantryItemId: row._id,
			imageUrl: typeof row.imageUrl === "string" ? row.imageUrl : undefined,
			category: typeof row.category === "string" ? row.category : undefined,
		}))
	return { items: items.sort((a, b) => a.name.localeCompare(b.name)) }
}

export const mealGroceryHandlers: FakeHandlers = {
	"mealShoppingSync:pantryExclusions": pantryExclusions,
}
