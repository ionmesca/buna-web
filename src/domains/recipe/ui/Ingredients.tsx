// Ingredients (native RecipeBody.ingredientsSection): the label, the units lens and the serves
// stepper on one row while they fit, then one row per ingredient. A tap crosses an ingredient off
// as gathered (the check pops in, the name dims and strikes); amounts follow the lens and servings.
import type { ComponentProps } from "react"
import { cn } from "@/design-system/cn"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import { Icon } from "@/design-system/icons/Icon"
import { type Amount, formatAmount, type UnitsLens, UnitsMenu } from "@/domains/measure"
import type { Recipe } from "../data"
import type { ReadState } from "./read-state"

type Ingredient = Recipe["ingredients"][number]

const UNIT_LABEL: Record<UnitsLens, string> = { original: "Original", metric: "Metric", us: "US" }

/**
 * The ingredient's amount as read now, or nothing for an ingredient with no quantity. An amount
 * Buna estimated for an import says "about" (native RecipeIngredient.amountText does the same).
 */
export function amountText(ingredient: Ingredient, lens: UnitsLens, scale: number) {
	if (ingredient.amount === undefined) return undefined
	const amount: Amount = { ...ingredient, value: ingredient.amount }
	const text = formatAmount(amount, { lens, scale })
	return text && ingredient.amountEstimated ? `about ${text}` : text
}

function UnitsLensButton({ lens, ...props }: { lens: UnitsLens } & ComponentProps<"button">) {
	// Sized for the longest label, so picking a lens moves the amounts and nothing else. The menu's
	// trigger renders through it, so its handlers, ref and aria are spread on.
	return (
		<button
			{...props}
			type="button"
			aria-label={`Units, ${UNIT_LABEL[lens]}`}
			className="press-scale hover-wash inline-flex h-(--touch-target) shrink-0 items-center gap-xs rounded-capsule bg-muted px-md text-subtitle-strong text-label-primary desktop:h-8"
		>
			<span className="grid">
				<span className="invisible col-start-1 row-start-1">Original</span>
				<span className="col-start-1 row-start-1">{UNIT_LABEL[lens]}</span>
			</span>
			<span className="text-caption text-label-secondary">
				<Icon name="chevronUpDown" />
			</span>
		</button>
	)
}

function Serves({ recipe, state }: { recipe: Recipe; state: ReadState }) {
	if (!recipe.hasSourceServings)
		return <p className="text-caption text-label-secondary">Servings not provided</p>
	const step =
		"press-scale hover-wash grid size-(--touch-target) place-items-center rounded-full text-label-primary disabled:opacity-40 desktop:size-8"
	return (
		<fieldset
			aria-label="Servings"
			className="m-0 flex shrink-0 items-center rounded-capsule border-0 bg-muted p-0"
		>
			<button
				type="button"
				className={step}
				aria-label="Fewer servings"
				data-tip=""
				disabled={state.servings <= 1}
				onClick={() => state.stepServings(-1)}
			>
				<Icon name="minus" />
			</button>
			<output aria-live="polite" className="min-w-15 text-center tabular">
				<span className="text-subtitle-strong">{state.servings}</span>
				<span className="text-caption text-label-secondary"> serves</span>
			</output>
			<button
				type="button"
				className={step}
				aria-label="More servings"
				data-tip=""
				disabled={state.servings >= 20}
				onClick={() => state.stepServings(1)}
			>
				<Icon name="add" />
			</button>
		</fieldset>
	)
}

function Row(props: {
	ingredient: Ingredient
	amount?: string
	gathered: boolean
	onToggle(): void
}) {
	const { ingredient, amount, gathered } = props
	const spoken = [ingredient.label, ingredient.notes, amount].filter(Boolean).join(", ")
	return (
		<li>
			<button
				type="button"
				aria-pressed={gathered}
				aria-label={spoken}
				onClick={props.onToggle}
				className="press-row -mx-sm flex w-[calc(100%+var(--spacing-sm)*2)] items-center gap-md rounded-row px-sm py-sm text-left"
			>
				<IngredientThumb
					size={38}
					category={ingredient.category}
					imageUrl={ingredient.imageUrl}
					dimmed={gathered}
				/>
				<span className="flex min-w-0 flex-1 flex-col gap-[2px]">
					<span
						className={cn(
							"line-clamp-2 text-body transition-[color] duration-(--dur-cross-off)",
							gathered
								? "text-label-secondary line-through decoration-label-secondary"
								: "text-label-primary",
						)}
					>
						{ingredient.label}
					</span>
					{ingredient.notes ? (
						<span className="text-subtitle text-label-secondary">{ingredient.notes}</span>
					) : null}
				</span>
				{amount ? (
					<span className="text-subtitle text-label-secondary tabular">{amount}</span>
				) : null}
				{gathered ? (
					<span className="text-status-success [animation:var(--pop-in,none)] starting:scale-60 starting:opacity-0 transition-[scale,opacity] duration-(--dur-cross-off) ease-snappy motion-reduce:starting:scale-100">
						<Icon name="check" />
					</span>
				) : null}
			</button>
		</li>
	)
}

export function Ingredients(props: {
	recipe: Recipe
	state: ReadState
	lens: UnitsLens
	onPickLens(lens: UnitsLens): void
	desktop: boolean
}) {
	const { recipe, state, lens } = props
	if (recipe.ingredients.length === 0) return null
	return (
		<section aria-labelledby="read-ingredients" className="flex flex-col gap-md">
			<div className="flex flex-wrap items-center justify-between gap-sm">
				<h2
					id="read-ingredients"
					className="w-full text-row-title text-label-primary @min-[420px]/read:w-auto"
				>
					Ingredients
				</h2>
				<div className="flex flex-1 items-center justify-between gap-sm @min-[420px]/read:flex-none">
					<UnitsMenu
						scope="recipe"
						lens={lens}
						onPick={props.onPickLens}
						desktop={props.desktop}
						trigger={<UnitsLensButton lens={lens} />}
					/>
					<Serves recipe={recipe} state={state} />
				</div>
			</div>
			<ul className="flex flex-col">
				{recipe.ingredients.map((ingredient) => (
					<Row
						key={ingredient.index}
						ingredient={ingredient}
						amount={amountText(ingredient, lens, state.scale)}
						gathered={state.gathered.has(ingredient.index)}
						onToggle={() => state.toggleGathered(ingredient.index)}
					/>
				))}
			</ul>
		</section>
	)
}
