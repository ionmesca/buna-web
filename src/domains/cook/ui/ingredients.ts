// What Cook shows of a recipe's ingredients: the chips on a step (the preparation graph's uses
// with their own amounts when it is fresh, else the step's linked ingredients, a line two steps
// share marked "in all"), the rail's rows and the "4 serves · In metric" line. Amounts come from
// Measure, in this device's units lens.

import type { CookIngredient, CookRecipe, CookStep } from "@/backend/schemas/cook"
import { type Amount, formatAmount, stepWords, type UnitsLens } from "@/domains/measure"
import { toolSizeText } from "@/lib/tool-size"
import { ingredientsOf, placeName, placeOf } from "../parts"

export interface Chip {
	key: string
	name: string
	amount?: string
	/** The same in the recipe's other measure: "1 stick" beside 113 g. */
	also?: string
	/** The amount is the whole recipe's, and other steps take of it too. */
	inAll?: boolean
	/** Its place in the recipe's list; absent with `ingredient`. */
	index?: number
	/** The listed ingredient behind it, for its square: absent for a component or implicit use, which
	 *  is a text-only chip. */
	ingredient?: CookIngredient
}

/** "olive-oil" → "Olive oil" (native RecipeIngredient.humanize): many rows carry only a slug. */
const humanize = (raw: string) => {
	const spaced = raw.replace(/[-_]/g, " ").replace(/\s+/g, " ").trim()
	return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

/** The ingredient's warm name: its display name, else its name made readable, else its line. */
export const ingredientName = (ing: CookIngredient) =>
	ing.displayName?.trim() || humanize(ing.name ?? "") || ing.raw?.trim() || "Ingredient"

/** The list in the recipe's own parts ("Crust", "Filling"), lines without one first, as the recipe
 *  page has them. Each keeps its place in the recipe, which is how a step names it. */
export function inParts(ingredients: readonly CookIngredient[], only?: readonly number[]) {
	const parts = new Map<string | undefined, { ing: CookIngredient; i: number }[]>()
	for (const [i, ing] of ingredients.entries()) {
		if (only && !only.includes(i)) continue
		const title = ing.section?.trim() || undefined
		parts.set(title, [...(parts.get(title) ?? []), { ing, i }])
	}
	return [...parts]
		.map(([title, indices]) => ({ title, indices }))
		.sort((a, b) => Number(a.title !== undefined) - Number(b.title !== undefined))
}

const amountOf = (ing: CookIngredient): Amount | undefined => {
	if (ing.amount === undefined) return undefined
	const { unit, unitNormalized, name, weight } = ing
	return { value: ing.amount, unit, unitNormalized, name, weight }
}

/** The other measure to have beside an amount: grams while the recipe's own are shown, else the recipe's
 *  own. Nothing where both read the same. */
function otherMeasure(amount: Amount | undefined, lens: UnitsLens, scale: number) {
	if (!amount) return undefined
	const other = formatAmount(amount, { lens: lens === "original" ? "metric" : "original", scale })
	return other && other !== formatAmount(amount, { lens, scale }) ? other : undefined
}

// Buna's estimate, not the source's (docs/decisions/2026-11-20-import-estimated-amounts.md).
const estimated = (ing: CookIngredient, text: string | undefined) =>
	text && ing.amountEstimated && !text.startsWith("about ") ? `about ${text}` : text

/** The whole line's amount in the other measure. */
export const alsoText = (ing: CookIngredient, lens: UnitsLens, scale: number) =>
	estimated(ing, otherMeasure(amountOf(ing), lens, scale))

export function amountText(ing: CookIngredient, lens: UnitsLens, scale: number) {
	const amount = amountOf(ing)
	if (!amount) return undefined
	return estimated(ing, formatAmount(amount, { lens, scale }) || undefined)
}

/** A tin, a dish or a machine, at the step that takes it out: the ones under "You'll need". */
export interface StepTool {
	/** Names its picture. */
	key: string
	name: string
	size?: string
}

/** A step as it is read in this cook. */
export interface ReadStep extends CookStep {
	/** What everyday pots and pans won't do for, where it comes up first: what is out already needs no second row. */
	tools: StepTool[]
	/** An amount in its words did not follow the servings ("190 ml of water"): it is for this many. */
	stillFor?: number
}

/** The steps in the servings and units of this cook: the amounts in their words follow them. */
export function stepsRead(recipe: CookRecipe, lens: UnitsLens, scale: number): ReadStep[] {
	return recipe.steps.map((step, at) => {
		const uses = (step.ingredientIndices ?? []).flatMap((index) => {
			const ing = recipe.ingredients[index]
			if (ing?.amount === undefined) return []
			const { unit, unitNormalized, weight } = ing
			return [{ value: ing.amount, unit, unitNormalized, name: ingredientName(ing), weight }]
		})
		const { text, kept } = stepWords(step.text, uses, { lens, scale })
		const tip = step.tip ? stepWords(step.tip, uses, { lens, scale }) : undefined
		return {
			...step,
			text,
			tools: recipe.kitchenTools
				.filter((tool) => tool.needed && tool.steps[0] === at)
				.map((tool) => ({ key: tool.key, name: tool.name, size: toolSizeText(tool, lens) })),
			...(tip ? { tip: tip.text } : {}),
			...((kept || tip?.kept) && recipe.servings ? { stillFor: recipe.servings } : {}),
		}
	})
}

type Preparation = NonNullable<CookRecipe["preparation"]>
type IngredientUse = Preparation["ingredientUses"][number]

/** Lower case, each word without a plural s ("Garlic cloves", "garlic-cloves" → "garlic clove"). */
const fold = (text: string) =>
	text
		.replace(/[-_]/g, " ")
		.trim()
		.toLowerCase()
		.split(/\s+/)
		.map((word) => word.replace(/s$/, ""))
		.join(" ")

/** What a step's share of a line weighs: half of the cup, half of its grams. */
function shareOfWeight(use: IngredientUse, ing: CookIngredient, unit: string) {
	if (!ing.weight || !ing.amount || use.amount === undefined) return undefined
	if (fold(unit) !== fold(ing.unit ?? "")) return undefined
	return { ...ing.weight, grams: (ing.weight.grams * use.amount) / ing.amount }
}

/** One preparation use of a listed ingredient (native preparationChips): its own amount, scaled. */
function chipForUse(use: IngredientUse, ing: CookIngredient, lens: UnitsLens, scale: number): Chip {
	const label = ingredientName(ing)
	const base = { key: `use-${use.id}`, ingredient: ing, index: use.ingredientIndex }
	const optional = (name: string) => (use.role === "optional" ? `${name} (optional)` : name)
	if ((use.form === "yolks" || use.form === "whites") && use.amount !== undefined) {
		const count = use.amount * scale
		const part = use.form === "yolks" ? "yolk" : "white"
		const amount = formatAmount({ value: count }, { lens, scale: 1 })
		return { ...base, amount, name: `egg ${count === 1 ? part : `${part}s`}` }
	}
	if (use.amount === undefined) {
		if (use.form) return { ...base, name: `${label} ${use.form}` }
		if (use.role === "season") return { ...base, name: `${label}, to taste` }
		return { ...base, name: optional(label) }
	}
	const number = formatAmount({ value: use.amount }, { lens, scale })
	const unit = use.unit?.trim()
	const name = fold(ing.name ?? label)
	// The unit belongs with the number ("400 g"), the ingredient with the name, except when the
	// unit only repeats the ingredient ("1 egg"), where it is the name, or is a word of it
	// ("2" garlic cloves).
	if (unit && fold(unit) === name)
		return { ...base, amount: number, name: use.amount * scale === 1 ? unit : label }
	if (unit && !name.split(/\s+/).includes(fold(unit))) {
		const weight = shareOfWeight(use, ing, unit)
		const { unitNormalized } = weight ? ing : {}
		const amount = { value: use.amount, unit, unitNormalized, name: ing.name ?? label, weight }
		return {
			...base,
			amount: formatAmount(amount, { lens, scale }) || number,
			also: otherMeasure(amount, lens, scale),
			name: optional(label),
		}
	}
	return { ...base, amount: number, name: optional(label) }
}

/**
 * The chips a step carries (never animated, never "gathered", motion plan MOT-28). A fresh
 * preparation graph speaks first: each ingredient use with its own amount, then the components
 * the step touches, then implicit supplies, the last two as text. Without one, the step's linked
 * ingredients with their whole amounts.
 */
export function stepChips(
	recipe: CookRecipe,
	stepIndex: number,
	lens: UnitsLens,
	scale: number,
): Chip[] {
	const prep = recipe.preparation
	if (prep) {
		const uses = prep.ingredientUses.flatMap((use) => {
			const ing = recipe.ingredients[use.ingredientIndex]
			return use.stepIndex === stepIndex && ing ? [chipForUse(use, ing, lens, scale)] : []
		})
		const components = prep.componentUses.flatMap((cu) => {
			const component = prep.components.find((c) => c.id === cu.componentId)
			if (cu.stepIndex !== stepIndex || !component) return []
			return [{ key: `component-${component.id}`, name: component.name }]
		})
		const implicit = prep.implicitUses
			.filter((use) => use.stepIndex === stepIndex)
			.map((use, n) => ({ key: `implicit-${use.id ?? n}`, name: use.name }))
		return [...uses, ...components, ...implicit]
	}
	return (recipe.steps[stepIndex]?.ingredientIndices ?? []).flatMap((index) => {
		const ing = recipe.ingredients[index]
		if (!ing) return []
		const amount = amountText(ing, lens, scale)
		// The list's amount is the whole recipe's: on a line two steps share, it says so, or a
		// "splash of broth" step reads as 500 ml (docs/decisions/2026-12-01-cook-shared-amounts.md).
		const inAll = amount !== undefined && stepsUsing(recipe, index) > 1
		return [
			{
				key: `i${index}`,
				name: ingredientName(ing),
				amount,
				also: alsoText(ing, lens, scale),
				...(inAll ? { inAll } : {}),
				index,
				ingredient: ing,
			},
		]
	})
}

/** How many steps link this ingredient (no preparation graph). */
const stepsUsing = (recipe: CookRecipe, index: number) =>
	recipe.steps.filter((step) => step.ingredientIndices?.includes(index)).length

/** The ingredients the current step uses, for the rail's highlight. */
export const linkedIndices = (recipe: CookRecipe, stepIndex: number) =>
	new Set(ingredientsOf(recipe, stepIndex))

/** Where else the same food goes in this recipe, and how much of it. */
export interface FoodUse {
	where: string
	amount?: string
	/** The one that was asked about. */
	here: boolean
}

/**
 * The same food on the recipe's other lines ("Crust 25 g, Filling 250 g"), or the steps that share its one
 * line. Empty when it is used once.
 */
export function foodUses(
	recipe: CookRecipe,
	at: { index: number; step: number; use?: string },
	lens: UnitsLens,
	scale: number,
): FoodUse[] {
	const asked = recipe.ingredients[at.index]
	if (!asked) return []
	const food = fold(ingredientName(asked))
	const lines = recipe.ingredients.flatMap((ing, i) => {
		const where = fold(ingredientName(ing)) === food && whereLine(recipe, i)
		return where ? [{ where, amount: amountText(ing, lens, scale), here: i === at.index }] : []
	})
	if (lines.length > 1) return lines
	const steps = recipe.steps.flatMap((_, step) => {
		const chips = stepChips(recipe, step, lens, scale).filter((chip) => chip.index === at.index)
		const place = placeName(placeOf(recipe.steps, step))
		return chips.map((chip) => ({
			// Yolks and whites of one step say which is which.
			where: chips.length > 1 ? `${place}, ${chip.name}` : place,
			amount: chip.inAll ? undefined : chip.amount,
			here: step === at.step && (at.use ? chip.key === at.use : chips.length === 1),
		}))
	})
	return steps.length > 1 ? steps : []
}

/** A line's part, or the first step that takes it. */
function whereLine(recipe: CookRecipe, index: number) {
	const part = recipe.ingredients[index]?.section?.trim()
	if (part) return part
	const step = recipe.steps.findIndex((_, i) => ingredientsOf(recipe, i).includes(index))
	return step < 0 ? undefined : placeName(placeOf(recipe.steps, step))
}

const LENS_LINE: Record<UnitsLens, string> = {
	original: "",
	metric: "In metric",
	us: "In US units",
}

/** "For 4 · In metric"; nothing about units while the amounts are the recipe's own. */
export function servingsLine(servings: number | undefined, lens: UnitsLens): string {
	return [servings ? `For ${servings}` : "", LENS_LINE[lens]].filter(Boolean).join(" · ")
}
