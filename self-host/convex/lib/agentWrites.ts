// The tools that change something. Each runs the app's own rules under one run, so its changes are
// undone together, and says in a line what it did for Activity. A tool that is refused part way
// throws, and nothing it did is saved.
import type { FakeDoc } from "../../../src/backend/fake/db"
import type { Told } from "../../../src/backend/fake/handlers/library-activity"
import { dishesOf, live } from "../../../src/backend/fake/handlers/plan-writes"
import { liveItems, openList } from "../../../src/backend/fake/handlers/shopping-shared"
import { agentLines, canUndo, liveRunOf, runOf } from "./agentActivity"
import {
	checkDate,
	count,
	dayName,
	MEALS,
	type MealType,
	named,
	refuse,
	rowOf,
	type WriteTool,
} from "./agentHome"
import { mealRow } from "./agentReads"
import { EDITS, keptAsStored, RECIPE } from "./agentRecipes"
import { aisleFor } from "./aisle"
import { ingredientRow } from "./ingredientLine"
import { editedFields, type RecipeInput } from "./recipeInput"
import { type Field, list, object } from "./toolInput"

const DATE: Field = { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "YYYY-MM-DD" }
const MEAL: Field = { type: "string", enum: MEALS }
const ids = (description: string) => list({ type: "string", minLength: 1 }, 100, description)

const same = (values: unknown[]) =>
	new Set(values).size === 1 && typeof values[0] === "string" ? values[0] : undefined

/** The meals as Activity tells of them; a meal without a recipe goes by its title. */
const mealsTold = (what: string, slots: FakeDoc[]): Told => ({
	what,
	count: slots.length,
	dishes: slots.flatMap((slot) => {
		const dishes =
			dishesOf(slot).length > 0 ? dishesOf(slot) : [slot as { recipeId?: string; title?: string }]
		return dishes.map(({ recipeId, title }) => ({ recipeId, title }))
	}),
	mealType: same(slots.map((slot) => slot.mealType)),
	date: same(slots.map((slot) => slot.date)),
})

interface MealWish {
	date: string
	mealType: MealType
	recipeId?: string
	title?: string
}

/** Two meals for one place would leave the plan with two, or drop one without saying so. */
function onePlaceEach(places: string[]): void {
	const twice = places.find((place, at) => places.indexOf(place) !== at)
	if (twice) throw refuse("invalid_input", `You sent two meals for ${twice}. Send one.`)
}

const planMeals: WriteTool<{ meals: MealWish[]; accepted?: boolean; replace?: boolean }> = {
	name: "plan_meals",
	title: "Plan meals",
	description:
		"Puts recipes on days. They arrive as suggestions for the household to confirm in the app. Set accepted only when the person asked for these very meals or said yes to them: accepted meals put their groceries on the shopping list. A day that has that meal already is left alone and listed under leftAlone; one the household skipped is free.",
	input: object(
		{
			meals: list(
				object(
					{
						date: DATE,
						mealType: MEAL,
						recipeId: { type: "string", description: "From search_recipes or create_recipe." },
						title: {
							type: "string",
							minLength: 1,
							maxLength: 200,
							description: 'Instead of a recipe: "Leftovers", "Eating out".',
						},
					},
					["date", "mealType"],
				),
				62,
			),
			accepted: { type: "boolean", description: "false when left out: a suggestion." },
			replace: {
				type: "boolean",
				description: "true replaces what is planned there. Only when the person asked for that.",
			},
		},
		["meals"],
	),
	destructive: true,
	write(home, { meals, accepted = false, replace = false }) {
		const planned: FakeDoc[] = []
		const leftAlone: object[] = []
		onePlaceEach(meals.map((meal) => `${meal.mealType} on ${meal.date}`))
		for (const { date, mealType, recipeId, title } of meals) {
			checkDate(date)
			if ((recipeId === undefined) === (title === undefined))
				throw refuse("invalid_input", "Give each meal a recipeId or a title, not both.")
			if (recipeId !== undefined) rowOf(home, "recipes", recipeId, "recipe")
			const there = live(home.ctx).find((slot) => slot.date === date && slot.mealType === mealType)
			const cooked = there?.status === "cooked"
			if (there && (cooked || (!replace && there.status !== "skipped"))) {
				leftAlone.push({ ...mealRow(home, there), why: cooked ? "cooked" : "already planned" })
				continue
			}
			const { slotId } = home.rule("mealSlots:replaceSlot", {
				slot: { date, mealType, recipeId, title, status: accepted ? "accepted" : "proposed" },
				changeRunId: home.runId,
			})
			planned.push(home.ctx.db.get(String(slotId)) as FakeDoc)
		}
		const rows = planned.map((slot) => mealRow(home, slot))
		const answer = { planned: rows, ...(leftAlone.length > 0 ? { leftAlone } : {}) }
		if (planned.length === 0) return { answer }
		const verb = accepted ? "Planned" : "Suggested"
		const days = planned.map((slot) => String(slot.date)).sort()
		const [first, last] = [dayName(days[0]), dayName(days[days.length - 1])]
		const summary =
			planned.length === 1
				? `${verb} ${rows[0].title} for ${first}`
				: `${verb} ${count(planned.length, "meal")} for ${first === last ? first : `${first} to ${last}`}`
		return {
			answer,
			change: { summary, told: mealsTold("planned", planned) },
		}
	},
}

const DECIDED = {
	accept: "Accepted",
	skip: "Skipped",
	cook: "Cooked",
	uncook: "Marked",
} as const

const setSlotStatus: WriteTool<{ slotIds: string[]; action: keyof typeof DECIDED }> = {
	name: "set_slot_status",
	title: "Decide about meals",
	description:
		"Accepts, skips, cooks or uncooks planned meals the person decided about. Accepting puts their groceries on the shopping list; skipping takes them off again. Take cook back with uncook, not with undo_run.",
	input: object(
		{
			slotIds: ids("From plan."),
			action: { type: "string", enum: Object.keys(DECIDED) },
		},
		["slotIds", "action"],
	),
	idempotent: true,
	write(home, { slotIds, action }) {
		const slots = [...new Set(slotIds)].map((id) => rowOf(home, "mealSlots", id, "meal"))
		const isCooked = (slot: FakeDoc) => slot.status === "cooked"
		if (action !== "uncook" && slots.some(isCooked))
			throw refuse("already_cooked", "One of these meals is cooked. Uncook it first.")
		if (action === "uncook" && !slots.every(isCooked))
			throw refuse("not_cooked", "One of these meals isn't cooked.")
		home.rule("mealSlots:batchSetSlotStatus", {
			slotIds: slots.map((slot) => slot._id),
			action,
			changeRunId: home.runId,
		})
		const rows = slots.map((slot) => mealRow(home, home.ctx.db.get(slot._id) as FakeDoc))
		const which = named(
			rows.map((row) => String(row.title ?? "a meal")),
			"meals",
		)
		const summary = `${DECIDED[action]} ${which}${action === "uncook" ? " as not cooked" : ""}`
		const told = action === "accept" ? "confirmed" : action === "skip" ? "skipped" : undefined
		const more = told ? { told: mealsTold(told, slots) } : { keeps: true as const }
		return {
			answer: { meals: rows },
			change: { summary, ...more },
		}
	},
}

interface Move {
	slotId: string
	toDate: string
	toMealType?: MealType
}

const moveMeals: WriteTool<{ moves: Move[]; replace?: boolean }> = {
	name: "move_meals",
	title: "Move meals",
	description:
		"Moves planned meals to other days, all at once, so two meals can swap places. Groceries on the shopping list go with them.",
	input: object(
		{
			moves: list(
				object({ slotId: { type: "string" }, toDate: DATE, toMealType: MEAL }, [
					"slotId",
					"toDate",
				]),
				31,
			),
			replace: {
				type: "boolean",
				description:
					"true drops the meal that is on the new day. Only when the person asked for that.",
			},
		},
		["moves"],
	),
	destructive: true,
	write(home, { moves, replace = false }) {
		const leaving = new Set(moves.map((move) => move.slotId))
		if (leaving.size < moves.length) throw refuse("invalid_input", "Move each meal once.")
		const wanted = moves.map(({ slotId, toDate, toMealType }) => {
			checkDate(toDate)
			const slot = rowOf(home, "mealSlots", slotId, "meal")
			const mealType = toMealType ?? String(slot.mealType)
			const there = live(home.ctx).find(
				(other) => other.date === toDate && other.mealType === mealType && !leaving.has(other._id),
			)
			if (there && !replace && there.status !== "skipped")
				throw refuse(
					"already_planned",
					`${dayName(toDate)} has ${mealRow(home, there).title} for ${mealType} already.`,
				)
			return {
				fromDate: slot.date,
				fromMealType: slot.mealType,
				toDate,
				toMealType: mealType,
			}
		})
		onePlaceEach(wanted.map((move) => `${move.toMealType} on ${move.toDate}`))
		const { skipped } = home.rule("mealSlots:moveCalendarSlots", {
			moves: wanted,
			changeRunId: home.runId,
		})
		if (Array.isArray(skipped) && skipped.length > 0)
			throw refuse("cannot_move", "A cooked meal can't be moved or replaced. Nothing was moved.")
		const moved = live(home.ctx).filter((slot) =>
			wanted.some((move) => move.toDate === slot.date && move.toMealType === slot.mealType),
		)
		const rows = moved.map((slot) => mealRow(home, slot))
		const summary =
			rows.length === 1
				? `Moved ${rows[0].title} to ${dayName(wanted[0].toDate)}`
				: `Moved ${count(rows.length, "meal")}`
		return {
			answer: { meals: rows },
			change: { summary, told: mealsTold("moved", moved) },
		}
	},
}

const removeMeals: WriteTool<{ slotIds: string[] }> = {
	name: "remove_meals",
	title: "Remove meals",
	description:
		"Takes meals off the plan, and their unchecked groceries off the shopping list. The recipes stay in the library.",
	input: object({ slotIds: ids("From plan.") }, ["slotIds"]),
	destructive: true,
	write(home, { slotIds }) {
		const slots = [...new Set(slotIds)].map((id) => rowOf(home, "mealSlots", id, "meal"))
		const titles = slots.map((slot) => String(mealRow(home, slot).title ?? "a meal"))
		if (slots.some((slot) => [slot, ...dishesOf(slot)].some((part) => part.status === "cooked")))
			throw refuse("already_cooked", "A cooked meal stays on the plan. Nothing was removed.")
		const told = mealsTold("cleared", slots)
		for (const slot of slots)
			home.rule("mealSlots:deleteSlot", { slotId: slot._id, changeRunId: home.runId })
		return {
			answer: { removed: titles },
			change: {
				summary: `Took ${named(titles, "meals")} off the plan`,
				told,
			},
		}
	},
}

const createRecipe: WriteTool<RecipeInput> = {
	name: "create_recipe",
	title: "Add a recipe",
	description:
		"Adds a recipe to the library: one you read on a web page, in a photo or in a video, or wrote with the person. Search first, so the library doesn't fill with copies.",
	input: object(RECIPE, ["title", "ingredients", "steps"]),
	write(home, recipe) {
		const title = recipe.title.trim()
		const same = home.ctx.db
			.all("recipes")
			.find(
				(row) =>
					row.deletedAt === undefined &&
					String(row.title).toLowerCase() === title.toLowerCase() &&
					(row.source as { url?: string } | undefined)?.url === recipe.source?.url,
			)
		if (same) return { answer: { id: same._id, title: same.title, alreadyThere: true } }
		const { id } = home.rule("recipes:create", { ...recipe, changeRunId: home.runId })
		return {
			answer: { id, title },
			change: {
				summary: `Added ${title}`,
				told: { what: "saved", dishes: [{ recipeId: String(id) }] },
			},
		}
	},
}

const updateRecipe: WriteTool<Partial<RecipeInput> & { id: string }> = {
	name: "update_recipe",
	title: "Change a recipe",
	description:
		"Changes a recipe's title, servings, ingredients, steps or tips. What you leave out stays; a list you send replaces the whole list, so read the recipe first. Send the steps along with new ingredients.",
	input: object({ id: { type: "string" }, ...EDITS }, ["id"]),
	destructive: true,
	idempotent: true,
	write(home, { id, ...edits }) {
		const recipe = rowOf(home, "recipes", id, "recipe")
		if (Object.keys(edits).length === 0)
			throw refuse("invalid_input", `Say what to change: ${Object.keys(EDITS).join(", ")}.`)
		if (edits.ingredients && !edits.steps)
			throw refuse("invalid_input", "Send the steps too: they point at the ingredients by place.")
		home.rule("recipes:update", {
			id,
			...keptAsStored(recipe, edits, editedFields(recipe, edits)),
			changeRunId: home.runId,
		})
		const title = String(edits.title ?? recipe.title).trim()
		return {
			answer: { id, title },
			change: {
				summary: `Changed ${title}`,
				told: { what: "edited", dishes: [{ recipeId: id }] },
			},
		}
	},
}

const deleteRecipe: WriteTool<{ id: string }> = {
	name: "delete_recipe",
	title: "Archive a recipe",
	description:
		"Archives a recipe the person wants gone. They can bring it back from the library's archive.",
	input: object({ id: { type: "string" } }, ["id"]),
	destructive: true,
	write(home, { id }) {
		const { title } = rowOf(home, "recipes", id, "recipe")
		home.rule("recipes:remove", { id, changeRunId: home.runId })
		return {
			answer: { id, archived: title },
			change: {
				summary: `Archived ${title}`,
				told: { what: "deletedRecipe", dishes: [{ recipeId: id }] },
			},
		}
	},
}

const addShoppingItems: WriteTool<{ items: string[] }> = {
	name: "add_shopping_items",
	title: "Add to the shopping list",
	description:
		'Adds lines to the shopping list, each written as you would say it: "2 limes", "500 g flour", "Oat milk". What is on the list already is added to its line. Accepted meals bring their own groceries: don\'t add those.',
	input: object({ items: list({ type: "string", minLength: 1, maxLength: 200 }, 100) }, ["items"]),
	write(home, { items }) {
		const { listId } = home.rule("shoppingLists:createOrGetActiveList", {})
		const added = items.map((line) => {
			const { name, displayName, amount, unit, category, notes } = ingredientRow(line)
			const said = line.trim()
			home.rule("shoppingItems:addItem", {
				listId,
				category,
				// A note has no place on a shopping line, so a line with one keeps its own words.
				...(name && !notes
					? { name, displayName, amount, unit }
					: { name: said, displayName: said }),
				changeRunId: home.runId,
			})
			return { said, name: name && !notes ? (displayName ?? name) : said }
		})
		const names = added.map(({ said }) => said)
		return {
			answer: { added: names },
			change: {
				summary: `Added ${named(names, "things")} to the shopping list`,
				told: { what: "listed", names: added.map(({ name }) => name) },
			},
		}
	},
}

/** The open list and these lines of it. */
function linesOf(home: Parameters<typeof mealRow>[0], itemIds: string[]) {
	const listId = openList(home.ctx)?._id ?? ""
	const onList = new Map(liveItems(home.ctx, listId).map((line) => [line._id, line]))
	const lines = [...new Set(itemIds)].map((id) => {
		const line = onList.get(id)
		if (!line)
			throw refuse("not_found", `There is no line ${id} on the list. Read it again with shop.`)
		return line
	})
	return { listId, lines, names: lines.map((line) => String(line.displayName ?? line.name)) }
}

const checkShoppingItems: WriteTool<{ itemIds: string[]; checked?: boolean }> = {
	name: "check_shopping_items",
	title: "Check off the shopping list",
	description: "Checks lines off as bought, or puts them back with checked: false.",
	input: object(
		{
			itemIds: ids("From shop."),
			checked: { type: "boolean", description: "true when left out." },
		},
		["itemIds"],
	),
	idempotent: true,
	write(home, { itemIds, checked = true }) {
		const { listId, lines, names } = linesOf(home, itemIds)
		home.rule("shoppingItems:batchUpdateItems", {
			listId,
			payload: { action: "check", checked, selector: { itemIds: lines.map((line) => line._id) } },
			changeRunId: home.runId,
		})
		const what = named(names, "things")
		return {
			answer: { [checked ? "checked" : "unchecked"]: names },
			change: {
				summary: checked ? `Checked off ${what}` : `Put ${what} back on the shopping list`,
				told: { what: checked ? "ticked" : "listed", names },
			},
		}
	},
}

const removeShoppingItems: WriteTool<{ itemIds: string[] }> = {
	name: "remove_shopping_items",
	title: "Remove from the shopping list",
	description: "Takes lines off the shopping list that the household doesn't need after all.",
	input: object({ itemIds: ids("From shop.") }, ["itemIds"]),
	destructive: true,
	write(home, { itemIds }) {
		const { listId, lines, names } = linesOf(home, itemIds)
		for (const line of lines)
			home.rule("shoppingItems:deleteItem", {
				listId,
				itemId: line._id,
				changeRunId: home.runId,
			})
		return {
			answer: { removed: names },
			change: {
				summary: `Took ${named(names, "things")} off the shopping list`,
				told: { what: "unlisted", names },
			},
		}
	},
}

const addPantryItems: WriteTool<{ items: string[]; staples?: boolean }> = {
	name: "add_pantry_items",
	title: "Add to the pantry",
	description:
		"Notes foods the household has at home, so accepted meals leave them off the shopping list. Names only, no amounts.",
	input: object(
		{
			items: list({ type: "string", minLength: 1, maxLength: 100 }, 100),
			staples: { type: "boolean", description: "true for foods that are always there." },
		},
		["items"],
	),
	idempotent: true,
	write(home, { items, staples = false }) {
		const foods = new Map(items.map((name) => [name.trim().toLowerCase(), name.trim()]))
		const names = [...foods.values()].map((name) => name[0].toUpperCase() + name.slice(1))
		home.rule("pantryItems:addBatch", {
			items: names.map((name) => ({
				name,
				category: aisleFor(name),
				confidence: staples ? "staple" : "usual",
			})),
			changeRunId: home.runId,
		})
		// A food that was there already keeps what it was, so saying it is a staple is a change of its own.
		if (staples)
			for (const row of home.ctx.db.all("pantryItems"))
				if (
					row.removedAt === undefined &&
					row.confidence !== "staple" &&
					foods.has(String(row.name).toLowerCase())
				)
					home.rule("pantryItems:updateItem", {
						itemId: row._id,
						patch: { confidence: "staple" },
						changeRunId: home.runId,
					})
		return {
			answer: { inPantry: names },
			change: {
				summary: `Added ${named(names, "foods")} to the pantry`,
				told: { what: "stocked", names },
			},
		}
	},
}

const removePantryItems: WriteTool<{ itemIds: string[] }> = {
	name: "remove_pantry_items",
	title: "Remove from the pantry",
	description: "Takes foods the household ran out of off its pantry.",
	input: object({ itemIds: ids("From pantry.") }, ["itemIds"]),
	destructive: true,
	write(home, { itemIds }) {
		const rows = [...new Set(itemIds)].map((id) => rowOf(home, "pantryItems", id, "pantry food"))
		const names = rows.map((row) => String(row.displayName ?? row.name))
		for (const row of rows)
			home.rule("pantryItems:removeItem", { itemId: row._id, changeRunId: home.runId })
		return {
			answer: { removed: names },
			change: {
				summary: `Took ${named(names, "foods")} out of the pantry`,
				told: { what: "unstocked", names },
			},
		}
	},
}

const undoRun: WriteTool<{ runId: string }> = {
	name: "undo_run",
	title: "Undo a change",
	description:
		"Takes back one change an agent made, whole, unless someone changed the same thing since. The runId is in that change's answer, and in recent_changes.",
	input: object({ runId: { type: "string" } }, ["runId"]),
	destructive: true,
	write(home, { runId }) {
		const line = agentLines(home.ctx).find((row) => runOf(row) === runId)
		if (!line || !canUndo(line, home.ctx.now()))
			throw refuse("nothing_to_undo", "There is no such change to undo, or it was undone already.")
		home.rule("changeLog:undoRunPublic", { runId: liveRunOf(line) })
		return { answer: { undone: line.summary } }
	},
}

export const WRITE_TOOLS = [
	planMeals,
	setSlotStatus,
	moveMeals,
	removeMeals,
	createRecipe,
	updateRecipe,
	deleteRecipe,
	addShoppingItems,
	checkShoppingItems,
	removeShoppingItems,
	addPantryItems,
	removePantryItems,
	undoRun,
]
