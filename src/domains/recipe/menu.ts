// The one recipe menu (native RecipeMenu.swift + RecipeReadView.actionSections): every ⋯ that
// speaks for a recipe (a Library card, the Read page, a Plan row's recipe) builds its rows here, so
// the same dish offers the same verbs in the same order everywhere. Order is frequency: plan it,
// want-to-try it, file it, mark it made, share it, edit it, archive it. A page opened from a plan
// meal adds the meal's own verbs in a labelled "This meal" group above a labelled "Recipe" group.
import { type MealState, mealGates } from "./rules"

export interface RecipeMenuContext {
	recipeId: string
	/** Where the menu opens: a plan meal (Plan row or a Read page opened from one), a Library card, or a Read page. */
	from: "plan" | "library" | "read"
	/** Present when the recipe is a dish in a planned meal. */
	slotId?: string
	dishId?: string
	/** The meal's day (YYYY-MM-DD), when known: Remove finds the meal by it, however far back. */
	date?: string
	/** The meal's version as read: its status verbs send it, so a swap after the read is refused. */
	version?: number
	/** The meal's state; without it a plan context offers the recipe verbs only. */
	meal?: MealState
	/** The recipe is archived: only Restore and Delete forever. */
	archived?: boolean
	/** The household's Want to Try collection and whether this recipe is in it. */
	trial?: { collectionId: string; filed: boolean }
	/** On a collection page: that collection, for "Remove from <name>". */
	collection?: { id: string; name: string }
	/** The original's address, shared by "Share recipe". */
	sourceUrl?: string
	/** A live recipe the household can edit and archive (false on fixtures and demo rows). */
	canEdit?: boolean
}

export interface RecipeMenuItem {
	/** Stable row key. */
	key: string
	label: string
	/** A design-system icon name. */
	icon: string
	section: "meal" | "recipe"
	/** The action the runner runs; absent for rows that open a sheet or share. */
	action?: string
	input: Record<string, unknown>
	/** A row that opens something instead of writing. */
	opens?: "collections" | "share" | "edit"
	destructive?: boolean
	selected?: boolean
	/** Also on a card's long-press menu (everything but Share and Edit). */
	accelerator: boolean
}

/** Archive asks first, in native's words (the ⋯ menu's row and the import note's Archive alike). */
export const ARCHIVE_CONFIRM = {
	title: "Archive this recipe?",
	message: "It moves to your archive. You can restore it from there.",
	confirmLabel: "Archive",
	tone: "affirmative" as const,
}

/** Section headers show only when the menu mixes the meal's verbs with the recipe's. */
export const MENU_SECTIONS = { meal: "This meal", recipe: "Recipe" } as const

function mealItems(context: RecipeMenuContext): RecipeMenuItem[] {
	const { slotId, dishId, date, version, meal } = context
	if (context.from !== "plan" || !slotId || !meal) return []
	const gates = mealGates(meal)
	const decide = (action: "cook" | "skip") => ({
		slotIds: [slotId],
		action,
		...(dishId ? { dishId } : {}),
		...(version !== undefined ? { expectedVersion: version } : {}),
	})
	const rows: RecipeMenuItem[] = []
	if (gates.cookedAlready)
		rows.push({
			key: "cooked-already",
			label: "I cooked it already",
			icon: "done",
			section: "meal",
			action: "set_slot_status",
			input: decide("cook"),
			accelerator: true,
		})
	if (gates.skip)
		rows.push({
			key: "skip",
			label: meal.oneOfMany ? "Skip this dish" : "Skip this meal",
			icon: "skip",
			section: "meal",
			action: "set_slot_status",
			input: decide("skip"),
			accelerator: true,
		})
	if (gates.remove)
		rows.push({
			key: "remove-from-plan",
			label: meal.oneOfMany ? "Remove this dish" : "Remove from plan",
			icon: "removeFromPlan",
			section: "meal",
			action: "remove_slot",
			input: { slotId, ...(dishId ? { dishId } : {}), ...(date ? { date } : {}) },
			destructive: true,
			accelerator: true,
		})
	return rows
}

function archivedItems(recipeId: string): RecipeMenuItem[] {
	return [
		{
			key: "restore",
			label: "Restore",
			icon: "undo",
			section: "recipe",
			action: "restore_recipe",
			input: { id: recipeId },
			accelerator: true,
		},
		{
			key: "delete-forever",
			label: "Delete forever",
			icon: "delete",
			section: "recipe",
			action: "destroy_recipe",
			input: { id: recipeId },
			destructive: true,
			accelerator: true,
		},
	]
}

function recipeItems(context: RecipeMenuContext): RecipeMenuItem[] {
	const { recipeId, trial, collection, sourceUrl } = context
	const canEdit = context.canEdit ?? true
	// A plan meal already says "I cooked it already" through the slot; offering Mark as made too
	// would count one dinner twice. Planning a recipe that is already a plan meal is the plan's job.
	const offPlan = context.from !== "plan" && canEdit
	const rows: RecipeMenuItem[] = []
	const row = (
		item: Omit<RecipeMenuItem, "section" | "input" | "accelerator"> & Partial<RecipeMenuItem>,
	) => rows.push({ section: "recipe", input: { recipeId }, accelerator: true, ...item })
	if (offPlan)
		row({ key: "add-to-plan", label: "Add to plan", icon: "addToPlan", action: "plan_recipe" })
	if (trial && trial.collectionId !== collection?.id)
		row({
			key: "want-to-try",
			label: trial.filed ? "In Want to Try" : "Add to Want to Try",
			icon: "bookmark",
			selected: trial.filed,
			action: trial.filed ? "unfile_recipes" : "file_recipes",
			input: { collectionId: trial.collectionId, recipeIds: [recipeId] },
		})
	row({
		key: "add-to-collection",
		label: "Add to collection",
		icon: "addToCollection",
		opens: "collections",
	})
	if (offPlan)
		row({ key: "mark-as-made", label: "Mark as made", icon: "done", action: "add_cook_log" })
	if (sourceUrl)
		row({
			key: "share",
			label: "Share recipe",
			icon: "share",
			opens: "share",
			input: { recipeId, url: sourceUrl },
			accelerator: false,
		})
	if (canEdit)
		row({ key: "edit", label: "Edit recipe", icon: "edit", opens: "edit", accelerator: false })
	if (collection)
		row({
			key: "remove-from-collection",
			label: `Remove from ${collection.name}`,
			icon: "removeCircle",
			action: "unfile_recipes",
			input: { collectionId: collection.id, recipeIds: [recipeId] },
		})
	if (canEdit)
		row({
			key: "archive",
			label: "Archive",
			icon: "archive",
			action: "delete_recipe",
			input: { id: recipeId },
		})
	return rows
}

/** The menu's rows, meal group first. Each row names the action it runs or what it opens. */
export function recipeMenuItems(context: RecipeMenuContext): RecipeMenuItem[] {
	if (context.archived) return archivedItems(context.recipeId)
	return [...mealItems(context), ...recipeItems(context)]
}
