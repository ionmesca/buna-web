// What the add-meal picker says about a recipe (pure).
import { cuisineName } from "@/domains/library"
import { durationLabel } from "./rows"

/** A picker row's second line (native Recipe.metaLine): time, then the cuisine, else the skill. */
export function pickerMeta(recipe: {
	times?: { total?: number | undefined } | undefined
	cuisine?: string | undefined
	skillLevel?: { level?: string | undefined } | undefined
}): string | undefined {
	const level = recipe.skillLevel?.level?.toLowerCase()
	const skill =
		level === "easy" || level === "medium" || level === "hard"
			? level[0]?.toUpperCase() + level.slice(1)
			: undefined
	const parts = [durationLabel(recipe.times?.total), cuisineName(recipe.cuisine ?? "") || skill]
	return parts.filter(Boolean).join(" · ") || undefined
}
