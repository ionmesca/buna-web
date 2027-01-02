// A recipe in parts ("Crust", "Filling") is cooked part by part, so Cook counts its steps within each:
// "Filling, step 4". The backend names a place the same way when a question is asked there.
import type { CookRecipe } from "@/backend/schemas/cook"

type Parted = readonly { section?: string | undefined }[]

/** Steps that follow one another in one part; a recipe without parts is a single nameless run. */
export interface StepRun {
	part?: string
	first: number
	count: number
}

export function stepRuns(steps: Parted): StepRun[] {
	const runs: StepRun[] = []
	for (const [i, step] of steps.entries()) {
		const part = step.section?.trim() || undefined
		const last = runs.at(-1)
		if (last && last.part === part) last.count += 1
		else runs.push({ ...(part ? { part } : {}), first: i, count: 1 })
	}
	return runs
}

export interface StepPlace {
	part?: string
	/** From 1, within its part. */
	n: number
	of: number
}

export function placeOf(steps: Parted, step: number): StepPlace {
	const run = stepRuns(steps).findLast((each) => each.first <= step)
	// A stretch without a name has nothing to count within, so it keeps the recipe's own number.
	if (!run?.part) return { n: step + 1, of: steps.length }
	return { part: run.part, n: step - run.first + 1, of: run.count }
}

/** "Crust, step 2", or "Step 2" in a recipe without parts. */
export const placeName = ({ part, n }: StepPlace) => (part ? `${part}, step ${n}` : `Step ${n}`)

/** The same inside a sentence: "Rest timer, step 2". */
export const placeInWords = (place: StepPlace) => placeName(place).replace(/^Step/, "step")

/** What a step takes, by the ingredient's place in the list. */
export const ingredientsOf = (recipe: CookRecipe, step: number): number[] =>
	recipe.preparation
		? recipe.preparation.ingredientUses
				.filter((use) => use.stepIndex === step)
				.map((use) => use.ingredientIndex)
		: (recipe.steps[step]?.ingredientIndices ?? [])

/**
 * The ingredients to have at hand for the part a step is in: the part's own lines, and whatever else its
 * steps take. All of them when the recipe has no parts.
 */
export function partIngredients(recipe: CookRecipe, step: number): number[] {
	const all = recipe.ingredients.map((_, i) => i)
	const run = stepRuns(recipe.steps).findLast((each) => each.first <= step)
	if (!run?.part) return all
	const taken = new Set(
		Array.from({ length: run.count }, (_, i) => ingredientsOf(recipe, run.first + i)).flat(),
	)
	const mine = all.filter(
		(i) => taken.has(i) || recipe.ingredients[i]?.section?.trim() === run.part,
	)
	return mine.length ? mine : all
}

/** Used in a step before this one, and in none from here on. */
export function usedUp(recipe: CookRecipe, step: number): ReadonlySet<number> {
	const before = new Set<number>()
	const still = new Set<number>()
	for (const [i] of recipe.steps.entries())
		for (const index of ingredientsOf(recipe, i)) (i < step ? before : still).add(index)
	return new Set([...before].filter((index) => !still.has(index)))
}
