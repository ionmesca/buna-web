// Whom the amounts are for and what they are read in, in one capsule (shared recipe page,
// docs/decisions/2026-12-26-one-recipe-page.md): minus, the people, plus, then Metric or US. A recipe
// without servings of its own shows the units alone, one with nothing to measure the servings alone.
import type { ComponentProps } from "react"
import { cn } from "@/design-system/cn"
import { ServingsStepper } from "@/design-system/components/ServingsStepper"
import { Icon } from "@/design-system/icons/Icon"
import { type UnitsLens, UnitsMenu, writtenIn } from "@/domains/measure"
import type { Recipe } from "../data"
import type { ReadState } from "./read-state"

const UNIT_LABEL: Record<UnitsLens, string> = { original: "Original", metric: "Metric", us: "US" }

// The menu's trigger renders through it, so its handlers, ref and aria are spread on.
function UnitsButton({
	shown,
	alone,
	...props
}: { shown: UnitsLens; alone: boolean } & ComponentProps<"button">) {
	return (
		<button
			{...props}
			type="button"
			aria-label={`Units, ${UNIT_LABEL[shown]}`}
			className={cn(
				"press-scale hover-wash relative inline-flex h-(--touch-target) shrink-0 items-center gap-xs px-md text-subtitle-strong text-label-primary max-[389px]:px-sm desktop:h-9",
				alone
					? "rounded-capsule bg-muted"
					: "rounded-r-capsule before:absolute before:inset-y-2.5 before:left-0 before:w-px before:bg-label-primary/15",
			)}
		>
			{UNIT_LABEL[shown]}
			<span className="text-caption text-label-secondary">
				<Icon name="chevronUpDown" />
			</span>
		</button>
	)
}

export function AmountsControl(props: {
	recipe: Recipe
	state: ReadState
	lens: UnitsLens
	onPickLens(lens: UnitsLens): void
}) {
	const { recipe, state, lens } = props
	const written = writtenIn(recipe.ingredients, recipe.steps)
	const units = written ? (
		<UnitsMenu
			scope="recipe"
			// Read as written, a recipe in one system is in that system.
			lens={lens === "original" ? written : lens}
			oneSystem={written !== "original"}
			onPick={props.onPickLens}
			align="end"
			trigger={
				<UnitsButton
					shown={lens === "original" ? written : lens}
					alone={!recipe.hasSourceServings}
				/>
			}
		/>
	) : null
	if (!recipe.hasSourceServings) return units
	return (
		<ServingsStepper
			aria-label={units ? "Servings and units" : "Servings"}
			fewer={state.servings > 1}
			more={state.servings < state.maxServings}
			onStep={state.stepServings}
			end={units}
		>
			<output
				aria-live="polite"
				className="flex min-w-8 items-center justify-center gap-xs text-subtitle-strong tabular"
			>
				<span className="sr-only">Serves </span>
				<Icon name="members" className="max-[359px]:hidden" />
				{state.servings}
			</output>
		</ServingsStepper>
	)
}
