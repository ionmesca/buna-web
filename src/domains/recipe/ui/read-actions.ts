// What the Read page's controls do, as actions by name (every user action goes through the
// runner). The bar's verbs follow native's gates (RecipeReadPlanContext + the shell's bar rules):
// a suggestion's primary accepts it, a meal whose turn has come can be marked cooked, an unresolved
// upcoming meal with alternatives can be swapped (the host shows the alternatives to choose from),
// and the cart shows only with no meal behind it.
import { useRunner } from "@/actions"
import { showToast } from "@/design-system/components/Toast"
import { useInHand } from "@/lib/cook-in-hand"
import type { Recipe } from "../data"
import { type MealState, mealGates } from "../rules"
import type { BarModel } from "./ReadBar"
import type { ReadState } from "./read-state"

export interface ReadPlan {
	slotId: string
	dishId?: string
	/** The meal's day, when the host read it (Remove finds the meal by it). */
	date?: string
	/** The meal's version as read: its verbs send it as expectedVersion, so a swap after the read is
	 *  refused rather than deciding a dish the page does not show (S7's finish_cooking does the same). */
	version?: number
	/** Absent until the host has read the meal (a `?slot=` deep link before S3's read): the page
	 *  then offers no meal verbs, and none of the recipe's own (Mark as cooked, Add missing) either. */
	meal?: MealState
	/** "Tomorrow · Dinner". */
	subtitle?: string
	reason?: string
}

async function share(recipe: Recipe) {
	const url = recipe.source?.url ?? recipe.source?.embedUrl
	if (!url) return
	try {
		if (typeof navigator.share === "function") {
			await navigator.share({ title: recipe.title, url })
			return
		}
		await navigator.clipboard.writeText(url)
		showToast({ message: "Link copied" })
	} catch {
		// The person closed the share sheet, or the clipboard said no: nothing to report.
	}
}

const isPartial = (data: unknown) =>
	typeof data === "object" && data !== null && "partial" in data && data.partial === true

export function useReadActions(input: {
	recipe: Recipe
	plan?: ReadPlan
	state: ReadState
	missing: number | undefined
	onSwap?: () => void
}) {
	const runner = useRunner()
	const { recipe, plan, state } = input
	const waiting = useInHand(plan ?? { recipeId: recipe.id })
	const has = (name: string) => runner.registry.get(name) !== undefined
	const run = (name: string, args: unknown) => runner.run(name, args, { source: "pointer" })
	const meal = plan
		? {
				slotIds: [plan.slotId],
				...(plan.dishId ? { dishId: plan.dishId } : {}),
				...(plan.version !== undefined ? { expectedVersion: plan.version } : {}),
			}
		: undefined
	const gates = plan?.meal ? mealGates(plan.meal) : undefined
	// Cook at the serves the page shows (the C key reads the same count off the screen context).
	const cook = {
		recipeId: recipe.id,
		...(plan ? { slotId: plan.slotId, dishId: plan.dishId } : {}),
		servings: state.servings,
	}

	const primary: BarModel["primary"] =
		gates?.primary === "accept" && meal
			? { kind: "accept", run: () => void run("set_slot_status", { ...meal, action: "accept" }) }
			: {
					kind: waiting ? "resume" : "cook",
					run: () => void run("start_cook", cook),
					shortcut: runner.registry.get("start_cook")?.shortcut?.key,
				}
	const addMissing = async () => {
		state.setAdded(true)
		const result = await run("add_missing_to_list", {
			recipeId: recipe.id,
			servings: state.servings,
		})
		// Native's any-failure revert: the offer comes back, and a re-tap restates what landed (BUN-383).
		if (!result.ok || isPartial(result.data)) state.setAdded(false)
	}
	const missing = input.missing ?? 0
	const model: BarModel = {
		primary,
		markCooked:
			gates?.cookedAlready && meal && has("set_slot_status")
				? () => void run("set_slot_status", { ...meal, action: "cook" })
				: undefined,
		// Swap is a choice among the agent's alternatives (native's swap drawer): the host shows it.
		swap: gates?.swap ? input.onSwap : undefined,
		cart:
			!plan &&
			primary.kind !== "accept" &&
			!state.added &&
			missing > 0 &&
			recipe.archivedAt === undefined
				? { count: missing, run: () => void addMissing() }
				: undefined,
	}
	return {
		model,
		share: () => void share(recipe),
		restore: has("restore_recipe")
			? () => void run("restore_recipe", { id: recipe.id })
			: undefined,
		// The ⋯ menu's Edit recipe (an archived recipe's menu has no such row).
		edit:
			has("edit_recipe") && recipe.archivedAt === undefined
				? () => void run("edit_recipe", { recipeId: recipe.id })
				: undefined,
	}
}
