// What Cook shows of a recipe's ingredients: the chips on a step (linked ingredients with their
// amounts, then preparation uses as text), the rail's rows, the "Serves 4 · In metric" line and a
// glyph per grocery category. Amounts come from Measure, in this device's units lens.

import type { CookIngredient, CookRecipe } from "@/backend/schemas/cook"
import type { IconName } from "@/design-system/icons/Icon"
import { formatAmount, type UnitsLens } from "@/domains/measure"

export interface Chip {
	key: string
	name: string
	amount?: string
	/** Absent for a preparation use: a text-only chip. */
	icon?: IconName
}

export const ingredientName = (ing: CookIngredient) =>
	(ing.displayName ?? ing.name ?? ing.raw ?? "").trim() || "Ingredient"

const CATEGORY: Record<string, IconName> = {
	produce: "produce",
	fruit: "produce",
	vegetable: "produce",
	herb: "leaf",
	herbs: "leaf",
	dairy: "dairy",
	egg: "dairy",
	eggs: "dairy",
	bakery: "bakery",
	bread: "bakery",
	seafood: "seafood",
	fish: "seafood",
	meat: "forkKnife",
	frozen: "frozen",
	pantry: "pantry",
	spice: "pantry",
	spices: "pantry",
	grain: "pantry",
	coffee: "coffee",
}

/** The aisle's glyph (native GroceryCategory.symbol); a packet when the aisle is unknown. */
export const categoryIcon = (category: string | undefined): IconName =>
	CATEGORY[(category ?? "").toLowerCase()] ?? "packaged"

export function amountText(ing: CookIngredient, lens: UnitsLens, scale: number) {
	if (ing.amount === undefined) return undefined
	return formatAmount({ value: ing.amount, unit: ing.unit }, { lens, scale }) || undefined
}

/** The chips a step carries: never animated, never "gathered" (motion plan MOT-28). */
export function stepChips(
	recipe: CookRecipe,
	stepIndex: number,
	lens: UnitsLens,
	scale: number,
): Chip[] {
	const step = recipe.steps[stepIndex]
	const linked = (step?.ingredientIndices ?? []).flatMap((index) => {
		const ing = recipe.ingredients[index]
		if (!ing) return []
		return [
			{
				key: `i${index}`,
				name: ingredientName(ing),
				amount: amountText(ing, lens, scale),
				icon: categoryIcon(ing.category),
			},
		]
	})
	const uses = recipe.implicitUses
		.filter((use) => use.stepIndex === stepIndex)
		.map((use, n) => ({
			key: `u${n}`,
			name: use.name,
			amount:
				use.amount === undefined
					? undefined
					: formatAmount({ value: use.amount, unit: use.unit }, { lens, scale }) || undefined,
		}))
	return [...linked, ...uses]
}

/** The ingredients the current step links, for the rail's highlight. */
export const linkedIndices = (recipe: CookRecipe, stepIndex: number) =>
	new Set(recipe.steps[stepIndex]?.ingredientIndices ?? [])

const LENS_LINE: Record<UnitsLens, string> = {
	original: "As written",
	metric: "In metric",
	us: "In US units",
}

/** "Serves 4 · In metric" (no servings on the recipe: just the lens). */
export function servingsLine(servings: number | undefined, lens: UnitsLens): string {
	const line = LENS_LINE[lens]
	return servings ? `Serves ${servings} · ${line}` : line
}
