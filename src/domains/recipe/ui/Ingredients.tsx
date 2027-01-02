// Ingredients (native RecipeBody.ingredientsSection): the title with its one control, how a serving's
// calories split, then one row per ingredient in the recipe's own parts, and what is in it for
// anyone who must know. A tap crosses an ingredient off as gathered; amounts follow the lens and servings.
import { cn } from "@/design-system/cn"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import { Icon } from "@/design-system/icons/Icon"
import { type Amount, formatAmount, type UnitsLens } from "@/domains/measure"
import { listed } from "@/lib/listed"
import type { Recipe } from "../data"
import { inSections } from "../rules"
import { AmountsControl } from "./AmountsControl"
import { HEADING } from "./look"
import { MacroBar } from "./MacroBar"
import type { ReadState } from "./read-state"

type Ingredient = Recipe["ingredients"][number]

/**
 * The ingredient's amount as read now, or nothing for an ingredient with no quantity. An amount
 * Buna estimated for an import says "about" (native RecipeIngredient.amountText does the same).
 */
export function amountText(ingredient: Ingredient, lens: UnitsLens, scale: number) {
	if (ingredient.amount === undefined) return undefined
	const amount: Amount = { ...ingredient, value: ingredient.amount }
	const text = formatAmount(amount, { lens, scale })
	return text && ingredient.amountEstimated && !text.startsWith("about ") ? `about ${text}` : text
}

/** The ring is always there, so a row says it can be ticked and a tick never moves the amounts. */
function Tick({ on }: { on: boolean }) {
	return (
		<span
			className={cn(
				"grid size-[22px] shrink-0 place-items-center rounded-full border-[1.5px] transition-[background-color,border-color] duration-(--dur-cross-off)",
				on
					? "border-label-primary bg-label-primary text-background"
					: "border-placeholder text-transparent",
			)}
		>
			{on ? (
				<Icon
					name="check"
					size="xs"
					className="transition-[scale] duration-(--dur-cross-off) ease-snappy starting:scale-60 motion-reduce:starting:scale-100"
				/>
			) : null}
		</span>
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
				className="press-row -mx-sm flex min-h-14 w-[calc(100%+var(--spacing-sm)*2)] items-center gap-md rounded-row px-sm py-xs text-left focus-visible:relative focus-visible:z-1"
			>
				<IngredientThumb
					size={44}
					category={ingredient.category}
					imageUrl={ingredient.imageUrl}
					dimmed={gathered}
				/>
				<span className="flex min-w-0 flex-1 flex-col">
					<span
						className={cn(
							"line-clamp-2 wrap-break-word text-body transition-[color] duration-(--dur-cross-off)",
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
					<span
						className={cn(
							"max-w-[45%] shrink-0 text-right text-body font-semibold tabular transition-[color] duration-(--dur-cross-off)",
							gathered ? "text-label-secondary" : "text-label-primary",
						)}
					>
						{amount}
					</span>
				) : null}
				<Tick on={gathered} />
			</button>
		</li>
	)
}

/** What the recipe came with. Neither a missing list nor an empty one is ever read as "no allergens". */
function Allergens({ allergens }: { allergens: Recipe["allergens"] }) {
	const { contains = [], mayContain = [], note } = allergens ?? {}
	if (contains.length + mayContain.length === 0 && !note) return null
	return (
		<p className="max-w-(--measure-prose) text-subtitle text-pretty text-label-secondary">
			{contains.length > 0 ? (
				<>
					Contains <span className="font-semibold text-label-primary">{listed(contains)}</span>.{" "}
				</>
			) : null}
			{mayContain.length > 0 ? `May contain ${listed(mayContain)}. ` : null}
			{note}
		</p>
	)
}

export function Ingredients(props: {
	recipe: Recipe
	state: ReadState
	lens: UnitsLens
	onPickLens(lens: UnitsLens): void
}) {
	const { recipe, state, lens } = props
	const parts = inSections(recipe.ingredients)
	return (
		<section aria-labelledby="read-ingredients" className="flex flex-col gap-md">
			{/* One row while the title and the control fit; else the control takes the next one. */}
			<div className="flex flex-wrap items-center justify-between gap-sm">
				<h2 id="read-ingredients" className={HEADING}>
					Ingredients
				</h2>
				<AmountsControl recipe={recipe} state={state} lens={lens} onPickLens={props.onPickLens} />
			</div>
			<MacroBar nutrition={recipe.nutrition} />
			{parts.map(({ title, items }) => (
				<div key={title ?? ""}>
					{title ? (
						<h3 className="pt-sm pb-xs text-subtitle-strong text-label-primary">{title}</h3>
					) : null}
					<ul className="flex flex-col">
						{items.map((ingredient) => (
							<Row
								key={ingredient.index}
								ingredient={ingredient}
								amount={amountText(ingredient, lens, state.scale)}
								gathered={state.gathered.has(ingredient.index)}
								onToggle={() => state.toggleGathered(ingredient.index)}
							/>
						))}
					</ul>
				</div>
			))}
			<Allergens allergens={recipe.allergens} />
		</section>
	)
}
